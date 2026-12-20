import subprocess,time,sys
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8787','-d','/home/claude/taskmaster/www'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
errs=[]
def shot(pg,n): pg.screenshot(path=f'/home/claude/e2e/{n}.png')
try:
  with sync_playwright() as p:
    b=p.chromium.launch()
    ctx=b.new_context(viewport={'width':402,'height':874},device_scale_factor=2,is_mobile=True,has_touch=True)
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
    pg.goto('http://localhost:8787/'); pg.wait_for_selector('.row'); shot(pg,'01_library')
    print('count:',pg.inner_text('.count'))
    # scroll paging
    pg.eval_on_selector('#list','e=>e.scrollTo(0,e.scrollHeight)'); pg.wait_for_timeout(400)
    print('rows after scroll:',pg.locator('.row').count())
    # search
    pg.fill('#q','drinking vessel'); pg.wait_for_timeout(400); shot(pg,'02_search')
    print('search count:',pg.inner_text('.count'),'| first:',pg.locator('.row .q').first.inner_text())
    print('focus kept:',pg.evaluate('document.activeElement.id'))
    # favorite from row
    pg.locator('.row .star').first.tap(); pg.wait_for_timeout(100)
    print('star on:',pg.locator('.row .star.on').count())
    # open sheet
    pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet'); shot(pg,'03_sheet')
    # hide from sheet
    pg.locator('.sheet [data-act=hide]').tap(); pg.wait_for_timeout(200); shot(pg,'04_hidden_toast')
    print('after hide count:',pg.inner_text('.count'),'toast:',pg.locator('.toast').count())
    pg.locator('[data-act=undo]').tap(); pg.wait_for_timeout(200)
    print('after undo count:',pg.inner_text('.count'))
    # hide again, check fav cleared, more sheet -> hidden
    pg.locator('.row .q').first.tap(); pg.locator('.sheet [data-act=hide]').tap(); pg.wait_for_timeout(100)
    pg.locator('.clr').tap(); pg.wait_for_timeout(300)
    pg.locator('[data-act=more]').tap(); pg.wait_for_selector('.sheet'); shot(pg,'05_more')
    pg.locator('.sheet [data-filter=hidden]').tap(); pg.wait_for_timeout(200); shot(pg,'06_hidden_view')
    print('hidden view:',pg.inner_text('.count'),'| seg:',pg.locator('.seg button.on').inner_text())
    # reload persistence
    pg.reload(); pg.wait_for_selector('.count'); pg.wait_for_timeout(300)
    print('after reload:',pg.inner_text('.count'),'| filter kept:',pg.locator('.seg button.on').inner_text())
    pg.locator('.restore').first.tap(); pg.wait_for_timeout(200); print('after show again:',pg.inner_text('.count'))
    # fav filter
    pg.locator('[data-filter=fav]').tap(); pg.wait_for_timeout(200); print('fav view:',pg.inner_text('.count'))
    pg.locator('[data-filter=all]').tap()
    # long brief / special task sheet; dark mode
    pg.fill('#q','watermelon'); pg.wait_for_timeout(400); pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet'); shot(pg,'07_sheet_multi')
    pg.locator('.dim').tap(position={'x':200,'y':40}); pg.locator('[data-act=menu]').tap(); pg.locator('[data-theme-set=dark]').tap(); pg.locator('[data-act=close]').first.tap(position={'x':200,'y':40}); pg.wait_for_timeout(200); shot(pg,'08_dark')
    # horizontal overflow check
    print('h-overflow:',pg.evaluate('document.documentElement.scrollWidth>innerWidth'))
    # iPhone SE size
    pg.set_viewport_size({'width':375,'height':667}); pg.locator('[data-act=menu]').tap(); pg.locator('[data-theme-set=light]').tap(); pg.locator('.dim').tap(position={'x':200,'y':40}); pg.wait_for_timeout(200); shot(pg,'09_se')
    print('SE h-overflow:',pg.evaluate('document.documentElement.scrollWidth>innerWidth'))
    b.close()
finally:
  srv.kill()
print('ERRORS:',errs)
