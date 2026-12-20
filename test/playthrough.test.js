'use strict';
/* 완주 시나리오 테스트 — 사람처럼 노는 봇(test/bot.js)으로 00:00 → 06:00 한 판을 검증한다.
 * 실행: node --test test/playthrough.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/engine.js');
const { playBot } = require('./bot.js');

test('숙련 봇: 6개 시드 모두 06:00 생존 → 야간 점장 엔딩', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const { st, counts, summary } = playBot(seed);
    assert.equal(st.over, true, 'seed ' + seed + ' 종료');
    assert.equal(st.ending, 'manager', 'seed ' + seed + ' ending=' + st.ending);
    assert.equal(st.endReason, 'time');
    assert.equal(E.clockString(st), '06:00');
    assert.equal(counts.hours, 5, 'hour 이벤트 5회(01:00~05:00)');
    assert.ok(st.stats.reportsCorrect >= 10, 'reports=' + st.stats.reportsCorrect);
    assert.equal(st.stats.wrongServe, 0);
    assert.equal(st.stats.reportsWrong, 0);
    assert.equal(st.stats.missedEnv, 0);
    assert.equal(st.stats.missedCustAnom, 0);
    assert.equal(counts.blackouts, 0);
    assert.ok(st.stats.served >= 3, 'served=' + st.stats.served);
    assert.ok(st.revenue >= 20000, 'revenue=' + st.revenue);
    assert.ok(summary.codexCount >= 6, 'codex=' + summary.codexCount);
    assert.ok(st.power > 0 && st.power < 100, 'power=' + Math.round(st.power));
  }
});

test('숙련 봇: 스캔 성공률 70% 이상', () => {
  let scans = 0, hits = 0;
  for (let seed = 1; seed <= 5; seed++) {
    const { b } = playBot(seed);
    scans += b.stats.scans; hits += b.stats.scanHits;
  }
  assert.ok(scans >= 30, 'scans=' + scans);
  assert.ok(hits / scans > 0.7, 'hit rate=' + (hits / scans).toFixed(2));
});

test('느린 봇(반응 0.3초 · 체류 0.9초)도 한 판을 끝까지 마치고 도감을 남긴다', () => {
  const { st, summary } = playBot(3, { reaction: 0.3, dwell: 0.9, scanReaction: 0.28, nvPowerMin: 30 });
  assert.equal(st.over, true);
  assert.ok(['clean', 'manager'].includes(st.ending), 'ending=' + st.ending + ' reason=' + st.endReason);
  assert.ok(summary.codexCount >= 2, 'codex=' + summary.codexCount);
});

test('봇 완주 로그: 전력·정신력·매출이 정상 범위로 남는다', () => {
  const { st } = playBot(11);
  assert.ok(st.sanity >= 0 && st.sanity <= 100);
  assert.ok(st.power >= 0 && st.power <= 100);
  assert.equal(st.stats.reportsCorrect, st.stats.custRepelled + st.stats.envReported);
  assert.equal(st.stats.envReported + st.stats.missedEnv, st.envCount);
  assert.equal(st.stats.served + st.stats.wrongServe + st.stats.missedNormal + st.stats.falseAccuse, st.stats.customers - (st.stats.missedCustAnom + st.stats.custRepelled));
});
