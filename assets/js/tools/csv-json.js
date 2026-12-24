/* CSV ↔ JSON Converter — PapaParse, fully local */
"use strict";

(function () {

  if (typeof Papa === "undefined") { missingLib("PapaParse (run build.sh)"); return; }

  var els = {
    csvIn: document.getElementById("csv-in"),
    toJson: document.getElementById("to-json-btn"),
    jsonOut: document.getElementById("json-out"),
    jsonOutWrap: document.getElementById("json-out-wrap"),
    copyJson: document.getElementById("copy-json-btn"),
    dlJson: document.getElementById("dl-json-btn"),
    msg1: document.getElementById("msg1"),
    jsonIn: document.getElementById("json-in"),
    toCsv: document.getElementById("to-csv-btn"),
    csvOut: document.getElementById("csv-out"),
    csvOutWrap: document.getElementById("csv-out-wrap"),
    copyCsv: document.getElementById("copy-csv-btn"),
    dlCsv: document.getElementById("dl-csv-btn"),
    msg2: document.getElementById("msg2")
  };

  function msg(el, text, kind) {
    el.textContent = text;
    el.className = "msg " + (kind || "info");
  }

  function copyText(text, done) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { toast("Copy failed — select the text manually.", "err"); });
    } else {
      toast("Copy not available — select the text manually.", "err");
    }
  }

  els.csvIn.addEventListener("input", function () {
    els.jsonOut.value = "";
    els.jsonOutWrap.classList.add("hidden");
    msg(els.msg1, "", "info");
  });
  els.jsonIn.addEventListener("input", function () {
    els.csvOut.value = "";
    els.csvOutWrap.classList.add("hidden");
    msg(els.msg2, "", "info");
  });

  /* drop .csv / .json files onto the textareas */
  [els.csvIn, els.jsonIn].forEach(function (ta) {
    ta.addEventListener("drop", function (e) {
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!f) return;
      e.preventDefault();
      var r = new FileReader();
      r.onload = function () { ta.value = r.result; ta.dispatchEvent(new Event("input")); };
      r.readAsText(f);
    });
    ta.addEventListener("dragover", function (e) { e.preventDefault(); });
  });

  // CSV has no types. Infer common canonical numbers/booleans only when
  // their significant digits survive JS number conversion; keep identifiers,
  // padded values and high-precision values exactly as source text.
  function inferValue(value) {
    if (typeof value !== "string") return value;
    if (value === "") return null;
    if (/^(true|false)$/i.test(value)) return value.toLowerCase() === "true";
    if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) return value;
    var n = Number(value);
    if (!Number.isFinite(n) || Object.is(n, -0)) return value;
    if (Number.isInteger(n) && !Number.isSafeInteger(n)) return value;
    // Verify normalized decimal digits and exponent round-trip exactly.
    // Using strings avoids BigInt exponent expansion for pathological inputs.
    function canonical(str) {
      var m = str.match(/^(-?)(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/);
      if (!m) return null;
      var frac = m[3] || "";
      var exponent = Number(m[4] || 0) - frac.length;
      if (!Number.isSafeInteger(exponent)) return null;
      var digits = (m[2] + frac).replace(/^0+/, "");
      if (!digits) return m[1] + "0";
      var trimmed = digits.replace(/0+$/, "");
      exponent += digits.length - trimmed.length;
      return m[1] + trimmed + "e" + exponent;
    }
    return canonical(value) === canonical(String(n)) ? n : value;
  }

  /* ---------- CSV -> JSON ---------- */
  els.toJson.addEventListener("click", function () {
    var text = els.csvIn.value;
    els.jsonOut.value = "";
    els.jsonOutWrap.classList.add("hidden");
    if (!text.trim()) { msg(els.msg1, "Paste some CSV (or drop a .csv file) first.", "err"); return; }
    try {
      var res = Papa.parse(text, { header: true, skipEmptyLines: true, dynamicTyping: false });
      if (res.errors.length) {
        els.jsonOut.value = "";
        els.jsonOutWrap.classList.add("hidden");
        msg(els.msg1, "Could not parse this CSV: " + res.errors[0].message, "err");
        return;
      }
      var typed = res.data.map(function (row) {
        var result = Object.create(null);
        Object.keys(row).forEach(function (key) { result[key] = inferValue(row[key]); });
        return result;
      });
      els.jsonOut.value = JSON.stringify(typed, null, 2);
      els.jsonOutWrap.classList.remove("hidden");
      msg(els.msg1, "Converted " + res.data.length + " row(s) to JSON.", "ok");
    } catch (e) {
      msg(els.msg1, "Could not parse this CSV.", "err");
    }
  });

  els.copyJson.addEventListener("click", function () { copyText(els.jsonOut.value, function () { toast("JSON copied!", "ok"); }); });
  els.dlJson.addEventListener("click", function () {
    if (els.jsonOut.value) downloadBlob(new Blob([els.jsonOut.value], { type: "application/json" }), "data.json");
  });

  /* ---------- JSON -> CSV ---------- */
  els.toCsv.addEventListener("click", function () {
    var text = els.jsonIn.value.trim();
    els.csvOut.value = "";
    els.csvOutWrap.classList.add("hidden");
    if (!text) { msg(els.msg2, "Paste some JSON first.", "err"); return; }
    try {
      var data = JSON.parse(text);
      if (!Array.isArray(data)) data = [data];
      if (!data.length) throw new Error("No records to convert.");
      var records = data.every(function (row) { return row !== null && typeof row === "object" && !Array.isArray(row); });
      var csv;
      if (records) {
        var fields = Array.from(new Set(data.flatMap(function (row) { return Object.keys(row); })));
        if (!fields.length) throw new Error("No columns to convert.");
        var rows = data.map(function (row) {
          return fields.map(function (field) {
            if (!Object.prototype.hasOwnProperty.call(row, field)) return "";
            var value = row[field];
            return value !== null && typeof value === "object" ? JSON.stringify(value) : value;
          });
        });
        csv = Papa.unparse({ fields: fields, data: rows });
      } else if (data.every(Array.isArray)) {
        csv = Papa.unparse(data.map(function (row) { return row.map(function (value) { return value !== null && typeof value === "object" ? JSON.stringify(value) : value; }); }));
      } else {
        throw new Error("Use an array of records or an array of rows.");
      }
      els.csvOut.value = csv;
      els.csvOutWrap.classList.remove("hidden");
      msg(els.msg2, "Converted " + data.length + " record(s) to CSV.", "ok");
    } catch (e) {
      els.csvOut.value = "";
      els.csvOutWrap.classList.add("hidden");
      msg(els.msg2, (e instanceof SyntaxError ? "Invalid JSON: " : "Conversion failed: ") + e.message, "err");
    }
  });

  els.copyCsv.addEventListener("click", function () { copyText(els.csvOut.value, function () { toast("CSV copied!", "ok"); }); });
  els.dlCsv.addEventListener("click", function () {
    if (els.csvOut.value) downloadBlob(new Blob([els.csvOut.value], { type: "text/csv" }), "data.csv");
  });

})();
