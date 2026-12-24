/* QR Code Generator — qrcodejs, rendered locally */
"use strict";

(function () {

  var els = {
    text: document.getElementById("text"),
    size: document.getElementById("size"),
    fg: document.getElementById("fg"),
    bg: document.getElementById("bg"),
    ecl: document.getElementById("ecl"),
    genBtn: document.getElementById("gen-btn"),
    qrPanel: document.getElementById("qr-panel"),
    qrHolder: document.getElementById("qr-holder"),
    downloadBtn: document.getElementById("download-btn")
  };

  if (typeof QRCode === "undefined") { missingLib("qrcode.js"); return; }

  var lastPng = null;

  /* Render square, integer-sized modules with at least four quiet modules
     on every edge, inside the selected PNG dimensions. */
  function renderQr(text, size, fg, bg, level) {
    var temp = document.createElement("div");
    var qr = new QRCode(temp, { text: text, width: size, height: size,
      colorDark: fg, colorLight: bg, correctLevel: level });
    var matrix = qr._oQRCode;
    var count = matrix.getModuleCount();
    var moduleSize = Math.floor(size / (count + 8));
    if (moduleSize < 1) throw new Error("Increase the image size for this much text.");
    var offset = Math.floor((size - count * moduleSize) / 2);
    var canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = fg;
    for (var row = 0; row < count; row++) {
      for (var col = 0; col < count; col++) {
        if (matrix.isDark(row, col)) ctx.fillRect(offset + col * moduleSize, offset + row * moduleSize, moduleSize, moduleSize);
      }
    }
    return canvas;
  }

  els.genBtn.addEventListener("click", function () {
    lastPng = null;
    els.qrPanel.classList.add("hidden");
    els.qrHolder.innerHTML = "";
    var text = els.text.value;
    if (!text.trim()) { toast("Enter some text or a URL first.", "err"); return; }
    if (els.fg.value === els.bg.value) { toast("Choose different foreground and background colors.", "err"); return; }
    try {
      var canvas = renderQr(text, Number(els.size.value), els.fg.value, els.bg.value, QRCode.CorrectLevel[els.ecl.value]);
      canvas.style.width = "100%";
      canvas.style.height = "auto";
      canvas.style.display = "block";
      els.qrHolder.appendChild(canvas);
      lastPng = canvas.toDataURL("image/png");
      els.qrPanel.classList.remove("hidden");
      els.qrPanel.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      toast("Could not generate QR code. Try less text, a larger size, or lower error correction.", "err");
    }
  });

  els.downloadBtn.addEventListener("click", function () {
    if (!lastPng) { toast("Generate a QR code first.", "err"); return; }
    var a = document.createElement("a");
    a.href = lastPng;
    a.download = "qr-code.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  /* Regenerate automatically when options change if a code is showing */
  [els.size, els.fg, els.bg, els.ecl].forEach(function (el) {
    el.addEventListener("change", function () {
      if (!els.qrPanel.classList.contains("hidden")) els.genBtn.click();
    });
  });

})();
