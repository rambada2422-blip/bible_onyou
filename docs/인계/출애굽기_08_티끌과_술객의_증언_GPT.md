# 08 티끌과 술객의 증언

2026-12-02 · `codex/exodus-nile-quay` · 출 8:16–19 · 목회자 미감수

## 들어가는 길

휴대폰에서 [08 흙마당](https://bible-onyou-nile-quay.taupemast4.chatgpt.site/#dust8)을 열어 연령과 ‘흙마당으로’를 고른다. 07 가족 카드의 ‘셋째 재앙으로’와 기존 왕궁 셋째 재앙 입구의 ‘휴와 흙마당 확대경 탐사’로도 들어간다. 07에서 바로 들어가면 연령과 소리 설정을 이어받는다.

## 원고와 플레이

[Claude의 2판](../출애굽기/원고/08_티끌과_술객의_증언.md) 순서대로 우리 곁에서 시작한다. 확대경을 흙 위로 끌어 움직이는 이를 찾아 누르고, 보고 있는 그 순간을 찍는다. 사진 한 장을 보관한 뒤 6초 무음 필름과 첫째·둘째 재앙의 수첩을 연다. 앞 회차 사진이 없는 자리에는 ‘대표 관찰 그림’을 표시한다.

돌계단에서는 술객들의 시도와 바로의 반응을 글 없이 관찰한다. 8~10세는 사진과 풀이로 결말을 읽는다. 11~14세는 술객들이 한 일과 말을 잇고, 15~17세는 술객들이 인정한 것과 바로의 반응을 나눈다. 높은 연령의 해석 보너스는 건너뛸 수 있다. 결말 뒤 부속 1개와 도감 1개를 기록하고 가족 카드를 연다. 부모·교사 수첩에는 연령별 기록과 아이가 찍은 사진이 남는다.

작업대 아래 실을 찾아 조립하면 등불로 탐험대의 야간 수첩을 읽을 수 있다. 첫 화면으로 나가도 장비는 같은 여행의 연령별 저장 칸에 남는다. ‘시대를 떠나기’를 고르면 등잔과 실을 작업대에 돌려놓는다. 후속 장면은 `DustField.hasLamp(연령번호)`로 확인할 수 있다.

[흙 위의 확대경](사진/08_흙마당_확대경.jpg) · [돌계단에서 본 증언](사진/08_돌계단_증언.jpg)

## 바뀐 파일과 재현

| 구분 | 파일 |
| --- | --- |
| 모바일 입구와 07 연결 | `web/river-quay.html`, `web/js/palace.js`, `web/expedition/quay.js`, `web/expedition/frog-field.js` |
| 08 진행·원고·조작·화면 | `web/expedition/dust-field.js`, `dust-manuscript.js`, `dust-stage.js`, `dust-field.css` |
| 3D 마당과 음성 | `web3d/dust-courtyard-art.js`, `web/assets/audio/dust-court/`의 MP3 17개 |
| 묶기·자동 조작 | `tools/build-nile-quay.js`, `tools/check.js`, `tools/test/full/quay-dust.js`, `tools/test/full/palace-dust.js` |

- `node tools/build-nile-quay.js`를 실행하면 두 재앙의 음성·영상이 내장된 `dist/river-quay.html`이 생긴다. 다운로드판 첫 화면에서 ‘셋째 재앙 · 티끌과 술객의 증언’을 고른다.
- `node tools/build-nile-quay.js --site <폴더>`는 웹용 첫 화면과 필요한 미디어 파일을 만든다. 08의 퍼즐 앞 필름은 `exodus-plagues/plague-03.mp4`, 가족 카드에서 다시 보는 영상은 `exodus-palace/03.mp4`다. 웹용 음성·사진 47개와 영상 4개를 원본과 바이트 단위로 대조했다.
- Playwright를 설치한 환경에서 `node tools/test/full/quay-dust.js`는 실제 입력으로 세 연령의 오프라인판을 검사한다. 기존 왕궁의 원본·묶음판 입구는 `node tools/test/full/palace-dust.js`로 확인한다.
- WebKit 26.5에서 세 연령 완주, 화면 회전, 직접 찍은 사진 복원, 출 8:19 수첩, 6초 무음 필름과 41초 결말 영상의 종료 후 자동 이동을 확인했다. Linux용 WebKit의 버튼·촬영은 터치, 드래그는 같은 포인터 이벤트를 쓰는 마우스로 검사했다. 실제 iPhone이나 Android 단말, 아동·청소년 플레이는 아직 확인하지 못했다.

## 다음 제작

다음 신규 카드는 09 ‘두 목장의 기록’이다. 원고 2판의 순서와 `exodus-plagues/plague-05.mp4`를 사용한다. `exodus-palace/05.mp4`는 09에서 사용하지 않는다. 08의 출 8:19와 고등 해석 보너스, 고센의 녹음·자막 보류 문구는 대표와 목회자의 검토 대상이다.
