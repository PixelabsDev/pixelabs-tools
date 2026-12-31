const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const page = fs.readFileSync(path.join(root, "index.html"), "utf8");
const script = fs.readFileSync(path.join(root, "assets/js/directory.js"), "utf8");
function loadDirectory() {
  // Parse the real shipped markup rather than maintaining a second fixture.
  document.body.innerHTML = new DOMParser().parseFromString(page, "text/html").body.innerHTML;
  window.eval(script);
}
const visible = () => [...document.querySelectorAll(".tool-card")].filter(card => !card.hidden);
function search(value) {
  const input = document.getElementById("tool-search");
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  return input;
}
beforeEach(loadDirectory);

test("all 35 utility links remain available including Speech to Text", () => {
  expect(visible()).toHaveLength(35);
  expect(new Set(visible().map(card => card.getAttribute("href"))).size).toBe(35);
  expect(visible().some(card => card.getAttribute("href") === "tools/speech-to-text.html")).toBe(true);
  expect(document.getElementById("tool-result-count").textContent).toBe("35 tools available");
});
test("category filters and multiword search work together", () => {
  const audio = document.querySelector('[data-filter="audio-video"]');
  audio.click();
  expect(audio.getAttribute("aria-pressed")).toBe("true");
  expect(visible()).toHaveLength(6);
  search("  VIDEO  gif ");
  expect(visible()).toHaveLength(1);
  expect(visible()[0].getAttribute("href")).toBe("tools/video-to-gif.html");
  expect(document.getElementById("tool-result-count").textContent).toBe("1 tool found");
});
test("empty state resets search, category and focus", () => {
  document.querySelector('[data-filter="developer"]').click();
  search("no-such-tool-zz");
  expect(visible()).toHaveLength(0);
  expect(document.getElementById("search-empty").hidden).toBe(false);
  document.getElementById("reset-search").click();
  expect(visible()).toHaveLength(35);
  expect(document.getElementById("search-empty").hidden).toBe(true);
  expect(document.activeElement.id).toBe("tool-search");
  expect(document.querySelector('[data-filter="all"]').getAttribute("aria-pressed")).toBe("true");
});
