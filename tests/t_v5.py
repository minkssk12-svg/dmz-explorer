"""DMZ 탐험대 v5 시나리오 테스트 (배포용 index.html / teacher.html 기준)
python3 t_v5.py  → 시나리오마다 PASS/FAIL 출력"""
import asyncio, json, sys
from playwright.async_api import async_playwright
sys.path.insert(0, '.')
from mockserver import Srv, MOCK_JS
URL = 'http://localhost:8765/index.html'
SETUP = open('setup_safety.js').read()
RES = []
def check(name, ok, info=''):
    RES.append((name, ok)); print(('PASS ' if ok else 'FAIL ') + name, info, flush=True)

async def page(ctx, srv=None, url=URL):
    pg = await ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    if srv: await pg.expose_function('srv', srv)
    await pg.goto(url); await pg.wait_for_timeout(500)
    if srv: await pg.evaluate(MOCK_JS)
    pg.errs = errs
    return pg

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        # 1. 기본 모드 종합 시험 통과(부딪힘 3) → 심화로 바꾸면 재검증
        ctx = await b.new_context(viewport={'width': 1180, 'height': 820}); pg = await page(ctx)
        await pg.evaluate(SETUP)
        r = await pg.evaluate("""(()=>{const s=Store.st;s.tests.course=Object.assign(s.tests.course,{found:1,can:2,total:5,rec:true,helped:false,hits:3,zones:true,ok:true});Store.save();
          const a=V.testPass(s,'course'), l2a=V.l2(s,Klass.level(6));
          Klass.saveSettings(6,Object.assign(Klass.settings(6),{level:'deep'}));
          const b=V.testPass(s,'course'), miss=V.courseOk(s.tests.course,Klass.level(6)).miss;
          s.tests.course.hits=1;s.tests.course.found=2;s.tests.course.helped=true; const c=V.courseOk(s.tests.course,Klass.level(6)).ok;
          Klass.saveSettings(6,Object.assign(Klass.settings(6),{level:'basic'})); return JSON.stringify([a,l2a,b,miss,c])})()""")
        a, l2a, bb, miss, c = json.loads(r)
        check('1. 기본 통과 기록이 심화에서는 재시험 필요', a and l2a and not bb and c, miss)
        r = await pg.evaluate("""(()=>{const s=Store.st;s.submittedVer=s.ver;Store.save(true);const before=!!s.submittedVer;
          Klass.saveSettings(6,Object.assign(Klass.settings(6),{level:'deep'}));s.tests.course.hits=3;Store.save(true);const after=!!s.submittedVer;
          Klass.saveSettings(6,Object.assign(Klass.settings(6),{level:'basic'}));return JSON.stringify([before,after,V.l2(s,Klass.level(6))])})()""")
        check('1-2. 난이도 변경 시 제출 상태 재검증', json.loads(r)[1] is False, r)

        # 2. 학급 인원 축소: 범위 밖 번호 제외 / 중복·시연·다른 반 제외
        r = await pg.evaluate("""(()=>{const s=Store.st;Klass.saveSettings(7,Object.assign(Klass.settings(7),{size:4,cover:{}}));
          const mk=(no,role,extra)=>Object.assign(summary(s),{cls:7,no,role,submitted:true,stage:{l1:true,l2:true,l3:true},level:Klass.lkey(7),missions:{rescue:{ok:true},coexist:{ok:true},river:{ok:true},birds:{ok:true},fire:{ok:true},survey:{ok:true}},classP:5,classL:5},extra||{});
          const list={20:mk(20,'life'),21:mk(21,'eco'),22:mk(22,'safety'),23:mk(23,'peace')};
          const a=classProgress(7,list); const list2={1:mk(1,'life'),2:mk(2,'eco'),3:mk(3,'safety',{demo:true}),4:mk(4,'peace',{cls:8})};
          const b=classProgress(7,list2); const list3={1:mk(1,'life'),2:mk(2,'eco'),3:mk(3,'safety'),4:mk(4,'peace')}; const c=classProgress(7,list3);
          return JSON.stringify([a.complete,a.members.length,b.members.length,c.complete])})()""")
        x = json.loads(r); check('2. 인원 4명일 때 20~23번 기록으로 목표 달성 안 됨 + 시연·다른 반 제외', x[0] is False and x[1] == 0 and x[2] == 2 and x[3] is True, r)

        # 5. 다른 역할의 미션으로 제출 시도
        r = await pg.evaluate("""(()=>{const s=Store.st;s.role='safety';const before=Submit.canSubmit(s);const sm=summary(s);
          const list={1:Object.assign(sm,{no:1,role:'safety',submitted:true,missions:{rescue:{ok:true},coexist:{ok:true}}})};
          const pr=classProgress(6,list);return JSON.stringify([before,pr.done.length])})()""")
        x = json.loads(r); check('5. 다른 역할의 필수 미션으로는 제출·집계되지 않음', len(x[0]) > 0 and x[1] == 0, r)

        # 11. 간편·기본·심화 목표 / 12. 네 학급 분리
        r = await pg.evaluate("""(()=>{const out={};['easy','basic','deep'].forEach(lv=>{Klass.saveSettings(8,Object.assign(Klass.settings(8),{level:lv,size:8,part:100,absent:[],cover:{}}));
          const L=Klass.level(8),roles=['life','eco','safety','peace'],list={};
          for(let n=1;n<=8;n++){const r=roles[n%4];const ms={};D.roles[r].missions.slice(0,L.req).forEach(id=>ms[id]={ok:true});list[n]={cls:8,no:n,role:r,submitted:true,stage:{l1:true,l2:true,l3:true},level:Klass.lkey(8),missions:ms,classP:3+L.req,classL:3+L.req};}
          const pr=classProgress(8,list);const ms2={};const one=Object.assign({},list[1]);one.missions={};list[1]=one;const pr2=classProgress(8,list);out[lv]=[pr.complete,pr.goalP,pr2.complete];});
          return JSON.stringify(out)})()""")
        x = json.loads(r); check('11. 간편·기본·심화 공동 목표 (전원 필수 완료=달성, 1명 미완=미달성)', all(v[0] and not v[2] for v in x.values()), r)
        r = await pg.evaluate("""(()=>{[6,7,8,9].forEach(c=>Store.login(c,1,'반'+c));Store.login(9,1);Store.st.robot.name='구반로봇';Store.save();
          const names=[6,7,8,9].map(c=>(Store.local(c,1)||{}).robot.name);return JSON.stringify(names)})()""")
        x = json.loads(r); check('12. 네 학급 기록 분리', x[3] == '구반로봇' and all(n != '구반로봇' for n in x[:3]), r)

        # 사용자 지정 모드: 핵심 활동은 꺼지지 않음 + 서버 열쇠
        r = await pg.evaluate("""(()=>{Klass.saveSettings(9,Object.assign(Klass.settings(9),{level:'custom',custom:{spots:[],pieces:[],tests:[],rules:1,req:9,course:false}}));const L=Klass.level(9);
          return JSON.stringify([L.spots,L.pieces,L.tests,L.rules,L.req,L.course,Klass.settings(9).lkey===Klass.lkey(9)])})()""")
        x = json.loads(r); check('P4. 사용자 지정: 핵심 장소·조각·규칙 시험 유지, 범위 제한, 서버 열쇠 저장', x[0] == ['wetland', 'fence', 'tower'] and x[1] == [1, 2, 5] and x[2] == ['rule'] and x[3] == 2 and x[4] == 3 and x[6], r)
        check('콘솔 오류 없음 (1~12)', not pg.errs, pg.errs[:2]); await ctx.close()

        # 4·6·7. 서버 저장·이어하기 (가짜 서버, 두 기기)
        srv = Srv()
        d1 = await b.new_context(viewport={'width': 1180, 'height': 820}); p1 = await page(d1, srv)
        await p1.evaluate("Store.login(6,3,'하늘');Store.st.robot.name='A로봇';Store.save();"); await p1.wait_for_timeout(2500)
        v1 = await p1.evaluate("Store.st.ver"); code = await p1.evaluate("Store.st.resume")
        check('저장 완료 상태 표시', '저장 완료' in await p1.inner_text('#syncb'), await p1.inner_text('#syncb'))
        d2 = await b.new_context(viewport={'width': 1180, 'height': 820}); p2 = await page(d2, srv)
        r = await p2.evaluate(f"""(async()=>{{const fresh=newStudent(6,3,'하늘');const r=await Sync.restore(6,3,'{code}',fresh.token);const s=migrate(r.state);s.token=fresh.token;Store.use(s);Store.st.robot.name='B로봇';Store.save();Store.save();return Store.st.ver}})()""")
        await p2.wait_for_timeout(2500)
        check('6. 다른 기기에서 이어하기 코드로 이어 받기', srv.st[(6, 3)]['state']['robot']['name'] == 'B로봇', srv.st[(6, 3)]['ver'])
        # 기기 1이 다시 들어올 때: 서버가 더 최신 → 안내
        await p1.evaluate("Store.logout();go('start')"); await p1.wait_for_timeout(400)
        await p1.click('[data-act=pickCls][data-v="6"]'); await p1.evaluate("A.wheelStep(2)"); await p1.wait_for_timeout(300)
        await p1.click('[data-act=login]'); await p1.wait_for_timeout(800)
        t = await p1.inner_text('#modal')
        check('6-2. 기기1 재접속: 다른 기기의 새 기록 → 이어하기 코드 요청(토큰 바뀜)', '이어하기 코드' in t or '최근 기록' in t, t[:60])
        # 7. 저장 실패 → 대기열 유지, 학생 전환 후에도 앞 학생 기록 보존 → 연결되면 모두 전송
        srv.fail = True
        await p2.evaluate("Store.st.robot.name='C로봇';Store.save();"); await p2.wait_for_timeout(1800)
        st1 = await p2.inner_text('#syncb')
        await p2.evaluate("Store.logout();Store.login(6,4,'바다');Store.st.robot.name='D로봇';Store.save();"); await p2.wait_for_timeout(1800)
        q = await p2.evaluate("JSON.stringify(Sync.unsent())")
        srv.fail = False; await p2.evaluate("Sync.flush()"); await p2.wait_for_timeout(2500)
        q2 = await p2.evaluate("JSON.stringify(Sync.unsent())")
        ok = '실패' in st1 or '연결' in st1
        check('7. 저장 실패 표시 + 두 학생 미전송 기록 따로 보관 + 재연결 시 모두 전송', ok and '6:3' in q and '6:4' in q and q2 == '{}' and srv.st[(6, 3)]['state']['robot']['name'] == 'C로봇' and srv.st[(6, 4)]['state']['robot']['name'] == 'D로봇', f'{st1} {q} {q2}')
        # 오래된 요청 거부 처리
        srv.st[(6, 4)]['ver'] = 999
        await p2.evaluate("Store.st.robot.name='E';Store.save();"); await p2.wait_for_timeout(2000)
        t = await p2.inner_text('#modal')
        check('4. 서버가 더 새 기록이면 덮어쓰지 않고 안내', '더 최근 기록' in t and srv.st[(6, 4)]['state']['robot']['name'] == 'D로봇', t[:40])
        check('콘솔 오류 없음 (서버 시나리오)', not p1.errs and not p2.errs, (p1.errs + p2.errs)[:2])
        await d1.close(); await d2.close()

        # 8·9. 평화 공동 조사: 연결 표시·끊김, 비동기 응답 전에 나가기
        srv = Srv()
        ca = await b.new_context(viewport={'width': 1180, 'height': 820}); pa = await page(ca, srv)
        cb = await b.new_context(viewport={'width': 1180, 'height': 820}); pb = await page(cb, srv)
        for pg_, no in [(pa, 5), (pb, 6)]:
            await pg_.evaluate(SETUP.replace('mk(6,5', f'mk(6,{no}') if 'mk(6,5' in SETUP else SETUP)
            await pg_.evaluate(f"Store.st.no={no};Store.st.token='tok{no}xxxxxx';Store.st.role='peace';Store.save();")
            await pg_.evaluate(MOCK_JS)
        await pa.evaluate("location.hash='m-survey'"); await pa.wait_for_timeout(500); await pa.click('[data-act=misStart]')
        await pa.click('[data-act=m6room][data-v=open]'); await pa.wait_for_timeout(600)
        code = await pa.evaluate("__run().room")
        await pb.evaluate("location.hash='m-survey'"); await pb.wait_for_timeout(500); await pb.click('[data-act=misStart]')
        await pb.fill('#rcode', code); await pb.click('[data-act=m6room][data-v=join]'); await pb.wait_for_timeout(4500)
        on_a = await pa.evaluate("__run().partnerOn")
        await pa.click('[data-act=m6sendAll]'); await pb.click('[data-act=m6sendAll]'); await pa.wait_for_timeout(4500)
        recv = await pa.evaluate("__run().recv")
        await pb.evaluate("location.hash='control'"); await pa.wait_for_timeout(8000)
        off_a = await pa.evaluate("__run().partnerOn"); side = await pa.inner_text('#mside')
        check('8. 짝 연결 표시 → 짝이 나가면 끊김 표시', on_a and recv >= 2 and off_a is False and '끊김' in side, f'on={on_a} recv={recv} off={off_a}')
        # 혼자 추측해서 지도 채우기 → 온라인 협력 아님
        await pa.evaluate("""(()=>{const R=__run();for(let i=0;i<16;i++)R.map[i]=i===6?'crane':['crane','egret','mallard','otter','deer','frog','crane','fish','goral','cat','boar','turtle','owl','squirrel','rabbit','weasel'][i];R.prot=[8,11];R.obs=1;R.resolved=true;R.recv=0;R.partnerDone=true;})()""")
        await pa.evaluate("(()=>{const b=document.querySelector('[data-act=misMode][data-v=manual]');})()")
        await pa.evaluate("A.m6cell('0')"); await pa.wait_for_timeout(500)
        okA = await pa.evaluate("!!(Store.st.missions.survey&&Store.st.missions.survey.ok)")
        check('8-2. 받은 정보 없이 채운 지도는 온라인 협력 완료가 아님', okA is False)
        # 9. 비동기 응답 전에 미션을 나감
        srv2 = Srv()
        cc = await b.new_context(viewport={'width': 1180, 'height': 820}); pc = await page(cc)
        await pc.evaluate(SETUP); await pc.evaluate("Store.st.role='peace';Store.save();")
        await pc.expose_function('srv', srv2)
        await pc.evaluate(MOCK_JS.replace("const call=async(n,a)=>JSON.parse(await window.srv(n,JSON.stringify(a||{})));", "const call=async(n,a)=>{await new Promise(r=>setTimeout(r,1500));return JSON.parse(await window.srv(n,JSON.stringify(a||{})));};"))
        await pc.evaluate("location.hash='m-survey'"); await pc.wait_for_timeout(500); await pc.click('[data-act=misStart]')
        await pc.click('[data-act=m6room][data-v=open]'); await pc.evaluate("closeModal();go('m-survey')"); await pc.wait_for_timeout(300)
        await pc.click('[data-act=misStart]'); await pc.wait_for_timeout(2500)
        r = await pc.evaluate("JSON.stringify([__run().room,__run().team])")
        check('9. 응답 오기 전에 미션을 다시 시작하면 새 미션은 바뀌지 않음', r == '[null,null]', r)
        check('콘솔 오류 없음 (협력 시나리오)', not pa.errs and not pb.errs and not pc.errs, (pa.errs + pb.errs + pc.errs)[:2])

        # 오프라인 협력 / 교사 승인 대체 활동
        cd = await b.new_context(viewport={'width': 1180, 'height': 820}); pd = await page(cd)
        await pd.evaluate(SETUP); await pd.evaluate("Store.st.role='peace';Store.save();")
        async def fill_map(pg_, team):
            await pg_.evaluate("closeModal();go('m-survey')"); await pg_.wait_for_timeout(500); await pg_.click('[data-act=misStart]')
            await pg_.click(f'[data-act=m6team][data-v={team}]')
            await pg_.evaluate("""(()=>{const R=__run();const T=['crane','egret','mallard','otter','deer','frog','crane','fish','goral','cat','boar','turtle','owl','squirrel','rabbit','weasel'];for(let i=0;i<16;i++)if(i!==6)R.map[i]=T[i];R.prot=[8,11];R.obs=1;R.conflict=true;})()""")
            await pg_.evaluate("A.m6c('together')"); await pg_.wait_for_timeout(600)
        await fill_map(pd, 'A'); t = await pd.inner_text('#modal')
        await pd.click('[data-act=m6way][data-v=solo]'); await pd.wait_for_timeout(300)
        solo = await pd.evaluate("!!(Store.st.missions.survey&&Store.st.missions.survey.ok)")
        await pd.evaluate("M6&&0") if False else None
        await pd.evaluate("__run().askedWay=0;A.m6cell('0')"); await pd.wait_for_timeout(500)
        await pd.fill('#pno', '9'); await pd.click('[data-act=m6way][data-v=offline]'); await pd.wait_for_timeout(2500)
        kind = await pd.evaluate("JSON.stringify(Store.st.missions.survey)")
        check('P1. 혼자 추측=미완료 / 짝과 대화=offline 기록', '어떻게 협력' in t and solo is False and '"coopKind":"offline"' in kind and '"partner":9' in kind, kind[:120])
        # 교사 승인 대체 활동
        await pd.evaluate("closeModal();Store.st.missions={};Klass.saveSettings(6,Object.assign(Klass.settings(6),{alt:{5:true}}));Store.save();")
        await fill_map(pd, 'B'); has_alt = 'disabled' not in (await pd.inner_html('#modal')).split('m6way" data-v="alt"')[1][:30]
        await pd.click('[data-act=m6way][data-v=alt]'); await pd.wait_for_timeout(2500)
        kind = await pd.evaluate("JSON.stringify(Store.st.missions.survey)")
        check('P1. 교사 승인 대체 활동은 alt로 따로 기록', has_alt and '"coopKind":"alt"' in kind, kind[:100])

        # 10. 신규 이미지 누락 시 대체 그래픽
        ce = await b.new_context(viewport={'width': 1180, 'height': 820}); pe = await ce.new_page(); errs = []
        pe.on('pageerror', lambda e: errs.append(str(e)))
        await pe.route('**/assets/missions/**', lambda r: r.abort()); await pe.route('**/assets/story/**', lambda r: r.abort()); await pe.route('**/assets/props.webp', lambda r: r.abort())
        await pe.goto(URL); await pe.wait_for_timeout(500); await pe.evaluate(SETUP)
        for h in ['m-rescue', 'm-river', 'm-fire', 'm-birds', 'm-coexist', 'course', 'project']:
            await pe.evaluate(f"location.hash='{h}'"); await pe.wait_for_timeout(900)
            st_ = await pe.query_selector('[data-act=misStart]')
            if st_: await st_.click(); await pe.wait_for_timeout(700)
        await pe.screenshot(path='/tmp/v5_noimg.png')
        await pe.evaluate("location.hash='explore'"); await pe.wait_for_timeout(600); await pe.evaluate("A.story()"); await pe.wait_for_timeout(800)
        fb = await pe.evaluate("!!document.querySelector('.storyc .spic:not(img)')")
        check('10. 이미지 없이도 오류 없이 대체 그래픽', not errs and fb, errs[:2])

        # 13. 가로·세로 화면 / 14. 조이스틱 + 행동 버튼 동시 터치
        for vw, vh, nm in [(1180, 820, '가로'), (820, 1180, '세로')]:
            cf = await b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True); pf = await page(cf)
            await pf.evaluate(SETUP)
            await pf.evaluate("location.hash='m-rescue'"); await pf.wait_for_timeout(500); await pf.click('[data-act=misStart]'); await pf.wait_for_timeout(500)
            box = await pf.evaluate("JSON.stringify((r=>[r.width|0,r.height|0])(document.querySelector('#mcv').getBoundingClientRect()))")
            await pf.screenshot(path=f'/tmp/v5_{nm}.png')
            w, h = json.loads(box); check(f'13. {nm} 화면: 게임 캔버스가 충분히 큼', w > 300 and h > 300 and not pf.errs, box)
            await cf.close()
        cg = await b.new_context(viewport={'width': 1180, 'height': 820}, has_touch=True); pg_ = await page(cg)
        await pg_.evaluate(SETUP); await pg_.evaluate("Store.st.l1.introSeen=true;Store.save()")
        await pg_.evaluate("location.hash='explore'"); await pg_.wait_for_timeout(1200); await pg_.evaluate("closeModal()")
        await pg_.evaluate("__explore.setPos(__explore.CAMP.x,__explore.CAMP.y)"); await pg_.wait_for_timeout(300)
        j = await pg_.evaluate("JSON.stringify((r=>[r.x+r.width/2,r.y+r.height/2])(document.querySelector('.joy').getBoundingClientRect()))")
        a_ = await pg_.evaluate("JSON.stringify((e=>e?(r=>[r.x+r.width/2,r.y+r.height/2])(e.getBoundingClientRect()):null)(document.querySelector('#actbtn')))")
        jx, jy = json.loads(j); pos0 = await pg_.evaluate("JSON.stringify(__explore.pos?__explore.pos():null)")
        cdp = await cg.new_cdp_session(pg_)
        pts = [{'x': jx, 'y': jy, 'id': 1}]
        if a_ != 'null': ax, ay = json.loads(a_); pts.append({'x': ax, 'y': ay, 'id': 2})
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': pts})
        for k in range(10):
            pts[0]['y'] = jy - 40; await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': pts}); await pg_.wait_for_timeout(60)
        pos1 = await pg_.evaluate("JSON.stringify(__explore.pos?__explore.pos():null)"); print('joy', await pg_.evaluate("JSON.stringify([Input.joy, !!document.querySelector('#modal').innerHTML, location.hash])"))
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        check('14. 조이스틱 + 행동 버튼 동시 터치 (가상 터치)', pos0 != pos1 and not pg_.errs, f'{pos0} → {pos1} act={a_ != "null"}')

        # teacher.html
        ct = await b.new_context(viewport={'width': 1280, 'height': 900}); pt = await page(ct, url='http://localhost:8765/teacher.html')
        await pt.wait_for_timeout(800); hsh = await pt.evaluate("location.hash")
        check('teacher.html → 교사 화면 이동', hsh == '#teacher' and not pt.errs, hsh)
        print('\n결과:', sum(1 for _, o in RES if o), '/', len(RES))
        await b.close()
asyncio.run(main())
