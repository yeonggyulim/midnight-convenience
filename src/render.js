/* 새벽 3시의 편의점 — 캔버스 렌더러 (절차적 그래픽, 외부 이미지 0)
 * 모든 장면은 960×600 논리 좌표로 그린 뒤 캔버스 크기에 맞춰 cover-스케일한다.
 * 창(window)에는 MCRender 로 노출한다.
 */
(function () {
  'use strict';

  const W = 960, H = 600;
  const FONT = '"Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
  const MONO = '"JetBrains Mono","DIN Alternate","Menlo","Consolas",monospace';
  const ENG = (typeof window !== 'undefined' && window.MCEngine) ? window.MCEngine : null;
  const COATS = ENG ? ENG.COATS : [];
  const REPEAT_LINES = ENG ? ENG.REPEAT_LINES : ['어서 오세요'];

  /* ---------------- 결정론적 장식 데이터 ---------------- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rng = mulberry32(0x5eed1234);

  const STARS = Array.from({ length: 50 }, function () {
    return { x: rng() * 960, y: 8 + rng() * 210, r: 0.6 + rng() * 1.4, a: 0.25 + rng() * 0.55 };
  });
  const PRODUCT_COLORS = ['#e86a6a', '#f0b24a', '#6fd3a0', '#6aa8e8', '#c792ea', '#e9dfc8', '#e88a4a', '#7dd3fc', '#f472b6', '#a3e635', '#fbbf24', '#93c5fd', '#f97316', '#34d399'];

  const SHELVES = (function () {
    const out = [];
    for (let s = 0; s < 2; s++) {
      const rows = [];
      for (let r = 0; r < 5; r++) {
        const row = [];
        for (let c = 0; c < 7; c++) {
          row.push({ h: 0.35 + rng() * 0.6, c: PRODUCT_COLORS[Math.floor(rng() * PRODUCT_COLORS.length)] });
        }
        rows.push(row);
      }
      out.push(rows);
    }
    return out;
  })();

  const CAM1_PRODUCTS = (function () {
    const units = [];
    for (let u = 0; u < 4; u++) {
      const rows = [];
      for (let r = 0; r < 3; r++) {
        const row = [];
        for (let c = 0; c < 5; c++) row.push({ c: PRODUCT_COLORS[Math.floor(rng() * PRODUCT_COLORS.length)] });
        rows.push(row);
      }
      units.push(rows);
    }
    return units;
  })();

  const FRIDGE_PRODUCTS = (function () {
    const pal = ['#f5f0e6', '#ffb26b', '#ff7a7a', '#9ad4ff', '#ffe36e', '#c6f6a8', '#ffffff', '#f7a8d8', '#bda7ff'];
    const units = [];
    for (let u = 0; u < 4; u++) {
      const rows = [];
      for (let r = 0; r < 4; r++) {
        const row = [];
        for (let c = 0; c < 5; c++) row.push({ h: 30 + Math.floor(rng() * 22), c: pal[Math.floor(rng() * pal.length)] });
        rows.push(row);
      }
      units.push(rows);
    }
    return units;
  })();

  const HANDPRINTS = Array.from({ length: 7 }, function (_, i) {
    return { x: 232 + rng() * 470, y: 264 + rng() * 118, s: 0.82 + rng() * 0.42, rot: -0.55 + rng() * 1.1, ph: rng() * 6.28 };
  });

  /* CAM3 선반 위 박스들 (row 0 = 위쪽 선반) */
  const SHELF_BOXES = (function () {
    const rows = [];
    for (let r = 0; r < 4; r++) {
      const row = [];
      let x = 140; let guard = 0;
      while (x < 358 && guard++ < 9) {
        const w = 34 + rng() * 30;
        if (x + w > 376) break;
        row.push({ x: x, w: w, h: 44 + rng() * 26, tone: rng(), tape: rng() > 0.4 });
        x += w + 4;
      }
      rows.push(row);
    }
    return rows;
  })();

  const BRICKS = (function () {
    const out = [];
    const tones = ['#3a2a28', '#332522', '#402e2b', '#2e2120'];
    for (let r = 0; r < 20; r++) {
      const y = r * 32;
      const off = (r % 2) * 42;
      for (let c = -1; c < 7; c++) {
        const x = 100 + off + c * 84;
        out.push({ x: x, y: y, w: 80, h: 28, c: tones[Math.floor(rng() * tones.length)] });
      }
    }
    return out;
  })();

  /* ---------------- 기본 그리기 헬퍼 ---------------- */
  function rrPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }
  function fillRR(ctx, x, y, w, h, r, fill) {
    rrPath(ctx, x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function strokeRR(ctx, x, y, w, h, r, color, lw) {
    rrPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw || 2;
    ctx.stroke();
  }
  function circle(ctx, x, y, r, fill) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.1, r), 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function ellipse(ctx, x, y, rx, ry, fill, rot) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function glow(ctx, x, y, r, rgb, a) {
    if (a <= 0.002) return;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')');
    g.addColorStop(0.45, 'rgba(' + rgb + ',' + (a * 0.35) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, r + amt));
    g = Math.max(0, Math.min(255, g + amt));
    b = Math.max(0, Math.min(255, b + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }
  function font(px, weight) { return (weight || 700) + ' ' + px + 'px ' + FONT; }

  /* ---------------- 애니메이션 상태 (셔터 등) ---------------- */
  let lastNow = 0;
  let shutterPos = 0;

  function updateAnim(st, now) {
    const dt = lastNow ? Math.min(0.1, Math.max(0, (now - lastNow) / 1000)) : 0.016;
    lastNow = now;
    const target = st.shutter ? 1 : 0;
    shutterPos += (target - shutterPos) * Math.min(1, dt * 9);
    if (Math.abs(target - shutterPos) < 0.004) shutterPos = target;
  }

  /* ---------------- 공용 조각 ---------------- */

  function drawShutter(ctx, x, y, w, h, pos) {
    if (pos <= 0.01) return;
    const hh = h * Math.min(1, pos);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, hh);
    ctx.clip();
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, '#2a333d');
    g.addColorStop(0.5, '#3d4854');
    g.addColorStop(1, '#252d36');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, hh);
    for (let sy = y; sy < y + hh; sy += 13) {
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(x, sy, w, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, sy + 3, w, 2);
    }
    ctx.restore();
    // 하단 철판
    if (hh > 8) {
      fillRR(ctx, x, y + hh - 12, w, 14, 3, '#4e5a66');
      fillRR(ctx, x + w / 2 - 34, y + hh - 8, 68, 6, 3, '#1a2027');
    }
  }

  function drawBubble(ctx, cx, cy, text, o) {
    o = o || {};
    const fs = o.fs || 20;
    const alpha = o.alpha == null ? 1 : o.alpha;
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '800 ' + fs + 'px ' + FONT;
    const tw = ctx.measureText(text).width;
    const w = tw + fs * 1.7, h = fs * 2.1, r = h * 0.42;
    const x = cx - w / 2, y = cy - h;
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 4;
    fillRR(ctx, x, y, w, h, r, 'rgba(238,246,252,0.94)');
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.beginPath();
    ctx.moveTo(cx - 9, y + h - 1);
    ctx.lineTo(cx, y + h + 13);
    ctx.lineTo(cx + 9, y + h - 1);
    ctx.closePath();
    ctx.fillStyle = 'rgba(238,246,252,0.94)';
    ctx.fill();
    ctx.fillStyle = '#101923';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, y + h / 2 + 1);
    ctx.restore();
  }

  /* 손님 인물 (카운터 큰 버전 / CAM1 작은 버전 공용) */
  function drawPerson(ctx, x, feetY, Hh, look, anomaly, now, big) {
    const coat = COATS[look.coat % COATS.length].color;
    const floating = anomaly === 'floating';
    const bob = floating ? Math.sin(now / 380) * 2.4 : 0;
    const fy = feetY + (floating ? -(Math.max(7, Hh * 0.075)) + bob : 0);
    const hipY = fy - Hh * 0.46;
    const shY = fy - Hh * 0.82;
    const headR = Hh * 0.105;
    const headCy = fy - Hh * 0.905;

    // 그림자 (평범/대부분) — 이상 유형별 그림자는 호출부에서 처리
    // 다리
    const legTop = hipY - Hh * 0.02;
    const legH = fy - legTop - Hh * 0.02;
    const legW = Hh * 0.085;
    fillRR(ctx, x - Hh * 0.095, legTop, legW, legH, legW * 0.35, '#1a2432');
    fillRR(ctx, x + Hh * 0.012, legTop, legW, legH, legW * 0.35, '#141d29');
    // 신발
    fillRR(ctx, x - Hh * 0.118, fy - Hh * 0.036, legW * 1.4, Hh * 0.042, Hh * 0.02, '#0a0e13');
    fillRR(ctx, x - Hh * 0.006, fy - Hh * 0.036, legW * 1.4, Hh * 0.042, Hh * 0.02, '#0a0e13');
    // 팔
    const armW = Hh * 0.062, armLen = Hh * 0.36;
    fillRR(ctx, x - Hh * 0.21, shY + Hh * 0.035, armW, armLen, armW * 0.5, shade(coat, -30));
    fillRR(ctx, x + Hh * 0.21 - armW, shY + Hh * 0.035, armW, armLen, armW * 0.5, shade(coat, -22));
    // 손
    const handY = shY + Hh * 0.035 + armLen + Hh * 0.012;
    circle(ctx, x - Hh * 0.21 + armW / 2, handY, Hh * 0.032, '#cfae92');
    circle(ctx, x + Hh * 0.21 - armW / 2, handY, Hh * 0.032, '#cfae92');
    // 코트
    const grad = ctx.createLinearGradient(0, shY, 0, hipY + Hh * 0.1);
    grad.addColorStop(0, shade(coat, 16));
    grad.addColorStop(0.55, coat);
    grad.addColorStop(1, shade(coat, -32));
    ctx.beginPath();
    ctx.moveTo(x - Hh * 0.175, shY);
    ctx.quadraticCurveTo(x, shY - Hh * 0.03, x + Hh * 0.175, shY);
    ctx.lineTo(x + Hh * 0.155, hipY + Hh * 0.07);
    ctx.quadraticCurveTo(x, hipY + Hh * 0.1, x - Hh * 0.155, hipY + Hh * 0.07);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    // 옷깃/지퍼
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = Math.max(1, Hh * 0.006);
    ctx.beginPath();
    ctx.moveTo(x, shY + Hh * 0.02);
    ctx.lineTo(x, hipY + Hh * 0.07);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - Hh * 0.062, shY + Hh * 0.005);
    ctx.lineTo(x, shY + Hh * 0.07);
    ctx.lineTo(x + Hh * 0.062, shY + Hh * 0.005);
    ctx.stroke();
    // 가방
    if (look.bag) {
      const bx = x + Hh * 0.19, by = hipY + Hh * 0.02;
      ctx.strokeStyle = '#2a211b';
      ctx.lineWidth = Math.max(1, Hh * 0.012);
      ctx.beginPath();
      ctx.moveTo(bx - Hh * 0.03, by);
      ctx.lineTo(bx + Hh * 0.02, by - Hh * 0.14);
      ctx.stroke();
      fillRR(ctx, bx - Hh * 0.07, by, Hh * 0.14, Hh * 0.12, Hh * 0.02, '#3a2b21');
    }
    // 목
    fillRR(ctx, x - Hh * 0.035, headCy + headR * 0.58, Hh * 0.07, Hh * 0.09, Hh * 0.02, '#c9a78c');
    // 머리
    const skin = anomaly === 'faceless' ? '#e9e3d8' : '#d9b89c';
    circle(ctx, x, headCy, headR, skin);
    const hairCol = ['#17130f', '#3a2a1c', '#5a4330'][look.hair % 3];
    if (look.hat) {
      ctx.beginPath();
      ctx.arc(x, headCy, headR * 1.02, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.fillStyle = '#2a3d5a';
      ctx.fill();
      fillRR(ctx, x - headR * 1.06, headCy - headR * 0.52, headR * 2.12, headR * 0.32, headR * 0.12, '#354c6e');
    } else {
      ctx.beginPath();
      ctx.arc(x, headCy - headR * 0.08, headR * 1.03, Math.PI * 1.02, Math.PI * 1.98);
      ctx.closePath();
      ctx.fillStyle = hairCol;
      ctx.fill();
      fillRR(ctx, x - headR * 1.04, headCy - headR * 0.25, headR * 0.3, headR * 0.85, headR * 0.12, hairCol);
      fillRR(ctx, x + headR * 0.74, headCy - headR * 0.25, headR * 0.3, headR * 0.85, headR * 0.12, hairCol);
    }
    // 얼굴
    if (anomaly === 'faceless') {
      ellipse(ctx, x, headCy + headR * 0.12, headR * 0.52, headR * 0.3, 'rgba(80,80,80,0.08)');
    } else {
      const eyeY = headCy - headR * 0.02, eyeDx = headR * 0.38, eyeR = Math.max(1.1, headR * 0.1);
      if (anomaly === 'red_eyes') {
        const pulse = 0.6 + 0.4 * Math.sin(now / 230);
        if (big) {
          glow(ctx, x - eyeDx, eyeY, headR * 2.2, '255,40,60', 0.6 * pulse);
          glow(ctx, x + eyeDx, eyeY, headR * 2.2, '255,40,60', 0.6 * pulse);
        }
        circle(ctx, x - eyeDx, eyeY, eyeR * 1.7, 'rgba(255,45,64,' + (0.6 + 0.4 * pulse) + ')');
        circle(ctx, x + eyeDx, eyeY, eyeR * 1.7, 'rgba(255,45,64,' + (0.6 + 0.4 * pulse) + ')');
        circle(ctx, x - eyeDx, eyeY, eyeR * 0.7, '#ffe1e4');
        circle(ctx, x + eyeDx, eyeY, eyeR * 0.7, '#ffe1e4');
      } else {
        ellipse(ctx, x - eyeDx, eyeY, eyeR, eyeR * 1.15, '#15161a');
        ellipse(ctx, x + eyeDx, eyeY, eyeR, eyeR * 1.15, '#15161a');
      }
      if (anomaly === 'repeat') {
        const open = 0.5 + 0.5 * Math.sin(now / 300);
        ellipse(ctx, x, headCy + headR * 0.44, headR * 0.17, headR * (0.08 + 0.15 * open), '#3a1d1d');
      } else {
        ctx.strokeStyle = 'rgba(60,35,30,0.82)';
        ctx.lineWidth = Math.max(1, headR * 0.09);
        ctx.beginPath();
        ctx.arc(x, headCy + headR * 0.28, headR * 0.25, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
    }
    return { fy: fy, headCy: headCy, headR: headR, shY: shY, hipY: hipY };
  }

  /* ---------------- 카운터 시야 ---------------- */
  function drawNightOutside(ctx, t, mini) {
    const g = ctx.createLinearGradient(0, 100, 0, 500);
    g.addColorStop(0, '#03070f');
    g.addColorStop(0.55, '#0a1626');
    g.addColorStop(1, '#101f30');
    ctx.fillStyle = g;
    ctx.fillRect(300, 100, 380, 400);
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      if (s.x < 312 || s.x > 648) continue;
      ctx.fillStyle = 'rgba(210,230,255,' + s.a + ')';
      ctx.fillRect(s.x, 112 + (s.y % 150), s.r, s.r);
    }
    // 건물 실루엣
    ctx.fillStyle = '#060c15';
    ctx.fillRect(310, 330, 86, 170);
    ctx.fillRect(416, 300, 72, 200);
    ctx.fillRect(520, 350, 116, 150);
    ctx.fillRect(600, 280, 60, 220);
    const wins = [[326, 350, 1], [356, 374, 0], [330, 402, 0], [438, 320, 1], [438, 352, 0], [540, 372, 1], [568, 400, 1], [540, 432, 0], [612, 300, 0]];
    for (let i = 0; i < wins.length; i++) {
      if (!wins[i][2]) continue;
      ctx.fillStyle = 'rgba(255,205,120,0.5)';
      ctx.fillRect(wins[i][0], wins[i][1], 9, 11);
    }
    // 가로등
    ctx.fillStyle = '#0a0f16';
    ctx.fillRect(604, 210, 4, 242);
    glow(ctx, 606, 210, 66, '255,210,130', 0.52);
    ctx.fillStyle = '#ffe1a3';
    ctx.fillRect(598, 206, 16, 5);
    // 인도/노면
    ctx.fillStyle = '#111c28';
    ctx.fillRect(300, 418, 380, 22);
    ctx.fillStyle = '#0b131d';
    ctx.fillRect(300, 440, 380, 60);
    // 비
    ctx.strokeStyle = 'rgba(170,205,235,0.2)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const rx = 318 + ((i * 53) % 324);
      const ry = (t * 280 + i * 97) % 400;
      ctx.moveTo(rx, 112 + ry);
      ctx.lineTo(rx - 4, 128 + ry);
    }
    ctx.stroke();
    // 안개
    const fg = ctx.createLinearGradient(0, 380, 0, 500);
    fg.addColorStop(0, 'rgba(120,150,180,0)');
    fg.addColorStop(1, 'rgba(120,150,180,0.13)');
    ctx.fillStyle = fg;
    ctx.fillRect(300, 380, 380, 120);
  }

  function drawStoreShelf(ctx, x, y, w, h, idx, mini, lamp) {
    fillRR(ctx, x, y, w, h, 6, '#0b1521');
    strokeRR(ctx, x, y, w, h, 6, 'rgba(130,170,210,0.22)', 2);
    const rows = 5;
    const rh = (h - 10) / rows;
    for (let r = 0; r < rows; r++) {
      const ry = y + 6 + r * rh;
      ctx.fillStyle = 'rgba(60,85,110,0.5)';
      ctx.fillRect(x + 6, ry + rh - 5, w - 12, 4);
      for (let c = 0; c < 7; c++) {
        const p = SHELVES[idx][r][c];
        const pw = (w - 18) / 7 - 2;
        const ph = (rh - 12) * (0.5 + p.h * 0.45);
        const px = x + 9 + c * (pw + 2);
        fillRR(ctx, px, ry + rh - 5 - ph, pw, ph, 2, p.c);
        ctx.fillStyle = 'rgba(0,0,0,' + (0.25 + 0.25 * (1 - lamp)) + ')';
        ctx.fillRect(px, ry + rh - 5 - ph, pw, ph);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.fillRect(px + 2, ry + rh - 5 - ph * 0.55, pw - 4, Math.max(2, ph * 0.16));
      }
    }
  }

  function drawCounter(ctx, st, now, mini) {
    const t = now / 1000;
    const lamp = st.blackout ? 0.03 : (0.82 + 0.12 * Math.sin(t * 1.7) + (Math.sin(t * 13.3) > 0.985 ? -0.45 : 0));

    // 벽
    let g = ctx.createLinearGradient(0, 60, 0, 560);
    g.addColorStop(0, '#0a1725');
    g.addColorStop(0.55, '#0c1a29');
    g.addColorStop(1, '#07101a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 600);
    // 천장
    ctx.fillStyle = '#05090f';
    ctx.fillRect(0, 0, 960, 78);
    ctx.fillStyle = 'rgba(120,160,200,0.12)';
    ctx.fillRect(0, 76, 960, 2);
    if (!mini) {
      glow(ctx, 300, 42, 220, '150,200,240', 0.16 * lamp);
      glow(ctx, 640, 42, 220, '150,200,240', 0.16 * lamp);
    }
    fillRR(ctx, 248, 22, 152, 12, 4, 'rgba(200,230,255,' + (0.12 + 0.76 * lamp) + ')');
    fillRR(ctx, 560, 22, 152, 12, 4, 'rgba(200,230,255,' + (0.12 + 0.76 * lamp) + ')');

    // 좌우 진열대 + 포스터
    drawStoreShelf(ctx, 110, 272, 148, 250, 0, mini, lamp);
    drawStoreShelf(ctx, 702, 272, 148, 250, 1, mini, lamp);
    if (!mini) {
      fillRR(ctx, 126, 198, 116, 46, 6, 'rgba(255,189,85,' + (0.16 + 0.62 * lamp) + ')');
      ctx.fillStyle = 'rgba(30,22,6,' + (0.45 + 0.5 * lamp) + ')';
      ctx.font = font(15, 900);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SALE 1+1', 184, 222);
      fillRR(ctx, 716, 198, 120, 46, 6, 'rgba(95,242,200,' + (0.14 + 0.58 * lamp) + ')');
      ctx.fillStyle = 'rgba(6,34,28,' + (0.45 + 0.5 * lamp) + ')';
      ctx.fillText('ICE COFFEE', 776, 222);
    }

    // 유리 밖
    ctx.save();
    ctx.beginPath();
    ctx.rect(318, 112, 324, 380);
    ctx.clip();
    drawNightOutside(ctx, t, mini);
    ctx.restore();

    // 유리 반사
    ctx.save();
    ctx.beginPath();
    ctx.rect(318, 112, 324, 380);
    ctx.clip();
    const gg = ctx.createLinearGradient(318, 112, 642, 492);
    gg.addColorStop(0, 'rgba(160,210,255,0.10)');
    gg.addColorStop(0.5, 'rgba(160,210,255,0.02)');
    gg.addColorStop(1, 'rgba(160,210,255,0.08)');
    ctx.fillStyle = gg;
    ctx.fillRect(318, 112, 324, 380);
    ctx.strokeStyle = 'rgba(200,235,255,0.09)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(360, 500);
    ctx.lineTo(470, 100);
    ctx.stroke();
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(560, 500);
    ctx.lineTo(620, 100);
    ctx.stroke();
    ctx.restore();

    // 출입문 프레임
    fillRR(ctx, 296, 92, 368, 18, 4, '#1b2735');
    fillRR(ctx, 296, 92, 20, 408, 4, '#1b2735');
    fillRR(ctx, 644, 92, 20, 408, 4, '#1b2735');
    fillRR(ctx, 296, 490, 368, 12, 4, '#1b2735');
    fillRR(ctx, 475, 110, 10, 380, 2, '#1b2735');
    fillRR(ctx, 488, 302, 6, 86, 3, '#9fb3c4');
    fillRR(ctx, 466, 302, 6, 86, 3, '#9fb3c4');
    // 문 스티커
    fillRR(ctx, 336, 330, 44, 24, 5, 'rgba(95,242,200,0.75)');
    ctx.fillStyle = '#06251e';
    ctx.font = font(13, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('1+1', 358, 343);
    fillRR(ctx, 580, 330, 46, 24, 5, 'rgba(255,189,85,0.8)');
    ctx.fillStyle = '#2c1b02';
    ctx.fillText('24H', 603, 343);
    // OPEN 간판
    if (!st.blackout) {
      ctx.strokeStyle = '#3a4856';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(480, 110);
      ctx.lineTo(480, 140);
      ctx.stroke();
      fillRR(ctx, 446, 140, 68, 26, 6, '#08161e');
      strokeRR(ctx, 446, 140, 68, 26, 6, 'rgba(95,242,200,0.6)', 1.5);
      ctx.fillStyle = '#8ff7dc';
      ctx.font = font(13, 900);
      ctx.fillText('OPEN', 480, 154);
    }

    // 셔터 (문 앞을 가린다)
    if (shutterPos > 0.01) drawShutter(ctx, 304, 108, 352, 384, shutterPos);

    // 매장 안 바닥
    g = ctx.createLinearGradient(0, 500, 0, 600);
    g.addColorStop(0, '#1a2735');
    g.addColorStop(1, '#0a1119');
    ctx.fillStyle = g;
    ctx.fillRect(0, 500, 960, 100);
    if (!mini) {
      ctx.strokeStyle = 'rgba(150,190,220,0.10)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = -4; i <= 4; i++) {
        ctx.moveTo(480, 500);
        ctx.lineTo(480 + i * 150, 600);
      }
      ctx.moveTo(0, 520); ctx.lineTo(960, 520);
      ctx.moveTo(0, 548); ctx.lineTo(960, 548);
      ctx.moveTo(0, 584); ctx.lineTo(960, 584);
      ctx.stroke();
    }
    // 도어매트
    fillRR(ctx, 360, 530, 240, 40, 4, '#14202d');
    strokeRR(ctx, 360, 530, 240, 40, 4, 'rgba(150,190,220,0.18)', 2);
    if (!mini) {
      ctx.strokeStyle = 'rgba(150,190,220,0.10)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let x = 380; x < 590; x += 18) { ctx.moveTo(x, 536); ctx.lineTo(x, 564); }
      ctx.stroke();
    }
    // 천장등 빛 웅덩이
    glow(ctx, 480, 548, 260, '150,205,245', 0.11 * lamp);

    // 손님
    const c = st.customer;
    if (c) {
      const anomaly = c.anomalyType;
      const feetY = 554;
      const Hh = 248 * (c.look.height || 1);
      // 그림자
      if (anomaly !== 'shadowless') {
        if (anomaly === 'mismatch') {
          // 길게 늘어난 기묘한 그림자 (단서)
          ctx.fillStyle = 'rgba(0,0,0,0.46)';
          ctx.beginPath();
          ctx.moveTo(470, 556);
          ctx.quadraticCurveTo(560, 540, 632, 512);
          ctx.lineTo(652, 540);
          ctx.quadraticCurveTo(560, 560, 500, 568);
          ctx.closePath();
          ctx.fill();
          ellipse(ctx, 642, 518, 22, 26, 'rgba(0,0,0,0.46)');
          ctx.strokeStyle = 'rgba(0,0,0,0.42)';
          ctx.lineWidth = 9;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(585, 546);
          ctx.quadraticCurveTo(650, 560, 682, 574);
          ctx.stroke();
        } else if (anomaly === 'floating') {
          ellipse(ctx, 486, 570, 42, 8, 'rgba(0,0,0,0.4)');
        } else {
          ellipse(ctx, 502, 558, 64, 14, 'rgba(0,0,0,0.46)');
          ellipse(ctx, 498, 556, 40, 9, 'rgba(0,0,0,0.3)');
        }
      }
      const info = drawPerson(ctx, 480, feetY, Hh, c.look, anomaly, now, true);

      // 말풍선
      if (!mini) {
        const bubbleY = info.headCy - info.headR - 18;
        const gt = st.t;
        if (anomaly === 'repeat') {
          const step = 0.95;
          const elapsed = Math.max(0, gt - (c.arrivedAt || 0));
          const idx = Math.floor(elapsed / step);
          const local = (elapsed % step) / step;
          const pop = local < 0.14 ? local / 0.14 : (local > 0.86 ? (1 - local) / 0.14 : 1);
          if (idx > 0) {
            drawBubble(ctx, 496, bubbleY - 52, REPEAT_LINES[(idx - 1) % REPEAT_LINES.length], { fs: 19, alpha: 0.34 * pop });
          }
          drawBubble(ctx, 480, bubbleY, REPEAT_LINES[idx % REPEAT_LINES.length], { fs: 21, alpha: Math.max(0.15, pop) });
          if (!mini) {
            fillRR(ctx, 588, bubbleY - 30, 62, 24, 12, 'rgba(255,120,130,0.85)');
            ctx.fillStyle = '#2c060a';
            ctx.font = font(12, 900);
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('×' + (idx + 1), 619, bubbleY - 18);
          }
        } else if (!anomaly) {
          const since = gt - (c.arrivedAt || 0);
          const life = 3.2;
          if (since >= 0 && since < life) {
            const a = since < 0.25 ? since / 0.25 : (since > life - 0.4 ? Math.max(0, (life - since) / 0.4) : 1);
            drawBubble(ctx, 480, bubbleY, c.look.line || '안녕하세요', { fs: 20, alpha: a });
          }
        }
      }
    }

    // 카운터 앞면
    g = ctx.createLinearGradient(0, 568, 0, 600);
    g.addColorStop(0, '#0f1a26');
    g.addColorStop(1, '#05090e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 570, 960, 30);
    ctx.fillStyle = 'rgba(160,200,230,0.2)';
    ctx.fillRect(0, 570, 960, 2);
    if (!mini) {
      // 컵과 영수증 뭉치
      fillRR(ctx, 132, 534, 30, 38, 4, '#d9e3ea');
      fillRR(ctx, 132, 534, 30, 9, 3, '#b8613d');
      fillRR(ctx, 806, 546, 54, 24, 4, '#cfd8de');
      ctx.fillStyle = 'rgba(60,80,95,0.5)';
      ctx.fillRect(812, 552, 42, 3);
      ctx.fillRect(812, 559, 30, 3);
    }
  }

  /* ---------------- CAM 1 · 매장 앞 ---------------- */
  function drawCart(ctx, anom, t, mini) {
    let x, y, rot;
    if (!anom) {
      x = 262; y = 404; rot = 0;
    } else {
      x = 386 + Math.sin(t * 2.4) * 22;
      y = 406 + Math.sin(t * 1.9) * 4;
      rot = Math.sin(t * 1.8) * 0.065;
    }
    // 이상: 방금 지나간 자리의 잔상 (스스로 굴러간 흔적)
    if (anom) {
      for (let gI = 2; gI >= 1; gI--) {
        const gx = x - gI * 54;
        ctx.save();
        ctx.globalAlpha = 0.16 / gI;
        strokeRR(ctx, gx + 8, y + 8, 70, 34, 3, '#cfe2f0', 2);
        circle(ctx, gx + 18, y + 54, 7, '#cfe2f0');
        circle(ctx, gx + 62, y + 54, 7, '#cfe2f0');
        ctx.restore();
      }
    }
    ctx.save();
    ctx.translate(x + 40, y + 46);
    ctx.rotate(rot);
    ctx.translate(-40, -46);
    // 그림자
    ellipse(ctx, 42, 66, 44, 7, 'rgba(0,0,0,0.45)');
    // 바구니
    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.lineTo(80, 6);
    ctx.lineTo(72, 44);
    ctx.lineTo(12, 44);
    ctx.closePath();
    ctx.fillStyle = 'rgba(40,62,82,0.65)';
    ctx.fill();
    ctx.strokeStyle = '#a9bccd';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // 바구니 격자
    ctx.strokeStyle = 'rgba(190,210,225,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 1; i < 4; i++) { ctx.moveTo(4 + i * 19, 6); ctx.lineTo(8 + i * 16, 44); }
    ctx.moveTo(6, 20); ctx.lineTo(76, 20);
    ctx.moveTo(9, 32); ctx.lineTo(74, 32);
    ctx.stroke();
    // 손잡이
    ctx.strokeStyle = '#b8c9d6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, 6);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-8, 12);
    ctx.stroke();
    // 바퀴
    const wrot = anom ? t * 5 : 0;
    for (let i = 0; i < 2; i++) {
      const wx = 16 + i * 46, wy = 52;
      circle(ctx, wx, wy, 8, '#0a0e12');
      circle(ctx, wx, wy, 4, '#7f8d99');
      ctx.strokeStyle = '#0a0e12';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx - 5 * Math.cos(wrot), wy - 5 * Math.sin(wrot));
      ctx.lineTo(wx + 5 * Math.cos(wrot), wy + 5 * Math.sin(wrot));
      ctx.stroke();
    }
    if (anom) {
      // 움직임 잔상
      ctx.strokeStyle = 'rgba(200,220,235,0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, 14); ctx.lineTo(-36, 14);
      ctx.moveTo(-16, 28); ctx.lineTo(-34, 28);
      ctx.moveTo(-20, 42); ctx.lineTo(-30, 42);
      ctx.stroke();
    }
    ctx.restore();
  }

  function handShape(ctx, x, y, s, rot, fill) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    ctx.fillStyle = fill;
    // 손바닥
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    // 손가락 5개
    const fingers = [[-20, -26, -0.22, 34], [-9, -36, -0.06, 42], [4, -37, 0.07, 44], [16, -30, 0.2, 36], [28, -6, 0.85, 30]];
    for (let i = 0; i < fingers.length; i++) {
      const f = fingers[i];
      ctx.save();
      ctx.translate(f[0], f[1]);
      ctx.rotate(f[2]);
      rrPath(ctx, -6, -f[3], 12, f[3] + 10, 6);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawHandprints(ctx, t, mini) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(206, 250, 548, 192);
    ctx.clip();
    for (let i = 0; i < HANDPRINTS.length; i++) {
      const h = HANDPRINTS[i];
      const a = 0.5 + 0.16 * Math.sin(t * 1.4 + h.ph);
      handShape(ctx, h.x, h.y, h.s, h.rot, 'rgba(26,50,72,' + a + ')');
      // 아래로 흐르는 자국
      ctx.fillStyle = 'rgba(26,50,72,' + (a * 0.55) + ')';
      ctx.fillRect(h.x - 5 * h.s + 10, h.y + 22 * h.s, 4 * h.s, 26 + (i % 3) * 12);
    }
    ctx.restore();
  }

  function drawMonster(ctx, feetY, t) {
    const Hh = 196;
    const sway = Math.sin(t * 0.9) * 2.5;
    const x = 480 + sway;
    const fy = feetY;
    // 긴 그림자
    ellipse(ctx, 476, fy + 3, 56, 7, 'rgba(0,0,0,0.55)');
    ctx.save();
    ctx.translate(x, fy);
    ctx.fillStyle = '#04070a';
    // 몸통 (길게 찢어진 외투)
    ctx.beginPath();
    ctx.moveTo(-Hh * 0.14, -Hh * 0.84);
    ctx.quadraticCurveTo(0, -Hh * 0.88, Hh * 0.14, -Hh * 0.84);
    ctx.lineTo(Hh * 0.2, -Hh * 0.04);
    ctx.lineTo(Hh * 0.07, -Hh * 0.1);
    ctx.lineTo(0, -Hh * 0.02);
    ctx.lineTo(-Hh * 0.07, -Hh * 0.1);
    ctx.lineTo(-Hh * 0.2, -Hh * 0.04);
    ctx.closePath();
    ctx.fill();
    // 긴 팔
    const armSwing = Math.sin(t * 1.3) * 3;
    ctx.beginPath();
    ctx.moveTo(-Hh * 0.12, -Hh * 0.8);
    ctx.lineTo(-Hh * 0.27 + armSwing, -Hh * 0.28);
    ctx.lineTo(-Hh * 0.21 + armSwing, -Hh * 0.26);
    ctx.lineTo(-Hh * 0.07, -Hh * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(Hh * 0.12, -Hh * 0.8);
    ctx.lineTo(Hh * 0.27 - armSwing, -Hh * 0.28);
    ctx.lineTo(Hh * 0.21 - armSwing, -Hh * 0.26);
    ctx.lineTo(Hh * 0.07, -Hh * 0.72);
    ctx.closePath();
    ctx.fill();
    // 기울어진 머리
    ctx.save();
    ctx.translate(0, -Hh * 0.88);
    ctx.rotate(0.32 + Math.sin(t * 0.7) * 0.06);
    ctx.beginPath();
    ctx.ellipse(0, -Hh * 0.06, Hh * 0.085, Hh * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();
    // 희미한 두 점
    ctx.fillStyle = 'rgba(210,225,228,' + (0.4 + 0.25 * Math.sin(t * 1.5)) + ')';
    ctx.beginPath();
    ctx.arc(-Hh * 0.03, -Hh * 0.095, 2.4, 0, Math.PI * 2);
    ctx.arc(Hh * 0.03, -Hh * 0.075, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawCam1Customer(ctx, c, t, mini) {
    const feetY = 452;
    const anomaly = c.anomalyType;
    if (anomaly === 'mismatch') { drawMonster(ctx, feetY, t); return; }
    if (anomaly !== 'shadowless') {
      if (anomaly === 'floating') ellipse(ctx, 486, feetY + 5, 22, 5, 'rgba(0,0,0,0.44)');
      else ellipse(ctx, 490, feetY + 2, 30, 7, 'rgba(0,0,0,0.46)');
    }
    const info = drawPerson(ctx, 480, feetY, 118 * (c.look.height || 1), c.look, anomaly, t * 1000, false);
    if (anomaly === 'repeat') {
      drawBubble(ctx, 480, info.headCy - info.headR - 10, '어서 오세요', { fs: 13, alpha: 0.7 + 0.3 * Math.sin(t * 4) });
    }
  }

  function drawCam1(ctx, st, now, mini) {
    const t = now / 1000;
    // 하늘
    let g = ctx.createLinearGradient(0, 0, 0, 300);
    g.addColorStop(0, '#03070e');
    g.addColorStop(0.65, '#0a1626');
    g.addColorStop(1, '#122233');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 600);
    for (let i = 0; i < STARS.length; i++) {
      const s = STARS[i];
      ctx.fillStyle = 'rgba(210,230,255,' + (s.a * 0.8) + ')';
      ctx.fillRect(s.x, s.y, s.r, s.r);
    }
    // 멀리 건물
    ctx.fillStyle = '#060c14';
    const sky = [[110, 250, 92, 220], [210, 292, 70, 178], [640, 270, 82, 200], [722, 240, 100, 230], [832, 285, 78, 185]];
    for (let i = 0; i < sky.length; i++) ctx.fillRect(sky[i][0], sky[i][1], sky[i][2], sky[i][3]);
    ctx.fillStyle = 'rgba(255,205,120,0.45)';
    const wins = [[128, 270], [160, 270], [250, 308], [664, 292], [746, 262], [774, 300], [862, 305], [862, 336]];
    for (let i = 0; i < wins.length; i++) ctx.fillRect(wins[i][0], wins[i][1], 8, 10);

    // 인도/도로
    g = ctx.createLinearGradient(0, 440, 0, 600);
    g.addColorStop(0, '#161d26');
    g.addColorStop(0.3, '#0b1119');
    g.addColorStop(1, '#070b11');
    ctx.fillStyle = g;
    ctx.fillRect(0, 440, 960, 160);
    ctx.fillStyle = 'rgba(140,170,200,0.16)';
    ctx.fillRect(0, 440, 960, 2);
    ctx.strokeStyle = 'rgba(210,220,230,0.22)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(150 + i * 230, 592);
      ctx.lineTo(210 + i * 230, 522);
    }
    ctx.stroke();
    ellipse(ctx, 700, 520, 92, 12, 'rgba(90,130,160,0.18)');
    ellipse(ctx, 260, 548, 62, 8, 'rgba(90,130,160,0.14)');

    // 가로등
    ctx.fillStyle = '#0b1118';
    ctx.fillRect(824, 110, 6, 336);
    ctx.fillRect(786, 108, 44, 6);
    glow(ctx, 790, 120, 120, '255,210,130', 0.42);
    fillRR(ctx, 780, 114, 22, 8, 3, '#ffe2a8');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cone = ctx.createLinearGradient(0, 120, 0, 460);
    cone.addColorStop(0, 'rgba(255,210,130,0.14)');
    cone.addColorStop(1, 'rgba(255,210,130,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(790, 120);
    ctx.lineTo(690, 460);
    ctx.lineTo(900, 460);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 매장 건물
    fillRR(ctx, 170, 146, 620, 324, 4, '#121b25');
    fillRR(ctx, 182, 158, 596, 26, 4, '#1a2531');
    // 간판
    fillRR(ctx, 200, 164, 560, 66, 8, '#08222f');
    strokeRR(ctx, 200, 164, 560, 66, 8, 'rgba(95,220,255,0.45)', 3);
    if (!mini) {
      glow(ctx, 480, 197, 240, '80,210,255', 0.16);
      ctx.font = font(40, 900);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#bff7ff';
      ctx.shadowColor = 'rgba(80,210,255,0.85)';
      ctx.shadowBlur = 18;
      ctx.fillText('24시 편의점', 480, 199);
      ctx.shadowBlur = 0;
    } else {
      fillRR(ctx, 360, 182, 240, 30, 4, 'rgba(140,235,255,0.55)');
    }
    // 어닝
    fillRR(ctx, 196, 232, 568, 12, 3, '#1c2e3e');
    // 유리 전면
    g = ctx.createLinearGradient(0, 244, 0, 446);
    g.addColorStop(0, '#d5e4ea');
    g.addColorStop(0.5, '#9fb6c4');
    g.addColorStop(1, '#62788a');
    ctx.fillStyle = g;
    ctx.fillRect(200, 244, 560, 202);
    // 내부 진열대
    ctx.fillStyle = 'rgba(70,95,115,0.45)';
    for (let i = 0; i < 4; i++) ctx.fillRect(214 + i * 140, 300, 104, 126);
    ctx.globalAlpha = 0.62;
    for (let i = 0; i < 4; i++) {
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 5; c++) {
          ctx.fillStyle = CAM1_PRODUCTS[i][r][c].c;
          ctx.fillRect(220 + i * 140 + c * 19, 312 + r * 36, 14, 20);
        }
      }
    }
    ctx.globalAlpha = 1;
    fillRR(ctx, 240, 262, 48, 26, 4, 'rgba(255,120,130,0.8)');
    fillRR(ctx, 660, 262, 68, 26, 4, 'rgba(95,242,200,0.8)');
    // 출입문
    ctx.fillStyle = 'rgba(20,32,44,0.5)';
    ctx.fillRect(432, 244, 96, 202);
    strokeRR(ctx, 432, 244, 96, 202, 2, 'rgba(20,30,42,0.9)', 6);
    ctx.fillStyle = '#d8e4ec';
    ctx.fillRect(442, 320, 5, 52);
    ctx.fillRect(512, 320, 5, 52);
    // 유리 반사
    ctx.fillStyle = 'rgba(190,225,255,0.06)';
    ctx.beginPath();
    ctx.moveTo(200, 244); ctx.lineTo(300, 244); ctx.lineTo(230, 446); ctx.lineTo(200, 446);
    ctx.closePath();
    ctx.fill();

    // 이상: 유리창 손자국
    if (st.cams.cam1.anomaly && st.cams.cam1.anomaly.typeId === 'handprints') drawHandprints(ctx, t, mini);

    // 셔터
    if (shutterPos > 0.01) drawShutter(ctx, 200, 244, 560, 202, shutterPos);

    // 문 앞 매트
    fillRR(ctx, 434, 448, 92, 11, 3, '#26323f');

    // 카트
    drawCart(ctx, !!(st.cams.cam1.anomaly && st.cams.cam1.anomaly.typeId === 'cart'), t, mini);

    // 손님
    if (st.customer) drawCam1Customer(ctx, st.customer, t, mini);

    // 하단 안개
    const fg = ctx.createLinearGradient(0, 540, 0, 600);
    fg.addColorStop(0, 'rgba(20,30,42,0)');
    fg.addColorStop(1, 'rgba(20,30,42,0.55)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 540, 960, 60);
  }

  /* ---------------- CAM 2 · 냉장고 코너 ---------------- */
  function drawFootprints(ctx, t) {
    for (let i = 0; i < 8; i++) {
      const p = i / 7;
      const x = 244 + p * 212 + (i % 2 ? 15 : -15);
      const y = 482 + p * 116;
      const a = 0.34 + 0.14 * Math.sin(t * 2 + i * 0.9);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.34 + (i % 2 ? 0.1 : -0.1));
      ellipse(ctx, 0, 1, 6, 14, 'rgba(40,70,90,0.35)');
      ellipse(ctx, 0, 0, 10, 20, 'rgba(190,225,245,' + a + ')');
      ellipse(ctx, 0, -22, 8, 9, 'rgba(190,225,245,' + (a * 0.9) + ')');
      ellipse(ctx, 0, -1, 6, 13, 'rgba(50,85,105,0.4)');
      ctx.restore();
    }
  }

  function drawCam2(ctx, st, now, mini) {
    const t = now / 1000;
    const anom = st.cams.cam2.anomaly ? st.cams.cam2.anomaly.typeId : null;
    let g = ctx.createLinearGradient(0, 0, 0, 600);
    g.addColorStop(0, '#08111a');
    g.addColorStop(0.5, '#0c1a24');
    g.addColorStop(1, '#070d13');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 600);
    // 천장
    ctx.fillStyle = '#050b11';
    ctx.fillRect(0, 0, 960, 96);
    fillRR(ctx, 388, 30, 184, 12, 4, 'rgba(190,230,255,' + (0.62 + 0.14 * Math.sin(t * 3.1)) + ')');
    glow(ctx, 480, 60, 270, '150,210,240', 0.15);
    // 좌우 벽
    ctx.fillStyle = '#070f16';
    ctx.fillRect(0, 96, 140, 374);
    ctx.fillRect(820, 96, 140, 374);
    // 바닥
    g = ctx.createLinearGradient(0, 470, 0, 600);
    g.addColorStop(0, '#17242f');
    g.addColorStop(1, '#080e14');
    ctx.fillStyle = g;
    ctx.fillRect(0, 470, 960, 130);
    // 바닥 타일
    ctx.strokeStyle = 'rgba(150,190,220,0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const y = 486 + i * 26;
      ctx.moveTo(0, y); ctx.lineTo(960, y);
    }
    for (let i = 0; i < 9; i++) {
      const x = 100 + i * 95;
      ctx.moveTo(x, 470); ctx.lineTo(x + (x - 480) * 0.25, 600);
    }
    ctx.stroke();
    // 가격대 표시등
    for (let u = 0; u < 4; u++) {
      const rx = 150 + u * 168 + 79;
      if (anom === 'fridge_open' && u === 2) continue;
      const rg = ctx.createLinearGradient(0, 470, 0, 600);
      rg.addColorStop(0, 'rgba(150,210,240,0.16)');
      rg.addColorStop(1, 'rgba(150,210,240,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - 60, 470, 120, 130);
    }
    // 젖은 발자국 (바닥 위에)
    if (anom === 'footprints') drawFootprints(ctx, t);

    // 냉장고 4대
    for (let u = 0; u < 4; u++) {
      const x0 = 150 + u * 168, w = 158, y0 = 118, h = 352;
      fillRR(ctx, x0, y0, w, h, 8, '#1a2832');
      strokeRR(ctx, x0, y0, w, h, 8, 'rgba(130,180,210,0.28)', 2);
      const open = anom === 'fridge_open' && u === 2;
      const gx = x0 + 10, gy = y0 + 14, gw = w - 20, gh = 282;
      if (!open) {
        const ig = ctx.createLinearGradient(0, gy, 0, gy + gh);
        ig.addColorStop(0, '#bfe3f3');
        ig.addColorStop(0.45, '#7fb0c8');
        ig.addColorStop(1, '#42657a');
        ctx.fillStyle = ig;
        ctx.fillRect(gx, gy, gw, gh);
        for (let r = 0; r < 4; r++) {
          const ry = gy + 10 + r * 70;
          ctx.fillStyle = 'rgba(20,40,55,0.55)';
          ctx.fillRect(gx, ry + 62, gw, 4);
          for (let c = 0; c < 5; c++) {
            const p = FRIDGE_PRODUCTS[u][r][c];
            fillRR(ctx, gx + 5 + c * 26, ry + 62 - p.h, 21, p.h, 3, p.c);
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fillRect(gx + 8 + c * 26, ry + 62 - p.h * 0.55, 14, Math.max(2, p.h * 0.16));
          }
        }
        ctx.fillStyle = 'rgba(220,245,255,0.10)';
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx + gw * 0.4, gy); ctx.lineTo(gx + gw * 0.15, gy + gh); ctx.lineTo(gx, gy + gh);
        ctx.closePath();
        ctx.fill();
        fillRR(ctx, gx + 6, gy + 96, 7, 104, 3, '#d7e3ea');
      } else {
        // 열린 냉장고: 내부 어둠
        ctx.fillStyle = '#03070a';
        ctx.fillRect(gx, gy, gw, gh);
        // 안쪽 어둠 속 인영
        const sx = gx + gw * 0.56;
        ellipse(ctx, sx, gy + 156, 30, 40, '#111c21');
        circle(ctx, sx, gy + 100, 23, '#0f181c');
        ellipse(ctx, sx, gy + 102, 13, 16, '#c8d3d3');
        circle(ctx, sx - 5, gy + 100, 2.2, '#0a1013');
        circle(ctx, sx + 5, gy + 100, 2.2, '#0a1013');
        // 열린 문짝
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(-0.06);
        fillRR(ctx, -gw * 0.88, 2, gw * 0.88, gh - 4, 6, 'rgba(30,48,62,0.96)');
        strokeRR(ctx, -gw * 0.88, 2, gw * 0.88, gh - 4, 6, 'rgba(150,200,230,0.5)', 3);
        ctx.fillStyle = 'rgba(140,190,220,0.22)';
        ctx.fillRect(-gw * 0.88 + 10, 12, gw * 0.88 - 20, gh - 26);
        fillRR(ctx, -gw * 0.88 + 12, 100, 6, 92, 3, '#d7e3ea');
        ctx.restore();
        // 냉기
        for (let i = 0; i < 6; i++) {
          const ph = ((t * 0.32 + i * 0.19) % 1);
          const mx = gx + gw * 0.15 + ((i * 37) % (gw * 0.7)) - ph * 36;
          const my = gy + gh + 4 + ph * 74;
          ellipse(ctx, mx, my, 42 + ph * 42, 14 + ph * 10, 'rgba(200,235,250,' + (0.17 * (1 - ph)) + ')');
        }
      }
      // 아래 통풍구 패널
      fillRR(ctx, x0 + 8, y0 + 306, w - 16, 38, 4, '#101b23');
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      for (let k = 0; k < 5; k++) ctx.fillRect(x0 + 18, y0 + 314 + k * 5, w - 36, 2);
      ctx.fillStyle = 'rgba(240,245,250,0.55)';
      ctx.fillRect(x0 + 20, y0 + 298, 34, 8);
      ctx.fillRect(x0 + 112, y0 + 298, 28, 8);
    }
    glow(ctx, 480, 520, 320, '140,200,235', 0.1);
  }

  /* ---------------- CAM 3 · 창고 뒤 ---------------- */
  function drawStorageShelf(ctx, x, y, w, h, anom) {
    // 기둥
    ctx.fillStyle = '#2a363d';
    ctx.fillRect(x, y, 8, h);
    ctx.fillRect(x + w - 8, y, 8, h);
    // 선반 4단 (위→아래)
    const boards = [y + 78, y + 162, y + 246, y + 330];
    for (let r = 0; r < 4; r++) {
      const by = boards[r];
      ctx.fillStyle = '#33424a';
      ctx.fillRect(x + 4, by, w - 8, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + 4, by, w - 8, 2);
      for (let i = 0; i < SHELF_BOXES[r].length; i++) {
        const b = SHELF_BOXES[r][i];
        if (anom && (r === 1 || r === 2) && b.x + b.w > 236 && b.x < 338) continue;
        const bw = b.w, bh = b.h * (0.86 + (r % 2) * 0.06);
        const tone = ['#7a5b3c', '#6b4e33', '#86653f', '#5e442d'][Math.floor(b.tone * 4) % 4];
        fillRR(ctx, b.x, by - bh, bw, bh, 2, tone);
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.fillRect(b.x + 2, by - bh + 2, bw - 4, 3);
        if (b.tape) {
          ctx.fillStyle = 'rgba(214,196,150,0.5)';
          ctx.fillRect(b.x + bw * 0.42, by - bh, bw * 0.16, bh);
        }
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(b.x + bw - 8, by - bh, 8, bh);
        // 송장 스티커
        ctx.fillStyle = 'rgba(235,235,225,0.5)';
        ctx.fillRect(b.x + 4, by - bh + 8, 12, 8);
      }
    }
    if (anom) {
      // 박스 사이 웅크린 그림자
      const cx = 286;
      ctx.fillStyle = '#080c0e';
      ellipse(ctx, cx, 396, 44, 46, '#080c0e');
      circle(ctx, cx, 344, 19, '#080c0e');
      // 무릎/팔 실루엣
      ellipse(ctx, cx - 30, 414, 22, 26, '#080c0e');
      ellipse(ctx, cx + 30, 414, 22, 26, '#080c0e');
      // 희미한 두 눈
      const blink = Math.sin(ctx._t || 0);
      const eyeA = 0.55 + 0.3 * Math.sin((ctx._t || 0) * 1.4);
      circle(ctx, cx - 7, 344, 3, 'rgba(214,228,228,' + eyeA + ')');
      circle(ctx, cx + 7, 344, 3, 'rgba(214,228,228,' + eyeA + ')');
      // 앞을 가리는 박스
      fillRR(ctx, 252, 386, 68, 44, 2, '#74583a');
      ctx.fillStyle = 'rgba(214,196,150,0.5)';
      ctx.fillRect(280, 386, 12, 44);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(312, 386, 8, 44);
      // 바닥에 떨어진 박스
      ctx.save();
      ctx.translate(366, 500);
      ctx.rotate(0.32);
      fillRR(ctx, -34, -20, 68, 40, 3, '#6b4e33');
      ctx.fillStyle = 'rgba(214,196,150,0.45)';
      ctx.fillRect(-6, -20, 12, 40);
      ctx.restore();
      // 없어진 자리 먼지
      ctx.strokeStyle = 'rgba(200,210,205,0.14)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(240, 332); ctx.lineTo(238, 420);
      ctx.moveTo(336, 330); ctx.lineTo(338, 420);
      ctx.stroke();
    }
  }

  function drawBoxStack(ctx, x, y, w, h) {
    const boxes = [
      [x, y + h - 64, w, 64, '#6b4e33'],
      [x + 6, y + h - 120, w - 12, 58, '#7a5b3c'],
      [x + 16, y + h - 168, w - 34, 50, '#5e442d'],
      [x + w - 34, y + h - 96, 34, 34, '#86653f'],
    ];
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      fillRR(ctx, b[0], b[1], b[2], b[3], 2, b[4]);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(b[0] + 2, b[1] + 2, b[2] - 4, 3);
      ctx.fillStyle = 'rgba(214,196,150,0.42)';
      ctx.fillRect(b[0] + b[2] / 2 - 5, b[1], 10, b[3]);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(b[0] + b[2] - 7, b[1], 7, b[3]);
      ctx.fillStyle = 'rgba(235,235,225,0.42)';
      ctx.fillRect(b[0] + 5, b[1] + 7, 14, 9);
    }
  }

  function drawBackDoor(ctx, anom, t) {
    fillRR(ctx, 550, 170, 186, 306, 4, '#1c2529');
    if (!anom) {
      fillRR(ctx, 560, 180, 166, 288, 3, '#37434a');
      strokeRR(ctx, 572, 194, 142, 118, 3, 'rgba(0,0,0,0.35)', 3);
      strokeRR(ctx, 572, 326, 142, 128, 3, 'rgba(0,0,0,0.35)', 3);
      fillRR(ctx, 568, 300, 150, 14, 5, '#8d9aa3');
      fillRR(ctx, 612, 208, 62, 26, 4, '#cfc59f');
      ctx.fillStyle = '#2b2a20';
      ctx.font = font(16, 900);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('창고', 643, 222);
      fillRR(ctx, 700, 318, 10, 40, 4, '#20282d');
    } else {
      // 어두운 문틈
      ctx.fillStyle = '#010203';
      ctx.fillRect(560, 180, 166, 288);
      // 안쪽으로 열린 문짝
      ctx.beginPath();
      ctx.moveTo(560, 180); ctx.lineTo(664, 190); ctx.lineTo(664, 462); ctx.lineTo(560, 468);
      ctx.closePath();
      ctx.fillStyle = '#37434a';
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 3;
      ctx.stroke();
      // 문틈 어둠
      ctx.fillStyle = '#010203';
      ctx.fillRect(664, 180, 62, 288);
      // 창백한 손가락 네 개
      const flex = Math.sin(t * 1.4) * 3;
      for (let i = 0; i < 4; i++) {
        const fy = 302 + i * 21;
        ctx.save();
        ctx.translate(664, fy);
        ctx.rotate(-0.06 + 0.03 * i + flex * 0.01);
        fillRR(ctx, -7, 0, 34, 13, 6, '#d6d0c2');
        fillRR(ctx, -7, 0, 34, 5, 3, 'rgba(255,255,255,0.32)');
        ctx.restore();
      }
      // 문틈 속의 두 점
      const blink = Math.sin(t * 0.9) > -0.75 ? 0.75 : 0.1;
      circle(ctx, 698, 246, 4.5, 'rgba(214,225,225,' + blink + ')');
      circle(ctx, 714, 246, 4.5, 'rgba(214,225,225,' + blink + ')');
      // 안쪽 푸시바 일부
      fillRR(ctx, 566, 300, 92, 12, 4, '#8d9aa3');
    }
  }

  function drawCam3(ctx, st, now, mini) {
    const t = now / 1000;
    const anom = st.cams.cam3.anomaly ? st.cams.cam3.anomaly.typeId : null;
    let g = ctx.createLinearGradient(0, 0, 0, 600);
    g.addColorStop(0, '#0a1013');
    g.addColorStop(0.6, '#121a1d');
    g.addColorStop(1, '#070b0d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 960, 600);
    // 콘크리트 벽 줄눈
    ctx.strokeStyle = 'rgba(200,220,220,0.045)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let y = 110; y < 470; y += 48) { ctx.moveTo(0, y); ctx.lineTo(960, y); }
    for (let r = 0; r < 8; r++) {
      for (let x = 20 + (r % 2) * 70; x < 960; x += 140) {
        ctx.moveTo(x, 110 + r * 48); ctx.lineTo(x, 158 + r * 48);
      }
    }
    ctx.stroke();
    // 천장
    ctx.fillStyle = '#04080a';
    ctx.fillRect(0, 0, 960, 86);
    // 전구
    ctx.strokeStyle = '#1d262a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(480, 84);
    ctx.lineTo(480, 118);
    ctx.stroke();
    const flick = (Math.sin(t * 9.0) > 0.93 ? 0.35 : 1) * (0.9 + 0.1 * Math.sin(t * 2.3));
    glow(ctx, 480, 128, 190, '255,205,130', 0.34 * flick);
    circle(ctx, 480, 126, 9, 'rgba(255,226,170,' + (0.55 + 0.45 * flick) + ')');
    // 바닥
    g = ctx.createLinearGradient(0, 468, 0, 600);
    g.addColorStop(0, '#1b2429');
    g.addColorStop(1, '#090d10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 468, 960, 132);
    ctx.fillStyle = 'rgba(230,190,60,0.2)';
    ctx.fillRect(0, 540, 960, 9);
    ellipse(ctx, 480, 544, 230, 38, 'rgba(255,205,130,' + (0.08 * flick) + ')');

    // 왼쪽 철제 선반 (130..392)
    ctx._t = t;
    drawStorageShelf(ctx, 130, 168, 262, 340, anom === 'boxes');
    // 오른쪽 박스 더미
    drawBoxStack(ctx, 736, 330, 104, 186);
    // 창고 철문
    drawBackDoor(ctx, anom === 'backdoor', t);
    // 바닥 그림자 / 먼지
    ellipse(ctx, 480, 512, 130, 14, 'rgba(0,0,0,0.25)');
    ellipse(ctx, 230, 520, 120, 14, 'rgba(0,0,0,0.3)');
    ellipse(ctx, 790, 520, 60, 10, 'rgba(0,0,0,0.3)');
  }

  /* ---------------- CAM 4 · 골목길 ---------------- */
  function drawCam4(ctx, st, now, mini) {
    const t = now / 1000;
    const anom = st.cams.cam4.anomaly ? st.cams.cam4.anomaly.typeId : null;
    ctx.fillStyle = '#04070a';
    ctx.fillRect(0, 0, 960, 600);

    // 먼 끝 안개
    let g = ctx.createLinearGradient(0, 160, 0, 460);
    g.addColorStop(0, '#0a131c');
    g.addColorStop(1, '#05080c');
    ctx.fillStyle = g;
    ctx.fillRect(420, 140, 250, 340);
    glow(ctx, 540, 300, 96, '160,190,215', 0.16);
    circle(ctx, 540, 292, 5, 'rgba(190,215,235,0.5)');

    // 왼쪽 담벼락
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(60, 0); ctx.lineTo(468, 238); ctx.lineTo(468, 432); ctx.lineTo(60, 640);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#1c1413';
    ctx.fillRect(60, 0, 420, 640);
    for (let i = 0; i < BRICKS.length; i++) {
      const b = BRICKS[i];
      ctx.fillStyle = b.c;
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let r = 0; r <= 20; r++) { ctx.moveTo(60, r * 32); ctx.lineTo(480, r * 32); }
    for (let r = 0; r < 20; r++) {
      const off = (r % 2) * 42;
      for (let c = -1; c < 7; c++) {
        const x = 100 + off + c * 84;
        ctx.moveTo(x, r * 32); ctx.lineTo(x, r * 32 + 28);
      }
    }
    ctx.stroke();
    // 담벼락 손 그림자 (이상)
    if (anom === 'wallshade') {
      const creep = Math.sin(t * 0.5) * 4;
      ctx.save();
      ctx.translate(246 + creep, 296);
      ctx.fillStyle = 'rgba(3,4,7,0.78)';
      // 손목 그림자
      ctx.beginPath();
      ctx.moveTo(-40, 60); ctx.lineTo(-96, 280); ctx.lineTo(20, 290); ctx.lineTo(38, 74);
      ctx.closePath();
      ctx.fill();
      // 손바닥
      ctx.beginPath();
      ctx.ellipse(0, 0, 58, 74, -0.12, 0, Math.PI * 2);
      ctx.fill();
      // 손가락 5개
      const fingers = [[-46, -52, -1.98, 112, 24], [-14, -68, -1.62, 136, 26], [18, -64, -1.3, 120, 25], [46, -44, -1.0, 90, 22], [-62, 6, -2.42, 76, 22]];
      for (let i = 0; i < fingers.length; i++) {
        const f = fingers[i];
        const wig = Math.sin(t * 1.3 + i * 1.1) * 0.07;
        const len = f[3] + Math.sin(t * 1.1 + i) * 6;
        ctx.save();
        ctx.translate(f[0], f[1]);
        ctx.rotate(f[2] + wig);
        rrPath(ctx, -f[4] / 2, -len, f[4], len + 18, f[4] / 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    ctx.restore();

    // 오른쪽 벽 (매장 뒷벽)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(900, 0); ctx.lineTo(600, 232); ctx.lineTo(600, 438); ctx.lineTo(900, 640);
    ctx.closePath();
    ctx.clip();
    g = ctx.createLinearGradient(600, 0, 900, 0);
    g.addColorStop(0, '#1a2630');
    g.addColorStop(1, '#101820');
    ctx.fillStyle = g;
    ctx.fillRect(600, 0, 300, 640);
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 640; x < 900; x += 46) { ctx.moveTo(x, 0); ctx.lineTo(x, 640); }
    ctx.stroke();
    // 배관
    fillRR(ctx, 790, 0, 12, 640, 4, '#2c3b47');
    fillRR(ctx, 744, 180, 9, 460, 4, '#26333d');
    for (let y = 160; y < 620; y += 90) fillRR(ctx, 784, y, 24, 8, 3, '#3d4e5c');
    fillRR(ctx, 740, 260, 17, 8, 3, '#3d4e5c');
    // 실외기
    fillRR(ctx, 646, 292, 78, 58, 6, '#2b3944');
    strokeRR(ctx, 646, 292, 78, 58, 6, 'rgba(150,190,215,0.25)', 2);
    circle(ctx, 685, 321, 21, '#1a252e');
    ctx.strokeStyle = '#44596a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(685 - 18, 321 - 18 + i * 12);
      ctx.lineTo(685 + 18, 321 - 18 + i * 12);
    }
    ctx.stroke();
    // 벽등
    fillRR(ctx, 636, 204, 40, 8, 3, '#3b4c59');
    glow(ctx, 630, 224, 110, '255,205,120', 0.36 + 0.08 * Math.sin(t * 7.3));
    circle(ctx, 630, 222, 7, '#ffe3ad');
    ctx.restore();

    // 바닥
    ctx.beginPath();
    ctx.moveTo(60, 640);
    ctx.lineTo(468, 432);
    ctx.lineTo(600, 438);
    ctx.lineTo(900, 640);
    ctx.closePath();
    g = ctx.createLinearGradient(0, 430, 0, 600);
    g.addColorStop(0, '#131b22');
    g.addColorStop(1, '#070b0f');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,180,200,0.10)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(534, 435); ctx.lineTo(520, 600);
    ctx.moveTo(500, 470); ctx.lineTo(140, 600);
    ctx.moveTo(580, 470); ctx.lineTo(860, 600);
    ctx.stroke();
    // 물웅덩이
    ellipse(ctx, 560, 540, 90, 14, 'rgba(150,190,215,0.10)');
    ellipse(ctx, 430, 520, 46, 8, 'rgba(150,190,215,0.08)');
    ellipse(ctx, 660, 560, 60, 10, 'rgba(150,190,215,0.08)');

    // 쓰레기통 뒤 인영 (이상) — 쓰레기통보다 먼저 그려서 아래가 가려지게
    if (anom === 'figure') {
      const cx = 296;
      const tilt = Math.sin(t * 0.45) * 0.2;
      const bob = Math.sin(t * 0.9) * 3;
      ctx.save();
      ctx.translate(cx, bob);
      ctx.fillStyle = '#04070a';
      // 몸통
      ctx.beginPath();
      ctx.moveTo(-54, 420);
      ctx.quadraticCurveTo(-62, 330, -44, 304);
      ctx.quadraticCurveTo(0, 282, 44, 304);
      ctx.quadraticCurveTo(62, 330, 54, 420);
      ctx.closePath();
      ctx.fill();
      // 긴 팔
      const sw = Math.sin(t * 0.8) * 4;
      ctx.strokeStyle = '#04070a';
      ctx.lineWidth = 13;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-46, 314);
      ctx.quadraticCurveTo(-66 + sw, 360, -60 + sw, 424);
      ctx.moveTo(46, 314);
      ctx.quadraticCurveTo(66 - sw, 360, 60 - sw, 424);
      ctx.stroke();
      // 고개 기울임
      ctx.save();
      ctx.translate(0, 268);
      ctx.rotate(tilt);
      ctx.beginPath();
      ctx.ellipse(0, -26, 27, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      // 희미한 눈
      const blink = Math.sin(t * 1.05) > -0.82 ? 1 : 0.1;
      circle(ctx, -10, -30, 3.6, 'rgba(210,224,226,' + (0.72 * blink) + ')');
      circle(ctx, 10, -30, 3.6, 'rgba(210,224,226,' + (0.72 * blink) + ')');
      ctx.restore();
      ctx.restore();
    }

    // 쓰레기통 (원근감 있게)
    ellipse(ctx, 286, 534, 120, 20, 'rgba(0,0,0,0.4)');
    ctx.beginPath();
    ctx.moveTo(176, 404);
    ctx.lineTo(392, 358);
    ctx.lineTo(392, 486);
    ctx.lineTo(176, 548);
    ctx.closePath();
    g = ctx.createLinearGradient(176, 360, 392, 540);
    g.addColorStop(0, '#283f36');
    g.addColorStop(1, '#12201a');
    ctx.fillStyle = g;
    ctx.fill();
    // 앞면 골격
    ctx.strokeStyle = 'rgba(0,0,0,0.34)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(220, 394); ctx.lineTo(220, 535);
    ctx.moveTo(284, 380); ctx.lineTo(284, 517);
    ctx.moveTo(348, 366); ctx.lineTo(348, 499);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.beginPath();
    ctx.moveTo(176, 404); ctx.lineTo(392, 358); ctx.lineTo(392, 372); ctx.lineTo(176, 420);
    ctx.closePath();
    ctx.fill();
    // 뚜껑
    ctx.beginPath();
    ctx.moveTo(166, 378);
    ctx.lineTo(398, 330);
    ctx.lineTo(402, 350);
    ctx.lineTo(172, 404);
    ctx.closePath();
    ctx.fillStyle = '#34564a';
    ctx.fill();
    fillRR(ctx, 258, 348, 34, 8, 4, '#1a2b24');
    // 바퀴
    circle(ctx, 196, 552, 12, '#0a0d10');
    circle(ctx, 196, 552, 5, '#77838b');
    circle(ctx, 372, 500, 11, '#0a0d10');
    circle(ctx, 372, 500, 4.5, '#77838b');
    // 쓰레기봉투
    ellipse(ctx, 420, 512, 26, 18, '#0d1218');
    ellipse(ctx, 444, 520, 20, 15, '#10161d');
    // 플라스틱 상자 (오른쪽)
    drawCrate(ctx, 742, 536, 84, 40, '#2f4d6e');
    drawCrate(ctx, 750, 498, 70, 38, '#584534');
    drawCrate(ctx, 756, 462, 58, 36, '#2f4d6e');

    // 낮게 깔린 안개
    for (let i = 0; i < 3; i++) {
      const ox = ((t * 14 + i * 150) % 500) - 120;
      ellipse(ctx, 470 + Math.sin(t * 0.2 + i) * 30 + ox * 0.2, 566 - i * 14, 240, 26, 'rgba(150,180,205,0.045)');
    }
  }

  function drawCrate(ctx, x, y, w, h, color) {
    fillRR(ctx, x, y, w, h, 4, color);
    strokeRR(ctx, x, y, w, h, 4, 'rgba(0,0,0,0.35)', 2);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 8 + i * (w - 16) / 4 + 2, y + 6, 5, h - 12);
    ctx.fillStyle = 'rgba(255,255,255,0.1)';
    ctx.fillRect(x + 3, y + 3, w - 6, 3);
  }

  /* ---------------- 신호 없음 ---------------- */
  function drawNoSignal(ctx, now, mini) {
    ctx.fillStyle = '#030507';
    ctx.fillRect(0, 0, 960, 600);
    let s = (Math.floor(now / 90) * 2654435761) >>> 0;
    for (let i = 0; i < 220; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const x = (s >>> 8) % 960;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const y = (s >>> 8) % 600;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const rr = ((s >>> 14) % 40) + 4;
      ctx.fillStyle = ((s >>> 20) & 1) ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.5)';
      ctx.fillRect(x, y, rr * 2, 3);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    for (let y = 0; y < 600; y += 4) ctx.fillRect(0, y, 960, 1);
    if (!mini) {
      const flash = Math.sin(now / 260) > 0.3;
      ctx.font = '900 46px ' + MONO;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = flash ? 'rgba(170,190,205,0.85)' : 'rgba(120,140,155,0.45)';
      ctx.fillText('NO SIGNAL', 480, 286);
      ctx.font = font(15, 700);
      ctx.fillStyle = 'rgba(140,160,175,0.6)';
      ctx.fillText('전원이 차단되었습니다 — 차단기를 올리세요', 480, 330);
    } else {
      ctx.fillStyle = 'rgba(120,140,155,0.5)';
      ctx.fillRect(380, 272, 200, 40);
    }
  }

  /* ---------------- 후처리 ---------------- */
  function postFx(ctx, st, view, now, mini) {
    if (view !== 'counter') {
      if (!mini) {
        // 주사선
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        for (let y = 0; y < 600; y += 4) ctx.fillRect(0, y, 960, 1);
      }
      // 어둠
      ctx.fillStyle = 'rgba(2,5,10,0.24)';
      ctx.fillRect(-200, -200, 1400, 1000);
      // 야간투시 (본 화면만)
      if (st.nightVision && !st.blackout && !mini) {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = 'rgb(118,255,160)';
        ctx.fillRect(-200, -200, 1400, 1000);
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(0,110,55,0.20)';
        ctx.fillRect(-200, -200, 1400, 1000);
        ctx.restore();
      }
      if (!mini) {
        // 정적 노이즈
        let s = (Math.floor(now / 90) * 2654435761) >>> 0;
        for (let i = 0; i < 60; i++) {
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          const x = (s >>> 8) % 960;
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          const y = (s >>> 8) % 600;
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          ctx.fillStyle = ((s >>> 20) & 1) ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.22)';
          ctx.fillRect(x, y, 3, 2);
        }
        // 가끔 지나가는 글리치 띠
        const gl = Math.sin(now / 1700) * Math.sin(now / 530);
        if (gl > 0.93) {
          ctx.fillStyle = 'rgba(190,255,225,0.07)';
          ctx.fillRect(0, (now / 7) % 600, 960, 16);
        }
        // 비네트
        const vg = ctx.createRadialGradient(480, 300, 190, 480, 300, 640);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,0.62)');
        ctx.fillStyle = vg;
        ctx.fillRect(-200, -200, 1400, 1000);
      }
      return;
    }
    // 카운터
    if (st.blackout) {
      ctx.fillStyle = 'rgba(2,4,8,0.84)';
      ctx.fillRect(0, 0, 960, 600);
      glow(ctx, 660, 128, 170, '255,42,52', 0.24 + 0.08 * Math.sin(now / 480));
      glow(ctx, 480, 300, 300, '60,90,120', 0.06);
    } else if (st.flashlight) {
      ctx.fillStyle = 'rgba(3,6,12,0.06)';
      ctx.fillRect(0, 0, 960, 600);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const lg = ctx.createRadialGradient(480, 590, 30, 480, 540, 620);
      lg.addColorStop(0, 'rgba(255,232,180,0.26)');
      lg.addColorStop(0.5, 'rgba(255,225,165,0.09)');
      lg.addColorStop(1, 'rgba(255,225,165,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, 960, 600);
      ctx.restore();
    } else {
      ctx.fillStyle = 'rgba(3,7,13,0.4)';
      ctx.fillRect(0, 0, 960, 600);
    }
    if (!mini) {
      const vg = ctx.createRadialGradient(480, 330, 210, 480, 330, 650);
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, 960, 600);
    }
  }

  /* ---------------- 캔버스 준비 / 공개 API ---------------- */
  function prep(canvas, dprCap) {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap || 2);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.lineCap = 'butt';
    ctx.clearRect(0, 0, w, h);
    const s = Math.max(w / W, h / H);
    ctx.setTransform(s, 0, 0, s, (w - W * s) / 2, (h - H * s) / 2);
    return { ctx: ctx, w: w, h: h };
  }

  function drawInto(ctx, st, view, now, mini) {
    if (st.blackout && view !== 'counter') {
      drawNoSignal(ctx, now, mini);
      return;
    }
    if (view === 'counter') drawCounter(ctx, st, now, mini);
    else if (view === 'cam1') drawCam1(ctx, st, now, mini);
    else if (view === 'cam2') drawCam2(ctx, st, now, mini);
    else if (view === 'cam3') drawCam3(ctx, st, now, mini);
    else if (view === 'cam4') drawCam4(ctx, st, now, mini);
    postFx(ctx, st, view, now, mini);
  }

  function drawView(canvas, st, now) {
    updateAnim(st, now);
    const p = prep(canvas, 2);
    drawInto(p.ctx, st, st.view, now, false);
  }

  function drawThumb(canvas, st, cam, now) {
    const p = prep(canvas, 1.5);
    drawInto(p.ctx, st, cam, now, true);
  }

  const CTX = {
    W: W, H: H,
    drawView: drawView,
    drawThumb: drawThumb,
    getShutterPos: function () { return shutterPos; },
    getLastNow: function () { return lastNow; }
  };
  if (typeof module === 'object' && module.exports) module.exports = CTX;
  else (typeof window !== 'undefined' ? window : globalThis).MCRender = CTX;
})();
