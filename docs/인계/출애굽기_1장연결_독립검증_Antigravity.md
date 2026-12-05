# 출애굽기 1장 연결 · 원정 통합 독립 검증 인계 (카드 18 · Antigravity)

- **작성 시각**: 2026-12-02 (KST)
- **작업 브랜치**: `antigravity/expedition-chapter1-qa` (기준: `origin/codex/exodus-nile-quay` `c5b681e`, main에 합치지 않음)
- **대상 범위 (카드 18 선행 독립 QA)**:
  1. **출애굽기 원정(`dist/expedition.html`)**: 물벽 사이로(`#crossing`) 입구·플레이 HUD, 나일강 부두 셸(`#quay-shell`) 열기·닫기, 일곱 현장 원정(`#road`), 아홉 현장 안내(`#guided`)
  2. **본편 1장 연결(`dist/preview.html`)**: 1~10재앙(`#palace-first`~`#palace-midnight`) + 유월절 방(`#passover-room`) + 홍해 입구(`#red-sea`) 12개 진입점 전체
- **성경 본문·대사 무변경 원칙**: 본 세션은 성경 원문·대사 파일(`web/js/content.js` 등)과 JS 로직을 일절 수정하지 않았습니다.

---

## 1. 독립 검증 자동 실행 결과 (`tools/test/full/antigravity-expedition-qa.js`)

| 점검 구간 | 검증 조건 | 결과 | 핵심 측정치 |
|---|---|---|---|
| 출애굽기 원정 8개 화면 (`dist/expedition.html`) | `320×568`, `320×568 150%`, 가로 `844×390`, 태블릿 `768×1024`, `reduced-motion`, 셸 열기·닫기 | ✅ 통과 *(수정 후)* | 전 8개 화면 가로 넘침 `0px`, 44px 미만 터치 단추 `0건` (수정 전 23건), 실행 오류 `0건` |
| 본편 1장 12개 진입점 (`dist/preview.html`) | `320×568`, `reduced-motion`, 새 저장으로 1~10재앙·유월절 방·홍해 입구 12곳 각각 진입 | ✅ 12/12 통과 | 전 12개 진입점 가로 넘침 `0px`, 실행 오류 `0건`, 본문·조작 화면 정상 표시 *(참고: 3·6·9재앙 `이전` 단추 폭 `40px`, 아래 3절 참조)* |

---

## 2. 출애굽기 원정 모바일 방해 요소 1건 수정 전/후 비교

### 발견한 방해 요소 (#1 · 수정 완료)
- **문제**: 출애굽기 원정(`dist/expedition.html`)에서 모바일 44px 최소 터치 크기 기준에 못 미치는 단추가 23건(중복 화면 포함) 발견되었습니다.
  - 나일강 부두 셸 복귀 단추(`#leave-quay`, `원정으로`): 높이 **`24px`** (손가락으로 누르기 매우 어려움)
  - 물벽 사이로 입구(`#cx-sound`, `#cx-quay`, `#cx-road`): 높이 `34~40px`
  - 일곱 현장 원정(`#road`): 화면의 **10개 단추 전부**(`#rd-menu` `33×42`, `#rd-zoom` `41×41`, `#rd-undo` `34px`, `#rd-act` `40px`, 방향 패드 `42px` 등)가 44px 미만
- **바꾼 파일 (CSS 3곳만, 성경 본문·JS 무변경)**:
  - `web/expedition.html`: `#leave-quay`를 `44×44px` 이상으로 키우고 상단 우측으로 배치해 320px에서 좌측 `바이블 온유` 로고와 겹치지 않게 조정.
  - `web/expedition/crossing.css`: `.cx-bar button`, `.cx-links button/a` 최소 높이·폭 `44px` 확보.
  - `web/expedition/road.css`: `.rd-top`, `.rd-foot`, `.rd-actions`, `#rd-act`, `.rd-pad`, `.rd-frame` 단추 모두 `44×44px` 이상 확보.

### 동일 조건 재검증 전/후 비교 (`320×568` 외 4개 화면)

| 측정 항목 | 수정 전 (`c5b681e`) | 수정 후 (`antigravity/expedition-chapter1-qa`) |
|---|---|---|
| 나일강 부두 셸 `원정으로` 단추 (`#leave-quay`) | ❌ `60×24px` (중앙 상단) | ✅ `≥44px` (우측 상단, 로고 비겹침) |
| 물벽 사이로 입구 4개 화면 44px 미만 단추 | ❌ 화면당 3건 (`34~40px`) | ✅ `0건` |
| 일곱 현장 원정(`#road`, `320×568`) 44px 미만 단추 | ❌ `10/10건` (`33~42px`) | ✅ `0/10건` |
| 기존 회귀 (`exodus-crossing.js` · `exodus-road.js`) | 통과 | ✅ 모두 무오류 통과 |

