/* Original PixelAbs directory controller. UI only; no remote calls. */
"use strict";
(function () {
  var input = document.getElementById("tool-search");
  if (!input) return;
  var groups = Array.from(document.querySelectorAll(".tool-category"));
  var filters = Array.from(document.querySelectorAll("[data-filter]"));
  var count = document.getElementById("tool-result-count");
  var title = document.getElementById("directory-title");
  var empty = document.getElementById("search-empty");
  var reset = document.getElementById("reset-search");
  var selected = "all";
  function render() {
    var tokens = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var total = 0;
    groups.forEach(function (group) {
      var hits = 0;
      var categoryMatches = selected === "all" || selected === group.dataset.category;
      group.querySelectorAll(".tool-card").forEach(function (card) {
        var text = card.textContent.toLowerCase();
        var visible = categoryMatches && tokens.every(function (token) { return text.includes(token); });
        card.hidden = !visible;
        if (visible) hits++;
      });
      group.hidden = hits === 0;
      total += hits;
    });
    filters.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.filter === selected));
    });
    var active = filters.find(function (button) { return button.dataset.filter === selected; });
    title.textContent = selected === "all" ? "All utilities" : active.querySelector("span").textContent;
    count.textContent = total + (total === 1 ? " tool" : " tools") + (tokens.length ? " found" : " available");
    empty.hidden = total !== 0;
  }
  filters.forEach(function (button) {
    button.addEventListener("click", function () { selected = button.dataset.filter; render(); });
  });
  input.addEventListener("input", render);
  reset.addEventListener("click", function () {
    input.value = ""; selected = "all"; render();
    if (filters.length) filters[0].parentElement.scrollLeft = 0;
    input.focus();
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && document.activeElement === input && input.value) {
      input.value = ""; render(); return;
    }
    var target = event.target;
    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName || "") && !target.isContentEditable) {
      event.preventDefault(); input.focus();
    }
  });
  render();
})();
