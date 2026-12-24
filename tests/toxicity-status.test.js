const fs = require('fs');
const source = fs.readFileSync('./assets/js/tools/toxicity-checker.js', 'utf8');
test('HTTP 410 explicitly reports discontinuation, never retries or renders a score', async () => {
  document.body.innerHTML = '<textarea id="tc-input"></textarea><button id="run-btn"></button><button id="clear-btn"></button><div id="msg"></div><div id="result-panel" class="hidden"></div><div id="verdict"></div><div id="score-bar"></div><div id="score-val"></div><div id="rule-val"></div><div id="meta"></div>';
  window.fetch = jest.fn().mockResolvedValue({ ok: false, status: 410, json: () => Promise.resolve({ error: 'service_discontinued' }) });
  eval(source);
  document.getElementById('tc-input').value = 'Synthetic fixture';
  document.getElementById('run-btn').click();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(window.fetch).toHaveBeenCalledTimes(1);
  expect(document.getElementById('msg').textContent).toMatch(/discontinued and is currently unavailable/);
  expect(document.getElementById('result-panel').classList.contains('hidden')).toBe(true);
  expect(document.getElementById('run-btn').disabled).toBe(false);
});
