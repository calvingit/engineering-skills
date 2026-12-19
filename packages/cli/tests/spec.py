"""Check the standalone specification without a server or build step."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[3]
template = root / 'skills/to-html-spec/assets/spec-template.html'
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.environ.get('CHROMIUM_PATH', '/usr/bin/chromium'),
        args=['--no-sandbox'],
    )
    page = browser.new_page(color_scheme='dark', viewport={'width': 1200, 'height': 640})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(template.as_uri())
    assert page.locator('html').get_attribute('data-theme') == 'dark'
    page.get_by_label('浅色').check()
    page.reload()
    assert page.locator('html').get_attribute('data-theme') == 'light'
    page.get_by_label('跟随系统').check()
    assert page.locator('html').get_attribute('data-theme') == 'dark'
    page.set_viewport_size({'width': 360, 'height': 640})
    page.click('nav a[href="#requirements"]')
    page.wait_for_selector('nav a[href="#requirements"][aria-current]')
    assert page.locator('nav').bounding_box()['y'] == 0
    for link, target in [('#R1 a', '#AC1'), ('#AC1 a', '#R1')]:
        page.locator(link).first.click()
        assert page.url.endswith(target)
        assert page.locator(target).bounding_box()['y'] >= page.locator('nav').bounding_box()['height']
    page.click('nav a[href="#acceptance"]')
    page.wait_for_selector('nav a[href="#acceptance"][aria-current]')
    page.click('nav a[href="#decisions"]')
    page.wait_for_selector('nav a[href="#decisions"][aria-current]')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not page.locator('main :is(input, button, select, textarea, form)').count()
    assert not errors, errors
    static = browser.new_page(java_script_enabled=False)
    static.goto(template.as_uri())
    assert static.locator('#AC4').is_visible() and static.locator('#Q1').is_visible()
    browser.close()
