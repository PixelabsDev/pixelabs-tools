/* Redirect & Config Generator — Nginx / .htaccess, fully local */
"use strict";

(function () {

  var els = {
    domain: document.getElementById("domain"),
    server: document.getElementById("server"),
    www: document.getElementById("www"),
    redirects: document.getElementById("redirects"),
    add: document.getElementById("add-btn"),
    optHttps: document.getElementById("opt-https"),
    optGzip: document.getElementById("opt-gzip"),
    optCache: document.getElementById("opt-cache"),
    optHeaders: document.getElementById("opt-headers"),
    gen: document.getElementById("gen-btn"),
    outPanel: document.getElementById("out-panel"),
    outTitle: document.getElementById("out-title"),
    out: document.getElementById("out"),
    copy: document.getElementById("copy-btn"),
    dl: document.getElementById("dl-btn"),
    msg: document.getElementById("msg")
  };

  function clearResult() {
    els.out.value = "";
    els.outPanel.classList.add("hidden");
  }

  function clearMessage() {
    if (els.msg) { els.msg.textContent = ""; els.msg.className = "msg"; }
  }

  function invalidate() {
    clearResult();
    clearMessage();
  }

  function addRow(from, to) {
    var row = document.createElement("div");
    row.className = "options-grid";
    row.innerHTML =
      '<div class="option"><label class="field">From path</label>' +
      '<input type="text" class="r-from" placeholder="/old-page" spellcheck="false"></div>' +
      '<div class="option"><label class="field">To (full URL or path)</label>' +
      '<input type="text" class="r-to" placeholder="https://example.com/new-page" spellcheck="false"></div>';
    row.querySelector(".r-from").value = from || "";
    row.querySelector(".r-to").value = to || "";
    els.redirects.appendChild(row);
  }

  els.add.addEventListener("click", function () { addRow(); invalidate(); });
  [els.domain, els.server, els.www, els.optHttps, els.optGzip, els.optCache, els.optHeaders, els.redirects].forEach(function (el) {
    el.addEventListener("input", invalidate);
    el.addEventListener("change", invalidate);
  });

  addRow("/old-page", "");
  addRow();

  function domain() {
    var input = els.domain.value.trim();
    if (!input) return "example.com";
    if (/[\u0000-\u001f\u007f]/.test(input)) throw new Error("Enter a valid domain name.");
    input = input.replace(/^https?:\/\//i, "").split(/[/?#]/, 1)[0];
    if (!input || /[@:]/.test(input)) throw new Error("Enter a domain name without a username or port.");
    var host;
    try { host = new URL("https://" + input).hostname; }
    catch (e) { throw new Error("Enter a valid domain name."); }
    var labels = host.split(".");
    if (host.length > 253 || labels.some(function (label) {
      return !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label);
    })) throw new Error("Enter a valid domain name.");
    // The canonical-host setting defines the www/non-www pair. Normalize a
    // pasted www URL to the base once, but leave the entered host alone when
    // the user selects "Leave as it is".
    return els.www.value !== "skip" && /^www\./i.test(host) ? host.slice(4) : host;
  }

  function escapeRegex(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function rows() {
    var out = [];
    Array.prototype.forEach.call(els.redirects.querySelectorAll(".options-grid"), function (row) {
      var f = row.querySelector(".r-from").value.trim();
      var t = row.querySelector(".r-to").value.trim();
      if (!f || !t) return;
      var safePath = /^\/?[A-Za-z0-9._~!&'()*+,=:@%/?#-]*$/;
      if (!safePath.test(f) || f.slice(0, 2) === "//") {
        throw new Error("Redirect source must be a simple URL path.");
      }
      if (/[\u0000-\u0020\u007f;{}"'\\$]/.test(t)) {
        throw new Error("Redirect targets cannot contain spaces or config control characters.");
      }
      if (/^https?:\/\//i.test(t)) {
        var target;
        try { target = new URL(t); }
        catch (e) { throw new Error("Enter a valid redirect URL."); }
        if ((target.protocol !== "http:" && target.protocol !== "https:") || target.username || target.password) {
          throw new Error("Redirect URLs must use HTTP or HTTPS and cannot contain credentials.");
        }
      } else if (!safePath.test(t) || t.slice(0, 2) === "//") {
        throw new Error("Redirect targets must be a simple URL path or an HTTP(S) URL.");
      }
      out.push({ from: f, to: t });
    });
    return out;
  }

  function genNginx() {
    var d = domain();
    var L = [];
    var reds = rows();

    var canonical = els.www.value === "www" ? "www." + d : d;
    var alias = els.www.value === "www" ? d : "www." + d;
    var enforceHost = els.www.value !== "skip";
    function tls() {
      L.push("    listen 443 ssl;");
      L.push("    listen [::]:443 ssl;");
      L.push("    # Install a certificate covering each server_name, then set its actual paths.");
      L.push("    ssl_certificate /etc/letsencrypt/live/" + d + "/fullchain.pem;");
      L.push("    ssl_certificate_key /etc/letsencrypt/live/" + d + "/privkey.pem;");
    }
    if (els.optHttps.checked) {
      L.push("server {");
      L.push("    listen 80;");
      L.push("    listen [::]:80;");
      L.push("    server_name " + canonical + (enforceHost ? " " + alias : "") + ";");
      L.push("    return 301 https://" + canonical + "$request_uri;");
      L.push("}", "");
      if (enforceHost) {
        L.push("server {");
        tls();
        L.push("    server_name " + alias + ";");
        L.push("    return 301 https://" + canonical + "$request_uri;");
        L.push("}", "");
      }
    } else if (enforceHost) {
      L.push("server {");
      L.push("    listen 80;");
      L.push("    listen [::]:80;");
      L.push("    server_name " + alias + ";");
      L.push("    return 301 http://" + canonical + "$request_uri;");
      L.push("}", "");
    }
    L.push("server {");
    if (els.optHttps.checked) tls();
    else {
      L.push("    listen 80;");
      L.push("    listen [::]:80;");
    }
    L.push("    server_name " + canonical + ";");
    L.push("");

    L.push("    root /var/www/html;");
    L.push("    index index.html index.htm;");
    L.push("");

    if (els.optHeaders.checked) {
      L.push("    # Security headers");
      L.push('    add_header X-Frame-Options "DENY" always;');
      L.push('    add_header X-Content-Type-Options "nosniff" always;');
      L.push('    add_header Referrer-Policy "strict-origin-when-cross-origin" always;');
      L.push("");
    }

    if (reds.length) {
      L.push("    # 301 redirects");
      reds.forEach(function (r) {
        var to = /^https?:\/\//i.test(r.to) ? r.to : (els.optHttps.checked ? "https://" : "http://") + (els.www.value === "www" ? "www." + d : d) + (r.to.charAt(0) === "/" ? r.to : "/" + r.to);
        L.push("    location = " + (r.from.charAt(0) === "/" ? r.from : "/" + r.from) + " {");
        L.push("        return 301 " + to + ";");
        L.push("    }");
      });
      L.push("");
    }

    if (els.optCache.checked) {
      L.push("    # Static file caching (30 days)");
      L.push("    location ~* \\.(jpg|jpeg|png|gif|webp|svg|ico|css|js|woff2?)$ {");
      L.push("        expires 30d;");
      L.push("        add_header Cache-Control \"public, max-age=2592000\";");
      L.push("        try_files $uri =404;");
      L.push("    }");
      L.push("");
    }

    if (els.optGzip.checked) {
      L.push("    # Gzip compression");
      L.push("    gzip on;");
      L.push("    gzip_comp_level 5;");
      L.push("    gzip_min_length 256;");
      L.push("    gzip_proxied any;");
      L.push("    gzip_types text/plain text/css application/json application/javascript application/xml image/svg+xml;");
      L.push("");
    }

    L.push("    location / {");
    L.push("        try_files $uri $uri/ =404;");
    L.push("    }");
    L.push("}");
    return L.join("\n");
  }

  function genApache() {
    var d = domain();
    var L = ["RewriteEngine On"];
    if (els.optHttps.checked) {
      L.push("");
      L.push("# Force HTTPS");
      L.push("RewriteCond %{HTTPS} off");
      L.push("RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]");
    }
    if (els.www.value === "none") {
      L.push("");
      L.push("# www -> non-www");
      L.push("RewriteCond %{HTTP_HOST} ^www\\." + escapeRegex(d) + "$ [NC]");
      L.push("RewriteRule ^(.*)$ " + (els.optHttps.checked ? "https://" : "http://") + d + "/$1 [L,R=301]");
    } else if (els.www.value === "www") {
      L.push("");
      L.push("# non-www -> www");
      L.push("RewriteCond %{HTTP_HOST} ^" + escapeRegex(d) + "$ [NC]");
      L.push("RewriteRule ^(.*)$ " + (els.optHttps.checked ? "https://" : "http://") + "www." + d + "/$1 [L,R=301]");
    }
    var reds = rows();
    if (reds.length) {
      L.push("");
      L.push("# 301 redirects");
      reds.forEach(function (r) {
        var to = /^https?:\/\//i.test(r.to) ? r.to : (els.optHttps.checked ? "https://" : "http://") + (els.www.value === "www" ? "www." + d : d) + (r.to.charAt(0) === "/" ? r.to : "/" + r.to);
        L.push("Redirect 301 " + (r.from.charAt(0) === "/" ? r.from : "/" + r.from) + " " + to);
      });
    }
    if (els.optCache.checked) {
      L.push("");
      L.push("# Static file caching (30 days)");
      L.push("<IfModule mod_expires.c>");
      L.push("    ExpiresActive On");
      L.push("    ExpiresByType image/jpeg \"access plus 30 days\"");
      L.push("    ExpiresByType image/png \"access plus 30 days\"");
      L.push("    ExpiresByType image/webp \"access plus 30 days\"");
      L.push("    ExpiresByType text/css \"access plus 30 days\"");
      L.push("    ExpiresByType application/javascript \"access plus 30 days\"");
      L.push("    ExpiresByType font/woff2 \"access plus 30 days\"");
      L.push("</IfModule>");
    }
    if (els.optGzip.checked) {
      L.push("");
      L.push("# Gzip compression");
      L.push("<IfModule mod_deflate.c>");
      L.push("    AddOutputFilterByType DEFLATE text/html text/plain text/css application/json application/javascript application/xml image/svg+xml");
      L.push("</IfModule>");
    }
    if (els.optHeaders.checked) {
      L.push("");
      L.push("# Security headers");
      L.push("<IfModule mod_headers.c>");
      L.push('    Header always set X-Frame-Options "DENY"');
      L.push('    Header always set X-Content-Type-Options "nosniff"');
      L.push('    Header always set Referrer-Policy "strict-origin-when-cross-origin"');
      L.push("</IfModule>");
    }
    return L.join("\n");
  }

  els.gen.addEventListener("click", function () {
    var code;
    invalidate();
    try { code = els.server.value === "nginx" ? genNginx() : genApache(); }
    catch (e) {
      var message = e.message || "Please check the domain and redirect values.";
      if (els.msg) { els.msg.textContent = message; els.msg.className = "msg err"; }
      toast(message, "err");
      return;
    }
    els.outTitle.textContent = els.server.value === "nginx" ? "nginx.conf" : ".htaccess";
    els.out.value = code;
    els.outPanel.classList.remove("hidden");
    els.outPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  els.copy.addEventListener("click", function () {
    if (els.out.value && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(els.out.value).then(function () { toast("Config copied!", "ok"); });
    }
  });

  els.dl.addEventListener("click", function () {
    if (els.out.value) {
      var name = els.server.value === "nginx" ? "nginx-site.conf" : "htaccess.txt";
      downloadBlob(new Blob([els.out.value], { type: "text/plain" }), name);
    }
  });

})();
