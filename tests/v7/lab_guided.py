import asyncio
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SINGLE = 'file://' + os.path.abspath(os.path.join(HERE, '..', '..', 'dmz-explorer.html'))   # tools/build_single.py로 만든 한 파일 버전
, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={'width':1180,'height':820}); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*supabase*', lambda r: r.abort())
        await pg.goto(''+SINGLE+''); await pg.wait_for_timeout(600)
        await pg.evaluate("Store.login(6,7,'시험');const s=Store.st;s.l1=Object.assign(s.l1,{introSeen:true,done:true,found:['crane','goral','otter','cat','route','msg','stork','egret'],pieces:[0,1,2,3,4,5],acts:{wetland:true,forest:true,habitat:true,fence:true,tower:true}});Store.save();location.hash='lab'")
        await pg.wait_for_timeout(800); await pg.screenshot(path='/tmp/l0.png')
        await pg.click('[data-act=rolePick][data-v=eco]'); await pg.wait_for_timeout(1500); await pg.screenshot(path='/tmp/l0b.png'); await pg.evaluate("closeModal()")
        await pg.click('[data-act=labNext]'); await pg.wait_for_timeout(400)
        await pg.fill('#rn','하천지킴이'); await pg.click('[data-act=labMove][data-v=wheel]'); await pg.wait_for_timeout(600); await pg.screenshot(path='/tmp/l1.png')
        # 몸체별 색 적용 확인
        res=[]
        for bd in range(4):
            await pg.evaluate(f"A.labBody('{bd}');A.labColor('#ff8fa8')"); await pg.wait_for_timeout(150)
            res.append(await pg.evaluate("(robotSVG(Store.st.robot)||'').includes('#ff8fa8')"))
        print('color on all bodies', res)
        await pg.click('[data-act=labNext]'); await pg.wait_for_timeout(400)
        await pg.click('[data-act=senseTry][data-v=heat]'); await pg.wait_for_timeout(400); await pg.screenshot(path='/tmp/l2.png')
        await pg.click('[data-act=labRec]'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/l2b.png'); await pg.click('[data-act=labRecOk]'); await pg.wait_for_timeout(300)
        print('rec', await pg.evaluate("JSON.stringify([Store.st.robot.sensors,Store.st.robot.funcs])"))
        await pg.click('[data-act=labNext]'); await pg.wait_for_timeout(400); await pg.screenshot(path='/tmp/l3.png')
        async def scene(c, picks):
            await pg.click(f'[data-act=gStart][data-v={c}]'); await pg.wait_for_timeout(200)
            for v in picks:
                await pg.wait_for_selector('.gopt:not([disabled])'); await pg.click(f'[data-act=gPick][data-v="{v}"]'); await pg.wait_for_timeout(150)
            await pg.wait_for_selector('.rulecard', timeout=15000); m=await pg.inner_text('.rulecard')
            await pg.click('[data-act=gReplay]'); await pg.wait_for_timeout(600); fx=await pg.evaluate("document.querySelector('#gstage').dataset.fx")
            await pg.wait_for_function("!document.querySelector('[data-act=gReplay][disabled]')", timeout=15000); cap=await pg.inner_text('#gcap')
            await pg.click('[data-act=gQuit]'); return m.replace('\n',' ')+' | replay fx '+fx+' | '+cap
        # 위험 선택 → 막힘 → 안전 선택
        await pg.click('[data-act=gStart][data-v=injured]'); await pg.click('[data-act=gPick][data-v="0"]'); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/l3b.png')
        blocked=await pg.evaluate("document.querySelector('.gmsg').innerText"); print('blocked', blocked[:60])
        await pg.screenshot(path='/tmp/v7_shield.png')
        for v in ['1','0','1']:
            await pg.wait_for_selector('.gopt:not([disabled])'); await pg.click(f'[data-act=gPick][data-v="{v}"]'); await pg.wait_for_timeout(700)
            if v=='1': await pg.screenshot(path='/tmp/v7_stage.png')
        await pg.wait_for_selector('.rulecard', timeout=15000); await pg.screenshot(path='/tmp/v7_rulecard.png'); await pg.click('[data-act=gQuit]')
        print('unsure:', await scene('unsure',['0','0'])); print('trash:', await scene('trash',['0','1']))
        print('rules', await pg.evaluate("JSON.stringify(Store.st.rules)"))
        await pg.click('[data-act=labFree][data-v="1"]'); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/l3c.png')
        await pg.click('[data-act=labFree][data-v="0"]'); await pg.wait_for_timeout(300)
        print('rules after toggle', await pg.evaluate("Store.st.rules.length"))
        await pg.click('[data-act=labNext]'); await pg.wait_for_timeout(400)
        await pg.click('[data-act=testSel][data-v=rule]'); await pg.click('[data-act=testRun]'); await pg.wait_for_timeout(16000)
        print('rule test', await pg.evaluate("JSON.stringify({ok:Store.st.tests.rule.ok,star:Store.st.tests.rule.star})")); await pg.screenshot(path='/tmp/l4.png')
        print(errs); await b.close()
asyncio.run(main())
