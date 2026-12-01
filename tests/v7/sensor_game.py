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
        await pg.evaluate("Store.st.l2.step=2;Store.st.l2.sub='sensor';Store.save();location.hash='lab'"); await pg.wait_for_timeout(700); await pg.evaluate('closeModal()')
        t0=await pg.evaluate('performance.now()')
        async def tap(b): await pg.click(f'[data-act=sgTap][data-v="{b}"]'); return await pg.inner_text('#sgmsg')
        await pg.click('[data-act=senseTry][data-v=camera]'); print('cam bush1:', await tap(1))
        print('cam bush4:', await tap(4))
        await pg.click('[data-act=senseTry][data-v=heat]'); await pg.screenshot(path='/tmp/v7_heat.png'); print('warm bushes', await pg.locator('.sg-bush.warm').count())
        print('heat bush1:', await tap(1))
        await pg.click('[data-act=senseTry][data-v=sound]'); await pg.wait_for_timeout(600); print('calls visible', await pg.locator('.sg-call.on').count())
        print('sound bush5:', await tap(5))
        t1=await pg.evaluate('performance.now()'); print('found', await pg.evaluate("document.querySelector('.sg-done')?.innerText"), round((t1-t0)/1000,1),'s (자동 클릭)')
        await pg.screenshot(path='/tmp/v7_sense.png'); print(errs); await b.close()
asyncio.run(main())
