-- =============================================================
-- DMZ 탐험대 · Supabase 설정 (만든 이: 민석쌤)
-- Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여 넣고 Run 하세요.
-- 여러 번 실행해도 괜찮아요. (이전 버전에서 올리는 경우도 안전하게 덧붙여요)
-- =============================================================

create table if not exists dmz_students (
  cls int not null,
  no int not null,
  nick text,
  token text not null,                 -- 처음 등록한 기기의 토큰 (다른 기기가 덮어쓰지 못하게)
  resume text,                         -- 다른 기기에서 이어 할 때 쓰는 5글자 이어하기 코드
  state jsonb,                         -- 학생 진행 전체 (새로고침·재접속 복원용)
  summary jsonb,                       -- 교사 화면용 요약 (이름 대신 반·번호·별명만)
  submitted boolean default false,
  updated_at timestamptz default now(),
  primary key (cls, no)
);
alter table dmz_students add column if not exists resume text;
alter table dmz_students add column if not exists state jsonb;
alter table dmz_students add column if not exists ver int not null default 0;   -- 저장 순서 확인용 버전

create table if not exists dmz_classes (
  cls int primary key,
  settings jsonb default '{}'::jsonb,  -- 수업 분량, 차시 잠금, 인원·결석, 임무 배정, 입장 코드
  updated_at timestamptz default now()
);
create table if not exists dmz_teachers (user_id uuid primary key references auth.users(id) on delete cascade);
create table if not exists dmz_coop (     -- 평화 공동 조사 작전 협력 방
  code text primary key, cls int not null, a_no int not null, b_no int,
  msgs jsonb default '[]'::jsonb, created timestamptz default now()
);

alter table dmz_students enable row level security;
alter table dmz_classes  enable row level security;
alter table dmz_teachers enable row level security;
alter table dmz_coop add column if not exists a_seen timestamptz;
alter table dmz_coop add column if not exists b_seen timestamptz;
alter table dmz_coop     enable row level security;   -- 정책 없음 = 아래 함수로만 접근

create or replace function dmz_is_teacher() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dmz_teachers where user_id = auth.uid())
$$;

-- 학생 기록: 교사만 보고 지울 수 있어요 (학생은 아래 함수로만 저장)
drop policy if exists "teacher read students" on dmz_students;
drop policy if exists "teacher delete students" on dmz_students;
create policy "teacher read students"   on dmz_students for select using (dmz_is_teacher());
create policy "teacher delete students" on dmz_students for delete using (dmz_is_teacher());

-- 학급 설정: 교사만 읽고 바꿔요. 학생은 입장 코드를 뺀 설정만 dmz_class_settings 함수로 읽어요.
drop policy if exists "read classes" on dmz_classes;
drop policy if exists "teacher insert classes" on dmz_classes;
drop policy if exists "teacher update classes" on dmz_classes;
create policy "read classes"           on dmz_classes for select using (dmz_is_teacher());
create policy "teacher insert classes" on dmz_classes for insert with check (dmz_is_teacher());
create policy "teacher update classes" on dmz_classes for update using (dmz_is_teacher());

-- 표 권한: 새 Supabase 프로젝트는 표 권한을 자동으로 주지 않을 수 있어요.
-- 교사(로그인 계정)만 표를 직접 읽고 쓰고(위 RLS 규칙이 다시 걸러요), 학생(anon)은 표에 직접 접근하지 못해요.
revoke all on dmz_students, dmz_classes, dmz_teachers, dmz_coop from anon;
grant select, delete on dmz_students to authenticated;
grant select, insert, update on dmz_classes to authenticated;
grant select on dmz_teachers to authenticated;
revoke truncate, references, trigger on dmz_students, dmz_classes, dmz_teachers, dmz_coop from authenticated;
revoke all on dmz_coop from authenticated;

drop policy if exists "teacher self" on dmz_teachers;
create policy "teacher self" on dmz_teachers for select using (user_id = auth.uid());

