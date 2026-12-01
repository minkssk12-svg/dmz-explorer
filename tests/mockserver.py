# 테스트용 가짜 서버: Supabase RPC 동작(버전·토큰·협력 방)을 흉내 내요. 두 브라우저(두 기기)가 같은 상태를 공유해요.
import json, time
class Srv:
    def __init__(s): s.st={}; s.rooms={}; s.fail=False; s.delay=0; s.log=[]
    def __call__(s, name, args):
        a=json.loads(args); s.log.append(name)
        if s.fail: return json.dumps({'data':None,'error':{'message':'network error'}})
        f=getattr(s,name,None)
        if not f: return json.dumps({'data':None,'error':None})
        try: return json.dumps({'data':f(a),'error':None})
        except Exception as e: return json.dumps({'data':None,'error':{'message':str(e)}})
    def dmz_check_join(s,a): return True
    def dmz_class_settings(s,a): return {}
    def dmz_save(s,a):
        k=(a['p_cls'],a['p_no']); r=s.st.get(k)
        if r and r['token']!=a['p_token']: raise Exception('token mismatch')
        if r and r['ver']>a['p_ver']: return {'status':'stale'}
        s.st[k]={'token':a['p_token'],'ver':a['p_ver'],'state':a['p_state'],'summary':a['p_summary'],'resume':(r or {}).get('resume') or a['p_resume']}
        return {'status':'ok','role':a['p_summary'].get('role') or None,'submitted':a['p_submitted']}
    def dmz_restore(s,a):
        r=s.st.get((a['p_cls'],a['p_no']))
        if not r: return None
        if r['token']==a['p_token'] or (a['p_resume'] and r['resume']==a['p_resume'].upper()): r['token']=a['p_token']; return r['state']
        raise Exception('resume needed')
    def dmz_pick_role(s,a): return 'ok'
    def dmz_class_overview(s,a): return [ {'no':k[1],'nick':'','submitted':v['summary'].get('submitted'),'classp':0,'classl':0,'level':v['summary'].get('level'),'summary':v['summary']} for k,v in s.st.items() if k[0]==a['p_cls']]
    def dmz_coop_open(s,a): c=str(1000+len(s.rooms)); s.rooms[c]={'a':a['p_no'],'b':None,'msgs':[],'seen':{}}; return c
    def dmz_coop_join(s,a):
        r=s.rooms.get(a['p_code'])
        if not r or (r['b'] and r['b']!=a['p_no']): raise Exception('room not found or full')
        r['b']=a['p_no']; return 'B'
    def dmz_coop_post(s,a): r=s.rooms[a['p_code']]; m=dict(a['p_msg']); m['from']=a['p_no']; r['msgs'].append(m); return None
    def dmz_coop_read(s,a):
        r=s.rooms.get(a['p_code']); r['seen'][a['p_no']]=time.time(); now=time.time()
        on=lambda n: n is not None and now-r['seen'].get(n,0)<6
        return {'a':r['a'],'b':r['b'],'msgs':r['msgs'],'a_on':on(r['a']),'b_on':on(r['b'])}
MOCK_JS = """(()=>{const call=async(n,a)=>JSON.parse(await window.srv(n,JSON.stringify(a||{})));
 const q={select(){return q},eq(){return q},order(){return q},maybeSingle:async()=>({data:null}),upsert:async()=>({error:null}),delete(){return q},then(r){r({data:[],error:null})}};
 Sync.sb={rpc:(n,a)=>call(n,a),from:()=>q,channel:()=>({on(){return this},subscribe(){}}),auth:{getSession:async()=>({data:{session:null}})}};
 Sync.mode='server';Sync.online=true;header&&header();})()"""
