@echo off
chcp 65001 > nul
rem 세션 10 - 노아의 무지개: PC(RTX 4070)에서 GPU 로 다시 렌더한다.
rem 공통 잠금 C:\workspace\Onyu3D\gpu.lock 을 얻을 때까지 기다렸다가 시작하고, 끝나면 내 잠금만 푼다.
setlocal
set ROOT=%~dp0..
if "%BLENDER%"=="" for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender*") do set "BLENDER=%%D\blender.exe"
if not exist "%BLENDER%" (echo Blender 를 찾지 못했습니다. set BLENDER=경로 로 지정하세요. & exit /b 1)
echo Blender: %BLENDER%
"%BLENDER%" -b --factory-startup --python-exit-code 1 --python "%ROOT%\scripts\render.py" -- anim --blend "%ROOT%\노아_무지개.blend" --spp 64 --gpu --out "%ROOT%\renders\pc_1080p" || exit /b 1
"%BLENDER%" -b --factory-startup --python-exit-code 1 --python "%ROOT%\scripts\render.py" -- still 표지 --blend "%ROOT%\노아_무지개.blend" --spp 256 --gpu --out "%ROOT%\renders\pc_표지.png" || exit /b 1
"%BLENDER%" -b --factory-startup --python-exit-code 1 --python "%ROOT%\scripts\render.py" -- still 배경화면 --blend "%ROOT%\노아_무지개.blend" --spp 256 --gpu --out "%ROOT%\renders\pc_배경화면.png" || exit /b 1
"%BLENDER%" -b --factory-startup --python-exit-code 1 --python "%ROOT%\scripts\render.py" -- still 포스터 --blend "%ROOT%\노아_무지개.blend" --spp 256 --gpu --out "%ROOT%\renders\pc_포스터.png" || exit /b 1
ffmpeg -y -framerate 24 -i "%ROOT%\renders\pc_1080p\%%04d.png" -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -movflags +faststart -an "%ROOT%\renders\pc_노아_무지개_1080p24.mp4"
endlocal
