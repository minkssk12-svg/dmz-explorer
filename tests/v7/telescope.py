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
        await pg.evaluate("Store.login(6,11,'망원');Store.st.l1.introSeen=true;Store.save();location.hash='explore'"); await pg.wait_for_timeout(1200); await pg.evaluate('closeModal()')
        await pg.evaluate("const s=D.spots.find(x=>x.id==='wetland'); __explore.setPos(s.wx,s.wy)"); await pg.wait_for_timeout(500)
        await pg.click('#actbtn'); await pg.wait_for_timeout(800)
        # 자동 조준: 대상 위치로 렌즈 이동 후 초점 기다려 촬영
        got=[]
        for tries in range(40):
            info=await pg.evaluate("""(()=>{const sc=document.querySelector('#scope');const r=sc.getBoundingClientRect();const ts=[...document.querySelectorAll('.tgt')].map((e,i)=>({i,hid:e.classList.contains('hid'),got:e.classList.contains('got'),x:parseFloat(e.style.left),y:parseFloat(e.style.top)}));return {r:[r.left,r.top,r.width,r.height],ts}})()""")
            L,T,W,H=info['r']; t=[t for t in info['ts'] if not t['hid'] and not t['got']] or [t for t in info['ts'] if not t['hid']]
            if not t: await pg.wait_for_timeout(300); continue
            t=t[0]; await pg.mouse.move(L+W*t['x']/100, T+H*(t['y']-4)/100); await pg.wait_for_timeout(1500)
            await pg.keyboard.press('f'); await pg.wait_for_timeout(200)
            q=await pg.evaluate("(document.querySelector('.qual')||{}).textContent||''")
            if q: got.append(q)
            if await pg.evaluate("Store.st.l1.acts.wetland===true"): break
        print('shots', len(got), got[:4], 'wetland done', await pg.evaluate("Store.st.l1.acts.wetland"))
        await pg.screenshot(path='/tmp/v7_scope.png')
        # 도전 버튼은 다시 열 때 보여요
        await pg.evaluate('closeModal()'); await pg.click('#actbtn'); await pg.wait_for_timeout(500)
        print('chal btn', await pg.locator('[data-act=photoChal]').count())
        await pg.click('[data-act=photoChal]'); await pg.wait_for_timeout(800); print('chal text', await pg.inner_text('#chal'))
        await pg.evaluate("document.querySelector('#chal')"); await pg.wait_for_timeout(500)
        # 시간을 앞당겨 종료
        await pg.evaluate("1"); 
        await pg.wait_for_timeout(32500); print('result', (await pg.inner_text('#result'))[:80].replace('\n',' / ')); print('rec', await pg.evaluate("JSON.stringify(Store.st.l1.games.photo)"))
        print(errs); await b.close()
asyncio.run(main())
