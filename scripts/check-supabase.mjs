// Supabase 연결 확인 — data/config.json 의 주소·공개 키로 함수가 설치됐는지 점검 (데이터는 쓰지 않음)
//   npm run check:server
import { readFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync(new URL('../data/config.json', import.meta.url), 'utf8'));
const url = (cfg.supabaseUrl || '').replace(/\/$/, '');
const key = cfg.supabaseAnonKey || '';

if (!url || !key) {
  console.log('✗ data/config.json 의 supabaseUrl, supabaseAnonKey 가 비어 있습니다.');
  process.exit(1);
}
if (key.startsWith('sb_secret_') || /service_role/.test(Buffer.from(key.split('.')[1] || '', 'base64').toString())) {
  console.log('✗ 비밀 키(secret / service_role)가 들어 있습니다. 공개 키(publishable / anon)로 바꿔 주세요. 비밀 키는 절대 웹사이트에 넣으면 안 됩니다.');
  process.exit(1);
}

const headers = { 'Content-Type': 'application/json', apikey: key };
if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;

async function call(path, body) {
  const res = await fetch(`${url}${path}`, { method: body ? 'POST' : 'GET', headers, body: body && JSON.stringify(body) });
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: res.status, json, text };
}

let ok = true;
// 1) 함수가 설치됐는지: 없는 가족 코드로 확인 → family_not_found 가 와야 정상
const r1 = await call('/rest/v1/rpc/check_family', { p_code: 'ZZ-0000' });
if (r1.status === 200 && r1.json?.reason === 'family_not_found') console.log('✓ 함수 설치 확인 (check_family 응답 정상)');
else if (r1.status === 401) { ok = false; console.log('✗ 키가 맞지 않습니다 (401). 공개 키를 다시 복사해 주세요.'); }
else if (r1.status === 404) { ok = false; console.log('✗ 함수를 찾을 수 없습니다 (404). SQL Editor 에서 supabase/migrations/0001_init.sql 을 실행했는지 확인해 주세요.'); }
else { ok = false; console.log(`✗ 예상과 다른 응답 (${r1.status}): ${r1.text.slice(0, 200)}`); }

// 2) 테이블이 브라우저에 막혀 있는지: results 직접 조회는 거절돼야 정상
const r2 = await call('/rest/v1/results?select=id&limit=1');
if (r2.status === 200) {
  ok = false; console.log('✗ 결과 테이블이 브라우저에서 읽힙니다. 0001_init.sql 의 권한 부분(revoke)이 적용됐는지 확인해 주세요.');
} else {
  console.log(`✓ 결과 테이블은 브라우저에서 직접 읽을 수 없음 (${r2.status})`);
}

console.log(ok ? '\n연결 완료. npm run data 후 사이트에 반영됩니다.' : '\n연결을 마치지 못했습니다. 위 안내를 확인해 주세요.');
process.exit(ok ? 0 : 1);
