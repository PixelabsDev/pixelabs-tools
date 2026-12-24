"""Optional Chromium browser regressions for reported issues.

Requirements: Python 3, playwright, Pillow, ffmpeg, and installed Chromium.
Run build.sh to fetch the project's pinned dependencies, then:
  BROWSER_EXECUTABLE=/path/to/chromium python tests/browser_reported_qa.py
Without BROWSER_EXECUTABLE, use Playwright's installed Chromium.
All inputs are synthetic silent clips, simple images or a single-frequency
technical measurement signal. No personal files or production API calls.
"""
import os,threading,http.server,socketserver,tempfile,wave,subprocess,math,struct,ast
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
server=socketserver.TCPServer(('127.0.0.1',0),lambda *a,**k: Quiet(*a,directory=str(ROOT),**k))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_address[1]}/tools/'
fixtures=tempfile.TemporaryDirectory(prefix='reported-fixture-')
td=Path(fixtures.name)
for n,secs in [('one',3),('two',2)]:
    with wave.open(str(td/f'{n}.wav'),'wb') as w:
        w.setparams((1,2,16000,0,'NONE','not compressed')); w.writeframes(b'\x00'*2*16000*secs)
with wave.open(str(td/'signal.wav'),'wb') as w:
    # Single periodic technical test signal (never played): measure the output's
    # zero-crossing frequency independently from the resulting file duration.
    w.setparams((1,2,16000,0,'NONE','not compressed'))
    w.writeframes(b''.join(struct.pack('<h',round(5000*math.sin(2*math.pi*400*i/16000))) for i in range(16000*3)))
