'use strict';
/* 새벽 3시의 편의점 — 코어 로직 단위 테스트 (Node 내장 test runner)
 * 실행: node --test test/engine.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../src/engine.js');

const DT = 1 / 60;

function run(st, seconds, opts) {
  const o = opts || {};
  const evs = [];
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    E.step(st, DT);
    const drained = E.drainEvents(st);
    for (const e of drained) evs.push(e);
    if (o.hook) o.hook(st, evs, i);
    if (st.over) break;
  }
  return evs;
}

/* 스폰을 꺼 둔 조용한 판 (장치/전력/응대 단위 테스트용) */
function quietGame(seed) {
  const st = E.createGame(seed == null ? 7 : seed, { firstCustomerAt: 999, firstEnvAt: 999, customerGapMin: 999, customerGapMax: 999, envGapMin: 999, envGapMax: 999 });
  st.nextCustomerAt = 999;
  st.nextEnvAt = 999;
  return st;
}

function forceCustomer(st, anomalyType) {
  st.customer = {
    id: (st.custCount = st.custCount + 1),
    anomalyType: anomalyType || null,
    look: { coat: 0, hair: 0, hat: false, bag: false, height: 1, line: '안녕하세요' },
    waitLeft: 17,
    maxWait: 17,
    arrivedAt: st.t,
  };
  return st.customer;
}

function forceEnv(st, cam, typeId) {
  const tid = typeId || E.CAM_INFO[cam].envTypes[0];
  st.cams[cam].anomaly = { typeId: tid, cam: cam, timeLeft: 16, maxTime: 16, born: st.t };
  return st.cams[cam].anomaly;
}

/* ---------------- 정의/구성 ---------------- */

test('이상 현상 도감: 14종(손님 6 + CCTV 8), 모든 종류 고유', () => {
  const ids = Object.keys(E.ANOMALIES);
  assert.equal(ids.length, 14);
  assert.equal(new Set(ids).size, 14);
  assert.equal(E.CUSTOMER_TYPES.length, 6);
  assert.equal(E.CODEX_ORDER.length, 14);
  for (const id of E.CODEX_ORDER) assert.ok(E.ANOMALIES[id], '도감 누락: ' + id);
  let envCount = 0;
  for (const cam of E.CAMS) {
    const info = E.CAM_INFO[cam];
    assert.equal(info.envTypes.length, 2, cam + ' 환경 이상 2종');
    for (const id of info.envTypes) {
      assert.equal(E.ANOMALIES[id].kind, 'env');
      assert.equal(E.ANOMALIES[id].cam, cam);
      envCount++;
    }
  }
  assert.equal(envCount, 8);
  for (const id of E.CUSTOMER_TYPES) assert.equal(E.ANOMALIES[id].kind, 'customer');
  for (const id of ids) {
    assert.ok(E.ANOMALIES[id].name.length > 1);
    assert.ok(E.ANOMALIES[id].desc.length > 10);
  }
});

test('엔딩 3종과 시간 상수', () => {
  assert.deepEqual(Object.keys(E.ENDINGS).sort(), ['clean', 'manager', 'missing']);
  assert.equal(E.HOURS, 6);
  assert.equal(E.VIEWS.length, 5);
  assert.equal(E.ITEMS.length, 12);
  assert.equal(E.COATS.length, 8);
});

test('시계: 00:00 → 06:00, 6시간을 360분으로 펼친다', () => {
  const st = quietGame();
  assert.equal(E.clockString(st), '00:00');
  st.t = E.totalSeconds(st) / 2;
  assert.equal(E.clockString(st), '03:00');
  st.t = E.totalSeconds(st);
  assert.equal(E.clockString(st), '06:00');
  assert.equal(E.formatMinutes(0), '00:00');
  assert.equal(E.formatMinutes(59), '00:59');
  assert.equal(E.formatMinutes(60), '01:00');
  assert.equal(E.formatMinutes(360), '06:00');
});