-- 학급 입장 코드 확인
create or replace function dmz_check_join(p_cls int, p_join text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select coalesce(settings->>'join', '') = '' or settings->>'join' = coalesce(p_join, '') from dmz_classes where cls = p_cls), true)
$$;

create or replace function dmz_class_settings(p_cls int) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce((select settings - 'join' from dmz_classes where cls = p_cls), '{}'::jsonb)
$$;

create or replace function dmz_token_ok(p_cls int, p_no int, p_token text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from dmz_students where cls = p_cls and no = p_no and token = p_token)
$$;

-- 학생 저장: 입장 코드 + 처음 등록한 기기의 토큰이 맞을 때만 덮어써요. 학급 기여 점수는 서버에서 한도를 넘지 않게 잘라요.
drop function if exists dmz_upsert_student(int, int, text, text, jsonb, boolean);
drop function if exists dmz_save(int, int, text, text, text, text, jsonb, jsonb, boolean);
drop function if exists dmz_save(int, int, text, text, text, text, jsonb, jsonb, boolean, int);

-- 수업 분량 → 필수 미션 수 (사용자 지정은 1~3으로 제한)
create or replace function dmz_req_count(v_set jsonb) returns int language sql immutable as $$
  select case coalesce(v_set->>'level', 'basic') when 'easy' then 1 when 'deep' then 3
    when 'custom' then least(3, greatest(1, coalesce((v_set->'custom'->>'req')::int, 2))) else 2 end
$$;
-- 수업 분량 열쇠: 사용자 지정은 교사 화면이 계산해 저장한 lkey와 비교해요
create or replace function dmz_level_key(v_set jsonb) returns text language sql immutable as $$
  select case when coalesce(v_set->>'level', 'basic') = 'custom' then coalesce(v_set->>'lkey', 'custom')
    when v_set->>'level' in ('easy', 'basic', 'deep') then v_set->>'level' else 'basic' end
$$;
-- 역할별 필수 미션 목록 (js/data.js의 D.roles와 같아요)
create or replace function dmz_role_missions(p_role text) returns text[] language sql immutable as $$
  select case p_role when 'life' then array['rescue', 'coexist', 'river'] when 'eco' then array['river', 'birds', 'rescue']
    when 'safety' then array['fire', 'coexist', 'birds'] when 'peace' then array['survey', 'birds', 'fire'] else array[]::text[] end
$$;
-- 정원: 교사가 정한 값, 없으면 (인원 − 결석) ÷ 4
create or replace function dmz_quota(v_set jsonb, p_role text) returns int language sql immutable as $$
  select coalesce((v_set->'quota'->>p_role)::int,
    ceil(greatest(1, least(40, greatest(1, coalesce((v_set->>'size')::int, 40))) - coalesce(jsonb_array_length(v_set->'absent'), 0)) / 4.0)::int)
$$;
-- 결석 학생을 뺀, 다른 학생들의 역할 인원
create or replace function dmz_role_count(p_cls int, p_no int, p_role text, v_set jsonb) returns int language sql stable as $$
  select count(*)::int from dmz_students s where s.cls = p_cls and s.no <> p_no and s.summary->>'role' = p_role
    and not (coalesce(v_set->'absent', '[]'::jsonb) @> to_jsonb(s.no))
$$;

