'use strict';
/* 사람처럼 노는 검증용 봇 — 코어 엔진만으로 한 판을 완주한다.
 * 지식 제한: 보는 중인 시야에서만 단서를 확인한다(야간투시/손전등 사용 포함).
 * 실행: node test/bot.js [시드수] [--verbose]
 */
const E = require('../src/engine.js');

const DT = 1 / 60;

function createBot(st, opts) {
  const o = Object.assign({ reaction: 0.12, dwell: 0.5, scanReaction: 0.1, nvPowerMin: 26, flashAlways: true }, opts || {});
  const b = {
    phase: 'patrol',      // patrol | toCust | cam1 | counterLook | decide | handleCust | scan
    timer: 0,
    camIdx: 0,
    seenEnv: null,        // { cam, dwell }
    seenCust: null,       // 조사 결과: anomaly | null
    custId: null,
    lookDwell: 0,
    patrolDwell: 0,
    scanPressDelay: 0,
    scanHold: -1,
    stats: { scans: 0, scanHits: 0, nvToggles: 0, flashToggles: 0, switches: 0 },
  };
  return b;
}

function botStep(st, b, o, dt, onEvent) {
  if (st.over) return;
  const evs = E.drainEvents(st);
  if (onEvent) for (const e of evs) onEvent(e);
  else evs.length = 0;

  b.timer -= dt;
  b.scanPressDelay -= dt;

  /* 0) 스캔 중: 초록 존에 들어오면 반응 지연 후 누른다 */
  if (st.scan) {
    const s = st.scan;
    const z = s.zones[s.idx];
    const inZone = s.cursor >= z && s.cursor <= z + s.zoneW;
    if (inZone) {
      if (b.scanHold < 0) b.scanHold = o.scanReaction;
      b.scanHold -= dt;
      if (b.scanHold <= 0) {
        if (s.cursor >= z && s.cursor <= z + s.zoneW) {
          const r = E.scanPress(st);
          b.stats.scans++;
          if (r.hit) b.stats.scanHits++;
        }
        b.scanHold = -1;
        return;
      }
    } else {
      b.scanHold = -1;
    }
    return;
  }
  if (b.phase === 'scan' && !st.scan) { b.phase = 'patrol'; b.custId = null; }
  if (st.blackout) { E.resetBreaker(st); b.timer = 0.3; return; }

  /* 1) 손님이 왔는데 아직 조사 전이면 조사 시작 */
  const cust = st.customer;
  if (cust && b.custId !== cust.id) {
    b.custId = cust.id;
    b.phase = 'cam1';
    b.timer = o.dwell;
    if (st.view !== 'cam1') {
      E.setView(st, 'cam1');
      b.stats.switches++;
      if (!st.blackout && st.power > o.nvPowerMin && !st.nightVision) { E.toggleNightVision(st); }
    }
    return;
  }
  if (!cust && b.custId !== null && !st.scan) {
    b.custId = null;
    b.phase = 'patrol';
    b.timer = 0;
  }

  if (b.phase === 'cam1' && cust) {
    if (b.timer <= 0) {
      // CAM1에서 손님 모습 확인: mismatch면 CAM1에서만 이상하게 보인다
      const cam1SaysAnomaly = cust.anomalyType === 'mismatch';
      if (cam1SaysAnomaly) b.seenCust = 'mismatch';
      // 카운터로 이동해 손전등으로 세부 확인
      E.setView(st, 'counter');
      b.stats.switches++;
      if (o.flashAlways && !st.flashlight && !st.blackout) { E.toggleFlashlight(st); b.stats.flashToggles++; }
      b.phase = 'counterLook';
      b.lookDwell = 0.45;
      return;
    }
    return;
  }

  if (b.phase === 'counterLook' && cust) {
    b.lookDwell -= dt;
    if (b.lookDwell <= 0) {
      // 손전등이 켜져 있을 때만 카운터 쪽 단서를 읽는다(mismatch 제외)
      if (st.flashlight && cust.anomalyType && cust.anomalyType !== 'mismatch') b.seenCust = cust.anomalyType;
      if (!st.flashlight && cust.anomalyType) b.seenCust = null; // 어두워서 못 봄 → 정상으로 오인
      if (cust.anomalyType === 'mismatch') b.seenCust = 'mismatch';
      b.phase = 'decide';
      b.timer = o.reaction;
      return;
    }
    return;
  }

  if (b.phase === 'decide' && cust) {
    if (b.timer <= 0) {
      if (b.seenCust) {
        // 이상 손님: 셔터 잠그고 신고
        if (!st.blackout && !st.shutter) E.toggleShutter(st);
        b.timer = 0.35;
        b.phase = 'handleCust';
        b._reportDone = false;
      } else {
        // 평범한 손님: 셔터 풀고 응대
        if (st.shutter) E.toggleShutter(st);
        const r = E.startServe(st);
        if (r.ok && r.scan) {
          b.phase = 'scan';
          b.custId = cust.id;
          if (st.flashlight && !st.blackout) { E.toggleFlashlight(st); b.stats.flashToggles++; }
        }
        b.seenCust = null;
      }
      return;
    }
    return;
  }

  if (b.phase === 'handleCust' && cust) {
    if (b.timer <= 0 && !b._reportDone) {
      // 전력이 바닥나 정전이면 차단기부터
      if (st.blackout) { E.resetBreaker(st); b.timer = 0.4; return; }
      E.setView(st, 'counter');
      if (!st.shutter) E.toggleShutter(st);
      const r = E.reportAnomaly(st);
      if (!r.ok) { b.timer = 0.2; return; }
      if (st.flashlight && !st.blackout) { E.toggleFlashlight(st); b.stats.flashToggles++; }
      b._reportDone = true;
      b.seenCust = null;
      b.phase = 'patrol';
      b.patrolDwell = 0;
      return;
    }
    return;
  }

  /* 2) 순찰: CAM 1→2→3→4 를 돌며 이상을 찾는다 (카운터에서 시작) */
  if (st.view === 'counter') {
    E.setView(st, 'cam1');
    b.stats.switches++;
    if (st.power > o.nvPowerMin) { E.toggleNightVision(st); b.stats.nvToggles++; }
    b.camIdx = 0;
    b.patrolDwell = o.dwell;
    return;
  }
  b.patrolDwell -= dt;
  if (b.patrolDwell <= 0) {
    const cam = st.view;
    const a = st.cams[cam] && st.cams[cam].anomaly;
    if (a) {
      const r = E.reportAnomaly(st);
      if (r.ok && r.correct) {
        // 다음 채널로
        b.patrolDwell = 0.35;
      }
      return;
    }
    // 다음 카메라로
    b.camIdx = (E.CAMS.indexOf(cam) + 1) % E.CAMS.length;
    const next = E.CAMS[b.camIdx];
    E.setView(st, next);
    b.stats.switches++;
    if (st.power > o.nvPowerMin && !st.nightVision) { E.toggleNightVision(st); b.stats.nvToggles++; }
    b.patrolDwell = o.dwell;
    // 전력이 낮으면 야간투시를 끈다
    if (st.nightVision && st.power <= o.nvPowerMin) E.toggleNightVision(st);
  }
}

