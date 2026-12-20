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
    print('count:',pg.get_attribute('#q','placeholder'))
    # scroll paging
    pg.eval_on_selector('#list','e=>e.scrollTo(0,e.scrollHeight)'); pg.wait_for_timeout(400)
    print('rows after scroll:',pg.locator('.row').count())
    # search
    pg.fill('#q','drinking vessel'); pg.wait_for_timeout(400); shot(pg,'02_search')
    print('search count:',pg.get_attribute('#q','placeholder'),'| first:',pg.locator('.row .q').first.inner_text())
    print('focus kept:',pg.evaluate('document.activeElement.id'))
    # favorite from row
    print('stars on rows:',pg.locator('.row .star').count())
    pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet'); pg.locator('.sheet [data-act=fav]').tap(); pg.wait_for_timeout(100)
    print('star on in sheet:',pg.locator('.sic.on').count()); shot(pg,'03_sheet')
    sizes=pg.eval_on_selector_all('.sheet .brief p','ps=>ps.map(p=>getComputedStyle(p).fontSize+"/"+getComputedStyle(p).fontWeight)'); print('brief sizes:',sizes)
    # hide from sheet
    pg.locator('.sheet .sic[data-act=hide]').tap(); pg.wait_for_timeout(200); shot(pg,'04_hidden_toast')
    print('after hide count:',pg.get_attribute('#q','placeholder'),'toast:',pg.locator('.toast').count())
    pg.locator('[data-act=undo]').tap(); pg.wait_for_timeout(200)
    print('after undo count:',pg.get_attribute('#q','placeholder'))
    # hide again, check fav cleared, more sheet -> hidden
    pg.locator('.row .q').first.tap(); pg.locator('.sheet .sic[data-act=hide]').tap(); pg.wait_for_timeout(100)
    pg.locator('.clr').tap(); pg.wait_for_timeout(300)
    pg.locator('[data-act=filters]').tap(); pg.wait_for_selector('.drop')
    pg.locator('.drop [data-ff=fmt][data-k=live]').tap(); pg.locator('.drop [data-ff=types][data-k=home]').tap(); pg.wait_for_timeout(200); shot(pg,'05_filters'); print('live+home:',pg.get_attribute('#q','placeholder'))
    pg.locator('.drop [data-act=info][data-k=format]').tap(); pg.wait_for_selector('.sheet'); shot(pg,'05b_info'); pg.locator('.dim').tap(position={'x':200,'y':40}); pg.wait_for_selector('.drop'); print('back to drop: ok')
    pg.locator('.drop [data-ff=show][data-k="4"]').tap(); pg.wait_for_timeout(200); print('NO live+home:',pg.get_attribute('#q','placeholder'))
    pg.locator('.drop [data-act=close]').last.tap(); pg.wait_for_timeout(200); shot(pg,'05c_closed'); print('badge:',pg.inner_text('.fbtn'))
    pg.locator('[data-act=filters]').tap(); pg.locator('.dfoot .btn-line').tap(); pg.locator('.dfoot .btn-fill').tap(); pg.wait_for_timeout(200); print('cleared:',pg.get_attribute('#q','placeholder'))
    pg.locator('[data-act=filters]').tap(); pg.locator('.drop [data-scope=hidden]').tap(); pg.locator('.drop [data-act=close]').last.tap(); pg.wait_for_timeout(200); shot(pg,'06_hidden_view')
    print('hidden view:',pg.get_attribute('#q','placeholder'))
    # reload persistence
    pg.reload(); pg.wait_for_selector('#q'); pg.wait_for_timeout(300)
    print('after reload:',pg.get_attribute('#q','placeholder'))
    pg.locator('.restore').first.tap(); pg.wait_for_timeout(200); print('after show again:',pg.get_attribute('#q','placeholder'))
    # fav filter
    pg.locator('[data-act=filters]').tap(); pg.locator('.drop [data-scope=fav]').tap(); pg.locator('.drop [data-act=close]').last.tap(); pg.wait_for_timeout(200); print('fav view:',pg.get_attribute('#q','placeholder'))
    pg.locator('[data-act=filters]').tap(); pg.locator('.dfoot .btn-line').tap(); pg.locator('.dfoot .btn-fill').tap()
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