create or replace function dmz_save(p_cls int, p_no int, p_join text, p_token text, p_resume text, p_nick text, p_state jsonb, p_summary jsonb, p_submitted boolean, p_ver int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r dmz_students; v_set jsonb; v_req int; v_max int; v_size int; v_role text; v_mode text; v_reqlist text[]; v_ok boolean; m text; v_reason text := '';
begin
  v_set := coalesce((select settings from dmz_classes where cls = p_cls), '{}'::jsonb);
  v_size := least(40, greatest(1, coalesce((v_set->>'size')::int, 40)));
  if p_cls is null or p_no is null or p_no < 1 or p_no > v_size then raise exception 'bad student'; end if;   -- 학급 인원보다 큰 번호는 받지 않아요
  if not dmz_check_join(p_cls, p_join) then raise exception 'join code mismatch'; end if;
  if length(coalesce(p_token, '')) < 8 or pg_column_size(p_state) > 200000 or pg_column_size(p_summary) > 40000 then raise exception 'bad payload'; end if;
  -- 역할 고르기(dmz_pick_role)와 같은 학급 단위 잠금: 정원 확인과 저장이 한 줄로 처리돼요
  perform pg_advisory_xact_lock(p_cls);
  select * into r from dmz_students where cls = p_cls and no = p_no;
  if r.token is not null and r.token <> p_token then raise exception 'token mismatch'; end if;
  if r.token is not null and coalesce(r.ver, 0) > coalesce(p_ver, 0) then return jsonb_build_object('status', 'stale'); end if;   -- 오래된 요청이 최신 기록을 덮어쓰지 않아요

  v_req := dmz_req_count(v_set); v_max := 5 + v_req;
  -- 역할 검증: 허용된 역할만 / 교사 배정 모드면 배정된 역할만 / 정원 모드면 정원 안에서만 (결석 학생 제외)
  v_role := p_summary->>'role';
  if v_role is not null and v_role not in ('life', 'eco', 'safety', 'peace') then v_role := null; end if;
  v_mode := coalesce(v_set->>'roleMode', 'free');
  if v_mode = 'teacher' then v_role := v_set->'assign'->>(p_no::text); end if;
  if v_mode = 'quota' and v_role is not null and v_role is distinct from (r.summary->>'role') and dmz_role_count(p_cls, p_no, v_role, v_set) >= dmz_quota(v_set, v_role) then
    v_role := r.summary->>'role'; v_reason := 'quota';
  end if;
  -- 제출 검증: 지금 수업 분량 + 세 차시 완료 + 내 역할의 필수 미션(앞에서부터 v_req개)을 모두 성공해야 인정해요
  v_ok := p_submitted and v_role is not null and coalesce(p_summary->>'level', '') = dmz_level_key(v_set)
    and coalesce((p_summary->'stage'->>'l1')::boolean, false) and coalesce((p_summary->'stage'->>'l2')::boolean, false) and coalesce((p_summary->'stage'->>'l3')::boolean, false);
  if v_ok then
    v_reqlist := (dmz_role_missions(v_role))[1:v_req];
    foreach m in array v_reqlist loop
      if not coalesce((p_summary->'missions'->m->>'ok')::boolean, false) then v_ok := false; end if;
    end loop;
  end if;
  -- 학급 점수: 제출이 인정된 경우만, 학생당 한도(필수 점수 + 추가 2점)까지
  p_summary := p_summary || jsonb_build_object('role', v_role,
    'classP', case when v_ok then least(greatest(coalesce((p_summary->>'classP')::int, 0), 0), v_max) else 0 end,
    'classL', case when v_ok then least(greatest(coalesce((p_summary->>'classL')::int, 0), 0), v_max) else 0 end);
  if r.token is null then
    insert into dmz_students (cls, no, nick, token, resume, state, summary, submitted, ver, updated_at)
    values (p_cls, p_no, left(p_nick, 8), p_token, upper(left(coalesce(p_resume, ''), 5)), p_state, p_summary, v_ok, coalesce(p_ver, 0), now());
  else
    update dmz_students set nick = left(p_nick, 8), state = p_state, summary = p_summary, submitted = v_ok, ver = coalesce(p_ver, 0), updated_at = now(),
      resume = coalesce(nullif(resume, ''), upper(left(coalesce(p_resume, ''), 5)))
    where cls = p_cls and no = p_no;
  end if;
  return jsonb_build_object('status', 'ok', 'role', v_role, 'submitted', v_ok, 'reason', v_reason);
end $$;

-- 역할 고르기: dmz_save와 같은 학급 단위 잠금으로 정원을 확인해요 (결석 학생 제외)
create or replace function dmz_pick_role(p_cls int, p_no int, p_token text, p_role text) returns text
language plpgsql security definer set search_path = public as $$
declare v_set jsonb; v_mode text;
begin
  if p_role not in ('life', 'eco', 'safety', 'peace') then return 'bad'; end if;
  perform pg_advisory_xact_lock(p_cls);
  v_set := coalesce((select settings from dmz_classes where cls = p_cls), '{}'::jsonb);
  v_mode := coalesce(v_set->>'roleMode', 'free');
  if v_mode = 'teacher' then return case when v_set->'assign'->>(p_no::text) = p_role then 'ok' else 'teacher' end; end if;
  if v_mode = 'quota' and dmz_role_count(p_cls, p_no, p_role, v_set) >= dmz_quota(v_set, p_role) then return 'full'; end if;
  if not exists (select 1 from dmz_students where cls = p_cls and no = p_no) then
    -- 아직 첫 저장 전: 자리를 먼저 잡아 두면 동시에 고른 친구와 정원이 겹치지 않아요
    insert into dmz_students (cls, no, nick, token, summary, ver) values (p_cls, p_no, '', p_token, jsonb_build_object('role', p_role), 0);
    return 'ok';
  end if;
  if not dmz_token_ok(p_cls, p_no, p_token) then return 'token'; end if;
  update dmz_students set summary = jsonb_set(coalesce(summary, '{}'::jsonb), '{role}', to_jsonb(p_role)), updated_at = now() where cls = p_cls and no = p_no;
  return 'ok';
end $$;

-- 다른 기기에서 이어 하기: 같은 기기 토큰이거나 이어하기 코드가 맞으면 기록을 돌려줘요
create or replace function dmz_restore(p_cls int, p_no int, p_join text, p_resume text, p_token text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r dmz_students;
begin
  if not dmz_check_join(p_cls, p_join) then raise exception 'join code mismatch'; end if;
  select * into r from dmz_students where cls = p_cls and no = p_no;
  if r is null then return null; end if;
  if r.token = p_token or (coalesce(p_resume, '') <> '' and r.resume = upper(p_resume)) then
    update dmz_students set token = p_token, updated_at = now() where cls = p_cls and no = p_no;
    return r.state;
  end if;
  raise exception 'resume needed';
end $$;

-- 학급 공동 프로젝트 화면용 요약 (성찰 글 같은 개인 내용은 빼요)
drop function if exists dmz_class_overview(int);
drop function if exists dmz_class_overview(int, text);
create or replace function dmz_class_overview(p_cls int, p_join text)
returns table (no int, nick text, submitted boolean, classp int, classl int, level text, summary jsonb)
language plpgsql stable security definer set search_path = public as $$
begin
  if not dmz_check_join(p_cls, p_join) then raise exception 'join code mismatch'; end if;
  -- 학생에게 보이는 데이터: 성찰 글·평화 약속·이어하기 코드는 빼고 공동 프로젝트에 필요한 것만
  return query select s.no, s.nick, s.submitted, coalesce((s.summary->>'classP')::int, 0), coalesce((s.summary->>'classL')::int, 0), s.summary->>'level',
    jsonb_build_object('role', s.summary->'role', 'stage', s.summary->'stage', 'level', s.summary->'level', 'robot', s.summary->'robot',
      'missions', (select coalesce(jsonb_object_agg(k, jsonb_build_object('ok', v->'ok', 'at', v->'at')), '{}'::jsonb) from jsonb_each(coalesce(s.summary->'missions', '{}'::jsonb)) as m(k, v)))
  from dmz_students s where s.cls = p_cls;
end $$;

-- 협력 방 (평화 공동 조사 작전)
create or replace function dmz_coop_open(p_cls int, p_no int, p_token text) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not dmz_token_ok(p_cls, p_no, p_token) then raise exception 'token mismatch'; end if;
  delete from dmz_coop where created < now() - interval '1 day';
  loop c := lpad((floor(random() * 10000))::int::text, 4, '0'); exit when not exists (select 1 from dmz_coop where code = c); end loop;
  insert into dmz_coop (code, cls, a_no) values (c, p_cls, p_no);
  return c;
end $$;
create or replace function dmz_coop_join(p_cls int, p_no int, p_token text, p_code text) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not dmz_token_ok(p_cls, p_no, p_token) then raise exception 'token mismatch'; end if;
  update dmz_coop set b_no = p_no where code = p_code and cls = p_cls and (b_no is null or b_no = p_no) and a_no <> p_no;
  if not found then raise exception 'room not found or full'; end if;
  return 'B';
end $$;
create or replace function dmz_coop_post(p_cls int, p_no int, p_token text, p_code text, p_msg jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not dmz_token_ok(p_cls, p_no, p_token) then raise exception 'token mismatch'; end if;
  if pg_column_size(p_msg) > 2000 then raise exception 'bad payload'; end if;
  update dmz_coop set msgs = (case when jsonb_array_length(msgs) > 300 then '[]'::jsonb else msgs end) || jsonb_build_array(p_msg || jsonb_build_object('from', p_no))
  where code = p_code and cls = p_cls and (a_no = p_no or b_no = p_no);
end $$;
-- 읽을 때마다 '마지막으로 본 시간'을 남겨, 짝이 연결되어 있는지(10초 안) 알려 줘요
create or replace function dmz_coop_read(p_cls int, p_no int, p_token text, p_code text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare r dmz_coop;
begin
  if not dmz_token_ok(p_cls, p_no, p_token) then raise exception 'token mismatch'; end if;
  update dmz_coop set a_seen = case when a_no = p_no then now() else a_seen end, b_seen = case when b_no = p_no then now() else b_seen end
  where code = p_code and cls = p_cls and (a_no = p_no or b_no = p_no);
  select * into r from dmz_coop where code = p_code and cls = p_cls and (a_no = p_no or b_no = p_no);
  if r is null then return null; end if;
  return jsonb_build_object('a', r.a_no, 'b', r.b_no, 'msgs', r.msgs,
    'a_on', r.a_seen is not null and r.a_seen > now() - interval '10 seconds', 'b_on', r.b_seen is not null and r.b_seen > now() - interval '10 seconds');
end $$;

revoke all on function dmz_save(int, int, text, text, text, text, jsonb, jsonb, boolean, int) from public;
revoke all on function dmz_role_count(int, int, text, jsonb) from public, anon, authenticated;
grant execute on function dmz_save(int, int, text, text, text, text, jsonb, jsonb, boolean, int) to anon, authenticated;
grant execute on function dmz_pick_role(int, int, text, text) to anon, authenticated;
grant execute on function dmz_restore(int, int, text, text, text) to anon, authenticated;
grant execute on function dmz_check_join(int, text) to anon, authenticated;
grant execute on function dmz_class_settings(int) to anon, authenticated;
grant execute on function dmz_class_overview(int, text) to anon, authenticated;
grant execute on function dmz_coop_open(int, int, text) to anon, authenticated;
grant execute on function dmz_coop_join(int, int, text, text) to anon, authenticated;
grant execute on function dmz_coop_post(int, int, text, text, jsonb) to anon, authenticated;
grant execute on function dmz_coop_read(int, int, text, text) to anon, authenticated;
revoke execute on function dmz_token_ok(int, int, text) from public, anon, authenticated;

-- 실시간 알림 (이미 추가되어 있으면 오류가 나도 괜찮아요)
do $$ begin
  begin alter publication supabase_realtime add table dmz_students; exception when others then null; end;
  begin alter publication supabase_realtime add table dmz_classes; exception when others then null; end;
end $$;

-- 교사 등록 (Authentication > Users 에서 교사 계정을 만든 뒤 이메일을 바꿔 실행)
-- insert into dmz_teachers (user_id) select id from auth.users where email = 'teacher@example.com';