function playBot(seed, opts) {
  const o = Object.assign({ reaction: 0.12, dwell: 0.5, scanReaction: 0.1, nvPowerMin: 26, flashAlways: true }, opts || {});
  const st = E.createGame(seed);
  const b = createBot(st, o);
  const log = [];
  const counts = { hours: 0, blackouts: 0, codexNew: 0 };
  const onEvent = (e) => {
    if (e.type === 'hour') counts.hours++;
    else if (e.type === 'blackout') counts.blackouts++;
    else if (e.type === 'codex') counts.codexNew++;
    else if (e.type === 'ending') log.push(e.ending + ':' + e.reason);
  };
  E.drainEvents(st);
  for (let i = 0; i < 60 * 320 && !st.over; i++) {
    E.step(st, DT);
    botStep(st, b, o, DT, onEvent);
  }
  return { st, b, counts, summary: E.summary(st) };
}

module.exports = { playBot };

if (require.main === module) {
  const n = parseInt(process.argv[2] || '10', 10);
  const verbose = process.argv.includes('--verbose');
  const endings = {};
  const rows = [];
  for (let seed = 1; seed <= n; seed++) {
    const { st, counts, summary: s } = playBot(seed);
    endings[st.ending] = (endings[st.ending] || 0) + 1;
    rows.push({
      seed, ending: st.ending, sanity: Math.round(st.sanity), power: Math.round(st.power),
      revenue: st.revenue, correct: st.stats.reportsCorrect, wrong: st.stats.reportsWrong,
      served: st.stats.served, wrongServe: st.stats.wrongServe,
      missedEnv: st.stats.missedEnv, missedCust: st.stats.missedCustAnom,
      customers: st.stats.customers, envs: st.envCount, blackouts: counts.blackouts, codex: s.codexCount,
    });
  }
  if (verbose) console.table(rows);
  else {
    const avg = (k) => Math.round(rows.reduce((a, r) => a + r[k], 0) / rows.length);
    console.log('seeds:', n, 'endings:', endings);
    console.log('avg sanity', avg('sanity'), 'power', avg('power'), 'revenue', avg('revenue'),
      'correct', avg('correct'), 'wrong', avg('wrong'), 'served', avg('served'), 'missedEnv', avg('missedEnv'),
      'missedCust', avg('missedCust'), 'customers', avg('customers'), 'envs', avg('envs'), 'blackouts', avg('blackouts'));
  }
}
