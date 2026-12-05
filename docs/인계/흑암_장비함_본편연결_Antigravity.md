# 13편 흑암 · 밝은 집 장비함 본편 연결 인계 (Antigravity)

- **카드**: `darkness-palace-gear`
- **브랜치**: `antigravity/exodus-darkness-gear` (기준 커밋 `88555f6` / `ec1b1d6`)
- **근거**: `docs/출애굽기/원고/13_흑암과_빛이_있는_거처.md` 2판 3·4·8절
- **수정 범위 (4건)**:
  - `web/js/palace-darkness.js`
  - `web/index.html`
  - `tools/build.js`
  - `docs/인계/흑암_장비함_본편연결_Antigravity.md`

## 1. 구현 요약

1. **두 입구 모듈 연결 (`web/index.html`, `tools/build.js`)**
   - 기존 검증 모듈 `web/expedition/bright-case.js`를 수정 없이 `web/index.html`과 `tools/build.js`의 `scripts` 목록(`palace-darkness.js` 직전)에 추가해 `web/index.html#palace-darkness`와 `dist/preview.html#palace-darkness` 모두에서 `window.BrightCase.open(...)`을 사용한다.
2. **밝은 집 표식 및 엄격한 장비 조건 (`web/js/palace-darkness.js`)**
   - 밝은 집(`view === 'light'`)에 `data-mark-bright-home` 버튼(`밝은 집에 표식 놓기` / `밝은 집 표식 남김`)을 추가했다. 거처 이동이나 사진 촬영만으로는 표식이 생기지 않으며, 아이가 직접 버튼을 눌러야 `marks.brightHomeMarked = true`로 저장된다.
   - **08 등불 검증 (`hasOwnLamp`)**: 현재 아이 단계(`t1/t2/t3`)에 1:1 대응하는 `onyou.dust-yard.v1.0/1/2` 저장만 읽으며, `lamp === true && kitReturned !== true`일 때만 통과한다. 연령 미지정, 다른 단계 저장, 반납한 저장(`kitReturned: true`), 손상된 JSON에서는 모두 잠긴다.
   - **11 가리개 검증 (`hasCraftedShade`)**: `BO.app2d.state.palace.hailShade === 'crafted'`일 때만 통과한다. 천만 보관(`'cloth'`)하거나 11편 작업대에서 반납(`'returned'`)한 경우 잠긴다.
   - **복원 및 비간섭**: `window.BrightCase.open`의 `onRead`에서 `marks.brightCaseRead = true`를 저장해 새로고침 뒤에도 표식과 읽은 기록이 복원된다. 완료 보상·도감·사진·일지 항목·가족 카드는 늘리지 않으며, 어두운 방·출 10:23 본문·왕궁 진입 및 결과에는 영향을 주지 않는다.

## 2. 실행한 검증 단계 및 결과

- **실물 기기 사용 여부**: **실물 휴대폰 기기 미사용** (Windows 환경 Playwright headless Chromium 모바일 에뮬레이션 `360×740` / `360×640`, `hasTouch: true`, `isMobile: true`, `reducedMotion: 'no-preference' / 'reduce'`에서 실행).

| 검증 항목 | 실행 명령 / 조건 | 결과 |
|---|---|---|
| 오프라인 번들 빌드 | `node tools/build.js` | 통과 (`art.js 2332KB · dist/preview.html 42098KB`) |
| 공식 수락 검사 (`index.html`, `360×740`, `no-preference`) | `b73f9b0:tools/onyou_queue/darkness-palace-gear-check.cjs` | 통과 (`index.html 08 등불·11 가리개 연결, 표식·반납·복원·출 10:23 확인`) |
| 공식 수락 검사 (`preview.html`, `360×740`, `reduce`) | `b73f9b0:tools/onyou_queue/darkness-palace-gear-check.cjs` | 통과 (`preview.html 08 등불·11 가리개 연결, 표식·반납·복원·출 10:23 확인`) |
| 기존 아홉째 재앙 전체 회귀 | `node tools/test/full/palace-darkness.js` | 통과 (`아홉째 재앙 · 두 거처 촬영·왕궁 원문·낭독·음악·복원 · no errors`) |
| 추가 예외·레이아웃 점검 (`preview.html`, `360×640`, `reduce`) | 연령 미지정(`tier=null`), 손상 JSON(`{corrupted`), 천만 보관(`hailShade='cloth'`), 도구 두 개 터치 및 가로 넘침 확인 | 전 항목 잠금/해제 정상, `scrollWidth <= innerWidth`, 콘솔·페이지 오류 0건 |

- 공식 수락 검사에서 확인한 세부 시나리오:
  1. 11편 작업대에서 천 수집 → 가리개 제작(`hailShade === 'crafted'`) 후 13편 밝은 집 진입 → 표식 전 잠금 확인
  2. `[data-mark-bright-home]` 터치 후 장비함 열림 확인 (등불만 맞대면 각인 비노출)
  3. 다른 단계(`v1.0`) 등불만 있는 경우 잠금 / 반납한 등불(`kitReturned: true`) 잠금 확인
  4. 본인 단계(`v1.1`) 등불 + 가리개 맞춤 시 `『탐험대 이야기』 밝은 집 옆에서 등불과 가리개로 장비함 안의 새긴 글을 읽었어요.` 노출 및 새로고침 후 복원 확인
  5. 어두운 방 전환 시 잠금 유지 및 `두 거처의 기록 · 출 10:23` 정상 열람 확인
  6. 11편 작업대에서 가리개 반납(`hailShade === 'returned'`) 후 밝은 집 재진입 시 다시 잠금 확인
