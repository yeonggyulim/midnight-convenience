# 🏪 새벽 3시의 편의점 (Midnight Convenience)

> 자정(00:00)부터 오전 6시(06:00)까지 — 혼자서 버텨야 하는 여섯 시간.

심야 편의점 알바생이 되어 **CCTV 4채널 관찰 · 이상 현상 신고 · 손님 응대/셔터 · 전력·정신력 관리**로 여섯 시간을 버티는
**오리지널 한국형 공포 서바이벌 웹게임**입니다. (〈야간 순찰〉 시리즈와는 다른 신작·별도 IP, 제목은 가제)

- **단일 파일**: 외부 라이브러리·이미지·폰트·음원 0 — `dist/index.html` 한 장(약 180KB)으로 완결
- **그래픽**: 캔버스 2D 절차적 드로잉(5개 시야 + CCTV 썸네일 4개)
- **사운드**: Web Audio API 절차적 효과음(앰비언트 드론·벨·비프·셔터·심장박동·엔딩) + 음소거 토글(M)
- **무혈·과도한 공포 없음** · 설치/회원가입/결제 없음 · 모바일·데스크톱 무료 플레이
- **한 판 4분 30초** (6스테이지 = 45초×6) · **멀티 엔딩 3종** · **이상 현상 도감 14종**(localStorage 저장)
- **SEO/수익화 기본기**: title·description·OG·Twitter 카드·`VideoGame` JSON-LD·접이식 소개/공략 5개·AdSense 메타/슬롯 자리·`ads.txt`·`robots.txt`·`sitemap.xml`·`og-image.png`

**배포 주소(라이브):** `https://yeonggyulim.github.io/midnight-convenience/` — GitHub Pages(`gh-pages` 브랜치, `dist/` 배포). `node build.js` 기본 주소도 이 주소이며, 다른 주소로 옮길 때는 `node build.js https://<주소>` 로 canonical·og:url·sitemap 을 다시 굽습니다.

- 저장소: `https://github.com/yeonggyulim/midnight-convenience` (public)
- Netlify 프로젝트 `midnight-convenience`는 계정에 만들어 두었지만 Drop 업로드가 연결 오류로 멈춰 있어 "미배포" 상태입니다(2026-12-21). 나중에 Netlify로 옮기면 `node build.js https://midnight-convenience.netlify.app` 로 재빌드해 배포하면 됩니다.

---

## 1. 게임플레이

| 시간 | 하는 일 |
|---|---|
| **시야 전환** | `카운터`(매장 정면, 손님 응대) ↔ `CAM 1~4`(매장 앞 · 냉장고 코너 · 창고 뒤 · 골목길). 탭에는 실시간 미니 화면이 흐르고(약 8fps), 고른 채널은 큰 화면으로 표시됩니다. |
| **손님** | 벨이 울리면 카운터로. 손님 옆의 **17초** 안에 판단합니다. 평범하면 `응대·계산` → **스캔 미니액션**(초록 구간에 커서가 왔을 때 3번 스캔 → 매출). 이상하면 `셔터`로 잠근 뒤 `이상 신고`. |
| **이상 손님 6종** | 그림자 없음 · 같은 말 반복 · CCTV와 다른 모습(카운터에선 평범하지만 CAM 1에선 키 큰 검은 그림자, 카운터의 그림자가 길게 늘어남) · 붉은 눈 · 바닥에 닿지 않는 발 · 얼굴 없음 |
| **CCTV 이상 8종** | CAM 1: 스스로 움직이는 카트 · 유리창의 손자국 / CAM 2: 열린 냉장고 문 · 젖은 발자국 / CAM 3: 반쯤 열린 창고 문 · 박스 사이의 그림자 / CAM 4: 쓰레기통 뒤의 인영 · 담벼락의 손 그림자 |
| **신고** | 지금 보고 있는 채널에 이상이 있으면 `이 채널 신고`. 카운터에서 이상 손님을 신고하려면 **셔터가 먼저 잠겨 있어야** 합니다(성공 시 셔터 자동 열림). 이상이 없는데 신고하면 헛신고. |
| **전력** | 기본 소모 −0.3/s. `야간투시`(CCTV 전용) +1.4/s, `손전등`(카운터 전용) +1.0/s, `셔터` +1.4/s. **장치를 모두 끄면 +1.2/s 회복**, 매시 정각 +8% 보충. 전력 0 → **암전**(정신력 −3.5/s, CCTV NO SIGNAL, 계산 중단) → `⚡ 차단기 리셋`으로 35% 복구. |
| **정신력** | 100에서 시작. 이상 현상 방치 −15 · 이상 손님 방치 −15 · 이상 손님 응대 −25 · 헛신고 −8 · 평범한 손님 오신고 −12 · 암전 −3.5/s. 신고 성공 +9(손님 +7) · 정상 응대 +4. **0이 되면 실종**. |
| **시간** | 00:00 → 06:00, 총 270초(게임 분 360분을 압축). 매시 정각 안내 배너 + 비상 전원 보충. |
| **종료** | 06:00 생존 시 **무사 퇴근**, 아래 조건을 모두 만족하면 **야간 점장 발탁**, 정신력 0 또는 이상 손님을 3번 안으로 들이면 **실종**. |

