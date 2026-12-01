import asyncio
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SINGLE = 'file://' + os.path.abspath(os.path.join(HERE, '..', '..', 'dmz-explorer.html'))   # tools/build_single.py로 만든 한 파일 버전
import json
from playwright.async_api import async_playwright
CHK = """(async()=>{ const r={}; r.games=typeof Screens.crane==='object'&&typeof Screens.bridge==='object'; r.result=typeof GameResult==='object'; r.sm=typeof GameSM==='function';
 Store.login(9,27,'비교'); Store.st.l1.acts.wetland=true; Store.save();
 r.none=__craneSim('F=>({})',{seed:5}).ok; r.smart=__craneSim("F=>{if(F.x>=29400)return{down:true};const g=F.lvl.gates.find(q=>!q.done&&q.x>F.x),q=F.lvl.rings.find(q=>!q.done&&q.x>F.x);const ty=(g&&(!q||g.x<=q.x))?g.c:q?q.y:300;return{up:F.y>ty+10,down:F.y<ty-14}}",{seed:5});
 r.art=['craneSprite','craneDay','craneDusk','cloud'].map(k=>{const im=new Image();im.src=Games.art[k];return im.src.slice(0,10)}); r.screens=Object.keys(Screens).sort().join(','); return JSON.stringify(r); })()"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); out={}
        for name,url in [('index','http://localhost:8765/index.html'),('single',''+SINGLE+'')]:
            pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e))); await pg.route('**/*supabase*', lambda r: r.abort())
            await pg.goto(url); await pg.wait_for_timeout(800); r=json.loads(await pg.evaluate(CHK)); r['smart']={k:r['smart'][k] for k in ['ok','t','hp','passed']}; r['errs']=errs; out[name]=r; print(name, json.dumps(r,ensure_ascii=False)[:400])
        a,c=out['index'],out['single']; print('same screens:', a['screens']==c['screens'], '| same sim:', a['smart']==c['smart'] and a['none']==c['none'])
        await b.close()
asyncio.run(main())
