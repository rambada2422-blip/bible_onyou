# 유월절 본편 · 세 친구 짐 꾸리기 연결 인계 기록 (Antigravity)

- **카드**: `departure-pack-palace` (근거: 제작표 14 · `docs/출애굽기/원고/14_유월절의_밤과_출발.md` 2판 3·4·8절, 목회자 미감수)
- **제출 브랜치**: `antigravity/exodus-departure-palace`
- **선행 모듈 보존**: `web/expedition/departure-pack.js` 무수정 유지 (`f1a36f1` · SHA-256 `2f40a6ef9ceaafa61bd351887eccfb805905eb47feb727f1ac3e02a070250f4e`)
- **변경 파일 (허용 5건 한정, 빌드 산출물 미커밋)**:
  - `web/index.html`
  - `tools/build.js`
  - `web/js/palace-midnight.js`
  - `web/js/palace.js`
  - `docs/인계/유월절_짐_본편연결_Antigravity.md`

## 1. 연결 구조 요약

- **두 입구 공통 탑재**:
  - 일반 웹 입구(`web/index.html`)와 단일 파일 빌드(`tools/build.js` → `dist/preview.html`) 모두에서 `web/expedition/departure-pack.js`를 `js/palace-midnight.js` 직전에 불러와 같은 코드를 실행한다.
- **노출 시점과 선택형 진입 (`web/js/palace-midnight.js`)**:
  - 문 표식(`door`), 애굽의 밤(`mourn`), 표식이 있는 집(`sheltered`), 바로의 명령(`command`), 오답/비교(`compare`) 화면에서는 **세 친구 짐 꾸리기** 버튼과 타이머를 전혀 노출하지 않는다.
  - 바로의 명령(출 12:31–32) 뒤 단서 맞추기에서 정답을 골라 `view === 'family'`(‘꾸러미를 들고 떠나는 가족’)가 열릴 때만 기존 **짐을 꾸린 백성 · 출 12:34** 버튼 옆에 선택형 **세 친구 짐 꾸리기** 버튼을 둔다. 기존 하단 다음 버튼(**출발 행렬 살펴보기**)도 그대로 유지한다.
- **모듈 호출·저장 복원·행렬 관찰 이동**:
  - **세 친구 짐 꾸리기**를 누르면 `window.DeparturePack.open(packHost, { phase: 'after-call', tier, reducedMotion, saved, onChange, onReady })`를 호출한다.
  - 플레이 중인 연령(`t1→0`, `t2→1`, `t3→2`, 미선택 시 기본 `1`)과 시스템 동작 줄이기(`prefers-reduced-motion: reduce`)를 그대로 전달한다.
  - 개인 짐 JSON 상태만 왕궁 기존 저장기(`app.state.palace.midnightPack`, `app.save()`)에 별도로 저장하며 표식·성경 답·역사·보상은 건드리지 않는다.
  - 완료(또는 확정 `saved` 복원) 시 **행렬 관찰로** 버튼을 표시해 기존 출발 행렬 파노라마(`view === 'road'`, 가축·아이 관찰경 및 수첩)로 바로 이어진다.
- **화면 전환·이탈 정리 (`web/js/palace-midnight.js`, `web/js/palace.js`)**:
  - `app.palaceMidnight.cleanup()`을 두고 `field()` 전환, `palace.js`의 `stop()`(이전/다음/장면 전환/오답 비교/나가기)과 `play()`(답 장면 영상 다시 보기)에서 반드시 `handle.destroy()`를 호출해 진행 중이던 타이머·콜백을 즉시 취소한다.

## 2. 두 입구 및 경로별 점검 결과

| 점검 항목 | 확인 경로·화면 | 결과 |
|---|---|---|
| 일반 입구 · 빠른 쪽 (`near`) | `index.html#palace-midnight` · `360×740` 세로 · 일반 모션 | `door`→`mourn`→`sheltered`→`command`→`compare` 전 구간 잠금 확인. `family`에서 **세 친구 짐 꾸리기**→`open` 구간 탭→`near` 합류→새로고침 후 재진입 시 타이밍 재시작 없이 `near` 복원→**행렬 관찰로**→`road` 가축 단서 기록 통과 |
| 단일 파일 미리보기 · 늦은 쪽 (`long`) | `dist/preview.html#palace-midnight` · `740×360` 가로 · 동작 줄이기(`reduce`) | 전 구간 잠금 확인. `family`에서 **세 친구 짐 꾸리기**→`early` 구간 탭→`long` 합류→새로고침 후 `long` 복원(시작 버튼 미노출)→**행렬 관찰로**→`road` 가축 단서 기록 통과 |
| 구버전 저장·중간 이탈·넘침 점검 | `midnightPack` 키 없는 기존 `bo_demo_v1` 저장, `t1(tier=0)`, `360×740`·`740×360` | 구버전 저장에서 `family`·`road` 기본 진행 정상. `세 친구 짐 꾸리기` 진행 중 오답(`compare`) 전환 후 5초 경과해도 취소된 타이머가 완료 저장을 쓰지 않음. 세로·가로 가로 넘침 0건 |
| 기존 열째 재앙 전체 회귀 | `tools/test/full/palace-midnight.js` (`index.html` 및 `preview.html`) | 두 입구에서 문 표식, 49초 영상(재개 포함), 애굽/이스라엘 두 집 전환, 음악 켜기/끄기, 바로의 명령, 단서 맞추기, 출발 행렬 관찰경, 탐험 일지, 유월절 방 복귀, 기존 왕궁 진도 복귀까지 오류 0건 통과 |

## 3. 실물 기기 검증 여부 및 남은 일

- **실물 기기 검증 여부**: **실물 휴대폰 기기 미사용** (Windows 데스크톱 환경의 Playwright headless Chromium 모바일 터치 에뮬레이션 `360×740`·`740×360`, `hasTouch: true`, `isMobile: true`에서 확인했다).
- **남은 일**: 실물 휴대폰 터치 확인, 원고 14 2판 목회자 감수 및 총괄의 `main` 병합 검토.

## 4. 실행한 자동 검증

- 빌드: `node tools/build.js` (`dist/preview.html` 생성 확인, 커밋 제외)
- 공식 통합 검증기 (`departure-palace-check.cjs`):
  - `index.html near 유월절 본편 → 여행자 짐 → 복원 → 행렬 관찰 통과`
  - `preview.html long 유월절 본편 → 여행자 짐 → 복원 → 행렬 관찰 통과`
- 기존 열째 재앙 전체 회귀 (`node tools/test/full/palace-midnight.js`):
  - `열째 재앙 · 두 집·왕궁·행렬 관찰경·인장·기존 진도 및 유월절 복귀 · no errors`
- 저장소 빠른 점검 (`node tools/check.js`, 문법 132개 파일 및 묶기 통과; ‘확인 필요 1건’은 이 브랜치의 기존 선행 커밋이 `main` 대비 `docs/00_공통규칙서.md`, `web/js/content.js`를 포함한 데 따른 경고이며 이번 커밋에서는 허용 5개 파일만 변경):

```text
점검 종류: 빠른 · 통과 4/5 · 확인 필요 1
점검 결과: 합격 (확인 필요 1건)
```
