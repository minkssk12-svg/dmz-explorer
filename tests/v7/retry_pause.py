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
        await pg.evaluate("Store.login(6,12,'반복');const s=Store.st;s.l1.introSeen=true;s.l1.acts.wetland=true;s.l1.acts.tower=true;Store.save();location.hash='crane'")
        await pg.wait_for_timeout(700); await pg.click('[data-act=craneStart]'); await pg.wait_for_timeout(2600)
        n0=await pg.evaluate("Life.l.length")
        for i in range(5):
            await pg.evaluate("const F=__crane();F.x=2000;F.y=60;F.hp=0.01"); await pg.wait_for_timeout(1200); await pg.click('#result button:has-text("다시 도전")'); await pg.wait_for_timeout(2500)
        n1=await pg.evaluate("Life.l.length"); print('listeners before/after 5 retries:', n0, n1, '| countdown nodes', await pg.locator('.cdown').count(), '| state', await pg.evaluate("__crane().sm.s"))
        # 키 한 번에 한 번만 반응하는지 (중복 핸들러 없음): 일시정지 P 한 번 → PAUSED, 상자 1개
        await pg.keyboard.press('p'); await pg.wait_for_timeout(200); print('pause boxes', await pg.locator('.pausebox').count(), await pg.evaluate("__crane().sm.s"))
        await pg.click('[data-pz=go]')
        # 백그라운드 탭 흉내
        await pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))"); await pg.wait_for_timeout(200)
        print('after hidden:', await pg.evaluate("__crane().sm.s"), await pg.locator('.pausebox').count())
        await pg.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false})"); await pg.click('[data-pz=go]'); await pg.wait_for_timeout(200); print('resumed', await pg.evaluate("__crane().sm.s"))
        # 게임 중 화면 이동 → 정리
        await pg.evaluate("location.hash='explore'"); await pg.wait_for_timeout(800); print('left crane, F=', await pg.evaluate("__crane()"), 'result open', await pg.evaluate("GameResult.open()"))
        await pg.evaluate("closeModal();location.hash='bridge'"); await pg.wait_for_timeout(600); await pg.click('[data-act=bridgeGo]')
        for i in range(4): await pg.click('[data-act=bridgeRestage]'); await pg.wait_for_timeout(150)
        await pg.keyboard.press('Tab'); await pg.wait_for_timeout(150); print('bridge one switch per Tab:', await pg.evaluate("__bridge().run.switches"))
        await pg.evaluate("location.hash='course'"); await pg.wait_for_timeout(500); print('errs', errs); await b.close()
asyncio.run(main())
