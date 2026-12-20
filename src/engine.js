/* 새벽 3시의 편의점 (Midnight Convenience) — 코어 게임 로직
 * DOM·브라우저 API에 의존하지 않는 순수 상태 기계.
 * 브라우저에서는 globalThis.MCEngine, Node에서는 module.exports 로 쓴다.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MCEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = '1.0.0';
  const HOURS = 6;
  const CAMS = ['cam1', 'cam2', 'cam3', 'cam4'];
  const VIEWS = ['counter'].concat(CAMS);

  const CAM_INFO = {
    cam1: { id: 'cam1', short: 'CAM 1', name: '매장 앞', envTypes: ['cart', 'handprints'] },
    cam2: { id: 'cam2', short: 'CAM 2', name: '냉장고 코너', envTypes: ['fridge_open', 'footprints'] },
    cam3: { id: 'cam3', short: 'CAM 3', name: '창고 뒤', envTypes: ['backdoor', 'boxes'] },
    cam4: { id: 'cam4', short: 'CAM 4', name: '골목길', envTypes: ['figure', 'wallshade'] },
  };

  const CUSTOMER_TYPES = ['shadowless', 'repeat', 'mismatch', 'red_eyes', 'floating', 'faceless'];

  /* 이상 현상 도감 (손님 6종 + CCTV 8종 = 14종) */
  const ANOMALIES = {
    shadowless: {
      id: 'shadowless', kind: 'customer', name: '그림자 없는 손님',
      desc: '불빛 바로 아래 서 있는데도 바닥에 그림자가 생기지 않는다. 발밑만 유독 밝다.',
      tip: '손전등을 켜고 손님의 발밑을 확인.',
    },
    repeat: {
      id: 'repeat', kind: 'customer', name: '같은 말을 반복하는 손님',
      desc: '“어서 오세요”를 앵무새처럼 끝없이 되풀이한다. 말이 끝날 때마다 점이 하나씩 붙는다.',
      tip: '말풍선이 반복되는지 보라.',
    },
    mismatch: {
      id: 'mismatch', kind: 'customer', name: 'CCTV와 다른 모습',
      desc: '카운터 앞에서는 평범해 보이지만, CAM 1에 찍힌 모습은 키가 훌쩍 큰 검은 그림자다. 바닥의 그림자도 길게 늘어난다.',
      tip: '손님의 그림자가 평소보다 길거나 기묘하면 CAM 1을 확인.',
    },
    red_eyes: {
      id: 'red_eyes', kind: 'customer', name: '붉은 눈',
      desc: '어둠 속에서 두 눈만 붉게 빛난다. 손전등을 비추면 더 선명해진다.',
      tip: '어두운 카운터 시야에서 손님의 얼굴을 살펴보라.',
    },
    floating: {
      id: 'floating', kind: 'customer', name: '바닥에 닿지 않는 발',
      desc: '구두끝과 바닥 사이에 손가락 두 마디만큼 틈이 뜬 채 둥실거린다. 그림자와 발이 떨어져 있다.',
      tip: '발과 바닥 사이의 틈을 확인.',
    },
    faceless: {
      id: 'faceless', kind: 'customer', name: '얼굴 없는 손님',
      desc: '모자 그늘이 아니라, 얼굴 전체가 하얗게 비어 있다. 눈도 입도 없다.',
      tip: '손님의 얼굴에 아무것도 없는지 보라.',
    },

    cart: {
      id: 'cart', kind: 'env', cam: 'cam1', name: '스스로 움직이는 카트',
      desc: '매장 앞에 세워 둔 카트가 아무도 없는데 제자리에서 흔들리며 조금씩 굴러간다.',
      tip: 'CAM 1 매장 앞 — 카트의 위치와 움직임.',
    },
    handprints: {
      id: 'handprints', kind: 'env', cam: 'cam1', name: '유리창의 손자국',
      desc: '매장 유리창에 사람 손자국이 겹겹이 번져 있다. 안쪽에서 바깥으로 밀어낸 모양이다.',
      tip: 'CAM 1 매장 앞 — 밝은 유리창에 찍힌 자국.',
    },
    fridge_open: {
      id: 'fridge_open', kind: 'env', cam: 'cam2', name: '열린 냉장고 문',
      desc: '냉장고 문 하나가 활짝 열려 냉기가 새어 나오고, 어둠 속에 누군가 서 있다.',
      tip: 'CAM 2 냉장고 코너 — 유리문이 닫혀 있는지.',
    },
    footprints: {
      id: 'footprints', kind: 'env', cam: 'cam2', name: '젖은 발자국',
      desc: '냉장고 앞 바닥에 물에 젖은 발자국이 카메라 쪽으로 한 걸음씩 이어져 있다.',
      tip: 'CAM 2 냉장고 코너 — 바닥의 발자국.',
    },
    backdoor: {
      id: 'backdoor', kind: 'env', cam: 'cam3', name: '반쯤 열린 창고 문',
      desc: '잠겨 있어야 할 창고 문이 열려 있고, 문틈으로 창백한 손가락이 걸려 있다.',
      tip: 'CAM 3 창고 뒤 — 안쪽 철문이 닫혀 있는지.',
    },
    boxes: {
      id: 'boxes', kind: 'env', cam: 'cam3', name: '박스 사이의 그림자',
      desc: '쌓아 둔 박스 사이에 누군가 웅크리고 있다. 무너진 박스 하나가 바닥에 굴러다닌다.',
      tip: 'CAM 3 창고 뒤 — 박스 더미 사이.',
    },
    figure: {
      id: 'figure', kind: 'env', cam: 'cam4', name: '쓰레기통 뒤의 인영',
      desc: '골목 쓰레기통 뒤로 키 큰 인영이 서 있다. 천천히, 아주 천천히 고개를 기울인다.',
      tip: 'CAM 4 골목길 — 쓰레기통 뒤편.',
    },
    wallshade: {
      id: 'wallshade', kind: 'env', cam: 'cam4', name: '담벼락의 손 그림자',
      desc: '아무도 없는 골목 담벼락에 손가락이 다섯 개인 거대한 손 그림자가 드리워져 있다. 손끝이 꿈틀거린다.',
      tip: 'CAM 4 골목길 — 왼쪽 담벼락.',
    },
  };

  const CODEX_ORDER = CUSTOMER_TYPES.concat(
    CAM_INFO.cam1.envTypes, CAM_INFO.cam2.envTypes, CAM_INFO.cam3.envTypes, CAM_INFO.cam4.envTypes
  );

  const COATS = [
    { name: '남색 야상', color: '#3f6ea8' },
    { name: '빨간 패딩', color: '#b24a4a' },
    { name: '초록 점퍼', color: '#4f8a64' },
    { name: '보라 후드', color: '#7a5aa8' },
    { name: '회색 코트', color: '#8a8f99' },
    { name: '노란 우비', color: '#c9b24a' },
    { name: '하늘색 셔츠', color: '#6fa7c4' },
    { name: '검정 패딩', color: '#3a3f4a' },
  ];

  const CUSTOMER_LINES = ['안녕하세요', '이거 계산해 주세요', '봉투 하나 주세요', '카드 될까요?', '…여기요'];
  const REPEAT_LINES = ['어서 오세요', '어서 오세요.', '어서 오세요..', '어서 오세요...'];

  const ITEMS = [
    { name: '삼각김밥', price: 1500, emoji: '🍙' },
    { name: '컵라면', price: 1700, emoji: '🍜' },
    { name: '아이스커피', price: 2100, emoji: '🧊' },
    { name: '초코우유', price: 1600, emoji: '🥛' },
    { name: '건전지 AA', price: 2900, emoji: '🔋' },
    { name: '생수 2L', price: 1100, emoji: '💧' },
    { name: '핫바', price: 2300, emoji: '🌭' },
    { name: '감자칩', price: 1900, emoji: '🥔' },
    { name: '초코바', price: 1200, emoji: '🍫' },
    { name: '꼬치어묵', price: 2000, emoji: '🍢' },
    { name: '진통제', price: 2800, emoji: '💊' },
    { name: '바나나우유', price: 1800, emoji: '🍌' },
  ];

  const ENDINGS = {
    clean: {
      id: 'clean', no: 1, tag: 'ENDING 1 / 3', name: '무사 퇴근', sub: '06:00 · 해가 뜬다', tone: 'good',
      text: '06시 정각. 유리문 너머로 아침이 번진다. 교대 직원이 문을 열고, 당신은 아무 일도 없었다는 듯 유니폼을 벗고 밖으로 나선다. 다만 오늘 밤 본 것은 누구에게도 말하지 않을 것이다.',
    },
    manager: {
      id: 'manager', no: 2, tag: 'ENDING 2 / 3', name: '야간 점장 발탁', sub: '06:00 · 본사에서 온 문자', tone: 'gold',
      text: '교대 직원이 문을 열자마자 휴대폰이 울렸다. 본사 인사팀에서 온 문자다. “어젯밤 이상 신고 기록과 매출, 모두 확인했습니다. 오늘부터 야간 점장으로 근무해 주세요.” 시급은 올랐다. 그런데… 야간 점장에게는 퇴근이라는 게 없다.',
    },
    missing: {
      id: 'missing', no: 3, tag: 'ENDING 3 / 3', name: '실종', sub: '… · 교대 직원이 발견되지 않았다', tone: 'bad',
      text: '아침 6시, 교대 직원이 문을 열었을 때 매장 안에는 아무도 없었다. 계산대 위에는 주인 없는 유니폼과, 아직 꺼지지 않은 CCTV 모니터만 남아 있었다. 마지막 영상에는 새벽 3시, 혼자 서 있는 당신의 뒷모습이 찍혀 있다.',
    },
  };

  const HOUR_LINES = [
    null,
    '새벽 1시. 가로등이 한 번 깜빡인다.',
    '새벽 2시. 냉장고 모터 소리만 들린다.',
    '새벽 3시. 가장 어두운 시간.',
    '새벽 4시. 골목에서 발소리가 들린다.',
    '새벽 5시. 곧 아침이다. 버텨라.',
  ];

  const ANOMALY_CHANCE_BY_HOUR = [0.22, 0.36, 0.46, 0.54, 0.6, 0.68];

  const DEFAULT_CFG = {
    hourSec: 45,
    hours: HOURS,
    sanity: 100,
    power: 100,
    customerWait: 17,
    firstCustomerAt: 5.5,
    customerGapMin: 17,
    customerGapMax: 23,
    envTimeout: 17,
    firstEnvAt: 12,
    envGapMin: 16,
    envGapMax: 22,
    maxActiveEnv: 2,
    spawnStopBeforeEnd: 12,
    basePowerDrain: 0.3,
    idlePowerRegen: 1.2,
    nvDrain: 1.4,
    flashDrain: 1.0,
    shutterDrain: 1.4,
    hourPowerBonus: 8,
    blackoutSanityDrain: 3.5,
    breakerPower: 35,
    scanSpeedBase: 0.62,
    scanSpeedPerHour: 0.045,
    scanZoneW: 0.22,
    scanItems: 3,
    wrongServeSanity: 25,
    wrongServeLimit: 3,
    missedEnvSanity: 15,
    missedCustSanity: 15,
    falseReportSanity: 8,
    falseAccuseSanity: 12,
    reportEnvSanity: 9,
    reportCustSanity: 7,
    serveSanity: 4,
    manager: { reports: 5, revenue: 20000, sanity: 35, wrongServe: 0 },
  };

  /* ---------- 작은 유틸 ---------- */

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

  /* mulberry32 — 시드 고정 가능한 결정론적 난수 */
  function rand(st) {
    let t = (st.rng = (st.rng + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function pick(st, arr) { return arr[Math.floor(rand(st) * arr.length) % arr.length]; }

  function emit(st, ev) { st.events.push(ev); }
  function drainEvents(st) { const e = st.events; st.events = []; return e; }

  function totalSeconds(st) { return st.cfg.hourSec * st.cfg.hours; }

  /* 자정(00:00) → 오전 6시(06:00)까지를 360분으로 펼친 시계 */
  function clockMinutes(st) {
    const total = totalSeconds(st);
    return Math.floor(clamp(st.t / total, 0, 1) * 360);
  }
  function formatMinutes(min) {
    const m = clamp(Math.round(min), 0, 360);
    const hh = Math.floor(m / 60), mm = m % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function clockString(st) { return formatMinutes(clockMinutes(st)); }

  function anomalyName(id) { return (ANOMALIES[id] && ANOMALIES[id].name) || id; }
  function viewLabel(view) {
    if (view === 'counter') return '카운터 시야';
    const c = CAM_INFO[view];
    return c ? c.short + ' ' + c.name : view;
  }

  /* ---------- 게임 생성 ---------- */

  function createGame(seed, cfgOverride) {
    const cfg = Object.assign({}, DEFAULT_CFG, cfgOverride || {});
    cfg.manager = Object.assign({}, DEFAULT_CFG.manager, (cfgOverride && cfgOverride.manager) || {});
    const s = (seed == null ? Math.floor(Math.random() * 0xffffffff) : seed) >>> 0;
    const st = {
      version: VERSION,
      cfg: cfg,
      seed: s,
      rng: s,
      t: 0,
      hour: 0,
      started: true,
      over: false,
      ending: null,
      endReason: null,
      sanity: cfg.sanity,
      power: cfg.power,
      revenue: 0,
      view: 'counter',
      nightVision: false,
      flashlight: false,
      shutter: false,
      blackout: false,
      customer: null,
      cams: { cam1: { anomaly: null }, cam2: { anomaly: null }, cam3: { anomaly: null }, cam4: { anomaly: null } },
      scan: null,
      nextCustomerAt: cfg.firstCustomerAt,
      nextEnvAt: cfg.firstEnvAt,
      custCount: 0,
      envCount: 0,
      anomalyStreak: 0,
      lastCustType: null,
      events: [],
      stats: {
        customers: 0,
        anomaliesSeen: 0,
        served: 0,
        wrongServe: 0,
        reportsCorrect: 0,
        reportsWrong: 0,
        missedEnv: 0,
        missedCustAnom: 0,
        missedNormal: 0,
        custRepelled: 0,
        envReported: 0,
        falseAccuse: 0,
      },
      codexRun: {},
    };
    return st;
  }

  function startGame(st) {
    if (st.started) return st;
    st.started = true;
    emit(st, { type: 'start' });
    return st;
  }

  /* ---------- 스폰 ---------- */

  function spawnCustomer(st) {
    const cfg = st.cfg;
    st.custCount++;
    const hour = clamp(st.hour, 0, ANOMALY_CHANCE_BY_HOUR.length - 1);
    let chance = ANOMALY_CHANCE_BY_HOUR[hour];
    let isAnomaly = rand(st) < chance;
    if (st.custCount === 1) isAnomaly = false;          // 첫 손님은 항상 평범 (튜토리얼)
    if (st.anomalyStreak >= 2) isAnomaly = false;        // 이상 손님 3연속 방지
    let typeId = null;
    if (isAnomaly) {
      const pool = CUSTOMER_TYPES.filter(function (t) { return t !== st.lastCustType; });
      typeId = pick(st, pool);
      st.anomalyStreak++;
      st.lastCustType = typeId;
      st.stats.anomaliesSeen++;
    } else {
      st.anomalyStreak = 0;
    }
    const look = {
      coat: Math.floor(rand(st) * COATS.length) % COATS.length,
      hair: Math.floor(rand(st) * 3) % 3,
      hat: rand(st) < 0.35,
      bag: rand(st) < 0.5,
      height: 0.93 + rand(st) * 0.14,
      line: CUSTOMER_LINES[Math.floor(rand(st) * CUSTOMER_LINES.length) % CUSTOMER_LINES.length],
    };
    st.customer = {
      id: st.custCount,
      anomalyType: typeId,
      look: look,
      waitLeft: cfg.customerWait,
      maxWait: cfg.customerWait,
      arrivedAt: st.t,
    };
    st.stats.customers++;
    emit(st, { type: 'customerArrive', anomaly: !!typeId, look: look, id: st.custCount });
  }

  function spawnEnv(st) {
    const free = CAMS.filter(function (c) { return !st.cams[c].anomaly; });
    if (!free.length) return false;
    const cam = pick(st, free);
    const typeId = pick(st, CAM_INFO[cam].envTypes);
    st.cams[cam].anomaly = {
      typeId: typeId,
      cam: cam,
      timeLeft: st.cfg.envTimeout,
      maxTime: st.cfg.envTimeout,
      born: st.t,
    };
    st.envCount++;
    st.stats.anomaliesSeen++;
    emit(st, { type: 'envAppear', cam: cam, typeId: typeId });
    return true;
  }

  /* ---------- 전력·정전 ---------- */

  function enterBlackout(st) {
    if (st.blackout) return;
    st.blackout = true;
    st.power = 0;
    st.nightVision = false;
    st.flashlight = false;
    st.shutter = false;
    if (st.scan) {
      st.scan = null;
      emit(st, { type: 'scanAbort' });
    }
    emit(st, { type: 'blackout' });
    emit(st, { type: 'toast', tone: 'bad', text: '정전! 매장이 암전됐다. ⚡ 차단기를 올려야 한다.' });
  }

  function resetBreaker(st) {
    if (st.over) return { ok: false, msg: '이미 근무가 끝났다.' };
    if (!st.blackout) return { ok: false, msg: '지금은 전력이 정상이다.' };
    st.blackout = false;
    st.power = st.cfg.breakerPower;
    emit(st, { type: 'breaker' });
    emit(st, { type: 'toast', tone: 'info', text: '누전차단기를 올렸다. 전력이 돌아온다.' });
    return { ok: true };
  }

  /* ---------- 시야·장치 ---------- */

  function isValidView(view) { return VIEWS.indexOf(view) !== -1; }

  function setView(st, view) {
    if (st.over) return { ok: false };
    if (!isValidView(view)) return { ok: false, msg: '없는 채널이다.' };
    if (st.scan && view !== 'counter') return { ok: false, msg: '계산 중에는 자리를 비울 수 없다.', silent: true };
    if (st.view === view) return { ok: true, same: true };
    st.view = view;
    if (view === 'counter' && st.nightVision) {
      st.nightVision = false;
      emit(st, { type: 'nv', on: false });
    }
    if (view !== 'counter' && st.flashlight) {
      st.flashlight = false;
      emit(st, { type: 'flash', on: false });
    }
    emit(st, { type: 'view', view: view });
    return { ok: true };
  }

  function toggleNightVision(st) {
    if (st.over) return { ok: false };
    if (st.view === 'counter') return { ok: false, msg: '야간투시는 CCTV 채널에서만 켤 수 있다.' };
    if (st.blackout) return { ok: false, msg: '정전 중에는 모니터가 꺼져 있다.' };
    st.nightVision = !st.nightVision;
    emit(st, { type: 'nv', on: st.nightVision });
    return { ok: true, on: st.nightVision };
  }

  function toggleFlashlight(st) {
    if (st.over) return { ok: false };
    if (st.view !== 'counter') return { ok: false, msg: '손전등은 카운터 시야에서만 쓴다.' };
    if (st.blackout) return { ok: false, msg: '정전이다. 차단기를 먼저 올려라.' };
    st.flashlight = !st.flashlight;
    emit(st, { type: 'flash', on: st.flashlight });
    return { ok: true, on: st.flashlight };
  }

  function toggleShutter(st) {
    if (st.over) return { ok: false };
    if (st.blackout) return { ok: false, msg: '정전 중에는 셔터가 움직이지 않는다.' };
    st.shutter = !st.shutter;
    emit(st, { type: 'shutter', locked: st.shutter });
    return { ok: true, locked: st.shutter };
  }

  /* ---------- 손님 응대 · 스캔 ---------- */

  function makeScan(st) {
    const cfg = st.cfg;
    const n = cfg.scanItems;
    const items = [];
    const used = {};
    for (let i = 0; i < n; i++) {
      let it = pick(st, ITEMS);
      let guard = 0;
      while (used[it.name] && guard++ < 20) it = pick(st, ITEMS);
      used[it.name] = true;
      items.push({ name: it.name, price: it.price, emoji: it.emoji });
    }
    const zones = items.map(function () {
      return 0.15 + rand(st) * (0.85 - cfg.scanZoneW - 0.15);
    });
    return {
      items: items,
      idx: 0,
      cursor: 0,
      dir: 1,
      speed: cfg.scanSpeedBase + st.hour * cfg.scanSpeedPerHour,
      zoneW: cfg.scanZoneW,
      zones: zones,
      hits: items.map(function () { return null; }),
    };
  }

  function startServe(st) {
    if (st.over) return { ok: false };
    if (st.scan) return { ok: false, msg: '이미 계산 중이다.' };
    if (st.blackout) return { ok: false, msg: '정전이다. 계산기가 켜지지 않는다. ⚡ 차단기를 먼저 올려라.' };
    if (!st.customer) return { ok: false, msg: '지금은 손님이 없다.' };
    if (st.shutter) return { ok: false, msg: '셔터가 잠겨 있어 손님이 들어오지 못한다.' };
    const c = st.customer;
    if (c.anomalyType) {
      const typeId = c.anomalyType;
      st.stats.wrongServe++;
      st.sanity = clamp(st.sanity - st.cfg.wrongServeSanity, 0, 100);
      st.customer = null;
      emit(st, { type: 'wrongServe', typeId: typeId });
      emit(st, {
        type: 'toast', tone: 'bad',
        text: '손님을 안으로 들였다… 그 순간 계산대 불빛이 꺼졌다. 「' + anomalyName(typeId) + '」였다.',
      });
      if (st.sanity <= 0) {
        st.sanity = 0;
        endGame(st, 'missing', 'sanity');
      } else if (st.stats.wrongServe >= st.cfg.wrongServeLimit) {
        endGame(st, 'missing', 'served');
      }
      return { ok: true, wrong: true };
    }
    st.scan = makeScan(st);
    emit(st, { type: 'scanStart' });
    return { ok: true, scan: true };
  }

  function scanPress(st) {
    if (st.over || !st.scan) return { ok: false };
    const s = st.scan;
    const idx = s.idx;
    const zoneStart = s.zones[idx];
    const hit = s.cursor >= zoneStart && s.cursor <= zoneStart + s.zoneW;
    const item = s.items[idx];
    s.hits[idx] = hit;
    if (hit) {
      st.revenue += item.price;
      emit(st, { type: 'scanHit', idx: idx, name: item.name, price: item.price });
    } else {
      emit(st, { type: 'scanMiss', idx: idx, name: item.name });
    }
    s.idx++;
    if (s.idx >= s.items.length) {
      let earned = 0;
      for (let i = 0; i < s.items.length; i++) if (s.hits[i]) earned += s.items[i].price;
      const hits = s.hits.map(Boolean);
      st.scan = null;
      st.customer = null;
      st.stats.served++;
      st.sanity = clamp(st.sanity + st.cfg.serveSanity, 0, 100);
      emit(st, { type: 'scanEnd', hits: hits, earned: earned });
    } else {
      s.cursor = 0;
      s.dir = 1;
    }
    return { ok: true, hit: hit, idx: idx };
  }

  /* ---------- 이상 신고 ---------- */

  function unlockCodex(st, id) {
    if (!ANOMALIES[id]) return;
    if (!st.codexRun[id]) {
      st.codexRun[id] = true;
      emit(st, { type: 'codex', id: id });
    }
  }

  function applySanityLoss(st, amount) {
    st.sanity = clamp(st.sanity - amount, 0, 100);
    if (st.sanity <= 0 && !st.over) {
      st.sanity = 0;
      endGame(st, 'missing', 'sanity');
      return true;
    }
    return false;
  }

  function reportAnomaly(st) {
    if (st.over) return { ok: false };
    if (st.scan) return { ok: false, msg: '계산 중에는 신고할 수 없다.' };
    const cfg = st.cfg;

    if (st.view === 'counter') {
      const c = st.customer;
      if (!c) return { ok: false, msg: '카운터 시야에는 신고할 대상이 없다.' };
      if (!c.anomalyType) {
        /* 평범한 손님을 이상하다고 신고 → 오신고 */
        st.stats.reportsWrong++;
        st.stats.falseAccuse++;
        st.customer = null;
        emit(st, { type: 'falseReport', where: 'customer', typeId: null });
        emit(st, { type: 'toast', tone: 'bad', text: '평범한 손님이었다. 손님이 기분 나빠 돌아갔다…' });
        applySanityLoss(st, cfg.falseAccuseSanity);
        return { ok: true, correct: false };
      }
      if (!st.shutter) {
        emit(st, { type: 'needShutter' });
        return { ok: false, msg: '먼저 셔터를 잠가라! 이상 손님이 들어오면 끝이다.' };
      }
      const typeId = c.anomalyType;
      st.customer = null;
      st.stats.reportsCorrect++;
      st.stats.custRepelled++;
      st.sanity = clamp(st.sanity + cfg.reportCustSanity, 0, 100);
      st.shutter = false;
      unlockCodex(st, typeId);
      emit(st, { type: 'custRepelled', typeId: typeId });
      emit(st, { type: 'shutter', locked: false, auto: true });
      emit(st, { type: 'toast', tone: 'good', text: '이상 손님을 쫓아냈다 — 「' + anomalyName(typeId) + '」' });
      return { ok: true, correct: true };
    }

    /* CCTV 채널 */
    const cam = st.view;
    const a = st.cams[cam] && st.cams[cam].anomaly;
    if (!a) {
      st.stats.reportsWrong++;
      emit(st, { type: 'falseReport', where: cam, typeId: null });
      emit(st, { type: 'toast', tone: 'bad', text: '이 채널에는 이상이 없다. 헛신고였다.' });
      applySanityLoss(st, cfg.falseReportSanity);
      return { ok: true, correct: false };
    }
    const typeId = a.typeId;
    st.cams[cam].anomaly = null;
    st.stats.reportsCorrect++;
    st.stats.envReported++;
    st.sanity = clamp(st.sanity + cfg.reportEnvSanity, 0, 100);
    unlockCodex(st, typeId);
    emit(st, { type: 'envReported', cam: cam, typeId: typeId });
    emit(st, { type: 'toast', tone: 'good', text: '이상 현상을 신고했다 — 「' + anomalyName(typeId) + '」' });
    return { ok: true, correct: true };
  }

  /* ---------- 종료 ---------- */

  function managerCheck(st) {
    const m = st.cfg.manager;
    return {
      reports: { have: st.stats.reportsCorrect, need: m.reports, ok: st.stats.reportsCorrect >= m.reports },
      revenue: { have: st.revenue, need: m.revenue, ok: st.revenue >= m.revenue },
      sanity: { have: Math.round(st.sanity), need: m.sanity, ok: st.sanity >= m.sanity },
      wrongServe: { have: st.stats.wrongServe, need: m.wrongServe, ok: st.stats.wrongServe <= m.wrongServe },
    };
  }

  function endGame(st, ending, reason) {
    if (st.over) return;
    st.over = true;
    st.ending = ending;
    st.endReason = reason || '';
    st.scan = null;
    st.customer = null;
    st.nightVision = false;
    st.flashlight = false;
    emit(st, { type: 'ending', ending: ending, reason: st.endReason });
  }

  /* ---------- 메인 스텝 ---------- */

  function step(st, dt) {
    if (!st.started || st.over) return st.events;
    if (!(dt > 0)) return st.events;
    if (dt > 0.25) dt = 0.25;
    const cfg = st.cfg;
    const total = totalSeconds(st);

    st.t += dt;

    /* 매시 정각: 비상 전원 보충 + 시간 안내 */
    const nh = Math.min(cfg.hours - 1, Math.floor(st.t / cfg.hourSec));
    while (st.hour < nh) {
      st.hour++;
      st.power = clamp(st.power + cfg.hourPowerBonus, 0, 100);
      emit(st, { type: 'hour', hour: st.hour, line: HOUR_LINES[st.hour] || '', clock: clockString(st) });
    }

    /* 전력 */
    if (!st.blackout) {
      let drain = cfg.basePowerDrain;
      const anyDevice = st.nightVision || st.flashlight || st.shutter;
      if (anyDevice) {
        if (st.nightVision) drain += cfg.nvDrain;
        if (st.flashlight) drain += cfg.flashDrain;
        if (st.shutter) drain += cfg.shutterDrain;
      } else {
        drain -= cfg.idlePowerRegen;
      }
      st.power = clamp(st.power - drain * dt, 0, 100);
      if (st.power <= 0) enterBlackout(st);
    } else {
      st.sanity -= cfg.blackoutSanityDrain * dt;
    }

    /* 스캔 커서 */
    if (st.scan) {
      const s = st.scan;
      s.cursor += s.dir * s.speed * dt;
      if (s.cursor >= 1) { s.cursor = 1; s.dir = -1; }
      if (s.cursor <= 0) { s.cursor = 0; s.dir = 1; }
    }

    /* CCTV 이상 현상 타이머 */
    for (let i = 0; i < CAMS.length; i++) {
      const cam = CAMS[i];
      const a = st.cams[cam].anomaly;
      if (!a) continue;
      a.timeLeft -= dt;
      if (a.timeLeft <= 0) {
        st.cams[cam].anomaly = null;
        st.stats.missedEnv++;
        emit(st, { type: 'envMissed', cam: cam, typeId: a.typeId });
        emit(st, { type: 'toast', tone: 'bad', text: '이상 현상 하나를 놓쳤다… 신고 시한이 지났다.' });
        st.sanity -= cfg.missedEnvSanity;
        if (st.sanity <= 0) {
          st.sanity = 0;
          endGame(st, 'missing', 'sanity');
          return st.events;
        }
      }
    }

    /* 손님 대기 타이머 (계산 중에는 멈춘다) */
    if (st.customer && !st.scan) {
      const c = st.customer;
      c.waitLeft -= dt;
      if (c.waitLeft <= 0) {
        if (c.anomalyType) {
          st.stats.missedCustAnom++;
          emit(st, { type: 'custMissed', anomaly: true, typeId: c.anomalyType });
          emit(st, { type: 'toast', tone: 'bad', text: '문 앞의 손님이 소리 없이 사라졌다…' });
          st.customer = null;
          st.sanity -= cfg.missedCustSanity;
          if (st.sanity <= 0) {
            st.sanity = 0;
            endGame(st, 'missing', 'sanity');
            return st.events;
          }
        } else {
          st.stats.missedNormal++;
          emit(st, { type: 'custMissed', anomaly: false });
          emit(st, { type: 'toast', tone: 'info', text: '손님이 기다리다 그냥 돌아갔다.' });
          st.customer = null;
        }
      }
    }

    /* 정전 정신력 소진 체크 */
    if (st.sanity <= 0) {
      st.sanity = 0;
      endGame(st, 'missing', 'sanity');
      return st.events;
    }

    /* 스폰 */
    if (st.t < total - cfg.spawnStopBeforeEnd) {
      if (st.t >= st.nextCustomerAt) {
        if (!st.customer && !st.scan) {
          spawnCustomer(st);
          st.nextCustomerAt = st.t + cfg.customerGapMin + rand(st) * (cfg.customerGapMax - cfg.customerGapMin);
        } else {
          st.nextCustomerAt = st.t + 2; // 자리가 비면 2초 뒤로 미룸
        }
      }
      if (st.t >= st.nextEnvAt) {
        const active = CAMS.filter(function (c) { return st.cams[c].anomaly; }).length;
        if (active < cfg.maxActiveEnv) {
          spawnEnv(st);
          st.nextEnvAt = st.t + cfg.envGapMin + rand(st) * (cfg.envGapMax - cfg.envGapMin);
        } else {
          st.nextEnvAt = st.t + 2;
        }
      }
    }

    /* 06:00 도달 */
    if (st.t >= total) {
      st.t = total;
      if (!st.over) {
        const m = managerCheck(st);
        const qualifies = m.reports.ok && m.revenue.ok && m.sanity.ok && m.wrongServe.ok;
        endGame(st, qualifies ? 'manager' : 'clean', 'time');
      }
    }
    return st.events;
  }

  function summary(st) {
    const codexUnlocked = CODEX_ORDER.filter(function (id) { return !!st.codexRun[id]; });
    return {
      ending: st.ending,
      endReason: st.endReason,
      codexUnlocked: codexUnlocked,
      codexCount: codexUnlocked.length,
      codexTotal: CODEX_ORDER.length,
      manager: managerCheck(st),
      clock: clockString(st),
      revenue: st.revenue,
      sanity: Math.max(0, Math.round(st.sanity)),
      stats: st.stats,
    };
  }

  return {
    VERSION: VERSION,
    HOURS: HOURS,
    CAMS: CAMS,
    VIEWS: VIEWS,
    CAM_INFO: CAM_INFO,
    CUSTOMER_TYPES: CUSTOMER_TYPES,
    ANOMALIES: ANOMALIES,
    CODEX_ORDER: CODEX_ORDER,
    COATS: COATS,
    CUSTOMER_LINES: CUSTOMER_LINES,
    REPEAT_LINES: REPEAT_LINES,
    ITEMS: ITEMS,
    ENDINGS: ENDINGS,
    HOUR_LINES: HOUR_LINES,
    DEFAULT_CFG: DEFAULT_CFG,

    createGame: createGame,
    startGame: startGame,
    step: step,
    drainEvents: drainEvents,

    setView: setView,
    toggleNightVision: toggleNightVision,
    toggleFlashlight: toggleFlashlight,
    toggleShutter: toggleShutter,
    resetBreaker: resetBreaker,

    startServe: startServe,
    scanPress: scanPress,
    reportAnomaly: reportAnomaly,

    clockMinutes: clockMinutes,
    formatMinutes: formatMinutes,
    clockString: clockString,
    totalSeconds: totalSeconds,
    anomalyName: anomalyName,
    viewLabel: viewLabel,
    managerCheck: managerCheck,
    summary: summary,
    spawnCustomer: spawnCustomer,
    spawnEnv: spawnEnv,
    rand: rand,
    clamp: clamp,
  };
});
