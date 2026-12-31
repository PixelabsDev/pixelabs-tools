/* ============================================================
   PixelAbs Tools — Speech to Text (Telegram TinyASR)
   Dual-mode controller:
   - On-Device: Web Worker + WASM + persistent Cache API storage
   - Cloud API: uploads audio to /api/asr/transcribe (pixelabs-api)

   Audio preprocessing matches TinyASR (include/tinyasr.h) in BOTH
   modes: 16 kHz, mono (1 channel), float32 PCM clamped to [-1, 1].
   ============================================================ */
"use strict";

(function () {
  var CONFIG = window.TINYASR_CONFIG;
  if (!CONFIG || !Array.isArray(CONFIG.languages)) return;

  var CACHE_NAME = "pixelabs-tinyasr-models-v1";
  var PREF_MODE_KEY = "pat-stt-mode";
  var PREF_LANG_KEY = "pat-stt-lang";
  var SAMPLE_RATE = CONFIG.sampleRate || 16000;
  var CLOUD_MAX_BYTES = 25 * 1024 * 1024;

  var els = {
    modeLocal: document.getElementById("mode-local"),
    modeCloud: document.getElementById("mode-cloud"),
    lang: document.getElementById("stt-lang"),
    modelBadge: document.getElementById("stt-model-badge"),
    langNote: document.getElementById("stt-lang-note"),
    cacheBar: document.getElementById("stt-cache-bar"),
    cacheSummary: document.getElementById("stt-cache-summary"),
    preloadBtn: document.getElementById("stt-preload-btn"),
    clearCacheBtn: document.getElementById("stt-clear-cache-btn"),
    progressWrap: document.getElementById("stt-progress-wrap"),
    progressLabel: document.getElementById("stt-progress-label"),
    progressDetail: document.getElementById("stt-progress-detail"),
    progress: document.getElementById("stt-progress"),
    micBtn: document.getElementById("stt-mic-btn"),
    micLabel: document.getElementById("stt-mic-label"),
    micHint: document.getElementById("stt-mic-hint"),
    timer: document.getElementById("stt-timer"),
    dropzone: document.getElementById("dropzone"),
    player: document.getElementById("stt-player"),
    msg: document.getElementById("msg"),
    retryBtn: document.getElementById("stt-retry-btn"),
    transcript: document.getElementById("stt-transcript"),
    timestamps: document.getElementById("stt-timestamps"),
    metrics: document.getElementById("stt-metrics"),
    copyBtn: document.getElementById("stt-copy-btn"),
    dlTxtBtn: document.getElementById("stt-dl-txt-btn"),
    dlJsonBtn: document.getElementById("stt-dl-json-btn"),
    clearBtn: document.getElementById("stt-clear-btn"),
    privacyPill: document.getElementById("privacy-pill"),
    privacyPillLabel: document.getElementById("privacy-pill-label")
  };

  var state = {
    mode: "local",
    cachedUrls: new Set(),
    cachedBytes: 0,
    worker: null,
    workerReady: false,
    workerInitPromise: null,
    loadedModelFile: null,
    modelLoadPromise: null,
    recording: null,        /* { stream, ctx, node, source, chunks, startMs, timerId, raw, heard, peak } */
    busy: false,
    lastAudioUrl: null,
    lastRetryFn: null,
    committedWords: [],
    openWords: [],
    tailWords: [],
    lastMetrics: null
  };

  /* ---------- Utilities ---------- */

  function getLangEntry(code) {
    var needle = String(code || "").toLowerCase();
    for (var i = 0; i < CONFIG.languages.length; i++) {
      if (CONFIG.languages[i].code.toLowerCase() === needle) return CONFIG.languages[i];
    }
    return CONFIG.languages[0];
  }

  function isCloud() {
    return state.mode === "cloud";
  }

  function clampF32(samples) {
    for (var i = 0; i < samples.length; i++) {
      var v = samples[i];
      if (!Number.isFinite(v)) samples[i] = 0;
      else if (v > 1) samples[i] = 1;
      else if (v < -1) samples[i] = -1;
    }
    return samples;
  }

  function fmtDuration(sec) {
    var s = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ":" + (r < 10 ? "0" : "") + r;
  }

  function fmtTimestamp(sec) {
    var t = Math.max(0, Number(sec) || 0);
    var m = Math.floor(t / 60);
    var s = (t - m * 60).toFixed(1);
    return m + ":" + (Number(s) < 10 ? "0" : "") + s;
  }

  function fmtMb(bytes) {
    return (bytes / 1e6).toFixed(1) + " MB";
  }

  function showStatus(text, kind, retryFn) {
    els.msg.textContent = text || "";
    els.msg.className = "msg " + (kind || "info");
    state.lastRetryFn = typeof retryFn === "function" ? retryFn : null;
    els.retryBtn.classList.toggle("hidden", !state.lastRetryFn);
  }

  function showProgress(label, value, max, detail) {
    els.progressWrap.classList.remove("hidden");
    els.progressLabel.textContent = label || "";
    els.progressDetail.textContent = detail || "";
    if (value === null || value === undefined || !max) {
      els.progress.removeAttribute("value");
    } else {
      els.progress.max = max;
      els.progress.value = Math.max(0, Math.min(max, value));
    }
  }

  function hideProgress() {
    els.progressWrap.classList.add("hidden");
    els.progressLabel.textContent = "";
    els.progressDetail.textContent = "";
  }

  function setBusy(busy) {
    state.busy = !!busy;
    var locked = state.busy && !state.recording;
    els.lang.disabled = locked || !!state.recording;
    els.modeLocal.disabled = locked || !!state.recording;
    els.modeCloud.disabled = locked || !!state.recording;
    els.preloadBtn.disabled = locked || !!state.recording;
    els.clearCacheBtn.disabled = locked || !!state.recording || state.cachedBytes === 0;
    els.micBtn.disabled = locked;
  }

  function setAudioPreview(blob) {
    if (state.lastAudioUrl) {
      URL.revokeObjectURL(state.lastAudioUrl);
      state.lastAudioUrl = null;
    }
    if (!blob) {
      els.player.classList.add("hidden");
      els.player.removeAttribute("src");
      return;
    }
    state.lastAudioUrl = URL.createObjectURL(blob);
    els.player.src = state.lastAudioUrl;
    els.player.classList.remove("hidden");
  }

  /* Encode 16 kHz mono float32 chunks into a standard 16-bit PCM WAV Blob. */
  function encodePcmWav(chunks) {
    var total = 0;
    for (var i = 0; i < chunks.length; i++) total += chunks[i].length;
    var buf = new ArrayBuffer(44 + total * 2);
    var view = new DataView(buf);
    function writeStr(off, s) {
      for (var k = 0; k < s.length; k++) view.setUint8(off + k, s.charCodeAt(k));
    }
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + total * 2, true);
    writeStr(8, "WAVEfmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, SAMPLE_RATE, true);
    view.setUint32(28, SAMPLE_RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, total * 2, true);
    var offset = 44;
    for (var c = 0; c < chunks.length; c++) {
      var arr = chunks[c];
      for (var j = 0; j < arr.length; j++) {
        var s = arr[j];
        if (!Number.isFinite(s)) s = 0;
        if (s > 1) s = 1;
        else if (s < -1) s = -1;
        view.setInt16(offset, s < 0 ? s * 32768 : s * 32767, true);
        offset += 2;
      }
    }
    return new Blob([buf], { type: "audio/wav" });
  }

  /* ---------- Cache API persistence ---------- */

  function hasCacheApi() {
    return typeof caches !== "undefined" && caches && typeof caches.open === "function";
  }

  async function refreshCacheStatus() {
    state.cachedUrls = new Set();
    state.cachedBytes = 0;
    if (!hasCacheApi()) {
      els.cacheSummary.textContent = "Browser Cache API unavailable (models will re-download per session).";
      els.clearCacheBtn.disabled = true;
      updateLanguageUi();
      return;
    }
    try {
      var cache = await caches.open(CACHE_NAME);
      var keys = await cache.keys();
      for (var i = 0; i < keys.length; i++) {
        state.cachedUrls.add(keys[i].url);
        var resp = await cache.match(keys[i]);
        if (resp) {
          var cl = parseInt(resp.headers.get("Content-Length") || "0", 10);
          if (cl > 0) state.cachedBytes += cl;
          else {
            var b = await resp.clone().arrayBuffer();
            state.cachedBytes += b.byteLength;
          }
        }
      }
    } catch (err) {
      /* Private browsing may restrict Cache API */
    }
    var count = 0;
    var seenPacks = new Set();
    CONFIG.languages.forEach(function (item) {
      if (state.cachedUrls.has(item.url) && !seenPacks.has(item.modelFile)) {
        seenPacks.add(item.modelFile);
        count++;
      }
    });
    if (count > 0) {
      els.cacheSummary.textContent = "Cached locally: " + count + (count === 1 ? " language pack" : " language packs") +
        " (" + fmtMb(state.cachedBytes) + ")";
    } else {
      els.cacheSummary.textContent = "No models cached yet (downloads only when used).";
    }
    els.clearCacheBtn.disabled = state.busy || !!state.recording || state.cachedBytes === 0;
    updateLanguageUi();
  }

  async function gunzipIfNeeded(buf) {
    var head = new Uint8Array(buf, 0, Math.min(2, buf.byteLength));
    if (head.length < 2 || head[0] !== 0x1f || head[1] !== 0x8b) {
      return buf;
    }
    if (typeof DecompressionStream === "undefined") {
      throw new Error("Your browser lacks DecompressionStream support. Please switch to Cloud API mode.");
    }
    var stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(stream).arrayBuffer();
  }

  async function fetchCachedAsset(url, label, expectedBytes, optional) {
    if (hasCacheApi()) {
      try {
        var cache = await caches.open(CACHE_NAME);
        var hit = await cache.match(url);
        if (hit && hit.ok) {
          var cachedBuf = await hit.arrayBuffer();
          return gunzipIfNeeded(cachedBuf);
        }
      } catch (err) { /* fall back to network */ }
    }

    var resp;
    try {
      resp = await fetch(url);
    } catch (err) {
      if (optional) return null;
      throw new Error("Network error downloading " + label + ". Check your connection and retry.");
    }
    if (!resp.ok) {
      if (optional) return null;
      throw new Error("Could not download " + label + " (HTTP " + resp.status + ").");
    }

    var total = parseInt(resp.headers.get("Content-Length") || "0", 10) || expectedBytes || 0;
    var chunks = [];
    var loaded = 0;

    if (resp.body && typeof resp.body.getReader === "function") {
      var reader = resp.body.getReader();
      showProgress("Downloading " + label + "…", 0, total || null, total ? "0.0 / " + fmtMb(total) : "0.0 MB");
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        chunks.push(step.value);
        loaded += step.value.byteLength;
        showProgress(
          "Downloading " + label + "…",
          total ? loaded : null,
          total || null,
          total ? fmtMb(loaded) + " / " + fmtMb(total) : fmtMb(loaded)
        );
      }
    } else {
      var whole = new Uint8Array(await resp.arrayBuffer());
      chunks.push(whole);
      loaded = whole.byteLength;
    }

    var blob = new Blob(chunks, { type: "application/octet-stream" });
    var rawBuf = await blob.arrayBuffer();

    if (hasCacheApi()) {
      try {
        var cacheWrite = await caches.open(CACHE_NAME);
        var headers = new Headers({
          "Content-Type": "application/octet-stream",
          "Content-Length": String(rawBuf.byteLength)
        });
        await cacheWrite.put(url, new Response(rawBuf.slice(0), { status: 200, headers: headers }));
      } catch (err) {
        /* Storage quota full or blocked — still usable for current session */
      }
    }

    showProgress("Unpacking " + label + "…", null, null, fmtMb(rawBuf.byteLength));
    return gunzipIfNeeded(rawBuf);
  }

  async function clearModelCache() {
    if (state.recording) return;
    setBusy(true);
    try {
      if (state.worker && state.workerReady) {
        state.worker.postMessage({ type: "unload" });
        state.loadedModelFile = null;
      }
      if (hasCacheApi()) {
        await caches.delete(CACHE_NAME);
      }
      await refreshCacheStatus();
      showStatus("Cleared all cached speech models.", "ok");
    } catch (err) {
      showStatus("Could not clear cached models: " + err.message, "err");
    } finally {
      setBusy(false);
    }
  }

  /* ---------- Web Worker lifecycle ---------- */

  function handleWorkerMessage(ev) {
    var msg = ev.data || {};
    if (msg.type === "events" && Array.isArray(msg.events)) {
      for (var i = 0; i < msg.events.length; i++) {
        var e = msg.events[i];
        if (e.type === "commit" && Array.isArray(e.words)) {
          state.committedWords = state.committedWords.concat(e.words);
          state.openWords = [];
          state.tailWords = [];
        } else if (e.type === "replace" && Array.isArray(e.words)) {
          state.committedWords = e.words.slice();
          state.openWords = [];
          state.tailWords = [];
        } else if (e.type === "partial") {
          state.openWords = Array.isArray(e.open) ? e.open : [];
          state.tailWords = Array.isArray(e.tail) ? e.tail : [];
        }
      }
      renderTranscript();
    } else if (msg.type === "progress") {
      var pct = Math.round((msg.progress || 0) * 100);
      showProgress("Transcribing on device…", pct, 100, pct + "%");
    } else if (msg.type === "file-done") {
      hideProgress();
      state.openWords = [];
      state.tailWords = [];
      state.lastMetrics = {
        mode: "On-Device",
        duration_s: msg.duration_s,
        processing_ms: msg.processing_ms,
        rtf: msg.rtf,
        language: msg.language
      };
      renderTranscript();
      setBusy(false);
      var speed = msg.rtf > 0 ? " (" + (1 / msg.rtf).toFixed(1) + "× realtime)" : "";
      showStatus("Transcription complete" + speed + ".", "ok");
    } else if (msg.type === "stopped") {
      state.openWords = [];
      state.tailWords = [];
      renderTranscript();
      setBusy(false);
      showStatus("Stopped recording.", "ok");
    } else if (msg.type === "error") {
      hideProgress();
      setBusy(false);
      showStatus("Speech engine error: " + (msg.message || "unknown error"), "err");
    }
  }

  async function pickWasm() {
    var relaxed = await fetch("../assets/vendor/tinyasr-relaxed.wasm")
      .then(function (r) { return r.ok ? r.arrayBuffer() : null; })
      .catch(function () { return null; });
    if (relaxed && typeof WebAssembly !== "undefined" && WebAssembly.validate(relaxed)) {
      return relaxed;
    }
    var plain = await fetch("../assets/vendor/tinyasr.wasm");
    if (!plain.ok) {
      throw new Error("Could not load TinyASR WebAssembly runtime (HTTP " + plain.status + "). Run bash build.sh or try Cloud API mode.");
    }
    return plain.arrayBuffer();
  }

  function ensureWorkerReady() {
    if (state.workerReady) return Promise.resolve();
    if (state.workerInitPromise) return state.workerInitPromise;

    state.workerInitPromise = (async function () {
      if (typeof Worker === "undefined" || typeof WebAssembly === "undefined") {
        throw new Error("WebAssembly workers are not supported in this browser. Switch to Cloud API mode.");
      }
      showProgress("Loading speech engine…", null, null, "");
      var results = await Promise.all([
        pickWasm(),
        fetchCachedAsset(CONFIG.vad.url, "Silero VAD", CONFIG.vad.sizeBytes, false),
        CONFIG.para ? fetchCachedAsset(CONFIG.para.url, "paragraph model", CONFIG.para.sizeBytes, true) : Promise.resolve(null)
      ]);
      var wasmBuf = results[0];
      var vadBuf = results[1];
      var paraBuf = results[2];

      var worker = new Worker("../assets/js/asr-worker.js");
      state.worker = worker;

      await new Promise(function (resolve, reject) {
        function onInit(ev) {
          var m = ev.data || {};
          if (m.type === "ready") {
            worker.removeEventListener("message", onInit);
            worker.addEventListener("message", handleWorkerMessage);
            resolve();
          } else if (m.type === "error") {
            worker.removeEventListener("message", onInit);
            reject(new Error(m.message || "Worker initialization failed"));
          }
        }
        worker.addEventListener("message", onInit);
        worker.addEventListener("error", function () {
          reject(new Error("Speech worker crashed while starting."));
        }, { once: true });
        var transfers = [wasmBuf, vadBuf];
        if (paraBuf) transfers.push(paraBuf);
        worker.postMessage({ type: "init", wasm: wasmBuf, vad: vadBuf, para: paraBuf }, transfers);
      });

      state.workerReady = true;
      await refreshCacheStatus();
    })().catch(function (err) {
      state.workerInitPromise = null;
      if (state.worker) {
        try { state.worker.terminate(); } catch (e) {}
        state.worker = null;
      }
      state.workerReady = false;
      throw err;
    });

    return state.workerInitPromise;
  }

  async function ensureModelLoaded(entry) {
    await ensureWorkerReady();
    if (state.loadedModelFile === entry.modelFile) return;

    showProgress("Checking " + entry.name + " model…", null, null, "");
    var buf = await fetchCachedAsset(entry.url, entry.name + " model", entry.sizeBytes, false);
    showProgress("Loading " + entry.name + " model into memory…", null, null, "");

    await new Promise(function (resolve, reject) {
      function onLoaded(ev) {
        var m = ev.data || {};
        if (m.type === "model-loaded" && m.file === entry.modelFile) {
          state.worker.removeEventListener("message", onLoaded);
          state.loadedModelFile = entry.modelFile;
          resolve();
        } else if (m.type === "error") {
          state.worker.removeEventListener("message", onLoaded);
          reject(new Error(m.message || "Failed to load model"));
        }
      }
      state.worker.addEventListener("message", onLoaded);
      state.worker.postMessage({ type: "model", file: entry.modelFile, buf: buf }, [buf]);
    });

    hideProgress();
    await refreshCacheStatus();
  }

  /* ---------- UI population & sync ---------- */

  function populateLanguages() {
    var saved = "";
    try { saved = localStorage.getItem(PREF_LANG_KEY) || ""; } catch (e) {}
    var opts = CONFIG.languages.map(function (item) {
      var suffix = state.cachedUrls.has(item.url) ? " — ready offline" : "";
      return '<option value="' + escapeHtml(item.code) + '">' +
        escapeHtml(item.name) + " (" + item.sizeMb.toFixed(1) + " MB" + suffix + ")" +
        "</option>";
    }).join("");
    els.lang.innerHTML = opts;
    var match = getLangEntry(saved || "en");
    els.lang.value = match.code;
  }

  function updateLanguageUi() {
    var currentVal = els.lang.value || "en";
    populateLanguages();
    if (getLangEntry(currentVal)) els.lang.value = currentVal;

    var entry = getLangEntry(els.lang.value);
    if (isCloud()) {
      els.modelBadge.textContent = "Server-managed";
      els.modelBadge.className = "stt-badge cloud";
      els.langNote.textContent = "No browser download. The server fetches " + entry.modelFile +
        " (" + entry.sizeMb.toFixed(1) + " MB) on demand and cleans it up when idle.";
      els.cacheBar.classList.add("hidden");
      els.micHint.textContent = "Records 16 kHz mono WAV and uploads when you stop recording.";
      els.privacyPill.classList.add("warn");
      els.privacyPill.title = "Cloud API mode sends audio to our server for transcription and deletes it immediately.";
      els.privacyPillLabel.textContent = "Cloud mode";
    } else {
      var cached = state.cachedUrls.has(entry.url);
      els.modelBadge.textContent = cached ? "Ready offline" : "Download on demand (" + entry.sizeMb.toFixed(1) + " MB)";
      els.modelBadge.className = "stt-badge" + (cached ? " ready" : "");
      els.langNote.textContent = cached
        ? entry.name + " pack (" + entry.modelFile + ") is cached in this browser for offline use."
        : "First use downloads " + entry.modelFile + " (" + entry.sizeMb.toFixed(1) + " MB) once and caches it locally.";
      els.cacheBar.classList.remove("hidden");
      els.preloadBtn.textContent = cached ? "Model ready" : "Download model";
      els.preloadBtn.disabled = cached || state.busy || !!state.recording;
      els.micHint.textContent = "Live on-device transcription using 16 kHz mono float32 PCM.";
      els.privacyPill.classList.remove("warn");
      els.privacyPill.title = "On-Device keeps audio on your device. Cloud API uploads audio for transcription and deletes it immediately.";
      els.privacyPillLabel.textContent = "Local first";
    }
  }

  function setMode(nextMode) {
    if (state.recording) {
      showStatus("Stop recording before switching modes.", "info");
      els.modeLocal.checked = state.mode === "local";
      els.modeCloud.checked = state.mode === "cloud";
      return;
    }
    state.mode = nextMode === "cloud" ? "cloud" : "local";
    els.modeLocal.checked = state.mode === "local";
    els.modeCloud.checked = state.mode === "cloud";
    try { localStorage.setItem(PREF_MODE_KEY, state.mode); } catch (e) {}
    hideProgress();
    showStatus("", "info");
    updateLanguageUi();
  }

  /* ---------- Transcript formatting & actions ---------- */

  function joinWordsPlain(words) {
    var out = "";
    var prevBreak = true;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var tok = String((w && w.text) || "");
      if (!tok) continue;
      if (tok === "\n" || tok === "\n\n") {
        out += tok;
        prevBreak = true;
        continue;
      }
      if (!prevBreak && !w.join) out += " ";
      out += tok;
      prevBreak = false;
    }
    return out.trim();
  }

  function joinWordsWithTimestamps(words) {
    var lines = [];
    var cur = [];
    var lineStart = null;
    function flush() {
      if (!cur.length) return;
      lines.push("[" + fmtTimestamp(lineStart) + "] " + joinWordsPlain(cur));
      cur = [];
      lineStart = null;
    }
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var tok = String((w && w.text) || "");
      if (!tok) continue;
      if (tok === "\n" || tok === "\n\n") {
        flush();
        continue;
      }
      if (lineStart === null) lineStart = w.start || 0;
      cur.push(w);
      if (/[.!?。？！।۔]$/.test(tok) && cur.length >= 6) {
        flush();
      }
    }
    flush();
    return lines.join("\n");
  }

  function renderTranscript() {
    var hasAny = state.committedWords.length || state.openWords.length || state.tailWords.length;
    if (!hasAny) {
      els.transcript.innerHTML = '<span class="stt-empty">Your transcript will appear here. Record from your microphone or upload an audio file.</span>';
      els.copyBtn.disabled = true;
      els.dlTxtBtn.disabled = true;
      els.dlJsonBtn.disabled = true;
      els.clearBtn.disabled = true;
      els.metrics.classList.add("hidden");
      return;
    }

    var showTs = els.timestamps.checked;
    var committedHtml = "";
    if (state.committedWords.length) {
      if (showTs) {
        var lines = joinWordsWithTimestamps(state.committedWords).split("\n");
        committedHtml = lines.map(function (ln) {
          var m = ln.match(/^(\[[0-9:.]+\])\s*(.*)$/);
          return m
            ? '<span class="stt-ts">' + escapeHtml(m[1]) + "</span>" + escapeHtml(m[2])
            : escapeHtml(ln);
        }).join("\n");
      } else {
        committedHtml = escapeHtml(joinWordsPlain(state.committedWords));
      }
    }

    var partialText = joinWordsPlain(state.openWords.concat(state.tailWords));
    var html = committedHtml;
    if (partialText) {
      html += (html ? " " : "") + '<span class="stt-partial">' + escapeHtml(partialText) + "</span>";
    }
    els.transcript.innerHTML = html;
    els.transcript.scrollTop = els.transcript.scrollHeight;

    var hasFinal = state.committedWords.length > 0;
    els.copyBtn.disabled = !hasFinal;
    els.dlTxtBtn.disabled = !hasFinal;
    els.dlJsonBtn.disabled = !hasFinal;
    els.clearBtn.disabled = false;

    if (state.lastMetrics) {
      var m = state.lastMetrics;
      var parts = [
        "Mode: " + m.mode,
        "Language: " + (m.language || els.lang.value),
        "Audio: " + Number(m.duration_s || 0).toFixed(1) + "s",
        "Time: " + (Number(m.processing_ms || 0) / 1000).toFixed(2) + "s"
      ];
      if (m.rtf > 0) parts.push("Speed: " + (1 / m.rtf).toFixed(1) + "× realtime");
      els.metrics.textContent = parts.join("  ·  ");
      els.metrics.classList.remove("hidden");
    } else {
      els.metrics.classList.add("hidden");
    }
  }

  function clearTranscript() {
    state.committedWords = [];
    state.openWords = [];
    state.tailWords = [];
    state.lastMetrics = null;
    setAudioPreview(null);
    renderTranscript();
    showStatus("", "info");
  }

  function getExportText() {
    return els.timestamps.checked
      ? joinWordsWithTimestamps(state.committedWords)
      : joinWordsPlain(state.committedWords);
  }

  /* ---------- Audio capture & resampling (16 kHz mono float32 [-1, 1]) ---------- */

  async function openMicrophone(rawConstraints, onChunk) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Microphone access is not available in this browser or context (HTTPS required).");
    }
    var stream = await navigator.mediaDevices.getUserMedia({
      audio: rawConstraints
        ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
        : true
    });
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var ctx = new AudioCtx();
    var source = ctx.createMediaStreamSource(stream);
    var node = null;
    var workletUrl = null;

    if (ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
      var workletCode =
        "class TinyAsrResampler extends AudioWorkletProcessor{" +
        "constructor(){super();this.r=sampleRate/" + SAMPLE_RATE + ";this.t=0;this.p=0;this.q=0;this.o=[];}" +
        "process(inputs){const ch=inputs[0]&&inputs[0][0];if(!ch)return true;" +
        "const r=this.r,n=ch.length,x=new Float32Array(n);" +
        "for(let j=0;j<n;j++){const a=j>0?ch[j-1]:this.p,b=ch[j],d=j+1<n?ch[j+1]:ch[j];x[j]=r>=2?(a+b+d)/3:b;}" +
        "let t=this.t;while(t<n-1){const k=Math.floor(t),f=t-k,a=k<0?this.q:x[k];" +
        "let v=a+(x[k+1]-a)*f;if(v>1)v=1;else if(v<-1)v=-1;this.o.push(v);t+=r;}" +
        "this.t=t-n;this.p=ch[n-1];this.q=x[n-1];" +
        "if(this.o.length>=640){const out=Float32Array.from(this.o);this.o=[];this.port.postMessage(out,[out.buffer]);}" +
        "return true;}}registerProcessor('tinyasr-resampler',TinyAsrResampler);";
      workletUrl = URL.createObjectURL(new Blob([workletCode], { type: "text/javascript" }));
      await ctx.audioWorklet.addModule(workletUrl);
      node = new AudioWorkletNode(ctx, "tinyasr-resampler");
      node.port.onmessage = function (ev) { onChunk(ev.data); };
      source.connect(node);
    } else {
      /* Fallback for older browsers without AudioWorklet */
      var ratio = ctx.sampleRate / SAMPLE_RATE;
      var t = 0, prev = 0, prevFiltered = 0, buf = [];
      node = ctx.createScriptProcessor(4096, 1, 1);
      node.onaudioprocess = function (ev) {
        var ch = ev.inputBuffer.getChannelData(0);
        var n = ch.length;
        var filtered = new Float32Array(n);
        for (var j = 0; j < n; j++) {
          var a = j > 0 ? ch[j - 1] : prev;
          var b = ch[j];
          var d = j + 1 < n ? ch[j + 1] : ch[j];
          filtered[j] = ratio >= 2 ? (a + b + d) / 3 : b;
        }
        while (t < n - 1) {
          var k = Math.floor(t), f = t - k, av = k < 0 ? prevFiltered : filtered[k];
          var v = av + (filtered[k + 1] - av) * f;
          if (v > 1) v = 1;
          else if (v < -1) v = -1;
          buf.push(v);
          t += ratio;
        }
        t -= n;
        prev = ch[n - 1];
        prevFiltered = filtered[n - 1];
        if (buf.length >= 640) {
          onChunk(Float32Array.from(buf));
          buf = [];
        }
      };
      source.connect(node);
      node.connect(ctx.destination);
    }

    if (ctx.state === "suspended") await ctx.resume();
    return { stream: stream, ctx: ctx, source: source, node: node, workletUrl: workletUrl };
  }

  function closeMicrophone(handle) {
    if (!handle) return;
    try { handle.stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
    try { handle.source.disconnect(); } catch (e) {}
    try { handle.node.disconnect(); } catch (e) {}
    try { handle.ctx.close(); } catch (e) {}
    if (handle.workletUrl) {
      try { URL.revokeObjectURL(handle.workletUrl); } catch (e) {}
    }
  }

  function describeMicError(err) {
    var name = (err && err.name) || "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Microphone permission was denied. Allow microphone access in your browser site settings, then click Retry.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "No microphone was found. Connect a microphone or upload an audio file instead.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Microphone is busy in another app. Close it and click Retry.";
    }
    return "Could not access microphone: " + ((err && err.message) || name || "unknown error");
  }

  /* ---------- Start / stop recording ---------- */

  async function toggleRecording() {
    if (state.recording) {
      stopRecording();
      return;
    }

    var entry = getLangEntry(els.lang.value);
    setBusy(true);
    showStatus("", "info");

    try {
      if (!isCloud()) {
        await ensureModelLoaded(entry);
      }

      var chunks = [];
      var recState = {
        mode: state.mode,
        entry: entry,
        chunks: chunks,
        raw: true,
        heard: 0,
        peak: 0,
        startMs: Date.now(),
        timerId: null
      };

      var onChunk = function (pcm) {
        for (var i = 0; i < pcm.length; i++) {
          var a = Math.abs(pcm[i]);
          if (a > recState.peak) recState.peak = a;
        }
        recState.heard += pcm.length;
        chunks.push(pcm.slice());

        /* Match upstream TinyASR behavior: if raw mic delivers near-silence for 2s, reopen with browser defaults. */
        if (recState.raw && recState.heard >= 2 * SAMPLE_RATE && recState.peak < 0.001 && state.recording === recState) {
          recState.raw = false;
          recState.heard = 0;
          closeMicrophone(recState);
          openMicrophone(false, onChunk).then(function (m) {
            if (state.recording === recState) {
              Object.assign(recState, m);
            } else {
              closeMicrophone(m);
            }
          }).catch(function () {});
        }

        if (recState.mode === "local" && state.worker && state.workerReady) {
          state.worker.postMessage({ type: "audio", pcm: pcm }, [pcm.buffer]);
        }
      };

      var mic = await openMicrophone(true, onChunk);
      Object.assign(recState, mic);
      state.recording = recState;

      state.committedWords = [];
      state.openWords = [];
      state.tailWords = [];
      state.lastMetrics = null;
      setAudioPreview(null);
      renderTranscript();

      if (recState.mode === "local") {
        state.worker.postMessage({ type: "start", file: entry.modelFile, lang: entry.code });
      }

      els.micLabel.textContent = "Stop recording";
      els.micBtn.classList.remove("btn-primary");
      els.micBtn.classList.add("btn-danger");
      els.timer.classList.add("live");
      els.timer.textContent = "0:00";
      recState.timerId = setInterval(function () {
        els.timer.textContent = fmtDuration((Date.now() - recState.startMs) / 1000);
      }, 250);
      setBusy(false);
      showStatus(
        recState.mode === "local"
          ? "Recording and transcribing on device (" + entry.name + ")…"
          : "Recording for Cloud API (" + entry.name + ")… stop to transcribe.",
        "info"
      );
    } catch (err) {
      hideProgress();
      setBusy(false);
      var msg = (err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError" ||
        err.name === "NotFoundError" || err.name === "NotReadableError"))
        ? describeMicError(err)
        : ((err && err.message) || "Could not start recording.");
      showStatus(msg, "err", toggleRecording);
    }
  }

  function stopRecording() {
    var rec = state.recording;
    if (!rec) return;
    state.recording = null;
    if (rec.timerId) clearInterval(rec.timerId);
    closeMicrophone(rec);

    els.micLabel.textContent = "Start recording";
    els.micBtn.classList.remove("btn-danger");
    els.micBtn.classList.add("btn-primary");
    els.timer.classList.remove("live");

    var wavBlob = rec.chunks.length ? encodePcmWav(rec.chunks) : null;
    if (wavBlob) setAudioPreview(wavBlob);

    if (rec.mode === "local") {
      if (state.worker && state.workerReady) {
        setBusy(true);
        showStatus("Finalizing transcript…", "info");
        state.worker.postMessage({ type: "stop" });
      }
      return;
    }

    if (!wavBlob) {
      setBusy(false);
      showStatus("No audio was recorded.", "err");
      return;
    }
    var wavFile = new File([wavBlob], "recording.wav", { type: "audio/wav" });
    transcribeCloud(wavFile, rec.entry);
  }

  /* ---------- Cloud API transcription ---------- */

  function transcribeCloud(file, entry) {
    if (file.size > CLOUD_MAX_BYTES) {
      showStatus("File exceeds the 25 MB Cloud API limit. Switch to On-Device mode for larger files.", "err");
      return;
    }

    setBusy(true);
    state.committedWords = [];
    state.openWords = [];
    state.tailWords = [];
    state.lastMetrics = null;
    renderTranscript();

    var apiBase = (window.CloudTools && window.CloudTools.URL) || "/api";
    var fd = new FormData();
    fd.append("file", file);
    fd.append("language", entry.code);

    var xhr = new XMLHttpRequest();
    xhr.open("POST", apiBase + "/asr/transcribe");
    xhr.timeout = 240000;

    var procTimer = null;
    var procStart = 0;

    if (xhr.upload) {
      xhr.upload.onprogress = function (e) {
        if (e.lengthComputable) {
          var pct = Math.round((e.loaded / e.total) * 100);
          showProgress("Uploading audio…", pct, 100, pct + "%");
        }
      };
      xhr.upload.onloadend = function () {
        procStart = Date.now();
        showProgress("Transcribing on server (" + entry.name + ")…", null, null, "First use may fetch the ~" + entry.sizeMb.toFixed(0) + " MB model");
        procTimer = setInterval(function () {
          var s = Math.round((Date.now() - procStart) / 1000);
          showProgress("Transcribing on server (" + entry.name + ")…", null, null, s + "s elapsed");
        }, 1000);
      };
    }

    function done() {
      if (procTimer) { clearInterval(procTimer); procTimer = null; }
      hideProgress();
      setBusy(false);
    }

    xhr.onload = function () {
      done();
      var data = null;
      try { data = JSON.parse(xhr.responseText || "{}"); } catch (e) {}

      if (xhr.status >= 200 && xhr.status < 300 && data && data.ok) {
        state.committedWords = Array.isArray(data.words) && data.words.length
          ? data.words
          : (data.text ? [{ text: data.text, start: 0, end: data.duration_s || 0 }] : []);
        state.lastMetrics = {
          mode: "Cloud API",
          duration_s: data.duration_s,
          processing_ms: data.processing_ms,
          rtf: data.rtf,
          language: data.language
        };
        renderTranscript();
        var note = data.downloadedModel ? " (fetched model on demand)" : "";
        showStatus("Transcription complete" + note + ".", "ok");
      } else {
        var detail = (data && (data.detail || data.error)) || ("Server returned HTTP " + xhr.status);
        showStatus("Cloud transcription failed: " + detail, "err", function () {
          transcribeCloud(file, entry);
        });
      }
    };

    xhr.onerror = function () {
      done();
      showStatus("Network error reaching the Cloud API. Check your connection or switch to On-Device mode.", "err", function () {
        transcribeCloud(file, entry);
      });
    };

    xhr.ontimeout = function () {
      done();
      showStatus("Cloud transcription timed out. Try a shorter clip or switch to On-Device mode.", "err", function () {
        transcribeCloud(file, entry);
      });
    };

    showProgress("Uploading audio…", 0, 100, "0%");
    xhr.send(fd);
  }

  /* ---------- File upload decoding & transcription ---------- */

  async function decodeFileTo16kMonoFloat32(file) {
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var tmp = new AudioCtx();
    var decoded;
    try {
      var ab = await file.arrayBuffer();
      decoded = await tmp.decodeAudioData(ab);
    } finally {
      try { tmp.close(); } catch (e) {}
    }
    var targetLen = Math.max(1, Math.ceil(decoded.duration * SAMPLE_RATE));
    var off = new OfflineAudioContext(1, targetLen, SAMPLE_RATE);
    var src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start(0);
    var rendered = await off.startRendering();
    return clampF32(rendered.getChannelData(0).slice());
  }

  async function handleFile(file) {
    if (!file) return;
    if (state.recording) stopRecording();
    var entry = getLangEntry(els.lang.value);
    setAudioPreview(file);

    if (isCloud()) {
      transcribeCloud(file, entry);
      return;
    }

    setBusy(true);
    state.committedWords = [];
    state.openWords = [];
    state.tailWords = [];
    state.lastMetrics = null;
    renderTranscript();
    showStatus("Preparing " + file.name + "…", "info");

    try {
      await ensureModelLoaded(entry);
      showProgress("Decoding audio…", null, null, file.name);
      var pcm = await decodeFileTo16kMonoFloat32(file);
      showProgress("Transcribing on device…", 0, 100, "0%");
      state.worker.postMessage({ type: "file", file: entry.modelFile, lang: entry.code, pcm: pcm }, [pcm.buffer]);
    } catch (err) {
      hideProgress();
      setBusy(false);
      showStatus((err && err.message) || "Could not process audio file.", "err", function () {
        handleFile(file);
      });
    }
  }

  /* ---------- Event wiring ---------- */

  els.modeLocal.addEventListener("change", function () { if (els.modeLocal.checked) setMode("local"); });
  els.modeCloud.addEventListener("change", function () { if (els.modeCloud.checked) setMode("cloud"); });

  els.lang.addEventListener("change", function () {
    try { localStorage.setItem(PREF_LANG_KEY, els.lang.value); } catch (e) {}
    showStatus("", "info");
    updateLanguageUi();
  });

  els.preloadBtn.addEventListener("click", async function () {
    var entry = getLangEntry(els.lang.value);
    if (state.cachedUrls.has(entry.url)) return;
    setBusy(true);
    try {
      await ensureModelLoaded(entry);
      showStatus(entry.name + " model downloaded and cached for offline use.", "ok");
    } catch (err) {
      hideProgress();
      showStatus((err && err.message) || "Model download failed.", "err", function () {
        els.preloadBtn.click();
      });
    } finally {
      setBusy(false);
      updateLanguageUi();
    }
  });

  els.clearCacheBtn.addEventListener("click", clearModelCache);
  els.micBtn.addEventListener("click", toggleRecording);

  els.retryBtn.addEventListener("click", function () {
    var fn = state.lastRetryFn;
    if (fn) {
      showStatus("", "info");
      fn();
    }
  });

  els.timestamps.addEventListener("change", renderTranscript);

  els.copyBtn.addEventListener("click", function () {
    var text = getExportText();
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        toast("Transcript copied to clipboard.");
      }).catch(function () {
        toast("Could not copy automatically — select the text and copy.");
      });
    } else {
      toast("Clipboard API unavailable — select the text and copy.");
    }
  });

  els.dlTxtBtn.addEventListener("click", function () {
    var text = getExportText();
    if (!text) return;
    var blob = new Blob([text + "\n"], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, "transcript-" + els.lang.value + ".txt");
  });

  els.dlJsonBtn.addEventListener("click", function () {
    if (!state.committedWords.length) return;
    var payload = {
      language: els.lang.value,
      sampleRate: SAMPLE_RATE,
      channels: 1,
      text: joinWordsPlain(state.committedWords),
      words: state.committedWords
    };
    var blob = new Blob([JSON.stringify(payload, null, 2) + "\n"], { type: "application/json;charset=utf-8" });
    downloadBlob(blob, "transcript-" + els.lang.value + ".json");
  });

  els.clearBtn.addEventListener("click", clearTranscript);

  makeDropzone({
    el: els.dropzone,
    accept: "audio",
    onFiles: function (files) {
      if (files && files[0]) handleFile(files[0]);
    }
  });

  /* ---------- Init ---------- */

  try {
    var savedMode = localStorage.getItem(PREF_MODE_KEY);
    if (savedMode === "cloud" || savedMode === "local") state.mode = savedMode;
  } catch (e) {}
  els.modeLocal.checked = state.mode === "local";
  els.modeCloud.checked = state.mode === "cloud";

  populateLanguages();
  refreshCacheStatus();
})();
