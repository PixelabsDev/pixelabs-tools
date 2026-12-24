/** @jest-environment jsdom */
const fs = require("fs");
const path = require("path");
const read = file => fs.readFileSync(path.resolve(__dirname, "..", file), "utf8");
const el = id => document.getElementById(id);
function load(name) {
  const doc = new DOMParser().parseFromString(read("tools/" + name + ".html"), "text/html");
  document.body.innerHTML = doc.body.innerHTML;
  Element.prototype.scrollIntoView = jest.fn();
  global.toast = jest.fn();
  global.escapeHtml = String;
  global.renderFileRow = (_file, options) => {
    const row = document.createElement("div");
    row.className = "file-row";
    row.innerHTML = options.nameHtml + " " + (options.sizeHtml || "");
    return row;
  };
  eval(read("assets/js/tools/" + name + ".js"));
}
function input(id, value, kind = "input") {
  el(id).value = value;
  el(id).dispatchEvent(new Event(kind, {bubbles: true}));
}
function expectCleared() {
  expect(el("out").value).toBe("");
  expect(el("out-panel").classList.contains("hidden")).toBe(true);
}
afterEach(() => jest.useRealTimers());

test.each([
  ["none", "server_name example.com www.example.com;", "return 301 https://example.com$request_uri;"],
  ["www", "server_name www.example.com example.com;", "return 301 https://www.example.com$request_uri;"],
  ["skip", "server_name www.example.com;", "return 301 https://www.example.com$request_uri;"]
])("pasted www URL is normalized with canonical mode %s", (mode, hosts, target) => {
  load("server-config");
  input("domain", "http://www.example.com/path");
  input("www", mode, "change");
  el("gen-btn").click();
  const config = el("out").value;
  expect(config).toContain(hosts);
  expect(config).toContain(target);
  expect(config).not.toContain("www.www.");
  expect(config).toContain("ssl_certificate ");
  expect(config).toContain("ssl_certificate_key ");
  if (mode === "skip") expect(config).not.toContain("server_name example.com;");
});

test("Redirect generator clears old code when editing or on invalid input, then recovers", () => {
  load("server-config");
  input("domain", "example.com");
  el("gen-btn").click();
  expect(el("out").value).not.toBe("");
  input("domain", "bad domain");
  expectCleared();
  el("gen-btn").click();
  expectCleared();
  expect(el("msg").textContent).toMatch(/valid domain/i);
  input("domain", "www.example.com");
  el("gen-btn").click();
  expect(el("out").value).toContain("server_name example.com www.example.com;");
  expect(el("msg").textContent).toBe("");
  const row = document.querySelector(".r-to");
  row.value = "/new";
  row.dispatchEvent(new Event("input", {bubbles: true}));
  expectCleared();
});

test("Apache canonical redirects avoid duplicated www and honor disabled HTTPS", () => {
  load("server-config");
  input("server", "apache", "change");
  input("www", "www", "change");
  input("domain", "http://www.example.com/path");
  el("opt-https").checked = false;
  el("gen-btn").click();
  expect(el("out").value).toContain("RewriteRule ^(.*)$ http://www.example.com/$1");
  expect(el("out").value).not.toContain("www.www.");
});

test("cURL invalid and changed input clears prior code; schemeless HTTP is absolute", () => {
  load("curl-converter");
  input("in", "curl https://example.com");
  el("conv-btn").click();
  expect(el("out").value).toContain('fetch("https://example.com"');
  input("in", "");
  expectCleared();
  el("conv-btn").click();
  expectCleared();
  expect(el("msg").textContent).toMatch(/Paste a cURL/);
  input("in", "curl definitely invalid input");
  el("conv-btn").click();
  expectCleared();
  expect(el("msg").textContent).toMatch(/only one URL/);
  input("in", "curl ftp://example.com");
  el("conv-btn").click();
  expectCleared();
  expect(el("msg").textContent).toMatch(/HTTP or HTTPS/);
  input("in", "curl example.com/path");
  el("conv-btn").click();
  expect(el("out").value).toContain('fetch("http://example.com/path"');
  input("lang", "axios", "change");
  expectCleared();
});

test("SQL formatter clears old code on edits and empty Format/Minify", () => {
  load("sql-formatter");
  input("in", "select 1");
  el("fmt-btn").click();
  expect(el("out").value).toContain("SELECT");
  input("in", "");
  expectCleared();
  el("fmt-btn").click();
  expectCleared();
  el("min-btn").click();
  expectCleared();
});

test("Cron five-minute step and invalid expression retain correct visible state", () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 24, 8, 59));
  load("cron-tool");
  input("cron", "*/5 * * * *");
  const rows = [...el("next-runs").querySelectorAll(".file-row")].map(row => row.textContent);
  expect(rows.map(row => row.match(/:(\d\d)/)[1])).toEqual(["00", "05", "10", "15", "20"]);
  input("cron", "invalid");
  expect(el("explain-panel").classList.contains("hidden")).toBe(true);
  expect(el("msg").textContent).toMatch(/Invalid cron/);
  input("cron", "0 9 * * *");
  expect(el("explain-panel").classList.contains("hidden")).toBe(false);
  expect(el("msg").textContent).toBe("");
});