test('초기 상태', () => {
  const st = E.createGame(1);
  assert.equal(st.sanity, 100);
  assert.equal(st.power, 100);
  assert.equal(st.revenue, 0);
  assert.equal(st.view, 'counter');
  assert.equal(st.customer, null);
  assert.equal(st.nightVision, false);
  assert.equal(st.flashlight, false);
  assert.equal(st.shutter, false);
  assert.equal(st.blackout, false);
  assert.equal(st.over, false);
  for (const cam of E.CAMS) assert.equal(st.cams[cam].anomaly, null);
  assert.equal(E.totalSeconds(st), 270);
});

/* ---------------- 시야·장치 ---------------- */

test('시야 전환: CCTV로 가면 손전등이 꺼지고, 카운터로 오면 야간투시가 꺼진다', () => {
  const st = quietGame();
  let r = E.toggleFlashlight(st);
  assert.equal(r.ok, true);
  assert.equal(st.flashlight, true);

  r = E.setView(st, 'cam2');
  assert.equal(r.ok, true);
  assert.equal(st.view, 'cam2');
  assert.equal(st.flashlight, false, 'CCTV 전환 시 손전등 자동 꺼짐');

  r = E.toggleNightVision(st);
  assert.equal(r.ok, true);
  assert.equal(st.nightVision, true);
  r = E.setView(st, 'cam4');
  assert.equal(st.nightVision, true, '채널 간 이동은 야간투시 유지');
  r = E.setView(st, 'counter');
  assert.equal(r.ok, true);
  assert.equal(st.nightVision, false, '카운터 전환 시 야간투시 자동 꺼짐');
  assert.equal(E.setView(st, 'cam9').ok, false);
});

test('장치 제한: 야간투시는 CCTV 전용, 손전등은 카운터 전용', () => {
  const st = quietGame();
  assert.equal(E.toggleNightVision(st).ok, false);
  assert.equal(st.nightVision, false);
  E.setView(st, 'cam1');
  assert.equal(E.toggleFlashlight(st).ok, false);
  assert.equal(st.flashlight, false);
  assert.equal(E.toggleNightVision(st).ok, true);
  E.setView(st, 'counter');
  assert.equal(E.toggleFlashlight(st).ok, true);
});

test('전력 소모: 유휴 시 완충, 장치별 소모량 차이', () => {
  // 유휴: 기본 -0.3 + 회복 +1.2 = +0.9/s
  let st = quietGame();
  st.power = 50;
  run(st, 10);
  assert.ok(Math.abs(st.power - 59) < 0.05, 'idle power=' + st.power);

  // 야간투시: -(0.3 + 1.4) = -1.7/s
  st = quietGame();
  st.power = 50;
  E.setView(st, 'cam3');
  E.toggleNightVision(st);
  run(st, 10);
  assert.ok(Math.abs(st.power - 33) < 0.05, 'nv power=' + st.power);

  // 손전등: -(0.3 + 1.0) = -1.3/s
  st = quietGame();
  st.power = 50;
  E.toggleFlashlight(st);
  run(st, 10);
  assert.ok(Math.abs(st.power - 37) < 0.05, 'flash power=' + st.power);

  // 셔터: -(0.3 + 1.4) = -1.7/s
  st = quietGame();
  st.power = 50;
  E.toggleShutter(st);
  assert.equal(st.shutter, true);
  run(st, 10);
  assert.ok(Math.abs(st.power - 33) < 0.05, 'shutter power=' + st.power);

  // 야간투시 + 셔터: -(0.3 + 1.4 + 1.4) = -3.1/s
  st = quietGame();
  st.power = 60;
  E.setView(st, 'cam1');
  E.toggleNightVision(st);
  E.toggleShutter(st);
  run(st, 10);
  assert.ok(Math.abs(st.power - 29) < 0.05, 'nv+shutter power=' + st.power);
});

