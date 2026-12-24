/* PDF Split & Extract — extract page ranges or split into single pages */
"use strict";

(function () {

  if (typeof PDFLib === "undefined") { missingLib("pdf-lib"); return; }
  var { PDFDocument } = PDFLib;

  var state = { file: null, pageCount: 0 };

  var els = {
    dropzone: document.getElementById("dropzone"),
    editor: document.getElementById("editor"),
    docInfo: document.getElementById("doc-info"),
    mode: document.getElementById("mode"),
    rangeWrap: document.getElementById("range-wrap"),
    range: document.getElementById("range"),
    runBtn: document.getElementById("run-btn"),
    clearBtn: document.getElementById("clear-btn"),
    msg: document.getElementById("msg")
  };

  makeDropzone({
    el: els.dropzone,
    accept: "pdf",
    multiple: false,
    paste: false,
    onFiles: function (list) { load(list[0]); }
  });

  /* ---- Local / Cloud toggle ---- */
  var procEl = document.getElementById("proc");
  var procNote = document.getElementById("proc-note");
  function isCloud() { return procEl && procEl.value === "cloud"; }
  function updateProcNote() {
    if (!procNote) return;
    if (els.mode.value === "split") { procNote.textContent = "Individual page ZIP creation runs locally on your device."; return; }
    procNote.textContent = isCloud()
      ? "Cloud mode: the file is uploaded to our own processing server, processed, and may use temporary files during processing. If the server is busy, the tool falls back to local processing automatically."
      : "How it works (local): everything runs on your device — nothing ever leaves it. Works offline too.";
  }
  if (procEl) procEl.addEventListener("change", updateProcNote);
  updateProcNote();


  els.mode.addEventListener("change", function () {
    var extract = els.mode.value === "extract";
    els.rangeWrap.style.visibility = extract ? "visible" : "hidden";
    procEl.disabled = !extract;
    if (!extract) procEl.value = "local";
    updateProcNote();
  });

  /* A PDF can be "protected": an owner password set, or a permissions lock that
     forbids copying or editing. Banks, textbooks and downloaded forms often ship
     this way, and they open normally, so nothing looks wrong. pdf-lib cannot
     decrypt one, and if it is told to ignore the encryption it will happily write
     out a file that no viewer can open. So never pass ignoreEncryption here: let
     the load fail and say so instead of handing back a broken file. */
  var PROTECTED_MSG = 'A protected PDF cannot be rewritten in your browser. It carries an owner password or a permissions lock — which question banks, textbooks and downloaded forms often have. It opens normally, but rewriting it here would hand you back a file that will not open. Use Cloud mode instead: the server may handle PDFs with supported permissions locks, and temporary files may be used during processing.';

  function isProtected(err) {
    return /encrypt/i.test(String((err && err.message) || err));
  }

  function load(file) {
    if (!file || (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name))) {
      toast("Please choose a PDF file.", "err");
      return;
    }
    readFileAsArrayBuffer(file).then(async function (buf) {
      /* Remember the file before loading it: if it turns out to be protected,
         Cloud mode can still do the job and it needs the file. */
      state.file = file;
      var doc;
      try {
        doc = await PDFDocument.load(buf);
      } catch (err) {
        if (isProtected(err)) {
          els.editor.classList.remove("hidden");
          showMsg(PROTECTED_MSG, "err");
          els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
          toast("This PDF is protected — see the note below.", "err");
          return;
        }
        throw err;
      }
      state.pageCount = doc.getPageCount();
      els.docInfo.innerHTML = "<b>" + escapeHtml(file.name) + "</b> — " + state.pageCount +
        " page" + (state.pageCount === 1 ? "" : "s") + " · " + formatBytes(file.size);
      els.range.placeholder = "1-" + state.pageCount;
      els.editor.classList.remove("hidden");
      els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
      showMsg("", "");
    }).catch(function (err) {
      toast("Could not read that PDF: " + (err.message || "invalid file"), "err");
    });
  }

  els.clearBtn.addEventListener("click", function () {
    state.file = null;
    els.editor.classList.add("hidden");
    els.msg.className = "msg";
  });

  /* Parse "1-3, 5, 8-10" into zero-based page indices, with validation */
  function parseRange(str, max) {
    var out = [];
    var seen = {};
    if (!str.trim() || str.trim().toLowerCase() === "all") return Array.from({ length: max }, function (_, i) { return i; });
    var parts = str.split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    if (!parts.length) throw new Error("Enter at least one page or range.");
    parts.forEach(function (part) {
      var m = part.match(/^(\d+)\s*-\s*(\d+)$/);
      var a, b;
      if (m) {
        a = parseInt(m[1], 10); b = parseInt(m[2], 10);
        if (a > b) { var t = a; a = b; b = t; }
      } else if (/^\d+$/.test(part)) {
        a = b = parseInt(part, 10);
      } else {
        throw new Error('"' + part + '" is not a valid page or range.');
      }
      if (a < 1 || b > max) throw new Error("Pages must be between 1 and " + max + ".");
      for (var i = a; i <= b; i++) {
        if (!seen[i]) { seen[i] = true; out.push(i - 1); }
      }
    });
    return out;
  }

  els.runBtn.addEventListener("click", async function () {
    if (!state.file) return;
    if (isCloud() && els.mode.value === "extract") { cloudExtract(); return; }
    localRun();
  });

  function cloudExtract() {
    els.runBtn.disabled = true;
    var stop = CloudTools.trackProcessing(showMsg, "your PDF");
    CloudTools.post("/pdf/split", {
      file: state.file, pages: els.range.value || "all"
    }, function (pct) { showMsg("Uploading… " + pct + "%", "info"); }).then(function (res) {
      stop();
      var blob = new Blob([res.bytes], { type: "application/pdf" });
      downloadBlob(blob, baseName(state.file.name) + "-extract.pdf");
      showMsg("Done! Extracted on the server (" + formatBytes(blob.size) + ").", "ok");
      els.runBtn.disabled = false;
    }).catch(function () {
      stop();
      showMsg("Cloud server unavailable — extracting on your device instead. The earlier upload may have reached the server.", "info");
      localRun();
    });
  }

  async function localRun() {
    if (!state.file) return;
    els.runBtn.disabled = true;

    try {
      var buf = await readFileAsArrayBuffer(state.file);
      var src;
      try {
        src = await PDFDocument.load(buf);
      } catch (err) {
        if (isProtected(err)) { showMsg(PROTECTED_MSG, "err"); els.runBtn.disabled = false; return; }
        throw err;
      }

      if (els.mode.value === "extract") {
        var indices = parseRange(els.range.value, state.pageCount);
        var out = await PDFDocument.create();
        var pages = await out.copyPages(src, indices);
        pages.forEach(function (p) { out.addPage(p); });
        var bytes = await out.save();
        var blob = new Blob([bytes], { type: "application/pdf" });
        downloadBlob(blob, baseName(state.file.name) + "-extract.pdf");
        showMsg("Done! Extracted " + indices.length + " page" + (indices.length === 1 ? "" : "s") +
          " (" + formatBytes(blob.size) + ").", "ok");
      } else {
        showMsg("Splitting " + state.pageCount + " pages…", "info");
        if (typeof JSZip === "undefined") throw new Error("JSZip library not loaded — run bash build.sh (see README).");
        var zip = new JSZip();
        for (var i = 0; i < state.pageCount; i++) {
          var one = await PDFDocument.create();
          var p = await one.copyPages(src, [i]);
          one.addPage(p[0]);
          var b = await one.save();
          zip.file(baseName(state.file.name) + "-page-" + (i + 1) + ".pdf", b);
        }
        var zipBlob = await zip.generateAsync({ type: "blob" });
        downloadBlob(zipBlob, baseName(state.file.name) + "-split.zip");
        showMsg("Done! " + state.pageCount + " single-page PDFs bundled into a ZIP (" + formatBytes(zipBlob.size) + ").", "ok");
      }
    } catch (err) {
      showMsg(err.message || String(err), "err");
    }
    els.runBtn.disabled = false;
  }

  function showMsg(text, kind) {
    els.msg.textContent = text;
    els.msg.className = text ? "msg " + (kind || "info") : "msg";
  }

})();
