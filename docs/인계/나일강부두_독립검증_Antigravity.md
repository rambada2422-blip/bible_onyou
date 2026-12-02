# 첫째 재앙 나일강 부두(끊긴 물길) 독립 검증 인계 (Antigravity)

- **작성 시각**: 2026-12-02 (KST)
- **작업 브랜치**: `antigravity/nile-quay-independent-qa` (기준: `origin/codex/exodus-nile-quay` `c5b681e`, main에 합치지 않음)
- **대상 범위**: Codex가 새로 구현한 첫째 재앙 **나일강 부두 · 끊긴 물길**(`web/river-quay.html`, `web/expedition/quay.js`, `web/expedition/quay.css`, `web3d/nile-harbor-art.js`)의 독립 QA 및 가장 큰 모바일 방해 요소 1건 수정 전/후 비교
- **대표가 같은 경로로 다시 볼 주소**: https://bible-onyou-nile-quay.taupemast4.chatgpt.site *(안내: 이번 CSS 수정은 총괄 병합·재배포 뒤 반영됩니다.)*
- **성경 본문·대사 무변경 원칙**: 본 세션은 성경 원문·대사 파일(`web/js/palace-first-scripture.js`, `web/js/content.js`, `web/expedition/quay.js`의 본문/대사 등)을 일절 수정하지 않았습니다.

---

## 1. 독립 검증 자동 실행 결과 (`tools/test/full/antigravity-nile-quay-qa.js`)

게임 코드와 분리된 독립 검증 파일([antigravity-nile-quay-qa.js](../../tools/test/full/antigravity-nile-quay-qa.js))로 Codex가 점검하지 않았던 조건(`320×568` 소형 폰, `150%` 글자 확대, `768×1024` 태블릿, `reduced-motion`, 44px 터치 크기, 발각 복귀, 숨은 재료 획득, 무음 출력, 키보드 조작)을 독립 점검했습니다.

| 점검 항목 | 검증 조건 | 결과 | 핵심 측정치 |
|---|---|---|---|
| 첫 화면 4개 조건 | `320×568`, `320×568 150%`, 가로 `844×390`, 태블릿 `768×1024` | ✅ 통과 *(수정 후)* | 가로 넘침 `0px`, 겹침 `0건`, 44px 미만 단추 `0건` (수정 전: 44px 미만 7건, `150%` 상단 겹침 1건) |
| 8~10세 소형 폰 완주 | `320×568`, `reduced-motion`, 부두 관측 → 숨은 아마끈 → 경비 발각·체크포인트 복귀 → 우회 강가 관측 → 현장 지도 → 보상 → 가족 카드 → `150%` 확대 → 보호자 수첩 | ✅ 통과 *(수정 후)* | 발각 복귀(`caughtDetected: true`) 후 부두·아마끈 기록 보존, 무음 `듣기` 출력 `0`, 전 대화상자 가로 넘침 `0px` / 44px 미만 `0건` / `150%` 보호자 수첩 닫기 단추 노출 |
| 태블릿 & 데스크톱 키보드 | 태블릿 `768×1024` HUD, 데스크톱 `1024×768` `Escape`·`ArrowRight` | ✅ 통과 *(참고 1건)* | 태블릿 HUD 겹침 `0` / 44px 미만 `0`, `Escape` 닫기 동작(`true`). 단 방향키 이동 미지원(`keyboardWalkWorks: false`, 아래 3절 참고) |

---

## 2. 가장 큰 모바일 방해 요소 1건 수정 전/후 비교

### 발견한 방해 요소 (#1 · 수정 완료)
- **문제**:
  1. 모바일 터치 최소 기준(44×44px) 미만 단추가 화면 전반에 존재했습니다: 일시정지 `Ⅱ`(`35×44px`·`43×44px`), 연령 선택 3개(`36~38px`), 가로 입장 단추(`42px`), 현장 지도 핀 4개(`38px`), 모든 대화상자 선택 단추(`42px`).
  2. 작은 폰(`320×568`) 첫 화면에서 `8~10세`·`11~14세`·`15~17세`가 두 줄(`8~10 / 세`)로 끊겼고, 글자 `150%` 확대 시 상단 로고(`.brand`)가 본문(`.cover-copy`)과 겹치며 보호자 수첩 하단 `닫기` 단추가 가려졌습니다.
- **바꾼 파일**: `web/expedition/quay.css` (1개 파일, 성경 본문·대사·로직 무변경)
  1. 모든 단추(`button`, `#choices button`, `.age-select button`, `.field-map button`, `.cover-copy > .primary`) 최소 크기를 `44×44px`로 통일.
  2. `#landing`의 `.brand`·`#adult`를 절대 배치에서 플렉스 흐름으로 바꿔 `150%` 확대 시에도 겹침을 원천 차단하고, `380px` 이하에서 연령 단추를 한 줄로 정돈.
  3. 대화상자 내부 스크롤(`.panel-inner`)과 하단 선택 단추 고정(`max-height: 600px`), `prefers-reduced-motion: reduce` 대응 추가.

### 동일 조건 재검증 전/후 비교

