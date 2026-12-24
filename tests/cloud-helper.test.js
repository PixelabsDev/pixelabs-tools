const fs = require("fs");
const path = require("path");
const vm = require("vm");
const source = fs.readFileSync(path.join(__dirname, "../assets/js/cloud.js"), "utf8");

function helper({ abort = false, decode = true } = {}) {
  const revokeObjectURL = jest.fn();
  const createObjectURL = jest.fn(() => "blob:test");
  class MockXHR {
    open() {}
    send() {
      if (abort) this.onabort();
      else {
        this.status = 200;
        this.response = new ArrayBuffer(1);
        this.onload();
      }
    }
    getResponseHeader() { return null; }
  }
  class MockImage {
    set src(_) {
      this.naturalWidth = 10;
      this.naturalHeight = 20;
      if (decode) this.onload(); else this.onerror();
    }
  }
  const sandbox = { window: {}, XMLHttpRequest: MockXHR, Image: MockImage, Blob, FormData,
    URL: { createObjectURL, revokeObjectURL }, setTimeout, clearInterval, setInterval };
  vm.runInNewContext(source, sandbox);
  return { cloud: sandbox.window.CloudTools, revokeObjectURL };
}

test("settles aborted uploads instead of leaving them pending", async () => {
  const { cloud } = helper({ abort: true });
  await expect(cloud.post("/image/convert", {})).rejects.toThrow("upload cancelled");
});

test.each([true, false])("releases the temporary image URL (decoded=%s)", async decode => {
  const { cloud, revokeObjectURL } = helper({ decode });
  const result = await cloud.toBlob(new Uint8Array(1), "image/png");
  expect(result.w).toBe(decode ? 10 : 0);
  expect(result.h).toBe(decode ? 20 : 0);
  expect(revokeObjectURL).toHaveBeenCalledTimes(1);
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:test");
});
