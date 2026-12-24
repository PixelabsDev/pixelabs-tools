const fs = require('fs');
const xmlJsonJs = fs.readFileSync('./assets/js/tools/xml-json.js', 'utf8');

describe('XML parser', () => {
  beforeEach(() => {
    document.body.innerHTML = `
      <textarea id="xml-in"></textarea>
      <button id="x2j-btn"></button>
      <textarea id="x2j-out"></textarea>
      <div id="x2j-wrap"></div>
      <button id="copy-x2j-btn"></button>
      <button id="dl-x2j-btn"></button>
      <div id="msg1"></div>
      <textarea id="json-in"></textarea>
      <button id="j2x-btn"></button>
      <textarea id="j2x-out"></textarea>
      <div id="j2x-wrap"></div>
      <button id="copy-j2x-btn"></button>
      <button id="dl-j2x-btn"></button>
      <div id="msg2"></div>`;
    global.toast = jest.fn();
    global.downloadBlob = jest.fn();
    eval(xmlJsonJs);
  });

  test('rejects a DOCTYPE that follows an XML declaration', () => {
    document.getElementById('xml-in').value =
      '<?xml version="1.0"?><!DOCTYPE root [<!ENTITY x "expanded">]><root>&x;</root>';
    document.getElementById('x2j-btn').click();
    expect(document.getElementById('msg1').textContent)
      .toBe('DOCTYPE and custom entities are not supported.');
  });

  test('does not mistake a valid parsererror element for a parser failure', () => {
    document.getElementById('xml-in').value =
      '<root><parsererror>ordinary XML content</parsererror><child>ok</child></root>';
    document.getElementById('x2j-btn').click();
    expect(JSON.parse(document.getElementById('x2j-out').value)).toEqual({
      root: { parsererror: 'ordinary XML content', child: 'ok' }
    });
  });

  test('rejects malformed XML', () => {
    document.getElementById('xml-in').value = '<root><child></root>';
    document.getElementById('x2j-btn').click();
    expect(document.getElementById('msg1').textContent).toMatch(/^Invalid XML/);
  });

  test('keeps markup-like text as inert textarea data', () => {
    document.getElementById('xml-in').value = '<root>&lt;img src=x onerror=alert(1)&gt;</root>';
    document.getElementById('x2j-btn').click();
    expect(document.getElementById('x2j-out').value).toContain('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img')).toBeNull();
  });

  test('serializes nested values and arrays in their original order', () => {
    document.getElementById('json-in').value = JSON.stringify({
      root: { '@id': 'r', first: 'one', items: [1, 2], last: 'end' }
    });
    document.getElementById('j2x-btn').click();

    const xml = document.getElementById('j2x-out').value;
    expect(xml).toContain('<root id="r">');
    expect(xml.indexOf('<first>')).toBeLessThan(xml.indexOf('<items>1</items>'));
    expect(xml.indexOf('<items>2</items>')).toBeLessThan(xml.indexOf('<last>'));
    expect(document.getElementById('msg2').textContent).toBe('Converted to XML.');
  });
});

describe('JSON to XML output', () => {
  beforeEach(() => {
    document.body.innerHTML = '<textarea id="xml-in"></textarea><button id="x2j-btn"></button><textarea id="x2j-out"></textarea><div id="x2j-wrap"></div><button id="copy-x2j-btn"></button><button id="dl-x2j-btn"></button><div id="msg1"></div><textarea id="json-in"></textarea><button id="j2x-btn"></button><textarea id="j2x-out"></textarea><div id="j2x-wrap"></div><button id="copy-j2x-btn"></button><button id="dl-j2x-btn"></button><div id="msg2"></div>';
    eval(xmlJsonJs);
  });
  function convert(value) {
    document.getElementById('json-in').value = JSON.stringify(value);
    document.getElementById('j2x-btn').click();
    return document.getElementById('j2x-out').value;
  }
  test('uses #text as element text, not a child named _text', () => {
    expect(convert({root:{'@id':'test','#text':'A & B'}})).toContain('<root id="test">A &amp; B</root>');
  });
  test('wraps top-level arrays in a single valid root', () => {
    const doc = new DOMParser().parseFromString(convert([1,2]), 'application/xml');
    expect(doc.documentElement.tagName).toBe('root');
    expect([...doc.querySelectorAll('item')].map(el => el.textContent)).toEqual(['1','2']);
  });
  test('supports namespaced names and keeps namespace attributes', () => {
    const xml = convert({'a:root':{'@xmlns:a':'urn:test','a:value':'hello'}});
    const doc = new DOMParser().parseFromString(xml,'application/xml');
    expect(doc.documentElement.namespaceURI).toBe('urn:test');
  });
  test('refuses an invalid XML name rather than changing the key', () => {
    expect(convert({'not a name':'x'})).toBe('');
    expect(document.getElementById('msg2').textContent).toContain('Invalid XML element or attribute name');
  });
});

test('rejects a browser parsererror nested inside a partial root and hides prior output', () => {
  document.body.innerHTML = '<textarea id="xml-in"></textarea><button id="x2j-btn"></button><textarea id="x2j-out"></textarea><div id="x2j-wrap"></div><button id="copy-x2j-btn"></button><button id="dl-x2j-btn"></button><div id="msg1"></div><textarea id="json-in"></textarea><button id="j2x-btn"></button><textarea id="j2x-out"></textarea><div id="j2x-wrap"></div><button id="copy-j2x-btn"></button><button id="dl-j2x-btn"></button><div id="msg2"></div>';
  const NativeParser = window.DOMParser;
  try {
    window.DOMParser = class {
      parseFromString(input, type) {
        return new NativeParser().parseFromString(input === '<root><child></root>' ?
          '<root><parsererror xmlns="http://www.w3.org/1999/xhtml" style="color:red"><h3>XML error</h3><div>Partial tree error</div></parsererror><child/></root>' : input, type);
      }
    };
    eval(xmlJsonJs);
    const input = document.getElementById('xml-in'), output = document.getElementById('x2j-out');
    input.value = '<root>valid</root>';
    document.getElementById('x2j-btn').click();
    expect(output.value).toContain('valid');
    input.value = '<root><child></root>';
    document.getElementById('x2j-btn').click();
    expect(output.value).toBe('');
    expect(document.getElementById('msg1').textContent).toMatch(/^Invalid XML/);
    expect(document.getElementById('x2j-wrap').classList.contains('hidden')).toBe(true);
  } finally {
    window.DOMParser = NativeParser;
  }
});
