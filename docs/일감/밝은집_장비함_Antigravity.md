# Antigravity · 밝은 집 옆에서 장비함의 각인 읽기

M13의 아이들이 **이미 밝은 이스라엘 자손의 거처 옆에서**, 08에서 얻은 기름 등불과 11에서 얻은 가리개를 사용해 자기 장비함의 각인을 읽는 선택형 터치 활동을 구현한다. 근거는 [원고 13 2판 3·4·8절](../출애굽기/원고/13_흑암과_빛이_있는_거처.md)과 [제작 지시 13번](https://github.com/rambada2422-blip/bible_onyou/blob/7033ffd/docs/일감/출애굽기_후속제작_00-23.txt)이다. 원고 원본은 7703291 스냅숏의 e9f1ced 판이다. 카드 ID는 `bright-case-inscription`, 제출 브랜치는 `antigravity/exodus-bright-case`다.

- `web/expedition/bright-case.js`는 독립 호출 `window.BrightCase.open(root, {place, markedHome, lamp, shade, alreadyRead, reducedMotion, onRead})`를 제공한다. place가 'bright-home'이고 markedHome, lamp, shade가 모두 정확히 true일 때만, 표식을 놓고 돌아온 아이에게 여행자 장비함 내부를 보여 준다. 없던 장비를 지급하지 않는다. 빠진 값, 오래된 저장, 어두운 골목에서는 root를 비워 둔다. 같은 root를 다시 열어도 앞 장면이 남지 않는다.
- 열린 장비함 안에서 아이가 등불을 맞대고 가리개를 손으로 맞추면 새긴 무늬가 또렷해진다. 두 조작에 각각 `data-tool="lamp"`, `data-tool="shade"`를 붙인다. 접근 가능한 큰 터치 대상과 화면 안 피드백을 제공한다. 어느 조작부터 해도 된다. 두 조작을 마치면 `data-inscription` 요소에 원고 8절의 “『탐험대 이야기』 밝은 집 옆에서 등불과 가리개로 장비함 안의 새긴 글을 읽었어요.”를 표시한다. onRead()는 첫 완성에서 1회, alreadyRead=true로 복원하면 기록을 표시하고 콜백을 다시 부르지 않는다.
- 조명·그림·애니메이션은 장비함 안에서만 보인다. 몸 밖·담장·어두운 골목·밝은 거처의 원래 빛을 조절하거나 빛의 근원을 제시하지 않는다. 가족 질문과 본편의 정답을 새긴 글에 싣지 않는다. 이 선택 활동은 부속·도감·보상·가족 카드에 영향을 주지 않는다. 동작 줄이기와 소리 끄기에서도 완주한다.
- `web/expedition/bright-case-preview.html`에서 위치·기존 장비·읽은 상태를 바꾸며 오프라인으로 직접 조작하게 한다. `docs/인계/밝은집_장비함_Antigravity.md`에 작은 세로 화면·가로 화면, 잠금과 복원, 일반/동작 줄이기, 화면 밖에 효과가 번지지 않는지 점검한 결과와 실물 기기 검증 여부를 적는다. 제출은 이 세 파일에 한한다.