### 엔딩 3종

| 엔딩 | 조건 |
|---|---|
| **무사 퇴근** (ENDING 1) | 06:00까지 생존 (기본) |
| **야간 점장 발탁** (ENDING 2) | 이상 신고 **5회 이상** · 매출 **₩20,000 이상** · 정신력 **35 이상** · 오응대 **0회** |
| **실종** (ENDING 3) | 정신력 0 (방치·오신고·암전 누적 등) 또는 이상 손님 오응대 3회 |

결과 화면에서 조건별 달성 여부(✔/✘), 8개 통계, 이번 판에 기록한 도감을 보여주고, 최고 기록(엔딩 등급 → 매출 → 도감 수)을 브라우저에 저장합니다.
도감(`이상 현상 도감`, 14종)은 한 번이라도 **정확히 신고한** 이상 현상이 기록되며, 시작 화면에서 확인할 수 있습니다.

### 주요 수치 (엔진 기본값 · `src/engine.js`)

| 항목 | 값 |
|---|---|
| 스테이지 | 45초 × 6 = 270초 (00:00~06:00) |
| 손님 대기 / 이상 현상 시한 | 17초 / 17초 |
| 손님 등장 간격 | 17~23초 (첫 손님 5.5초, 첫 손님은 항상 평범) |
| CCTV 이상 등장 간격 | 16~22초 (첫 이상 12초, 최대 동시 2개, 시간대별 4채널 무작위) |
| 손님 이상 확률 | 시간대별 22% → 36% → 46% → 54% → 60% → 68% (이상 3연속 방지) |
| 스캔 | 상품 3개 · 초록 존 폭 22% · 커서 속도 0.62/s(+0.045/시간) · 상품가 ₩1,100~2,900 |
| 조건 | `manager: { reports: 5, revenue: 20000, sanity: 35, wrongServe: 0 }` |

---

## 2. 조작

| 동작 | 모바일 (터치) | 데스크톱 (키보드) |
|---|---|---|
| 카운터 시야 | `카운터` 탭 | `1` |
| CCTV 채널 | `CAM 1~4` 썸네일 탭 | `2` `3` `4` `5` |
| 야간투시 (CCTV) | 🌙 `야간투시` | `N` |
| 손전등 (카운터) | 🔦 `손전등` | `F` |
| 셔터 잠금/해제 | 🚪 `셔터` | `L` |
| 응대·계산 | 🧾 `응대·계산` | `Space` |
| 스캔 | `스캔` 버튼 | `Space` |
| 이상 신고 | 📢 `이상 신고` / `이상 손님 신고` / `이 채널 신고` | `E` |
| 차단기 리셋 | ⚡ `차단기 리셋` | `B` |
| 음소거 | 우상단 🔊 | `M` |
| 도감 닫기 | `닫기 ✕` | `Esc` |

앱이 `#btnServe`·`#btnReport`·탭·토글을 상황에 맞게 **비활성화/라벨 변경**해 주고, 뷰포트 위에 남은 시간·토스트·근무 일지를 표시합니다.
`?seed=정수&speed=배수` 쿼리로 같은 판을 재현하거나 빠르게 돌려 볼 수 있습니다(디버그 훅 `window.__mc`).

---

## 3. 구조

