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
