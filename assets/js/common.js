/* ============================================================
   PixelAbs Tools — shared runtime (theme, dropzone, helpers)
   ============================================================ */
"use strict";

/* ---------- Theme ---------- */
var SUN_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
var MOON_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

function updateThemeButtons() {
  var isDark = document.documentElement.classList.contains("dark");
  document.querySelectorAll(".theme-toggle").forEach(function (btn) {
    btn.innerHTML = isDark ? SUN_ICON : MOON_ICON;
    var label = isDark ? "Switch to light theme" : "Switch to dark theme";
    btn.title = label;
    btn.setAttribute("aria-label", label);
  });
}

(function initTheme() {
  var stored = localStorage.getItem("pat-theme");
  var prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  if (stored === "dark" || (!stored && prefersDark)) {
    document.documentElement.classList.add("dark");
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", updateThemeButtons);
  } else {
    updateThemeButtons();
  }

  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function (e) {
      if (!localStorage.getItem("pat-theme")) {
        if (e.matches) document.documentElement.classList.add("dark");
        else document.documentElement.classList.remove("dark");
        updateThemeButtons();
        window.dispatchEvent(new CustomEvent("pat-theme-change", { detail: { dark: e.matches } }));
      }
    });
  }
})();

function toggleTheme() {
  var root = document.documentElement;
  var dark = root.classList.toggle("dark");
  localStorage.setItem("pat-theme", dark ? "dark" : "light");
  updateThemeButtons();
  window.dispatchEvent(new CustomEvent("pat-theme-change", { detail: { dark: dark } }));
}

/* ---------- Service worker (PWA / offline) ----------
   Registered with a RELATIVE path computed from the current page, so it
   works at any host or sub-path:
     "/"                     -> "./sw.js"
     "/tools/x.html"         -> "../sw.js"
     "/repo/tools/x.html"   -> "../../sw.js"  (e.g. GitHub Pages project sites)
---------------------------------------------------------------- */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", function () {
    var parts = location.pathname.split("/");
    parts.pop();
    var depth = parts.filter(Boolean).length;
    var swUrl = (depth ? new Array(depth + 1).join("../") : "./") + "sw.js";
    navigator.serviceWorker.register(swUrl).catch(function () { /* offline mode optional */ });
  });

  /* When a NEW service worker version takes control of this page, reload
     once so the user gets the fresh assets immediately (cache-busting).
     Skipped on first-ever registration (no previous controller). */
  var hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!hadController) return;
    if (window.__patSwRefreshed) return;
    window.__patSwRefreshed = true;
    window.location.reload();
  });

  /* Back/forward cache (bfcache): when the page is restored from the
     navigation cache, refresh anything that may have gone stale. */
  window.addEventListener("pageshow", function (event) {
    if (event.persisted && typeof Savings !== "undefined" && Savings.render) {
      Savings.render();
    }
  });
}

/* ---------- Anonymous error reporting ----------
   The ONLY thing this site ever sends home: an error message,
   the page path, and a timestamp. No user identifiers, no
   cookies, no file content. Queued locally and flushed when
   online — so even failures on a dead network are captured. */
(function () {
  var KEY = "pat-errq";
  var MAX_QUEUE = 20;
  var captured = 0;

  function record(msg) {
    if (captured >= 5) return; /* max 5 errors per page view */
    captured++;
    try {
      var q = JSON.parse(localStorage.getItem(KEY) || "[]");
      q.push({ m: String(msg).slice(0, 200), u: location.pathname, t: Date.now() });
      if (q.length > MAX_QUEUE) q = q.slice(-MAX_QUEUE);
      localStorage.setItem(KEY, JSON.stringify(q));
    } catch (e) { /* private mode — drop silently */ }
  }

  window.addEventListener("error", function (ev) {
    record(ev.message || "unknown error");
  });
  window.addEventListener("unhandledrejection", function (ev) {
    var r = ev && ev.reason;
    record((r && r.message) || "unhandled rejection");
  });

  function flush() {
    try {
      var q = JSON.parse(localStorage.getItem(KEY) || "[]");
      if (!q.length) return;
      if (navigator.sendBeacon && navigator.sendBeacon("/__log", JSON.stringify(q))) {
        localStorage.setItem(KEY, "[]");
      }
    } catch (e) { /* never block the page */ }
  }

  window.addEventListener("load", function () { setTimeout(flush, 2500); });
  window.addEventListener("pagehide", flush);
  window.addEventListener("online", flush);
})();