```
midnight-convenience/
├─ dist/                    ← 배포 산출물 (Netlify Drop / GitHub Pages 에 그대로)
│  ├─ index.html            단일 파일 (CSS·엔진·렌더러·앱 인라인)
│  ├─ og-image.png          1200×630 OG 이미지
│  ├─ ads.txt · robots.txt · sitemap.xml
├─ src/
│  ├─ template.html         HTML 셸 (HUD·뷰·패널·오버레이 3종·접이식 SEO 섹션·메타·JSON-LD·AdSense 자리)
│  ├─ styles.css            다크 네온 테마 · 모바일 390×844 / 데스크톱 1280×800 / 가로 낮은 화면 대응
│  ├─ engine.js             순수 상태 기계(UMD, Node에서 그대로 require) — 스폰·전력·정신력·스캔·신고·엔딩·도감 정의
│  ├─ render.js             캔버스 2D 절차적 렌더러 — 카운터 · CAM1~4 · NO SIGNAL · 후처리(NV/주사선/노이즈/비네트)
│  └─ app.js                DOM UI · 입력 · Web Audio · rAF 루프 · localStorage · 오버레이
├─ test/
│  ├─ engine.test.js        엔진 단위 테스트 32개 (node:test)
│  ├─ playthrough.test.js   봇 완주 테스트 4개 (bot.js)
│  ├─ bot.js                사람처럼 노는 검증용 봇 (지식 제한: 보는 시야에서만 단서 확인)
│  ├─ browser-check.js      Playwright 헤드리스 Chromium 검증 118항목 (모바일 390×844 · 데스크톱 1280×800)
│  └─ visual-tour.js        상태별 시각 검수 스크린샷 투어(screens/tour-*.png)
├─ tools/make_og.py         OG 이미지 생성(PIL)
├─ public/og-image.png      빌드 시 dist로 복사
├─ screens/                 최종 검증(final-*) · 상태별 투어(tour-*) 스크린샷
├─ build.js                 인라인 빌드 (node build.js [배포주소])
├─ package.json
└─ README.md
```

### 아키텍처 메모

- **engine.js 는 DOM/캔버스/오디오를 전혀 모릅니다.** `createGame(seed, cfg)` → `step(st, dt)` 가 `events` 배열에 `customerArrive`·`envAppear`·`scanHit`·`custRepelled`·`ending` 등을 쌓고, `app.js` 가 `drainEvents()` 후 사운드/토스트/로그/오버레이로 해석합니다. 그래서 같은 코드가 Node 테스트·봇·브라우저에서 그대로 돕니다.
- **시드 고정 가능(mulberry32)**: 같은 `seed` 는 같은 스폰·손님 외형·스캔 존을 만듭니다. `window.__mc.pause(true)` 로 정지 후 상태를 직접 세팅해 시각 검수합니다.
- **렌더러**: 모든 장면을 960×600 논리 좌표로 그린 뒤 캔버스 크기에 맞춰 **cover 스케일**(중앙 크롭)합니다. 본 화면은 ~30fps, 썸네일 4개는 ~8fps 로 스로틀해 모바일 발열을 줄였습니다.
- **야간투시**: 채널 장면 위에 multiply(`rgb(118,255,160)`) + lighter 그린을 얹고, 일반 모드는 24% 어둡게 + 주사선/정적 노이즈/글리치 띠를 더합니다. **손전등**은 카운터 장면을 밝히고 따뜻한 원뿔 빛을 더합니다. **암전**이면 카운터는 비상등만 남기고 CCTV 는 NO SIGNAL 정적으로 바뀝니다.
- **셔터**는 카운터의 출입문과 CAM 1 의 유리 전면을 애니메이션으로 덮습니다(셔터 위치는 렌더러가 보간).
- **저장소**: `mc_codex_v1`(해금된 도감 id 배열) · `mc_best_v1`(최고 기록) · `mc_mute_v1`. 모두 localStorage 에만 두고 어디로도 보내지 않습니다.

---

## 4. 빌드·실행

```bash
# 빌드 (기본 주소: https://yeonggyulim.github.io/midnight-convenience)
node build.js

# 실제 배포 주소로 canonical·og:url·sitemap 굽기
node build.js https://<실제-배포-주소>

# 로컬 확인
python3 -m http.server 4173 --directory dist     # → http://127.0.0.1:4173/
# 또는 dist/index.html 을 더블클릭(file://) 해도 동작합니다.
```

