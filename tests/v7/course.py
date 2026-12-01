import asyncio
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SINGLE = 'file://' + os.path.abspath(os.path.join(HERE, '..', '..', 'dmz-explorer.html'))   # tools/build_single.py로 만든 한 파일 버전

from playwright.async_api import async_playwright
SET=open(os.path.join(HERE,'..','setup_safety.js')).read()
async def start(pg):
    await pg.evaluate("location.hash='lab'"); await pg.wait_for_timeout(300); await pg.evaluate("location.hash='course'"); await pg.wait_for_timeout(700)
    await pg.click('#modal [data-act=courseStart]'); await pg.wait_for_timeout(2400)
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1180,'height':820}); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*supabase*', lambda r: r.abort())
        await pg.goto(''+SINGLE+''); await pg.wait_for_timeout(500); await pg.evaluate(SET)
        await start(pg); print('state', await pg.evaluate("__courseS().sm.s"))
        await pg.keyboard.down('ArrowRight'); await pg.wait_for_timeout(1500); await pg.keyboard.up('ArrowRight'); await pg.wait_for_timeout(300)
        x=await pg.evaluate("Math.round(__courseS().bot.x)"); print('x after 1.5s', x)
        # 통과: 모든 조건 채우고 도착
        await pg.evaluate("const S=__courseS();S.practice=2;S.targets.forEach(o=>{o.seen=true;o.rec=true});S.helped=true;['flat','rock','mud','sensor','protect'].forEach(z=>S.zt[z]=1);S.bot.x=2340;S.bot.y=300")
        await pg.wait_for_timeout(1200); print('clear:', (await pg.inner_text('#result'))[:60].replace('\n',' / ')); await pg.screenshot(path='/tmp/v7_tclear.png')
        print('rec', await pg.evaluate("JSON.stringify((({ok,star,tries,fails,last})=>({ok,star,tries,fails,last}))(Store.st.tests.course))"))
        await pg.click('#result button:has-text("다시 시험")'); await pg.wait_for_timeout(500); await pg.click('#modal [data-act=courseStart]'); await pg.wait_for_timeout(2400)
        # 부딪힘 초과 → 즉시 실패
        await pg.evaluate("const S=__courseS();S.practice=2;S.hits=99"); await pg.wait_for_timeout(1300)
        print('hits fail:', (await pg.inner_text('#result'))[:70].replace('\n',' / ')); await pg.screenshot(path='/tmp/v7_tfail.png')
        print('after fail kept ok:', await pg.evaluate("JSON.stringify((({ok,star,tries,fails,last})=>({ok,star,tries,fails,last}))(Store.st.tests.course))"))
        await pg.mouse.click(10,400); print('locked', await pg.evaluate("GameResult.open()"))
        # 배터리 소진 (날개 로봇)
        await pg.click('#result button:has-text("다시 시험")'); await pg.wait_for_timeout(500); await pg.click('#modal [data-act=courseStart]'); await pg.wait_for_timeout(2400)
        await pg.evaluate("const S=__courseS();S.practice=2;S.bat=12")
        await pg.keyboard.down('ArrowRight'); await pg.wait_for_timeout(300); print('warn level', await pg.evaluate("__courseS().batWarn"))
        await pg.evaluate("__courseS().bat=0.3"); await pg.wait_for_timeout(900); await pg.keyboard.up('ArrowRight'); await pg.wait_for_timeout(900)
        print('battery:', (await pg.inner_text('#result'))[:60].replace('\n',' / '))
        print('fix buttons', await pg.evaluate("[...document.querySelectorAll('#result button')].map(b=>b.textContent)"))
        # 간편 모드: 충전 지점·충전 요청
        await pg.evaluate("const c=Klass.settings(Store.st.cls);c.level='easy';Klass.saveSettings?Klass.saveSettings(Store.st.cls,c):LS.set('cset:'+Store.st.cls,c)")
        await pg.click('#result button:has-text("다시 시험")'); await pg.wait_for_timeout(500); await pg.click('#modal [data-act=courseStart]'); await pg.wait_for_timeout(2400)
        print('pad', await pg.evaluate("JSON.stringify(__courseS().pad)"))
        await pg.evaluate("const S=__courseS();S.practice=2;S.bat=8"); await pg.keyboard.down('ArrowRight'); await pg.wait_for_timeout(200); await pg.keyboard.up('ArrowRight'); await pg.wait_for_timeout(300)
        print('charge btn', await pg.locator('[data-act=courseCharge]').count()); await pg.click('[data-act=courseCharge]'); print('bat', await pg.evaluate("Math.round(__courseS().bat)"))
        # 일시정지
        await pg.keyboard.press('p'); await pg.wait_for_timeout(200); print('paused', await pg.evaluate("__courseS().sm.s"))
        print(errs); await b.close()
asyncio.run(main())
