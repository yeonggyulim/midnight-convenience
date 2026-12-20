'use strict';
/* 실제 브라우저(Playwright headless Chromium) 검증
 * - 모바일 390×844 · 데스크톱 1280×800
 * - 시작 화면 → 플레이(응대·스캔·CCTV 신고·이상 손님 퇴치) → 엔딩 → 재도전 → 홈 루프
 * - 콘솔/페이지 에러 0건, 가로 오버플로 0px, 주요 UI 화면 밖으로 안 잘림
 * - 스크린샷 저장: screens/final-*.png
 * 실행: node test/browser-check.js   (LD_LIBRARY_PATH 설정 필요할 수 있음)
 */
const pw = require('/workspace/.npm/_npx/fc547a91186bf919/node_modules/playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const DIST = path.join(__dirname, '..', 'dist');
const SHOTS = path.join(__dirname, '..', 'screens');
fs.mkdirSync(SHOTS, { recursive: true });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.png': 'image/png', '.css': 'text/css' };
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      let file = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
      if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
        res.end(data);
      });
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const results = [];
let failed = 0;
function check(name, cond, detail) {
  const ok = !!cond;
  if (!ok) failed++;
  results.push((ok ? '  ✔ ' : '  ✘ ') + name + (detail != null && detail !== '' ? '  [' + detail + ']' : ''));
  return ok;
}
function section(t) { results.push('\n■ ' + t); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function measure(page) {
  return page.evaluate(() => {
    const rect = (sel) => {
      const e = document.querySelector(sel);
      if (!e) return null;
      const b = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return { x: b.x, y: b.y, w: b.width, h: b.height, top: b.top, bottom: b.bottom, left: b.left, right: b.right, visible: cs.display !== 'none' && cs.visibility !== 'hidden' && b.width > 0 && b.height > 0 };
    };
    const shell = document.getElementById('gameShell');
    return {
      vw: window.innerWidth, vh: window.innerHeight,
      docSW: document.documentElement.scrollWidth, docSH: document.documentElement.scrollHeight,
      bodySW: document.body.scrollWidth,
      shellSW: shell.scrollWidth, shellCW: shell.clientWidth, shellSH: shell.scrollHeight, shellCH: shell.clientHeight,
      r: {
        hud: rect('#hud'), view: rect('#viewWrap'), panel: rect('#panel'), tabs: rect('#tabs'), toggles: rect('#toggles'),
        hint: rect('#hintLine'), actions: rect('#actions'), log: rect('#log'), serve: rect('#btnServe'), report: rect('#btnReport'),
        breaker: rect('#btnBreaker'), start: rect('#btnStart'), scan: rect('#scanPanel'), scanBtn: rect('#btnScan'),
        tabCounter: rect('.tab[data-view="counter"]'), tab1: rect('.tab[data-view="cam1"]'), btnNV: rect('#btnNV'), btnFlash: rect('#btnFlash'), btnShutter: rect('#btnShutter'),
        mute: rect('#btnMute'), endScreen: rect('#endScreen'), endTitle: rect('#endTitle'), btnRetry: rect('#btnRetry'), codex: rect('#codexScreen'),
      },
      text: {
        title: document.title, camName: document.getElementById('camName').textContent, clock: document.getElementById('clock').textContent,
        hint: document.getElementById('hintLine').textContent, endTitle: document.getElementById('endTitle').textContent,
        toast: document.getElementById('toast').textContent, scanStep: document.getElementById('scanStep').textContent,
        endTag: document.getElementById('endTag').textContent,
      },
      flags: {
        startHidden: document.getElementById('startScreen').hidden,
        endHidden: document.getElementById('endScreen').hidden,
        scanHidden: document.getElementById('scanPanel').hidden,
        codexHidden: document.getElementById('codexScreen').hidden,
        rulesHidden: document.getElementById('rulesBox').hidden,
        breakerHidden: document.getElementById('btnBreaker').hidden,
      },
    };
  });
}

function inView(r, vw, vh) { return !!r && r.visible && r.left >= -0.5 && r.top >= -0.5 && r.right <= vw + 0.5 && r.bottom <= vh + 0.5; }
function noHOverflow(m) { return m.docSW <= m.vw && m.bodySW <= m.vw && m.shellSW <= m.shellCW; }

async function canvasVariance(page) {
  return page.evaluate(() => {
    const c = document.getElementById('view');
    const ctx = c.getContext('2d');
    const data = ctx.getImageData(0, 0, c.width, c.height).data;
    let sum = 0, sum2 = 0, n = 0, bright = 0;
    for (let i = 0; i < data.length; i += 4 * 97) {
      const v = (data[i] + data[i + 1] + data[i + 2]) / 3;
      sum += v; sum2 += v * v; n++;
      if (v > 40) bright++;
    }
    const mean = sum / n;
    return { mean: Math.round(mean), sd: Math.round(Math.sqrt(sum2 / n - mean * mean)), brightRatio: bright / n, w: c.width, h: c.height };
  });
}

async function runViewport(browser, baseURL, vp) {
  section((vp.mobile ? '모바일' : '데스크톱') + ' ' + vp.w + '×' + vp.h);
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: vp.mobile ? 2 : 1, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
  const page = await ctx.newPage();
  const errors = [];
  const reqs = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => { if (!/googlesyndication|googleads|doubleclick/.test(r.url())) errors.push('requestfailed: ' + r.url()); });
  page.on('request', (r) => reqs.push(r.url()));

  const url = baseURL + '/?seed=23&speed=1.5';
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForTimeout(450);

  /* 1) 시작 화면 */
  let m = await measure(page);
  check('문서 가로 오버플로 0px', noHOverflow(m), 'docSW=' + m.docSW + ' vw=' + m.vw + ' shellSW=' + m.shellSW + '/' + m.shellCW);
  check('게임 셸 세로 오버플로 없음', m.shellSH <= m.shellCH + 1, m.shellSH + '/' + m.shellCH);
  check('시작 버튼이 화면 안에 온전히 보임', inView(m.r.start, m.vw, m.vh), JSON.stringify({ top: Math.round(m.r.start.top), bottom: Math.round(m.r.start.bottom) }));
  check('제목/브랜드 표시', m.text.title.includes('새벽 3시의 편의점'), m.text.title.slice(0, 30));
  check('근무 수칙은 접힌 상태', m.flags.rulesHidden === true);
  await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-01-start.png') });

  await page.click('#btnOpenRules');
  await page.waitForTimeout(150);
  m = await measure(page);
  check('근무 수칙 펼침 동작', m.flags.rulesHidden === false);
  check('근무 수칙 펼쳐도 가로 오버플로 없음', noHOverflow(m), 'docSW=' + m.docSW);
  await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-02-rules.png') });
  await page.click('#btnOpenRules');

  /* 2) 도감 오버레이 */
  await page.click('#btnOpenCodex');
  await page.waitForTimeout(200);
  const codexInfo = await page.evaluate(() => ({
    hidden: document.getElementById('codexScreen').hidden,
    cards: document.querySelectorAll('#codexGrid .codex-card').length,
    locked: document.querySelectorAll('#codexGrid .codex-card.locked').length,
    count: document.getElementById('codexCount').textContent,
    sw: document.documentElement.scrollWidth, vw: window.innerWidth,
  }));
  check('도감 오버레이 열림 · 카드 14장', !codexInfo.hidden && codexInfo.cards === 14, 'cards=' + codexInfo.cards + ' count=' + codexInfo.count);
  check('도감 가로 오버플로 없음', codexInfo.sw <= codexInfo.vw, codexInfo.sw + '/' + codexInfo.vw);
  if (vp.mobile) await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-03-codex.png') });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(120);
  m = await measure(page);
  check('Esc로 도감 닫힘', m.flags.codexHidden === true);

  /* 3) 시작 → 플레이 */
  await page.click('#btnStart');
  await page.waitForTimeout(350);
  await page.evaluate(() => { window.__mc.pause(true); });
  await page.waitForTimeout(120);
  m = await measure(page);
  check('시작 버튼 → 게임 화면 전환', m.flags.startHidden === true);
  check('플레이 중 가로 오버플로 0px', noHOverflow(m), 'docSW=' + m.docSW);
  check('플레이 중 셸 세로 오버플로 없음', m.shellSH <= m.shellCH + 1, m.shellSH + '/' + m.shellCH);
  for (const k of ['hud', 'view', 'tabs', 'toggles', 'hint', 'actions', 'serve', 'report', 'log']) {
    check('주요 UI 화면 안에 표시: ' + k, inView(m.r[k], m.vw, m.vh), JSON.stringify({ t: Math.round(m.r[k].top), b: Math.round(m.r[k].bottom), l: Math.round(m.r[k].left), r: Math.round(m.r[k].right) }));
  }
  check('HUD 주요 수치 표시', /^\d\d:\d\d$/.test(m.text.clock) && m.text.camName.includes('카운터'), m.text.clock + ' · ' + m.text.camName);
  const cv = await canvasVariance(page);
  check('캔버스에 장면이 실제로 그려짐', cv.w > 100 && cv.sd > 8 && cv.brightRatio > 0.05, JSON.stringify(cv));
  await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-04-play.png') });

  /* 4) 키보드 조작 */
  await page.evaluate(() => { window.__mc.pause(false); });
  await page.keyboard.press('3');
  await page.waitForTimeout(120);
  let st = await page.evaluate(() => ({ view: window.__mc.game.view, camName: document.getElementById('camName').textContent }));
  check('키 3 → CAM 2 전환', st.view === 'cam2' && st.camName.includes('CAM 2'), st.camName);
  await page.keyboard.press('n');
  await page.waitForTimeout(80);
  check('키 N → 야간투시 ON', await page.evaluate(() => window.__mc.game.nightVision === true));
  await page.keyboard.press('n');
  await page.keyboard.press('1');
  await page.waitForTimeout(120);
  await page.keyboard.press('f');
  await page.waitForTimeout(80);
  check('키 F → 손전등 ON', await page.evaluate(() => window.__mc.game.flashlight === true && window.__mc.game.view === 'counter'));
  await page.keyboard.press('f');
  await page.keyboard.press('m');
  await page.waitForTimeout(100);
  const muteInfo = await page.evaluate(() => ({ muted: document.getElementById('btnMute').classList.contains('muted'), txt: document.getElementById('btnMute').textContent }));
  check('키 M → 음소거 토글', muteInfo.muted === true, muteInfo.txt);
  await page.click('#btnMute'); // 다시 켜기

  /* 5) 첫 손님(평범) → 응대·스캔 */
  await page.waitForFunction(() => { const g = window.__mc.game; return g && g.customer && g.customer.anomalyType === null && !g.scan; }, null, { timeout: 15000 });
  await page.click('#btnServe');
  await page.waitForTimeout(180);
  m = await measure(page);
  check('응대 클릭 → 스캔 패널 표시', m.flags.scanHidden === false && inView(m.r.scan, m.vw, m.vh) && inView(m.r.scanBtn, m.vw, m.vh));
  check('스캔 패널 문구', m.text.scanStep.includes('1 / 3'), m.text.scanStep);
  if (vp.mobile) await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-05-scan.png') });
  // 1번째: 존 안 → 성공
  await page.evaluate(() => { const s = window.__mc.game.scan; s.cursor = s.zones[s.idx] + 0.05; s.dir = 1; });
  await page.click('#btnScan');
  await page.waitForTimeout(150);
  // 2번째: 존 밖 → 실패
  await page.evaluate(() => { const s = window.__mc.game.scan; if (s) { s.cursor = 0.005; s.dir = 1; } });
  await page.click('#btnScan');
  await page.waitForTimeout(150);
  // 3번째: 존 안 → 성공
  await page.evaluate(() => { const s = window.__mc.game.scan; if (s) { s.cursor = s.zones[s.idx] + 0.05; s.dir = 1; } });
  await page.click('#btnScan');
  await page.waitForTimeout(180);
  st = await page.evaluate(() => ({ scan: window.__mc.game.scan, cust: window.__mc.game.customer, served: window.__mc.game.stats.served, rev: window.__mc.game.revenue, san: window.__mc.game.sanity, scanHidden: document.getElementById('scanPanel').hidden, toast: document.getElementById('toast').textContent }));
  check('스캔 3개 → 계산 완료 · 패널 닫힘', st.scan === null && st.cust === null && st.scanHidden === true && st.served === 1, JSON.stringify({ served: st.served, rev: st.rev }));
  check('매출·정신력 반영', st.rev > 0 && st.san === 100, 'rev=' + st.rev + ' sanity=' + st.san);
  check('계산 완료 토스트 표시', st.toast.includes('계산 완료'), st.toast.slice(0, 28));

  /* 6) CCTV 이상 현상(첫 env) → 신고 */
  await page.waitForFunction(() => { const g = window.__mc.game; return g && !g.over && ['cam1', 'cam2', 'cam3', 'cam4'].some((c) => g.cams[c].anomaly); }, null, { timeout: 14000 });
  const firstEnv = await page.evaluate(() => { const g = window.__mc.game; for (const c of ['cam1', 'cam2', 'cam3', 'cam4']) if (g.cams[c].anomaly) return { cam: c, type: g.cams[c].anomaly.typeId }; return null; });
  check('CCTV 이상 현상 등장', !!firstEnv, JSON.stringify(firstEnv));
  await page.click('.tab[data-view="' + firstEnv.cam + '"]');
  await page.waitForTimeout(160);
  await page.click('#btnNV');
  await page.waitForTimeout(200);
  m = await measure(page);
  const camShort = await page.evaluate((c) => window.__mc.E.CAM_INFO[c].short, firstEnv.cam);
  check('이상 채널 탭 클릭 · 야간투시 ON', m.text.camName.includes(camShort) && await page.evaluate(() => window.__mc.game.nightVision === true), m.text.camName);
  if (!vp.mobile) await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-06-cam-env.png') });
  const beforeReport = await page.evaluate((c) => ({ pw: window.__mc.game.power, type: window.__mc.game.cams[c].anomaly.typeId }), firstEnv.cam);
  await page.click('#btnReport');
  await page.waitForTimeout(200);
  st = await page.evaluate((c) => ({ anomaly: window.__mc.game.cams[c].anomaly, correct: window.__mc.game.stats.reportsCorrect, envReported: window.__mc.game.stats.envReported, codex: JSON.parse(localStorage.getItem('mc_codex_v1') || '[]'), toast: document.getElementById('toast').textContent }), firstEnv.cam);
  check('CCTV 이상 신고 성공', st.anomaly === null && st.correct === 1 && st.envReported === 1, firstEnv.cam + ':' + beforeReport.type + ' correct=' + st.correct);
  check('도감에 기록·localStorage 저장', st.codex.includes(beforeReport.type) && st.toast.includes('이상 현상을 신고했다'), 'codex=' + st.codex.join(','));
  check('야간투시 전력 소모 반영', beforeReport.pw < 100, 'power=' + beforeReport.pw.toFixed(1));
  await page.click('#btnNV');

  /* 7) 두 번째 손님(이상) → CAM 1 대조 · 셔터 · 신고 */
  await page.waitForFunction(() => { const g = window.__mc.game; return g && g.customer && g.customer.anomalyType !== null && !g.over; }, null, { timeout: 16000 });
  const custType = await page.evaluate(() => window.__mc.game.customer.anomalyType);
  await page.click('.tab[data-view="cam1"]');
  await page.waitForTimeout(200);
  if (!vp.mobile) await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-07-customer-cam1.png') });
  await page.click('.tab[data-view="counter"]');
  await page.waitForTimeout(150);
  await page.click('#btnFlash');
  await page.waitForTimeout(150);
  await page.click('#btnShutter');
  await page.waitForTimeout(300);
  const mid = await page.evaluate(() => ({ shutter: window.__mc.game.shutter, serveDisabled: document.getElementById('btnServe').disabled, reportDisabled: document.getElementById('btnReport').disabled, reportLabel: document.getElementById('btnReport').textContent }));
  check('셔터 잠금 → 응대 버튼 비활성 · 신고 버튼 활성', mid.shutter === true && mid.serveDisabled === true && mid.reportDisabled === false, mid.reportLabel.trim());
  await page.click('#btnReport');
  await page.waitForTimeout(250);
  st = await page.evaluate(() => ({ cust: window.__mc.game.customer, shutter: window.__mc.game.shutter, correct: window.__mc.game.stats.reportsCorrect, repelled: window.__mc.game.stats.custRepelled, codex: JSON.parse(localStorage.getItem('mc_codex_v1') || '[]'), san: window.__mc.game.sanity }));
  check('이상 손님 셔터 → 신고 → 퇴치', st.cust === null && st.shutter === false && st.correct === 2 && st.repelled === 1, 'type=' + custType);
  check('이상 손님 도감 기록', st.codex.includes(custType), st.codex.join(','));
  await page.click('#btnFlash');

  /* 8) 엔딩까지 (속도 40배) */
  await page.evaluate(() => { window.__mc.setSpeed(40); });
  await page.waitForFunction(() => !document.getElementById('endScreen').hidden, null, { timeout: 25000 });
  const endInfo = await page.evaluate(() => ({
    ending: window.__mc.game.ending, endReason: window.__mc.game.endReason, running: window.__mc.running,
    title: document.getElementById('endTitle').textContent, tag: document.getElementById('endTag').textContent,
    stats: document.querySelectorAll('#endStats .stat').length, managerItems: document.querySelectorAll('#endManager .mng-item').length,
    best: JSON.parse(localStorage.getItem('mc_best_v1') || 'null'), codex: JSON.parse(localStorage.getItem('mc_codex_v1') || '[]'),
    sw: document.documentElement.scrollWidth, vw: window.innerWidth,
  }));
  check('게임 종료 → 엔딩 화면 표시', ['clean', 'manager', 'missing'].includes(endInfo.ending) && endInfo.title.length >= 2 && endInfo.running === false, endInfo.ending + ' / ' + endInfo.title + ' (' + endInfo.endReason + ')');
  check('엔딩 통계 8칸 · 조건 4칸', endInfo.stats === 8 && endInfo.managerItems >= 4, endInfo.stats + ' / ' + endInfo.managerItems);
  check('최고 기록 저장', !!endInfo.best && endInfo.best.ending === endInfo.ending, JSON.stringify(endInfo.best && { ending: endInfo.best.ending, revenue: endInfo.best.revenue }));
  check('엔딩 화면 가로 오버플로 없음', endInfo.sw <= endInfo.vw, endInfo.sw + '/' + endInfo.vw);
  await page.screenshot({ path: path.join(SHOTS, 'final-' + vp.tag + '-08-end.png') });
  const endLayout = await page.evaluate(() => {
    const b = document.getElementById('btnRetry').getBoundingClientRect();
    return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, vw: innerWidth, vh: innerHeight };
  });
  check('엔딩 화면에서 다시 도전 버튼이 보임', endLayout.top >= 0 && endLayout.bottom <= endLayout.vh && endLayout.left >= 0 && endLayout.right <= endLayout.vw, JSON.stringify({ top: Math.round(endLayout.top), bottom: Math.round(endLayout.bottom) }));

  /* 9) 다시 도전 → 재시작 */
  await page.evaluate(() => { window.__mc.setSpeed(1); });
  await page.click('#btnRetry');
  await page.waitForTimeout(350);
  st = await page.evaluate(() => ({ endHidden: document.getElementById('endScreen').hidden, running: window.__mc.running, t: window.__mc.game.t, sanity: window.__mc.game.sanity, rev: window.__mc.game.revenue, clock: document.getElementById('clock').textContent }));
  check('다시 도전 → 새 판 시작 (초기화)', st.endHidden === true && st.running === true && st.t < 5 && st.sanity === 100 && st.rev === 0, JSON.stringify(st));
  // 빠른 종료(정신력 0) → 홈
  await page.waitForTimeout(2200); // 배너/토스트 정리
  await page.evaluate(() => { window.__mc.setSpeed(1); const g = window.__mc.game; g.sanity = 1; g.cams.cam1.anomaly = { typeId: 'cart', cam: 'cam1', timeLeft: 0.15, maxTime: 17, born: g.t }; });
  await page.waitForFunction(() => !document.getElementById('endScreen').hidden, null, { timeout: 8000 });
  const end2 = await page.evaluate(() => ({ ending: window.__mc.game.ending, reason: window.__mc.game.endReason, title: document.getElementById('endTitle').textContent }));
  check('정신력 0 → 실종 엔딩', end2.ending === 'missing' && end2.reason === 'sanity' && end2.title === '실종', JSON.stringify(end2));
  await page.click('#btnHome');
  await page.waitForTimeout(300);
  m = await measure(page);
  check('처음으로 → 시작 화면 복귀', m.flags.startHidden === false && m.flags.endHidden === true && !m.flags.startHidden);
  const bestLine = await page.textContent('#bestLine');
  check('시작 화면 최고 기록 표시', bestLine.includes('최고 기록'), bestLine.slice(0, 40));

  /* 10) SEO/메타 확인 (첫 화면에서 한 번) */
  const head = await page.evaluate(() => ({
    desc: (document.querySelector('meta[name="description"]') || {}).content || '',
    ogTitle: (document.querySelector('meta[property="og:title"]') || {}).content || '',
    ogImage: (document.querySelector('meta[property="og:image"]') || {}).content || '',
    adsMeta: (document.querySelector('meta[name="google-adsense-account"]') || {}).content || '',
    adsScript: !!document.querySelector('script[src*="adsbygoogle.js?client=ca-pub-9862498556434831"]'),
    ld: (document.querySelector('script[type="application/ld+json"]') || {}).textContent || '',
    details: document.querySelectorAll('details.seo-details').length,
    adSlot: !!document.getElementById('adBelow'),
    adsTxtReachable: true,
  }));
  let ld = null;
  try { ld = JSON.parse(head.ld); } catch (e) { ld = null; }
  check('타이틀·설명·OG 메타', head.desc.length > 60 && head.ogTitle.includes('새벽 3시의 편의점') && head.ogImage.includes('og-image.png'), head.ogTitle);
  check('VideoGame JSON-LD 파싱', !!ld && ld['@type'] === 'VideoGame' && Array.isArray(ld.genre) && ld.offers && ld.offers.price === '0', ld && ld.name);
  check('애드센스 메타·스크립트·슬롯 자리', head.adsMeta === 'ca-pub-9862498556434831' && head.adsScript && head.adSlot, head.adsMeta);
  check('접이식 게임 소개/공략 details 5개', head.details === 5, 'count=' + head.details);
  const externalReqs = reqs.filter((u) => !u.startsWith(baseURL) && !/googlesyndication|googleads|doubleclick|adtrafficquality|google\.com/.test(u));
  check('런타임 외부 의존 리소스 0 (광고 제외)', externalReqs.length === 0, externalReqs.slice(0, 3).join(' '));
  const distHtml = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  const extTags = Array.from(distHtml.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)).map((x) => x[1]).filter((u) => !/pagead2\.googlesyndication\.com|midnight-convenience\.netlify\.app/.test(u));
  check('배포 HTML의 외부 리소스 태그 0 (애드센스·자기주소 제외)', extTags.length === 0, extTags.slice(0, 3).join(' '));
  check('단일 파일 · og-image 참조 자리', distHtml.length > 100000 && distHtml.includes('og-image.png') && /<script id="mc-engine">/.test(distHtml), Math.round(distHtml.length / 1024) + 'KB');
  const distFiles = fs.readdirSync(DIST).sort().join(',');
  check('dist 산출물(ads.txt·robots·sitemap·og-image)', distFiles.includes('ads.txt') && distFiles.includes('robots.txt') && distFiles.includes('sitemap.xml'), distFiles);
  const errsFiltered = errors.filter((e) => !/ERR_|net::/.test(e));
  check('콘솔/페이지 에러 0건', errsFiltered.length === 0, errsFiltered.slice(0, 3).join(' | '));

  await ctx.close();
}

(async () => {
  const { server, port } = await startServer();
  const baseURL = 'http://127.0.0.1:' + port;
  const browser = await pw.chromium.launch();
  try {
    await runViewport(browser, baseURL, { w: 390, h: 844, mobile: true, tag: 'm' });
    await runViewport(browser, baseURL, { w: 1280, h: 800, mobile: false, tag: 'd' });
  } catch (e) {
    failed++;
    results.push('\n✘ 예외: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join('\n') : e));
  } finally {
    await browser.close();
    server.close();
  }
  console.log(results.join('\n'));
  console.log('\n결과: ' + (results.filter((r) => r.startsWith('  ✔')).length) + ' 통과 / ' + failed + ' 실패');
  process.exit(failed === 0 ? 0 : 1);
})();