test('매시 정각: 비상 전원 +8% 보충과 hour 이벤트', () => {
  const st = E.createGame(3, { hourSec: 10, firstCustomerAt: 999, firstEnvAt: 999 });
  st.nextCustomerAt = 999; st.nextEnvAt = 999;
  st.power = 50;
  st.flashlight = false;
  // 25초: 00:00→02:30, 두 번의 정각 통과
  const evs = run(st, 25);
  const hours = evs.filter((e) => e.type === 'hour');
  assert.equal(hours.length, 2);
  assert.deepEqual(hours.map((h) => h.hour), [1, 2]);
  assert.ok(hours[0].line.includes('새벽 1시'));
  assert.equal(st.hour, 2);
  // 25초 유휴(+0.9/s=+22.5) + 정각 보너스 2회(+16) = 50+38.5
  assert.ok(Math.abs(st.power - 88.5) < 0.06, 'power=' + st.power);
  // 03:00 부근 안내 문구 존재
  assert.ok(E.HOUR_LINES[3].includes('새벽 3시'));
});

/* ---------------- 정전 ---------------- */

test('정전: 전력 0 → 암전, 장치 정지, 정신력 소모, 차단기 리셋으로 35% 복구', () => {
  const st = quietGame();
  st.power = 1;
  E.setView(st, 'cam1');
  E.toggleNightVision(st);
  E.toggleShutter(st);
  const evs = run(st, 1.2);
  assert.equal(st.blackout, true);
  assert.equal(st.power, 0);
  assert.equal(st.nightVision, false);
  assert.equal(st.shutter, false);
  assert.ok(evs.some((e) => e.type === 'blackout'));

  const sanityBefore = st.sanity;
  run(st, 2);
  assert.ok(Math.abs((sanityBefore - st.sanity) - 7) < 0.15, '암전 정신력 -3.5/s');

  // 암전 중에는 장치·응대 불가
  assert.equal(E.toggleNightVision(st).ok, false);
  assert.equal(E.toggleFlashlight(st).ok, false);
  assert.equal(E.toggleShutter(st).ok, false);

  const r = E.resetBreaker(st);
  assert.equal(r.ok, true);
  assert.equal(st.blackout, false);
  assert.equal(st.power, 35);
  assert.equal(E.resetBreaker(st).ok, false, '정상 상태에서는 리셋 불가');
  assert.ok(evs.some((e) => e.type === 'toast' && e.tone === 'bad'));
});

test('정전: 계산 중 전원이 나가면 스캔이 중단되고 손님은 남는다', () => {
  const st = quietGame();
  forceCustomer(st, null);
  assert.equal(E.startServe(st).ok, true);
  assert.ok(st.scan);
  st.power = 0.05;
  E.toggleFlashlight(st); // 소모 가속
  const evs = run(st, 0.3);
  assert.ok(evs.some((e) => e.type === 'scanAbort'));
  assert.equal(st.scan, null);
  assert.ok(st.customer, '손님은 아직 대기 중');
  assert.equal(st.revenue, 0);
  assert.equal(st.blackout, true);
});

/* ---------------- CCTV 이상 현상 ---------------- */

test('CCTV 이상 현상: 등장 → 방치 시 17초 후 정신력 -15', () => {
  const st = quietGame();
  st.nextEnvAt = 0.1;
  let evs = run(st, 0.2);
  const appear = evs.find((e) => e.type === 'envAppear');
  assert.ok(appear, 'envAppear 이벤트');
  const cam = appear.cam;
  assert.equal(st.cams[cam].anomaly.typeId, appear.typeId);
  assert.equal(st.stats.anomaliesSeen, 1);

  const before = st.sanity;
  evs = run(st, 17.1);
  assert.equal(st.cams[cam].anomaly, null);
  assert.equal(st.stats.missedEnv, 1);
  assert.ok(Math.abs((before - st.sanity) - 15) < 0.01);
  assert.ok(evs.some((e) => e.type === 'envMissed' && e.cam === cam));
});

test('CCTV 이상 현상 신고 성공: 정신력 +9, 도감 해금, 채널 정리', () => {
  const st = quietGame();
  forceEnv(st, 'cam4', 'figure');
  st.sanity = 60;
  E.setView(st, 'cam4');
  const r = E.reportAnomaly(st);
  assert.equal(r.ok, true);
  assert.equal(r.correct, true);
  assert.equal(st.cams.cam4.anomaly, null);
  assert.equal(st.stats.reportsCorrect, 1);
  assert.equal(st.stats.envReported, 1);
  assert.equal(st.codexRun.figure, true);
  assert.equal(st.sanity, 69);
  assert.ok(st.events.some((e) => e.type === 'envReported' && e.cam === 'cam4' && e.typeId === 'figure'));
  assert.ok(st.events.some((e) => e.type === 'codex' && e.id === 'figure'));
  // 다른 카메라의 이상은 그대로
});