- **전/후 화면 사진 비교**:
  - 나일강 부두 셸 수정 전/후: [01_원정_부두셸_수정전_320x568.png](사진/1장연결_독립검증/01_원정_부두셸_수정전_320x568.png) → [02_원정_부두셸_수정후_320x568.png](사진/1장연결_독립검증/02_원정_부두셸_수정후_320x568.png)
  - 일곱 현장 원정 수정 전/후: [03_원정_일곱현장_수정전_320x568.png](사진/1장연결_독립검증/03_원정_일곱현장_수정전_320x568.png) → [04_원정_일곱현장_수정후_320x568.png](사진/1장연결_독립검증/04_원정_일곱현장_수정후_320x568.png)
- **기타 검증 화면 사진**:
  - 물벽 입구: [05_원정_물벽입구_320x568.png](사진/1장연결_독립검증/05_원정_물벽입구_320x568.png)
  - 본편 1재앙: [06_본편_1재앙_320x568.png](사진/1장연결_독립검증/06_본편_1재앙_320x568.png)
  - 본편 유월절 방: [07_본편_유월절방_320x568.png](사진/1장연결_독립검증/07_본편_유월절방_320x568.png)
  - 아홉 현장 안내(`#guided`): [08_원정_아홉현장_320x568.png](사진/1장연결_독립검증/08_원정_아홉현장_320x568.png)

---

## 3. 후속 담당(GPT/총괄)에게 전달할 추가 시각·터치 발견 2건 (코드 미수정)

1. **(#2) 아홉 현장 안내(`expedition.html#guided`) `320px` 상단 헤더 세로 줄바꿈 (`web/expedition/field.css`)**
   - [08_원정_아홉현장_320x568.png](사진/1장연결_독립검증/08_원정_아홉현장_320x568.png) 상단에서 `길 위의 탐험으로` 링크가 함께 놓일 때 좌측 `바이블 온유`가 1글자씩 세로로 꺾입니다. `.identity`에 `white-space: nowrap` 또는 `360px` 이하 2줄 헤더 정리가 필요합니다.
2. **(#3) 본편 3·6·9재앙(`#palace-dust`, `#palace-kiln`, `#palace-darkness`) `이전` 단추 폭 `40px`**
   - `320px` 화면에서 옆 단추 글자가 길어질 때 `이전` 단추 폭이 `40px`(높이 `69px`)로 줄어듭니다. `min-width: 44px; flex-shrink: 0`을 두면 깔끔합니다.

---

## 4. ⚠️ 미확인 항목

- ⚠️ **실물 휴대폰(iOS Safari / Android Chrome) 실기기 성능·터치감 미확인** (Linux Playwright Chromium 기준)
- ⚠️ **프롤로그→1~10재앙→홍해 입구 5분 연속 실제 아동 완주·소요시간 미확인** (아직 2·3·5~10재앙 3D 통합 전이므로 본편 2D 12개 진입점 및 원정 통합 화면 기준으로 선행 점검함)
- ⚠️ **목회자 감수 및 최종 본문 승인 미확인**

---

## 5. 바뀐 파일 목록 및 자동 점검 결과

### 바뀐 파일 (기준 `c5b681e` 대비)
- `tools/test/full/antigravity-expedition-qa.js` (신규 · 카드 18 원정+1장 연결 독립 QA 스크립트)
- `web/expedition.html`, `web/expedition/crossing.css`, `web/expedition/road.css` (수정 · 원정 전 화면 44px 터치 크기 확보 및 셸 복귀 단추 배치 개선)
- `docs/인계/출애굽기_1장연결_독립검증_Antigravity.md` (신규 · 본 인계 보고서)
- `docs/인계/사진/1장연결_독립검증/01_원정_부두셸_수정전_320x568.png` ~ `08_원정_아홉현장_320x568.png` (신규 · 검증 사진 8장)

### 점검 결과
- 독립 QA: `node tools/test/full/antigravity-expedition-qa.js dist/check/antigravity-chapter1-after dist/expedition.html dist/preview.html` → `ANTIGRAVITY_CHAPTER1_QA_ALL_PASSED · no errors`
- 홍해 물벽 회귀: `node tools/test/full/exodus-crossing.js dist/check/crossing-after dist/expedition.html` → `홍해 물벽 · 두 갈래 완주, 등불 동행, 바위 우회, 짐 나눔, 소고, 저장·재개 · no errors`
- 일곱 현장 회귀: `node tools/test/full/exodus-road.js dist/check/road-after dist/expedition.html` → `출애굽기 직접 탐험 7/7 · 수레·되돌리기·장비·복원·도약 사진·열기·증언·후일담 · no errors`
- 기본 점검 (`node tools/check.js`, 전체 `--full` 자동 조작은 본 QA 대상 스위트 및 `exodus-crossing.js`·`exodus-road.js`로 실행):
  - `점검 종류: 빠른 · 통과 4/5 · 확인 필요 1`
  - `점검 결과: 합격 (확인 필요 1건)` *(확인 필요 1건은 기준 브랜치 `c5b681e`에 이미 포함된 `web/js/content.js` 변경분이며 본 세션에서는 수정하지 않음)*