/* ---------- Utilities ---------- */

function formatBytes(bytes) {
  if (bytes === 0) return "0 B";
  if (!bytes && bytes !== 0) return "—";
  var units = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];
  var i = Math.floor(Math.log(Math.abs(bytes)) / Math.log(1024));
  if (i >= units.length) i = units.length - 1;
  var v = bytes / Math.pow(1024, i);
  return (Math.abs(v) >= 100 || i === 0 ? Math.round(v) : v.toFixed(1)) + " " + units[i];
}

function escapeHtml(s) {
  if (s === null || s === undefined) return "";
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function downloadBlob(blob, filename) {
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
}

function baseName(str) {
  var base = str.substring(Math.max(str.lastIndexOf('/'), str.lastIndexOf('\\')) + 1);
  if (base.lastIndexOf(".") > 0) {
    base = base.substring(0, base.lastIndexOf("."));
  }
  return base;
}

/* ---------- Toast ---------- */

function toast(message, type) {
  var root = document.getElementById("toast-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "toast-root";
    document.body.appendChild(root);
  }
  var el = document.createElement("div");
  el.className = "toast " + (type || "");
  el.textContent = message;
  root.appendChild(el);
  setTimeout(function () { el.remove(); }, 3200);
}

/* ---------- Savings tracker (local only) ---------- */

var Savings = {
  add: function (bytesSaved) {
    try {
      var cur = parseInt(localStorage.getItem("pat-saved") || "0", 10) || 0;
      cur += Math.max(0, Math.round(bytesSaved));
      localStorage.setItem("pat-saved", String(cur));
      Savings.render();
    } catch (e) { /* private mode */ }
  },
  total: function () {
    return parseInt(localStorage.getItem("pat-saved") || "0", 10) || 0;
  },
  render: function () {
    var el = document.getElementById("savings-note");
    if (!el) return;
    var total = Savings.total();
    if (total > 0) el.textContent = "You have saved " + formatBytes(total) + " so far using these tools.";
  }
};

document.addEventListener("DOMContentLoaded", Savings.render);

/* ---------- Dropzone factory ----------
   makeDropzone({
     el, accept, multiple, onFiles
   })
------------------------------------------------ */

function makeDropzone(opts) {
  var el = opts.el;
  var input = el.querySelector("input[type=file]");

  function handleFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []);
    if (!opts.multiple) files = files.slice(0, 1);
    if (files.length) opts.onFiles(files);
  }

  el.setAttribute("tabindex", "0");
  el.setAttribute("role", "button");
  if (!el.getAttribute("aria-label")) {
    var titleEl = el.querySelector(".dz-title");
    if (titleEl) el.setAttribute("aria-label", el.textContent.trim().replace(/\s+/g, " "));
  }

  el.addEventListener("click", function (e) {
    if (e.target === input) return;
    input.click();
  });
  el.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      input.click();
    }
  });
  input.addEventListener("change", function () {
    handleFiles(input.files);
    input.value = "";
  });
  ["dragenter", "dragover"].forEach(function (ev) {
    el.addEventListener(ev, function (e) { e.preventDefault(); el.classList.add("dragover"); });
  });
  ["dragleave", "drop"].forEach(function (ev) {
    el.addEventListener(ev, function (e) { e.preventDefault(); el.classList.remove("dragover"); });
  });
  el.addEventListener("drop", function (e) {
    if (e.dataTransfer && e.dataTransfer.files) handleFiles(e.dataTransfer.files);
  });

  /* Paste support: Ctrl+V images from clipboard */
  if (opts.paste !== false) {
    document.addEventListener("paste", function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== "file") return;
      var items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      var files = [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].kind === "file") {
          var f = items[i].getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length) {
        e.preventDefault();
        handleDropFilters(files, opts);
      }
    });
  }

  function handleDropFilters(files, o) {
    if (o.accept) {
      var acc = String(o.accept).toLowerCase();
      files = files.filter(function (f) {
        return f.type.toLowerCase().indexOf(acc) > -1 || f.name.toLowerCase().indexOf(acc) > -1;
      });
    }
    if (files.length) o.onFiles(o.multiple ? files : files.slice(0, 1));
  }

  return { input: input };
}

