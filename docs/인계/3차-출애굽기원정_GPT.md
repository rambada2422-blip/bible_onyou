# 3차 출애굽기 원정　개발 브랜치 인계

2026년 12월 13일 05시 49분 한국 시각 · 작업 줄 `gpt/onyou-3-20261212` · [검사한 게임](https://github.com/rambada2422-blip/bible_onyou/commit/9bdaa67d8ea498dfcdba2fad7df30e2e186304be)

기준 개발본 `bafe2a8` 이후 게임과 검사·도구까지 270개 커밋이다. 이 기록과 사진은 그 뒤에 추가했다. 세 번째 개편의 직접 지시가 기존 역할 분담보다 우선한 범위에서 총괄과 하위 에이전트 여섯 개가 10개 팀의 일을 나누었다. 기존 작업자의 카드와 다른 브랜치의 작업은 보존했다. Claude 재작업은 없었다.

## 무엇을 볼까

- `node tools/build-site.js`로 만든 웹용 `site-1a7bc1815a3bec95`의 329개 파일을 대조했다. `node tools/build.js`의 단일 파일 7개와 용도가 다르다. 영상·그림·낭독을 필요할 때 요청한다. 390×844, 10Mbps, 지연 60ms의 새 프로필 5회에서 시작 단추가 나타난 중앙값은 보존한 구판 40.752초, 이번 판 1.099초다.
- 시간표의 입구·나이와 친구, 벽돌 수레 첫 탭, 강기슭에서 찍은 단서, 화덕 관찰, 고센 두 장소의 사진 비교를 확인한다. 왕궁과 원정의 완료를 구분하고, 등불과 짐, 물벽 속 가족, 아침 이슬과 그릇, 시내산 사진과 성막 구름을 거쳐 연구실에서 선택한 사진을 확인한다.
- 홍해 가족, 광야 아침, 성막 구름, 요단 관찰 영상 4편 36초와 실시간 관찰 연출 11개 70초를 더했다. 구판 영상 17편을 원본과 비교했다. 새 게임에서 최온으로 8~10세, 소리 끔, 360×740 모의 터치로 시작해 수첩 복원과 새로고침까지 갔다.

[시내산에서 사진 고르기](사진/3차-시내산선택.jpg) · [다시 들어와 본 연구실](사진/3차-연구실귀환.jpg)

## 점검과 실패 기록

게임 코드가 동일한 별도 사본에서 `node tools/check.js --full`을 두 차례 끝까지 실행했다. 첫 검사는 고센 담길에서 화면 저장 시간과 두 번째의 목표 접근 제한을 넘겨 76/77로 불합격했다. 두 번째는 담길을 첫 시도에 통과했다. 자동 조작 73개 중 72개가 처음에 통과하고, 세 연령 원정은 도구의 재시도로 통과했다. 두 번째 검사의 마지막 두 판정 줄이다.

```text
점검 종류: 전체 · 통과 76/77 · 확인 필요 1 (그중 다시 돌려 통과 1)
점검 결과: 합격 (확인 필요 1건)
```

- 14~19세 고센의 끈을 일부러 잘못 당기는 검사에서 실패 횟수가 0이었다. 독립적으로 신호와 클릭의 눈금을 읽은 18건 중 한 번은 신호 뒤 126ms가 지난 사이에 성공 범위로 이동했다. 18건 모두 실제 클릭 위치에 맞는 결과가 저장됐다. 이전 실패 시점에는 그 값이 기록되지 않았다.
- 별도 조작·자산·기기·접근성 검사 195건 중 193건이 한 번에 통과했다. 고센 지도 전환 전 760ms 키 입력과 입체 가방 접근은 같은 소스·같은 검사로 재실행하여 두 건 모두 통과했다. 낮은 사양의 실기기에서 다시 확인한다.
- Chromium, Firefox, WebKit에서 각 10가지 화면 × 3단계로 첫 진입과 다시 열기를 확인했다. 실제 Windows, 휴대폰과 아동 평가는 미실시다. 모의 터치와 키보드, 선택 경로 전체를 실제 사람의 이용 결과로 보지 않는다.

## 공개 전 남은 일

1. 목회자 검토와 인용·풀이, 출 7장 22절과 왕궁의 문구 겹침을 검토하고 대본이 달라진 01-07, 02-06, 03-02, 10-02의 음성을 대조한다. 기존 음악 50곡의 코드 재생성은 확인했다. 일부 기존 미술·낭독 자료는 제작 이력과 공개 조건을 확인한다.
2. 개구리의 두 사진을 전환할 때 처음 사진에 빈 그릇 설명이 남는다. 별도 사본에서 기존 원고의 설명·구절과 사진을 함께 바꿔 8~10세 그림 지도와 입체 화면을 확인했다. 이번 게임에는 적용하지 않았다. 추가 두 나이, 키보드와 읽기 보조 검토 뒤 반영한다.
3. 원격 main과 gh-pages는 그대로다. 새 판은 공개하지 않았다. 기존 공개 주소는 환경의 연결 제한으로 플레이하지 못했다. 배포 후보의 감수와 사용 조건을 확인하고 기존 저장·미디어와 위험 사례를 재검증한 뒤 게시한다. 공개 후에는 사이트 제공 파일을 직접 대조하고 실제 주소에서 새 게임과 이어하기를 확인한다.

## 바뀐 파일

게임과 도구의 변경은 추가 206개, 수정 117개다. 다음 목록은 기준 개발본부터 게임 커밋까지의 전체 경로다. 이 인계 커밋에서 별도로 `docs/06_진행판.md`와 인계 본문, 연결된 사진 두 장을 갱신했다.

<details>
<summary>323개 경로 보기</summary>

```text
수정  docs/출애굽기/감수본/뽑기.js
추가  tools/art/cloud_lift.py
추가  tools/art/jordan-observation.js
추가  tools/art/miniature.py
추가  tools/art/morning_dew.py
추가  tools/art/sea-family.js
수정  tools/build-goshen.js
추가  tools/build-site.js
수정  tools/build.js
수정  tools/build3d.js
추가  tools/desktop/README.md
추가  tools/desktop/go.mod
추가  tools/desktop/main.go
추가  tools/desktop/main_test.go
수정  tools/test/campaign/road-scenes.js
수정  tools/test/campaign/scenes.js
수정  tools/test/exodus-trail.js
수정  tools/test/full/antigravity-exodus-qa.js
수정  tools/test/full/goshen-border.js
수정  tools/test/full/kiln-lookout.js
수정  tools/test/full/quay-frogs.js
수정  tools/test/game-server.js
추가  tools/test/third/age-actions-palace.js
추가  tools/test/third/audio.js
추가  tools/test/third/brick-gesture.js
추가  tools/test/third/brickyard-story.js
추가  tools/test/third/cloud-lift.js
추가  tools/test/third/contrast.js
추가  tools/test/third/courier-post.js
추가  tools/test/third/crossing-home.js
추가  tools/test/third/crossing-settings.js
추가  tools/test/third/crossing-signals.js
추가  tools/test/third/crossing-turn.js
추가  tools/test/third/crossing-walk.js
추가  tools/test/third/curtain-pair.js
추가  tools/test/third/darkness-notebook.js
추가  tools/test/third/darkness-photos.js
추가  tools/test/third/desert-choice.js
추가  tools/test/third/desert-correction.js
추가  tools/test/third/desert-crew.js
추가  tools/test/third/desert-dial.js
추가  tools/test/third/desert-games.js
추가  tools/test/third/desert-pocket.js
추가  tools/test/third/desert-sound.js
추가  tools/test/third/detour-review.js
추가  tools/test/third/dust-approach.js
추가  tools/test/third/elim-lens.js
추가  tools/test/third/entry-flow.js
추가  tools/test/third/entry-kit.js
추가  tools/test/third/entry-map.js
추가  tools/test/third/entry-relay.js
추가  tools/test/third/entry-state.js
추가  tools/test/third/entry-touch.js
추가  tools/test/third/field-link.js
추가  tools/test/third/field-observations.js
추가  tools/test/third/field-revisit.js
추가  tools/test/third/field-start.js
추가  tools/test/third/field.js
추가  tools/test/third/field3d.js
추가  tools/test/third/goshen-boundaries.js
추가  tools/test/third/goshen-map.js
추가  tools/test/third/goshen-paper-fallback.js
추가  tools/test/third/goshen-resident.js
추가  tools/test/third/goshen-timing.js
추가  tools/test/third/goshen-walk.js
추가  tools/test/third/guide-echo.js
추가  tools/test/third/guided-legacy.js
추가  tools/test/third/guided-play.js
추가  tools/test/third/guided-resume.js
추가  tools/test/third/hail-window.js
추가  tools/test/third/handwork.js
추가  tools/test/third/jordan-story.js
추가  tools/test/third/key-paths.js
추가  tools/test/third/kiln-lens-return.js
추가  tools/test/third/kiln-window.js
추가  tools/test/third/lab-story.js
추가  tools/test/third/loading.js
추가  tools/test/third/locust-notebook.js
추가  tools/test/third/manna-notes.js
추가  tools/test/third/manna-table.js
추가  tools/test/third/matrix.js
추가  tools/test/third/media-audit.js
추가  tools/test/third/midnight-pack-entry.js
추가  tools/test/third/morning-dew.js
추가  tools/test/third/music-preference.js
추가  tools/test/third/nile-branches.js
추가  tools/test/third/nile-memory.js
추가  tools/test/third/nile-play.js
추가  tools/test/third/order-combinations.js
추가  tools/test/third/order-place.js
추가  tools/test/third/palace-fields.js
추가  tools/test/third/palace-last-night.js
추가  tools/test/third/palace-notebook.js
추가  tools/test/third/palace-predictions.js
추가  tools/test/third/palace-reading.js
추가  tools/test/third/palace-reel.js
추가  tools/test/third/palace-tour-turns.js
추가  tools/test/third/palace-view.js
추가  tools/test/third/passover-story.js
추가  tools/test/third/photo-backgrounds.js
추가  tools/test/third/pillar-pair.js
추가  tools/test/third/pillar-reading.js
추가  tools/test/third/pillar-trail.js
추가  tools/test/third/quay-entry.js
추가  tools/test/third/quay-gates.js
추가  tools/test/third/quay-shell.js
추가  tools/test/third/quay-signal.js
추가  tools/test/third/return-photo.js
추가  tools/test/third/revisit.js
추가  tools/test/third/ridge-keys.js
추가  tools/test/third/ridge.js
추가  tools/test/third/river-approach.js
추가  tools/test/third/river-bank.js
추가  tools/test/third/river-controls.js
추가  tools/test/third/river-details.js
추가  tools/test/third/river-family.js
추가  tools/test/third/river-fields.js
추가  tools/test/third/river-focus.js
추가  tools/test/third/river-map.js
추가  tools/test/third/river-pins.js
추가  tools/test/third/river-play.js
추가  tools/test/third/road-bench.js
추가  tools/test/third/road-input.js
추가  tools/test/third/road-traces.js
추가  tools/test/third/road.js
추가  tools/test/third/routes.js
추가  tools/test/third/royal-pieces.js
추가  tools/test/third/royal.js
추가  tools/test/third/sabbath-share.js
추가  tools/test/third/saving.js
추가  tools/test/third/scroll-focus.js
추가  tools/test/third/sea-family.js
추가  tools/test/third/sea-window.js
추가  tools/test/third/sea.js
추가  tools/test/third/shore-duet.js
추가  tools/test/third/shore-song.js
추가  tools/test/third/sinai-feedback.js
추가  tools/test/third/sinai-pick.js
추가  tools/test/third/sinai-story.js
추가  tools/test/third/site-refresh.js
추가  tools/test/third/site-server.js
추가  tools/test/third/sound-scenes.js
추가  tools/test/third/tabernacle-observe.js
추가  tools/test/third/tent-studies.js
추가  tools/test/third/trail-play.js
추가  tools/test/third/village-speed.js
추가  tools/test/third/water-study.js
추가  tools/test/third/weave-study.js
추가  tools/test/third/wild-return.js
추가  tools/test/third/world-review-age.js
추가  tools/test/third/world-review.js
추가  tools/test/third/young-bright-home.js
추가  tools/test/third/zoom.js
추가  web/assets/palace-watch/clue-arm.jpg
추가  web/assets/palace-watch/clue-ash.jpg
추가  web/assets/palace-watch/clue-goat.jpg
추가  web/assets/palace-watch/clue-hands.jpg
추가  web/assets/palace-watch/clue-shoulder.jpg
추가  web/assets/palace-watch/clue-tool.jpg
추가  web/assets/palace-watch/dough-frog.png
추가  web/assets/palace-watch/hail-07-egypt.jpg
추가  web/assets/palace-watch/hail-07-goshen.jpg
추가  web/assets/palace-watch/locust-basket.jpg
추가  web/assets/palace-watch/locust-empty-shore.jpg
추가  web/assets/palace-watch/locust-twig.jpg
추가  web/assets/palace-watch/oven-frog.png
추가  web/assets/plague-details/river-pit.png
추가  web/assets/red-sea/crossing-crowd.mp4
추가  web/assets/red-sea/crowd-21.webp
추가  web/assets/red-sea/family.mp4
추가  web/assets/red-sea/red-sea.mp4
추가  web/assets/wilderness/cloud-lift.mp4
추가  web/assets/wilderness/morning-dew.mp4
수정  web/css/app.css
수정  web/css/bondage.css
추가  web/css/brickyard-story.css
수정  web/css/calf.css
추가  web/css/cloud-lift.css
추가  web/css/darkness-notebook.css
추가  web/css/elim-lens.css
수정  web/css/exodus-trail.css
추가  web/css/lab-story.css
추가  web/css/locust-notebook.css
추가  web/css/manna-table.css
추가  web/css/morning-dew.css
수정  web/css/nile.css
추가  web/css/palace-kiln.css
추가  web/css/palace-survey.css
수정  web/css/palace-watch.css
추가  web/css/passover-observe.css
추가  web/css/passover-story.css
추가  web/css/pillar-trail.css
수정  web/css/red-sea.css
수정  web/css/rephidim.css
추가  web/css/return-photo.css
추가  web/css/sea-family.css
추가  web/css/sinai-story.css
수정  web/css/sinai.css
추가  web/css/tabernacle-observe.css
추가  web/css/water-study.css
추가  web/css/weave-study.css
수정  web/css/wilderness.css
수정  web/expedition.html
수정  web/expedition/app.js
수정  web/expedition/crossing-art.js
수정  web/expedition/crossing.css
수정  web/expedition/crossing.js
수정  web/expedition/dust-field.css
수정  web/expedition/dust-field.js
수정  web/expedition/dust-stage.js
수정  web/expedition/field.css
수정  web/expedition/frog-field.css
수정  web/expedition/frog-field.js
수정  web/expedition/frog-stage.js
수정  web/expedition/kiln-lookout.css
수정  web/expedition/kiln-lookout.js
수정  web/expedition/kiln-stage.js
수정  web/expedition/pasture-field.css
수정  web/expedition/pasture-field.js
수정  web/expedition/pasture-stage.js
수정  web/expedition/play.js
수정  web/expedition/quay.css
수정  web/expedition/quay.js
추가  web/expedition/river-map.js
수정  web/expedition/road-art.js
수정  web/expedition/road-maps.js
추가  web/expedition/road-traces.css
추가  web/expedition/road-traces.js
수정  web/expedition/road.css
수정  web/expedition/road.js
수정  web/goshen/album.js
수정  web/goshen/index.html
수정  web/goshen/mission.js
추가  web/goshen/paper-map.js
수정  web/goshen/river-mission.js
수정  web/goshen/river-scenery.js
수정  web/goshen/start.js
수정  web/goshen/style.css
수정  web/goshen/ui.js
수정  web/goshen/world.js
수정  web/index.html
수정  web/js/app-core.js
수정  web/js/app-questions.js
수정  web/js/app-scene.js
수정  web/js/app.js
수정  web/js/bondage-field.js
추가  web/js/brickyard-story.js
수정  web/js/calf-field.js
수정  web/js/campaign.js
추가  web/js/cloud-lift.js
수정  web/js/curtain-study.js
추가  web/js/darkness-notebook.js
추가  web/js/elim-lens.js
수정  web/js/elim-study.js
수정  web/js/exodus-trail.js
추가  web/js/field-observations.js
추가  web/js/field-resolution.js
추가  web/js/hail-window.js
수정  web/js/horeb-field.js
추가  web/js/kiln-window.js
추가  web/js/lab-story.js
추가  web/js/locust-notebook.js
추가  web/js/manna-table.js
수정  web/js/miriam-record.js
추가  web/js/morning-dew.js
수정  web/js/nile-art.js
수정  web/js/nile-game.js
수정  web/js/nile-rapids.js
수정  web/js/order-question.js
수정  web/js/palace-darkness.js
수정  web/js/palace-dust.js
수정  web/js/palace-flies.js
수정  web/js/palace-frogs.js
수정  web/js/palace-hail.js
수정  web/js/palace-kiln.js
수정  web/js/palace-locust.js
수정  web/js/palace-midnight.js
수정  web/js/palace-watch-scenes.js
수정  web/js/palace-watch.js
수정  web/js/palace.js
수정  web/js/passover-field.js
추가  web/js/passover-story.js
수정  web/js/passover.js
수정  web/js/pillar-field.js
추가  web/js/pillar-trail.js
수정  web/js/plague-evidence-film.js
수정  web/js/red-sea-play.js
수정  web/js/red-sea.js
수정  web/js/rephidim-field.js
수정  web/js/return-voyage.js
수정  web/js/scene-music.js
추가  web/js/sea-family.js
수정  web/js/sinai-field.js
추가  web/js/sinai-story.js
수정  web/js/tabernacle-record.js
수정  web/js/tablet-study.js
추가  web/js/water-study.js
추가  web/js/weave-study.js
수정  web/js/wilderness-feel.js
추가  web/js/wilderness-games.js
수정  web/js/wilderness.js
수정  web/kiln-lookout.html
수정  web/river-quay.html
추가  web3d/assets/jordan-observation.mp4
수정  web3d/css/game.css
추가  web3d/css/jordan-story.css
수정  web3d/index.html
수정  web3d/js/fx-audio.js
수정  web3d/js/game-awe.js
수정  web3d/js/game-controls.js
수정  web3d/js/game-exploration.js
수정  web3d/js/game-jordan.js
수정  web3d/js/game-loop.js
수정  web3d/js/game-prologue.js
수정  web3d/js/game-save.js
수정  web3d/js/game-scene.js
수정  web3d/js/game-story.js
수정  web3d/js/game-travel.js
수정  web3d/js/game-ui.js
수정  web3d/js/game.js
추가  web3d/js/jordan-story.js
수정  web3d/js/models_jordan-people.js
수정  web3d/js/world.js
```
</details>
