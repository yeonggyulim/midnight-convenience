/* 새벽 3시의 편의점 — 앱 글루: DOM UI, 입력, Web Audio, 루프, 저장소 */
(function () {
  'use strict';

  const E = window.MCEngine;
  const R = window.MCRender;
  const $ = function (id) { return document.getElementById(id); };
  const qsa = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  const LS_CODEX = 'mc_codex_v1';
  const LS_BEST = 'mc_best_v1';
  const LS_MUTE = 'mc_mute_v1';

  const params = new URLSearchParams(window.location.search);
  const fixedSeed = params.has('seed') ? (parseInt(params.get('seed'), 10) >>> 0) : null;
  let speed = params.has('speed') ? Math.max(0.25, Math.min(60, parseFloat(params.get('speed')) || 1)) : 1;

  /* ---------------- 저장소 ---------------- */
  function loadJSON(key, fallback) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch (e) { return fallback; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 사생활 보호 모드 등 */ }
  }
  const savedCodex = (function () {
    const arr = loadJSON(LS_CODEX, []);
    const map = {};
    if (Array.isArray(arr)) arr.forEach(function (id) { if (E.ANOMALIES[id]) map[id] = true; });
    return map;
  })();
  let savedBest = loadJSON(LS_BEST, null);
  if (savedBest && !E.ENDINGS[savedBest.ending]) savedBest = null;
  let muted = false;
  try { muted = localStorage.getItem(LS_MUTE) === '1'; } catch (e) { /* ignore */ }

  /* ---------------- DOM ---------------- */
  const el = {
    hud: $('hud'), clock: $('clock'), sanityMeter: $('sanityMeter'), sanityFill: $('sanityFill'), sanityVal: $('sanityVal'),
    powerMeter: $('powerMeter'), powerFill: $('powerFill'), powerVal: $('powerVal'), revVal: $('revVal'), reportVal: $('reportVal'),
    btnMute: $('btnMute'),
    viewWrap: $('viewWrap'), view: $('view'), camLabel: $('camLabel'), camName: $('camName'), recBadge: $('recBadge'), recDot: $('recDot'), camTime: $('camTime'),
    waitBox: $('waitBox'), waitWho: $('waitWho'), waitFill: $('waitFill'), waitSec: $('waitSec'), flashFx: $('flashFx'), toast: $('toast'),
    scanPanel: $('scanPanel'), scanStep: $('scanStep'), scanEmoji: $('scanEmoji'), scanName: $('scanName'), scanPrice: $('scanPrice'),
    scanBar: $('scanBar'), scanZone: $('scanZone'), scanCursor: $('scanCursor'), btnScan: $('btnScan'),
    tabs: $('tabs'), tabButtons: null, thumbs: null,
    btnNV: $('btnNV'), btnFlash: $('btnFlash'), btnShutter: $('btnShutter'), hintLine: $('hintLine'), actions: $('actions'),
    btnServe: $('btnServe'), btnReport: $('btnReport'), btnBreaker: $('btnBreaker'), log: $('log'),
    startScreen: $('startScreen'), bestLine: $('bestLine'), btnStart: $('btnStart'), btnOpenCodex: $('btnOpenCodex'), startCodexCount: $('startCodexCount'),
    btnOpenRules: $('btnOpenRules'), rulesBox: $('rulesBox'),
    endScreen: $('endScreen'), endTag: $('endTag'), endTitle: $('endTitle'), endSub: $('endSub'), endText: $('endText'),
    endStats: $('endStats'), endManager: $('endManager'), endCodex: $('endCodex'), btnRetry: $('btnRetry'), btnEndCodex: $('btnEndCodex'), btnHome: $('btnHome'),
    codexScreen: $('codexScreen'), codexCount: $('codexCount'), codexGrid: $('codexGrid'), btnCloseCodex: $('btnCloseCodex')
  };
  el.tabButtons = qsa('.tab', el.tabs);
  el.thumbs = qsa('.thumb', el.tabs).map(function (c) { return { canvas: c, cam: c.dataset.cam }; });

  /* ---------------- Web Audio (절차적 효과음) ---------------- */
  const audio = (function () {
    let ctx = null, master = null, started = false, noiseBuf = null;

    function ensure() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.85;
      master.connect(ctx.destination);
      return ctx;
    }
    function resume() {
      const c = ensure();
      if (c && c.state === 'suspended') { try { c.resume(); } catch (e) { /* ignore */ } }
    }
    function setMuted(m) {
      if (master && ctx) {
        try { master.gain.setTargetAtTime(m ? 0 : 0.85, ctx.currentTime, 0.03); } catch (e) { master.gain.value = m ? 0 : 0.85; }
      }
    }
    function getNoise() {
      if (noiseBuf) return noiseBuf;
      const c = ensure();
      if (!c) return null;
      const len = Math.floor(c.sampleRate * 1.5);
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return noiseBuf;
    }
    function tone(freq, dur, type, vol, opt) {
      const c = ensure();
      if (!c || muted || c.state === 'closed') return;
      opt = opt || {};
      const t0 = c.currentTime + (opt.delay || 0);
      const o = c.createOscillator();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (opt.to) o.frequency.exponentialRampToValueAtTime(Math.max(20, opt.to), t0 + dur);
      const g = c.createGain();
      const v = Math.max(0.0002, vol || 0.12);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + Math.min(0.02, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      if (opt.lp) {
        const f = c.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = opt.lp;
        o.connect(f);
        f.connect(g);
      } else {
        o.connect(g);
      }
      g.connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.06);
    }
    function noise(dur, vol, ftype, freq, opt) {
      const c = ensure();
      if (!c || muted || c.state === 'closed') return;
      opt = opt || {};
      const buf = getNoise();
      if (!buf) return;
      const t0 = c.currentTime + (opt.delay || 0);
      const src = c.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const f = c.createBiquadFilter();
      f.type = ftype || 'bandpass';
      f.frequency.setValueAtTime(Math.max(30, freq || 800), t0);
      if (opt.to) f.frequency.exponentialRampToValueAtTime(Math.max(30, opt.to), t0 + dur);
      f.Q.value = opt.q || 0.8;
      const g = c.createGain();
      const v = Math.max(0.0002, vol || 0.12);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(v, t0 + Math.min(opt.attack || 0.02, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.05);
    }
    function startAmbient() {
      const c = ensure();
      if (!c || started) return;
      started = true;
      // 낮은 드론 (편의점 냉장고·모니터 소음)
      const g = c.createGain();
      g.gain.value = 0.055;
      g.connect(master);
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 190;
      f.connect(g);
      const o1 = c.createOscillator(); o1.type = 'triangle'; o1.frequency.value = 55; o1.connect(f); o1.start();
      const o2 = c.createOscillator(); o2.type = 'sine'; o2.frequency.value = 55.7; o2.connect(f); o2.start();
      const o3 = c.createOscillator(); o3.type = 'sine'; o3.frequency.value = 82.4;
      const g3 = c.createGain(); g3.gain.value = 0.25; o3.connect(g3); g3.connect(f); o3.start();
      const lfo = c.createOscillator(); lfo.frequency.value = 0.08;
      const lg = c.createGain(); lg.gain.value = 0.02; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      const buf = getNoise();
      if (buf) {
        const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
        const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 420; nf.Q.value = 0.5;
        const ng = c.createGain(); ng.gain.value = 0.026; src.connect(nf); nf.connect(ng); ng.connect(master); src.start();
      }
    }
    const sfx = {
      start: function () { tone(392, 0.5, 'triangle', 0.13, { to: 261 }); noise(0.6, 0.07, 'lowpass', 300); },
      doorBell: function () { tone(1318, 0.45, 'sine', 0.18); tone(1046, 0.6, 'sine', 0.15, { delay: 0.17 }); },
      whisper: function () { noise(0.9, 0.09, 'bandpass', 1900, { q: 2.5, attack: 0.3 }); tone(196, 0.8, 'sine', 0.045, { to: 174, lp: 420 }); },
      scanOpen: function () { tone(880, 0.06, 'square', 0.055); noise(0.04, 0.05, 'highpass', 2400); },
      beep: function () { tone(1480, 0.07, 'square', 0.065); },
      buzz: function () { tone(150, 0.2, 'sawtooth', 0.085, { to: 96, lp: 600 }); },
      scanDone: function () { tone(1046, 0.09, 'triangle', 0.11); tone(1318, 0.14, 'triangle', 0.11, { delay: 0.09 }); },
      switch: function () { noise(0.035, 0.07, 'highpass', 2800); },
      shutter: function () { noise(0.5, 0.18, 'bandpass', 700, { to: 260, q: 1.2 }); tone(68, 0.5, 'square', 0.11, { lp: 220 }); },
      success: function () { tone(659, 0.14, 'triangle', 0.13); tone(880, 0.2, 'triangle', 0.13, { delay: 0.11 }); tone(1046, 0.26, 'triangle', 0.1, { delay: 0.22 }); },
      wrong: function () { tone(165, 0.3, 'sawtooth', 0.11, { to: 110, lp: 700 }); tone(123, 0.42, 'sawtooth', 0.1, { delay: 0.14, to: 82, lp: 600 }); noise(0.3, 0.1, 'lowpass', 400); },
      missed: function () { tone(98, 0.7, 'sine', 0.18, { to: 49, lp: 300 }); noise(0.5, 0.09, 'lowpass', 260); },
      hour: function () { tone(523, 0.7, 'sine', 0.1); tone(784, 0.9, 'sine', 0.065, { delay: 0.28 }); },
      blackout: function () { noise(0.7, 0.2, 'lowpass', 500, { to: 90 }); tone(60, 0.9, 'sine', 0.2, { to: 30 }); },
      breaker: function () { noise(0.09, 0.18, 'highpass', 1600); tone(110, 0.22, 'square', 0.12, { lp: 500 }); },
      heartbeat: function () { tone(58, 0.1, 'sine', 0.26); tone(50, 0.12, 'sine', 0.2, { delay: 0.15 }); },
      ending: function (kind) {
        if (kind === 'manager') {
          tone(392, 0.5, 'triangle', 0.11); tone(523, 0.5, 'triangle', 0.11, { delay: 0.16 });
          tone(659, 0.6, 'triangle', 0.11, { delay: 0.32 }); tone(784, 0.9, 'triangle', 0.11, { delay: 0.48 });
        } else if (kind === 'missing') {
          tone(110, 1.4, 'sawtooth', 0.1, { to: 62, lp: 420 }); tone(104, 1.4, 'sawtooth', 0.085, { to: 55, delay: 0.1, lp: 380 });
          noise(1.6, 0.09, 'lowpass', 240, { attack: 0.5 });
        } else {
          tone(262, 0.7, 'triangle', 0.11); tone(330, 0.7, 'triangle', 0.09, { delay: 0.14 }); tone(392, 0.9, 'triangle', 0.09, { delay: 0.28 });
        }
      }
    };
    return { resume: resume, setMuted: setMuted, startAmbient: startAmbient, sfx: sfx };
  })();

  /* ---------------- 상태 ---------------- */
  let game = null;
  let running = false;
  let endShown = false;
  let endTimer = null;
  let toastTimer = null;
  let bannerTimer = null;
  let bannerEl = null;
  let lowSanityAt = 0;
  let paused = false;
  let lastRepLabel = '';
  let lastHintKey = '';
  let lastViewRender = 0;
  let lastThumbRender = 0;
  let lastTick = 0;

  function fmt(n) { return Number(n || 0).toLocaleString('ko-KR'); }

  function newSeed() {
    if (fixedSeed != null) return fixedSeed;
    return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
  }
  function newPreview() {
    return E.createGame(newSeed());
  }

  /* ---------------- UI 피드백 ---------------- */
  function toast(text, tone, ms) {
    el.toast.textContent = text;
    el.toast.className = 'show ' + (tone || 'info');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.className = (tone || 'info'); }, ms || 2400);
  }
  function warnToast(msg) { audio.sfx.buzz(); toast(msg, 'warn', 1900); }

  function flash(kind) {
    el.flashFx.className = '';
    void el.flashFx.offsetWidth;
    el.flashFx.className = kind;
    setTimeout(function () { if (el.flashFx.className === kind) el.flashFx.className = ''; }, 540);
  }
  function shake() {
    el.viewWrap.classList.remove('shake');
    void el.viewWrap.offsetWidth;
    el.viewWrap.classList.add('shake');
    setTimeout(function () { el.viewWrap.classList.remove('shake'); }, 430);
  }
  function showBanner(timeText, line) {
    hideBanner();
    bannerEl = document.createElement('div');
    bannerEl.className = 'hour-banner';
    const b = document.createElement('b');
    b.textContent = timeText;
    const sp = document.createElement('span');
    sp.textContent = line || '';
    bannerEl.appendChild(b);
    bannerEl.appendChild(sp);
    el.viewWrap.appendChild(bannerEl);
    bannerTimer = setTimeout(hideBanner, 2750);
  }
  function hideBanner() {
    clearTimeout(bannerTimer);
    if (bannerEl && bannerEl.parentNode) bannerEl.parentNode.removeChild(bannerEl);
    bannerEl = null;
  }
  function logLine(html, tone) {
    const div = document.createElement('div');
    div.className = 'log-line' + (tone ? ' ' + tone : '');
    div.innerHTML = html;
    el.log.insertBefore(div, el.log.firstChild);
    while (el.log.children.length > 24) el.log.removeChild(el.log.lastChild);
  }
  function glitchTabs() {
    qsa('.tab.cam', el.tabs).forEach(function (b) { b.classList.add('glitch'); });
    setTimeout(function () { qsa('.tab.cam', el.tabs).forEach(function (b) { b.classList.remove('glitch'); }); }, 620);
  }

  /* ---------------- 이벤트 처리 ---------------- */
  function handleEvent(ev) {
    switch (ev.type) {
      case 'customerArrive':
        audio.sfx.doorBell();
        logLine('🔔 <b>손님</b>이 들어오려 한다. 카운터에서 확인하자.', 'info');
        toast('🔔 손님이 왔다 — 카운터 시야에서 확인하라', 'info', 1900);
        break;
      case 'envAppear':
        audio.sfx.whisper();
        glitchTabs();
        logLine('📺 CCTV 화면이 잠깐 일그러졌다…', 'warn');
        break;
      case 'envMissed':
        audio.sfx.missed();
        flash('bad'); shake();
        logLine('💀 <b>' + E.CAM_INFO[ev.cam].short + '</b> 이상 현상을 놓쳤다 — 정신력 −15', 'bad');
        break;
      case 'envReported':
        audio.sfx.success(); flash('good');
        logLine('✅ <b>' + E.CAM_INFO[ev.cam].short + '</b> 이상 현상 신고 — 「' + E.anomalyName(ev.typeId) + '」', 'good');
        break;
      case 'custRepelled':
        audio.sfx.success(); flash('good');
        logLine('✅ 이상 손님을 쫓아냈다 — 「' + E.anomalyName(ev.typeId) + '」', 'good');
        break;
      case 'wrongServe':
        audio.sfx.wrong(); flash('bad'); shake();
        logLine('💀 이상 손님을 계산대로 들였다 — 정신력 −25', 'bad');
        break;
      case 'falseReport':
        audio.sfx.wrong(); flash('bad'); shake();
        logLine(ev.where === 'customer' ? '❌ 평범한 손님을 신고했다 — 정신력 −12' : '❌ 헛신고를 했다 — 정신력 −8', 'bad');
        break;
      case 'custMissed':
        audio.sfx.missed();
        if (ev.anomaly) { flash('bad'); logLine('💀 이상 손님을 놓쳤다 — 정신력 −15', 'bad'); }
        else logLine('🚶 손님이 기다리다 그냥 돌아갔다.', 'warn');
        break;
      case 'scanStart':
        audio.sfx.scanOpen();
        el.scanPanel.hidden = false;
        el.scanBar.classList.remove('missflash', 'hitflash');
        clearTimeout(toastTimer);
        el.toast.className = 'info';
        break;
      case 'scanHit':
        audio.sfx.beep();
        el.scanBar.classList.remove('missflash');
        el.scanBar.classList.add('hitflash');
        setTimeout(function () { el.scanBar.classList.remove('hitflash'); }, 200);
        logLine('삑! <b>' + ev.name + '</b> ₩' + fmt(ev.price) + ' 적립', 'good');
        break;
      case 'scanMiss':
        audio.sfx.buzz();
        el.scanBar.classList.add('missflash');
        setTimeout(function () { el.scanBar.classList.remove('missflash'); }, 260);
        logLine('삐- <b>' + ev.name + '</b> 인식 실패', 'warn');
        break;
      case 'scanEnd':
        audio.sfx.scanDone();
        el.scanPanel.hidden = true;
        if (ev.earned > 0) {
          toast('계산 완료 — ₩' + fmt(ev.earned) + ' 매출 적립 · 정신력 +4', 'good', 2200);
          logLine('🧾 계산 완료 — ₩' + fmt(ev.earned) + ' 적립', 'good');
        } else {
          toast('계산 완료 — 인식된 상품이 없다… 정신력 +4', 'warn', 2200);
          logLine('🧾 계산 완료 — 적립 없음', 'warn');
        }
        break;
      case 'scanAbort':
        audio.sfx.buzz();
        el.scanPanel.hidden = true;
        logLine('⚡ 정전으로 계산이 중단됐다.', 'bad');
        break;
      case 'needShutter':
        audio.sfx.buzz();
        break;
      case 'toast':
        toast(ev.text, ev.tone || 'info', 2500);
        break;
      case 'codex':
        savedCodex[ev.id] = true;
        saveJSON(LS_CODEX, Object.keys(savedCodex));
        updateStartInfo();
        logLine('📖 도감 등록 — 「' + E.anomalyName(ev.id) + '」', 'good');
        break;
      case 'view':
        audio.sfx.switch();
        break;
      case 'nv':
      case 'flash':
        audio.sfx.switch();
        break;
      case 'shutter':
        audio.sfx.shutter();
        if (ev.locked) logLine('🚪 셔터를 잠갔다. (전력 소모 증가)', 'warn');
        else if (!ev.auto) logLine('🚪 셔터를 열었다.', 'info');
        break;
      case 'hour':
        audio.sfx.hour();
        showBanner(ev.clock, ev.line);
        logLine('🕐 <b>' + ev.clock + '</b> ' + ev.line, 'info');
        break;
      case 'blackout':
        audio.sfx.blackout(); flash('bad'); shake();
        logLine('⚡ <b>정전!</b> 매장이 암전됐다. 차단기를 올려라.', 'bad');
        break;
      case 'breaker':
        audio.sfx.breaker(); flash('white');
        logLine('⚡ 누전차단기를 올렸다. 전력 35%.', 'info');
        break;
      case 'ending':
        onGameOver();
        break;
      default:
        break;
    }
  }

  function flushEvents() {
    if (!game) return;
    const evs = E.drainEvents(game);
    for (let i = 0; i < evs.length; i++) handleEvent(evs[i]);
  }

  /* ---------------- 조작 액션 ---------------- */
  function doView(v) {
    if (!game || !running) return;
    const r = E.setView(game, v);
    if (!r.ok && r.msg) warnToast(r.msg);
    flushEvents();
    syncUI(true);
  }
  function doNV() {
    if (!game || !running) return;
    const r = E.toggleNightVision(game);
    if (!r.ok && r.msg) warnToast(r.msg);
    flushEvents();
    syncUI(true);
  }
  function doFlash() {
    if (!game || !running) return;
    const r = E.toggleFlashlight(game);
    if (!r.ok && r.msg) warnToast(r.msg);
    flushEvents();
    syncUI(true);
  }
  function doShutter() {
    if (!game || !running) return;
    const r = E.toggleShutter(game);
    if (!r.ok && r.msg) warnToast(r.msg);
    flushEvents();
    syncUI(true);
  }
  function doServe() {
    if (!game || !running) return;
    if (game.scan) { doScan(); return; }
    const r = E.startServe(game);
    if (!r.ok && r.msg) warnToast(r.msg);
    flushEvents();
    if (game.over) onGameOver();
    syncUI(true);
  }
  function doScan() {
    if (!game || !running || !game.scan) return;
    const r = E.scanPress(game);
    if (!r.ok) return;
    flushEvents();
    syncUI(true);
  }
  function doReport() {
    if (!game || !running) return;
    const r = E.reportAnomaly(game);
    if (!r.ok && r.msg) warnToast(r.msg);
    flushEvents();
    if (game.over) onGameOver();
    syncUI(true);
  }
  function doBreaker() {
    if (!game || !running) return;
    const r = E.resetBreaker(game);
    if (!r.ok && r.msg) warnToast(r.msg);
    flushEvents();
    syncUI(true);
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem(LS_MUTE, muted ? '1' : '0'); } catch (e) { /* ignore */ }
    audio.setMuted(muted);
    updateMuteUi();
  }
  function updateMuteUi() {
    el.btnMute.textContent = muted ? '🔇' : '🔊';
    el.btnMute.classList.toggle('muted', muted);
    el.btnMute.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  }

  /* ---------------- 화면 갱신 ---------------- */
  function hintInfo() {
    const isCounter = game.view === 'counter';
    const c = game.customer;
    if (game.over) return { text: '근무가 끝났다.', cls: '' };
    if (game.blackout) return { text: '⚡ 정전! [차단기 리셋]을 눌러 전력을 되살려라. 그동안 정신력이 빠르게 줄어든다.', cls: 'danger' };
    if (game.scan) return { text: '커서가 초록 구간에 들어오면 [스캔](Space)을 누르자. 상품 3개를 모두 스캔하면 매출이 들어온다.', cls: '' };
    if (isCounter) {
      if (c) {
        if (game.shutter) return { text: '셔터 잠김 — 이상 손님이면 [이상 손님 신고], 평범한 손님이면 셔터를 풀고 [응대·계산].', cls: 'warn' };
        return { text: '손님이 문 앞에 서 있다. 그림자·발·얼굴·말투를 보고, 필요하면 CAM 1과 대조하라. 이상하면 셔터 → 신고!', cls: 'warn' };
      }
      for (let i = 0; i < E.CAMS.length; i++) {
        if (game.cams[E.CAMS[i]].anomaly) return { text: 'CCTV 어딘가에 이상 현상이 보인다. 채널을 돌며 찾아 [이 채널 신고]하자.', cls: '' };
      }
      return { text: '평소에는 CCTV 4채널을 돌며 평소와 다른 점을 찾자. 장치를 모두 끄면 전력이 천천히 회복된다.', cls: '' };
    }
    if (c) return { text: '손님이 카운터에서 기다린다 (' + Math.max(0, Math.ceil(c.waitLeft)) + '초). 카운터 탭으로 돌아가 확인하라.', cls: 'warn' };
    return { text: '이 채널의 평소 모습과 다르면 [이 채널 신고]. 야간투시를 켜면 어둠 속이 더 선명해진다.', cls: '' };
  }

  function syncUI(force) {
    if (!game) return;
    const isCounter = game.view === 'counter';
    const c = game.customer;

    // HUD
    el.clock.textContent = E.clockString(game);
    const san = Math.max(0, Math.round(game.sanity));
    el.sanityVal.textContent = String(san);
    el.sanityFill.style.width = san + '%';
    el.sanityMeter.classList.toggle('low', san < 35);
    const pw = Math.max(0, Math.round(game.power));
    el.powerVal.textContent = pw + '%';
    el.powerFill.style.width = pw + '%';
    el.powerMeter.classList.toggle('low', pw < 25);
    el.revVal.textContent = '₩' + fmt(game.revenue);
    el.reportVal.textContent = String(game.stats.reportsCorrect);

    // 시야 라벨
    el.camLabel.classList.toggle('cam', !isCounter);
    el.camLabel.classList.toggle('alert', isCounter && !!c && !game.scan);
    let camText;
    if (isCounter) camText = game.blackout ? '카운터 시야 · 정전' : '카운터 시야 · 매장 정면';
    else camText = E.CAM_INFO[game.view].short + ' · ' + E.CAM_INFO[game.view].name + (game.nightVision && !game.blackout ? ' · NV' : '');
    if (el.camName.textContent !== camText) el.camName.textContent = camText;
    const mins = E.clockMinutes(game);
    const tot = E.totalSeconds(game);
    const secs = Math.floor((game.t / tot) * 21600) % 60;
    el.camTime.textContent = E.formatMinutes(mins) + ':' + (secs < 10 ? '0' : '') + secs;

    // 손님 대기
    if (c && !game.scan && !game.over) {
      el.waitBox.hidden = false;
      el.waitBox.classList.toggle('urgent', c.waitLeft <= 5);
      const who = game.shutter ? '셔터 잠김 · 대기' : '손님 대기';
      if (el.waitWho.textContent !== who) el.waitWho.textContent = who;
      el.waitSec.textContent = String(Math.max(0, Math.ceil(c.waitLeft)));
      el.waitFill.style.width = Math.max(0, Math.min(100, (c.waitLeft / c.maxWait) * 100)) + '%';
    } else if (!el.waitBox.hidden) {
      el.waitBox.hidden = true;
    }

    // 탭
    for (let i = 0; i < el.tabButtons.length; i++) {
      const b = el.tabButtons[i];
      const active = b.dataset.view === game.view;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      const dis = !!game.scan && !active ? true : false;
      if (b.disabled !== dis) b.disabled = dis;
      if (b.dataset.view === 'counter') b.classList.toggle('alert', !!c && !game.scan && !game.over);
    }

    // 토글
    el.btnNV.classList.toggle('on', game.nightVision);
    el.btnNV.querySelector('i').textContent = game.nightVision ? 'ON' : 'OFF';
    el.btnNV.disabled = isCounter || game.blackout || game.over;
    el.btnFlash.classList.toggle('on', game.flashlight);
    el.btnFlash.querySelector('i').textContent = game.flashlight ? 'ON' : 'OFF';
    el.btnFlash.disabled = !isCounter || game.blackout || game.over;
    el.btnShutter.classList.toggle('shutterOn', game.shutter);
    el.btnShutter.querySelector('i').textContent = game.shutter ? '잠김' : '열림';
    el.btnShutter.disabled = game.blackout || game.over;

    // 액션
    el.actions.classList.toggle('breaker', game.blackout);
    el.btnBreaker.hidden = !game.blackout;
    el.btnServe.disabled = !!game.scan || !c || game.blackout || game.shutter || game.over;
    let repLabel, repDis;
    if (game.scan) { repDis = true; repLabel = '이상 신고'; }
    else if (isCounter) {
      repDis = !c || game.over;
      repLabel = c ? '이상 손님 신고' : '이상 신고';
    } else { repDis = game.over; repLabel = '이 채널 신고'; }
    el.btnReport.disabled = repDis;
    if (repLabel !== lastRepLabel) {
      lastRepLabel = repLabel;
      el.btnReport.innerHTML = '<span>📢</span> ' + repLabel;
    }

    // 힌트
    const h = hintInfo();
    const hk = h.cls + '|' + h.text;
    if (hk !== lastHintKey) {
      lastHintKey = hk;
      el.hintLine.textContent = h.text;
      el.hintLine.className = h.cls;
    }

    // 스캔 패널
    if (game.scan) {
      if (el.scanPanel.hidden) el.scanPanel.hidden = false;
      const s = game.scan;
      el.scanStep.textContent = '상품 ' + (s.idx + 1) + ' / ' + s.items.length;
      const it = s.items[s.idx];
      el.scanEmoji.textContent = it.emoji || '🛒';
      el.scanName.textContent = it.name;
      el.scanPrice.textContent = '₩' + fmt(it.price);
      el.scanZone.style.left = (s.zones[s.idx] * 100).toFixed(2) + '%';
      el.scanZone.style.width = (s.zoneW * 100).toFixed(2) + '%';
      el.scanCursor.style.left = (s.cursor * 100).toFixed(2) + '%';
    } else if (!el.scanPanel.hidden) {
      el.scanPanel.hidden = true;
    }
  }

  /* ---------------- 시작·종료·도감 ---------------- */
  function updateStartInfo() {
    el.startCodexCount.textContent = Object.keys(savedCodex).length + '/' + E.CODEX_ORDER.length;
    if (savedBest && savedBest.ending) {
      const e = E.ENDINGS[savedBest.ending] || E.ENDINGS.clean;
      el.bestLine.textContent = '최고 기록 · ' + e.name + ' · 매출 ₩' + fmt(savedBest.revenue) + ' · 이상 신고 ' + (savedBest.correct || 0) + '회';
    } else {
      el.bestLine.textContent = '아직 근무 기록이 없다 — 첫 야간 근무를 시작해 보자.';
    }
  }

  function updateBest() {
    const s = E.summary(game);
    const rank = { missing: 1, clean: 2, manager: 3 };
    const cur = rank[game.ending] || 0;
    const prev = savedBest ? (rank[savedBest.ending] || 0) : 0;
    const better = !savedBest || cur > prev ||
      (cur === prev && (game.revenue > (savedBest.revenue || 0) ||
        (game.revenue === (savedBest.revenue || 0) && s.codexCount > (savedBest.codex || 0))));
    if (better) {
      savedBest = {
        ending: game.ending, revenue: game.revenue, correct: game.stats.reportsCorrect,
        sanity: s.sanity, codex: s.codexCount, date: new Date().toISOString().slice(0, 10)
      };
      saveJSON(LS_BEST, savedBest);
    }
    updateStartInfo();
  }

  function stat(label, value, cls) {
    return '<div class="stat ' + (cls || '') + '"><span>' + label + '</span><b>' + value + '</b></div>';
  }
  function mng(label, value, ok) {
    return '<div class="mng-item ' + (ok ? 'ok' : 'no') + '"><span>' + (ok ? '✔' : '✘') + ' ' + label + '</span><b>' + value + '</b></div>';
  }

  function showEndScreen() {
    const end = E.ENDINGS[game.ending];
    const s = E.summary(game);
    const st = s.stats;
    el.endScreen.dataset.ending = game.ending;
    el.endTag.textContent = end.tag;
    el.endTitle.textContent = end.name;
    el.endSub.textContent = end.sub;
    el.endText.textContent = end.text;
    const missed = st.missedEnv + st.missedCustAnom;
    el.endStats.innerHTML =
      stat('매출', '₩' + fmt(s.revenue), s.revenue > 0 ? 'gold' : '') +
      stat('이상 신고', st.reportsCorrect + '회', '') +
      stat('헛신고', st.reportsWrong + '회', st.reportsWrong ? 'bad' : '') +
      stat('오응대', st.wrongServe + '회', st.wrongServe ? 'bad' : '') +
      stat('놓친 이상', missed + '건', missed ? 'bad' : '') +
      stat('남은 정신력', String(s.sanity), '') +
      stat('도감', s.codexCount + '/' + s.codexTotal, '') +
      stat('근무 시간', s.clock, '');
    if (game.ending === 'missing') {
      el.endManager.innerHTML = '<h5>💡 다음 근무를 위한 메모</h5><div class="mng-grid">' +
        mng('이상 현상은 17초 안에 신고', '정신력 −15', false) +
        mng('이상 손님은 셔터 → 신고', '오응대 −25', false) +
        mng('전력 0이면 차단기 리셋', '암전 −3.5/초', false) +
        mng('정신력 35 이상 지키기', '점장 조건', false) +
        '</div>';
    } else {
      const m = s.manager;
      el.endManager.innerHTML = '<h5>🏅 야간 점장 발탁 조건</h5><div class="mng-grid">' +
        mng('이상 신고', m.reports.have + '/' + m.reports.need + '회', m.reports.ok) +
        mng('매출', '₩' + fmt(m.revenue.have) + '/₩' + fmt(m.revenue.need), m.revenue.ok) +
        mng('정신력', m.sanity.have + '/' + m.sanity.need, m.sanity.ok) +
        mng('오응대', m.wrongServe.have + '/' + m.wrongServe.need + '회', m.wrongServe.ok) +
        '</div>';
    }
    el.endCodex.innerHTML = s.codexUnlocked.length
      ? '이번 근무에서 기록한 이상 현상: <b>' + s.codexUnlocked.map(function (id) { return '「' + E.anomalyName(id) + '」'; }).join(', ') + '</b>'
      : '이번 근무에서 새로 기록한 이상 현상은 없다.';
    el.endScreen.hidden = false;
    try { el.btnRetry.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }

  function onGameOver() {
    if (!game || !game.over || endShown) return;
    endShown = true;
    running = false;
    el.scanPanel.hidden = true;
    updateBest();
    audio.sfx.ending(game.ending);
    clearTimeout(endTimer);
    endTimer = setTimeout(showEndScreen, 900);
  }

  function startNewGame() {
    clearTimeout(endTimer);
    endShown = false;
    hideBanner();
    el.endScreen.hidden = true;
    el.codexScreen.hidden = true;
    el.startScreen.hidden = true;
    el.scanPanel.hidden = true;
    el.toast.className = 'info';
    el.log.innerHTML = '';
    lastRepLabel = ''; lastHintKey = '';
    game = E.createGame(newSeed());
    game.started = true;
    E.drainEvents(game);
    running = true;
    lowSanityAt = 0;
    audio.resume();
    audio.startAmbient();
    audio.sfx.start();
    logLine('🌙 <b>00:00</b> 야간 근무 시작. 06:00까지 버텨라.', 'info');
    toast('자정 00:00 — 혼자 남았다. 카운터와 CCTV를 확인하자.', 'info', 2600);
    showBanner('00:00', '자정. 편의점에 혼자 남았다.');
    syncUI(true);
  }

  function showStartScreen() {
    clearTimeout(endTimer);
    endShown = false;
    running = false;
    hideBanner();
    el.endScreen.hidden = true;
    el.codexScreen.hidden = true;
    el.scanPanel.hidden = true;
    el.startScreen.hidden = false;
    el.rulesBox.hidden = true;
    el.btnOpenRules.setAttribute('aria-expanded', 'false');
    game = newPreview();
    lastRepLabel = ''; lastHintKey = '';
    syncUI(true);
    updateStartInfo();
  }

  /* 도감 */
  function renderCodex() {
    const n = E.CODEX_ORDER.filter(function (id) { return savedCodex[id]; }).length;
    el.codexCount.textContent = n + '/' + E.CODEX_ORDER.length;
    let html = '';
    for (let i = 0; i < E.CODEX_ORDER.length; i++) {
      const id = E.CODEX_ORDER[i];
      const a = E.ANOMALIES[id];
      const un = !!savedCodex[id];
      const kindLabel = a.kind === 'customer' ? '손님 이상' : (E.CAM_INFO[a.cam].short + ' · ' + E.CAM_INFO[a.cam].name);
      const badgeCls = a.kind === 'customer' ? 'badge cust' : 'badge';
      if (un) {
        html += '<div class="codex-card" data-id="' + id + '">' +
          '<div class="cc-top"><span class="' + badgeCls + '">' + kindLabel + '</span><span class="badge">기록 완료</span></div>' +
          '<h4>「' + a.name + '」</h4><p>' + a.desc + '</p><p class="cc-tip">힌트: ' + a.tip + '</p></div>';
      } else {
        html += '<div class="codex-card locked" data-id="' + id + '">' +
          '<div class="cc-top"><span class="' + badgeCls + '">' + kindLabel + '</span><span class="badge">???</span></div>' +
          '<h4>아직 마주치지 못한 이상</h4><p>이 현상을 정확히 신고하면 기록된다.</p><p class="cc-tip">힌트: ' + a.tip + '</p></div>';
      }
    }
    el.codexGrid.innerHTML = html;
  }
  function openCodex() {
    renderCodex();
    el.codexScreen.hidden = false;
    audio.sfx.switch();
  }
  function closeCodex() {
    el.codexScreen.hidden = true;
  }

  /* ---------------- 메인 루프 ---------------- */
  function frame(now) {
    window.requestAnimationFrame(frame);
    const dtReal = lastTick ? Math.min(0.1, Math.max(0, (now - lastTick) / 1000)) : 0.016;
    lastTick = now;

    if (running && game && !game.over && !paused) {
      let remain = dtReal * speed;
      let guard = 0;
      while (remain > 1e-6 && guard++ < 80 && !game.over) {
        const s = Math.min(0.05, remain);
        E.step(game, s);
        remain -= s;
        flushEvents();
      }
      if (game.over) onGameOver();
      if (game && !game.over && game.sanity < 35 && !game.blackout && now - lowSanityAt > 1150) {
        lowSanityAt = now;
        audio.sfx.heartbeat();
      }
    }

    if (now - lastViewRender >= 30) {
      lastViewRender = now;
      if (game) R.drawView(el.view, game, now);
      syncUI(false);
    }
    if (now - lastThumbRender >= 125) {
      lastThumbRender = now;
      if (game) {
        for (let i = 0; i < el.thumbs.length; i++) R.drawThumb(el.thumbs[i].canvas, game, el.thumbs[i].cam, now);
      }
    }
  }

  /* ---------------- 이벤트 바인딩 ---------------- */
  el.btnStart.addEventListener('click', function () { audio.resume(); startNewGame(); });
  el.btnOpenCodex.addEventListener('click', openCodex);
  el.btnEndCodex.addEventListener('click', openCodex);
  el.btnCloseCodex.addEventListener('click', closeCodex);
  el.btnOpenRules.addEventListener('click', function () {
    const show = el.rulesBox.hidden;
    el.rulesBox.hidden = !show;
    el.btnOpenRules.setAttribute('aria-expanded', show ? 'true' : 'false');
    audio.sfx.switch();
  });
  el.btnRetry.addEventListener('click', startNewGame);
  el.btnHome.addEventListener('click', showStartScreen);
  el.btnMute.addEventListener('click', toggleMute);
  el.tabs.addEventListener('click', function (e) {
    const b = e.target.closest ? e.target.closest('.tab') : null;
    if (b && !b.disabled) doView(b.dataset.view);
  });
  el.btnNV.addEventListener('click', doNV);
  el.btnFlash.addEventListener('click', doFlash);
  el.btnShutter.addEventListener('click', doShutter);
  el.btnServe.addEventListener('click', doServe);
  el.btnReport.addEventListener('click', doReport);
  el.btnBreaker.addEventListener('click', doBreaker);
  el.btnScan.addEventListener('click', doScan);
  el.codexScreen.addEventListener('click', function (e) { if (e.target === el.codexScreen) closeCodex(); });

  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (!el.codexScreen.hidden) { closeCodex(); return; }
      return;
    }
    if (!el.codexScreen.hidden) return;
    if (!el.startScreen.hidden) {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'BUTTON') return;
        e.preventDefault();
        audio.resume();
        startNewGame();
      }
      return;
    }
    if (!el.endScreen.hidden) {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target && e.target.tagName) || '';
        if (tag === 'BUTTON') return;
        e.preventDefault();
        startNewGame();
      }
      return;
    }
    if (!running || !game) return;
    const k = (e.key || '').toLowerCase();
    if (k === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (game.scan) doScan();
      else if (game.customer) doServe();
      return;
    }
    if (k === '1') doView('counter');
    else if (k === '2') doView('cam1');
    else if (k === '3') doView('cam2');
    else if (k === '4') doView('cam3');
    else if (k === '5') doView('cam4');
    else if (k === 'n') doNV();
    else if (k === 'f') doFlash();
    else if (k === 'l') doShutter();
    else if (k === 'e') doReport();
    else if (k === 'b') doBreaker();
    else if (k === 'm') toggleMute();
  });

  /* ---------------- 부팅 ---------------- */
  updateMuteUi();
  game = newPreview();
  updateStartInfo();
  syncUI(true);
  window.requestAnimationFrame(frame);

  /* 테스트·디버그용 훅 */
  window.__mc = {
    get game() { return game; },
    get running() { return running; },
    get speed() { return speed; },
    setSpeed: function (v) { speed = Math.max(0.25, Math.min(60, Number(v) || 1)); },
    pause: function (b) { paused = b !== false; },
    get paused() { return paused; },
    api: {
      startNewGame: startNewGame, showStartScreen: showStartScreen,
      doView: doView, doNV: doNV, doFlash: doFlash, doShutter: doShutter,
      doServe: doServe, doScan: doScan, doReport: doReport, doBreaker: doBreaker,
      toggleMute: toggleMute, openCodex: openCodex, closeCodex: closeCodex
    },
    E: E,
    R: R
  };
})();
