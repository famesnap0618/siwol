-- 시월 검사 v2.2 — 결과 조회에 '내' 나이 포함 (구글 폼 후기 전송에 사용)
-- 배우자의 나이는 돌려주지 않는다. 여러 번 실행해도 안전.
create or replace function get_result(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  me results;
  partner results;
  prev results;
  fam families;
begin
  select * into me from results where token = p_token;
  if not found then raise exception 'result_not_found'; end if;
  select * into fam from families where id = me.family_id;
  select * into partner from results
    where family_id = me.family_id and member_no <> me.member_no
    order by created_at desc limit 1;
  if me.previous_id is not null then
    select * into prev from results where id = me.previous_id;
  end if;
  return jsonb_build_object(
    'me', _result_json(me),
    'partner', _result_json(partner),
    'previous', _result_json(prev),
    'familyCode', fam.code,
    'inviteToken', case when me.member_no = 1 and partner.id is null then fam.invite_token end,
    'parentAge', me.parent_age,
    'childAge', me.child_age
  );
end $$;
