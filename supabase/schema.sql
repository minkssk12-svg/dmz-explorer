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
create or replace function dmz_save(p_cls int, p_no int, p_join text, p_token text, p_resume text, p_nick text, p_state jsonb, p_summary jsonb, p_submitted boolean, p_ver int)
returns text language plpgsql security definer set search_path = public as $$
declare r dmz_students; v_set jsonb; v_level text; v_req int; v_max int; v_size int; v_role text; v_mode text; v_quota int; v_cnt int; v_ok int;
begin
  v_set := coalesce((select settings from dmz_classes where cls = p_cls), '{}'::jsonb);
  v_size := least(40, greatest(1, coalesce((v_set->>'size')::int, 40)));
  if p_cls is null or p_no is null or p_no < 1 or p_no > v_size then raise exception 'bad student'; end if;   -- 학급 인원보다 큰 번호는 받지 않아요
  if not dmz_check_join(p_cls, p_join) then raise exception 'join code mismatch'; end if;
  if length(coalesce(p_token, '')) < 8 or pg_column_size(p_state) > 200000 or pg_column_size(p_summary) > 40000 then raise exception 'bad payload'; end if;
  -- 같은 학생의 저장을 한 줄로 세워 순서를 지켜요
  perform pg_advisory_xact_lock(p_cls * 100 + p_no);
  select * into r from dmz_students where cls = p_cls and no = p_no;
  if r.token is not null and r.token <> p_token then raise exception 'token mismatch'; end if;
  if r.token is not null and coalesce(r.ver, 0) > coalesce(p_ver, 0) then return 'stale'; end if;   -- 오래된 요청이 최신 기록을 덮어쓰지 않아요

  v_level := coalesce(v_set->>'level', 'basic');
  v_req := case v_level when 'easy' then 1 when 'deep' then 3 else 2 end;
  v_max := 5 + v_req;
  -- 역할 검증: 허용된 역할만, 교사 배정 모드면 배정된 역할만, 정원 모드면 정원 안에서만
  v_role := p_summary->>'role';
  if v_role is not null and v_role not in ('life', 'eco', 'safety', 'peace') then v_role := null; end if;
  v_mode := coalesce(v_set->>'roleMode', 'free');
  if v_mode = 'teacher' and v_role is distinct from (v_set->'assign'->>(p_no::text)) then v_role := v_set->'assign'->>(p_no::text); end if;
  if v_mode = 'quota' and v_role is not null and v_role is distinct from (r.summary->>'role') then
    v_quota := coalesce((v_set->'quota'->>v_role)::int, ceil(greatest(1, v_size - coalesce(jsonb_array_length(v_set->'absent'), 0)) / 4.0)::int);
    select count(*) into v_cnt from dmz_students where cls = p_cls and no <> p_no and summary->>'role' = v_role;
    if v_cnt >= v_quota then v_role := r.summary->>'role'; end if;
  end if;
  -- 제출 검증: 현재 수업 분량으로 세 차시를 모두 마치고 필수 미션 수만큼 성공해야 제출로 인정해요
  select count(*) into v_ok from jsonb_each(coalesce(p_summary->'missions', '{}'::jsonb)) m where (m.value->>'ok')::boolean is true;
  if p_submitted and not (coalesce(p_summary->>'level', '') = v_level and coalesce((p_summary->'stage'->>'l1')::boolean, false)
      and coalesce((p_summary->'stage'->>'l2')::boolean, false) and coalesce((p_summary->'stage'->>'l3')::boolean, false) and v_ok >= v_req and v_role is not null) then
    p_submitted := false;
  end if;
  p_summary := p_summary || jsonb_build_object('role', v_role,
    'classP', case when p_submitted then least(greatest(coalesce((p_summary->>'classP')::int, 0), 0), v_max) else 0 end,
    'classL', case when p_submitted then least(greatest(coalesce((p_summary->>'classL')::int, 0), 0), v_max) else 0 end);
  if r.token is null then
    insert into dmz_students (cls, no, nick, token, resume, state, summary, submitted, ver, updated_at)
    values (p_cls, p_no, left(p_nick, 8), p_token, upper(left(coalesce(p_resume, ''), 5)), p_state, p_summary, p_submitted, coalesce(p_ver, 0), now());
  else
    update dmz_students set nick = left(p_nick, 8), state = p_state, summary = p_summary, submitted = p_submitted, ver = coalesce(p_ver, 0), updated_at = now()
    where cls = p_cls and no = p_no;
  end if;
  return 'ok';
end $$;

-- 역할 고르기: 여러 학생이 동시에 골라도 정원을 넘지 않도록 학급 단위로 잠그고 확인해요
create or replace function dmz_pick_role(p_cls int, p_no int, p_token text, p_role text) returns text
language plpgsql security definer set search_path = public as $$
declare v_set jsonb; v_mode text; v_quota int; v_cnt int; v_size int;
begin
  if p_role not in ('life', 'eco', 'safety', 'peace') then return 'bad'; end if;
  perform pg_advisory_xact_lock(p_cls);
  v_set := coalesce((select settings from dmz_classes where cls = p_cls), '{}'::jsonb);
  v_mode := coalesce(v_set->>'roleMode', 'free');
  if v_mode = 'teacher' then return case when v_set->'assign'->>(p_no::text) = p_role then 'ok' else 'teacher' end; end if;
  if not exists (select 1 from dmz_students where cls = p_cls and no = p_no) then
    return 'ok';   -- 아직 첫 저장 전: 저장할 때 dmz_save가 다시 확인해요
  end if;
  if not dmz_token_ok(p_cls, p_no, p_token) then return 'token'; end if;
  if v_mode = 'quota' then
    v_size := least(40, greatest(1, coalesce((v_set->>'size')::int, 40)));
    v_quota := coalesce((v_set->'quota'->>p_role)::int, ceil(greatest(1, v_size - coalesce(jsonb_array_length(v_set->'absent'), 0)) / 4.0)::int);
    select count(*) into v_cnt from dmz_students where cls = p_cls and no <> p_no and summary->>'role' = p_role;
    if v_cnt >= v_quota then return 'full'; end if;
  end if;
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
create or replace function dmz_coop_read(p_cls int, p_no int, p_token text, p_code text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r dmz_coop;
begin
  if not dmz_token_ok(p_cls, p_no, p_token) then raise exception 'token mismatch'; end if;
  select * into r from dmz_coop where code = p_code and cls = p_cls and (a_no = p_no or b_no = p_no);
  if r is null then return null; end if;
  return jsonb_build_object('a', r.a_no, 'b', r.b_no, 'msgs', r.msgs);
end $$;

revoke all on function dmz_save(int, int, text, text, text, text, jsonb, jsonb, boolean, int) from public;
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
revoke execute on function dmz_token_ok(int, int, text) from anon, authenticated;

-- 실시간 알림 (이미 추가되어 있으면 오류가 나도 괜찮아요)
do $$ begin
  begin alter publication supabase_realtime add table dmz_students; exception when others then null; end;
  begin alter publication supabase_realtime add table dmz_classes; exception when others then null; end;
end $$;

-- 교사 등록 (Authentication > Users 에서 교사 계정을 만든 뒤 이메일을 바꿔 실행)
-- insert into dmz_teachers (user_id) select id from auth.users where email = 'teacher@example.com';
