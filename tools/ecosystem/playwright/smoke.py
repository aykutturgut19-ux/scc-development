"""SCC Playwright smoke, synthetic content; no CRM access or secrets."""
import os
from playwright.sync_api import sync_playwright

HTML = '''<!doctype html><html lang="tr"><meta charset="utf-8"><title>SCC Test</title><main><h1>SCC Dashboard</h1><button id="open">Fabrika bilgisi</button><section id="details" hidden>Fabrika kapasitesi</section></main><script>document.querySelector('#open').onclick=()=>document.querySelector('#details').hidden=false</script></html>'''

def run():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'), headless=True)
        try:
            page = browser.new_page(viewport={'width': 390, 'height': 844})
            page.set_content(HTML)
            assert page.locator('h1').inner_text() == 'SCC Dashboard'
            assert not page.locator('#details').is_visible()
            page.locator('#open').click()
            assert page.locator('#details').is_visible()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            print('SCC_PLAYWRIGHT_SMOKE_PASS mobile=390x844 interaction=ok overflow=none')
        finally:
            browser.close()

if __name__ == '__main__':
    run()
