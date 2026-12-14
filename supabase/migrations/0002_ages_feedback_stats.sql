-- 시월 검사 v2.1 — 부모·아이 나이, 검사 후기, 통계 보기
-- 0001_init.sql 다음에 Supabase SQL Editor 에서 한 번 실행합니다. (여러 번 실행해도 안전)

-- ---------- 나이 (통계용) ----------
alter table results add column if not exists parent_age smallint check (parent_age between 15 and 99);
alter table results add column if not exists child_age  smallint check (child_age between 0 and 30);

-- 제출 함수에 나이 인자 추가 (인자가 바뀌므로 예전 함수를 지우고 다시 만든다)
drop function if exists submit_result(text, smallint[], text, text, text, smallint);
create or replace function submit_result(
  p_role text,
  p_answers smallint[],
  p_invite text default null,
  p_code text default null,
  p_previous_token text default null,
  p_items_version smallint default 1,
  p_parent_age smallint default null,
  p_child_age smallint default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  fam families;
  prev results;
  member smallint;
  tok text := _new_token();
  sc smallint[] := _score(p_answers);
begin
  if p_role is null or p_role not in ('m', 'f', 'o') then
    raise exception 'invalid_role';
  end if;
  if (p_parent_age is not null and p_parent_age not between 15 and 99)
     or (p_child_age is not null and p_child_age not between 0 and 30) then
    raise exception 'invalid_age';
  end if;

  if p_previous_token is not null then
    select * into prev from results where token = p_previous_token;
    if not found then raise exception 'result_not_found'; end if;
    select * into fam from families where id = prev.family_id;
    member := prev.member_no;
  elsif p_invite is not null or p_code is not null then
    if p_invite is not null then
      select * into fam from families where invite_token = p_invite for update;
    else
      select * into fam from families where code = _norm_code(p_code) for update;
    end if;
    if not found then raise exception 'family_not_found'; end if;
    if exists (select 1 from results where family_id = fam.id and member_no = 2) then
      raise exception 'family_full';
    end if;
    member := 2;
  else
    insert into families (code, invite_token) values (_new_family_code(), _new_token()) returning * into fam;
    member := 1;
  end if;

  insert into results (token, family_id, member_no, role, answers, scores, items_version, previous_id, parent_age, child_age)
  values (tok, fam.id, member, p_role, p_answers, sc, coalesce(p_items_version, 1), prev.id, p_parent_age, p_child_age);

  return jsonb_build_object('token', tok, 'familyCode', fam.code, 'inviteToken', fam.invite_token, 'memberNo', member);
end $$;

-- ---------- 검사 후기 ----------
create table if not exists feedback (
  id         uuid primary key default gen_random_uuid(),
  result_id  uuid not null unique references results(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table feedback enable row level security;
revoke all on feedback from anon, authenticated;

-- 결과 한 건당 후기 하나 (다시 보내면 고쳐 쓴다)
create or replace function submit_feedback(p_token text, p_text text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  me results;
  v text := trim(coalesce(p_text, ''));
begin
  if char_length(v) < 1 or char_length(v) > 1000 then raise exception 'invalid_feedback'; end if;
  select * into me from results where token = p_token;
  if not found then raise exception 'result_not_found'; end if;
  insert into feedback (result_id, body) values (me.id, v)
    on conflict (result_id) do update set body = excluded.body, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- ---------- 권한 ----------
revoke all on function submit_result(text, smallint[], text, text, text, smallint, smallint, smallint), submit_feedback(text, text) from public;
grant execute on function submit_result(text, smallint[], text, text, text, smallint, smallint, smallint), submit_feedback(text, text) to anon, authenticated;

-- ---------- 통계 보기 (관리자 전용) ----------
-- admin 스키마는 웹 API 에 열려 있지 않아 대시보드(Table Editor · SQL Editor)에서만 보인다.
create schema if not exists admin;
revoke all on schema admin from public, anon, authenticated;

create or replace view admin.results_overview as
with s as (
  select r.*,
    array['애정 표현','설득적 대화','성과 지향','개입','제재','감시','암묵적 기대','일관성'] as names
  from results r
)
select
  to_char(s.created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') as "검사일시",
  case s.role when 'm' then '엄마' when 'f' then '아빠' else '기타 양육자' end as "역할",
  s.parent_age as "부모 나이",
  s.child_age  as "아이 나이",
  s.scores[1] as "애정 표현",
  s.scores[2] as "설득적 대화",
  s.scores[3] as "성과 지향",
  s.scores[4] as "개입",
  s.scores[5] as "제재",
  s.scores[6] as "감시",
  s.scores[7] as "암묵적 기대",
  s.scores[8] as "일관성",
  (select string_agg(s.names[i], '·' order by i) from generate_subscripts(s.scores, 1) i
     where s.scores[i] = (select max(x) from unnest(s.scores) x)) as "가장 높은 영역",
  (select string_agg(s.names[i], '·' order by i) from generate_subscripts(s.scores, 1) i
     where s.scores[i] = (select min(x) from unnest(s.scores) x)) as "가장 낮은 영역",
  f.code as "가족 코드",
  s.member_no as "가족 내 순서",
  (s.previous_id is not null) as "재검사",
  fb.body as "후기",
  s.created_at
from s
join families f on f.id = s.family_id
left join feedback fb on fb.result_id = s.id
order by s.created_at desc;

revoke all on admin.results_overview from public, anon, authenticated;
