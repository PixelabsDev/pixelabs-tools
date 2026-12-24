const fs = require('fs');
const Papa = require('papaparse');
const source = fs.readFileSync('./assets/js/tools/csv-json.js', 'utf8');

function mountConverter(papa = Papa) {
  document.body.innerHTML = `
    <textarea id="csv-in"></textarea><button id="to-json-btn"></button><textarea id="json-out"></textarea>
    <div id="json-out-wrap" class="hidden"></div><button id="copy-json-btn"></button><button id="dl-json-btn"></button><div id="msg1"></div>
    <textarea id="json-in"></textarea><button id="to-csv-btn"></button><textarea id="csv-out"></textarea>
    <div id="csv-out-wrap" class="hidden"></div><button id="copy-csv-btn"></button><button id="dl-csv-btn"></button><div id="msg2"></div>`;
  window.Papa = papa;
  window.toast = jest.fn();
  window.downloadBlob = jest.fn();
  window.missingLib = jest.fn();
  window.eval(source);
}

beforeEach(() => mountConverter());

test('copy actions report clipboard failures', async () => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: jest.fn().mockRejectedValue(new Error('denied')) }
  });
  document.getElementById('json-out').value = '[]';
  document.getElementById('copy-json-btn').click();
  await Promise.resolve();
  expect(window.toast).toHaveBeenCalledWith('Copy failed — select the text manually.', 'err');
});

test('copy actions handle unavailable clipboard', () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  document.getElementById('copy-csv-btn').click();
  expect(window.toast).toHaveBeenCalledWith('Copy not available — select the text manually.', 'err');
});

test('download actions create the expected file blobs and skip empty output', () => {
  const jsonOut = document.getElementById('json-out');
  jsonOut.value = '[1]';
  document.getElementById('dl-json-btn').click();
  expect(window.downloadBlob).toHaveBeenCalledWith(expect.any(Blob), 'data.json');
  document.getElementById('dl-csv-btn').click();
  expect(window.downloadBlob).toHaveBeenCalledTimes(1);
});

test('CSV drop reads a file and dragover prevents browser navigation', () => {
  class Reader {
    readAsText() { this.result = 'name\nAda'; this.onload(); }
  }
  window.FileReader = Reader;
  const input = document.getElementById('csv-in');
  const drop = new Event('drop', { cancelable: true });
  Object.defineProperty(drop, 'dataTransfer', { value: { files: [new File(['name\nAda'], 'data.csv')] } });
  input.dispatchEvent(drop);
  expect(input.value).toBe('name\nAda');
  expect(drop.defaultPrevented).toBe(true);
  const dragover = new Event('dragover', { cancelable: true });
  input.dispatchEvent(dragover);
  expect(dragover.defaultPrevented).toBe(true);
});

test('missing PapaParse reports the missing library', () => {
  document.body.innerHTML = '<div></div>';
  window.Papa = undefined;
  window.eval(source);
  expect(window.missingLib).toHaveBeenCalledWith('PapaParse (run build.sh)');
});

test('uses all object keys as CSV columns, not just the first row', () => {
  document.getElementById('json-in').value = '[{"a":1,"b":2},{"a":3,"c":4}]';
  document.getElementById('to-csv-btn').click();
  expect(document.getElementById('csv-out').value.replace(/\r/g,'')).toBe('a,b,c\n1,2,\n3,,4');
});

test('reports malformed rows instead of presenting partial conversion as success', () => {
  document.getElementById('csv-in').value = 'name,age\nAda,23\nJane,29,extra';
  document.getElementById('to-json-btn').click();
  expect(document.getElementById('json-out').value).toBe('');
  expect(document.getElementById('msg1').textContent).toMatch(/Could not parse this CSV/);
});

test('preserves leading-zero identifiers and precision-losing numbers as strings', () => {
  document.getElementById('csv-in').value = 'id,zip,safe,big,precise,decimal,flag,underflow\n007,0012,42,9007199254740993,0.1234567890123456789,0.125,true,1e-999';
  document.getElementById('to-json-btn').click();
  expect(JSON.parse(document.getElementById('json-out').value)).toEqual([{
    id: '007', zip: '0012', safe: 42, big: '9007199254740993',
    precise: '0.1234567890123456789', decimal: 0.125, flag: true, underflow: '1e-999'
  }]);
});

test('clears stale results after an empty retry in either direction', () => {
  const csv = document.getElementById('csv-in'), json = document.getElementById('json-in');
  csv.value = 'name,age\nAda,30';
  document.getElementById('to-json-btn').click();
  csv.value = '';
  document.getElementById('to-json-btn').click();
  expect(document.getElementById('json-out').value).toBe('');
  expect(document.getElementById('json-out-wrap').classList.contains('hidden')).toBe(true);
  json.value = '[{"name":"Ada"}]';
  document.getElementById('to-csv-btn').click();
  json.value = '';
  document.getElementById('to-csv-btn').click();
  expect(document.getElementById('csv-out').value).toBe('');
  expect(document.getElementById('csv-out-wrap').classList.contains('hidden')).toBe(true);
});

test('retains whitespace in CSV field values rather than trimming the final value', () => {
  document.getElementById('csv-in').value = 'id,code\n1, 012 ';
  document.getElementById('to-json-btn').click();
  expect(JSON.parse(document.getElementById('json-out').value)).toEqual([{id:1,code:' 012 '}]);
});
