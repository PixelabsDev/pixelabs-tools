/* Timezone Converter — Intl API, fully local */
"use strict";

(function () {

  var els = {
    dt: document.getElementById("dt"),
    from: document.getElementById("from"),
    results: document.getElementById("results"),
    now: document.getElementById("now-btn"),
    clocks: document.getElementById("clocks")
  };

  var ZONES = [
    ["Kolkata (IST)", "Asia/Kolkata"],
    ["Dubai (GST)", "Asia/Dubai"],
    ["London (GMT/BST)", "Europe/London"],
    ["New York (EST/EDT)", "America/New_York"],
    ["Los Angeles (PST/PDT)", "America/Los_Angeles"],
    ["Chicago (CST/CDT)", "America/Chicago"],
    ["Singapore (SGT)", "Asia/Singapore"],
    ["Hong Kong (HKT)", "Asia/Hong_Kong"],
    ["Tokyo (JST)", "Asia/Tokyo"],
    ["Sydney (AEST/AEDT)", "Australia/Sydney"],
    ["UTC", "UTC"]
  ];

  ZONES.forEach(function (z, i) {
    var opt = document.createElement("option");
    opt.value = String(i);
    opt.textContent = z[0];
    els.from.appendChild(opt);
    if (z[1] === "Asia/Kolkata") els.from.value = String(i);
  });
  if (window.TZMap) TZMap.highlight(ZONES[parseInt(els.from.value, 10)][1]);

  /* --- time math: interpret a local wall-clock time in a zone --- */
  function zonedTimeToUTC(wall, zone) {
    /* wall = Date created as if that wall time were local; correct it by the zone offset twice */
    var guess = new Date(wall.getTime());
    for (var pass = 0; pass < 3; pass++) {
      var offset = zoneOffsetMs(guess, zone);
      var candidate = new Date(wall.getTime() - offset);
      if (candidate.getTime() === guess.getTime()) break;
      guess = candidate;
    }
    return new Date(wall.getTime() - zoneOffsetMs(guess, zone));
  }

  function zoneOffsetMs(date, zone) {
    try {
      var dtf = new Intl.DateTimeFormat("en-US", {
        timeZone: zone, hour12: false,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit"
      });
      var parts = dtf.formatToParts(date).reduce(function (acc, p) { acc[p.type] = p.value; return acc; }, {});
      var asUTC = Date.UTC(parts.year, parts.month - 1, parts.day,
        parts.hour === "24" ? 0 : parts.hour, parts.minute, parts.second);
      return asUTC - date.getTime();
    } catch (e) { return 0; }
  }

  function fmt(date, zone, withDate) {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: zone,
      weekday: withDate ? "short" : undefined,
      year: withDate ? "numeric" : undefined,
      month: withDate ? "short" : undefined,
      day: withDate ? "numeric" : undefined,
      hour: "2-digit", minute: "2-digit"
    }).format(date);
  }

  function convert() {
    var val = els.dt.value;
    if (!val) { els.results.textContent = "Enter a complete date and time."; if (window.TZMap) TZMap.setMoment(null); return; }
    /* Parse the wall-clock value straight from the field (YYYY-MM-DDTHH:MM)
       and build a UTC-based Date, so the result never depends on the
       browser's own timezone (which previously shifted every conversion by
       the local UTC offset). */
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(val);
    if (!m || +m[1] < 1900 || +m[1] > 2100 || !els.dt.checkValidity()) { els.results.textContent = "Choose a valid date between 1900 and 2100, and a complete time."; if (window.TZMap) TZMap.setMoment(null); return; }
    var wall = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
    var fromZone = ZONES[parseInt(els.from.value, 10)][1];
    var utc = zonedTimeToUTC(wall, fromZone);
    if (window.TZMap) TZMap.setMoment(utc);

    els.results.innerHTML = "";
    ZONES.forEach(function (z) {
      var isFrom = z[1] === fromZone;
      var row = renderFileRow(null, {
        thumb: false,
        nameHtml: escapeHtml(z[0] + (isFrom ? "  (source)" : "")),
        sizeHtml: escapeHtml(fmt(utc, z[1], true))
      });
      if (isFrom) row.classList.add("done");
      els.results.appendChild(row);
    });
  }

  els.now.addEventListener("click", function () {
    var now = new Date();
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var fromZone = ZONES[parseInt(els.from.value, 10)][1];
    var off = zoneOffsetMs(now, fromZone);
    var local = new Date(now.getTime() + off);
    els.dt.value = local.getUTCFullYear() + "-" + pad(local.getUTCMonth() + 1) + "-" + pad(local.getUTCDate()) +
      "T" + pad(local.getUTCHours()) + ":" + pad(local.getUTCMinutes());
    convert();
  });

  els.dt.addEventListener("input", convert);
  /* Some mobile date/time pickers fire only "change", never "input" — listen
     to both so the results list and the world map never go stale. */
  els.dt.addEventListener("change", convert);
  els.from.addEventListener("change", function () {
    if (window.TZMap) TZMap.highlight(ZONES[parseInt(els.from.value, 10)][1]);
    convert();
  });

  /* Mobile safety net: if the value is edited while the tab is backgrounded
     (or an event is missed), re-run the conversion whenever we regain focus,
     so the results list and the world map can never be left showing a stale
     moment. */
  document.addEventListener("visibilitychange", function () { if (!document.hidden) convert(); });
  window.addEventListener("focus", convert);

  var SUN_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  var MOON_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  /* A sun/moon badge, so "is it day or night there?" reads at a glance,
     without reading a single number. It comes from the same solar maths the
     map uses, so the list and the map can never disagree. */
  function dayBadge(zone, when) {
    var span = document.createElement("span");
    span.className = "dn";
    var day = (window.TZMap && TZMap.isDayAt) ? TZMap.isDayAt(zone, when) : null;
    if (day === null) return span;
    span.classList.add(day ? "is-day" : "is-night");
    span.innerHTML = day ? SUN_ICON : MOON_ICON;
    span.title = day ? "Daytime there" : "Night there";
    span.setAttribute("aria-label", day ? "daytime" : "night");
    return span;
  }

  /* live clocks */
  function tickClocks() {
    var now = new Date();
    els.clocks.innerHTML = "";
    ZONES.forEach(function (z) {
      var t = fmt(now, z[1], false);
      var d = new Intl.DateTimeFormat(undefined, { timeZone: z[1], month: "short", day: "numeric" }).format(now);

      var row = renderFileRow(null, {
        thumb: false,
        nameHtml: escapeHtml(z[0]),
        sizeHtml: escapeHtml(d + " \u00B7 " + t)
      });
      row.setAttribute("data-zone", z[1]);
      row.querySelector(".name").appendChild(dayBadge(z[1], now));

      els.clocks.appendChild(row);
    });
  }
  tickClocks();
  setInterval(tickClocks, 30000);

  /* Pointing at a city on the map lights up its row here, so the two halves
     of the page read as one thing. */
  if (window.TZMap && TZMap.onHover) {
    TZMap.onHover(function (zone) {
      var rows = els.clocks.querySelectorAll(".file-row");
      for (var k = 0; k < rows.length; k++) {
        rows[k].classList.toggle("hover", !!zone && rows[k].getAttribute("data-zone") === zone);
      }
    });
  }

})();