test('CCTV 헛신고: 이상이 없는 채널에서 신고하면 정신력 -8, 이상은 그대로', () => {
  const st = quietGame();
  forceEnv(st, 'cam2', 'fridge_open');
  st.sanity = 80;
  E.setView(st, 'cam3');
  const r = E.reportAnomaly(st);
  assert.equal(r.ok, true);
  assert.equal(r.correct, false);
  assert.equal(st.stats.reportsWrong, 1);
  assert.equal(st.sanity, 72);
  assert.ok(st.cams.cam2.anomaly, 'cam2 이상 현상 유지');
  assert.ok(st.events.some((e) => e.type === 'falseReport' && e.where === 'cam3'));
  assert.equal(st.stats.reportsCorrect, 0);
  assert.equal(st.codexRun.fridge_open, undefined);
});

test('CCTV 이상 현상은 동시에 2개까지만 등장', () => {
  const st = E.createGame(5, { hourSec: 100, firstCustomerAt: 999, firstEnvAt: 0.5, envGapMin: 1, envGapMax: 1.2 });
  st.nextCustomerAt = 999;
  let maxActive = 0;
  for (let i = 0; i < 60 * 30; i++) {
    E.step(st, DT);
    E.drainEvents(st);
    const active = E.CAMS.filter((c) => st.cams[c].anomaly).length;
    if (active > maxActive) maxActive = active;
  }
  assert.equal(maxActive, 2);
  assert.ok(st.envCount >= 4);
});

/* ---------------- 손님 ---------------- */

test('첫 손님은 항상 평범하게 등장한다', () => {
  const st = quietGame();
  st.nextCustomerAt = 1;
  const evs = run(st, 1.2);
  const arrive = evs.find((e) => e.type === 'customerArrive');
  assert.ok(arrive);
  assert.equal(arrive.anomaly, false);
  assert.equal(st.customer.anomalyType, null);
  assert.equal(st.stats.customers, 1);
  assert.equal(st.customer.waitLeft > 15, true);
});

test('손님 대기 타이머: 평범한 손님이 떠나면 패널티 없음', () => {
  const st = quietGame();
  forceCustomer(st, null);
  const before = st.sanity;
  const evs = run(st, 17.1);
  assert.equal(st.customer, null);
  assert.equal(st.stats.missedNormal, 1);
  assert.equal(st.sanity, before);
  assert.ok(evs.some((e) => e.type === 'custMissed' && e.anomaly === false));
});

test('이상 손님을 놓치면 정신력 -15', () => {
  const st = quietGame();
  forceCustomer(st, 'red_eyes');
  const before = st.sanity;
  const evs = run(st, 17.1);
  assert.equal(st.customer, null);
  assert.equal(st.stats.missedCustAnom, 1);
  assert.equal(st.sanity, before - 15);
  assert.ok(evs.some((e) => e.type === 'custMissed' && e.anomaly === true && e.typeId === 'red_eyes'));
});

