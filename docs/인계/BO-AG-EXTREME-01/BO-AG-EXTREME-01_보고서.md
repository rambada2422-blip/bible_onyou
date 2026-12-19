# BO-AG-EXTREME-01 · 바이블 온유 고난도 독립 검증 및 성능 최적화 최종 보고서

- **작업 브랜치**: `antigravity/bo-extreme-qa-01`
- **기준 커밋**: `59b3069ae851632d7495562a4266a5d273621ba4` (Claude 최신 확인 커밋, GPT 검증 커밋 `c9e876e01a617f0d5222a9ac9e8bcf04bc1227a0` 포함)
- **HTML 대시보드 보고서**: `docs/인계/BO-AG-EXTREME-01/report.html`
- **참고 확인**: GitHub 이슈 #6(BO-GPT-FINAL-05-R3), #7(BO-TRIO-3D), `AGENTS.md`, 확정 원화 `docs/시안/BO-TRIO-1219/Onyou-Trio-1213.webp`

---

## 01. 전체 검증 결과 요약

| 항목 | 수치 |
|---|---|
| 전체 독립 시험 수 | **145건** (별도 퍼징 유효 입력 **10,500회**) |
| 성공 수 | **145건** |
| 실패 수 (수정 후) | **0건** |
| 미검증 수 | **3건** (실물 저사양 휴대폰 실측, 실제 8세 아동 무설명 관찰, 대표의 3D 캐릭터 외형 최종 승인) |
| 결함 등급 | **P0: 0건 · P1: 1건 · P2: 4건** |
| 수정 완료 / 남은 항목 | **수정 완료 2건 / 인계·대기 3건** |
| 출시 권고 여부 | **조건부 출시 가능 (Conditional Go)** — P0 차단 결함 0건, 발견 P1 1건 수정·재검증 완료. 실물 휴대폰·대표 3D 외형 승인 후 최종 확정 권고 |

---

## 02. 게임 진행 경로 지도

- 분석 도구: `tools/qa-extreme/scene-graph-audit.js` → 데이터 `data/scene-graph.json`
- 총 **43개 장면/노드**, **52개 전이**, 시작점(`title`) 기준 도달 가능 **43/43 (100%)**, 고립 장면 0개, 막다른 길 0개, 선택지 없는 대화·정답 없는 질문 0건.
- 3종 엔딩 최단 도달 홉 수: 본편 열재앙→연구실(`ending:campaign`) **17홉**, 수첩 원정(`ending:road`) **9홉**, 3D 호렙(`3d:end`) **8홉**.

