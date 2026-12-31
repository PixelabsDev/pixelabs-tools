const fs = require("fs");
const path = require("path");

const toolsRoot = path.resolve(__dirname, "..");
const apiConfigPath = path.resolve(toolsRoot, "../pixelabs-api/asr_languages.json");

test("shared language config matches backend asr_languages.json and enforces 16kHz mono", () => {
  const feConfig = require("../assets/js/asr-config.js");
  expect(feConfig.sampleRate).toBe(16000);
  expect(feConfig.channels).toBe(1);
  expect(feConfig.languages.length).toBeGreaterThan(50);
  expect(feConfig.languages[0].code).toBe("en");
  expect(feConfig.languages.every(l => l.url.startsWith("https://"))).toBe(true);

  if (fs.existsSync(apiConfigPath)) {
    const beConfig = JSON.parse(fs.readFileSync(apiConfigPath, "utf8"));
    expect(beConfig.pinnedCommit).toBe(feConfig.pinnedCommit);
    expect(beConfig.sampleRate).toBe(16000);
    expect(beConfig.channels).toBe(1);
    expect(beConfig.languages).toEqual(feConfig.languages);
    expect(beConfig.vad).toEqual(feConfig.vad);
  }
});

test("speech-to-text page mounts with dual-mode toggle, language selector, and actions", () => {
  const html = fs.readFileSync(path.join(toolsRoot, "tools/speech-to-text.html"), "utf8");
  const script = fs.readFileSync(path.join(toolsRoot, "assets/js/tools/speech-to-text.js"), "utf8");
  document.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML;

  window.TINYASR_CONFIG = require("../assets/js/asr-config.js");
  window.escapeHtml = s => String(s || "").replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  window.makeDropzone = jest.fn();
  window.downloadBlob = jest.fn();
  window.toast = jest.fn();
  window.CloudTools = { URL: "/api" };

  window.eval(script);

  const langSelect = document.getElementById("stt-lang");
  expect(langSelect.options.length).toBe(window.TINYASR_CONFIG.languages.length);
  expect(langSelect.value).toBe("en");
  expect(document.getElementById("mode-local").checked).toBe(true);
  expect(document.getElementById("stt-copy-btn").disabled).toBe(true);

  // Switch to Cloud API mode
  const cloudRadio = document.getElementById("mode-cloud");
  cloudRadio.checked = true;
  cloudRadio.dispatchEvent(new Event("change"));
  expect(document.getElementById("stt-model-badge").textContent).toBe("Server-managed");
  expect(document.getElementById("stt-cache-bar").classList.contains("hidden")).toBe(true);
  expect(document.getElementById("privacy-pill-label").textContent).toBe("Cloud mode");

  // Switch back to On-Device mode
  const localRadio = document.getElementById("mode-local");
  localRadio.checked = true;
  localRadio.dispatchEvent(new Event("change"));
  expect(document.getElementById("stt-cache-bar").classList.contains("hidden")).toBe(false);
  expect(document.getElementById("privacy-pill-label").textContent).toBe("Local first");
});

test("Permissions-Policy allows same-origin microphone access", () => {
  const headers = fs.readFileSync(path.join(toolsRoot, "_headers"), "utf8");
  expect(headers).toMatch(/microphone=\(self\)/);
});

test("worker.js proxies ASR routes and includes pinned TinyASR WASM fallbacks", () => {
  const workerSrc = fs.readFileSync(path.join(toolsRoot, "worker.js"), "utf8");
  expect(workerSrc).toContain('"/asr/transcribe"');
  expect(workerSrc).toContain('"/asr/languages"');
  expect(workerSrc).toContain('"/assets/vendor/tinyasr.wasm"');
  expect(workerSrc).toContain('"/assets/vendor/tinyasr-relaxed.wasm"');
});
