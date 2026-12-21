/* 단일 dist/index.html 빌드 스크립트
 * CSS·엔진·렌더러·앱을 template.html 한 장에 인라인한다.
 * 사용: node build.js [https://배포주소]
 */
'use strict';
const fs = require('fs');
const path = require('path');

const root = __dirname;
const read = function (p) { return fs.readFileSync(path.join(root, p), 'utf8'); };
const site = String(process.argv[2] || process.env.SITE_URL || 'https://yeonggyulim.github.io/midnight-convenience').replace(/\/+$/, '');

let html = read('src/template.html');
const css = read('src/styles.css');
const engine = read('src/engine.js');
const render = read('src/render.js');
const app = read('src/app.js');

const scripts = [['engine', engine], ['render', render], ['app', app]];
for (let i = 0; i < scripts.length; i++) {
  if (/<\/script/i.test(scripts[i][1])) throw new Error(scripts[i][0] + ' 안에 </script 문자열이 있습니다.');
}
if (/<\/style/i.test(css)) throw new Error('styles.css 안에 </style 문자열이 있습니다.');
if (/__SITE_URL__/.test(html) === false) throw new Error('template.html 에 __SITE_URL__ 자리표시자가 없습니다.');

html = html
  .replace(/__SITE_URL__/g, site)
  .replace('/*__CSS__*/', function () { return css; })
  .replace('/*__ENGINE__*/', function () { return engine; })
  .replace('/*__RENDER__*/', function () { return render; })
  .replace('/*__APP__*/', function () { return app; });

if (/\/\*__(CSS|ENGINE|RENDER|APP)__\*\//.test(html)) throw new Error('치환되지 않은 플레이스홀더가 남았습니다.');

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(dist, 'ads.txt'), 'google.com, pub-9862498556434831, DIRECT, f08c47fec0942fa0\n');
fs.writeFileSync(path.join(dist, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: ' + site + '/sitemap.xml\n');
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(dist, 'sitemap.xml'),
  '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  '  <url>\n' +
  '    <loc>' + site + '/</loc>\n' +
  '    <lastmod>' + today + '</lastmod>\n' +
  '    <changefreq>weekly</changefreq>\n' +
  '    <priority>1.0</priority>\n' +
  '  </url>\n' +
  '</urlset>\n');

// 선택 산출물 (og-image.png) 이 있으면 함께 복사
const pub = path.join(root, 'public');
if (fs.existsSync(pub)) {
  fs.readdirSync(pub).forEach(function (f) {
    const src = path.join(pub, f);
    if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(dist, f));
  });
}

console.log('built dist/index.html — ' + (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB · site=' + site);
console.log('wrote dist/ads.txt · robots.txt · sitemap.xml' + (fs.existsSync(pub) ? ' · public/*' : ''));