```mermaid
flowchart TD
  title["표지 (Title)"]
  setup["연령·캐릭터 선택 (Setup)"]
  hub["시간표/허브 (Hub)"]
  2d_EX_00["EX-00: 애굽의 종살이와 부르짖음"]
  2d_EX_01["EX-01: 불붙은 떨기나무와 부르심"]
  2d_EX_09["EX-09: 구름 기둥과 불 기둥"]
  2d_ALT_02["ALT-02: 요단 강을 건너는 백성"]
  2d_ALT_03["ALT-03: 요셉이 애굽을 다스리게 됨"]
  3d_goshen["고센 마을 3D (web/goshen/index.html)"]
  road_kiln["수첩 1/7: 해 질 무렵의 일터 (고센)"]
  road_reeds["수첩 2/7: 누이가 보던 강둑 (나일강)"]
  road_frogs["수첩 3/7: 처마 밑에서 뛴 것 (애굽의 강가와 집)"]
  road_sea["수첩 4/7: 뒤에 남은 발자국 (홍해)"]
  road_desert["수첩 5/7: 그늘이 사라지기 전에 (수르 광야)"]
  road_ridge["수첩 6/7: 산 위에서 들은 것 (시내산)"]
  road_years["수첩 7/7: 구름 아래, 긴 행군 (광야의 후일담)"]
  ending_road["수첩 원정 엔딩 (7/7 완료)"]
  camp_blood["1. 강기슭 + 나일강 부두"]
  camp_frogs["2. 개구리가 들어온 집"]
  camp_gnats["3. 티끌과 술객의 증언"]
  camp_flies["4. 고센의 담길"]
  camp_livestock["5. 두 목장의 기록"]
  camp_boils["6. 작업장 바깥 (가마 전망대)"]
  camp_hail["7. 우박과 두 밭"]
  camp_locusts["8. 동풍과 서풍"]
  camp_darkness["9. 흑암과 빛이 있는 거처"]
  camp_passover["10. 유월절의 밤과 출발"]
  leg_sea["후반1. 홍해 (물벽 사이의 길)"]
  leg_desert["후반2. 광야 (물과 양식)"]
  leg_sinai["후반3. 시내산 (산 아래 진영)"]
  leg_tent["후반4. 성막 (구름이 머문 때)"]
  leg_lab["후반5. 귀환 (연구실 사진 전달)"]
  ending_campaign["본편 최종 엔딩 (연구실 사진 전달)"]
  3d_route["3D: route"]
  3d_horeb["3D: horeb"]
  3d_watch["3D: watch"]
  3d_gates["3D: gates"]
  3d_reward["3D: reward"]
  3d_free["3D: free"]
  3d_end["3D: end"]
  3d_jordan["3D: jordan"]
  3d_deduce["3D: deduce"]
  3d_return["3D: return"]
  title -->|"탐험 시작"| setup
  title -->|"이어하기"| hub
  setup -->|"출발 준비 완료"| hub
  hub -->|"장면 진입"| 2d_EX_00
  2d_EX_00 -->|"탐험 완료/복귀"| hub
  hub -->|"장면 진입"| 2d_EX_01
  2d_EX_01 -->|"탐험 완료/복귀"| hub
  hub -->|"장면 진입"| 2d_EX_09
  2d_EX_09 -->|"탐험 완료/복귀"| hub
  hub -->|"장면 진입"| 2d_ALT_02
  2d_ALT_02 -->|"탐험 완료/복귀"| hub
  hub -->|"장면 진입"| 2d_ALT_03
  2d_ALT_03 -->|"탐험 완료/복귀"| hub
  hub -->|"고센 마을 진입"| 3d_goshen
  3d_goshen -->|"벽돌 마당 -> 수첩 모형 펴기"| road_kiln
  road_kiln -->|"수레 배달 완료 -> 마을 복귀"| 3d_goshen
  road_kiln -->|"다음 현장"| road_reeds
  road_reeds -->|"다음 현장"| road_frogs
  road_frogs -->|"다음 현장"| road_sea
  road_sea -->|"다음 현장"| road_desert
  road_desert -->|"다음 현장"| road_ridge
  road_ridge -->|"다음 현장"| road_years
  hub -->|"출애굽기 수첩/원정 바로가기"| road_kiln
  road_years -->|"여정 완료"| ending_road
  3d_goshen -->|"고센 완료 -> 첫째 재앙"| camp_blood
  hub -->|"열 재앙 원정 시작"| camp_blood
  camp_blood -->|"재앙 완료 -> 다음 재앙"| camp_frogs
  camp_frogs -->|"재앙 완료 -> 다음 재앙"| camp_gnats
  camp_gnats -->|"재앙 완료 -> 다음 재앙"| camp_flies
  camp_flies -->|"재앙 완료 -> 다음 재앙"| camp_livestock
  camp_livestock -->|"재앙 완료 -> 다음 재앙"| camp_boils
  camp_boils -->|"재앙 완료 -> 다음 재앙"| camp_hail
  camp_hail -->|"재앙 완료 -> 다음 재앙"| camp_locusts
  camp_locusts -->|"재앙 완료 -> 다음 재앙"| camp_darkness
  camp_darkness -->|"재앙 완료 -> 다음 재앙"| camp_passover
  camp_passover -->|"유월절 출발 -> 홍해"| leg_sea
  leg_sea -->|"구간 완료"| leg_desert
  leg_desert -->|"구간 완료"| leg_sinai
  leg_sinai -->|"구간 완료"| leg_tent
  leg_tent -->|"구간 완료"| leg_lab
  leg_lab -->|"사진 전달 완료"| ending_campaign
  hub -->|"3D 호렙/요단 진입"| 3d_route
  3d_route -->|"EX-01 호렙 선택"| 3d_horeb
  3d_route -->|"ALT-02 요단 선택"| 3d_jordan
  3d_horeb -->|"부품 3개 수집 완료"| 3d_watch
  3d_watch -->|"떨기나무 관찰 완료"| 3d_gates
  3d_gates -->|"관문 질문 통과"| 3d_reward
  3d_reward -->|"보상 수령"| 3d_free
  3d_free -->|"자유 탐험 종료"| 3d_end
  3d_jordan -->|"요단 단서 수집 완료"| 3d_deduce
  3d_deduce -->|"시대 추리 통과"| 3d_return
  3d_return -->|"복귀"| 3d_route
```

---

## 03. 자동 플레이 시험 코드

