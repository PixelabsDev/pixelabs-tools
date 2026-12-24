const fs = require('fs');
const code = fs.readFileSync('./assets/js/tools/text-case.js', 'utf8');
test('retains combining marks in non-Latin identifiers', () => {
  document.body.innerHTML = '<textarea id="input"></textarea><div id="output"></div><div id="stats"></div><button data-case="snake"></button><button id="copy-btn"></button><button id="clear-btn"></button>';
  global.toast = jest.fn();
  eval(code);
  document.getElementById('input').value = 'नमस्ते दुनिया';
  document.querySelector('[data-case=snake]').click();
  expect(document.getElementById('output').textContent).toBe('नमस्ते_दुनिया');
});

test('title case preserves contractions with straight and curly apostrophes', () => {
  document.body.innerHTML = '<textarea id="input"></textarea><div id="output"></div><div id="stats"></div><button data-case="title"></button><button id="copy-btn"></button><button id="clear-btn"></button>';
  global.toast = jest.fn();
  eval(code);
  document.getElementById('input').value = "don't it’s 'hello' – rock-n-roll";
  document.querySelector('[data-case=title]').click();
  expect(document.getElementById('output').textContent).toBe("Don’t It’s 'Hello' – Rock-N-Roll".replace('Don’t', "Don't"));
  document.getElementById('input').value = '';
  document.querySelector('[data-case=title]').click();
  expect(document.getElementById('output').textContent).toBe('Converted text will appear here.');
});
