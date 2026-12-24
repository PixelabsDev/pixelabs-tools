const fs = require('fs');
function mount(name) {
  const html = fs.readFileSync('./tools/' + name + '.html', 'utf8');
  document.body.innerHTML = new DOMParser().parseFromString(html, 'text/html').body.innerHTML;
  window.toast = jest.fn();
  window.downloadBlob = jest.fn();
  window.escapeHtml = String;
  window.formatBytes = String;
  window.renderFileRow = (_, opts) => {
    const row = document.createElement('div');
    row.textContent = opts.nameHtml + ' ' + opts.sizeHtml;
    return row;
  };
  window.URL.createObjectURL = jest.fn(() => 'blob:test');
  window.URL.revokeObjectURL = jest.fn();
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  window.makeDropzone = jest.fn();
  window.eval(fs.readFileSync('./assets/js/tools/' + name + '.js', 'utf8'));
}
function el(id) { return document.getElementById(id); }
function set(id, v) { el(id).value = String(v); el(id).dispatchEvent(new Event('input')); }

test('1:1 dimensions never use a YouTube thumbnail or story label', () => {
  mount('aspect-ratio');
  document.querySelector('[data-w="1"][data-h="1"]').click();
  expect(el('sizes').textContent).toContain('Instagram square post 1080 × 1080');
  expect(el('sizes').textContent).not.toMatch(/YouTube|Full HD|Instagram story/);
  document.querySelector('[data-w="16"][data-h="9"]').click();
  expect(el('sizes').textContent).toContain('YouTube thumbnail 1280 × 720');
});

test('invalid resizer dimensions after success hide previous preview and clear stale download', () => {
  const previousImage = window.Image;
  try {
    window.Image = class {
      constructor() { this.naturalWidth = 150; this.naturalHeight = 100; }
      set src(value) { this.onload(); }
    };
    const ctx = { drawImage: jest.fn(), fillRect: jest.fn() };
    jest.spyOn(window.HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    jest.spyOn(window.HTMLCanvasElement.prototype, 'toBlob').mockImplementation((fn, mime) => fn(new Blob(['x'], {type:mime})));
    mount('image-resizer');
    window.makeDropzone.mock.calls[0][0].onFiles([new File(['fixture'], 'test.png', {type:'image/png'})]);
    for (const invalid of ['0', '-100', '99999', '1.5']) {
      set('w',75);
      el('apply-btn').click();
      expect(el('download-btn').disabled).toBe(false);
      set('w',invalid);
      el('apply-btn').click();
      expect(el('msg').textContent).toContain('Enter valid whole-number width and height');
      expect(el('download-btn').disabled).toBe(true);
      expect(el('preview-panel').classList.contains('hidden')).toBe(true);
      el('download-btn').click();
      expect(window.downloadBlob).not.toHaveBeenCalled();
    }
  } finally {
    window.Image = previousImage;
    jest.restoreAllMocks();
  }
});

test('JSON formatter clears stale output when empty input is retried', () => {
  mount('json-formatter');
  set('input','{"a":1}');
  document.querySelector('[data-action="format2"]').click();
  expect(el('output').textContent).toContain('"a": 1');
  set('input','');
  document.querySelector('[data-action="format2"]').click();
  expect(el('output').textContent).toBe('Formatted JSON will appear here.');
});
