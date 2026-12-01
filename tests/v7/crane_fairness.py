import asyncio
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SINGLE = 'file://' + os.path.abspath(os.path.join(HERE, '..', '..', 'dmz-explorer.html'))   # tools/build_single.py로 만든 한 파일 버전
import json
from playwright.async_api import async_playwright
SMART = """F => { if (F.x >= 29400) return {down:true};
  const g = F.lvl.gates.find(q => !q.done && q.x > F.x), r = F.lvl.rings.find(q => !q.done && q.x > F.x);
  let ty = 300; const tgt = (g && (!r || g.x <= r.x)) ? g.c : r ? r.y : 300;
  ty = tgt; return { up: F.y > ty + 10, down: F.y < ty - 14 }; }"""
# 반응이 0.4초 늦고 가끔 놓치는 학생 흉내
SLOPPY = """F => { if (F.x >= 29400) return {down:true}; F._q = F._q || [];
  const g = F.lvl.gates.find(q => !q.done && q.x > F.x + 0.4*300), r = F.lvl.rings.find(q => !q.done && q.x > F.x + 120);
  const ty = (g && (!r || g.x <= r.x)) ? g.c + 25*Math.sin(F.t) : r ? r.y + 40 : 300; return { up: F.y > ty + 22, down: F.y < ty - 30 }; }"""
POL = {'none':'F => ({})','up':'F => ({up:true})','down':'F => ({down:true})','smart':SMART,'sloppy':SLOPPY,
 'updown':'F => ({up: Math.floor(F.t/2)%2===0, down: Math.floor(F.t/2)%2===1})'}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*supabase*', lambda r: r.abort())
        await pg.goto(''+SINGLE+''); await pg.wait_for_timeout(500)
        await pg.evaluate("Store.login(6,8,'시뮬');Store.st.l1.acts.wetland=true;Store.save()")
        for lv in ['normal','help','challenge']:
          for name,pol in POL.items():
            for fps in [60,30]:
              if lv!='normal' and fps==30: continue
              rs=[]
              for seed in [11,222,3333]:
                  r=await pg.evaluate("([p,o])=>__craneSim(p,o)",[pol,{'lv':lv,'dt':1/fps,'seed':seed}])
                  rs.append(r)
              ok=sum(r['ok'] for r in rs)
              print(f"{lv:9s} {name:7s} {fps}fps ok {ok}/3 | " + ' ; '.join(f"t{r['t']} x{r['x']} hp{r['hp']} g{r['passed']}/{r['gates']} rg{r['rings']}" for r in rs))
        print(errs); await b.close()
asyncio.run(main())
