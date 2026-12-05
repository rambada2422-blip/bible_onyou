# 10 작업장 바깥 · 첫 관찰 시연

휴대폰에서 ‘거점으로’를 눌러 세 친구와 작업장으로 간다. 짐 고정띠를 만들어 좁은 길을 통과하고, 영상에서 본 것과 화덕 곁에 내려앉은 것을 관측틀로 견준다. 청록색 천막 근처에서 작업대와 높은 전망을 찾을 수 있다. 고정띠는 세 친구가 자기 짐에만 쓴다. 띠를 만들지 않으면 좁은 길에서 가방이 흔들리고 잠시 걷는 속도가 줄어든다. [첫 관찰 열기](https://bible-onyou-nile-quay.taupemast4.chatgpt.site/kiln.html)

원고 5.1의 정답·오답과 해당 구절을 확인한 곳에서 이 시연이 끝난다. 10편의 보상, 5.2의 뜰 관찰, 5.3의 두 재앙 기록 짝짓기와 가족 카드는 뒤에 연결한다. 09 가족 카드의 ‘여섯째 재앙 · 작업장 바깥 첫 관찰’을 누르면 연령과 소리 설정을 이어받는다. 웹판과 각 편을 따로 저장하는 오프라인판을 제공한다. [09부터 플레이](https://bible-onyou-nile-quay.taupemast4.chatgpt.site/#pasture9)

## 현장과 원고

경계 쪽 거점 → 좁은 길 → 작업장 바깥 전망 → 글자·소리 없는 6초 영상 → 화덕 곁 관측틀 → 그림 세 장 → 발견과 출 9:8–10 순이다. 관측틀에서 재더미가 있는 자리로 손가락을 옮기거나 ‘바닥으로 조준’과 ‘이 자리 기록’을 누른다. 8~10세에게는 정답 뒤에 출처를 단 어린이 풀이와 샤론의 낭독을 제공한다. 11세 이상은 1961년 개역한글판 세 절과 낱말 풀이를 읽을 수 있다. 퀴즈에 쓰는 재는 화덕 옆에 쌓여 있고, 모세의 두 손을 누르는 조작은 없다.

원고 파일은 Claude의 출애굽기 10 원고 2판, 원격 커밋 `77032916`의 사본이다. Git 원본 식별자는 `31abd58c`로 일치한다. 배포 영상은 `main`의 `74fb1cf`에서 승인한 `videos/exodus-plagues/plague-06.mp4`와 SHA-256이 같다. 작업장의 화덕이 모세가 재를 가져간 바로 그 곳이라는 설정은 두지 않았다. [Claude 원고](../출애굽기/원고/10_풀무의_재와_술객.md) · [음성 제작 기록](출애굽기_10_풀무_음성_GPT.md)

[3D 작업장 전망](사진/10_작업장_바깥_화덕.jpg) · [화덕 곁에 놓은 관측틀](사진/10_화덕_곁_관측틀.jpg)

## 재현과 검증

`node tools/build-kiln-lookout.js --offline 작업장.html`은 영상·그림·낭독을 담은 단일 HTML을 만든다. `node tools/build-nile-quay.js --site <폴더>`는 같은 사이트에 09의 `index.html`과 10의 `kiln.html`을 만든다. `node tools/check.js`가 두 게임을 빌드한다. `node tools/test/full/kiln-lookout.js`로 10의 연령별 터치·저장을 독립 재현할 수 있다.

- Chromium에서는 320×568부터 1024×768까지 네 화면의 게임 입구와 실제 3D 이동을 확인했다. 480×265 가로에서는 그림 세 개와 샤론 단서·다시 보기 버튼이 함께 보인다. 좁은 화면에서도 개구리 몸이 드러나게 사진을 확대했다.
- WebKit에서 세 연령이 원고 5.1 끝까지 진행했다. 영상이 자연 종료되는 경우와 불러오기 실패 뒤 현장 그림으로 계속하는 경우를 확인했다. 외부 연결을 끈 320×568에서는 사진 선택·정답 화면을 열었을 때 제목에 초점이 놓였고, 새로고침 뒤 정답·마침 기록이 복원됐다.
- DOT는 손으로 짐 끈을 고정하면 좁은 길에서 가방이 덜 흔들리는 점을 확인했다. 고등 경로에서는 관측틀로 찾은 물체를 곧바로 그림에서 다시 고르는 대목이 쉽다는 의견을 남겼다. 정식 터치 검사 세 연령 연속 실행은 오류 없이 종료됐다.
- 원본 게임과 웹용 묶음 둘 다 09 가족 카드에서 10으로 가는 세 연령의 여섯 경로를 확인했다. 09 부속과 도감 기록은 보존된다. 10 시연의 관찰·장비와 사진 순서는 연령별로 따로 저장한다.
- 10편은 현장 소스·오프라인 파일·웹용 페이지에서 확인했다. Sites에서 소유자 전용 배포 성공을 확인했다. 작업 서버의 HTTP 프록시가 배포 주소 직접 접속을 403으로 차단해 터치 검사는 업로드한 것과 바이트가 같은 웹용 페이지에서 했다. 실물 기기와 실제 청소년이 느끼는 난이도, 한국어 낭독 발음, 목회자 감수는 남아 있다.

구현은 `web/kiln-lookout.html`, `web/expedition/kiln-lookout.js`, `kiln-stage.js`, `kiln-lens.js`, `kiln-lookout.css`, `web3d/kiln-lookout-art.js`에 있다. 09 연결은 `web/river-quay.html`과 `web/expedition/pasture-field.js`, 빌드·검사는 `tools/build-kiln-lookout.js`, `tools/build-nile-quay.js`, `tools/check.js`, `tools/test/full/kiln-lookout.js`다.

Antigravity가 제출한 [14편 개인 짐 꾸리기](https://github.com/rambada2422-blip/bible_onyou/commit/f1a36f14c755e1269c2b55e13dd924905d3d8562)는 8·12·17세 타이밍과 복원 검사를 통과했다. 실행 기록 1012번에서 완료 처리하고 [기존 왕궁·유월절에 연결하는 작업](https://github.com/rambada2422-blip/bible_onyou/commit/240f066ba11281f882770da0ea2898d541d2dc2f) 한 건을 배정했다. Claude는 [13편 흑암 가족 카드](https://github.com/rambada2422-blip/bible_onyou/tree/claude/exodus-darkness-family) 한 건을 맡고 있다. [큐 1014번](https://github.com/rambada2422-blip/bible_onyou/commit/43ee785ec05bcf5c202485b5df5afdf2afee9fd1) 확인 시 두 새 작업은 공식 CLI 설정 대기였다.

09와 10을 함께 묶은 게임에서 `node tools/check.js --full`을 실행했다. 두 목장과 화덕 첫 관찰을 포함한 자동 조작 32개가 모두 통과했다. 확인 필요 항목은 기존 브랜치의 공통규칙서와 내용 파일이 main과 다르다는 알림이다.

```text
점검 종류: 전체 · 통과 36/37 · 확인 필요 1
점검 결과: 합격 (확인 필요 1건)
```
