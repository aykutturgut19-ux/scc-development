import json
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
checks = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--disable-dev-shm-usage'])
    for w, h in [(320, 780), (390, 844), (768, 1024), (1280, 800), (1920, 1080)]:
        ctx = browser.new_context(viewport={'width': w, 'height': h}, reduced_motion='reduce', java_script_enabled=False)
        network = []
        def reject(route):
            network.append(route.request.url)
            route.abort()
        ctx.route('**/*', reject)
        page = ctx.new_page()
        html = (root / 'index.html').read_text()
        css = (root / 'tokens.css').read_text()
        assert '<link rel="stylesheet" href="tokens.css">' in html
        page.set_content(html.replace('<link rel="stylesheet" href="tokens.css">', '<style>' + css + '</style>'))
        assert page.locator('h1').is_visible()
        assert page.locator('.metric strong').inner_text() == '4/4'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.evaluate("getComputedStyle(document.documentElement).overflowX === 'clip' && getComputedStyle(document.body).overflowX === 'clip'")
        assert not network, network
        page.keyboard.press('Tab')
        assert page.locator('.action').evaluate('(x) => x.matches(\':focus-visible\') && getComputedStyle(x).outlineStyle === \'solid\'')
        page.locator('details summary').first.click()
        assert page.locator('details').first.get_attribute('open') is not None
        assert page.locator('details p').first.is_visible()
        if w == 1280:
            assert page.locator('.action').bounding_box()['y'] + page.locator('.action').bounding_box()['height'] < 800
        if w == 1920:
            assert page.locator('.shell').bounding_box()['width'] <= 1080
        checks.append({'viewport': f'{w}x{h}', 'no_overflow': True, 'keyboard_focus': True, 'details_without_js': True, 'external_requests': 0})
        if w in (390, 1280):
            page.locator('details summary').first.click()
            page.screenshot(path=str(root / f'preview-{w}.png'), full_page=True)
        ctx.close()
    browser.close()
print(json.dumps({'browser': 'Chromium', 'viewports': checks, 'all_passed': True}, ensure_ascii=False))