subprocess.run(['ffmpeg' ,'-hide_banner','-loglevel','error','-f','lavfi','-i','testsrc2=size=320x180:rate=10','-t','12','-c:v','libvpx','-an',str(td/'sample.webm')],check=True)
for n,s in [('p1',(320,180)),('p2',(180,240))]:
    Image.new('RGB',s,(80,160,150)).save(td/f'{n}.png')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER_EXECUTABLE') or None,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--mute-audio'])
    ctx=b.new_context(accept_downloads=True,locale='en-US',timezone_id='UTC',service_workers='block')
    p=ctx.new_page()
    errors=[]
    failures=[]
    p.on('pageerror',lambda e: errors.append(str(e)))
    def go(name):
        p.goto(base+name+'.html')
        p.wait_for_load_state('load')
    def clip(name):
        with wave.open(str(name),'rb') as w: return w.getnframes()/w.getframerate()
    def dl(sel):
        with p.expect_download(timeout=60000) as d: p.click(sel)
        return d.value.path()
    def test(name,fn):
        errors.clear()
        try:
            fn()
            assert not errors,errors
            print('PASS',name,flush=True)
        except Exception as e:
            failures.append(name)
            print('FAIL',name,repr(e),errors,flush=True)
    def cron():
        go('cron-tool');p.fill('#cron','*/15 9-17 * * 1-5')
        print(p.locator('#next-runs').inner_text(),flush=True)
        assert p.locator('#next-runs .file-row').count()==5
        for val in p.locator('#next-runs .file-row').all_text_contents():
            import re
            minute=re.search(r':(\d\d)',val).group(1)
            assert int(minute)%15==0
        p.fill('#cron','*/0 * * * *'); assert 'Invalid cron' in p.locator('#msg').inner_text()
    test('cron step',cron)
    def axios():
        go('curl-converter');p.fill('#in',"curl 'https://example.com' -H 'Content-Type: application/json' -d '{\"x\":1}'");p.select_option('#lang','axios');p.click('#conv-btn')
        code=p.locator('#out').input_value();print(code,flush=True)
        result=p.evaluate('(code)=>{let result; let axios=(cfg)=>{result=cfg;return Promise.resolve({data:null})};new Function("axios",code)(axios);return result}',code)
        assert result['data']['x']==1 and result['url']=='https://example.com' and result['method']=='POST'
        p.fill('#in',"curl 'https://example.com' -u 'test:fixture' --json '{\"x\":[null,true,false]}'")
        p.select_option('#lang','fetch');p.click('#conv-btn');code=p.locator('#out').input_value()
        assert 'Authorization' in code and 'Basic dGVzdDpmaXh0dXJl' in code
        p.select_option('#lang','python');p.click('#conv-btn');code=p.locator('#out').input_value()
        ast.parse(code);assert '[None, True, False]' in code and 'Authorization' in code

    test('Axios JS executes',axios)
    def units():
        go('unit-converter'); assert '9.31e-10' in p.locator('#results').inner_text()
        p.select_option('#scale','1000');assert '1.00e-9' in p.locator('#results').inner_text()
        p.select_option('#unit','12');p.fill('#val','8');assert '1 MB/s' in p.locator('#results').inner_text();assert p.locator('#time-panel').is_hidden()
        p.select_option('#unit','7');p.fill('#val','1');assert '1,000 megabyte' in p.locator('#results').inner_text()
        p.select_option('#scale','1024');assert '1,024 megabyte' in p.locator('#results').inner_text()
    test('Data size formatter and bandwidth', units)
    def sql():
        go('sql-formatter');p.fill('#in','select COUNT(o.id) from orders o where o.id in (1,2);');p.click('#fmt-btn');v=p.locator('#out').input_value();assert 'COUNT(o.id)' in v and 'IN (' in v,v
    test('SQL formatting',sql)
    def nginx():
        go('server-config');p.fill('#domain','example.com');p.click('#gen-btn');o=p.locator('#out').input_value();assert o.count('ssl_certificate ')==2 and 'server_name www.example.com;' in o and 'server_name example.com;' in o
        p.select_option('#www','www');p.click('#gen-btn');o=p.locator('#out').input_value();assert o.count('server_name www.example.com;')==1 and o.count('server_name example.com;')==1
        p.uncheck('#opt-https');p.click('#gen-btn');assert 'ssl_certificate' not in p.locator('#out').input_value()
    test('Nginx redirects, TLS paths',nginx)
    def pom():
        go('pomodoro');p.select_option('#sound','off');p.click('#skip-btn');assert '0 focus sessions completed' in p.locator('#sessions').inner_text();assert p.locator('#phase').inner_text().lower()=='short break'
    test('Pomodoro skip',pom)
    def tz():
        go('timezone');p.fill('#dt','2026-12-25T10:00'); v=p.locator('#results').inner_text();assert '11:30 PM' in v and '04:30 AM' in v,v
        p.fill('#dt','');assert 'complete date' in p.locator('#results').inner_text()
        p.fill('#dt','2222-12-25T10:00');assert 'valid date' in p.locator('#results').inner_text()
    test('Timezone valid/invalid',tz)
    def audio():
        go('audio-pitch-speed');p.set_input_files('#file-input',str(td/'one.wav'));p.wait_for_selector('#editor-panel:not(.hidden)')
        assert p.locator('#slider').get_attribute('min')=='0.25'
        p.fill('#val','-12')
        # Numeric entry normalizes on blur; it must never produce a negative
        # playback rate or the one-frame/46-byte WAV from the older build.
        assert abs(clip(dl('#export-btn'))-12)<0.05
        assert p.locator('#val').input_value()=='0.25'
        p.fill('#val','1.5');assert abs(clip(dl('#export-btn'))-2)<0.03
        p.select_option('#proc','cloud');assert p.locator('#export-btn').inner_text()=='Download as MP3'
        p.select_option('#mode','pitch');assert p.locator('#proc').is_disabled() and p.locator('#proc').input_value()=='local'
        p.fill('#val','4'); assert abs(clip(dl('#export-btn'))-3)<0.03
        p.click('#preview-btn');p.wait_for_selector('#stop-btn:not([disabled])');p.click('#stop-btn')
        assert 'stopped' in p.locator('#msg').inner_text()
        p.wait_for_selector('#export-btn:not([disabled])')
        p.set_input_files('#file-input',str(td/'signal.wav'))
        p.wait_for_function("document.querySelector('#msg').textContent.includes('Loaded signal.wav')")
        p.fill('#val','4')
        result=dl('#export-btn')
        with wave.open(str(result),'rb') as wav:
            rate=wav.getframerate(); samples=struct.unpack('<'+'h'*wav.getnframes(),wav.readframes(wav.getnframes()))
            assert abs(len(samples)/rate-3)<0.03
            sample=samples[rate//2:rate*5//2]
            hz=sum(a<=0<b for a,b in zip(sample,sample[1:]))/(len(sample)/rate)
            expected=400*2**(4/12)
            print('pitch frequency',hz,'expected',expected,flush=True)
            assert abs(hz-expected)<8,(hz,expected)

    test('Audio speed, pitch-only duration, exact input and stop',audio)
    def trim():
        go('audio-trimmer');p.set_input_files('#file-input',str(td/'one.wav'));p.wait_for_selector('#editor-panel:not(.hidden)')
        p.fill('#start','1');assert '1.0' in p.locator('#sel-info').inner_text()
        p.fill('#end','2');assert '1.0s kept' in p.locator('#sel-info').inner_text()
        assert abs(clip(dl('#cut-btn'))-1)<0.03
    test('Audio trim live readout and duration',trim)
    def join():
        go('audio-joiner');p.set_input_files('#file-input',[str(td/'one.wav'),str(td/'two.wav')]);p.wait_for_selector('#editor-panel:not(.hidden)')
        assert 'one.wav' in p.locator('#file-list .file-row').first.inner_text()
        assert abs(clip(dl('#join-btn'))-5)<0.03
        p.select_option('#proc','cloud');assert 'MP3' in p.locator('#join-btn').inner_text()
    test('Audio join order, duration and Cloud label',join)
    def gif():
        go('video-to-gif');p.set_input_files('#file-input',str(td/'sample.webm'));p.wait_for_selector('#editor-panel:not(.hidden)')
        p.click('#make-btn');p.wait_for_selector('#result-panel:not(.hidden)',timeout=90000)
        out=dl('#download-btn');im=Image.open(out)
        assert im.size==(320,180),im.size
        assert im.n_frames==120,im.n_frames
        print('GIF',im.size,im.n_frames,flush=True)
        p.click('#mode-photos');assert p.locator('#result-panel').is_hidden()
        assert p.locator('#photo-msg').inner_text()==''
        p.set_input_files('#photo-input',[str(td/'p1.png'),str(td/'p2.png')]);p.wait_for_selector('#photo-panel:not(.hidden)');p.click('#photo-make');p.wait_for_selector('#result-panel:not(.hidden)',timeout=60000)
        im=Image.open(dl('#download-btn'));assert im.n_frames==2
        p.click('#mode-video');assert p.locator('#result-panel').is_hidden()
        # Simulate an unresponsive worker, switch processing modes, and make
        # sure the local job is disposed without starting a cloud upload.
        p.route('**/gif.worker.js',lambda r:r.fulfill(content_type='application/javascript',body='self.onmessage = function () {};'))
        p.click('#make-btn')
        p.wait_for_function("document.querySelector('#make-btn').textContent.includes('Encoding')")
        p.select_option('#proc','cloud')
        assert p.locator('#make-btn').is_enabled() and p.locator('#result-panel').is_hidden()
        p.unroute('**/gif.worker.js')
        p.select_option('#proc','local')
        # A worker constructor failure must be visible and release the button.
        p.evaluate("() => { window.Worker = function() { throw new Error('test worker unavailable'); }; }")
        p.click('#make-btn')
        p.wait_for_selector('#make-btn:not([disabled])',timeout=30000)
        assert 'Could not start' in p.locator('#msg').inner_text()

    test('GIF default 320px/10fps, aspect ratio, photos reset', gif)
    b.close()
    server.shutdown()
    fixtures.cleanup()
    if failures: raise SystemExit('Failed: '+', '.join(failures))
