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
        await pg.evaluate("Store.login(6,9,'다리');const s=Store.st;s.l1.introSeen=true;s.l1.acts.tower=true;Store.save();location.hash='bridge'")
        await pg.wait_for_timeout(800); await pg.click('[data-act=bridgeGo]'); await pg.wait_for_timeout(300)
        async def k(seq, gap=170):
            for c in seq.split():
                await pg.keyboard.press({'L':'ArrowLeft','R':'ArrowRight','U':'ArrowUp','D':'ArrowDown','T':'Tab','E':'e'}[c]); await pg.wait_for_timeout(gap)
            await pg.wait_for_timeout(250)
        pos=lambda: pg.evaluate("(()=>{const B=__bridge();return `${B.k} ${B.sm.s} A${B.A.x},${B.A.y} B${B.B.x},${B.B.y} ${B.cur} | ${B.msg.slice(0,40)}`})()")
        # Stage 1 + 고립 방지
        await k('D'); await k('T D R'); print('B on bridge:', await pos())
        await k('T U'); print('A off plate:', await pos())
        await k('D T R R D E'); await k('U U U R'); await k('T R R R R R R R R'); await k('R U'); print(await pos())
        await pg.wait_for_timeout(1300); print('stage result:', (await pg.inner_text('#result'))[:40].replace('\n',' '))
        await pg.mouse.click(20,400); print('outside click keeps:', await pg.evaluate("GameResult.open()"))
        await pg.click('#result button:has-text("다음 스테이지")'); await pg.wait_for_timeout(300)
        # Stage 2 (빠른 연타: 큐)
        print('syms', await pg.evaluate("[__bridge().symA,__bridge().symB,__bridge().choices.join('')]"))
        await k('R E'); await k('T L E D D E'); sym=await pg.evaluate("__bridge().symA"); await pg.click(f'#modal [data-v="M:{sym}"]')
        await k('T D D E'); sym=await pg.evaluate("__bridge().symB"); await pg.click(f'#modal [data-v="K:{sym}"]')
        await k('U R R D D D R R'); await k('T U L L D D D L'); print(await pos())
        await pg.wait_for_timeout(1300); await pg.click('#result button:has-text("다음 스테이지")'); await pg.wait_for_timeout(300)
        # Stage 3: 시간 다리 실패 먼저
        await k('R E'); print('timer', await pg.evaluate("Math.round(__bridge().timer)"))
        await k('T D D L L L'); print('B on timed bridge:', await pos())
        await pg.evaluate("__bridge().timer=0.05"); await pg.wait_for_timeout(1200)
        print('fail:', await pos(), '|', (await pg.inner_text('#result'))[:50].replace('\n',' '))
        await pg.screenshot(path='/tmp/v7_bfail.png')
        await pg.click('#result button:has-text("이 스테이지 다시")'); await pg.wait_for_timeout(300); print('retry:', await pos())
        await k('R E'); await k('T D D L L L L L L E'); print('R on:', await pos())
        await k('R R R R R R D'); await k('T D R R R R D R R R R R R R D'); print(await pos())
        await pg.wait_for_timeout(1500); print('final:', (await pg.inner_text('#result'))[:100].replace('\n',' / '))
        await pg.screenshot(path='/tmp/v7_bclear.png')
        print('rec', await pg.evaluate("JSON.stringify(Store.st.l1.games.bridge)")); print(errs); await b.close()
asyncio.run(main())
