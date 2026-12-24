const fs = require('fs');

function mount(name, type = 'image/png') {
  document.body.innerHTML = new DOMParser().parseFromString(
    fs.readFileSync('./tools/' + name + '.html', 'utf8'), 'text/html'
  ).body.innerHTML;
  window.URL.createObjectURL = jest.fn(() => 'blob:test');
  window.URL.revokeObjectURL = jest.fn();
  window.renderFileRow = jest.fn(() => document.createElement('div'));
  window.formatBytes = String;
  window.escapeHtml = String;
  window.toast = jest.fn();
  window.downloadBlob = jest.fn();
  window.CloudTools = {
    post: jest.fn(() => new Promise(() => {})),
    trackProcessing: jest.fn(() => jest.fn())
  };
  window.makeDropzone = jest.fn();
  const send = jest.fn();
  window.Worker = jest.fn(() => ({ postMessage: send, terminate: jest.fn() }));
  const drawImage = jest.fn();
  const addPage = jest.fn(() => ({ drawImage }));
  window.PDFLib = { PDFDocument: { create: jest.fn(async () => ({
    embedPng: async () => ({ width: 160, height: 100 }),
    addPage, save: async () => new Uint8Array([1,2,3])
  })) } };
  window.readFileAsArrayBuffer = jest.fn(async () => new ArrayBuffer(1));
  window.eval(fs.readFileSync('./assets/js/tools/' + name + '.js', 'utf8'));
  window.makeDropzone.mock.calls[0][0].onFiles([new File(['fixture'], 'sample.png', { type })]);
  set('proc', 'cloud');
  return { send, addPage };
}
function set(id, value) {
  const el = document.getElementById(id);
  el.value = String(value);
  el.dispatchEvent(new Event('change'));
}
function click(id) { document.getElementById(id).click(); }
function note() { return document.getElementById('proc-note').textContent; }

test('compression mode with manual quality, WEBP or custom dimensions stays local', () => {
  const { send } = mount('image-compressor');
  set('mode', 'quality');
  set('format', 'webp');
  set('max-dim', 80);
  expect(note()).toMatch(/no files will be uploaded/);
  click('compress-btn');
  expect(window.CloudTools.post).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledWith(expect.objectContaining({mime: 'image/webp', maxDim: 80, targetBytes: 0}));
});

test('a target smaller than one KB cannot be rounded up and uploaded', () => {
  const { send } = mount('image-compressor');
  set('target-unit', '1');
  set('target-kb', 700);
  click('compress-btn');
  expect(window.CloudTools.post).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledWith(expect.objectContaining({targetBytes: 700}));
});

test('format conversion with custom quality stays local', () => {
  const { send } = mount('image-converter');
  set('quality', 65);
  click('convert-btn');
  expect(window.CloudTools.post).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledWith(expect.objectContaining({quality: .65}));
});

test('PDF landscape and custom margin preserve the requested geometry locally', async () => {
  const { addPage } = mount('images-to-pdf');
  set('page-size', 'a4l');
  set('margin', 24);
  expect(note()).toMatch(/no files will be uploaded/);
  click('create-btn');
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(window.CloudTools.post).not.toHaveBeenCalled();
  expect(addPage).toHaveBeenCalledWith([841.89, 595.28]);
  expect(document.getElementById('page-size').value).toBe('a4l');
  expect(document.getElementById('margin').value).toBe('24');
});
