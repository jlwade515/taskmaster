import subprocess, time
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3','-m','http.server','8793','-d','/home/claude/taskmaster/www'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    for scheme in ['light','dark']:
      ctx=b.new_context(viewport={'width':402,'height':874},device_scale_factor=2,is_mobile=True,has_touch=True,color_scheme=scheme)
      pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
      pg.goto('http://localhost:8793/'); pg.wait_for_selector('.row')
      bb=pg.locator('.fbtn').bounding_box(); print(scheme,'button right edge:',bb['x']+bb['width'],'of 402 | badge:',pg.locator('.fbtn .bdg').count())
      pg.locator('[data-act=filters]').tap(); pg.wait_for_selector('.drop')
      for k in ['filmed','live']: pg.locator(f'.drop [data-ff=fmt][data-k={k}]').tap()
      pg.locator('.drop [data-ff=types][data-k=team]').tap(); pg.locator('.drop [data-ff=types][data-k=team]').tap()
      pg.locator('.drop .dfoot .btn-fill').tap(); pg.wait_for_timeout(200)
      print(scheme,'badge:',pg.inner_text('.fbtn .bdg'), pg.get_attribute('#q','placeholder'))
      pg.screenshot(path=f'fb_{scheme}.png', clip={'x':0,'y':0,'width':402,'height':220})
      ctx.close()
finally: srv.kill()
print('errors',errs)