/* ---------- Misc helpers ---------- */

var ALERT_ICON = '<svg class="inline-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>';

/* Friendly banner when a vendored library has not been fetched yet */
function missingLib(libName) {
  var head = document.querySelector(".tool-head") || document.body;
  head.insertAdjacentHTML("afterend",
    "<div class='panel msg err msg-block'>" + ALERT_ICON + "The <b>" + escapeHtml(libName) +
    "</b> library is not loaded. Run <code>bash build.sh</code> once (see README) " +
    "to download the vendored libraries, then reload this page.</div>");
}

function readFileAsArrayBuffer(file) {
  return new Promise(function (resolve, reject) {
    var r = new FileReader();
    r.onload = function () { resolve(r.result); };
    r.onerror = function () { reject(new Error("Could not read " + file.name)); };
    r.readAsArrayBuffer(file);
  });
}

function readFileAsDataURL(file) {
  return new Promise(function (resolve, reject) {
    var r = new FileReader();
    r.onload = function () { resolve(r.result); };
    r.onerror = function () { reject(new Error("Could not read " + file.name)); };
    r.readAsDataURL(file);
  });
}

/* ---------- Email obfuscation ----------
   Cloudflare's zone-level email obfuscation does not apply to pages
   served by a Worker (this site), so we decode our own: any element
   with data-email holds a hex-encoded address; this swaps in the real
   mailto link. Plain-HTML harvesters only see the encoded form. */
document.addEventListener("DOMContentLoaded", function () {
  document.querySelectorAll("[data-email]").forEach(function (el) {
    var hex = el.getAttribute("data-email") || "";
    var addr = "";
    for (var i = 0; i + 1 < hex.length; i += 2) {
      addr += String.fromCharCode(parseInt(hex.substr(i, 2), 16));
    }
    if (!addr || addr.indexOf("@") < 0) return;
    el.setAttribute("href", "mailto:" + addr);
    /* only swap the visible label if it is the placeholder form */
    if (el.textContent.indexOf(" [at] ") > -1) el.textContent = addr;
  });
});

