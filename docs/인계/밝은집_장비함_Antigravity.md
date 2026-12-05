# 밝은 집 옆 장비함 각인 인계 기록 (Antigravity)

- **카드**: `bright-case-inscription` (원고 `docs/출애굽기/원고/13_흑암과_빛이_있는_거처.md` 2판 3·4·8절, 원본 `7703291` 스냅숏의 `e9f1ced` 판 · 목회자 미감수)
- **제출 브랜치**: `antigravity/exodus-bright-case`
- **제출 파일 (3건 한정)**:
  - `web/expedition/bright-case.js`
  - `web/expedition/bright-case-preview.html`
  - `docs/인계/밝은집_장비함_Antigravity.md`

## 1. 구현 요약 (`web/expedition/bright-case.js`)

- 전역 API: `window.BrightCase.open(root, { place, markedHome, lamp, shade, alreadyRead, reducedMotion, onRead })`
- **열림 조건과 잠금**:
  - `place === 'bright-home'` 이고 `markedHome === true`, `lamp === true`, `shade === true` 네 조건이 모두 정확히 `true`일 때만 여행자 장비함 안쪽을 표시한다.
  - 빠진 값(`undefined`, `null`, `{}`), 오래된 저장, 불리언이 아닌 값(`1`, `'yes'`), 어두운 골목(`place: 'dark-alley'`), 표식 전(`markedHome: false`), 등불·가리개 미보유(`lamp: false` / `shade: false`)에서는 없던 장비를 지급하지 않고 `root`를 완전히 비워 둔다(`childNodes.length === 0`, `innerText === ''`).
  - 같은 `root`에 다시 호출하면 `WeakMap`에 보관한 이전 리스너와 DOM을 먼저 제거해 앞 장면이 남지 않는다.
- **두 도구 조작과 새긴 글 기록**:
  - `data-tool="lamp"`(08 기름 등불 맞대기)와 `data-tool="shade"`(11 가리개 맞추기)를 어느 순서로 눌러도 된다. 두 버튼 모두 높이 `58px` 이상 터치 대상과 키보드(`Enter`/`Space`) 초점·상태 안내(`role="status"`)를 제공한다.
  - 한 도구만 켰을 때는 장비함 안쪽 상태 안내만 바뀌고 `data-inscription`은 숨김 상태를 유지한다.
  - 두 도구를 모두 맞추면 `data-inscription`에 원고 8절 문구 그대로 `『탐험대 이야기』 밝은 집 옆에서 등불과 가리개로 장비함 안의 새긴 글을 읽었어요.`를 표시하고 `onRead()`를 첫 완성에서 정확히 1회만 호출한다. 이후 추가 탭·클릭에서는 다시 호출하지 않는다.
  - `alreadyRead: true`로 복원하면 두 도구가 맞춰진 화면과 새긴 글을 바로 보여 주며 `onRead()`는 호출하지 않는다(`0회`).
- **격리와 규칙 준수**:
  - 모든 조명·그림·가리개·미세 전환은 `.bo-bc-case` 및 `.bo-bc-interior`(`overflow: hidden; contain: layout paint`, SVG `<clipPath>`) 안쪽에만 그린다.
  - `position: fixed`, 바깥 배경·`body`·`html` 스타일 변경, 해·하늘·외부 빛줄기 표현, ‘고센’ 표기, 가족 질문·본편 정답, 도감·부속·보상·가족 카드 수정이 전혀 없다.

## 2. 오프라인 미리보기 (`web/expedition/bright-case-preview.html`)

- 외부 네트워크 자원 없이 로컬에서 `./bright-case.js`만 불러 실행된다.
- 위치(`bright-home` / `dark-alley` / 누락), 표식(`markedHome`), 기존 장비(`lamp`, `shade`), 읽음 복원(`alreadyRead`), 동작 줄이기(`reducedMotion`)와 빠른 프리셋 8종(`열림(기본)`, `읽음 복원`, `어두운 골목`, `표식 전`, `등불 없음`, `가리개 없음`, `오래된 저장({})`, `동작 줄이기`) 및 `같은 자리 다시 열기`를 화면에서 바로 전환해 확인할 수 있다.

## 3. 항목별 점검 결과

| 점검 항목 | 확인 조건 | 결과 |
|---|---|---|
| 작은 세로·가로 화면 | 오프라인 미리보기 `320×568`, `360×640`(세로), `844×390`(가로) | 가로 넘침 0건(`scrollWidth <= innerWidth`), 두 도구 버튼 터치 크기 모두 `48px` 이상, 콘솔·페이지 오류 0건 |
| 잠금과 재열기 | `{}`, `null`, `undefined`, `dark-alley`, `markedHome:false`, `lamp:false`, `shade:false`, 비불리언 값 및 완료 후 같은 `root` 재호출 | 모든 잠금 조건에서 `root` 자식 0개·`innerText` 빈 문자열·보이는 `[data-tool]` 0개·`onRead` 0회. 재호출 시 앞 장면 잔여 없음 |
| 두 순서와 복원 | `lamp → shade`, `shade → lamp`, 미완성 토글, 키보드 완주, 완료 후 재탭, `alreadyRead:true` | 두 순서 모두 첫 완성에서만 `onRead` 1회 호출, `data-inscription`이 원고 8절 문구와 글자 단위 일치. `alreadyRead:true`는 문구 즉시 표시 및 `onRead` 0회 |
| 일반 / 동작 줄이기 / 무음 | `reducedMotion: false` / `reducedMotion: true` · 오디오 미사용 | `reducedMotion: true`에서 내부 `transitionDuration: 0s` 확인, 무음·저동작 상태에서 두 순서 완주 정상 |
| 화면 밖 번짐 없음 | `.bo-bc-case`·`.bo-bc-interior` 경계 및 `body`/`html` 계산 스타일 비교 | `overflow: hidden`, `contain: layout paint` 적용, 내부 모든 요소 경계 초과 `0px`(`maxDelta: 0`), `body` 배경(`rgb(233, 226, 212)`)과 `filter: none` 전·중·후 무변경 |

## 4. 실물 기기 검증 여부 및 남은 일

- **실물 기기 검증 여부**: **실물 휴대폰 기기 미사용** (Windows 데스크톱 환경의 Playwright headless Chromium 모바일 터치 에뮬레이션 `320×568`·`360×640`·`844×390`, `hasTouch: true`, `isMobile: true`, `offline: true`에서 점검했다).
- **남은 일**: 실물 휴대폰 터치 확인, M13 원고 2판의 목회자 감수 및 본편 통합 시 연결 확인.

## 5. 실행한 자동 검증

- 공식 대기열 독립 검증기 (`dwelling-check.cjs bright-case-inscription`):
  - 결과: **`밝은 집·장비·발견 조건, 두 조작 순서, 복원과 저동작 통과`**
- 저장소 빠른 점검 (`node tools/check.js`, 문법 131개 파일 및 묶기 통과; ‘확인 필요 1건’은 이 브랜치의 기존 선행 커밋이 `main` 대비 `docs/00_공통규칙서.md`, `web/js/content.js`를 포함한 데 따른 경고이며 이번 커밋에서는 건드리지 않음):

```text
점검 종류: 빠른 · 통과 4/5 · 확인 필요 1
점검 결과: 합격 (확인 필요 1건)
```