test('평범한 손님 응대: 스캔 3개 → 매출·정신력 +4·손님 퇴장', () => {
  const st = quietGame();
  st.sanity = 70;
  forceCustomer(st, null);
  const r = E.startServe(st);
  assert.equal(r.ok, true);
  assert.equal(r.scan, true);
  const s = st.scan;
  assert.equal(s.items.length, 3);
  assert.equal(s.idx, 0);
  for (const z of s.zones) assert.ok(z >= 0.15 && z + s.zoneW <= 0.85);

  // 1번째: 존 가운데 → 성공
  s.cursor = s.zones[0] + s.zoneW / 2;
  let p = E.scanPress(st);
  assert.equal(p.hit, true);
  const price0 = s.items[0].price;
  assert.equal(st.revenue, price0);
  assert.equal(st.scan.idx, 1);
  assert.equal(st.scan.cursor, 0);

  // 2번째: 존 밖 → 실패
  st.scan.cursor = 0.001;
  assert.equal(st.scan.zones[1] > 0.1, true);
  p = E.scanPress(st);
  assert.equal(p.hit, false);
  assert.equal(st.scan.idx, 2);
  assert.equal(st.revenue, price0);

  // 3번째: 성공 → 종료
  const price2 = st.scan.items[2].price;
  st.scan.cursor = st.scan.zones[2] + 0.01;
  p = E.scanPress(st);
  assert.equal(p.hit, true);
  assert.equal(st.scan, null);
  assert.equal(st.customer, null);
  assert.equal(st.revenue, price0 + price2);
  assert.equal(st.stats.served, 1);
  assert.equal(st.sanity, 74);
  const end = st.events.find((e) => e.type === 'scanEnd');
  assert.deepEqual(end.hits, [true, false, true]);
  assert.equal(end.earned, price0 + price2);
  // 스캔 중에는 스캔 타이머·손님 대기 타이머 정지 확인은 아래 테스트
});

test('스캔 커서는 왕복하고, 계산 중에는 손님 대기 타이머가 멈춘다', () => {
  const st = quietGame();
  forceCustomer(st, null);
  E.startServe(st);
  st.scan.cursor = 0.99; st.scan.dir = 1;
  const waitBefore = st.customer.waitLeft;
  run(st, 0.2);
  assert.equal(st.scan.dir, -1, '오른쪽 끝에서 반사');
  assert.ok(st.scan.cursor < 1);
  assert.equal(st.customer.waitLeft, waitBefore, '계산 중 대기 타이머 정지');
  // 계산 중 시야 전환·신고 불가
  assert.equal(E.setView(st, 'cam1').ok, false);
  assert.equal(E.reportAnomaly(st).ok, false);
  assert.equal(E.startServe(st).ok, false);
});

test('이상 손님 응대(계산): 정신력 -25, wrongServe +1, 3번째에 실종 엔딩', () => {
  let st = quietGame();
  st.sanity = 90;
  forceCustomer(st, 'faceless');
  let r = E.startServe(st);
  assert.equal(r.ok, true);
  assert.equal(r.wrong, true);
  assert.equal(st.customer, null);
  assert.equal(st.scan, null);
  assert.equal(st.stats.wrongServe, 1);
  assert.equal(st.sanity, 65);
  assert.ok(st.events.some((e) => e.type === 'wrongServe' && e.typeId === 'faceless'));
  assert.equal(st.over, false);

  // 2번째: 아직 종료 아님
  forceCustomer(st, 'repeat');
  r = E.startServe(st);
  assert.equal(st.over, false);
  assert.equal(st.sanity, 40);
  assert.equal(st.stats.wrongServe, 2);

  // 3번째: 실종
  forceCustomer(st, 'shadowless');
  r = E.startServe(st);
  assert.equal(st.over, true);
  assert.equal(st.ending, 'missing');
  assert.equal(st.endReason, 'served');
  assert.equal(st.stats.wrongServe, 3);
  assert.ok(st.events.some((e) => e.type === 'ending' && e.ending === 'missing'));
});

test('이상 손님 신고: 셔터를 잠그지 않으면 거부, 잠그면 성공', () => {
  const st = quietGame();
  st.sanity = 50;
  forceCustomer(st, 'mismatch');
  let r = E.reportAnomaly(st);
  assert.equal(r.ok, false);
  assert.ok(r.msg.includes('셔터'));
  assert.equal(st.customer.anomalyType, 'mismatch');
  assert.equal(st.sanity, 50, '셔터 미잠금은 패널티 없음');
  assert.ok(st.events.some((e) => e.type === 'needShutter'));

  E.toggleShutter(st);
  assert.equal(st.shutter, true);
  // 셔터 잠김 상태에서는 응대 불가
  assert.equal(E.startServe(st).ok, false);

  r = E.reportAnomaly(st);
  assert.equal(r.ok, true);
  assert.equal(r.correct, true);
  assert.equal(st.customer, null);
  assert.equal(st.shutter, false, '신고 성공 후 셔터 자동 해제');
  assert.equal(st.stats.reportsCorrect, 1);
  assert.equal(st.stats.custRepelled, 1);
  assert.equal(st.codexRun.mismatch, true);
  assert.equal(st.sanity, 57);
  assert.ok(st.events.some((e) => e.type === 'custRepelled' && e.typeId === 'mismatch'));
  assert.ok(st.events.some((e) => e.type === 'shutter' && e.locked === false && e.auto === true));
});

