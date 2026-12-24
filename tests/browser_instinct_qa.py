"""Optional headless Chromium regression checks for the follow-up QA cases.
Run build.sh first. Dependencies: Python 3, playwright, Pillow, Chromium.
BROWSER_EXECUTABLE may point to an installed Chromium executable.
Only synthetic data and local HTTP are used.
"""
import functools
import http.server
import json
import os
from pathlib import Path
import tempfile
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
server = http.server.ThreadingHTTPServer(
    ("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
)
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"

try:
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        img_path = Path(tmp) / "fixture.png"
        Image.new("RGBA", (150, 100), (150, 20, 40, 130)).save(img_path)
        options = {"args": ["--no-sandbox", "--disable-dev-shm-usage", "--mute-audio"]}
        if os.getenv("BROWSER_EXECUTABLE"):
            options["executable_path"] = os.environ["BROWSER_EXECUTABLE"]
        browser = pw.chromium.launch(**options)
        context = browser.new_context(accept_downloads=True, service_workers="block")
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        def open_tool(name):
            page.goto(f"{base}/tools/{name}.html")
        def visible(selector):
            return page.locator(selector).is_visible()
        def value(selector):
            return page.locator(selector).input_value()
        def text(selector):
            return page.locator(selector).inner_text()
        def fill(selector, val):
            page.locator(selector).fill(val)
        def click(selector):
            page.locator(selector).click()
        open_tool("xml-json")
        fill("#xml-in", "<root><p>valid</p></root>"); click("#x2j-btn")
        assert json.loads(value("#x2j-out")) == {"root": {"p": "valid"}}
        for invalid in ("<root><child></root>", "<root><a>", "<root/><other/>"):
            fill("#xml-in", invalid); click("#x2j-btn")
            assert "Invalid XML" in text("#msg1") and not visible("#x2j-wrap")
            assert value("#x2j-out") == ""
        fill("#xml-in", "<root><parsererror>legit</parsererror></root>"); click("#x2j-btn")
        assert json.loads(value("#x2j-out")) == {"root": {"parsererror": "legit"}}
        print("PASS XML diagnostic detection and legitimate tags")

        open_tool("csv-json")
        fill("#csv-in", "id,code,count,large,decimal\n007,0012,42,9007199254740993,0.1234567890123456789")
        click("#to-json-btn")
        assert json.loads(value("#json-out")) == [{"id":"007","code":"0012","count":42,"large":"9007199254740993","decimal":"0.1234567890123456789"}]
        fill("#csv-in", "")
        assert value("#json-out") == "" and not visible("#json-out-wrap")
        click("#to-json-btn")
        assert "Paste some CSV" in text("#msg1")
        print("PASS CSV leading zeros, precision and clear state")

        open_tool("text-case")
        fill("#input", "don't stop. it’s fine"); click("[data-case=title]")
        assert text("#output") == "Don't Stop. It’s Fine"
        fill("#input", ""); click("[data-case=title]")
        assert "Converted text will appear here" in text("#output")
        print("PASS contractions and stale output")

        open_tool("aspect-ratio")
        click('[data-w="1"][data-h="1"]')
        square = text("#sizes")
        assert "YouTube" not in square and "Instagram story" not in square
        assert "1080 × 1080" in square
        click('[data-w="16"][data-h="9"]')
        assert "YouTube thumbnail" in text("#sizes") and "1280 × 720" in text("#sizes")
        print("PASS named aspect presets")

        open_tool("image-resizer")
        page.locator("#file-input").set_input_files(str(img_path))
        page.locator("#editor").wait_for()
        fill("#w", "75")
        for fmt, extension, decoded in (("jpeg", "jpg", "JPEG"), ("png", "png", "PNG"), ("webp", "webp", "WEBP")):
            page.locator("#format").select_option(fmt)
            click("#apply-btn")
            page.wait_for_function("!document.querySelector('#download-btn').disabled")
            with page.expect_download() as download:
                click("#download-btn")
            actual = download.value
            with Image.open(actual.path()) as image:
                assert image.format == decoded and image.size == (75, 50)
            assert actual.suggested_filename.endswith("." + extension)
        for invalid in ("0", "-100", "99999", "1.5"):
            fill("#w", "75"); click("#apply-btn")
            page.wait_for_function("!document.querySelector('#download-btn').disabled")
            fill("#w", invalid); click("#apply-btn")
            assert "Enter valid" in text("#msg")
            assert page.locator("#download-btn").is_disabled()
            assert not visible("#preview-panel")
        print("PASS 3 decoded image formats and invalid dimensions")

        open_tool("json-formatter")
        fill("#input", '{"x":1}'); click('[data-action=format2]')
        fill("#input", ""); click('[data-action=format2]')
        assert "Formatted JSON will appear here" in text("#output")
        assert "Paste some JSON" in text("#msg")
        print("PASS JSON stale output")

        page.goto(base + "/")
        assert "Unavailable" in text('a.tool-card[href="tools/toxicity-checker.html"] .tool-status-label')
        open_tool("toxicity-checker")
        assert page.locator("#run-btn").is_disabled()
        assert page.locator("#tc-input").is_disabled()
        assert visible("#service-status")
        print("PASS disconnected moderation notice")
        assert not errors, errors
        browser.close()
finally:
    server.shutdown()
