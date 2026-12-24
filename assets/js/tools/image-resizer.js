/* Image Resizer — single image, live preview, presets */
"use strict";

(function () {

  var state = { file: null, img: null, blob: null, name: "", w: 0, h: 0, ratio: 1, outputWidth: 0, outputHeight: 0 };
  var loadVersion = 0;
  var busy = false;

  var els = {
    dropzone: document.getElementById("dropzone"),
    editor: document.getElementById("editor"),
    preset: document.getElementById("preset"),
    w: document.getElementById("w"),
    h: document.getElementById("h"),
    lock: document.getElementById("lock"),
    format: document.getElementById("format"),
    applyBtn: document.getElementById("apply-btn"),
    previewPanel: document.getElementById("preview-panel"),
    preview: document.getElementById("preview"),
    summary: document.getElementById("summary"),
    downloadBtn: document.getElementById("download-btn"),
    msg: document.getElementById("msg")
  };

  makeDropzone({
    el: els.dropzone,
    accept: "image/",
    multiple: false,
    onFiles: function (list) { load(list[0]); }
  });
  /* ---- Local / Cloud toggle ---- */
  var procEl = document.getElementById("proc");
  var procNote = document.getElementById("proc-note");
  function isCloud() { return procEl && procEl.value === "cloud"; }
  function updateProcNote() {
    if (!procNote) return;
    procNote.textContent = isCloud()
      ? "Cloud mode: the file is uploaded to our own processing server, processed, and may use temporary files during processing. If the server is busy, the tool falls back to local processing automatically."
      : "How it works (local): everything runs on your device — nothing ever leaves it. Works offline too.";
  }
  if (procEl) procEl.addEventListener("change", function () { updateProcNote(); settingsChanged(); });
  updateProcNote();


  function load(file) {
    if (busy || !file) return;
    invalidateResult();
    state.img = null;
    state.file = null;
    els.applyBtn.disabled = true;
    var version = ++loadVersion;
    if (!/^image\//.test(file.type)) { els.editor.classList.remove("hidden"); showStatus("That file is not an image.", "err"); return; }
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function () {
      URL.revokeObjectURL(url);
      if (version !== loadVersion) return;
      invalidateResult();
      state.file = file;
      state.img = img;
      state.name = file.name;
      state.w = img.naturalWidth;
      state.h = img.naturalHeight;
      state.ratio = img.naturalWidth / img.naturalHeight;
      els.w.value = state.w;
      els.h.value = state.h;
      els.preset.value = "";
      els.editor.classList.remove("hidden");
      els.applyBtn.disabled = false;
      showStatus("");
      els.previewPanel.classList.add("hidden");
      els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    img.onerror = function () { URL.revokeObjectURL(url); if (version === loadVersion) { els.editor.classList.remove("hidden"); showStatus("Could not read that image.", "err"); } };
    img.src = url;
  }

  function showStatus(text, kind) {
    els.msg.textContent = text || "";
    els.msg.className = text ? "msg " + (kind || "info") : "msg";
  }

  function invalidateResult() {
    state.blob = null;
    state.ext = "";
    state.outputWidth = state.outputHeight = 0;
    if (els.preview.src.startsWith("blob:")) URL.revokeObjectURL(els.preview.src);
    els.preview.removeAttribute("src");
    els.summary.textContent = "";
    els.downloadBtn.disabled = true;
    els.previewPanel.classList.add("hidden");
  }

  function dimensions() {
    var w = Number(els.w.value), h = Number(els.h.value);
    if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || w > 12000 || h > 12000) return null;
    return { w: w, h: h };
  }

  function settingsChanged() {
    invalidateResult();
    if (state.img && !dimensions()) showStatus("Enter valid whole-number width and height (1–12000 px).", "err");
    else showStatus("");
  }

  /* Aspect lock */
  els.w.addEventListener("input", function () {
    var w = Number(els.w.value);
    if (els.lock.checked && Number.isInteger(w) && w > 0 && state.img) {
      els.h.value = Math.max(1, Math.round(w / state.ratio));
    }
    els.preset.value = "";
    settingsChanged();
  });
  els.h.addEventListener("input", function () {
    var h = Number(els.h.value);
    if (els.lock.checked && Number.isInteger(h) && h > 0 && state.img) {
      els.w.value = Math.max(1, Math.round(h * state.ratio));
    }
    els.preset.value = "";
    settingsChanged();
  });

  els.preset.addEventListener("change", function () {
    if (!els.preset.value) return;
    var parts = els.preset.value.split("x");
    els.w.value = parts[0];
    els.h.value = parts[1];
    settingsChanged();
  });
  els.format.addEventListener("change", settingsChanged);

  els.applyBtn.addEventListener("click", function () {
    if (!state.img || busy) return;
    invalidateResult();
    var size = dimensions();
    if (!size) {
      showStatus("Enter valid whole-number width and height (1–12000 px).", "err");
      return;
    }

    var mime = els.format.value ? "image/" + els.format.value :
      (/^image\/(png|jpeg|webp)$/.test(state.file.type) ? state.file.type : "image/jpeg");
    busy = true;
    [els.w, els.h, els.preset, els.lock, els.format, procEl, els.applyBtn].forEach(function (el) { el.disabled = true; });
    showStatus("Resizing…", "busy");
    if (isCloud() && state.file) cloudResize(size.w, size.h, mime);
    else localResize(size.w, size.h, mime);
  });

  function finishBusy() {
    busy = false;
    [els.w, els.h, els.preset, els.lock, els.format, procEl, els.applyBtn].forEach(function (el) { el.disabled = false; });
    els.downloadBtn.disabled = !state.blob;
  }

  function showResult(blob, w, h) {
    state.blob = blob;
    state.ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" }[blob.type] || "png";
    state.outputWidth = w;
    state.outputHeight = h;
    if (els.preview.src.startsWith("blob:")) URL.revokeObjectURL(els.preview.src);
    els.preview.src = URL.createObjectURL(blob);
    els.summary.innerHTML = stat(w + " × " + h, "New size") + stat(state.w + " × " + state.h, "Original") + stat(formatBytes(blob.size), "File size");
    els.previewPanel.classList.remove("hidden");
    els.previewPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    showStatus("Image resized. Ready to download.", "ok");
  }

  function localResize(w, h, mime) {
    try {

    var canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (mime === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(state.img, 0, 0, w, h);

    canvas.toBlob(function (blob) {
      if (!blob || blob.type !== mime) { showStatus("Export failed or the selected format is unsupported in this browser. Try another format.", "err"); finishBusy(); return; }
      showResult(blob, w, h);
      finishBusy();
    }, mime, 0.92);
    } catch (err) {
      showStatus("Could not resize image: " + (err.message || err), "err");
      finishBusy();
    }
  }

  function cloudResize(w, h, mime) {
    var fmt = mime === "image/jpeg" ? "jpg" : mime.split("/")[1];
    var stop = CloudTools.trackProcessing(function () {}, "your image");
    showStatus("Uploading to the cloud server…");
    CloudTools.post("/image/resize", {
      file: state.file, width: w, height: h, format: fmt
    }, function (pct) { showStatus("Uploading… " + pct + "%"); }).then(function (res) {
      stop();
      showStatus("");
      var blob = new Blob([res.bytes], { type: (res.type || mime).split(";")[0] });
      if (blob.type !== mime) throw new Error("Unexpected server image format");
      return CloudTools.toBlob(res.bytes, blob.type).then(function (image) {
        if (!image.w || !image.h || image.w !== w || image.h !== h) throw new Error("Unexpected server image");
        showResult(blob, w, h);
        finishBusy();
      });
    }).catch(function () {
      stop();
      showStatus("");
      toast("Cloud processing failed — resizing on your device instead. The earlier upload may have reached the server.", "info");
      localResize(w, h, mime);
    });


  }

  els.downloadBtn.addEventListener("click", function () {
    if (!busy && state.blob && !els.downloadBtn.disabled) downloadBlob(state.blob, baseName(state.name) + "-" + state.outputWidth + "x" + state.outputHeight + "." + state.ext);
  });

  function stat(v, k) {
    return "<div class='stat'><div class='v'>" + v + "</div><div class='k'>" + k + "</div></div>";
  }

})();
