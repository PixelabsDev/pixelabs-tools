const fs = require("fs");
const source = fs.readFileSync("./assets/js/tools/pdf-compressor.js", "utf8");
const page = fs.readFileSync("./tools/pdf-compressor.html", "utf8");
const original = (name, size) => ({ name, size });
const output = (size, kept = false) => ({ bytes: new Uint8Array(size), kept });

beforeEach(() => {
  document.body.innerHTML = new DOMParser().parseFromString(page, "text/html").body.innerHTML;
  global.makeDropzone = jest.fn();
  eval(source);
});

test("one unchanged PDF is not counted as compressed", () => {
  const result = window.__pdfSummarizeBatch([output(100, true)], [original("small.pdf", 100)]);
  expect(result.compressedCount).toBe(0);
  expect(result.keptCount).toBe(1);
  expect(result.message).toBe("Done! 0 PDFs compressed. 1 PDF unchanged (original kept).");
  expect(result.inBytes).toBe(result.outBytes);
});

test("one genuinely smaller PDF counts as compressed only", () => {
  const result = window.__pdfSummarizeBatch([output(50)], [original("scan.pdf", 100)]);
  expect(result.message).toBe("Done! 1 PDF compressed.");
  expect(result.inBytes - result.outBytes).toBe(50);
});

test("mixed successful batch counts each file in one category", () => {
  const result = window.__pdfSummarizeBatch([output(100, true), output(30), output(40, true)], [
    original("one.pdf", 100), original("two.pdf", 80), original("three.pdf", 40)
  ]);
  expect(result.message).toBe("Done! 1 PDF compressed. 2 PDFs unchanged (original kept).");
  expect(result.compressedCount + result.keptCount).toBe(3);
  expect(result.inBytes).toBe(220);
  expect(result.outBytes).toBe(170);
});

test("failures are excluded from byte savings and compressed counts", () => {
  const files = [original("keep.pdf", 30), original("smaller.pdf", 100), original("invalid.pdf", 1000)];
  const result = window.__pdfSummarizeBatch([output(30, true), output(10), {error:"invalid"}], files);
  expect(result.message).toBe("Done with errors! 1 PDF compressed. 1 PDF unchanged (original kept). 1 PDF failed: invalid.pdf.");
  expect(result.kind).toBe("err");
  expect(result.compressedCount + result.keptCount + result.bad.length).toBe(3);
  expect(result.inBytes).toBe(130);
  expect(result.outBytes).toBe(40);
});
