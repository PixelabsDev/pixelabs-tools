/* Image Metadata (EXIF) — view what a photo reveals, then strip it clean */
"use strict";

(function () {

  if (typeof exifr === "undefined") { missingLib("exifr"); return; }

  var state = { file: null, bytes: null, ext: "" };
  var revision = 0;

  var els = {
    dropzone: document.getElementById("dropzone"),
    editor: document.getElementById("editor"),
    preview: document.getElementById("preview"),
    out: document.getElementById("meta-out"),
    removeBtn: document.getElementById("remove-btn"),
    msg: document.getElementById("msg"),
    note: document.getElementById("remove-note")
  };

  makeDropzone({ el: els.dropzone, accept: "image/", onFiles: function (files) { load(files[0]); } });

  function showMsg(text, kind) {
    els.msg.textContent = text;
    els.msg.className = "msg " + (kind || "info");
  }

  function load(file) {
    if (!file || !/^image\//.test(file.type)) {
      toast("That file is not an image.", "err");
      return;
    }
    var current = ++revision;
    state.bytes = null;
    els.removeBtn.disabled = true;
    els.note.textContent = "";
    state.file = file;
    state.ext = (file.name.split(".").pop() || "").toLowerCase();
    showMsg("Reading metadata…", "busy");
    els.out.innerHTML = "";
    if (els.preview.src.startsWith("blob:")) URL.revokeObjectURL(els.preview.src);
    els.preview.src = URL.createObjectURL(file);

    readFileAsArrayBuffer(file).then(function (ab) {
      if (current !== revision) return null;
      state.bytes = new Uint8Array(ab);

      /* exifr cannot read WebP containers directly, but a WebP EXIF chunk
         holds a plain TIFF blob — extract it and hand that to exifr. */
      var toParse = file;
      if (detect(state.bytes) === "webp") {
        var eb = webpExifChunk(state.bytes);
        if (eb) toParse = eb;
        else { render({}, current); return null; }
      }
      return exifr.parse(toParse, {
        tiff: true, exif: true, gps: true, ifd0: true,
        interop: true, xmp: true,
        reviveValues: true, translateValues: true
      });
    }).then(function (meta) {
      if (meta !== null && current === revision) render(meta || {}, current);
    }).catch(function () {
      if (current === revision) render({}, current);
    });

    els.editor.classList.remove("hidden");
    els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- rendering ---------- */

  var CAMERA_KEYS = ["Make", "Model", "LensMake", "LensModel", "BodySerialNumber",
    "FNumber", "ExposureTime", "ISO", "ISOSpeedRatings", "FocalLength",
    "FocalLengthIn35mmFormat", "Flash", "WhiteBalance", "MeteringMode", "ExposureProgram"];
  var DATE_KEYS = ["DateTimeOriginal", "CreateDate", "ModifyDate", "DateTime", "SubSecTimeOriginal"];

  function fmt(key, v) {
    if (v instanceof Date) {
      return v.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) +
        ", " + v.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
    }
    if (key === "ExposureTime" && typeof v === "number" && v > 0 && v < 1) {
      return "1/" + Math.round(1 / v) + " s";
    }
    if (key === "ExposureTime" && typeof v === "number") return v + " s";
    if (key === "FNumber" && typeof v === "number") return "f/" + v;
    if (key === "FocalLength" && typeof v === "number") return v + " mm";
    if (typeof v === "number" && Math.abs(v) < 0.001 && v !== 0) return v.toExponential(4);
    if (Array.isArray(v)) return v.join(", ");
    return String(v);
  }

  var ICONS = {
    file: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    gps: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    camera: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
    clock: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    list: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/></svg>'
  };

  function row(k, v) {
    return '<div class="file-row kv-row">' +
      '<div class="meta"><div class="name">' + escapeHtml(k) + '</div></div>' +
      '<div class="kv-val">' + escapeHtml(v) + '</div></div>';
  }

  function section(iconSvg, title, html) {
    return '<h3 class="meta-section-title">' + iconSvg + '<span>' + title + '</span></h3>' + html;
  }

  function render(meta, current) {
    if (current !== revision) return;
    var used = {};
    var html = "";

    /* basic file info */
    var dims = "";
    var img = new Image();
    img.onload = function () {
      dims = img.naturalWidth + " × " + img.naturalHeight + " px";
      finish();
    };
    img.onerror = finish;
    img.src = els.preview.src;

    function finish() {
      if (current !== revision) return;
      var info = [
        ["File name", state.file.name],
        ["File size", formatBytes(state.file.size)],
        ["Dimensions", dims || "—"],
        ["Format", (state.file.type || "image").replace("image/", "").toUpperCase()]
      ];
      html += section(ICONS.file, "File", info.map(function (r) { return row(r[0], r[1]); }).join(""));

      /* GPS */
      var lat = meta.latitude, lon = meta.longitude;
      if (typeof lat === "number" && typeof lon === "number") {
        used.latitude = used.longitude = true;
        html += section(ICONS.gps, "Location (GPS)", row("Latitude", lat.toFixed(6)) + row("Longitude", lon.toFixed(6)) +
          '<p class="muted note-xs mt-xs">Your exact position is embedded in this photo — ' +
          '<a href="https://www.google.com/maps?q=' + lat + "," + lon + '" target="_blank" rel="noopener">see it on Google Maps</a>.</p>');
      }

      /* camera */
      var cam = [];
      CAMERA_KEYS.forEach(function (k) {
        if (meta[k] !== undefined && meta[k] !== null && meta[k] !== "") {
          used[k] = true;
          cam.push(row(k, fmt(k, meta[k])));
        }
      });
      if (cam.length) html += section(ICONS.camera, "Camera &amp; photo", cam.join(""));

      /* dates */
      var dates = [];
      DATE_KEYS.forEach(function (k) {
        if (meta[k] !== undefined && meta[k] !== null) {
          used[k] = true;
          dates.push(row(k, fmt(k, meta[k])));
        }
      });
      if (dates.length) html += section(ICONS.clock, "Date &amp; time", dates.join(""));

      /* everything else */
      var other = [];
      Object.keys(meta).forEach(function (k) {
        if (used[k]) return;
        var v = meta[k];
        if (v === null || v === undefined || typeof v === "object") return;
        other.push(row(k, fmt(k, v)));
      });
      if (other.length) html += section(ICONS.list, "Other tags (" + other.length + ")", other.join(""));

      var kind = detect(state.bytes);
      var stripped = kind === "jpeg" ? stripJpeg(state.bytes)
        : kind === "png" ? stripPng(state.bytes) : kind === "webp" ? stripWebp(state.bytes) : null;
      var removable = stripped && stripped.length < state.bytes.length;
      if (!(typeof lat === "number" && typeof lon === "number") && !cam.length && !dates.length && !other.length) {
        html += removable
          ? '<p class="msg info">Additional metadata or comments can be removed from this image.</p>'
          : '<p class="msg info">No readable EXIF / GPS / XMP tags found.</p>';
      }
      els.removeBtn.disabled = !removable;
      els.note.textContent = kind === "jpeg" ? "Removing EXIF orientation may change how a rotated JPEG is displayed." : "";
      els.out.innerHTML = html;
      showMsg("", "");

      /* removal support */
      if (!kind) {
        els.removeBtn.disabled = true;
        els.note.textContent = "This image format cannot be cleaned locally (byte-level stripping supports JPG, PNG and WEBP). Convert it to JPG with our Image Converter first.";
      }
    }
  }

  /* ---------- lossless metadata stripping ---------- */

  function detect(b) {
    if (!b || b.length < 12) return null;
    if (b[0] === 0xFF && b[1] === 0xD8) return "jpeg";
    if (b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71) return "png";
    if (b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 &&
        b[8] === 87 && b[9] === 69 && b[10] === 66 && b[11] === 80) return "webp";
    return null;
  }

  /* Pull the raw TIFF/EXIF payload out of a WebP's EXIF chunk. */
  function webpExifChunk(b) {
    var i = 12;
    while (i + 8 <= b.length) {
      var fcc = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
      var len = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
      if (i + 8 + len > b.length) return null;
      if (fcc === "EXIF") return b.subarray(i + 8, i + 8 + len);
      i += 8 + len + (len & 1);
    }
    return null;
  }

  function concat(chunks) {
    var total = 0;
    for (var i = 0; i < chunks.length; i++) total += chunks[i].length;
    var out = new Uint8Array(total);
    var o = 0;
    for (var j = 0; j < chunks.length; j++) { out.set(chunks[j], o); o += chunks[j].length; }
    return out;
  }

  /* JPEG: keep only the image itself (SOI + JFIF APP0 + image segments) */
  function stripJpeg(b) {
    var chunks = [b.subarray(0, 2)];
    var i = 2;
    while (i + 1 < b.length) {
      if (b[i] !== 0xFF) return null;
      var m = b[i + 1];
      if (m === 0xFF) { i++; continue; }
      if (m === 0xD9) { chunks.push(b.subarray(i, i + 2)); break; }
      if (m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { chunks.push(b.subarray(i, i + 2)); i += 2; continue; }
      if (i + 4 > b.length) return null;
      var len = (b[i + 2] << 8) | b[i + 3];
      if (len < 2) return null;
      if (i + 2 + len > b.length) return null;
      var seg = b.subarray(i, i + 2 + len);
      if (m === 0xDA) { /* start of scan: copy this + all entropy data verbatim */
        chunks.push(seg);
        chunks.push(b.subarray(i + 2 + len));
        break;
      }
      var keep = true;
      if (m === 0xFE) keep = false;                         /* COM (comments) */
      else if (m >= 0xE0 && m <= 0xEF) keep = (m === 0xE0 && len === 16) || m === 0xEE; /* Basic JFIF and Adobe color transform */
      if (keep) chunks.push(seg);
      i += 2 + len;
    }
    return concat(chunks);
  }

  /* PNG: retain critical chunks and chunks necessary to preserve appearance. */
  function stripPng(b) {
    var chunks = [b.subarray(0, 8)];
    var i = 8;
    while (i + 8 <= b.length) {
      var len = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
      var c0 = b[i + 4], c1 = b[i + 5], c2 = b[i + 6], c3 = b[i + 7];
      var type = String.fromCharCode(c0, c1, c2, c3);
      var total = 12 + len;
      if (i + total > b.length) return null;
      if ((c0 >= 65 && c0 <= 90) || ["tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "acTL", "fcTL", "fdAT", "sBIT"].includes(type)) chunks.push(b.subarray(i, i + total));
      i += total;
      if (type === "IEND") return concat(chunks);
    }
    return null;
  }

  /* WebP: drop EXIF / XMP / ICCP chunks, fix RIFF size */
  function stripWebp(b) {
    var chunks = [b.subarray(0, 12)];
    var i = 12;
    while (i + 8 <= b.length) {
      var fcc = String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);
      var len = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
      var padded = len + (len & 1);
      if (i + 8 + padded > b.length) return null;
      if (fcc === "VP8X") {
        var vp8x = new Uint8Array(b.subarray(i, i + 8 + padded));
        if (len < 10) return null;
        vp8x[8] &= ~(0x08 | 0x04); /* unset EXIF and XMP flags */
        chunks.push(vp8x);
      } else if (fcc !== "EXIF" && fcc !== "XMP ") {
        chunks.push(b.subarray(i, i + 8 + padded));
      }
      i += 8 + padded;
    }
    var out = concat(chunks);
    var size = out.length - 8;
    out[4] = size & 255; out[5] = (size >> 8) & 255; out[6] = (size >> 16) & 255; out[7] = (size >> 24) & 255;
    return out;
  }

  els.removeBtn.addEventListener("click", function () {
    if (!state.bytes) return;
    var kind = detect(state.bytes);
    var clean = null;
    if (kind === "jpeg") clean = stripJpeg(state.bytes);
    else if (kind === "png") clean = stripPng(state.bytes);
    else if (kind === "webp") clean = stripWebp(state.bytes);
    if (!clean) {
      showMsg("Could not clean this file — its structure was not recognised.", "err");
      return;
    }
    var blob = new Blob([clean], { type: state.file.type || "image/jpeg" });
    var name = baseName(state.file.name) + "-clean." + (state.ext || "jpg");
    downloadBlob(blob, name);
    var saved = state.file.size - blob.size;
    showMsg("Done! " + name + " downloaded (" + formatBytes(blob.size) + ", " +
      (saved > 0 ? formatBytes(saved) + " of metadata removed" : "metadata removed") + ").", "ok");
    toast(name + " downloaded", "ok");

    /* verify the cleaned copy really has no metadata */
    exifr.parse(blob, { tiff: true, exif: true, gps: true, ifd0: true, xmp: true })
      .then(function (m) {
        if (!m || !Object.keys(m).length) {
          els.note.textContent = "Verified: the downloaded copy contains no EXIF / GPS / XMP metadata. ✓";
        } else {
          els.note.textContent = "Note: a few tags (" + Object.keys(m).slice(0, 5).join(", ") + ") could not be removed automatically — converting the file to JPG first usually clears them.";
        }
      })
      .catch(function () { els.note.textContent = "Metadata removal completed, but the parser could not independently verify this format."; });
  });

})();
