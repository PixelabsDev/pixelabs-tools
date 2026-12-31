/* ============================================================
   PixelAbs Tools — Telegram TinyASR Web Worker
   Runs TinyASR WebAssembly off the main thread so the UI stays
   responsive during model loading, streaming mic dictation, and
   chunked file transcription.

   Audio contract (matches include/tinyasr.h):
   - 16 kHz, mono (1 channel), Float32Array clamped to [-1, 1].
   ============================================================ */
"use strict";

var x = null;
var MEM = null;
var models = {};       /* modelFile -> tinyasr_models pointer */
var loadedOrder = [];  /* keep at most 1 model in WASM RAM on mobile/low-RAM devices */
var vadBytes = null;
var paraBytes = null;
var sessionPtr = 0;
var activeModelPtr = 0;
var BEAM = 4;          /* full-context pass beam width (matches server default) */

var decoder = new TextDecoder();
var encoder = new TextEncoder();

function mem() {
  return new Uint8Array(MEM.buffer);
}

function readCString(ptr) {
  if (!ptr) return null;
  var m = mem();
  var end = ptr;
  while (m[end]) end++;
  return decoder.decode(m.subarray(ptr, end));
}

function putBytes(bytes) {
  var ptr = x.tinyasr_alloc(bytes.length);
  mem().set(bytes, ptr);
  return [ptr, bytes.length];
}

function putCString(str) {
  return putBytes(encoder.encode(String(str || "") + "\0"));
}

function freeBuf(pair) {
  if (pair && pair[0]) x.tinyasr_dealloc(pair[0], pair[1]);
}

function clampSamples(samples) {
  for (var i = 0; i < samples.length; i++) {
    var v = samples[i];
    if (!Number.isFinite(v)) samples[i] = 0;
    else if (v > 1) samples[i] = 1;
    else if (v < -1) samples[i] = -1;
  }
  return samples;
}

function withPcm(samples, fn) {
  clampSamples(samples);
  var ptr = x.tinyasr_alloc(samples.length * 4);
  new Float32Array(MEM.buffer, ptr, samples.length).set(samples);
  try {
    return fn(ptr);
  } finally {
    x.tinyasr_dealloc(ptr, samples.length * 4);
  }
}

function unloadOthers(keepFile) {
  Object.keys(models).forEach(function (file) {
    if (file === keepFile) return;
    try { x.tinyasr_free(models[file]); } catch (err) { /* ignore */ }
    delete models[file];
  });
  loadedOrder = models[keepFile] ? [keepFile] : [];
}

function loadModelIntoWasm(file, buf) {
  if (models[file]) return;
  /* Free any previously loaded model pack first to keep WASM heap bounded. */
  unloadOthers(file);

  var a = putBytes(new Uint8Array(buf));
  var v = putBytes(vadBytes);
  var errBuf = x.tinyasr_alloc(512);
  mem()[errBuf] = 0;

  var mPtr = x.tinyasr_load(a[0], a[1], v[0], v[1], errBuf, 512);
  freeBuf(a);
  freeBuf(v);
  var errMsg = readCString(errBuf);
  x.tinyasr_dealloc(errBuf, 512);

  if (!mPtr) {
    throw new Error(errMsg || ("Could not load model " + file));
  }

  if (paraBytes) {
    var p = putBytes(paraBytes);
    var pErr = x.tinyasr_alloc(256);
    mem()[pErr] = 0;
    x.tinyasr_set_para(mPtr, p[0], p[1], pErr, 256);
    freeBuf(p);
    x.tinyasr_dealloc(pErr, 256);
  }

  models[file] = mPtr;
  loadedOrder = [file];
}

function createHandle(maker, lang) {
  var l = putCString(lang);
  var errBuf = x.tinyasr_alloc(512);
  mem()[errBuf] = 0;
  var handle = maker(l[0], errBuf, 512);
  var errMsg = readCString(errBuf);
  freeBuf(l);
  x.tinyasr_dealloc(errBuf, 512);
  if (!handle) {
    throw new Error(errMsg || ("Could not start recognition for '" + lang + "'"));
  }
  return handle;
}

function finishSession() {
  if (!sessionPtr) return;
  var raw = readCString(x.tinyasr_session_finish(sessionPtr));
  x.tinyasr_session_free(sessionPtr);
  sessionPtr = 0;
  if (raw) {
    postMessage({ type: "events", events: JSON.parse(raw) });
  }
}

