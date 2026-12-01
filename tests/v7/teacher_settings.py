import asyncio
import os
HERE = os.path.dirname(os.path.abspath(__file__))
SINGLE = 'file://' + os.path.abspath(os.path.join(HERE, '..', '..', 'dmz-explorer.html'))   # tools/build_single.py로 만든 한 파일 버전

from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*supabase*', lambda r: r.abort()); await pg.goto(''+SINGLE+''); await pg.wait_for_timeout(500)
        r=await pg.evaluate("""(()=>{Store.login(7,4,'설정'); const c=Klass.settings(7); c.play='help'; c.sound=false; c.fx='less'; LS.set('cset:7',c); Klass.cache[7]=c;
          let played=0; const o=SFX.ctx; SFX.ctx={currentTime:0,createOscillator(){played++;throw 0}}; SFX.play('ok'); SFX.ctx=o;
          return JSON.stringify({crane:GameCfg.level('crane'), course:GameCfg.level('course'), fxLess:GameCfg.fxLess(), soundPlayed:played}); })()""")
        print('teacher settings applied:', r)
        r2=await pg.evaluate("(()=>{GameCfg.setOwn('crane','challenge');return JSON.stringify({crane:GameCfg.level('crane'),bridge:GameCfg.level('bridge')})})()"); print('student own choice:', r2)
        print(errs); await b.close()
asyncio.run(main())
