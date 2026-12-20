'use strict';
/* 시각 검수용 투어 스크립트 — 다양한 게임 상태를 캡처해 screens/tour-*.png 로 저장한다.
 * 실행: (python3 -m http.server 4173 --directory dist &) && node test/visual-tour.js */
const pw = require('/workspace/.npm/_npx/fc547a91186bf919/node_modules/playwright');
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, '..', 'screens');
fs.mkdirSync(OUT, { recursive: true });
const URL = process.env.CHECK_URL || 'http://127.0.0.1:4173/?seed=7';

async function setCustomer(page, type, look, wait) {
  await page.evaluate(({ type, look, wait }) => {
    const g = window.__mc.game;
    g.customer = {
      id: 900 + Math.floor(Math.random() * 100), anomalyType: type || null,
      look: Object.assign({ coat: 2, hair: 0, hat: false, bag: true, height: 1, line: '어서 오세요' }, look || {}),
      waitLeft: wait == null ? 11 : wait, maxWait: 16, arrivedAt: g.t - 1.2,
    };
  }, { type, look, wait });
  await page.waitForTimeout(140);
}
async function clearCustomer(page) {
  await page.evaluate(() => { window.__mc.game.customer = null; });
  await page.waitForTimeout(80);
}
async function setEnv(page, cam, typeId) {
  await page.evaluate(({ cam, typeId }) => {
    const g = window.__mc.game;
    g.cams[cam].anomaly = { typeId, cam, timeLeft: 13, maxTime: 17, born: g.t };
  }, { cam, typeId });
}
async function clearEnv(page) {
  await page.evaluate(() => {
    const g = window.__mc.game;
    for (const c of ['cam1', 'cam2', 'cam3', 'cam4']) g.cams[c].anomaly = null;
  });
}
async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, name) });
  console.log('  shot', name);
}