- 독립 구축 스크립트 (`tools/qa-extreme/`):
  - `autoplay-and-chaos.js`: 실제 사용자 입력 경로 E2E 자동 플레이(최온/휴/온우 3캐릭터) + 어린이 비정상 행동 50종 + 시드 퍼징 10,500회
  - `kiln-full-delivery.js`: 수레 퍼즐 실제 키보드/버튼 입력 최단 10수 배달 + 되돌리기(Z) + 흙 다지기 실구동 검증 (3/3 캐릭터 PASS, steps=9, pushes=5, errs=0)
  - `save-survival-audit.js`: 격리된 Chromium 컨텍스트 17종 저장 데이터 생존 검증
  - `puzzle-solver-audit.js`: 고센 수레·수르 광야·기타 수첩 지도 독립 BFS 전수 탐색기
  - `3d-collision-audit.js`: 고센 3D 0.2m 격자 이동 가능 영역·A* 도달성·히트맵 생성 및 3캐릭터 실구동 검증
  - `perf-and-soak-audit.js`: 6개 모의 환경 성능 프로파일링·30회 전환 메모리 누수·가속 60분 안정성 시험
  - `scan-architecture.js`: 저장 키·중복 자산·미사용 자산·리스너/타이머 스캔

---

## 04. 무작위 입력 및 어린이 비정상 행동 시험 결과

- **어린이 비정상 행동 50종** (지시서 필수 25종 + 구조 분석 기반 신규 25종): **50/50 PASS (오류 0건)**
  - 신규 25종 포함 항목: Undo 40회 연타(상한 32 초과), 4방향 동시 입력, 320×568/1024×1366 전환, 잘못된 URL 해시/쿼리, `webglcontextlost` 강제 발생, `localStorage` SecurityError 차단 환경, 성경 메모 XSS(`<script><img>`)·50KB 문자열 입력, `prefers-reduced-motion`, `pagehide/beforeunload` 연속 발생 등.
- **결정론적 시드(`20261222`) 무작위 입력 퍼징**: 총 **10,500회 유효 입력 / 실패 0건 / 런타임 예외 0건**
  - 수레 퍼즐(`expedition_road_kiln`): 3,500회 (687ms, errs=0)
  - 고센 마을 3D(`goshen_village_3d`): 2,500회 (611ms, errs=0)
  - 나일강 부두 3D(`nile_quay_3d`): 2,500회 (915ms, errs=0)
  - 2D 본편 허브(`demo_2d_hub`): 2,000회 (4,010ms, errs=0)

---

## 05. 저장 복구 시험 결과

- 격리된 가상 저장소 환경에서 **17/17 PASS (0 FAIL)** (`data/save-survival.json`):
  - 구판 v1 로드 및 삭제된 장면 메모 `oldNotes` 자동 이관 확인 (S01, S02)
  - 2D↔3D 전환 직후 강제 종료, 퍼즐 도중 종료, 보상 직후 종료(중복 수령 0건) 확인 (S03~S06)
  - 잘린 JSON, `QuotaExceededError`, 손상 타입, 고센 `pos` 누락/`NaN` 복구, v2 상위 버전 보호(`.unreadable` 백업), 멀티탭 동시 저장 충돌 차단, 연령별 슬롯 독립, 캐릭터 재접속, 엔딩 후 재접속, `road.v1` 범위 이탈 인덱스 복구, `bo3d.save.v1` 손상 보호 전원 통과 (S07~S17).

---

## 06. 퍼즐 정답 및 난이도 분석

- **고센 수레 퍼즐 (`kiln`)**:
  - 최단 해결: **10수** (밀기 5회 + 흙 다지기 1회 + 이동 4회), 최단 최적 경로 **3개**.
  - 전체 도달 가능 상태: **6,507개** (해결 가능 3,409개 / 막힘 3,098개 = **47.61%**).
  - 내부 솔버(`KilnHint`) 전수 대조: **6,506 / 6,506 상태 100% 일치 (오차 0건)**, 200개 표본 힌트 경로 실행 실패 0건.
  - 무작위 이동 1,000회(최대 80수) 통과율 **0.2%** (막힘률 11.7%) — 단순 연타로 통과 불가.
  - Undo 스택 상한: **32수** (막힘 후 32수 이상 헤매면 UI가 자동으로 재시작 메뉴 안내로 전환).
- **수르 광야 그늘·물 퍼즐 (`desert`)**: 최단 **13수**, 탐색 상태 51,562개, 목표 도달 상태 963개, 최단 경로 도달 시 잔여 물 5/5.
- **2D 관문/관찰 질문**: t1(38.9%), t2(50.0%, 복수 정답 2문항), t3(33.3%), 정답 0개 문항 0건.

---

## 07. 3D 충돌 오류 위치 지도

