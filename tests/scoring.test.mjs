// 실행: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// scoring.js 는 브라우저 전역(SiwolScoring)으로 노출되는 일반 스크립트
vm.runInThisContext(readFileSync(new URL('../assets/js/scoring.js', import.meta.url), 'utf8'));
const {
  AREA_KEYS, scoreAnswers, band, distance, evaluate, extremes, pickCombo, pickShape, pickFocus,
  compareCouple, encodePerson, decodePerson,
} = globalThis.SiwolScoring;

const load = f => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
const { areas } = load('areas.json');
const { items } = load('items.json');
const { combos } = load('combos.json');
const { patterns } = load('couple.json');

// 목업(결과 페이지 ver3)의 예시 점수
const MOM = [24, 31, 40, 30, 38, 28, 37, 22];
const DAD = [38, 26, 36, 38, 30, 35, 30, 30];

test('데이터 개수', () => {
  assert.equal(items.length, 80);
  assert.equal(combos.length, 112);
  assert.equal(patterns.length, 24);
  assert.deepEqual(areas.map(a => a.key), AREA_KEYS);
  for (const k of AREA_KEYS) assert.equal(items.filter(i => i.area === k).length, 10);
});

test('문항 v2: PART마다 10문항, 상황 + 1·3·5점 행동 예시', () => {
  for (const [i, it] of items.entries()) {
    assert.equal(it.area, AREA_KEYS[Math.floor(i / 10)]);
    assert.equal(it.no, (i % 10) + 1);
    assert.ok(it.stem.length > 5);
    assert.deepEqual(Object.keys(it.anchors).sort(), ['1', '3', '5']);
  }
  for (const a of areas) assert.ok(a.question, a.key);
});

test('조합표는 8영역 28쌍 × 4방향을 빠짐없이 덮는다', () => {
  const seen = new Set(combos.map(c => `${c.a}${c.aDir}${c.b}${c.bDir}`));
  assert.equal(seen.size, 112);
});

test('컷오프 경계: 전 영역 공통 24 이하 낮음 / 25~35 이상적 / 36 이상 높음', () => {
  for (const a of areas) {
    assert.equal(band(a, 24), 'low');
    assert.equal(band(a, 25), 'ideal');
    assert.equal(band(a, 35), 'ideal');
    assert.equal(band(a, 36), 'high');
  }
  assert.equal(distance(areas[0], 22), 3);
  assert.equal(distance(areas[2], 40), 5);
});

test('문항 합산', () => {
  const ans = Object.fromEntries(items.map(i => [i.id, 3]));
  assert.deepEqual(scoreAnswers(items, ans), Array(8).fill(30));
  delete ans.q05;
  assert.throws(() => scoreAnswers(items, ans));
});

test('핵심 결과: 가장 높은 영역 · 가장 낮은 영역', () => {
  const ev = evaluate(areas, MOM);
  assert.equal(ev.idealCount, 3);
  const ex = extremes(ev);
  assert.deepEqual(ex.highest.map(r => r.key), ['achievement']);
  assert.deepEqual(ex.lowest.map(r => r.key), ['consistency']);
  assert.equal(ex.max, 40); assert.equal(ex.min, 22);
  // 동점이면 모두
  const tie = extremes(evaluate(areas, [40, 30, 40, 30, 20, 30, 20, 30]));
  assert.deepEqual(tie.highest.map(r => r.key), ['affection', 'achievement']);
  assert.deepEqual(tie.lowest.map(r => r.key), ['discipline', 'implicit']);
  assert.equal(extremes(evaluate(areas, Array(8).fill(30))).same, true);
});

test('영역 문구: 세 구간 모두 본문과 책 안내가 있다', () => {
  for (const a of areas) for (const k of ['high', 'ideal', 'low']) {
    assert.ok(a.bands[k].line.length > 40, `${a.key}.${k}`);
    assert.match(a.bands[k].book, new RegExp(`^→ 책 PART ${a.no} 「${a.name}」의 .+ 참고하세요\\.$`));
  }
});

test('일관성↑ 짝은 제외', () => {
  // 일관성만 높고 애정 낮음 → 짝 없음
  const s = [20, 30, 30, 30, 30, 30, 30, 45];
  const ev = evaluate(areas, s);
  assert.equal(pickCombo(ev, combos), null);
  assert.equal(pickFocus(ev).key, 'affection');
});

test('모두 적정이면 모양 A', () => {
  const ev = evaluate(areas, [30, 30, 30, 30, 30, 30, 30, 30]);
  assert.equal(ev.idealCount, 8);
  assert.equal(pickShape(ev), 'A');
});

test('부부 비교: 목업 예시 → 애정 표현 차이 14, 패턴 C', () => {
  const { gap, rows } = compareCouple(evaluate(areas, MOM), evaluate(areas, DAD));
  assert.equal(gap.key, 'affection');
  assert.equal(gap.diff, 14);
  assert.equal(gap.pattern, 'C');
  assert.equal(rows[0].key, 'affection');
});

test('부부 밴드가 모두 같으면 차이 카드 없음', () => {
  const { gap } = compareCouple(evaluate(areas, [30, 30, 30, 30, 30, 30, 30, 30]), evaluate(areas, [33, 28, 30, 30, 30, 30, 30, 30]));
  assert.equal(gap, null);
});

test('결과 URL 왕복', () => {
  const p = { role: 'm', date: '20261021', scores: MOM };
  const q = new URLSearchParams(encodePerson(p) + '&' + encodePerson({ ...p, role: 'f', scores: DAD }, 'p'));
  assert.deepEqual(decodePerson(q), p);
  assert.deepEqual(decodePerson(q, 'p').scores, DAD);
  assert.throws(() => decodePerson(new URLSearchParams('r=m&d=20261021&s=1-2-3')));
  assert.throws(() => decodePerson(new URLSearchParams('r=x&d=20261021&s=' + MOM.join('-'))));
  assert.equal(decodePerson(new URLSearchParams('')), null);
});
