# 세 친구의 짐 꾸리기 인계 기록 (Antigravity)

- **카드**: `departure-personal-pack` (원고 `docs/출애굽기/원고/14_유월절의_밤과_출발.md` 2판 3·4·8절, 원본 `7703291` 스냅숏 · 목회자 미감수)
- **제출 브랜치**: `antigravity/exodus-departure-pack`
- **제출 파일 (3건 한정)**:
  - `web/expedition/departure-pack.js`
  - `web/expedition/departure-pack-preview.html`
  - `docs/인계/출발_세친구의짐_Antigravity.md`

## 1. 구현 요약 (`web/expedition/departure-pack.js`)

- 전역 API: `window.DeparturePack.open(root, { phase, tier, reducedMotion, saved, onChange, onReady })`
- **단계 잠금과 정리**:
  - `phase === 'after-call'`(바로의 부름 뒤)일 때만 세 시간 여행자의 개인 가방 정리 화면을 그린다.
  - `phase: 'night'`(닫힌 쉼터), 기타 단계, 누락·잘못된 옵션, 같은 `root` 재사용에서는 기존 DOM·타이머(`setTimeout`)·애니메이션 프레임(`requestAnimationFrame`)·이벤트 리스너를 모두 정리해 `root`를 비우고, 타이머 시작이나 정답 노출·늦은 콜백을 막는다.
- **연령별 타이밍 길이 (모두 8초 이내 종료, 손 조작 가능)**:

| 연령 단계 (`tier`) | 준비 구간 (`early`) | 맞춤 창 (`open`) | 창 종료(무입력 `long`) |
|---|---|---|---|
| `0` · 8~10세 | `0.0초 ~ 1.4초` | `1.4초 ~ 4.6초` (**`3.2초`**) | `4.6초` |
| `1` · 11~14세 | `0.0초 ~ 1.5초` | `1.5초 ~ 3.7초` (**`2.2초`**) | `3.7초` |
| `2` · 15~17세 | `0.0초 ~ 1.6초` | `1.6초 ~ 3.0초` (**`1.4초`**) | `3.0초` |

- **두 합류 길과 규칙 준수**:
  - `[data-pack-start]`를 누르면 가방 끈과 버클·신호가 움직이고 `[data-pack-tie]`가 `data-pack-window="early"`로 열린다. 맞춤 창에서 `data-pack-window="open"`으로 바뀌며 이때 한 번 누르면 **`near`**(`[data-pack-route="near"]`, 가까이 뒤따라 합류), 너무 일찍(`early`) 누르거나 창이 끝날 때까지 입력이 없으면 **`long`**(`[data-pack-route="long"]`, 조금 더 걸어 합류)을 표시한다.
  - 두 길 모두 세 여행자의 가방 정리와 뒤따르는 길만 다르며, 보호·바로의 부름·백성의 출발 시각 단정 없음·역사 진행·보상·가족 카드·이전 장비 유무에 영향을 주지 않는다.
  - `reducedMotion: true`(또는 OS 동작 줄이기)에서는 이동 게이지를 숨기고 정지 신호등(`1. 준비` → `2. 지금 묶기` → `3. 합류`)과 전환 시간 `0s`로 동일한 타이밍 조작을 제공한다.

## 2. 항목별 점검 결과

| 점검 항목 | 확인 방법 | 결과 |
|---|---|---|
| 두 합류 길 (`near` / `long`) | `tier 0·1·2`에서 `open` 구간 탭(`near`)과 `early` 탭(`long`) 실행 | `near`·`long` 각 짧은 합류 장면과 `[data-pack-route]` 정상 표시, `onReady` 1회 보고 |
| 연령별 타이밍 길이 | 가상 시계(`page.clock`)로 `early → open → timeout` 경계 검증 | `tier 0(3.2초) > tier 1(2.2초) > tier 2(1.4초)` 확인, 세 단계 모두 `8초` 이내 종료 |
| 무입력 (시간 만료) | `[data-pack-start]` 뒤 무입력 상태에서 `8.1초` 진행 | 자동 만료 후 `[data-pack-route="long"]` 표시 및 `onReady('long')` 1회 보고 |
| 빠른 두 번 누름 (연타) | `[data-pack-start]` 연속 2회 클릭, `open` 구간에서 `[data-pack-tie]` 연속 2회 클릭 후 `8초` 추가 경과 | 중복 타이머 없음, `onReady('near')` 정확히 1회만 보고 |
| 저장 복원·중간 이탈 복귀 | 확정 `saved` 재전달, 진행 중 `saved({status:'packing',route:null})`, 오래된 저장(`{}`) | 확정 `saved`는 `[data-pack-route]` 즉시 복원·`onReady` `0회`. 진행 중·오래된 저장은 `[data-pack-start]`부터 다시 참여 |
| 이전 장면 이탈 후 늦은 콜백 | `[data-pack-start]` 직후 `phase: 'night'` 및 같은 `root` 재호출 뒤 `8.1초` 경과 | `root` 빈 상태 유지(또는 새 대기 화면 유지), 늦은 `onReady` 콜백 `0건` |
| `360×640`·`844×390` (및 `320×568`) 조작 | 오프라인 미리보기(`departure-pack-preview.html`)에서 세로·가로 전환, 터치·키보드(`Enter`/`Space`)·저동작 조작 | 가로 넘침 0건(`scrollWidth <= innerWidth`), 시작·묶기 버튼 높이 `48px` 이상, 콘솔·페이지 오류 0건 |

## 3. 실물 기기 검증 여부 및 남은 일

- **실물 기기 검증 여부**: **실물 휴대폰 기기 미사용** (Windows 데스크톱 환경의 Playwright headless Chromium 모바일 터치 에뮬레이션 `320×568`·`360×640`·`844×390`, `hasTouch: true`, `isMobile: true`, `offline: true`에서 확인했다).
- **남은 일**: 실물 휴대폰 터치 확인, 원고 14 2판 목회자 감수 및 본편 M14 동선 연결.

## 4. 실행한 자동 검증

- 공식 대기열 독립 검증기 (`departure-check.cjs`):
  - 결과: **`밤 잠금·세 연령 짐 타이밍·늦은 합류·무입력·복원·시간 취소 통과`**
- 저장소 빠른 점검 (`node tools/check.js`, 문법 132개 파일 및 묶기 통과; ‘확인 필요 1건’은 이 브랜치의 기존 선행 커밋이 `main` 대비 `docs/00_공통규칙서.md`, `web/js/content.js`를 포함한 데 따른 경고이며 이번 커밋에서는 위 3개 파일만 추가):

```text
점검 종류: 빠른 · 통과 4/5 · 확인 필요 1
점검 결과: 합격 (확인 필요 1건)
```