(async () => {
  const browser = await pw.chromium.launch();
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await page.goto(URL, { waitUntil: 'load' });
  await page.waitForTimeout(400);
  await page.click('#btnStart');
  await page.waitForTimeout(200);
  await page.evaluate(() => { window.__mc.pause(true); });
  await page.waitForTimeout(2900); // 배너 사라질 때까지

  // 1) 일반 손님
  await setCustomer(page, null, { coat: 2, hat: true, bag: true });
  await shot(page, 'tour-d-normal-dim.png');
  await page.click('#btnFlash');
  await page.waitForTimeout(160);
  await shot(page, 'tour-d-normal-flash.png');

  // 2) 손님 이상 6종
  await setCustomer(page, 'red_eyes', { coat: 1, bag: false });
  await shot(page, 'tour-d-red-eyes.png');
  await setCustomer(page, 'faceless', { coat: 5, hat: false });
  await shot(page, 'tour-d-faceless.png');
  await setCustomer(page, 'floating', { coat: 0, height: 0.98 });
  await shot(page, 'tour-d-floating.png');
  await setCustomer(page, 'shadowless', { coat: 3 });
  await shot(page, 'tour-d-shadowless.png');
  await setCustomer(page, 'mismatch', { coat: 4, hat: true });
  await shot(page, 'tour-d-mismatch-counter.png');
  await page.click('.tab[data-view="cam1"]');
  await page.waitForTimeout(200);
  await shot(page, 'tour-d-mismatch-cam1.png');

  // 3) 반복하는 말 (카운터에서 대기)
  await page.click('.tab[data-view="counter"]');
  await setCustomer(page, 'repeat', { coat: 6 });
  await page.waitForTimeout(900);
  await shot(page, 'tour-d-repeat.png');

  // 4) 셔터 → 신고
  await setCustomer(page, 'red_eyes', { coat: 1 });
  await page.click('#btnShutter');
  await page.waitForTimeout(500);
  await shot(page, 'tour-d-shutter.png');
  await page.click('#btnReport');
  await page.waitForTimeout(350);
  await shot(page, 'tour-d-repelled.png');
  await clearCustomer(page);

  // 5) 스캔 미니액션
  await setCustomer(page, null, { coat: 2 });
  await page.click('#btnServe');
  await page.waitForTimeout(240);
  await shot(page, 'tour-d-scan.png');
  await page.evaluate(() => { const g = window.__mc.game; if (g.scan) { g.scan.cursor = g.scan.zones[0] + 0.08; g.scan.dir = 1; } });
  await page.waitForTimeout(150);
  await page.click('#btnScan');
  await page.waitForTimeout(250);
  await shot(page, 'tour-d-scan-hit.png');
  // 스캔 끝내기
  await page.evaluate(() => {
    const g = window.__mc.game;
    if (g.scan) { g.scan.hits = [true, true, true]; g.scan.idx = 2; g.scan.cursor = g.scan.zones[2] + 0.08; }
  });
  await page.click('#btnScan');
  await page.waitForTimeout(200);
  await clearCustomer(page);
  await page.evaluate(() => { const g = window.__mc.game; if (g.scan) g.scan = null; });

  // 6) CCTV 이상 8종 (+ 야간투시)
  const envs = [
    ['cam1', 'cart'], ['cam1', 'handprints'], ['cam2', 'fridge_open'], ['cam2', 'footprints'],
    ['cam3', 'backdoor'], ['cam3', 'boxes'], ['cam4', 'figure'], ['cam4', 'wallshade'],
  ];
  for (const [cam, type] of envs) {
    await clearEnv(page);
    await setEnv(page, cam, type);
    await page.click(`.tab[data-view="${cam}"]`);
    await page.waitForTimeout(220);
    await shot(page, `tour-d-${type}.png`);
    await page.click('#btnNV');
    await page.waitForTimeout(200);
    await shot(page, `tour-d-${type}-nv.png`);
    await page.click('#btnNV');
    await page.waitForTimeout(80);
  }
  await clearEnv(page);
  await page.click('.tab[data-view="counter"]');

  // 7) 정전 → 차단기
  await page.evaluate(() => { const g = window.__mc.game; g.power = 1.2; g.flashlight = true; window.__mc.setSpeed(1); window.__mc.pause(false); });
  await page.waitForTimeout(1300);
  await page.evaluate(() => { window.__mc.pause(true); });
  await page.waitForTimeout(120);
  await shot(page, 'tour-d-blackout.png');
  await page.click('.tab[data-view="cam2"]');
  await page.waitForTimeout(200);
  await shot(page, 'tour-d-nosignal.png');
  await page.click('.tab[data-view="counter"]');
  await page.waitForTimeout(150);
  await page.click('#btnBreaker');
  await page.waitForTimeout(300);
  await shot(page, 'tour-d-breaker.png');

  // 8) 도감
  await page.evaluate(() => {
    localStorage.setItem('mc_codex_v1', JSON.stringify(['red_eyes', 'figure', 'fridge_open', 'faceless', 'cart', 'backdoor']));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(300);
  await page.click('#btnOpenCodex');
  await page.waitForTimeout(250);
  await shot(page, 'tour-d-codex.png');
  await page.click('#btnCloseCodex');

  // 9) 시작 화면 + 근무 수칙
  await page.click('#btnOpenRules');
  await page.waitForTimeout(200);
  await shot(page, 'tour-d-start-rules.png');
  await page.click('#btnOpenRules');

  // 10) 엔딩 3종
  await page.click('#btnStart');
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const g = window.__mc.game; window.__mc.pause(true);
    g.t = 268.5; g.power = 55; g.sanity = 100; g.stats.reportsCorrect = 3; g.revenue = 12600;
  });
  await page.evaluate(() => { window.__mc.setSpeed(1); window.__mc.pause(false); });
  await page.waitForTimeout(3200);
  await shot(page, 'tour-d-end-clean.png');

  await page.click('#btnRetry');
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const g = window.__mc.game; window.__mc.pause(true);
    g.t = 268.6; g.power = 60; g.sanity = 74; g.stats.reportsCorrect = 7; g.revenue = 32400;
  });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(OUT, 'tour-d-midgame-score.png') });
  await page.evaluate(() => { window.__mc.setSpeed(1); window.__mc.pause(false); });
  await page.waitForTimeout(3200);
  await shot(page, 'tour-d-end-manager.png');

  await page.click('#btnRetry');
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const g = window.__mc.game; window.__mc.pause(true);
    g.stats.wrongServe = 2; g.sanity = 50;
    g.customer = { id: 999, anomalyType: 'red_eyes', look: { coat: 1, hair: 0, hat: false, bag: false, height: 1, line: '…' }, waitLeft: 12, maxWait: 16, arrivedAt: g.t };
  });
  await page.click('#btnServe');
  await page.waitForTimeout(1600);
  await shot(page, 'tour-d-end-missing.png');

  await page.click('#btnHome');
  await page.waitForTimeout(300);
  await shot(page, 'tour-d-start-best.png');
  console.log('desktop errors:', errs);
  await ctx.close();

  /* ---------- 모바일 ---------- */
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const mp = await mctx.newPage();
  const merrs = [];
  mp.on('pageerror', e => merrs.push('pageerror: ' + e.message));
  mp.on('console', m => { if (m.type() === 'error') merrs.push('console: ' + m.text()); });
  await mp.goto(URL, { waitUntil: 'load' });
  await mp.waitForTimeout(300);
  await mp.click('#btnOpenRules');
  await mp.waitForTimeout(200);
  await shot(mp, 'tour-m-start-rules.png');
  await mp.click('#btnOpenRules');
  await mp.click('#btnStart');
  await mp.waitForTimeout(200);
  await mp.evaluate(() => { window.__mc.pause(true); });
  await mp.waitForTimeout(2900);

  await setCustomer(mp, 'floating', { coat: 3 });
  await mp.click('#btnFlash');
  await mp.waitForTimeout(200);
  await shot(mp, 'tour-m-floating.png');

  await setCustomer(mp, null, { coat: 2 });
  await mp.click('#btnServe');
  await mp.waitForTimeout(250);
  await shot(mp, 'tour-m-scan.png');
  await mp.evaluate(() => { const g = window.__mc.game; g.scan = null; g.customer = null; });

  await setEnv(mp, 'cam2', 'fridge_open');
  await mp.click('.tab[data-view="cam2"]');
  await mp.click('#btnNV');
  await mp.waitForTimeout(250);
  await shot(mp, 'tour-m-fridge-nv.png');
  await mp.click('#btnNV');
  await clearEnv(mp);

  await setEnv(mp, 'cam4', 'figure');
  await mp.click('.tab[data-view="cam4"]');
  await mp.waitForTimeout(250);
  await shot(mp, 'tour-m-figure.png');
  await clearEnv(mp);

  // 손님 대기 + 셔터 잠김 상태
  await mp.click('.tab[data-view="counter"]');
  await setCustomer(mp, 'mismatch', { coat: 4 });
  await mp.click('#btnShutter');
  await mp.waitForTimeout(450);
  await shot(mp, 'tour-m-shutter.png');
  await mp.click('#btnReport');
  await mp.waitForTimeout(300);
  await clearCustomer(mp);

  // 모바일 엔딩(점장)
  await mp.evaluate(() => { const g = window.__mc.game; g.t = 268.6; g.sanity = 70; g.power = 40; g.stats.reportsCorrect = 6; g.revenue = 26800; window.__mc.setSpeed(1); window.__mc.pause(false); });
  await mp.waitForTimeout(3200);
  await shot(mp, 'tour-m-end-manager.png');

  await mp.click('#btnEndCodex');
  await mp.waitForTimeout(250);
  await shot(mp, 'tour-m-codex.png');
  await mp.click('#btnCloseCodex');
  await mp.click('#btnHome');
  await mp.waitForTimeout(300);
  await shot(mp, 'tour-m-start-best.png');

  console.log('mobile errors:', merrs);
  await mctx.close();
  await browser.close();
})();
