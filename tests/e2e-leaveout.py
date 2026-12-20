import subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8790','-d','/home/claude/taskmaster/www'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':402,'height':874},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto('http://localhost:8790/'); pg.wait_for_selector('.row')
    ph=lambda: pg.get_attribute('#q','placeholder')
    pg.locator('[data-act=filters]').tap(); pg.wait_for_selector('.drop')
    fr=pg.locator('.drop [data-ff=show]', has_text='FRINGE')
    fr.tap(); pg.wait_for_timeout(150); print('FRINGE in:', ph(), '|', fr.inner_text())
    fr.tap(); pg.wait_for_timeout(150); print('FRINGE out:', ph(), '|', fr.inner_text())
    pg.locator('.drop [data-ff=fmt][data-k=prize]').tap(); pg.locator('.drop [data-ff=fmt][data-k=prize]').tap(); pg.wait_for_timeout(150)
    print('no prize too:', ph(), '| badge', pg.inner_text('.fbtn'))
    pg.locator('.drop [data-tagadd]').first.tap(); pg.wait_for_timeout(150); c=pg.locator('.drop .tsel .tchip').first; print('tag in:', c.inner_text(), ph())
    c.tap(); pg.wait_for_timeout(150); c=pg.locator('.drop .tsel .tchip').first; print('tag out:', c.inner_text(), ph())
    pg.screenshot(path='/home/claude/e2e/tri.png')
    c.tap(); pg.wait_for_timeout(150); print('tag cleared:', pg.locator('.drop .tsel .tchip').count(), ph())
    pg.locator('.drop .dfoot .btn-fill').tap(); pg.wait_for_timeout(150); print('first row:', pg.locator('.row .q').first.inner_text()[:40])
    pg.reload(); pg.wait_for_selector('.row'); print('after reload:', ph(), '| badge', pg.inner_text('.fbtn'))
    pg.locator('[data-act=filters]').tap(); pg.locator('.dfoot .btn-line').tap(); pg.wait_for_timeout(150); print('cleared:', ph())
finally: srv.kill()
print('errors',errs)