/* Footer year + status pill label + legal links */
document.addEventListener("DOMContentLoaded", function () {
  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();
  /* A page that does send data to a server marks its pill .warn and writes
     its own wording — leave those alone. */
  document.querySelectorAll(".privacy-pill .label").forEach(function (el) {
    if (el.closest && el.closest(".privacy-pill.warn")) return;
    el.textContent = "100% Client-Side Engine Active";
  });

  /* Terms & Privacy links in the slim footer (tool pages). Path-aware
     so the site keeps working when hosted at a sub-path. */
  var slim = document.querySelector(".footer-slim .links");
  if (slim && !slim.querySelector('a[href*="terms.html"]')) {
    var first = slim.querySelector("a");
    var base = first && first.getAttribute("href").indexOf("..") === 0 ? "../" : "";
    var terms = document.createElement("a");
    terms.href = base + "terms.html";
    terms.textContent = "Terms";
    var privacy = document.createElement("a");
    privacy.href = base + "privacy.html";
    privacy.textContent = "Privacy";
    var gh = slim.querySelector('a[href*="github.com"]');
    if (gh) {
      slim.insertBefore(terms, gh);
      slim.insertBefore(privacy, gh);
    } else {
      slim.appendChild(terms);
      slim.appendChild(privacy);
    }
  }

  /* About link in the slim footer — separate check so pages that
     already ship Terms/Privacy statically (terms.html, privacy.html,
     about.html) still get it. */
  /* Cloud status link in the slim footer — same path-aware logic. */
  if (slim && !slim.querySelector('a[href*="status.html"]')) {
    var sfirst = slim.querySelector("a");
    var sbase = sfirst && sfirst.getAttribute("href").indexOf("..") === 0 ? "../" : "";
    var stat = document.createElement("a");
    stat.href = sbase + "status.html";
    stat.textContent = "Cloud status";
    var sterm = slim.querySelector('a[href*="terms.html"]');
    var sgh = slim.querySelector('a[href*="github.com"]');
    if (sterm) slim.insertBefore(stat, sterm);
    else if (sgh) slim.insertBefore(stat, sgh);
    else slim.appendChild(stat);
  }

  if (slim && !slim.querySelector('a[href*="about.html"]')) {
    var afirst = slim.querySelector("a");
    var abase = afirst && afirst.getAttribute("href").indexOf("..") === 0 ? "../" : "";
    var about = document.createElement("a");
    about.href = abase + "about.html";
    about.textContent = "About";
    var agh = slim.querySelector('a[href*="github.com"]');
    var aterm = slim.querySelector('a[href*="terms.html"]');
    if (aterm) slim.insertBefore(about, aterm);
    else if (agh) slim.insertBefore(about, agh);
    else slim.appendChild(about);
  }

  /* Report-an-issue link in the slim footer — opens the GitHub issue chooser
     (the categorized report forms live in the repo). */
  if (slim && !slim.querySelector('a[href*="issues/new"]')) {
    var report = document.createElement("a");
    report.href = "https://github.com/Vishalkumar-acad/pixelabs-tools/issues/new/choose";
    report.target = "_blank";
    report.rel = "noopener";
    report.textContent = "Report an issue";
    var rgh = slim.querySelector('a[href*="github.com"]');
    if (rgh) slim.insertBefore(report, rgh);
    else slim.appendChild(report);
  }

  /* homepage Project column: an About link before GitHub */
  var proj = document.querySelector('.footer-col[aria-label="Project"]');
  if (proj && !proj.querySelector('a[href*="about.html"]')) {
    var pul = proj.querySelector("ul");
    var pgh = proj.querySelector('a[href*="github.com"]');
    var pabout = document.createElement("li");
    var pa = document.createElement("a");
    pa.href = "about.html";
    pa.textContent = "About us";
    pabout.appendChild(pa);
    if (pgh && pgh.parentNode && pgh.parentNode.parentNode === pul) {
      pul.insertBefore(pabout, pgh.parentNode);
    } else if (pul) {
      pul.appendChild(pabout);
    }
  }

  /* homepage Project column: a Cloud status link after About us */
  if (proj && !proj.querySelector('a[href*="status.html"]')) {
    var pul2 = proj.querySelector("ul");
    var paboutli = proj.querySelector('a[href*="about.html"]');
    var pstat = document.createElement("li");
    var ps = document.createElement("a");
    ps.href = "status.html";
    ps.textContent = "Cloud status";
    pstat.appendChild(ps);
    if (paboutli && paboutli.parentNode && paboutli.parentNode.parentNode === pul2) {
      pul2.insertBefore(pstat, paboutli.parentNode.nextSibling);
    } else if (pul2) {
      pul2.appendChild(pstat);
    }
  }

  /* homepage Project column: a Report-an-issue link */
  if (proj && !proj.querySelector('a[href*="issues/new"]')) {
    var rpul = proj.querySelector("ul");
    var rli = document.createElement("li");
    var ra = document.createElement("a");
    ra.href = "https://github.com/Vishalkumar-acad/pixelabs-tools/issues/new/choose";
    ra.target = "_blank";
    ra.rel = "noopener";
    ra.textContent = "Report an issue";
    rli.appendChild(ra);
    if (rpul) rpul.appendChild(rli);
  }

  /* PixelAbs services — links to our other products.
     One list to extend when a new service launches. */
  var SERVICES = [
    { name: "PixelAbs Blog", desc: "Share thoughts, publish stories", url: "https://web.pixelabs.in" }
  ];

  /* grid footer (homepage): an "Our services" column after Project */
  var grid = document.querySelector(".footer-grid");
  if (grid && !grid.querySelector(".footer-col.services")) {
    var col = document.createElement("nav");
    col.className = "footer-col services";
    col.setAttribute("aria-label", "PixelAbs services");
    var h4 = document.createElement("h4");
    h4.textContent = "Our services";
    var ul = document.createElement("ul");
    SERVICES.forEach(function (s) {
      var li = document.createElement("li");
      var a = document.createElement("a");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = s.name + " ↗";
      a.title = s.desc;
      li.appendChild(a);
      ul.appendChild(li);
    });
    col.appendChild(h4);
    col.appendChild(ul);
    grid.appendChild(col);
  }

  /* slim footer (tool pages): services links right after "All tools" */
  if (slim && !slim.querySelector('a[href*="web.pixelabs.in"]')) {
    var after = slim.children[1] || null;
    SERVICES.slice().reverse().forEach(function (s) {
      var a = document.createElement("a");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = s.name + " ↗";
      a.title = s.desc;
      slim.insertBefore(a, after);
    });
  }
});

