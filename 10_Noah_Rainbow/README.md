# 세션 10 · 무지개에 담긴 하나님의 약속 (노아 36쪽 엔딩)

12초 엔딩 장면을 실제 3D 공간으로 만든 작업 폴더다. 모든 모양과 재질을 Python 코드로 만들기 때문에, 코드만 있으면 장면을 처음부터 다시 만들 수 있다.

## 폴더

| 위치 | 내용 |
|---|---|
| `노아_무지개.blend` | 편집용 Blender 파일 (Blender 4.5 LTS 이상). `assets/` 와 같은 폴더에 두어야 한다 |
| `assets/cloth_sim/` | 옷 12벌의 천 시뮬레이션 결과 (PC2, 2프레임 간격) |
| `assets/cloud_dome.exr` | 부피가 있는 구름을 계산해 구운 하늘 |
| `assets/손잡기.json` | 부부 네 쌍의 맞잡은 손가락 각도 |
| `assets/mpfb2_cc0/` | 인체 기본 데이터 (CC0) |
| `scripts/` | 장면을 만드는 코드 |
| `final/` | 납품 영상과 그림 |
| `report/` | 보고서, 에셋 출처와 라이선스 |

GitHub 저장소에는 용량이 큰 `.blend`, `assets/cloth_sim/`, `assets/mpfb2_cc0/` 가 없다. 이 셋은 납품 묶음(zip)에 들어 있다.

## PC에서 다시 렌더하기 (RTX 4070)

`scripts\PC_GPU렌더.bat` 을 두 번 누르면 된다. 공통 잠금 `C:\workspace\Onyu3D\gpu.lock` 을 얻을 때까지 기다렸다가 시작하고, 끝나면 자기 잠금만 푼다. 결과는 `renders\pc_*` 에 따로 저장하므로 기존 납품물을 덮어쓰지 않는다.

## 처음부터 다시 만들기

Python 3.11 에 `bpy==4.5.18`, `numpy`, `scipy`, `matplotlib`, `pillow`, `numba`, `opencv-python-headless` 를 설치한 환경에서 `scripts/` 안에서 차례로 실행한다.

```
python clouds.py bake 6400             # 구름 하늘 -> assets/cloud_dome.exr
python grip.py                         # 맞잡은 손의 손가락 각도 -> assets/손잡기.json
python family.py sim noah              # 옷 시뮬레이션: noah noah_w shem shem_w ham ham_w japheth japheth_w 각각
python family.py polish noah           # 다듬기: 떨림 제거, 몸 뚫림 밀어내기. 여덟 명 이름을 이어 적어도 된다
python scene.py build                  # 장면 조립 -> cache/scene.blend
python render.py anim --spp 8          # 1920x1080, 1~288프레임. 끊겨도 다시 실행하면 이어서 한다
python family_hd.py --frames 104-288 --spp 7   # 가족 부분만 두 배 해상도로 다시 그려 합침 -> renders/final_1080p_hd (1~103 은 그대로 복사)
python render.py still 표지            # 3840x2160 (배경화면, 포스터도 같은 방법)
python steady.py ../renders/final_1080p_hd ../renders/final_1080p_steady   # 프레임 사이 잔무늬 흔들림 줄이기
python deliver.py                      # MP4 와 주요 6컷을 만들고 규격과 재생을 확인
```

## 코드 안내

| 파일 | 맡은 일 |
|---|---|
| `scene.py` | 전체 조립, 카메라 길, 빛, 폭포, 앞가지 |
| `terrain.py` `landmat.py` | 땅 모양과 땅 재질 |
| `atmos.py` | 하늘, 해, 구름 배치, 무지개, 안개, 빛줄기 |
| `clouds.py` | 뭉게구름: 덩이를 쌓은 부피에 빛이 스며드는 것을 직접 계산해 하늘 그림으로 굽는다 |
| `meadow.py` `plants.py` `trees.py` | 풀, 꽃, 물방울, 바위, 나무와 바람 |
| `ark.py` | 방주 |
| `humans.py` `hair.py` `acting.py` | 인체, 머리카락, 자세와 시선 |
| `grip.py` | 상대의 손에 닿되 파고들지 않는 손가락 굽힘 찾기 |
| `garments.py` `family.py` | 옷본, 천 시뮬레이션, 다듬기, 가족 조립 |
| `stills.py` | 표지, 배경화면, 포스터의 별도 구도 |
| `render.py` `gpulock.py` | 렌더와 GPU 공통 잠금 |
| `family_hd.py` | 작게 잡힌 얼굴이 뭉개지지 않게 가족 부분만 두 배 해상도로 렌더해 합친다 |
| `steady.py` | 앞뒤 프레임을 움직임에 맞춰 겹쳐 흰머리와 먼 풀의 잔무늬 흔들림을 줄인다. 원본 프레임은 그대로 둔다 |
| `deliver.py` | 영상과 6컷 만들기, 규격과 재생 확인 |
| `shot.py` | 한 장만 빠르게 찍어 보는 시험 렌더 |
