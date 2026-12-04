# 13편 · 08 등불과 11 가리개를 왕궁의 밝은 집 장비함에 잇기

카드 `darkness-palace-gear` 하나를 맡는다. 시작점은 11편 작업대가 들어간 `ec1b1d6`이다. 근거는 이 브랜치의 `docs/출애굽기/원고/13_흑암과_빛이_있는_거처.md` 2판의 3·4·8절이다. 13편 가족 카드와 보호자 질문은 별도 Claude 카드다.

1. 일반 게임 `web/index.html#palace-darkness`와 `dist/preview.html#palace-darkness`에서 기존 두 거처를 살핀 뒤 아이가 밝은 집에 표식을 직접 놓도록 한다. 집으로 이동하거나 사진을 찍기만 하면 표식이 생기지 않는다. 표식의 버튼에 `data-mark-bright-home`을 둔다. 다른 거처 사진, 출 10:23 본문, 왕궁 진입은 장비와 무관하게 계속 열린다.
2. 현재 아이와 같은 단계의 08 저장(`onyou.dust-yard.v1.0/1/2`와 왕궁의 `t1/t2/t3`가 차례로 대응)에 `lamp === true`이고 반납하지 않았으며, 기존 11 저장 `BO.app2d.state.palace.hailShade === 'crafted'`일 때만 이미 밝은 집 옆 장비함 안을 열 수 있다. 08을 같은 시대에 진행하던 기기로 한정하고, 연령 미지정·다른 연령 장비·손상·반납한 저장에서 자동 지급하지 않는다. 11의 천만 보관하거나 반납한 경우에도 같다.
3. 기존 검증 모듈 `web/expedition/bright-case.js`를 그대로 사용한다. 모듈을 두 입구에서 불러와 밝은 집에서 표식 뒤에만 두 도구를 맞출 수 있게 한다. 읽으면 아이가 붙인 표식과 읽음이 복원되고 완료 보상·도감·사진·가족 카드가 늘어나지 않는다. 본문 속 빛, 어두운 방, 왕궁의 결과에 장비 효과를 내지 않는다. 전제 미충족으로도 본편을 끝까지 볼 수 있다.
4. 빌드 뒤 두 입구에서 장비 없음, 다른 단계 등불, 이미 만든 가리개, 11편에서 반납한 가리개, 읽은 뒤 복원을 검사한다. 작은 세로 화면과 동작 줄이기에서 도구 버튼이 작동하는지 확인한다. 실제로 실행한 단계, 결과, 실물 기기 사용 여부를 인계에 남긴다.

수정 범위는 `web/js/palace-darkness.js`, `web/index.html`, `tools/build.js`, `docs/인계/흑암_장비함_본편연결_Antigravity.md`다. 자동 수락 검사는 `node tools/build.js`, 총괄 큐의 `darkness-palace-gear-check.cjs`, 기존 `node tools/test/full/palace-darkness.js`다.
