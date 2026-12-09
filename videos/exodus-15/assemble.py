"""Join the opening, Miriam sequence and score for the Exodus 15 preview."""
import argparse
import subprocess
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for name in ('opening', 'miriam', 'score', 'output'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    filters = (
        '[0:v]fps=24,scale=768:512,setsar=1,trim=end_frame=144,setpts=PTS-STARTPTS[a];'
        '[1:v]fps=24,scale=768:512,setsar=1,trim=end_frame=288,setpts=PTS-STARTPTS[b];'
        '[a][b]concat=n=2:v=1:a=0[v];[2:a]atrim=end=18,asetpts=PTS-STARTPTS[sound]'
    )
    subprocess.run([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
        '-i', args.opening, '-i', args.miriam, '-i', args.score,
        '-filter_complex', filters, '-map', '[v]', '-map', '[sound]',
        '-r', '24', '-fps_mode', 'cfr', '-video_track_timescale', '24000',
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '112k', '-movflags', '+faststart', args.output
    ], check=True)


if __name__ == '__main__':
    main()
