/** @jest-environment jsdom */
const fs = require("fs");
const path = require("path");

const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const byId = id => document.getElementById(id);
function loadTool(name) {
  const doc = new DOMParser().parseFromString(read("tools/" + name + ".html"), "text/html");
  document.body.innerHTML = doc.body.innerHTML;
  Element.prototype.scrollIntoView = jest.fn();
  global.escapeHtml = String;
  global.renderFileRow = function (_file, options) {
    const row = document.createElement("div");
    row.className = "file-row";
    row.innerHTML = '<span class="name">' + options.nameHtml + '</span> ' + (options.sizeHtml || "");
    return row;
  };
  global.toast = jest.fn();
  global.TZMap = undefined;
  eval(read("assets/js/tools/" + name + ".js"));
}
function input(id, value) {
  byId(id).value = value;
  byId(id).dispatchEvent(new Event("input", {bubbles: true}));
}
function change(id, value) {
  byId(id).value = value;
  byId(id).dispatchEvent(new Event("change", {bubbles: true}));
}
afterEach(() => jest.useRealTimers());

test("cron respects independent wildcard and range steps and rejects zero steps", () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 24, 8, 59));
  loadTool("cron-tool");
  input("cron", "*/15 9-17 * * 1-5");
  let rows = [...byId("next-runs").querySelectorAll(".file-row")].map(row => row.textContent);
  expect(rows).toHaveLength(5);
  expect(rows.map(r => r.match(/:(\d\d)/)[1])).toEqual(["00", "15", "30", "45", "00"]);
  input("cron", "0,10-20/5 9 * * *");
  rows = [...byId("next-runs").querySelectorAll(".file-row")].map(row => row.textContent);
  expect(rows.map(r => r.match(/:(\d\d)/)[1])).toEqual(["00", "10", "15", "20", "00"]);
  input("cron", "*/0 * * * *");
  expect(byId("msg").textContent).toMatch(/Invalid cron/);
  expect(byId("explain-panel").classList.contains("hidden")).toBe(true);
});

test("Axios output parses as executable JS with correct URL, method, and body", async () => {
  loadTool("curl-converter");
  byId("in").value = "curl 'https://example.com/test' -H 'Content-Type: application/json' -d '{\"hello\":true}'";
  byId("lang").value = "axios";
  byId("conv-btn").click();
  const axios = jest.fn(() => Promise.resolve({ data: "ok" }));
  new Function("axios", byId("out").value)(axios);
  expect(axios).toHaveBeenCalledWith({
    url: "https://example.com/test", method: "POST",
    headers: {"Content-Type": "application/json"}, data: {hello: true}
  });
});

test("small exponential quantities preserve exponent and bandwidth units are separate", () => {
  loadTool("unit-converter");
  expect(byId("results").textContent).toContain("9.31e-10");
  change("scale", "1000");
  expect(byId("results").textContent).toContain("1.00e-9");
  change("unit", "12");
  input("val", "8");
  expect(byId("results").textContent).toContain("1 MB/s");
  expect(byId("time-panel").hidden).toBe(true);
  expect(byId("scale").disabled).toBe(true);
});

test("SQL attaches function opening parenthesis without affecting IN keyword", () => {
  loadTool("sql-formatter");
  byId("in").value = "select count(o.id) from orders o where o.id in (1,2);";
  byId("fmt-btn").click();
  expect(byId("out").value).toMatch(/COUNT\(o.id\)/);
  expect(byId("out").value).toMatch(/IN \(/);
});

test("Nginx generator emits certificate paths and non-conflicting canonical server names", () => {
  loadTool("server-config");
  byId("domain").value = "example.com";
  byId("www").value = "www";
  byId("gen-btn").click();
  let config = byId("out").value;
  expect(config.match(/ssl_certificate /g)).toHaveLength(2);
  expect(config).toContain("ssl_certificate_key /etc/letsencrypt/live/example.com/privkey.pem;");
  expect(config.match(/server_name www.example.com;/g)).toHaveLength(1);
  expect(config.match(/server_name example.com;/g)).toHaveLength(1);
  byId("opt-https").checked = false;
  byId("gen-btn").click();
  config = byId("out").value;
  expect(config).not.toContain("443 ssl");
  expect(config).toContain("return 301 http://www.example.com$request_uri;");
});

test("Pomodoro skips do not count as completed focus sessions; actual completion does", () => {
  jest.useFakeTimers();
  loadTool("pomodoro");
  byId("sound").value = "off";
  byId("skip-btn").click();
  expect(byId("sessions").textContent).toBe("0 focus sessions completed");
  byId("skip-btn").click();
  change("work", "1");
  byId("start-btn").click();
  jest.advanceTimersByTime(60000);
  expect(byId("sessions").textContent).toBe("1 focus session completed");
});

test("Timezone invalid or incomplete time displays a clear instruction", () => {
  jest.useFakeTimers();
  loadTool("timezone");
  input("dt", "2026-12-25T10:00");
  expect(byId("results").textContent).toMatch(/11:30 PM/i);
  input("dt", "");
  expect(byId("results").textContent).toContain("complete date and time");
  input("dt", "2222-12-25T10:00");
  expect(byId("results").textContent).toContain("valid date");
});
