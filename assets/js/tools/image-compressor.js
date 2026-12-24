/* Image Compressor — main-thread controller for the compression worker */
"use strict";

(function () {

  var files = [];          /* { file, id } */
  var results = [];
  /* Files the cloud could not handle, processed on the device instead. */
  var localFallbacks = 0;
  var uid = 0;

  var EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

  var dropzone = makeDropzone({
    el: document.getElementById("dropzone"),
    accept: "image/",
    multiple: true,
    onFiles: function (list) {
      var heic = 0;
      list.forEach(function (f) {
        if (f.type.indexOf("image/") === 0) {
          files.push({ file: f, id: ++uid });
          var t = f.type.toLowerCase();
          var n = f.name.toLowerCase();
          if (t.indexOf("heic") > -1 || t.indexOf("heif") > -1 || n.indexOf(".heic") > -1 || n.indexOf(".heif") > -1) heic++;
        }
      });
      renderFiles();
      if (heic && els.proc.value === "local") {
        showMsg(heic + " added file" + (heic > 1 ? "s are" : " is") +
          " an iPhone (HEIC) photo — browsers cannot open HEIC locally. Switch 'Processing' to Cloud to compress " + (heic > 1 ? "them" : "it") + ".", "info");
      }
    }
  });

  var els = {
    mode: document.getElementById("mode"),
    targetOpt: document.getElementById("opt-target"),
    qualityOpt: document.getElementById("opt-quality"),
    qualityVal: document.getElementById("quality-val"),
    quality: document.getElementById("quality"),
    compressBtn: document.getElementById("compress-btn"),
    clearBtn: document.getElementById("clear-btn"),
    fileList: document.getElementById("dropzone").parentElement,
    progressWrap: document.getElementById("progress-wrap"),
    progressBar: document.getElementById("progress-bar"),
    msg: document.getElementById("msg"),
    resultsPanel: document.getElementById("results-panel"),
    results: document.getElementById("results"),
    summary: document.getElementById("summary"),
    zipBtn: document.getElementById("zip-btn"),
    format: document.getElementById("format"),
    targetKb: document.getElementById("target-kb"),
    targetUnit: document.getElementById("target-unit"),
    maxDim: document.getElementById("max-dim"),
    proc: document.getElementById("proc"),
    procNote: document.getElementById("proc-note")
  };

  els.mode.addEventListener("change", function () {
    var target = els.mode.value === "target";
    els.targetOpt.classList.toggle("hidden", !target);
    els.qualityOpt.classList.toggle("hidden", target);
    updateProcNote();
  });

  function cloudSupported() {
    var bytes = Number(els.targetKb.value) * Number(els.targetUnit.value);
    return els.mode.value === "target" && els.format.value === "jpeg" &&
      !els.maxDim.value && Number.isSafeInteger(bytes) && bytes >= 1024 && bytes % 1024 === 0;
  }

  function updateProcNote() {
    if (!els.procNote) return;
    if (els.proc.value === "cloud") {
      if (!cloudSupported()) {
        els.procNote.textContent = "These settings require Local processing: Cloud supports whole-KB target sizes, JPEG compression and no custom maximum dimension. Your selections are preserved and this run will stay on your device; no files will be uploaded.";
        return;
      }
      els.procNote.textContent = "Cloud mode: JPEG compression with a whole-KB target; if compression does not help, the original file may be returned. Images are uploaded to our own processing server, compressed with optimized libraries, and may use temporary files during processing. HEIC (iPhone) photos are also supported. If the server is busy, the tool falls back to local processing automatically.";
    } else {
      els.procNote.textContent = "How it works (local): compression runs entirely on your device — nothing ever leaves it. Works offline too.";
    }
  }
  if (els.proc) els.proc.addEventListener("change", updateProcNote);
  [els.format, els.maxDim, els.targetKb, els.targetUnit].forEach(function (el) {
    el.addEventListener("input", updateProcNote);
    el.addEventListener("change", updateProcNote);
  });
  updateProcNote();

  els.quality.addEventListener("input", function () {
    els.qualityVal.textContent = els.quality.value + "%";
  });

  els.clearBtn.addEventListener("click", function () {
    files.forEach(function (item) { if (item.url) URL.revokeObjectURL(item.url); });
    files = [];
    results = [];
    renderFiles();
    els.resultsPanel.classList.add("hidden");
    els.msg.className = "msg";
  });

  function renderFiles() {
    var listEl = document.getElementById("file-list");
    if (!listEl) {
      listEl = document.createElement("div");
      listEl.id = "file-list";
      listEl.className = "file-list mt hidden";
      document.getElementById("dropzone").insertAdjacentElement("afterend", listEl);
    }
    if (!files.length) {
      listEl.classList.add("hidden");
      els.compressBtn.disabled = true;
      els.clearBtn.disabled = true;
      return;
    }
    listEl.classList.remove("hidden");
    els.compressBtn.disabled = false;
    els.clearBtn.disabled = false;
    listEl.innerHTML = "";
    files.forEach(function (item) {
      if (!item.url) item.url = URL.createObjectURL(item.file);
      var row = renderFileRow(item.file, {
        url: item.url,
        onRemove: function () {
          if (item.url) URL.revokeObjectURL(item.url);
          files = files.filter(function (x) { return x.id !== item.id; });
          renderFiles();
        }
      });
      listEl.appendChild(row);
    });
  }

  function showMsg(text, kind) {
    els.msg.textContent = text;
    els.msg.className = "msg " + (kind || "info");
  }

  els.compressBtn.addEventListener("click", run);
  function run() {
    if (!files.length) return;
    if (els.proc.value === "cloud" && cloudSupported()) { runCloud(); return; }
    if (els.proc.value === "cloud") { updateProcNote(); showMsg("Using Local to preserve your settings. No files will be uploaded.", "info"); }
    localFallbacks = 0;
    if (!("Worker" in window)) {
      showMsg("Your browser does not support Web Workers — compression will run on the main thread and may briefly freeze the page.", "info");
    }

    els.compressBtn.disabled = true;
    els.progressWrap.classList.remove("hidden");
    els.progressBar.style.width = "4%";
    els.resultsPanel.classList.add("hidden");

    var mode = els.mode.value;
    var payload = {
      type: "compress-batch",
      mime: { jpeg: "image/jpeg", webp: "image/webp" }[els.format.value],
      quality: parseInt(els.quality.value, 10) / 100,
      maxDim: parseInt(els.maxDim.value, 10) || 0,
      targetBytes: 0,
      files: files.map(function (item) {
        return { file: item.file, name: item.file.name, index: item.id };
      })
    };
    if (mode === "target") {
      var amount = parseFloat(els.targetKb.value);
      if (!amount || amount <= 0) { showMsg("Enter a valid target size.", "err"); els.compressBtn.disabled = false; return; }
      payload.targetBytes = Math.round(amount * parseInt(els.targetUnit.value, 10));
    }

    var worker = new Worker("../assets/js/compress-worker.js");
    worker.onmessage = function (e) {
      var m = e.data;
      if (m.type === "progress") {
        els.progressBar.style.width = Math.round((m.done / m.total) * 100) + "%";
      }
      if (m.type === "done") {
        worker.terminate();
        finish(m.results, m.totalSaved);
      }
    };
    worker.onerror = function (err) {
      worker.terminate();
      els.compressBtn.disabled = false;
      els.progressWrap.classList.add("hidden");
      showMsg("Compression failed: " + (err.message || "unknown error"), "err");
    };
    worker.postMessage(payload);
  }

  /* Run a local worker batch for a subset of files (cloud fallback). */
  function runLocalBatch(indices) {
    return new Promise(function (resolve) {
      var payload = {
        type: "compress-batch",
        mime: { jpeg: "image/jpeg", webp: "image/webp" }[els.format.value],
        quality: parseInt(els.quality.value, 10) / 100,
        maxDim: parseInt(els.maxDim.value, 10) || 0,
        targetBytes: 0,
        files: indices.map(function (i) {
          return { file: files[i].file, name: files[i].file.name, index: files[i].id };
        })
      };
      if (els.mode.value === "target") {
        var amount = parseFloat(els.targetKb.value);
        payload.targetBytes = amount ? Math.round(amount * parseInt(els.targetUnit.value, 10)) : 0;
      }
      var worker = new Worker("../assets/js/compress-worker.js");
      worker.onmessage = function (e) {
        if (e.data.type === "done") { worker.terminate(); resolve(e.data.results); }
      };
      worker.onerror = function () {
        worker.terminate();
        resolve(indices.map(function () { return { error: "local retry failed" }; }));
      };
      worker.postMessage(payload);
    });
  }

  /* Cloud path: every image is uploaded to the server for processing. */
  function runCloud() {
    els.compressBtn.disabled = true;
    els.progressWrap.classList.remove("hidden");
    els.progressBar.style.width = "4%";
    els.resultsPanel.classList.add("hidden");

    var mode = els.mode.value;
    var targetKb = 0;
    if (mode === "target") {
      var amount = parseFloat(els.targetKb.value);
      if (!amount || amount <= 0) {
        showMsg("Enter a valid target size.", "err");
        els.compressBtn.disabled = false;
        els.progressWrap.classList.add("hidden");
        return;
      }
      targetKb = Math.max(1, Math.round(amount * parseInt(els.targetUnit.value, 10) / 1024));
    }
    var fmtKey = els.format.value === "webp" ? "webp" : "jpg";
    localFallbacks = 0;
    var out = [];
    var chain = Promise.resolve();
    files.forEach(function (item) {
      chain = chain.then(function () {
        var f = item.file;
        var stopProc = null;
        showMsg("Uploading " + f.name + " to the cloud server…", "info");
        return window.CloudTools.post("/image/compress", {
          file: f,
          level: "medium",
          target_kb: targetKb
        }, function (pct) {
          showMsg("Uploading " + f.name + "… " + pct + "%", "info");
        }, function (attempt) {
          if (stopProc) { stopProc(); stopProc = null; }
          showMsg("Cloud server did not respond — retrying once…", "info");
        }, function () {
          if (!stopProc) stopProc = window.CloudTools.trackProcessing(showMsg, f.name, els.msg);
        }).then(function (res) {
          if (stopProc) { stopProc(); stopProc = null; }
          var type = res.kept ? (res.type || "image/jpeg") : (fmtKey === "webp" ? "image/webp" : "image/jpeg");
          return window.CloudTools.toBlob(res.bytes, type).then(function (d) {
            out.push({
              name: f.name,
              blob: d.blob,
              size: res.bytes.length,
              originalSize: f.size,
              width: d.w,
              height: d.h,
              resized: !!res.resized
            });
          });
        }).catch(function (err) {
          if (stopProc) { stopProc(); stopProc = null; }
          out.push({ name: f.name, error: String((err && err.message) || err) });
        }).then(function () {
          els.progressBar.style.width = Math.round((out.length / files.length) * 96) + "%";
        });
      });
    });

    chain.then(function () {
      var failedIdx = [];
      out.forEach(function (r, i) { if (r.error) failedIdx.push(i); });
      var fix = failedIdx.length
        ? runLocalBatch(failedIdx).then(function (localRes) {
            failedIdx.forEach(function (idx, k) {
              if (localRes[k] && !localRes[k].error) out[idx] = localRes[k];
            });
            localFallbacks += failedIdx.length;
            if (failedIdx.length === files.length) {
              showMsg("Cloud server unavailable — every file was processed on your device instead. Earlier uploads may have reached the server.", "info");
            } else {
              showMsg("Cloud server unavailable for " + failedIdx.length + " file" +
                (failedIdx.length > 1 ? "s" : "") +
                " — processed on your device instead. Earlier uploads may have reached the server.", "info");
            }
          })
        : Promise.resolve();
      return fix.then(function () {
        var totalSaved = 0;
        out.forEach(function (r) { if (!r.error) totalSaved += Math.max(0, r.originalSize - r.size); });
        els.progressBar.style.width = "100%";
        finish(out, totalSaved);
      });
    });
  }

  function finish(res, totalSaved) {
    results = res;
    els.compressBtn.disabled = false;
    els.progressWrap.classList.add("hidden");
    var ok = res.filter(function (r) { return !r.error; });
    var failed = res.length - ok.length;

    if (!ok.length) {
      showMsg("All files failed to compress: " + failReason(res[0] && res[0].error), "err");
      els.results.innerHTML = "";
      renderFailed(res);
      return;
    }

    if (totalSaved > 0) Savings.add(totalSaved);

    var totalBefore = ok.reduce(function (a, r) { return a + r.originalSize; }, 0);
    var totalAfter = ok.reduce(function (a, r) { return a + r.size; }, 0);

    var failBadge = failed ? " <span class='delta-bad'>" + failed + " failed</span>" : "";
    els.summary.innerHTML =
      stat(formatBytes(totalBefore), "Before") +
      stat(formatBytes(totalAfter), "After") +
      stat("−" + formatBytes(Math.max(0, totalBefore - totalAfter)), "Total saved", true) +
      stat(ok.length + failBadge, "Images");

    els.results.innerHTML = "";
    ok.forEach(function (r) {
      var ext = EXT[r.blob.type] || "jpg";
      var pct = r.originalSize ? Math.round(100 - (r.size / r.originalSize) * 100) : 0;
      var wasResized = r.resized || (r.origWidth && (r.origWidth !== r.width || r.origHeight !== r.height));

      var dl = document.createElement("button");
      dl.className = "btn btn-secondary btn-sm";
      dl.textContent = "Download";
      dl.addEventListener("click", function () {
        downloadBlob(r.blob, baseName(r.name) + "." + ext);
      });

      var row = renderFileRow(new File([], r.name), {
        url: URL.createObjectURL(r.blob),
        nameHtml: escapeHtml(baseName(r.name)) + "." + ext,
        sizeHtml: formatBytes(r.originalSize) + " → <b>" + formatBytes(r.size) + "</b>" +
          (pct > 0 ? " <span class='delta-good'>−" + pct + "%</span>" : "") +
          " · " + r.width + "×" + r.height +
          (wasResized ? " · <span title='Slightly reduced to keep the image sharp at this size'>auto-resized</span>" : ""),
        controls: [dl]
      });
      row.classList.add("done");
      els.results.appendChild(row);
    });

    renderFailed(res.filter(function (r) { return r.error; }));
    els.resultsPanel.classList.remove("hidden");
    els.zipBtn.style.display = ok.length > 1 ? "" : "none";
    showMsg("Done! " + ok.length + " image" + (ok.length > 1 ? "s" : "") + " compressed. " +
      (localFallbacks
        ? "The cloud server was unavailable, so " +
          (localFallbacks === files.length ? "every file was" : localFallbacks + " file(s) were") +
          " processed on your device instead; earlier uploads may have reached the server. "
        : "") +
      (failed ? failed + " file(s) could not be processed (" + failReason(res.filter(function (r) { return r.error; })[0] && res.filter(function (r) { return r.error; })[0].error) + ")." : ""), failed ? "info" : "ok");
    els.resultsPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* Human-readable reason for a failed file, with a Cloud hint when
     the browser simply cannot decode the format (HEIC photos etc.). */
  function failReason(err) {
    var msg = String(err || "unknown error");
    var low = msg.toLowerCase();
    if (low.indexOf("decode") > -1 || low.indexOf("heic") > -1 || low.indexOf("heif") > -1) {
      return msg + " — this file type cannot be opened by your browser (e.g. an iPhone HEIC photo). Switch 'Processing' to Cloud and try again";
    }
    return msg;
  }

  /* List the files that could not be processed, with their reason. */
  function renderFailed(failedRes) {
    if (!failedRes || !failedRes.length) return;
    els.results.innerHTML = els.results.innerHTML || "";
    failedRes.forEach(function (r) {
      var row = renderFileRow(null, {
        thumb: false,
        nameHtml: escapeHtml(r.name || "file") + " <span class='delta-bad'>failed</span>",
        sizeHtml: escapeHtml(failReason(r.error))
      });
      els.results.appendChild(row);
    });
    els.resultsPanel.classList.remove("hidden");
  }

  function stat(v, k, good) {
    return "<div class='stat" + (good ? " good" : "") + "'><div class='v'>" + v + "</div><div class='k'>" + k + "</div></div>";
  }

  els.zipBtn.addEventListener("click", async function () {
    var ok = results.filter(function (r) { return !r.error; });
    if (!ok.length) return;
    if (typeof JSZip === "undefined") { toast("JSZip library not loaded — run bash build.sh (see README).", "err"); return; }
    var zip = new JSZip();
    ok.forEach(function (r) {
      var ext = EXT[r.blob.type] || "jpg";
      zip.file(baseName(r.name) + "." + ext, r.blob);
    });
    els.zipBtn.disabled = true;
    var blob = await zip.generateAsync({ type: "blob" });
    downloadBlob(blob, "compressed-images.zip");
    els.zipBtn.disabled = false;
  });

})();
