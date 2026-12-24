# 세션 06 — 방주로 향하는 동물 행렬

《노아의 방주》 11~13쪽을 바탕으로 만든 12초 장면. 자세한 설명은 `docs/제작보고서.md`.

## 폴더

| 위치 | 내용 |
|---|---|
| `noah_animals.blend` | 편집 가능한 장면 (Blender 5.1 이상) |
| `renders/final/` | 영상(MP4), 4K 대표 그림, 주요 6컷 |
| `renders/v01_layout` ~ `v04_motion` | 단계별 이전 결과 |
| `models/*.glb` | 게임용 동물 모델 16개 (골격·반복 동작·텍스처 포함) |
| `scripts/` | 처음부터 다시 만드는 파이썬 코드 |
| `docs/` | 제작 보고서, 출처와 라이선스 |

## 대표님 PC에서 다시 그리기 (RTX 4070)

폴더 전체를 `C:\workspace\Onyu3D\06_Noah_Animals`에 두고, 일반 명령 창에서:

```
pip install numpy opencv-python openexr
python scripts\run_on_pc.py --blender "블렌더 설치 경로\blender.exe"
```

- GPU를 쓰기 전에 `C:\workspace\Onyu3D\gpu.lock`을 잡고, 다른 세션이 쓰는 중이면 기다린다. 끝나면 자기 잠금만 푼다.
- 멈췄다가 다시 실행하면 이미 그린 장면은 건너뛰고 이어서 그린다.
- 4K 대표 그림만: 끝에 `--still 172`를 붙인다.
- ⚠️ 이 실행기의 GPU 렌더 부분은 대표님 PC에서 아직 돌려 보지 못했다. 잠금 규칙만 시험했다.

## 처음부터 다시 만들기

```
python -m venv venv
venv\Scripts\activate
pip install bpy numpy scipy scikit-image numba trimesh fast-simplification opencv-python openexr pillow
python scripts/build.py noah_animals.blend
python scripts/render.py noah_animals.blend renders/v06_final 1 288 1 1920 6
python scripts/temporal.py renders/v06_final 1 288 renders/v07_clean
python scripts/models.py
```

점검: `check_motion.py`(발 미끄러짐·땅 관통), `check_ear.py`(귀 관통), `check_models.py`(게임 모델 다시 열어 보기).
