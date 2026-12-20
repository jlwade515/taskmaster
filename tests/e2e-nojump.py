import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8790','-d','/home/claude/taskmaster/www'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
errs=[]
def shot(pg,n): pg.screenshot(path=f'/home/claude/e2e/j{n}.png')
def tap(pg,sel): pg.locator(sel).first.tap(); pg.wait_for_timeout(150)
st=lambda pg,sel: pg.eval_on_selector(sel,'e=>Math.round(e.scrollTop)')
try:
 with sync_playwright() as p:
  b=p.chromium.launch(); ctx=b.new_context(viewport={'width':402,'height':874},device_scale_factor=2,is_mobile=True,has_touch=True)
  pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
  pg.goto('http://localhost:8790/'); pg.wait_for_selector('.row'); shot(pg,'01')
  # filter button centered
  sb0=pg.locator('.sbar').bounding_box(); print('search edge to edge:',sb0['x'],sb0['width'])
  box=pg.locator('.fbtn').bounding_box(); ic=pg.locator('.fbtn svg').bounding_box(); print('filter width:',box['width'])
  print('icon offset x,y:',round((ic['x']+ic['width']/2)-(box['x']+box['width']/2),1),round((ic['y']+ic['height']/2)-(box['y']+box['height']/2),1))
  # dropdown fits between search bar and tabs
  tap(pg,'[data-act=filters]'); d=pg.locator('#drop').bounding_box(); t=pg.locator('.tabs').bounding_box(); sb=pg.locator('.sbar').bounding_box()
  print('drop top=sbar bottom:',round(d['y'])==round(sb['y']+sb['height']),'| drop bottom=tabs top:',round(d['y']+d['height'])==round(t['y']))
  print('footer visible:',pg.locator('.dfoot').is_visible()); shot(pg,'02_drop')
  pg.eval_on_selector('.dscroll','e=>e.scrollTo(0,9999)'); pg.wait_for_timeout(100); before=st(pg,'.dscroll')
  tap(pg,'.drop [data-ff=show][data-k="1"]'); print('drop scroll kept:',before,st(pg,'.dscroll'))
  pg.locator('.drop [data-ff=types][data-k=home]').scroll_into_view_if_needed(); b2=st(pg,'.dscroll'); tap(pg,'.drop [data-ff=types][data-k=home]'); print('drop scroll kept 2:',b2,st(pg,'.dscroll'))
  # tags
  pg.eval_on_selector('.dscroll','e=>e.scrollTo(0,0)'); pg.fill('#tagq','ballo'); pg.wait_for_timeout(150)
  print('tag results:',pg.locator('#tres button').first.inner_text().replace('\n',' '))
  tap(pg,'.drop [data-act=clearFilters]'); pg.fill('#tagq','ballo'); pg.wait_for_timeout(150)
  tap(pg,'#tres button'); print('after 1 tag:',pg.inner_text('.dfoot .btn-fill'),'| lit:',pg.locator('#tres button:not(.dimtag)').count(),'dim:',pg.locator('#tres button.dimtag').count())
  pg.fill('#tagq',''); pg.wait_for_timeout(150); print('top lit tags with balloons:',[x.replace('\n',' ') for x in pg.locator('#tres button:not(.dimtag)').all_inner_texts()[:5]])
  pg.fill('#tagq','water'); pg.wait_for_timeout(150); tap(pg,'#tres button:not(.dimtag)'); pg.fill('#tagq',''); pg.wait_for_timeout(150)
  print('after 2 tags:',pg.inner_text('.dfoot .btn-fill'),'| chips:',pg.locator('.tsel .tchip').all_inner_texts(),'| lit:',pg.locator('#tres button:not(.dimtag)').count())
  shot(pg,'03_tags'); print('done btn:',pg.inner_text('.dfoot .btn-fill'))
  tap(pg,'.dfoot .btn-fill'); shot(pg,'03b_list'); pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet'); pg.locator('[data-act=tagsToggle]').tap(); pg.wait_for_selector('.stags'); shot(pg,'03c_sheet'); tap(pg,'.stags button >> nth=2'); print('tag jump:',pg.get_attribute('#q','placeholder'),pg.inner_text('.fbtn'))
  tap(pg,'[data-act=filters]'); print('jump filter chips:',pg.locator('.tsel .tchip').all_inner_texts()); tap(pg,'.dfoot .btn-fill')
  print('placeholder:',pg.get_attribute('#q','placeholder'),'| badge:',pg.inner_text('.fbtn'))
  tap(pg,'[data-act=filters]'); tap(pg,'.dfoot .btn-line'); tap(pg,'.dfoot .btn-fill')
  # list scroll kept across tabs
  for _ in range(3): pg.eval_on_selector('#list','e=>e.scrollTo(0,e.scrollHeight)'); pg.wait_for_timeout(250)
  pg.eval_on_selector('#list','e=>e.scrollTo(0,5000)'); pg.wait_for_timeout(100); before=st(pg,'#list')
  tap(pg,'[data-tab=play]'); tap(pg,'[data-tab=library]'); print('list scroll kept across tabs:',before,st(pg,'#list'))
  # play setup on iPhone SE: toggles don't move the screen
  pg.set_viewport_size({'width':375,'height':667}); tap(pg,'[data-tab=play]')
  pg.eval_on_selector('.body','e=>e.scrollTo(0,9999)'); pg.wait_for_timeout(100); before=st(pg,'.body')
  tap(pg,'[data-v=toggle][data-k=skipPlayed]'); tap(pg,'[data-v=toggle][data-k=home]'); print('after toggles:',st(pg,'.body')); tap(pg,'[data-v=psetup][data-k=props]'); print('after setup chip (tap scrolls it into view first):',st(pg,'.body')); b2=st(pg,'.body'); tap(pg,'[data-v=plen][data-k=u2]')
  print('setup scroll kept:',b2,st(pg,'.body')); shot(pg,'04_setup_se')
  # play tags sheet
  pg.set_viewport_size({'width':402,'height':874}); tap(pg,'[data-v=tagsOpen]'); pg.fill('#tagq','water'); pg.wait_for_timeout(150); tap(pg,'#tres button'); tap(pg,'.tsel .tchip')
  shot(pg,'05_play_tags'); print('play tag chips:',pg.locator('.tsel .tchip').all_inner_texts(),'|',pg.inner_text('.sheet .btn-fill'))
  tap(pg,'.sheet .btn-fill'); print('setup tags row:',pg.locator('.ptags .tchip').all_inner_texts()); shot(pg,'06_setup_tags')
  print('h-overflow:',pg.evaluate('document.documentElement.scrollWidth>innerWidth'))
  b.close()
finally: srv.kill()
print('ERRORS:',errs)