/* ---------- Mobile navigation toggle ---------- */
document.addEventListener("DOMContentLoaded", function () {
  var btn = document.querySelector(".nav-toggle");
  var menu = document.getElementById("site-nav-menu");
  if (!btn || !menu) return;

  function closeMenu(returnFocus) {
    if (!menu.classList.contains("open")) return;
    menu.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
    if (returnFocus) btn.focus();
  }

  btn.addEventListener("click", function () {
    var isOpen = menu.classList.toggle("open");
    btn.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });

  menu.querySelectorAll("a").forEach(function (link) {
    link.addEventListener("click", function () { closeMenu(false); });
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu(true);
  });

  document.addEventListener("click", function (e) {
    if (menu.classList.contains("open") && !menu.contains(e.target) && !btn.contains(e.target)) {
      closeMenu(false);
    }
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth >= 768) closeMenu(false);
  });
});

/* ---------- Scroll reveal (elements pop in from below) ----------
   Progressive enhancement: the .reveal class only ever gets added by
   this script, so with JS off every element stays fully visible.
   An element pops when it ENTERS the viewport and re-arms when it has
   fully LEFT it, so it pops again on every later visit too. */
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || !("IntersectionObserver" in window)) return;

  var targets = document.querySelectorAll(
    ".section-title, .tool-card, .panel, .dropzone, .footer-grid, .footer-slim"
  );
  if (!targets.length) return;

  targets.forEach(function (el) { el.classList.add("reveal"); });

  /* stagger siblings inside a grid so cards arrive in a wave */
  document.querySelectorAll(".tool-grid").forEach(function (grid) {
    grid.querySelectorAll(".tool-card").forEach(function (card, i) {
      card.style.setProperty("--rd", Math.min(i, 9) * 55 + "ms");
    });
  });

  var ioFired = false;
  var io = new IntersectionObserver(function (entries) {
    ioFired = true;
    entries.forEach(function (e) {
      if (e.isIntersecting) {
        e.target.classList.add("in");
      } else {
        /* fully out of view — re-arm so it pops again next time */
        e.target.classList.remove("in");
      }
    });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });

  targets.forEach(function (el) { io.observe(el); });

  /* safety net — if the observer never fires at all (broken browser),
     show everything rather than leaving the page invisible. It only
     ever runs when the observer is dead: a working observer reveals
     elements exactly when the user scrolls to them, never early. */
  setTimeout(function () {
    if (!ioFired) targets.forEach(function (el) { el.classList.add("in"); });
  }, 2500);
})();

