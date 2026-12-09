# 출애굽기 14장 편집 원본

각 장면의 입력은 `art/`의 768×512 RGB PNG다. 아래 시간은 개별 컷의 시작점을 48초짜리 게임 영상 안에서 잰 값이다.

| 시간 | 원화 | 장면 |
|---|---|---|
| 0–6초 | `chase.png` | 바로의 병거 추격 |
| 6–11초 | `cloud.png` | 두 진영 사이의 구름 기둥 |
| 11–17초 | `wind.png`, `wind-open.png` | 모세가 손을 내밀고 동풍에 바닷길이 열림 |
| 17–26초 | `crossing.png` | 가족과 가축이 건너편으로 향하는 행렬 |
| 26–31초 | `army.png` | 애굽 군대가 바닷길로 들어옴 |
| 31–35초 | `hand.png` | 건너편에서 다시 손을 내미는 모세 |
| 35–43초 | `surge.png` | 물이 돌아와 군대를 덮음 |
| 43–48초 | `shore.png` | 건너편 기슭의 아침 |

컷 담당자는 배정받은 원화를 편집하고 자기 작업 폴더에 결과를 출력한다. `wind-open.png`는 바닷길이 다 열린 끝 그림이다. 물이 돌아오는 컷은 `army.png`에서 이어지므로 두 담당자가 병거의 방향과 위치를 맞춘다. 컷의 움직임과 전환은 `render.py`, 좌표에 따른 화소 보간은 `remap.c`에서 관리한다.

## 렌더링

Linux에서 Python 3, NumPy, SciPy, Pillow, C 컴파일러(`cc`), H.264·AAC 인코딩이 가능한 FFmpeg를 사용한다. 아래 명령은 저장소 루트에서 실행한다. 출력 파일은 자신이 맡은 세션의 경로로 바꿀 수 있다.

```sh
python videos/exodus-14/render.py --frame 38 /tmp/onyou-water/frame.png
python videos/exodus-14/render.py --shot crossing /tmp/onyou-crowd/crossing.mp4
python videos/exodus-14/render.py /tmp/onyou-film/red-sea.mp4
```

한 프레임은 전체 영상 시각으로 지정한다. 컷 출력에는 해당 구간의 소리와 진입 전환을 포함한다. 전체 출력은 24fps, 768×512, 48초다. 검토를 마친 뒤 영상 통합 담당이 `web/assets/film/red-sea.mp4`와 게임 실행본을 갱신한다.