빌드는 `src/template.html` 의 `/*__CSS__*/`·`/*__ENGINE__*/`·`/*__RENDER__*/`·`/*__APP__*/`·`__SITE_URL__` 를 치환하고
`dist/index.html`·`ads.txt`·`robots.txt`·`sitemap.xml`·`public/*` 를 씁니다. 스크립트에 `</script` 가 있거나 플레이스홀더가 남으면 빌드가 실패합니다.

---

## 5. 테스트

```bash
# 1) 코어 단위 + 완주 테스트 (Node 22, 내장 test runner) — 36개
node --test test/engine.test.js test/playthrough.test.js

# 2) 실제 브라우저 검증 (Playwright 헤드리스 Chromium) — 118항목
LD_LIBRARY_PATH=/workspace/tmp/libs:/workspace/.tools/chromelibs/root/usr/lib/x86_64-linux-gnu \
  node test/browser-check.js

# 3) 상태별 스크린샷 투어 (선택)
(python3 -m http.server 4173 --directory dist &) ; node test/visual-tour.js
```

> 컨테이너에는 `node` 가 PATH 에 없으므로 `/workspace/.tools/node/bin` 을 PATH 에 추가하고, Playwright 모듈은 `/workspace/.npm/_npx/.../node_modules/playwright` 를 씁니다. 브라우저 공유 라이브러리는 `LD_LIBRARY_PATH` 로 보충합니다.

### 최근 결과 (2026-12-21)

- **단위·완주 36 / 36 통과**: 도감 14종 정의 · 시계(00:00→06:00) · 시야/장치 제한 · 전력 소모량(유휴 회복·NV·손전등·셔터·조합) · 매시 보충 · 정전/차단기/스캔 중단 · CCTV 스폰·17초 방치·신고 성공·헛신고·동시 2개 제한 · 손님 응대 스캔 3개(성공/실패/완료) · 이상 손님 응대 3회 실종 · 셔터→신고 성공·오신고 · 엔딩 3종과 점장 4조건 각각 실패 케이스 · 종료 후 조작 무시 · 시드 결정론 · 40시드 14종 전수 등장 · 봇 완주 6시드(전부 점장 엔딩·블랙아웃 0) · 느린 봇 완주.
- **브라우저 118 / 118 통과** (모바일 390×844 · 데스크톱 1280×800 각 59항목):
  - 문서 가로 오버플로 **0px**(`docSW == vw`), 게임 셸 세로 오버플로 0, 시작 버튼·HUD·뷰·탭·토글·힌트·액션·로그가 모두 뷰포트 안에 표시, 엔딩 화면의 다시 도전 버튼도 화면 안.
  - 시작 → (키보드 3/N/F/M) → 첫 손님 응대·스캔 3개(성공·실패·성공) → CCTV 이상 신고·도감 저장 → 두 번째 손님(mismatch) CAM 1 대조 → 셔터 → 신고 퇴치 → 40배속으로 06:00/정신력 0 엔딩 → 다시 도전 초기화 → 실종 엔딩 → 처음으로 복귀 → 최고 기록 표시까지 실제 클릭으로 완주.
  - 콘솔/페이지 에러 **0건**, 외부 의존 리소스 0(애드센스 스크립트 제외), 배포 HTML 의 외부 `src/href` 는 애드센스 1개뿐, JSON-LD `VideoGame` 파싱, 접이식 상세 5개, OG/애드센스 메타 확인.
- **스크린샷 육안 검수**: `screens/final-*.png`(모바일·데스크톱 각 6장)와 `screens/tour-*.png`(손님 이상 6종 · CCTV 이상 8종 일반/NV · 셔터·신고 · 스캔 · 정전·차단기·NO SIGNAL · 도감 · 시작/수칙 · 엔딩 3종 · 모바일 9장)를 직접 열어 레이아웃·텍스트 겹침·잘림이 없음을 확인. 이 과정에서 반복 손님 말풍선 카운트 기준(도착 시각 기준), 평범한 손님 첫 인사 말풍선 노출, 뜬 손님의 발 간격, 카트 이상 위치/잔상, 스캔 패널과 토스트 겹침을 수정했습니다.