test('평범한 손님을 이상 손님으로 신고하면 오신고: 정신력 -12, 손님 퇴장', () => {
  const st = quietGame();
  st.sanity = 80;
  forceCustomer(st, null);
  const r = E.reportAnomaly(st);
  assert.equal(r.ok, true);
  assert.equal(r.correct, false);
  assert.equal(st.customer, null);
  assert.equal(st.stats.reportsWrong, 1);
  assert.equal(st.stats.falseAccuse, 1);
  assert.equal(st.sanity, 68);
  assert.equal(st.stats.reportsCorrect, 0);
  assert.ok(st.events.some((e) => e.type === 'falseReport' && e.where === 'customer'));
});

test('카운터에 손님이 없을 때 신고는 대상 없음, 손님이 있을 때는 신고 버튼 의미가 분리된다', () => {
  const st = quietGame();
  const r = E.reportAnomaly(st);
  assert.equal(r.ok, false);
  assert.equal(st.stats.reportsWrong, 0);
  assert.equal(st.sanity, 100);
});

/* ---------------- 종료·엔딩 ---------------- */

test('06:00 생존 → 기본은 무사 퇴근 엔딩', () => {
  const st = quietGame();
  const evs = run(st, 300);
  assert.equal(st.over, true);
  assert.equal(st.ending, 'clean');
  assert.equal(st.endReason, 'time');
  assert.equal(E.clockString(st), '06:00');
  assert.ok(evs.some((e) => e.type === 'ending' && e.ending === 'clean'));
  assert.ok(st.t >= E.totalSeconds(st));
});

test('야간 점장 발탁 엔딩 조건: 신고 5·매출 20000·정신력 35·오응대 0', () => {
  function finishing(setup) {
    const st = quietGame();
    st.stats.reportsCorrect = 5;
    st.revenue = 20000;
    st.sanity = 50;
    setup(st);
    run(st, 300);
    return st;
  }
  assert.equal(finishing(function () {}).ending, 'manager');
  assert.equal(finishing(function (s) { s.stats.reportsCorrect = 4; }).ending, 'clean');
  assert.equal(finishing(function (s) { s.revenue = 19999; }).ending, 'clean');
  assert.equal(finishing(function (s) { s.sanity = 34; }).ending, 'clean');
  assert.equal(finishing(function (s) { s.stats.wrongServe = 1; }).ending, 'clean');

  const st = quietGame();
  st.stats.reportsCorrect = 7;
  st.revenue = 25000;
  st.sanity = 80;
  run(st, 300);
  assert.equal(st.ending, 'manager');
  assert.equal(st.endReason, 'time');
  const m = E.managerCheck(st);
  assert.equal(m.reports.ok && m.revenue.ok && m.sanity.ok && m.wrongServe.ok, true);
});

test('정신력 0 → 실종 엔딩', () => {
  const st = quietGame();
  st.sanity = 10;
  forceEnv(st, 'cam1', 'cart');
  const evs = run(st, 17.2);
  assert.equal(st.over, true);
  assert.equal(st.sanity, 0);
  assert.equal(st.ending, 'missing');
  assert.equal(st.endReason, 'sanity');
  assert.ok(evs.some((e) => e.type === 'ending'));
});

test('정신력이 0 이하로 떨어져도 0으로 고정된다', () => {
  const st = quietGame();
  st.sanity = 5;
  forceCustomer(st, 'shadowless');
  E.startServe(st);
  assert.equal(st.sanity, 0);
  assert.equal(st.ending, 'missing');
  assert.equal(st.over, true);
});