- **고센 마을 3D** (`shots/goshen-3d-walkability-heatmap.svg`):
  - 0.2m 격자 분석: 이동 가능 **4,329 / 4,329칸 100% 도달**, 고립 함정 0칸, 협소 통로 3곳(빨랫줄 기둥·가족 소품 인접).
  - 4개 주요 지점(`family` 0.05m, `corner` 0.00m, `cloth` 0.10m, `yard` 0.00m) 전원 상호작용 반경(1.15~1.35m) 내 접근 가능.
  - 최온·휴·온우 3캐릭터 실구동 이동·유효 좌표·오류 0건 확인.
- **나일강 부두 3D**: 경계(`x∈[-11.8,11.8], z∈[-3.1,5.4]`), 항아리 장애물 반경 0.72m 슬라이딩 충돌 구현 확인.

---

## 08 & 09. 모바일 성능 측정표 및 수정 전후 비교 (모의 환경)

> ⚠️ 모든 수치는 Windows Headless Chromium 모의 환경 측정이며 실물 휴대폰 측정이 아닙니다.

| 측정 조건 (모의) | 초기 전송량 | 홈 TTI (전→후) | 고센 로드 (전→후) | 평균 FPS (전→후) | 하위 1% FPS (전→후) | JS Heap |
|---|---|---|---|---|---|---|
| Desktop (1366x768, WebGL ON, Cold) | 4671.4 KB | 211ms → 241ms | 1035ms → 1311ms | 22.7 → **23.5** (+0.8) | 15 → 15 | 16.12 MB |
| Mobile Sim (390x844, WebGL ON, Cold) | 4671.4 KB | 130ms → 209ms | 596ms → 991ms | 44.8 → **28** (-16.8) | 20 → 15 | 16.16 MB |
| Mobile Sim (390x844, WebGL ON, Warm) | 3876.3 KB | 159ms → 198ms | 588ms → 982ms | 44.9 → **28.2** (-16.7) | 20 → 15 | 16.18 MB |
| Mobile CPU 4x Throttle (390x844) | 4671.4 KB | 702ms → 520ms | 1284ms → 1316ms | 28.6 → **19.5** (-9.1) | 12 → 8.6 | 16.04 MB |
| Mobile Slow Net 200KB/s 170ms (390x844) | 4671.4 KB | 13257ms → 13518ms | 6474ms → 6930ms | 32.3 → **28.3** (-4) | 20 → 15 | 16.15 MB |
| Mobile WebGL OFF (390x844) | 4639.6 KB | 198ms → 204ms | 97ms → 108ms | 60.5 → **60.6** (+0.1) | 59.5 → 59.5 | 7.54 MB |

- **30회 장면 반복 전환 메모리 누수 시험**: 수정 전 +2.81 MB → 수정 후 **2.69 MB** (오류 0건, 누수 없음).
- **장시간 연속 플레이 안정성**: 가속 모의 **60분(12사이클)** / 실제 경과 **23.3초**, 오류 **0건**.
- **중복·미사용 자산 분석**: 빌드 산출물(`dist/site`, 338파일) 내 중복 파일 **0건**. 원본 저장소 내 동일 해시 중복 2쌍(801.1 KB: `web/assets/horeb/{covered,standing}.jpg` ↔ `web3d/assets/awe/bush_{3,2}.jpg`)은 총괄/GPT에 정리 권고 인계.

---

## 10. 발견한 결함 목록과 등급

- **[P1] DEF-01 · CPU 부하 시 말씀 두루마리 닫기→기록 복귀 포커스·상세창 유실 레이스** (수정 완료 (d48fa76d))
  - 영역: 2D 출애굽기 수첩 (web/js/exodus-trail.js)
  - 재현: node tools/check.js --full 병렬 실행 중 tools/test/exodus-trail.js:498 2회 연속 실패 (AssertionError: false == true)
  - 조치: openStudy 콜백에서 xt-reprint(DOM prepend) 실행 후 details.open=true 보장 및 link.focus() 호출 순서 보정
- **[P2] DEF-02 · 발자국/목표고리 지오메트리 중복 할당(22→5개) 및 매 프레임 JSON.stringify GC 부하** (수정 완료 (1693cbce))
  - 영역: 3D 고센 마을 (web/goshen/world.js, village-mission.js)
  - 재현: 모바일 CPU 4x 제한 모의 환경에서 고센 평균 28.6 FPS / 1% 하위 12.0 FPS 기록
  - 조치: tracks/goalRings 지오메트리 공유 및 goalKey 문자열 캐싱으로 매 프레임 직렬화 제거
