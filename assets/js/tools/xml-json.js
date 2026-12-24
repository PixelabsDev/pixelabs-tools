/* XML ↔ JSON Converter — DOMParser, fully local */
"use strict";

(function () {

  var els = {
    xmlIn: document.getElementById("xml-in"),
    x2j: document.getElementById("x2j-btn"),
    x2jOut: document.getElementById("x2j-out"),
    x2jWrap: document.getElementById("x2j-wrap"),
    copyX2j: document.getElementById("copy-x2j-btn"),
    dlX2j: document.getElementById("dl-x2j-btn"),
    msg1: document.getElementById("msg1"),
    jsonIn: document.getElementById("json-in"),
    j2x: document.getElementById("j2x-btn"),
    j2xOut: document.getElementById("j2x-out"),
    j2xWrap: document.getElementById("j2x-wrap"),
    copyJ2x: document.getElementById("copy-j2x-btn"),
    dlJ2x: document.getElementById("dl-j2x-btn"),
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

  els.xmlIn.addEventListener("input", function () {
    els.x2jOut.value = "";
    els.x2jWrap.classList.add("hidden");
    msg(els.msg1, "", "info");
  });
  els.jsonIn.addEventListener("input", function () {
    els.j2xOut.value = "";
    els.j2xWrap.classList.add("hidden");
    msg(els.msg2, "", "info");
  });

  [els.xmlIn, els.jsonIn].forEach(function (ta) {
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

  /* ---------- XML -> JSON ---------- */
  /* DTDs and custom entities are deliberately unsupported; they are not needed
     by the converter and can expand into unsafe or unbounded content. */
  function parseXml(source) {
    if (source.length > 2 * 1024 * 1024) throw new Error("XML is too large (2 MB maximum).");
    if (/<!DOCTYPE\b/i.test(source)) {
      throw new Error("DOCTYPE and custom entities are not supported.");
    }
    var parser = new DOMParser();

    // XML-mode nodes are copied into JSON and never attached to the HTML DOM.
    var doc = parser.parseFromString(source, "application/xml");
    // Chromium embeds parsererror inside the partially parsed root; Firefox
    // and other engines may return parsererror as the root itself.
    // Firefox/jsdom use the parsererror namespace; Chromium uses XHTML
    // and inserts a styled diagnostic block (heading plus error details).
    var mozillaErrors = doc.getElementsByTagNameNS("http://www.mozilla.org/newlayout/xml/parsererror.xml", "parsererror");
    var chromeErrors = Array.from(doc.getElementsByTagNameNS("http://www.w3.org/1999/xhtml", "parsererror"));
    var chromeDiagnostic = chromeErrors.some(function (node) {
      return node.hasAttribute("style") && node.getElementsByTagNameNS(node.namespaceURI, "h3").length &&
        node.getElementsByTagNameNS(node.namespaceURI, "div").length;
    });
    if (mozillaErrors.length || chromeDiagnostic) {
      throw new Error("Invalid XML — check the tags.");
    }
    if (!doc.documentElement) {
      throw new Error("XML is incomplete.");
    }
    return doc.documentElement;
  }

  function xmlNodeToJson(node, depth) {
    depth = depth || 0;
    if (depth >= 128) throw new Error("XML nesting is too deep (128 levels maximum).");
    var obj = Object.create(null);
    var i;
    if (node.attributes) {
      for (i = 0; i < node.attributes.length; i++) {
        var a = node.attributes[i];
        obj["@" + a.name] = a.value;
      }
    }
    var hasElementChildren = false;
    var textParts = [];
    for (i = 0; i < node.childNodes.length; i++) {
      var ch = node.childNodes[i];
      if (ch.nodeType === 1) {
        hasElementChildren = true;
        var val = xmlNodeToJson(ch, depth + 1);
        if (obj[ch.nodeName] !== undefined) {
          if (!Array.isArray(obj[ch.nodeName])) obj[ch.nodeName] = [obj[ch.nodeName]];
          obj[ch.nodeName].push(val);
        } else {
          obj[ch.nodeName] = val;
        }
      } else if (ch.nodeType === 3 || ch.nodeType === 4) {
        if (ch.nodeValue.trim()) textParts.push(ch.nodeValue.trim());
      }
    }
    var text = textParts.join(" ");
    if (!hasElementChildren) {
      if (!node.attributes || node.attributes.length === 0) return text;
      if (text) obj["#text"] = text;
    } else if (text) {
      obj["#text"] = text;
    }
    return obj;
  }

  els.x2j.addEventListener("click", function () {
    var text = els.xmlIn.value.trim();
    els.x2jOut.value = "";
    els.x2jWrap.classList.add("hidden");
    if (!text) { msg(els.msg1, "Paste some XML (or drop an .xml file) first.", "err"); return; }
    try {
      var root = parseXml(text);
      var result = Object.create(null);
      result[root.nodeName] = xmlNodeToJson(root);
      els.x2jOut.value = JSON.stringify(result, null, 2);
      els.x2jWrap.classList.remove("hidden");
      msg(els.msg1, "Converted to JSON.", "ok");
    } catch (e) {
      els.x2jOut.value = "";
      els.x2jWrap.classList.add("hidden");
      msg(els.msg1, e.message || "Invalid XML — check the tags.", "err");
    }
  });

  els.copyX2j.addEventListener("click", function () { copyText(els.x2jOut.value, function () { toast("JSON copied!", "ok"); }); });
  els.dlX2j.addEventListener("click", function () {
    if (els.x2jOut.value) downloadBlob(new Blob([els.x2jOut.value], { type: "application/json" }), "data.json");
  });

  /* ---------- JSON -> XML ---------- */
  function esc(s) {
    return String(s)
      .replace(/&/g, "&" + "amp;")
      .replace(/</g, "&" + "lt;")
      .replace(/>/g, "&" + "gt;")
      .replace(/"/g, "&" + "quot;");
  }
  function safeTag(tag) {
    var t = String(tag);
    // Reject invalid XML names rather than silently changing data keys.
    if (!/^[\p{L}_][\p{L}\p{N}\p{M}_.-]*(?::[\p{L}_][\p{L}\p{N}\p{M}_.-]*)?$/u.test(t)) throw new Error("Invalid XML element or attribute name: " + t);
    return t;
  }
  function jsonToXml(key, val, indent) {
    if (indent >= 128) throw new Error("JSON nesting is too deep (128 levels maximum).");
    var pad = "  ".repeat(indent);
    var tag = safeTag(key);
    if (Array.isArray(val)) {
      return val.map(function (item) { return jsonToXml(key, item, indent); }).join("");
    }
    var attrs = "";
    var children = [];
    var content = "";
    if (val !== null && typeof val === "object") {
      Object.keys(val).forEach(function (k) {
        if (k.charAt(0) === "@") {
          if (val[k] !== null && typeof val[k] === "object") throw new Error("XML attribute values must be scalar.");
          attrs += " " + safeTag(k.slice(1)) + '="' + esc(val[k] === null ? "" : val[k]) + '"';
        } else if (k === "#text") {
          if (val[k] !== null && typeof val[k] === "object") throw new Error("#text must be a scalar.");
          content = esc(val[k] === null ? "" : val[k]);
        } else {
          children.push(jsonToXml(k, val[k], indent + 1));
        }
      });
    } else {
      content = esc(val === null ? "" : val);
    }
    var opening = pad + "<" + tag + attrs + ">";
    if (!children.length) return opening + content + "</" + tag + ">\n";
    if (content) {
      // XML-to-JSON groups child names, so exact mixed-content ordering
      // cannot be inferred. Put the explicit #text before its children.
      return opening + content + "\n" + children.join("") + pad + "</" + tag + ">\n";
    }
    return opening + "\n" + children.join("") + pad + "</" + tag + ">\n";
  }

  els.j2x.addEventListener("click", function () {
    var text = els.jsonIn.value.trim();
    els.j2xOut.value = "";
    els.j2xWrap.classList.add("hidden");
    if (!text) { msg(els.msg2, "Paste some JSON first.", "err"); return; }
    try {
      if (text.length > 2 * 1024 * 1024) throw new Error("JSON is too large (2 MB maximum).");
      var data = JSON.parse(text);
      var xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
      if (Array.isArray(data)) {
        xml += jsonToXml("root", { item: data }, 0);
      } else if (data !== null && typeof data === "object") {
        var keys = Object.keys(data);
        if (keys.length === 1 && !Array.isArray(data[keys[0]]) && keys[0].charAt(0) !== "@" && keys[0] !== "#text") {
          xml += jsonToXml(keys[0], data[keys[0]], 0);
        } else {
          xml += jsonToXml("root", data, 0);
        }
      } else {
        xml += jsonToXml("value", data, 0);
      }
      // Ensure exactly one root and valid names, namespaces and characters.
      parseXml(xml);
      els.j2xOut.value = xml;
      els.j2xWrap.classList.remove("hidden");
      msg(els.msg2, "Converted to XML.", "ok");
    } catch (e) {
      els.j2xOut.value = "";
      els.j2xWrap.classList.add("hidden");
      msg(els.msg2, "Conversion failed: " + e.message, "err");
    }
  });

  els.copyJ2x.addEventListener("click", function () { copyText(els.j2xOut.value, function () { toast("XML copied!", "ok"); }); });
  els.dlJ2x.addEventListener("click", function () {
    if (els.j2xOut.value) downloadBlob(new Blob([els.j2xOut.value], { type: "application/xml" }), "data.xml");
  });

})();