/* Global keyboard accessibility for dropzones */
document.addEventListener("DOMContentLoaded", function() {
    var dropzones = document.querySelectorAll('.dropzone');
    dropzones.forEach(function(dz) {
        dz.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                var fileInput = dz.querySelector('input[type="file"]');
                if (fileInput) {
                    fileInput.click();
                } else {
                    dz.click();
                }
            }
        });
    });
});


/* Global message state handler (loading/empty/error states) */
window.showMsg = function(msgText, isError, isBusy) {
    var msgEl = document.getElementById('msg');
    if (!msgEl) return;

    // Clear previous state classes
    msgEl.className = 'msg';

    if (isError) {
        msgEl.classList.add('error');
        msgEl.style.color = 'var(--danger)';
    } else {
        msgEl.style.color = 'inherit';
    }

    if (isBusy) {
        msgEl.classList.add('busy');
        msgEl.setAttribute('aria-busy', 'true');
    } else {
        msgEl.removeAttribute('aria-busy');
    }

    msgEl.textContent = msgText || '';

    // Announce to screen readers if it's an error
    if (isError) {
        var toastRoot = document.getElementById('toast-root');
        if (toastRoot) toast(msgText);
    }
};

/* Handle global clear button */
document.addEventListener("DOMContentLoaded", function() {
    var clearBtn = document.getElementById('clear-btn');
    if (clearBtn) {
        clearBtn.addEventListener('click', function() {
            var msgEl = document.getElementById('msg');
            if (msgEl) {
                msgEl.className = 'msg';
                msgEl.textContent = '';
                msgEl.removeAttribute('aria-busy');
            }
        });
    }
});
/* ---------- Shared UI Utilities ---------- */

function renderFileRow(file, options) {
  options = options || {};
  var row = document.createElement("div");
  row.className = "file-row";

  if (options.thumbElement) {
    row.appendChild(options.thumbElement);
  } else if (options.thumb !== false) {
    var thumb = document.createElement("img");
    thumb.className = "thumb";
    if (options.url) {
      thumb.src = options.url;
    } else if (typeof File !== "undefined" && file instanceof File) {
      thumb.src = URL.createObjectURL(file);
    }
    row.appendChild(thumb);
  }

  var meta = document.createElement("div");
  meta.className = "meta";

  var nameHtml = Object.prototype.hasOwnProperty.call(options, "nameHtml")
    ? options.nameHtml : escapeHtml(file && file.name || "file");
  var sizeHtml = Object.prototype.hasOwnProperty.call(options, "sizeHtml")
    ? options.sizeHtml : (file ? formatBytes(file.size) : "");

  meta.innerHTML = "<div class='name'>" + nameHtml + "</div>" +
    "<div class='size'>" + sizeHtml + "</div>";
  row.appendChild(meta);

  var controls = document.createElement("div");
  controls.className = "controls";

  if (options.controls) {
    options.controls.forEach(function(ctrl) {
      if (ctrl instanceof HTMLElement) {
        controls.appendChild(ctrl);
      } else if (Array.isArray(ctrl)) {
        var btn = document.createElement("button");
        btn.textContent = ctrl[0];
        if (ctrl[1]) btn.title = ctrl[1];
        if (ctrl[1]) btn.setAttribute("aria-label", ctrl[1]);
        if (ctrl[2]) btn.addEventListener("click", ctrl[2]);
        controls.appendChild(btn);
      }
    });
  } else if (options.onRemove) {
    var del = document.createElement("button");
    del.title = "Remove";
    del.setAttribute("aria-label", "Remove " + (file && file.name || "file"));
    del.textContent = "✕";
    del.addEventListener("click", options.onRemove);
    controls.appendChild(del);
  }

  row.appendChild(controls);
  return row;
}

if (typeof module !== 'undefined' && module.exports) { module.exports = { escapeHtml, formatBytes, renderFileRow, baseName }; }
