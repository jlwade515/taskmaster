import subprocess, time, sys
from playwright.sync_api import sync_playwright
srv = subprocess.Popen(['python3', '-m', 'http.server', '8788', '-d', '/home/claude/taskmaster/www'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
errs = []
def shot(pg, n): pg.screenshot(path=f'/home/claude/e2e/r5_{n}.png')
def open_task(pg, q):
    pg.fill('#q', q); pg.wait_for_timeout(400); pg.locator('.row .q').first.tap(); pg.wait_for_selector('.sheet')
try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={'width': 402, 'height': 874}, device_scale_factor=2, is_mobile=True, has_touch=True)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.clock.install()
        pg.goto('http://localhost:8788/'); pg.wait_for_selector('.row'); shot(pg, '01_library')
        print('row1:', pg.locator('.row .q').first.inner_text()[:60])
        # set up players on Play
        pg.locator('[data-tab=play]').tap(); pg.wait_for_selector('[data-name="0"]')
        pg.fill('[data-name="0"]', 'Justin'); pg.fill('[data-name="1"]', 'Amanda'); pg.fill('[data-name="2"]', 'Molly')
        pg.locator('[data-v=pcount][data-d="-1"]').tap(); pg.wait_for_timeout(100)
        pg.locator('[data-tab=library]').tap(); pg.wait_for_selector('.row')
        open_task(pg, 'watermelon as possible'); shot(pg, '02_sheet')
        print('facts:', pg.inner_text('.facts').replace('\n', ' | '))
        print('brief ends:', pg.locator('.sheet .brief p').last.inner_text()[-40:])
        print('go:', pg.inner_text('.go'), '| bold:', pg.inner_text('.go b'))
        h0 = pg.eval_on_selector('.sheet', 'e=>e.getBoundingClientRect().top')
        pg.locator('[data-act=tagsToggle]').tap(); pg.wait_for_timeout(150); shot(pg, '03_tags')
        print('tags shown:', pg.locator('.sheet .stags button').count())
        pg.locator('[data-act=tagsToggle]').tap(); pg.wait_for_timeout(150)
        # host setup
        pg.locator('[data-r=host]').tap(); pg.wait_for_selector('.cks'); pg.wait_for_timeout(600); shot(pg, '04_host')
        print('host title:', pg.inner_text('.hd .t'), '| btn:', pg.inner_text('.act .btn'))
        pg.locator('.ck').first.tap(); pg.wait_for_timeout(100); print('after check:', pg.inner_text('.act .btn'))
        if pg.locator('[data-r=allNotes]').count(): pg.locator('[data-r=allNotes]').tap(); pg.wait_for_timeout(100); print('notes:', pg.locator('.blk').last.locator('.ptext').count())
        pg.locator('.act .btn').tap(); pg.wait_for_selector('.sheet'); print('back to sheet ok')
        # countdown run
        pg.locator('.go').tap(); pg.wait_for_selector('#rclock'); pg.clock.fast_forward(19000); pg.wait_for_timeout(300); shot(pg, '05_countdown')
        print('title:', pg.inner_text('.hd .t'), '| clock:', pg.inner_text('#rclock'), '| players:', pg.locator('.pl .pchip').count())
        # tab away and back keeps the run
        pg.locator('[data-tab=data]').tap(); pg.wait_for_timeout(100); pg.locator('[data-tab=library]').tap(); pg.wait_for_selector('#rclock'); print('run kept across tabs')
        pg.clock.fast_forward(42000); pg.wait_for_timeout(400); shot(pg, '06_score')
        print('after time:', pg.inner_text('.hd .t'), '|', pg.inner_text('.champ .cap'))
        pg.locator('.prow').nth(0).locator('[data-n="5"]').tap(); pg.locator('.prow').nth(1).locator('[data-n="4"]').tap(); pg.locator('.prow').nth(2).locator('[data-n="3"]').tap()
        with pg.expect_file_chooser() as fc: pg.locator('.prow').nth(0).locator('[data-r=cam]').tap()
        fc.value.set_files('/home/claude/e2e/test.jpg'); pg.wait_for_selector('.th[data-mid] img')
        with pg.expect_file_chooser() as fc: pg.locator('.prow').nth(1).locator('[data-r=cam]').tap()
        fc.value.set_files('/home/claude/e2e/test.mp4'); pg.wait_for_selector('.th[data-kind=video]'); pg.wait_for_timeout(600); shot(pg, '07_score_media')
        print('thumbs:', pg.locator('.thumbs .th[data-mid]').count(), '| video label:', pg.inner_text('.th[data-kind=video] .vd'))
        # viewer
        pg.locator('.th[data-kind=photo]').tap(); pg.wait_for_selector('.vact'); pg.wait_for_timeout(300); shot(pg, '08_viewer')
        print('viewer:', pg.inner_text('.hd .t'))
        pg.locator('[data-r=rotate]').tap(); pg.wait_for_timeout(500)
        nat = pg.eval_on_selector('#vimg img', 'i=>[i.naturalWidth,i.naturalHeight]'); print('rotated size:', nat)
        pg.locator('[data-r=crop]').tap(); pg.wait_for_selector('#cropbox'); pg.wait_for_timeout(200)
        bb = pg.locator('#cropbox .br').bounding_box()
        pg.mouse.move(bb['x'] + 10, bb['y'] + 10); pg.mouse.down(); pg.mouse.move(bb['x'] - 80, bb['y'] - 120, steps=5); pg.mouse.up(); shot(pg, '09_crop')
        pg.locator('[data-r=cropApply]').tap(); pg.wait_for_timeout(600)
        print('cropped size:', pg.eval_on_selector('#vimg img', 'i=>[i.naturalWidth,i.naturalHeight]'))
        pg.locator('[data-r=player]').tap(); pg.wait_for_selector('.plist'); shot(pg, '10_player'); pg.locator('.plist .pchip').nth(2).tap(); pg.wait_for_timeout(150)
        print('player now:', pg.inner_text('.vmeta .pchip'))
        pg.locator('[data-act=viewBack]').tap(); pg.wait_for_selector('[data-r=save]')
        pg.locator('[data-r=save]').tap(); pg.wait_for_selector('.sheet'); shot(pg, '11_saved')
        print('played:', pg.inner_text('.facts').replace('\n', ' | '), '| media pill:', pg.inner_text('[data-r=hist]'))
        pg.locator('[data-r=hist]').tap(); pg.wait_for_selector('.hist'); pg.wait_for_timeout(500); shot(pg, '12_history')
        print('history:', pg.inner_text('.hist').replace('\n', ' | '))
        pg.locator('[data-act=viewBack]').tap(); pg.wait_for_selector('.sheet'); pg.locator('.dim').first.tap(position={'x': 200, 'y': 60}); pg.wait_for_timeout(150)
        # stopwatch: tent
        pg.locator('.clr').tap(); open_task(pg, 'pop up a tent get in the tent'); print('tent facts:', pg.inner_text('.facts').replace('\n', ' | '))
        pg.locator('.go').tap(); pg.wait_for_selector('.lane')
        lanes = pg.locator('.lane [data-r=lane]')
        lanes.nth(0).tap(); pg.clock.fast_forward(48200); lanes.nth(0).tap()
        lanes.nth(1).tap(); pg.clock.fast_forward(23900); pg.wait_for_timeout(300); shot(pg, '13_stopwatch_running')
        lanes.nth(1).tap(); pg.wait_for_timeout(100)
        lanes.nth(2).tap(); pg.clock.fast_forward(72600); lanes.nth(2).tap(); pg.wait_for_timeout(200); shot(pg, '14_stopwatch_done')
        print('lanes:', [pg.locator('.lane').nth(i).inner_text().replace('\n', ' ') for i in range(3)], '| act:', pg.inner_text('.act .btn'))
        pg.locator('[data-r=score]').tap(); pg.wait_for_selector('.prow')
        print('auto points:', [pg.locator('.prow').nth(i).locator('.pts button[style]').first.inner_text() for i in range(3)])
        pg.locator('[data-r=save]').tap(); pg.wait_for_selector('.sheet')
        print('tent length now:', pg.inner_text('.facts').replace('\n', ' | '))
        pg.locator('.dim').first.tap(position={'x': 200, 'y': 60}); pg.wait_for_timeout(150)
        # knock-out
        pg.locator('.clr').tap(); open_task(pg, 'five-letter word whenever the music stops');
        pg.locator('.go').tap(); pg.wait_for_timeout(200); shot(pg, '15_run3')
        print('run3 kind:', pg.locator('.body .sec').nth(1).inner_text().replace('\n', ' '))
        if pg.locator('[data-r=out]').count():
            pg.locator('[data-r=out]').nth(0).tap(); pg.wait_for_timeout(100); pg.locator('[data-r=out]').nth(1).tap(); pg.wait_for_timeout(100); shot(pg, '16_elim')
            print('elim:', [pg.locator('.lane').nth(i).inner_text().replace('\n', ' ') for i in range(3)], '| act:', pg.inner_text('.act .btn'))
        pg.evaluate("document.querySelector('[data-r=cancel]') || 0")
        # cancel path
        if pg.locator('[data-r=cancel]').count():
            pg.locator('[data-r=cancel]').tap(); pg.wait_for_selector('.confirm'); shot(pg, '17_cancel'); pg.locator('.confirm [data-r=cancelYes]').tap(); pg.wait_for_selector('.sheet'); print('cancelled ok')
        else:
            pg.locator('[data-r=score]').tap(); pg.locator('.prow').nth(1).locator('[data-n="1"]').tap(); pg.locator('[data-r=save]').tap(); pg.wait_for_selector('.sheet')
        pg.locator('.dim').first.tap(position={'x': 200, 'y': 60}); pg.wait_for_timeout(150)
        # filters
        pg.locator('.clr').tap(); pg.wait_for_timeout(300)
        pg.locator('[data-act=filters]').tap(); pg.wait_for_selector('.drop')
        pg.locator('.drop [data-ff=setup][data-k=none]').tap(); pg.locator('.drop [data-ff=len][data-k=u2]').tap(); pg.wait_for_timeout(200); shot(pg, '18_filters')
        print('nothing+under2:', pg.get_attribute('#q', 'placeholder'), '|', pg.inner_text('.dfoot .btn-fill'))
        pg.locator('.dfoot .btn-line').tap(); pg.locator('.dfoot .btn-fill').tap(); pg.wait_for_timeout(200)
        # data
        pg.locator('[data-tab=data]').tap(); pg.wait_for_timeout(400); shot(pg, '19_data')
        print('data:', pg.inner_text('.body')[:200].replace('\n', ' | '))
        pg.locator('.hist [data-r=hist]', has_text='#32').first.tap(); pg.wait_for_selector('.hist'); pg.wait_for_timeout(400); shot(pg, '20_data_hist')
        pg.locator('.th[data-mid]').first.tap(); pg.wait_for_selector('.vact'); pg.locator('[data-r=del]').tap(); pg.wait_for_selector('.confirm'); pg.locator('[data-r=delYes]').tap(); pg.wait_for_timeout(300)
        print('after delete view:', pg.inner_text('.hd .t'))
        # play setup filters
        pg.locator('[data-tab=play]').tap(); pg.wait_for_timeout(200)
        pg.locator('[data-v=psetup][data-k=household]').tap(); pg.wait_for_timeout(100); shot(pg, '21_play')
        print('play:', pg.inner_text('.act .btn'))
        # reload keeps state
        pg.reload(); pg.wait_for_timeout(800); print('reload tab:', pg.inner_text('.hd .t'))
finally:
    srv.kill()
print('errors:', errs)
