import asyncio
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SINGLE = 'file://' + os.path.abspath(os.path.join(HERE, '..', '..', 'dmz-explorer.html'))   # tools/build_single.py로 만든 한 파일 버전

from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*supabase*', lambda r: r.abort())
        await pg.goto(''+SINGLE+''); await pg.wait_for_timeout(500)
        await pg.evaluate("Store.login(6,10,'탐험');Store.st.l1.introSeen=true;Store.save();location.hash='explore'"); await pg.wait_for_timeout(1200); await pg.evaluate('closeModal()')
        async def walk(key, ms, shift=False):
            p0=await pg.evaluate("__explore.pos()")
            if shift: await pg.keyboard.down('Shift')
            await pg.keyboard.down(key); await pg.wait_for_timeout(ms); await pg.keyboard.up(key)
            if shift: await pg.keyboard.up('Shift')
            await pg.wait_for_timeout(200); p1=await pg.evaluate("__explore.pos()"); return p0,p1
        print('walk 1s', await walk('ArrowRight',1000))
        print('run 1s', await walk('ArrowLeft',1000,True)); print('run right 0.6s', await walk('ArrowRight',600,True))
        await pg.keyboard.down('Shift'); await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(400); await pg.screenshot(path='/tmp/v7_run.png'); await pg.keyboard.up('ArrowUp'); await pg.keyboard.up('Shift')
        # 오래 달려도 막힌 곳 안으로 못 들어가는지: 4방향 각 5초 달리기, 매 프레임 blocked 검사
        await pg.evaluate("window.__bad=0; (function chk(){ const [x,y]=__explore.raw(); if(__explore.blocked(x,y)) window.__bad++; requestAnimationFrame(chk); })()")
        for k in ['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','ArrowUp']:
            await walk(k, 2500, True)
        print('frames inside blocked/restricted:', await pg.evaluate("window.__bad"))
        print(errs); await b.close()
asyncio.run(main())
