"""Optional Chromium test: distinguish compressed and unchanged PDF results.
Run build.sh first. Requires playwright, Pillow, reportlab, and Chromium.
BROWSER_EXECUTABLE may point to a Chromium executable. Tests only synthetic PDFs.
"""
from pathlib import Path
import functools
import http.server
import os
import tempfile
import threading
from PIL import Image
from reportlab.pdfgen.canvas import Canvas
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))
)
threading.Thread(target=server.serve_forever, daemon=True).start()
try:
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        folder = Path(tmp)
        small = folder / "optimal.pdf"
        c = Canvas(str(small), pagesize=(180, 120), pageCompression=1)
        c.drawString(15, 60, "Synthetic QA PDF.")
        c.showPage(); c.save()
        scan = folder / "scan.pdf"
        # Large, uncompressed raster fixture with no user data.
        noise = Image.effect_noise((1150, 850), 40).convert("RGB")
        c = Canvas(str(scan), pagesize=(250, 190), pageCompression=0)
        c.drawInlineImage(noise, 0, 0, 250, 190)
        c.showPage(); c.save()
        options = {"args": ["--no-sandbox", "--disable-dev-shm-usage"]}
        if os.getenv("BROWSER_EXECUTABLE"):
            options["executable_path"] = os.environ["BROWSER_EXECUTABLE"]
        browser = pw.chromium.launch(**options)
        page = browser.new_context(accept_downloads=True, service_workers="block").new_page()
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.goto(f"http://127.0.0.1:{server.server_port}/tools/pdf-compressor.html")
        def select(paths):
            page.locator('#file-input').set_input_files([str(path) for path in paths])
        def run():
            page.locator('#compress-btn').click()
            page.locator('#results-panel').wait_for(state="visible", timeout=60000)
            return page.locator('#msg').inner_text()
        def download(n):
            with page.expect_download() as d:
                page.locator('#results button').nth(n).click()
            return Path(d.value.path()).read_bytes()
        select([small])
        assert run() == "Done! 0 PDFs compressed. 1 PDF unchanged (original kept)."
        assert download(0) == small.read_bytes()
        summary = page.locator("#summary").inner_text()
        assert "OUTPUT" in summary.upper() and "-0%" not in summary
        print("PASS unchanged PDF, original byte-for-byte, zero saving", flush=True)
        page.locator('#clear-btn').click()
        select([small, scan])
        assert run() == "Done! 1 PDF compressed. 1 PDF unchanged (original kept)."
        assert download(0) == small.read_bytes()
        compressed = download(1)
        assert compressed.startswith(b"%PDF-") and len(compressed) < scan.stat().st_size
        print("PASS mixed batch, compressed output bytes", len(compressed), flush=True)
        page.locator('#clear-btn').click()
        page.locator('#mode').select_option('cloud')
        calls = []
        def mock(route):
            calls.append(route.request.url)
            route.fulfill(status=200, headers={"Content-Type":"application/pdf","X-Kept":"1"}, body=small.read_bytes())
        page.route("**/api/compress", mock)
        select([small])
        assert run() == "Done! 0 PDFs compressed. 1 PDF unchanged (original kept)."
        assert download(0) == small.read_bytes()
        assert len(calls) == 1
        print("PASS mocked cloud original retained, count correct", flush=True)
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
