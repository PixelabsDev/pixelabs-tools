/** @jest-environment node */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../sw.js'), 'utf8');
const modelCache = 'pixelabs-tinyasr-models-v1';
const version = source.match(/var CACHE_VERSION = "(pat-v\d+)"/)[1];
const old = 'pat-v' + (Number(version.slice(5)) - 1);

function harness(initial, scope = 'https://example.test/tools/') {
  const cacheNames = new Set(initial);
  const fetched = [];
  const deleted = [];
  const handlers = {};
  const self = {
    registration: { scope },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting: jest.fn(async () => {}),
    clients: { claim: jest.fn(async () => {}) }
  };
  const caches = {
    open: async (key) => { cacheNames.add(key); return { add: async (url) => fetched.push(url) }; },
    keys: async () => Array.from(cacheNames),
    delete: async (key) => { deleted.push(key); return cacheNames.delete(key); }
  };
  vm.runInNewContext(source, { self, caches });
  const event = async (name) => {
    let promise;
    handlers[name]({ waitUntil: (p) => { promise = p; } });
    await promise;
  };
  return { cacheNames, fetched, deleted, self, event };
}

test('activation removes only obsolete site asset caches, not downloaded models', async () => {
  const x = harness([old, version, modelCache, 'another-feature', 'pat-vx']);
  await x.event('activate');
  expect(x.deleted).toEqual([old]);
  expect([...x.cacheNames]).toEqual([version, modelCache, 'another-feature', 'pat-vx']);
  expect(x.self.clients.claim).toHaveBeenCalledTimes(1);
});

test('updates pre-cache both current WASM runtimes for prior speech users', async () => {
  const x = harness([old, modelCache]);
  await x.event('install');
  expect(x.fetched).toEqual(expect.arrayContaining([
    'https://example.test/tools/assets/vendor/tinyasr.wasm',
    'https://example.test/tools/assets/vendor/tinyasr-relaxed.wasm'
  ]));
  expect(x.self.skipWaiting).toHaveBeenCalledTimes(1);
  await x.event('activate');
  expect([...x.cacheNames]).toEqual([modelCache, version]);
});

test('first-time non-speech visitors do not download WASM or model packs in precache', async () => {
  const x = harness([]);
  await x.event('install');
  expect(x.fetched.some(url => /\.wasm$|\.tzf|\.onnx|\.tpar/.test(url))).toBe(false);
  expect(x.cacheNames.has(modelCache)).toBe(false);
});
