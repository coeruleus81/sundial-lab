# Sundial Lab · 균시차 시뮬레이터

지구의 공전(뉴턴 중력 수치적분·케플러 방정식)과 자전(좌표 회전)을 시뮬레이션해, 해시계 시간과 시계 시간이 왜 어긋나는지(균시차, Equation of Time)를 직접 관찰하는 웹 앱.

- **🪐 궤도 보기** (`index.html`): 3D 궤도, 공전·자전하는 행성, e·ϖ·ε 를 바꾸며 궤도 모양 관찰
- **📊 수치 분석** (`analysis.html`): 균시차 그래프·성분 분해, 해시계, 아날렘마, 하늘 뷰, 하루 길이, 교차 검증, 엔진 비교

## 바로 열기 (설치 필요 없음)

GitHub Pages 로 배포되어 있다면 브라우저에서 링크만 열면 된다.

```
https://<GitHub 아이디>.github.io/sundial-lab/
```

물리 계산은 모두 브라우저에서 한다. 서버 없이도 모든 화면이 동작한다.
(서버가 없을 때 「실험 저장·공유」는 설정을 링크에 담고, 「기준값과 비교」는 브라우저에서 계산한다.)

## 내 컴퓨터에서 실행 (Node.js 18 이상)

```
npm install
npm start          # http://localhost:3000  (Express 서버 + API)
npm test           # 물리 엔진·API 테스트 (T1~T10)
npm run preview:static   # GitHub Pages 와 같은 정적 버전 미리보기 → http://localhost:4000/sundial-lab/
```

## GitHub Pages 배포

1. GitHub 에서 `sundial-lab` 저장소(Public)를 만들고 이 폴더를 push 한다.
2. 저장소 **Settings → Pages → Build and deployment → Source** 를 **GitHub Actions** 로 바꾼다.
3. `main` 에 push 할 때마다 `.github/workflows/pages.yml` 이 테스트 → 정적 빌드(`_site/`) → 배포를 자동으로 한다.

## 구조

```
physics/   브라우저·Node 공용 물리 엔진 (DOM 없음, 단위 AU·day·rad)
public/    두 페이지와 화면 코드, vendor/three (Three.js r160, MIT)
server/    Express 서버와 API (/api/presets, /api/reference/eot, /api/experiments, /api/validate)
scripts/   정적 빌드·미리보기
test/      node:test 테스트
```