test('종료 후에는 모든 조작이 무시된다', () => {
  const st = quietGame();
  run(st, 300);
  assert.equal(st.over, true);
  assert.equal(E.setView(st, 'cam1').ok, false);
  assert.equal(E.toggleNightVision(st).ok, false);
  assert.equal(E.toggleFlashlight(st).ok, false);
  assert.equal(E.toggleShutter(st).ok, false);
  assert.equal(E.startServe(st).ok, false);
  assert.equal(E.reportAnomaly(st).ok, false);
  assert.equal(E.resetBreaker(st).ok, false);
  const t = st.t;
  E.step(st, 1);
  assert.equal(st.t, t, '종료 후 시간 정지');
});

test('summary: 도감 수집 수와 점장 조건을 정리한다', () => {
  const st = quietGame();
  st.codexRun.red_eyes = true;
  st.codexRun.figure = true;
  st.revenue = 12300;
  st.sanity = 61.6;
  st.stats.reportsCorrect = 2;
  const s = E.summary(st);
  assert.equal(s.codexCount, 2);
  assert.equal(s.codexTotal, 14);
  assert.deepEqual(s.codexUnlocked.sort(), ['figure', 'red_eyes']);
  assert.equal(s.sanity, 62);
  assert.equal(s.manager.reports.ok, false);
  assert.equal(s.manager.revenue.ok, false);
});

/* ---------------- 결정론·커버리지 ---------------- */

test('같은 시드 → 같은 사건 순서(결정론적)', () => {
  function trace(seed) {
    const st = E.createGame(seed);
    const out = [];
    for (let i = 0; i < 60 * 280; i++) {
      E.step(st, DT);
      for (const e of E.drainEvents(st)) {
        if (e.type === 'customerArrive') out.push('C' + (e.anomaly ? '+' : '-'));
        else if (e.type === 'envAppear') out.push('E:' + e.cam + ':' + e.typeId);
        else if (e.type === 'ending') out.push('END:' + e.ending);
      }
      if (st.over) break;
    }
    return out;
  }
  const a = trace(12345), b = trace(12345), c = trace(54321);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.ok(a.length > 10);
});

test('여러 시드에서 14종 이상 현상이 모두 등장한다', () => {
  const seenCust = new Set();
  const seenEnv = new Set();
  for (let seed = 1; seed <= 40; seed++) {
    const st = E.createGame(seed);
    for (let i = 0; i < 60 * 280; i++) {
      E.step(st, DT);
      for (const e of E.drainEvents(st)) {
        if (e.type === 'customerArrive' && e.anomaly) {
          // 직전 spawnCustomer 가 만든 손님 타입은 state 에서 읽는다
          if (st.customer && st.customer.anomalyType) seenCust.add(st.customer.anomalyType);
        }
        if (e.type === 'envAppear') seenEnv.add(e.typeId);
      }
      if (st.over) break;
    }
  }
  for (const t of E.CUSTOMER_TYPES) assert.ok(seenCust.has(t), '손님 이상 누락: ' + t);
  for (const cam of E.CAMS) for (const t of E.CAM_INFO[cam].envTypes) assert.ok(seenEnv.has(t), 'CCTV 이상 누락: ' + t);
  assert.equal(seenCust.size, 6);
  assert.equal(seenEnv.size, 8);
});

test('한 판을 끝까지 아무 대응 없이 진행하면 이벤트가 정리되고 종료된다', () => {
  const st = E.createGame(9);
  let n = 0;
  for (let i = 0; i < 60 * 300; i++) {
    E.step(st, DT);
    for (const e of E.drainEvents(st)) if (e.type === 'ending') n++;
    if (st.over) break;
  }
  assert.equal(n, 1);
  assert.ok(['clean', 'missing'].includes(st.ending));
  assert.ok(st.stats.customers >= 4, 'customers=' + st.stats.customers);
  assert.ok(st.envCount >= 4, 'envCount=' + st.envCount);
});
