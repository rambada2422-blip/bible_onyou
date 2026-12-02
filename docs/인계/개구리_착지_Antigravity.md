# 개구리 착지 흔적 인계 기록 (Antigravity)

- **카드**: `frog-landing-effects` (지시 2판, 원고 `07_개구리가_들어온_집.md` 3판 기준, 원본 `8929ee4` · 목회자 미감수)
- **브랜치**: `antigravity/exodus-frog-landing`
- **제출 파일 (3건)**:
  - `web/expedition/frog-landing.js`
  - `web/expedition/frog-landing-preview.html`
  - `docs/인계/개구리_착지_Antigravity.md`

## 1. 모듈 설계 (`web/expedition/frog-landing.js`)

- 전역 API: `window.FrogLanding.draw(ctx, { surface, progress, x, y, radius, reducedMotion, bowlSeen, aftermath })`
- **노출 조건 (원고 3판 M7 반영)**:
  - `water`: `bowlSeen`/`aftermath`와 무관하게 수로의 물결을 그린다(발견 전에도 수로 물결 표시).
  - `dough`: **`bowlSeen === true && aftermath === false`일 때만** 그릇 내부(`radius * 0.88` 타원 클리핑 안쪽)에 가루 윤곽을 그린다.
    - 발견 전(`bowlSeen: false`), 상태 누락(`{}` 또는 `aftermath` 미지정), 간구 이후(`aftermath: true`), 다시 열기에서는 일반·저동작 모드 모든 프레임에서 투명(0픽셀)이다.
- **재질 형태 구분 (색상 없이도 구별)**:
  - `water`: 바깥으로 퍼지는 동심원 타원 물결 2겹 + 초반 물방울 4점.
  - `dough`: 그릇 내부에서 잦아드는 5엽 파형 반죽 눌림 면 + 짧은 점선 가루 테두리 + 가라앉는 가루 알갱이 8점.
- **저동작·결정성·상태 보존**:
  - `reducedMotion: true`에서는 `0 <= progress < 1` 동안 흔들림 없는 고정 윤곽을 유지하고 `progress >= 1`에서 완전히 지운다.
  - 난수나 시각 함수를 쓰지 않아 동일 입력에 항상 동일한 프레임을 생성한다.
  - 미지원 재질(`unknown` 등)과 범위 밖 `progress`(< 0 또는 >= 1)는 조용히 통과하며, `ctx.save()` / `ctx.restore()`로 호출 측 캔버스 상태(`globalAlpha`, `globalCompositeOperation`, `lineWidth`, `strokeStyle`, 변환 행렬)를 그대로 보존한다.

## 2. 단계별로 화면에 보인 것 (`web/expedition/frog-landing-preview.html`)

`360×640`(세로 모바일)과 `844×390`(가로 모바일) 오프라인 미리보기에서 직접 조작해 확인했다.

1. **1단계 · 발견 전 (`bowlSeen=false · aftermath=false`)**
   - 왼쪽 수로: 퍼지는 동심원 물결이 정상 표시됨.
   - 오른쪽 집 안 떡반죽 그릇: 갈색 흙그릇 형태만 보이며, 가루·점프·빛·글·아이콘·목표 표시 등 정답을 암시하는 요소가 전혀 없음.
2. **2단계 · 그릇 안 촬영 (`bowlSeen=true · aftermath=false`)**
   - 왼쪽 수로: 동심원 물결 유지.
   - 오른쪽 그릇: 그릇 내부 반경 안에서만 파형 가루 윤곽과 알갱이가 잦아들며, `진행률 1.00`에서 투명하게 사라짐.
   - `저동작 모드: 켬` 전환 시 물(고정 동심원 2겹)과 반죽(고정 파형 점선 + 가루 8점)이 흔들림 없이 형태만으로 구별되며, `진행률 1.00`에서 둘 다 사라짐.
3. **3단계 · 간구 뒤 빈 그릇 (`bowlSeen=true · aftermath=true`)**
   - 오른쪽 그릇이 다시 완전히 비어 일반·저동작 모드 모두 흔적이 남지 않음.
   - 새로고침 후에도 빈 그릇 상태(`bowlSeen=true · aftermath=true`)가 유지되며, `다시 시작`을 누르면 1단계(`bowlSeen=false · aftermath=false`)로 깨끗이 초기화됨.

## 3. 부하 측정 조건 및 실물 기기 여부

- **실물 기기 여부**: **실물 휴대폰 기기 미사용** (Windows 데스크톱 환경의 Playwright headless Chromium 모바일 에뮬레이션 `360×640` / `844×390`, `hasTouch: true`, `isMobile: true`, `offline: true`에서 측정·확인).
- **부하 측정 조건**: `240×160` 오프스크린 2D 캔버스에서 `surface`를 `water`/`dough`로 번갈아 바꾸며 `progress`를 `0.00~0.98`로 순회해 `window.FrogLanding.draw()`를 연속 **1,000회** 호출 (`radius: 28`, `bowlSeen: true`, `aftermath: false`).
- **측정 결과**: 총 **`12.30ms`**, 호출 1회당 평균 **`0.0123ms`** (60fps 1프레임 예산 `16.67ms`의 약 `0.07%` 수준).

## 4. 실행한 검증

- 공식 대기열 검사기 (`35fd09c:tools/onyou_queue/frog-check.cjs frog-landing`):
  - 결과: **`발견 전·간구 후 그릇 비우기·두 재질·시간 변화·축소 모션·그리기 상태와 끝 프레임 통과`**
  - 확인 항목: `360×640`·`844×390` 가로 넘침 없음, 발견 전 수로 물결 존재, 발견 전/상태 누락/간구 후 `dough` 0픽셀, `water`·`dough` 알파 윤곽 구분(일반/저동작 모두), 결정성, `progress=1` 투명, 미지원 재질 무해 통과, 캔버스 상태 보존, 페이지 오류 0건.
- 미리보기 단계·재시작·새로고침·부하 측정 스크립트:
  - `360×640`·`844×390` 가로 넘침 0건, 단계 1→2→3 전환 및 새로고침 보존·다시 시작 초기화 통과, 콘솔/페이지 오류 0건.