| 측정 항목 | 수정 전 (`c5b681e`) | 수정 후 (`antigravity/nile-quay-independent-qa`) |
|---|---|---|
| 전 화면 44px 미만 터치 단추 수 (12개 화면 합계) | ❌ `20건` (`#pause`, 연령 3개, 지도 핀 4개, 대화 단추 등) | ✅ `0건` |
| `320×568` 첫 화면 연령 단추 줄바꿈 | ❌ `8~10 / 세` 두 줄 깨짐 | ✅ `8~10세` 한 줄 정돈 |
| `320×568` 150% 확대 첫 화면 겹침 (`brand-vs-cover`) | ❌ 겹침 발생 | ✅ `0건` |
| `320×568` 150% 확대 보호자 수첩 `innerFitsViewport` / `choicesVisible` | ❌ `false` / `false` | ✅ `true` / `true` |

- **전/후 화면 사진 비교**:
  - 첫 화면 수정 전: [01_부두_첫화면_수정전_320x568.png](사진/나일강부두_독립검증/01_부두_첫화면_수정전_320x568.png)
  - 첫 화면 수정 후: [02_부두_첫화면_수정후_320x568.png](사진/나일강부두_독립검증/02_부두_첫화면_수정후_320x568.png)
  - 현장 지도 수정 전: [04_부두_현장지도_수정전_320x568.png](사진/나일강부두_독립검증/04_부두_현장지도_수정전_320x568.png)
  - 현장 지도 수정 후: [05_부두_현장지도_수정후_320x568.png](사진/나일강부두_독립검증/05_부두_현장지도_수정후_320x568.png)
- **기타 검증 화면 사진**:
  - `320×568` HUD: [03_부두_HUD_320x568.png](사진/나일강부두_독립검증/03_부두_HUD_320x568.png)
  - `320×568` 가족 카드: [06_부두_가족카드_320x568.png](사진/나일강부두_독립검증/06_부두_가족카드_320x568.png)
  - 가로 `844×390` 첫 화면: [07_부두_첫화면_가로_844x390.png](사진/나일강부두_독립검증/07_부두_첫화면_가로_844x390.png)

---

## 3. 후속 담당(Codex/총괄)에게 전달할 추가 발견 2건 (코드 미수정)

1. **(#2) 첫 화면 사전 음소거 단추 없음(`hasLandingMute: false`) + 8~10세 시작 시 음성 1회 자동 재생(`autoVoiceAfterEnter: 1`)**
   - 4재앙 고센·1재앙 강기슭은 첫 화면에서 `소리 끄기`를 먼저 켜고 들어갈 수 있지만, 나일강 부두는 입장 뒤 일시정지(`Ⅱ`)에서만 끌 수 있어 8~10세가 `현장으로`를 누르면 샤론 안내 음성이 먼저 1회 재생됩니다. 무음 첫 방문 시연을 위해 첫 화면에도 `소리 끄기` 토글을 두면 좋습니다.
2. **(#3) 데스크톱·태블릿 키보드 이동 미지원(`keyboardWalkWorks: false`)**
   - `Escape` 닫기는 동작하지만, `web/expedition/quay.js`에 방향키(`Arrow*`)·`WASD` 이동 입력이 없어 키보드 전용 환경에서는 걸을 수 없습니다.

---

## 4. ⚠️ 미확인 항목

- ⚠️ **실물 휴대폰(iOS Safari / Android Chrome) 실기기 성능·음량·터치감 미확인** (Linux Playwright Chromium 소프트웨어 WebGL 기준)
- ⚠️ **실제 아이(8~17세) 플레이 반응·재미·소요시간 미확인**
- ⚠️ **목회자 감수 및 오프라인 합성 음성 발음(성경 고유명사) 최종 승인 미확인**

---

## 5. 바뀐 파일 목록 및 자동 점검 결과

### 바뀐 파일 (기준 `c5b681e` 대비)
- `tools/test/full/antigravity-nile-quay-qa.js` (신규 · 독립 QA 스크립트)
- `web/expedition/quay.css` (수정 · 44px 터치 크기 통일, 150% 첫 화면 겹침 해결, 대화상자 내부 스크롤 및 `reduced-motion` 추가)
- `docs/인계/나일강부두_독립검증_Antigravity.md` (신규 · 본 인계 보고서)
- `docs/인계/사진/나일강부두_독립검증/01_부두_첫화면_수정전_320x568.png` ~ `07_부두_첫화면_가로_844x390.png` (신규 · 검증 사진 7장)

### 점검 결과
- 독립 QA: `node tools/test/full/antigravity-nile-quay-qa.js dist/check/antigravity-nile-quay-after dist/river-quay.html` → `ANTIGRAVITY_NILE_QUAY_QA_ALL_PASSED · no errors`
- Codex 세 연령 회귀: `node tools/test/full/nile-quay.js dist/check/nile-quay-after dist/river-quay.html` → `나일강 부두 · 세 연령 터치 완주 · no errors` (0·1·2단계 모두 통과)
- 기본 점검 (`node tools/check.js`, 전체 `--full` 자동 조작은 본 QA 대상 3D 스위트 및 `nile-quay.js`로 실행):
  - `점검 종류: 빠른 · 통과 4/5 · 확인 필요 1`
  - `점검 결과: 합격 (확인 필요 1건)` *(확인 필요 1건은 기준 브랜치 `c5b681e`에 이미 포함된 `web/js/content.js` 변경분이며 본 세션에서는 수정하지 않음)*