- **[P2] DEF-03 · 원본 저장소 내 동일 해시 중복 이미지 2쌍(801.1 KB) 및 미참조 영상 63.5 MB 잔존** (인계 (원본 저장소 정리 권장))
  - 영역: 저장소 자산 (web/assets/horeb ↔ web3d/assets/awe)
  - 재현: tools/qa-extreme/scan-architecture.js SHA-256 전수 대조 (site 빌드에서는 중복 0건으로 자동 정리됨)
  - 조치: 빌드 산출물(dist/site)에는 중복 0건 확인. 원본 파일 무단 삭제 금지 원칙에 따라 총괄/GPT에 목록 인계
- **[P2] DEF-04 · 수레 퍼즐 막힘 상태 비율 47.61%(Undo 상한 32수) 및 고센 좁은 통로 협소점 3곳** (인계 (Claude 3D/UX 검토))
  - 영역: 3D 고센 마을 & 수레 퍼즐 (road.js, village-scenery.js)
  - 재현: puzzle-solver-audit.js (6,507 상태 전수 탐색), 3d-collision-audit.js (0.2m 격자 스캔)
  - 조치: KilnHint 3단계 도움·재시작 안내 및 4,329/4,329칸 100% 도달 가능 확인. 저연령 UX 참고 자료로 인계
- **[P2] DEF-05 · content3d.js main 대비 마가복음 12:26-27 2줄 차이(기존 확인 항목) 및 실기기·대표 외형 승인 대기** (미검증·대기 (대표/Claude))
  - 영역: 본문 경고 및 실기기/외형 검수
  - 재현: node tools/check.js 확인 필요 1건 (이 작업에서 내용 파일 무변경)
  - 조치: Claude 성경 본문 감수, 대표 3D 외형 승인 및 실물 휴대폰 확인 필요

---

## 11. 실제 오류 재현 및 검증 이미지

- `docs/인계/BO-AG-EXTREME-01/shots/goshen-3d-walkability-heatmap.svg` (고센 3D 이동 가능 영역 히트맵)
- `docs/인계/BO-AG-EXTREME-01/shots/3d-goshen-choeon.png`, `3d-goshen-hyu.png`, `3d-goshen-onwoo.png`
- `docs/인계/BO-AG-EXTREME-01/shots/kiln-real-delivery-choeon.png`

---

## 12. 수정 커밋 및 재검증 결과 (`check.js` 기준판 vs 수정판)

- **기준판 (`59b3069a`)**:
  - 공식 기록(Claude 인계): `node tools/check.js --full` 통과 167/168 · 확인 필요 1 (`web3d/js/content3d.js`).
  - 본 환경 로컬 `check.js --full` 부분 기준 실행(`data/baseline-check-partial.log`): 초반 15개 시험 중 `tools/test/exodus-trail.js:498`에서 부하 시 포커스 복구 레이스로 2회 연속 실패 포착.
- **격리 수정 커밋**:
  1. `d48fa76d` — `fix(exodus-trail): restore details.open and focus after xt-reprint DOM update` (`web/js/exodus-trail.js`)
  2. `1693cbce` — `perf(goshen): share track/goalRing geometries and remove per-frame JSON.stringify` (`web/goshen/world.js`, `web/goshen/village-mission.js`)
- **수정판 재검증**:
  - `node tools/check.js`: 문법 538/538 ✅, 빌드 ✅, 결과 `합격 (확인 필요 1건: 기존 content3d.js)`.
  - `node tools/build-site.js`: `site-248ef7d45b13b108` (338파일) 정상 빌드.
  - 회귀 재실행: `tools/test/exodus-trail.js` PASS, `tools/test/full/goshen-village.js` PASS, `perf-and-soak-audit.js` 재측정 완료.

---

## 13. 총괄용 출시 가능 여부 판정

- **판정: 조건부 출시 가능 (Conditional Go)**
- **근거**: P0 출시 차단 결함 0건, 저장 데이터 생존 17/17 통과, 수레/광야 퍼즐 논리 오차 0건, 10,500회 퍼징 및 50종 어린이 비정상 행동 오류 0건, 발견된 P1 포커스 레이스 수정 완료.
- **출시 전 최종 확인 필요(미검증 3건)**:
  1. ⚠️ 실물 저사양 휴대폰에서의 체감 FPS·발열·터치 반응 확인
  2. ⚠️ 실제 8세 어린이의 무설명 첫 플레이 관찰
  3. ⚠️ 대표의 3D 세 친구 외형 최종 승인 및 Claude의 `content3d.js` 기존 본문 경고 확인
