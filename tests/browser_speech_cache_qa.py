"""Manual Chromium lifecycle regression (no production changes).

Requires Python Playwright, Chromium, OpenSSL, `bash build.sh`, and real
pinned TinyASR model files in --models. Supply prior pat-v79 sw.js as
--baseline-worker (e.g. git show e0a9a24:sw.js > /tmp/sw-v79.js), and a
synthetic English WAV saying 'Hello, this is a Pixel Labs speech recognition
 test.' (--audio). Hindi (hi) supports inline English. Model bytes are
served as local test fixtures during the initial download only; all network
access is disabled for the subsequent offline test. No audio is uploaded.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import argparse, hashlib, ssl, tempfile, time, subprocess
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--baseline-worker', type=Path, required=True)
parser.add_argument('--models', type=Path, required=True)
parser.add_argument('--audio', type=Path, required=True)
parser.add_argument('--chromium', help='Optional Chromium executable; defaults to Playwright browser')
args = parser.parse_args()
ROOT = Path(__file__).resolve().parents[1]
OLD = args.baseline_worker.read_bytes()
NEW = (ROOT / 'sw.js').read_bytes()
AUDIO = str(args.audio.resolve())
MODELS = args.models.resolve()
fixture_checksums = {
    'silero_vad.onnx.gz': '4f4fd094f7d05a852d037c5c190c91fd2c0b87047f4f788da63ad7322e7fbc13',
    'tinypar.tpar.gz': 'e8b35212b43fd673de7fd86ced813fe44a2b126132a52b1c394d227e04917f4c',
    'hi-mr-ur.tzf.gz': '5f537351717b1770462a9d5b5c073e02a8f861b7610afcf517f7b7127cff3840',
}
for name, expected in fixture_checksums.items():
    assert hashlib.sha256((MODELS / name).read_bytes()).hexdigest() == expected, name
cert_dir = tempfile.TemporaryDirectory(prefix='pixelabs-asr-')
CERT = Path(cert_dir.name)
subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1',
                '-keyout',str(CERT/'key.pem'),'-out',str(CERT/'cert.pem'),'-subj','/CN=localhost',
                '-addext','subjectAltName=DNS:localhost,IP:127.0.0.1'], check=True,
               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
STATE={'worker': OLD, 'requests': []}
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_GET(self):
        STATE['requests'].append(self.path)
        if self.path.split('?')[0]=='/sw.js':
            data=STATE['worker']; self.send_response(200); self.send_header('Content-Type','application/javascript');self.send_header('Cache-Control','no-cache');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data);return
        super().do_GET()
    def do_POST(self):
        STATE['requests'].append('POST '+self.path);self.send_error(404)
httpd=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)))
ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(str(CERT/'cert.pem'),str(CERT/'key.pem'));httpd.socket=ctx.wrap_socket(httpd.socket,server_side=True)
Thread(target=httpd.serve_forever,daemon=True).start()
base=f'https://localhost:{httpd.server_port}'
pubkey = subprocess.check_output(['openssl','x509','-in',str(CERT/'cert.pem'),'-pubkey','-noout'])
der = subprocess.check_output(['openssl','pkey','-pubin','-outform','DER'],input=pubkey)
import base64
key = base64.b64encode(hashlib.sha256(der).digest()).decode('ascii')

def report(*args): print(*args,flush=True)
def details(p): return p.evaluate('''async () => {const out={};for(const k of await caches.keys()) {const c=await caches.open(k);out[k]=(await c.keys()).map(q=>q.url);}return out;}''')
def summary(d): return {k:[u.split('/')[-1] for u in v if '/models/' in u or '.wasm' in u] for k,v in d.items()}
def wait_pack(p):
    p.wait_for_function("document.querySelector('#stt-cache-summary').textContent.includes('1 language pack')",timeout=150000)
def transcribe(p):
    p.locator('#file-input').set_input_files(AUDIO)
    p.wait_for_function("document.querySelector('#msg').textContent.includes('Transcription complete')",timeout=150000)
    result=p.locator('#stt-transcript').inner_text().strip(); assert len(result)>8 and 'speech recognition test' in result.lower(),result; assert p.locator('#stt-copy-btn').is_enabled()
    return result,p.locator('#stt-metrics').inner_text()

with sync_playwright() as w:
    b=w.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage',f'--ignore-certificate-errors-spki-list={key}'])
    c=b.new_context(viewport={'width':390,'height':844},service_workers='allow')
    model_requests=[]
    def route_model(route):
        filename=route.request.url.split('/')[-1]
        fixture=MODELS/filename
        assert fixture.exists(),filename
        model_requests.append(filename)
        route.fulfill(status=200,headers={'Access-Control-Allow-Origin':'*','Content-Type':'application/octet-stream'},path=str(fixture))
    pattern='https://raw.githubusercontent.com/dkaraush/tinyasr/**/models/*'
    c.route(pattern,route_model)
    p=c.new_page(); p.on('pageerror',lambda e: report('PAGE ERROR',e)); p.on('requestfailed',lambda r: report('FAILED',r.url,r.failure) if 'tinyasr' in r.url else None)
    try:
        p.goto(base+'/tools/speech-to-text.html',wait_until='load');p.wait_for_function('navigator.serviceWorker.controller !== null',timeout=60000)
        p.locator('#stt-lang').select_option('hi'); p.locator('#stt-preload-btn').click(); wait_pack(p)
        pre=details(p);report('BASELINE',summary(pre)); assert 'pat-v79' in pre and any('hi-mr-ur.tzf.gz' in u for u in pre['pixelabs-tinyasr-models-v1'])
        online, metrics=transcribe(p); report('ONLINE',online,metrics)
        p.evaluate("caches.open('unrelated-feature-test')")
        before=details(p);STATE['worker']=NEW
        p.evaluate('navigator.serviceWorker.ready.then(r=>r.update()).then(()=>true)')
        deadline=time.monotonic()+60
        while time.monotonic()<deadline:
            try:
                current=details(p)
                if 'pat-v80' in current and 'pat-v79' not in current: break
            except Exception: pass
            time.sleep(.25)
        else: raise AssertionError('New service worker did not activate')
        p.wait_for_load_state('load');p.wait_for_function('navigator.serviceWorker.controller !== null'); wait_pack(p)
        after=details(p);report('AFTER UPDATE',summary(after))
        assert before['pixelabs-tinyasr-models-v1']==after['pixelabs-tinyasr-models-v1']
        assert 'unrelated-feature-test' in after
        assert any(u.endswith('/tinyasr.wasm') for u in after['pat-v80']) and any(u.endswith('/tinyasr-relaxed.wasm') for u in after['pat-v80'])
        report('MODEL FIXTURE REQUESTS',model_requests); assert set(model_requests)=={'silero_vad.onnx.gz','tinypar.tpar.gz','hi-mr-ur.tzf.gz'}; c.unroute(pattern,route_model); p.close(); c.set_offline(True); hits=len(STATE['requests']); p=c.new_page();p.on('pageerror',lambda e:report('OFFLINE PAGE ERROR',e)); p.goto(base+'/tools/speech-to-text.html',wait_until='load',timeout=60000); wait_pack(p)
        assert p.locator('#mode-local').is_checked(); assert p.locator('#stt-lang').input_value()=='hi'
        offline, metrics=transcribe(p);report('OFFLINE',offline,metrics);assert offline==online,(online,offline)
        assert len(STATE['requests'])==hits,STATE['requests'][hits:]
        p.locator('#stt-clear-cache-btn').click();p.wait_for_function("document.querySelector('#stt-cache-summary').textContent.includes('No models cached yet')",timeout=15000)
        final=details(p); report('CLEARED',summary(final));assert final.get('pixelabs-tinyasr-models-v1',[])==[];assert 'pat-v80' in final and 'unrelated-feature-test' in final
        p.locator('#file-input').set_input_files(AUDIO);p.wait_for_function("document.querySelector('#msg').textContent.includes('Network error downloading')",timeout=30000);report('OFFLINE AFTER CLEAR',p.locator('#msg').inner_text()); assert len(STATE['requests'])==hits
        report('PASS: actual model retained, old cache removed, cold offline transcript matched, explicit clear deleted models and offline reload correctly required download. No network hits offline.')
    except Exception as e:
        report('FAIL',str(e));
        try: report('STATUS',p.locator('#msg').inner_text(),p.locator('#stt-cache-summary').inner_text(),p.locator('#stt-progress-label').inner_text());report('CACHES',summary(details(p)))
        except: pass
        raise
    finally: b.close();httpd.shutdown();cert_dir.cleanup()
