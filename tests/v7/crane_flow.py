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
        await pg.evaluate("Store.login(6,8,'두루미');const s=Store.st;s.l1.introSeen=true;s.l1.acts.wetland=true;s.l1.acts.tower=true;Store.save()")
        # 잠금 우회 확인
        await pg.evaluate("Store.st.l1.acts.wetland=false;location.hash='crane'"); await pg.wait_for_timeout(500)
        print('locked:', (await pg.inner_text('#app'))[:30].replace('\n',' '))
        await pg.evaluate("Store.st.l1.acts.wetland=true;location.hash='explore'"); await pg.wait_for_timeout(500); await pg.evaluate("closeModal();location.hash='crane'"); await pg.wait_for_timeout(700)
        await pg.click('[data-act=craneStart]'); await pg.wait_for_timeout(400); print('state', await pg.evaluate("__crane().sm.s"))
        await pg.screenshot(path='/tmp/v7_count.png'); await pg.wait_for_timeout(2300); print('state', await pg.evaluate("__crane().sm.s"))
        await pg.keyboard.down('ArrowUp'); await pg.wait_for_timeout(800); await pg.keyboard.up('ArrowUp'); print('y after up', await pg.evaluate("Math.round(__crane().y)"))
        await pg.wait_for_timeout(2500); await pg.screenshot(path='/tmp/v7_fly.png')
        # 체크포인트까지 이동 후 체력 0
        await pg.evaluate("const F=__crane();F.x=6100;F.y=480"); await pg.wait_for_timeout(300); print('cp', await pg.evaluate("__crane().cp"))
        await pg.evaluate("__crane().hp=0.1;__crane().x=7000;__crane().y=60"); await pg.wait_for_timeout(1500)
        print('state', await pg.evaluate("__crane().sm.s"), '| result:', (await pg.inner_text('#result'))[:80].replace('\n',' / '))
        await pg.screenshot(path='/tmp/v7_over.png')
        await pg.mouse.click(30,400); await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300); print('still open after outside click/Esc:', await pg.evaluate("GameResult.open()"))
        x0=await pg.evaluate("__crane().x"); await pg.wait_for_timeout(500); print('frozen x', x0==await pg.evaluate("__crane().x"))
        await pg.click('#result button:has-text("체크포인트")'); await pg.wait_for_timeout(3000); print('after cp restart', await pg.evaluate("[__crane().sm.s, Math.round(__crane().x), Math.round(__crane().hp)]"))
        # 2번째 실패 → 도움 모드 버튼
        await pg.evaluate("__crane().hp=0.1;__crane().y=60"); await pg.wait_for_timeout(1500); print('buttons', await pg.evaluate("[...document.querySelectorAll('#result button')].map(b=>b.textContent)"))
        await pg.click('#result button:has-text("도움 모드")'); await pg.wait_for_timeout(2800); print('lv', await pg.evaluate("[__crane().lv, __crane().sm.s, Math.round(__crane().x)]"))
        # 일시정지
        await pg.keyboard.press('p'); await pg.wait_for_timeout(300); x1=await pg.evaluate("__crane().x"); await pg.wait_for_timeout(500); print('paused', await pg.evaluate("__crane().sm.s"), x1==await pg.evaluate("__crane().x"))
        await pg.click('[data-pz=go]'); await pg.wait_for_timeout(300); print('resumed', await pg.evaluate("__crane().sm.s"))
        # 성공
        await pg.evaluate("const F=__crane();F.x=29420;F.y=500"); await pg.wait_for_timeout(1500)
        print('clear', await pg.evaluate("__crane().sm.s"), (await pg.inner_text('#result'))[:120].replace('\n',' / ')); await pg.screenshot(path='/tmp/v7_clear.png')
        print('rec', await pg.evaluate("JSON.stringify(Store.st.l1.games.crane)"))
        await pg.click('#result button:has-text("다시 비행")'); await pg.wait_for_timeout(500)
        await pg.evaluate("__crane().hp=0.1"); await pg.wait_for_timeout(3500); print('after fail, done kept:', await pg.evaluate("Store.st.l1.games.crane.done"), 'fails', await pg.evaluate("Store.st.l1.games.crane.fails"))
        print(errs); await b.close()
asyncio.run(main())
