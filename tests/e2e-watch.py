import subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8794','-d','/home/claude/taskmaster/www'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':375,'height':667},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8794/'); pg.wait_for_selector('.row')
    pg.fill('#q','watermelon as possible'); pg.wait_for_timeout(400); pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet')
    w=pg.locator('[data-watch]'); print('watch href:', w.get_attribute('href'))
    print('pills fit one row:', len(set(round(x['y']) for x in [pg.locator('.row2 .pill').nth(i).bounding_box() for i in range(4)]))==1, [round(pg.locator('.row2 .pill').nth(i).bounding_box()['width']) for i in range(4)])
    pg.screenshot(path='/home/claude/e2e/w_sheet.png')
    with ctx.expect_page() as np: w.tap()
    print('opens new tab:', np.value.url[:60]); np.value.close()
    pg.locator('[data-r=host]').tap(); pg.wait_for_selector('.vrow'); pg.wait_for_timeout(400); print('host video:', pg.inner_text('.vrow').replace('\n',' / '))
    pg.screenshot(path='/home/claude/e2e/w_host.png')
    pg.locator('[data-r=hostEdit]').tap(); pg.wait_for_selector('[data-he=start]'); print('edit start:', pg.input_value('[data-he=start]'))
    pg.fill('[data-he=start]','6:1x'); pg.locator('[data-r=heSave]').tap(); pg.wait_for_timeout(150); print('bad time msg:', pg.inner_text('.act .msg'))
    pg.fill('[data-he=start]','6:20'); pg.locator('[data-r=heSave]').tap(); pg.wait_for_selector('.vrow'); print('after:', pg.inner_text('.vrow').replace('\n',' / '), pg.get_attribute('.vrow a','href'))
    print('history:', pg.inner_text('.hist').split('\n')[1])
    pg.locator('[data-act=viewBack]').tap(); pg.wait_for_selector('.sheet'); print('sheet link now:', pg.get_attribute('[data-watch]','href'))
    pg.locator('.dim').first.tap(position={'x':200,'y':40}); pg.fill('#q','pop up a tent get in the tent'); pg.wait_for_timeout(400); pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet')
    print('tent link:', pg.get_attribute('[data-watch]','href') if pg.locator('[data-watch]').count() else 'none')
    pg.locator('.dim').first.tap(position={'x':200,'y':40}); pg.fill('#q','bring in the most unusual item'); pg.wait_for_timeout(400); pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet')
    print('row2 pills:', pg.locator('.row2 .pill').count())
finally: srv.kill()
print('errors',errs)
