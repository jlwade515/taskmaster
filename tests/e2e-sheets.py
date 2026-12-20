import subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8792','-d','/home/claude/taskmaster/www'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
def touch(cdp, typ, y): cdp.send('Input.dispatchTouchEvent', {'type': typ, 'touchPoints': [] if typ=='touchEnd' else [{'x': 200, 'y': y}]})
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':402,'height':760},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m:m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8792/'); pg.wait_for_selector('.row')
    cdp=ctx.new_cdp_session(pg)
    pg.fill('#q','find the host'); pg.wait_for_timeout(400); print('row:', pg.locator('.row .q').first.inner_text()[:60])
    pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet')
    print('credit gone:', pg.locator('.sheet .credit').count()==0)
    top=pg.eval_on_selector('.sheet','e=>e.getBoundingClientRect().top')
    touch(cdp,'touchStart',top+20); touch(cdp,'touchMove',top+60); print('sheet follows finger:', pg.eval_on_selector('.sheet','e=>e.style.transform'))
    touch(cdp,'touchMove',top+80); touch(cdp,'touchEnd',0); pg.wait_for_timeout(150); print('small pull springs back, still open:', pg.locator('.sheet').count(), repr(pg.eval_on_selector('.sheet','e=>e.style.transform')))
    touch(cdp,'touchStart',top+20); touch(cdp,'touchMove',top+80); touch(cdp,'touchMove',top+200); touch(cdp,'touchEnd',0); pg.wait_for_timeout(200)
    print('big pull closes:', pg.locator('.sheet').count()==0)
    # menu sheet + pull
    pg.locator('[data-act=menu]').tap(); pg.wait_for_selector('.sheet'); print('menu credit gone:', 'Karl' not in pg.inner_text('.sheet'))
    t2=pg.eval_on_selector('.sheet','e=>e.getBoundingClientRect().top'); touch(cdp,'touchStart',t2+10); touch(cdp,'touchMove',t2+60); touch(cdp,'touchMove',t2+180); touch(cdp,'touchEnd',0); pg.wait_for_timeout(200); print('menu pull closes:', pg.locator('.sheet').count()==0)
    # Safari toolbar collapsing: viewport grows; tab bar must stay at the bottom
    pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet'); pg.locator('.dim').first.tap(position={'x':200,'y':40}); pg.wait_for_timeout(100)
    pg.set_viewport_size({'width':402,'height':874}); pg.wait_for_timeout(200)
    print('tab bar bottom / screen:', pg.eval_on_selector('.tabs','e=>Math.round(e.getBoundingClientRect().bottom)'), 874)
    pg.screenshot(path='/home/claude/e2e/fix7.png')
finally: srv.kill()
print('errors',errs)
