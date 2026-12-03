# 우박 작업대 · 등불 가리개 제작 인계 기록 (Antigravity)

- **카드**: `hail-lamp-shade` (근거: 대표 제작표 11번 · `docs/출애굽기/원고/11_우박과_두_가지_관찰.md` 8절, 원본 `7703291` · 목회자 미감수)
- **제출 브랜치**: `antigravity/exodus-hail-lamp-shade`
- **제출 파일 (허용 3건 한정, 빌드 산출물 미커밋)**:
  - `web/js/palace-hail.js`
  - `web/css/palace-watch.css`
  - `docs/인계/우박_작업대_등불가리개_Antigravity.md`

## 1. 구현 요약

- **첫 집(`shelter`)에서 작업대(`bench`) 진입**:
  - `web/index.html#palace-hail`과 단일 파일 `dist/preview.html#palace-hail`의 첫 집(`view === 'shelter'`)에 선택형 **작업대 살피기** 버튼을 추가했다. 기존 문간 가축 핀(`9:20`), 들에 남은 이들(`9:21`), 처마·우박·고센 밭 진행 경로는 그대로 유지하며 장비 없이도 기본 경로를 끝까지 진행할 수 있다.
- **수집·제작·관찰·반납 상태 (`BO.app2d.state.palace.hailShade`)**:
  - 여행자 장비 상태만 `BO.app2d.state.palace.hailShade`에 저장(`''`/미지정 → `cloth` → `crafted` → `returned`)하며, 우박 본편 관찰 기록(`hailMarks`)·촬영·본문 단서·성경 사건·보상은 전혀 바꾸지 않는다.
  - **수집 전(`''`/미지정)**: 접힌 천과 작업대 위 등불이 보이며, `data-shade-action="take"`(접힌 천 집기)만 활성화된다. 가리개를 미리 지급하지 않으며, 이전 회차 등불 소유 조건도 두지 않는다. `data-shade-action="wrap"`은 비활성화, `data-shade-action="return"`은 숨김·비활성화 상태다.
  - **천 수집(`cloth`)**: `data-shade-action="take"`를 누르면 작업대에서 접힌 천을 집어 펼친 모습으로 바뀌고 `hailShade='cloth'`로 저장된다. 새로고침 후 작업대를 다시 열어도 `cloth` 상태가 유지된다.
  - **가리개 제작(`crafted`)**: `data-shade-action="wrap"`(등불 둘레에 천 두르기)을 누르면 천 가리개가 등불 둘레에 감싸여 불빛을 좁게 모으는 그림으로 바뀌고, 원고 11의 8절 문구 그대로 `『탐험대 이야기』 작업대에서 찾은 천으로 등불 가리개를 만들었어요. 불빛을 좁게 모을 수 있어요.`를 표시한다.
  - **천 반납(`returned`)**: `crafted` 상태에서 나타나는 `data-shade-action="return"`(천을 제자리에)을 누르면 천을 풀어 작업대 제자리에 접어 두고 `hailShade='returned'`로 저장된다.
  - **본편 복귀**: 완성·미완성·반납 어느 단계에서도 **문간으로** 버튼으로 첫 집(`shelter`)으로 즉시 돌아오며, 문간 화면의 상태 배지(천 보관 중 / 등불 가리개 보관 중 / 천 반납 완료)로 현재 장비 상태를 확인할 수 있다.

## 2. 입구별·조건별 점검 결과

| 점검 항목 | 확인 조건 | 결과 |
|---|---|---|
| 일반 입구 (`index.html#palace-hail`) | `360×640` 세로 · 일반 모션 | `shelter`→`작업대 살피기`→`return` 비노출 확인→`take`(`cloth`)→새로고침 복원→`wrap`(`crafted`, 원고 8절 문구 확인)→`문간으로`→새로고침 복원→`return`(`returned`)→`문간으로`→새로고침 복원, `hailMarks` 무변경 및 `문간의 가축 살펴보기`(9:20) 정상 진입 통과 |
| 단일 파일 미리보기 (`dist/preview.html#palace-hail`) | `844×390` 가로 · 동작 줄이기(`reduce`) | 위와 동일한 수집·제작·재시작 복원·반납·본문 복귀 전 과정 통과 |
| 좁은 화면·글자 150%·키보드·저동작 | `320×568`, `360×640`, `844×390`, `html{font-size:150%}`, `prefers-reduced-motion:reduce` | 가로 넘침 0건, 버튼 터치 높이 `48px` 이상, 저동작 전환 시간 `0s`, 키보드(`Enter`/`Space`)만으로 `take`→`wrap`→`return`→`문간으로` 완주 및 `hailMarks` 빈 상태 유지 통과 |
| 기존 일곱째 재앙 전체 회귀 | `tools/test/full/palace-hail.js` (`index.html` 및 `preview.html`) | 문간·우박 영상(57초, 재개 포함)·보리밭/고센 밭 확대경·음악 켜기/끄기·왕궁 결말·탐험 일지·다음 재앙 및 복귀까지 오류 0건 통과 |

## 3. 실물 기기 검증 여부 및 남은 일

- **실물 기기 검증 여부**: **실물 휴대폰 기기 미사용** (Windows 데스크톱 환경의 Playwright headless Chromium 모바일 터치 에뮬레이션 `320×568`·`360×640`·`844×390`, `hasTouch: true`, `isMobile: true`에서 점검했다).
- **남은 일**: 실물 휴대폰 터치 확인, 원고 11 목회자 감수 및 총괄의 `main` 병합 검토.

## 4. 실행한 자동 검증

- 빌드: `node tools/build.js` (`dist/preview.html` 생성 확인, 커밋 제외)
- 공식 검증기 (`hail-shade-check.cjs`):
  - `index.html 천 수집·제작·재시작·반납·본문 복귀 통과`
  - `preview.html 천 수집·제작·재시작·반납·본문 복귀 통과`
- 기존 일곱째 재앙 회귀 (`node tools/test/full/palace-hail.js`):
  - `일곱째 재앙 · 확대경·고센·왕궁 원문·음악·영상 복원 · no errors`
- 저장소 빠른 점검 (`node tools/check.js`, 문법 132개 파일 및 묶기 통과; ‘확인 필요 1건’은 이 브랜치의 기존 선행 커밋이 `main` 대비 `docs/00_공통규칙서.md`, `web/js/content.js`를 포함한 데 따른 경고이며 이번 커밋에서는 허용 3개 파일만 변경):

```text
점검 종류: 빠른 · 통과 4/5 · 확인 필요 1
점검 결과: 합격 (확인 필요 1건)
```