---

## 6. 배포 가이드 (자고 일어나서 바로)

### A. Netlify Drop (가장 빠름, 1분)

1. <https://app.netlify.com/drop> 에 **`projects/midnight-convenience/dist` 폴더**를 통째로 드래그(또는 zip).
2. 임시 주소가 나오면 그 주소로 다시 굽고 재업로드:
   ```bash
   cd projects/midnight-convenience
   node build.js https://<실제-주소>      # canonical·og:url·sitemap·og:image 주소 갱신
   ```
3. Netlify 사이트 설정에서 사이트 이름을 `midnight-convenience` 로 바꾸면 `https://midnight-convenience.netlify.app/` 가 됩니다.
4. (선택) Search Console → `sitemap.xml` 제출, AdSense → `ads.txt` 확인.

### B. GitHub Pages (`gh-pages` 브랜치)

`gh repo create` 는 현재 토큰에 저장소 생성 권한이 없어 막히므로, GitHub 웹 UI 에서 빈 저장소 **`midnight-convenience`** 를 먼저 만든 뒤:

```bash
cd projects/midnight-convenience
# 로컬 git 저장소는 이미 초기화·커밋되어 있습니다 (main 브랜치, user: yeonggyulim).
git remote add origin https://github.com/yeonggyulim/midnight-convenience.git
git push -u origin main

# 주소가 https://yeonggyulim.github.io/midnight-convenience/ 임을 반영해 다시 빌드
node build.js https://yeonggyulim.github.io/midnight-convenience
git add -A && git commit -m "chore: 배포 주소 반영 재빌드"

# dist 폴더만 gh-pages 브랜치로 배포 (Settings → Pages → Branch: gh-pages 활성화)
git subtree push --prefix dist origin gh-pages
```

> 스크린샷(`screens/`, 약 26MB)까지 커밋되어 있습니다. 저장소를 가볍게 유지하려면 `git rm -r --cached screens` 후 `.gitignore` 에 `screens/` 를 추가해도 게임 동작에는 영향이 없습니다.

이후 수정할 때는 `node build.js <주소>` → 커밋 → `git subtree push --prefix dist origin gh-pages` 반복.

### C. 배포 체크리스트

- [ ] `node build.js https://<실제주소>` 로 canonical·og:url·og:image·JSON-LD url 갱신 (현재는 임시 `https://midnight-convenience.netlify.app`).
- [ ] 실주소에서 `og-image.png`·`ads.txt`·`robots.txt`·`sitemap.xml` 200 확인.
- [ ] Google Search Console 소유확인 + sitemap 제출 (네이버 서치어드바이저 메타태그는 필요 시 `<head>` 에 추가).
- [ ] 애드센스: 메타(`google-adsense-account`)·스크립트·`ads.txt` 는 들어 있음. **슬롯**은 `src/template.html` 하단 `#adBelow` 주석을 풀고 `data-ad-slot` 만 교체(플레이 화면 밖·스크롤 아래, 전면광고 없음). Auto ads 사용 시 전면·앵커·사이드레일 OFF 권장(〈야간 순찰〉과 동일한 정책 보호).
- [ ] 실기기(iPhone Safari)에서 오디오·발열·터치 한 번 확인 (`?seed=23&speed=1` 로 빠른 재현 가능).

---

## 7. 알려진 한계 · 후속 아이디어

- 실기기 iOS Safari 의 Web Audio 재생/발열과 구형 안드로이드 브라우저는 미검증(헤드리스 Chromium 기준 검증 완료).
- 도감 힌트는 잠긴 카드에도 표시(수집 유도 목적). 원하면 `src/app.js` `renderCodex` 에서 잠긴 카드힌트를 가릴 수 있음.
- 시리즈/확장 아이디어: 2호점(다른 레이아웃)·낮 근무 반전·주간 CCTV 추가 채널·일별 도전 시드(날짜 시드)·도감 100% 보상 엔딩·토스 인앱 래핑(기존 웹게임 수익화 검토와 연결).
- `?seed`·`?speed`·`window.__mc`(pause/setSpeed/api) 는 테스트·검수용 훅이며 화면에 노출되지 않습니다.