function cancelSession() {
  if (!sessionPtr) return;
  try { x.tinyasr_session_free(sessionPtr); } catch (err) { /* ignore */ }
  sessionPtr = 0;
}

self.onmessage = function (ev) {
  var msg = ev.data || {};
  try {
    if (msg.type === "init") {
      vadBytes = new Uint8Array(msg.vad);
      paraBytes = msg.para ? new Uint8Array(msg.para) : null;
      var mod = new WebAssembly.Module(msg.wasm);
      var imports = {
        env: {
          now: function () { return performance.now() / 1000; }
        }
      };
      x = new WebAssembly.Instance(mod, imports).exports;
      MEM = x.memory;
      postMessage({ type: "ready" });
    } else if (msg.type === "model") {
      var t0 = performance.now();
      loadModelIntoWasm(msg.file, msg.buf);
      postMessage({ type: "model-loaded", file: msg.file, ms: Math.round(performance.now() - t0) });
    } else if (msg.type === "unload") {
      cancelSession();
      unloadOthers("");
      postMessage({ type: "unloaded" });
    } else if (msg.type === "start") {
      cancelSession();
      activeModelPtr = models[msg.file];
      if (!activeModelPtr) throw new Error("Model not loaded: " + msg.file);
      var beam = msg.beam || BEAM;
      sessionPtr = createHandle(function (l, err, n) {
        return x.tinyasr_session_new(activeModelPtr, l, x.tinyasr_clock(), beam, 0, err, n);
      }, msg.lang);
      postMessage({ type: "started", lang: msg.lang });
    } else if (msg.type === "audio") {
      if (!sessionPtr) return;
      var evJson = readCString(withPcm(msg.pcm, function (p) {
        return x.tinyasr_session_push(sessionPtr, p, msg.pcm.length);
      }));
      if (evJson) {
        postMessage({ type: "events", events: JSON.parse(evJson) });
      }
    } else if (msg.type === "stop") {
      finishSession();
      postMessage({ type: "stopped" });
    } else if (msg.type === "cancel") {
      cancelSession();
      postMessage({ type: "cancelled" });
    } else if (msg.type === "file") {
      cancelSession();
      var mPtr = models[msg.file];
      if (!mPtr) throw new Error("Model not loaded: " + msg.file);

      var startTime = performance.now();
      var pcm = msg.pcm;
      var totalSec = pcm.length / 16000;
      var fileBeam = msg.beam || BEAM;
      var fPtr = createHandle(function (l, err, n) {
        return x.tinyasr_file_new(mPtr, l, fileBeam, err, n);
      }, msg.lang);

      var allWords = [];
      function drain() {
        for (var r; (r = x.tinyasr_file_next(fPtr));) {
          var chunk = JSON.parse(readCString(r));
          if (Array.isArray(chunk) && chunk.length) {
            allWords = allWords.concat(chunk);
            postMessage({ type: "events", events: [{ type: "commit", words: chunk }] });
          }
          var pos = x.tinyasr_file_position(fPtr);
          postMessage({
            type: "progress",
            progress: totalSec > 0 ? Math.min(1, pos / totalSec) : 1
          });
        }
      }

      try {
        var step = 80000; /* 5 seconds per chunk at 16 kHz */
        for (var off = 0; off < pcm.length; off += step) {
          var slice = pcm.subarray(off, Math.min(off + step, pcm.length));
          withPcm(slice, function (p) { x.tinyasr_file_push(fPtr, p, slice.length); });
          drain();
        }
        x.tinyasr_file_finish(fPtr);
        drain();
        var lang = readCString(x.tinyasr_file_lang(fPtr)) || msg.lang;
        var elapsedMs = Math.round(performance.now() - startTime);
        postMessage({
          type: "file-done",
          language: lang,
          words: allWords,
          duration_s: Number(totalSec.toFixed(3)),
          processing_ms: elapsedMs,
          rtf: totalSec > 0 ? Number(((elapsedMs / 1000) / totalSec).toFixed(4)) : 0
        });
      } finally {
        x.tinyasr_file_free(fPtr);
      }
    }
  } catch (err) {
    postMessage({ type: "error", message: String((err && err.message) || err) });
  }
};
