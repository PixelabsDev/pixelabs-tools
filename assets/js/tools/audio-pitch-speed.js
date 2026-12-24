/* Audio Speed & Pitch Changer — Web Audio API, tape style, fully local */
"use strict";

(function () {

  var els = {
    dropzone: document.getElementById("dropzone"),
    editor: document.getElementById("editor-panel"),
    mode: document.getElementById("mode"),
    slider: document.getElementById("slider"),
    val: document.getElementById("val"),
    label: document.getElementById("slider-label"),
    preview: document.getElementById("preview-btn"),
    stop: document.getElementById("stop-btn"),
    exportBtn: document.getElementById("export-btn"),
    msg: document.getElementById("msg")
  };

  var ctx = null;
  var buffer = null;
  var fileName = "audio";
  var rawFile = null;
  var previewUrl = null;
  var previewAudio = null;
  var previewGeneration = 0;
  var speedValue = 1;
  var pitchValue = 0;
  var rendering = false;
  function stopPreview() {
    previewGeneration++;
    if (previewAudio) { previewAudio.pause(); previewAudio = null; }
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
    els.stop.disabled = true;
  }
  els.stop.addEventListener("click", function () { stopPreview(); showMsg("Preview stopped.", "info"); });

  makeDropzone({ el: els.dropzone, accept: "audio", onFiles: function (files) { load(files[0]); } });
  /* ---- Local / Cloud toggle ---- */
  var procEl = document.getElementById("proc");
  var procNote = document.getElementById("proc-note");
  function isCloud() { return procEl && procEl.value === "cloud"; }
  function updateProcNote() {
    var pitchOnly = els.mode.value === "pitch";
    if (pitchOnly && isCloud()) procEl.value = "local";
    if (procEl) procEl.disabled = pitchOnly || rendering;
    els.exportBtn.textContent = isCloud() ? "Download as MP3" : "Download as WAV";
    if (!procNote) return;
    if (pitchOnly) { procNote.textContent = "Pitch-only preserves duration and currently runs on your device. Cloud supports tape-style speed only."; return; }
    procNote.textContent = isCloud()
      ? "Cloud mode: the file is uploaded to our own processing server, processed, and deleted immediately — nothing is stored. If the server is busy, the tool falls back to local processing automatically."
      : "How it works (local): everything runs on your device — nothing ever leaves it. Works offline too.";
  }
  if (procEl) procEl.addEventListener("change", updateProcNote);
  updateProcNote();


  function showMsg(text, kind) {
    els.msg.textContent = text;
    els.msg.className = "msg " + (kind || "info");
  }

  function load(file) {
    if (!file || rendering) return;
    stopPreview();
    fileName = baseName(file.name);
    rawFile = file;
    showMsg("Reading " + file.name + "…", "busy");
    readFileAsArrayBuffer(file).then(function (ab) {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      return ctx.decodeAudioData(ab);
    }).then(function (buf) {
      buffer = buf;
      els.editor.classList.remove("hidden");
      els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
      showMsg("Loaded " + file.name + " (" + buf.duration.toFixed(1) + "s). Move the slider, then preview or download.", "ok");
      updateLabel();
    }).catch(function () {
      showMsg("Could not decode this audio file. Try MP3, WAV, OGG or M4A.", "err");
    });
  }

  function factor() {
    return els.mode.value === "speed" ? speedValue : Math.pow(2, pitchValue / 12);
  }

  function updateValues() {
    var pitch = els.mode.value === "pitch";
    var min = pitch ? -12 : 0.25, max = pitch ? 12 : 2.5, step = pitch ? 1 : 0.01;
    [els.slider, els.val].forEach(function (input) {
      input.min = min; input.max = max; input.step = step;
      input.value = pitch ? pitchValue : speedValue;
    });
    els.val.setAttribute("aria-label", pitch ? "Exact semitones" : "Exact speed multiplier");
    updateLabel();
  }

  function updateLabel() {
    if (els.mode.value === "speed") {
      els.label.textContent = "Speed: " + factor().toFixed(2) + "×";
    } else {
      els.label.textContent = "Pitch: " + (pitchValue > 0 ? "+" : "") + pitchValue + " semitone" + (Math.abs(pitchValue) === 1 ? "" : "s");
    }
  }
  function changeSetting(input, normalize) {
    if (input.value === "" || !Number.isFinite(Number(input.value))) {
      if (normalize) updateValues();
      return;
    }
    var val = Math.max(Number(input.min), Math.min(Number(input.max), Number(input.value)));
    if (els.mode.value === "speed") speedValue = Math.round(val * 100) / 100;
    else pitchValue = Math.round(val);
    els.slider.value = els.mode.value === "speed" ? speedValue : pitchValue;
    if (input === els.slider || normalize) els.val.value = els.slider.value;
    updateLabel(); stopPreview();
  }
  els.mode.addEventListener("change", function () { updateValues(); updateProcNote(); stopPreview(); });
  els.slider.addEventListener("input", function () { changeSetting(els.slider, true); });
  els.val.addEventListener("input", function () { changeSetting(els.val, false); });
  els.val.addEventListener("change", function () { changeSetting(els.val, true); });

  // Restore duration after tape-style resampling with overlap/add. Choose the
  // adjacent segment with best normalized waveform match, using the same timing
  // in every channel so stereo remains aligned.
  async function stretchTo(input, length, cancelled) {
    var rate = input.sampleRate;
    var out = ctx.createBuffer(input.numberOfChannels, length, rate);
    var ch = [], dest = [];
    for (var c = 0; c < input.numberOfChannels; c++) {
      ch.push(input.getChannelData(c)); dest.push(out.getChannelData(c));
    }
    var hop = Math.max(16, Math.round(rate * 0.020));
    var search = Math.max(1, Math.round(rate * 0.007));
    var sourceHop = hop * input.length / length;
    var pos = 0, previous = 0;
    function sample(data, idx) { return idx >= 0 && idx < data.length ? data[idx] : 0; }
    for (var c0 = 0; c0 < ch.length; c0++) {
      for (var i0 = 0; i0 < Math.min(2 * hop, length); i0++) dest[c0][i0] = sample(ch[c0], i0);
    }
    pos = hop;
    var grains = 0;
    while (pos < length) {
      if (cancelled && cancelled()) throw new Error("Preview cancelled.");
      if (++grains % 24 === 0) await new Promise(function (resolve) { setTimeout(resolve, 0); });
      var target = Math.round(pos / hop * sourceHop);
      var best = target, bestScore = -Infinity;
      // Correlate the incoming overlap with the final half of the prior grain.
      // Downsample the score computation, not the output audio.
      var low = Math.max(0, target - search), high = Math.min(input.length - 1, target + search);
      var stride = Math.max(1, Math.floor(rate / 10000));
      for (var k = low; k <= high; k += stride) {
        var dot = 0, aa = 0, bb = 0;
        for (var j = 0; j < hop; j += stride * 3) {
          for (var c1 = 0; c1 < ch.length; c1++) {
            var a = sample(ch[c1], previous + hop + j), b = sample(ch[c1], k + j);
            dot += a * b; aa += a * a; bb += b * b;
          }
        }
        var score = aa && bb ? dot / Math.sqrt(aa * bb) : 0;
        score -= 0.001 * Math.abs(k - target) / search;
        if (score > bestScore) { bestScore = score; best = k; }
      }
      for (var c2 = 0; c2 < ch.length; c2++) {
        for (var i = 0; i < Math.min(hop * 2, length - pos); i++) {
          var v = sample(ch[c2], best + i);
          if (i < hop) {
            var mix = i / hop;
            dest[c2][pos + i] = dest[c2][pos + i] * (1 - mix) + v * mix;
          } else dest[c2][pos + i] = v;
        }
      }
      previous = best;
      pos += hop;
    }
    return out;
  }

  function render(cancelled) {
    var original = buffer;
    var f = factor();
    var pitchOnly = els.mode.value === "pitch";
    if (f === 1) return Promise.resolve(original);
    if (pitchOnly && original.duration > 180) return Promise.reject(new Error("Pitch-only is limited to three minutes per clip. Trim longer audio first."));
    try {
      var newLen = Math.max(1, Math.round(original.length / f));
      var off = new OfflineAudioContext(original.numberOfChannels, newLen, original.sampleRate);
      var src = off.createBufferSource();
      src.buffer = original;
      src.playbackRate.value = f;
      src.connect(off.destination);
      src.start(0);
      return off.startRendering().then(function (out) {
        if (cancelled && cancelled()) throw new Error("Preview cancelled.");
        return pitchOnly ? stretchTo(out, original.length, cancelled) : out;
      });
    } catch (e) { return Promise.reject(e); }
  }

  function lock(active) {
    rendering = active;
    els.mode.disabled = els.slider.disabled = els.val.disabled = els.preview.disabled = els.exportBtn.disabled = active;
    updateProcNote();
  }

  els.preview.addEventListener("click", function () {
    if (!buffer || rendering) return;
    stopPreview();
    var gen = previewGeneration;
    els.stop.disabled = false;
    lock(true);
    showMsg("Rendering preview…", "busy");
    render(function () { return gen !== previewGeneration; }).then(function (out) {
      if (gen !== previewGeneration) return;
      previewUrl = URL.createObjectURL(encodeWav(out));
      previewAudio = new Audio(previewUrl);
      previewAudio.onended = function () { stopPreview(); };
      previewAudio.play().then(function () {
        if (gen === previewGeneration) showMsg("Playing preview — new duration " + out.duration.toFixed(1) + "s (was " + buffer.duration.toFixed(1) + "s).", "ok");
      }).catch(function () { stopPreview(); showMsg("Playback was blocked by the browser; you can download the result instead.", "err"); });
    }).catch(function (e) {
      if (gen === previewGeneration) { stopPreview(); showMsg(e.message || "Rendering failed.", "err"); }
    }).finally(function () { lock(false); });
  });

  function localExport(cloudFallback) {
    lock(true);
    showMsg("Rendering…", "busy");
    return render().then(function (out) {
      downloadBlob(encodeWav(out), fileName + "-changed.wav");
      showMsg((cloudFallback ? "Cloud processing failed. " : "") + "Done! Downloaded as WAV — new duration " + out.duration.toFixed(1) + "s.", "ok");
    }).catch(function (e) {
      showMsg(e.message || "Export failed — try a different setting.", "err");
    }).finally(function () { lock(false); });
  }

  els.exportBtn.addEventListener("click", function () {
    if (!buffer || rendering) return;
    stopPreview();
    if (isCloud() && rawFile && els.mode.value === "speed") { cloudExport(); return; }
    localExport(false);
  });

  function cloudExport() {
    var f = factor();
    lock(true);
    var expectedSeconds = buffer.duration / f;
    var stop = null;
    CloudTools.post("/audio/speed", {
      file: rawFile, factor: f.toFixed(4), mode: els.mode.value
    }, function (pct) {
      if (stop) { stop(); stop = null; }
      showMsg("Uploading " + fileName + "… " + pct + "%", "info");
    }, function () {
      if (stop) { stop(); stop = null; }
      showMsg("Cloud server did not respond — retrying once…", "info");
    }, function () {
      if (!stop) stop = CloudTools.trackProcessing(showMsg, "your audio");
    }).then(function (res) {
      if (stop) stop();
      var blob = new Blob([res.bytes], { type: "audio/mpeg" });
      downloadBlob(blob, fileName + "-changed.mp3");
      showMsg("Done! Downloaded as MP3 (server processed, about " + expectedSeconds.toFixed(1) + "s, " + formatBytes(blob.size) + ").", "ok");
      lock(false);
    }).catch(function () {
      if (stop) stop();
      localExport(true);
    });
  }

  updateValues();
  updateProcNote();

})();
