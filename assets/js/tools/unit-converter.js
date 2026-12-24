/* Data Unit Converter — fully local; quantities and data rates are separate dimensions. */
"use strict";
(function () {
  var els = {
    val: document.getElementById("val"), unit: document.getElementById("unit"),
    scale: document.getElementById("scale"), results: document.getElementById("results"),
    speed: document.getElementById("speed"), timeEst: document.getElementById("time-est"),
    timePanel: document.getElementById("time-panel")
  };
  var units = [
    ["bit (b)", "bit", 1, 0], ["kilobit (kb)", "kilobit", 1, 1],
    ["megabit (Mb)", "megabit", 1, 2], ["gigabit (Gb)", "gigabit", 1, 3],
    ["byte (B)", "byte", 8, 0], ["kilobyte (KB / KiB)", "kilobyte", 8, 1],
    ["megabyte (MB / MiB)", "megabyte", 8, 2], ["gigabyte (GB / GiB)", "gigabyte", 8, 3],
    ["terabyte (TB / TiB)", "terabyte", 8, 4], ["petabyte (PB / PiB)", "petabyte", 8, 5],
    ["bit/s (bps)", "bps", 1, 0, true], ["kilobit/s (kbps)", "kbps", 1, 1, true],
    ["megabit/s (Mbps)", "Mbps", 1, 2, true], ["gigabit/s (Gbps)", "Gbps", 1, 3, true],
    ["byte/s (B/s)", "B/s", 8, 0, true], ["kilobyte/s (KB/s)", "KB/s", 8, 1, true],
    ["megabyte/s (MB/s)", "MB/s", 8, 2, true], ["gigabyte/s (GB/s)", "GB/s", 8, 3, true]
  ];
  function bitsFor(unit) {
    // Conventional network data rates use SI decimal prefixes, regardless of the storage scale.
    return unit[2] * Math.pow(unit[4] ? 1000 : Number(els.scale.value), unit[3]);
  }
  function fmt(n) {
    if (!Number.isFinite(n)) return "Out of range";
    if (n === 0) return "0";
    if (n < 0.000001 || n >= 1e15) return n.toExponential(2);
    return n.toLocaleString(undefined, { maximumSignificantDigits: 10 });
  }
  function compute() {
    var v = Number(els.val.value), idx = Number(els.unit.value), unit = units[idx];
    var rate = !!unit[4];
    els.results.innerHTML = "";
    els.scale.disabled = rate;
    if (els.timePanel) els.timePanel.hidden = rate;
    if (els.val.value === "" || !Number.isFinite(v) || v < 0) {
      els.results.textContent = "Enter a non-negative, finite value.";
      els.timeEst.textContent = "";
      return;
    }
    var bits = v * bitsFor(unit);
    units.forEach(function (u, i) {
      if (!!u[4] !== rate) return;
      var row = renderFileRow(null, {
        thumb: false, nameHtml: escapeHtml(u[1]),
        sizeHtml: escapeHtml(fmt(bits / bitsFor(u)) + " " + u[1])
      });
      if (i === idx) row.classList.add("done");
      els.results.appendChild(row);
    });
    if (rate) {
      els.timeEst.textContent = "";
      return;
    }
    var mbps = Number(els.speed.value);
    var seconds = bits / (mbps * 1000000);
    var phrase = seconds === 0 ? "0 seconds" : seconds < 1 ? "less than a second" :
      seconds < 60 ? Math.round(seconds) + " seconds" :
      seconds < 3600 ? Math.round(seconds / 60) + " minutes" :
      seconds < 86400 ? (seconds / 3600).toFixed(1) + " hours" : (seconds / 86400).toFixed(1) + " days";
    els.timeEst.textContent = "At " + mbps + " Mbps, " + fmt(v) + " " + unit[1] + "(s) transfers in about " + phrase + ".";
  }
  var groups = ["Data size", "Data rate (decimal)"].map(function (name) {
    var group = document.createElement("optgroup");
    group.label = name; els.unit.appendChild(group); return group;
  });
  units.forEach(function (u, i) {
    var opt = document.createElement("option");
    opt.value = String(i); opt.textContent = u[0];
    groups[u[4] ? 1 : 0].appendChild(opt);
  });
  els.unit.value = "6";
  [els.val, els.unit, els.scale, els.speed].forEach(function (el) {
    el.addEventListener("input", compute); el.addEventListener("change", compute);
  });
  compute();
})();
