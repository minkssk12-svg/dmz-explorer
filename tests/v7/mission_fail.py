import asyncio
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SINGLE = 'file://' + os.path.abspath(os.path.join(HERE, '..', '..', 'dmz-explorer.html'))   # tools/build_single.py로 만든 한 파일 버전

from playwright.async_api import async_playwright
SET=open(os.path.join(HERE,'..','setup_safety.js')).read()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(''+SINGLE+''); await pg.wait_for_timeout(500); await pg.evaluate(SET)
        await pg.evaluate("location.hash='m-river'"); await pg.wait_for_timeout(500); await pg.click('[data-act=misStart]'); await pg.wait_for_timeout(300)
        # 수초 안을 세 번 드나들기
        await pg.evaluate("const R=__run(), r=R.reeds[0]; window.__rd=r")
        for i in range(3):
            await pg.evaluate("const R=__run(), r=__rd; R.bot.x=r.x+r.w/2; R.bot.y=r.y+r.h/2+20"); await pg.wait_for_timeout(250)
            await pg.evaluate("const R=__run(); R.bot.x=600; R.bot.y=650"); await pg.wait_for_timeout(250)
            print('reed', await pg.evaluate("__run().reed"), 'over', await pg.evaluate("__run().over"))
        await pg.wait_for_timeout(900); print('river:', (await pg.inner_text('#result'))[:90].replace('\n',' / ')); await pg.screenshot(path='/tmp/v7_river.png')
        # 이전 성공 유지 확인: 구조 성공 기록이 있으면 실패해도 ok 유지
        print('rescue ok before', await pg.evaluate("!!(Store.st.missions.rescue&&Store.st.missions.rescue.ok)"))
        await pg.click('#result button:has-text("관제센터")'); await pg.wait_for_timeout(300)
        await pg.evaluate("location.hash='m-rescue'"); await pg.wait_for_timeout(500); await pg.click('[data-act=misStart]'); await pg.wait_for_timeout(300)
        await pg.evaluate("const R=__run();R.found=true;R.scared=2;R.stress=99.9;R.bot.x=R.ani.x;R.bot.y=R.ani.y+10"); await pg.wait_for_timeout(1500)
        print('rescue:', (await pg.inner_text('#result'))[:90].replace('\n',' / '))
        print('rescue ok after', await pg.evaluate("JSON.stringify((({ok,tries,last})=>({ok,tries,last}))(Store.st.missions.rescue||{}))"))
        print(errs); await b.close()
asyncio.run(main())
