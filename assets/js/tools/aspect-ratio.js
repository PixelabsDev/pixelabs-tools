/* Aspect Ratio Calculator — fully local */
"use strict";

(function () {

  var els = {
    presets: document.getElementById("presets"),
    rw: document.getElementById("rw"),
    rh: document.getElementById("rh"),
    side: document.getElementById("side"),
    px: document.getElementById("px"),
    result: document.getElementById("result"),
    sizes: document.getElementById("sizes")
  };

  var LONG_EDGES = [720, 1080, 1200, 1280, 1920, 2560, 3840];
  // A named preset applies only when BOTH pixel dimensions match.
  var EXACT_NAMES = {
    "1280x720": "HD / 720p · YouTube thumbnail",
    "1920x1080": "Full HD / 1080p",
    "2560x1440": "QHD / 1440p",
    "3840x2160": "4K UHD",
    "1080x1080": "Instagram square post",
    "1080x1920": "Instagram story"
  };

  function compute() {
    var rw = Number(els.rw.value);
    var rh = Number(els.rh.value);
    if (!Number.isFinite(rw) || !Number.isFinite(rh) || rw <= 0 || rh <= 0) { els.result.textContent = "Enter a valid ratio."; els.result.className = "msg err"; els.sizes.innerHTML = ""; return; }
    var px = Number(els.px.value);
    var ratio = rw / rh;
    if (!Number.isFinite(ratio) || ratio <= 0) { els.result.textContent = "Enter a valid ratio."; els.result.className = "msg err"; els.sizes.innerHTML = ""; return; }

    var out;
    var validPx = Number.isSafeInteger(px) && px > 0;
    if (!validPx) {
      out = "Enter a positive whole number of pixels.";
    } else if (els.side.value === "w") {
      var h = Math.round(px / ratio);
      if (h < 1 || !Number.isSafeInteger(h)) { validPx = false; out = "The calculated height is outside the supported pixel range."; } else out = "Width " + px + " px  →  Height " + h + " px   (" + ratio.toFixed(4).replace(/0+$/, "").replace(/\.$/, "") + ":1)";
    } else {
      var w = Math.round(px * ratio);
      if (w < 1 || !Number.isSafeInteger(w)) { validPx = false; out = "The calculated width is outside the supported pixel range."; } else out = "Height " + px + " px  →  Width " + w + " px   (" + ratio.toFixed(4).replace(/0+$/, "").replace(/\.$/, "") + ":1)";
    }
    els.result.textContent = out;
    els.result.className = validPx ? "msg ok" : "msg err";

    /* size table */
    els.sizes.innerHTML = "";
    var table = document.createElement("div");
    LONG_EDGES.forEach(function (long) {
      var w, h;
      if (ratio >= 1) { w = long; h = Math.round(long / ratio); }
      else { h = long; w = Math.round(long * ratio); }
      if (w < 1 || h < 1) return;
      var name = EXACT_NAMES[w + "x" + h] || "Long edge: " + long + " px";
      var r = renderFileRow(null, {
        thumb: false,
        nameHtml: escapeHtml(name),
        sizeHtml: escapeHtml(w + " × " + h + " px")
      });
      table.appendChild(r);
    });
    els.sizes.appendChild(table);
  }

  [els.rw, els.rh, els.px].forEach(function (el) {
    el.addEventListener("input", compute);
  });
  els.side.addEventListener("change", compute);

  els.presets.addEventListener("click", function (e) {
    var btn = e.target.closest("button[data-w]");
    if (!btn) return;
    els.rw.value = btn.getAttribute("data-w");
    els.rh.value = btn.getAttribute("data-h");
    compute();
  });

  compute();

})();
