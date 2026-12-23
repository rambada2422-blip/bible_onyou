"""제목 화면의 하프 소리(page.wav)를 만든다. 직접 쓴 여섯 음, 악기 소리는 FluidR3 GM 사운드폰트(MIT).
  python make_page_sound.py   (pretty_midi, numpy, scipy, fluidsynth 필요)"""
import subprocess, tempfile
from pathlib import Path
import numpy as np, pretty_midi as pm
from scipy.io import wavfile

song, harp, strings = pm.PrettyMIDI(), pm.Instrument(46), pm.Instrument(48)
for i, p in enumerate([50, 57, 62, 65, 69, 74]): harp.notes.append(pm.Note(62 - i * 2, p, .25 + i * .13, 3.4))
for p in (38, 50, 57): strings.notes.append(pm.Note(44, p, .1, 2.6))
song.instruments += [harp, strings]
with tempfile.TemporaryDirectory() as t:
    song.write(t + '/page.mid')
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.7', '-r', '48000', '-F', t + '/p.wav', '/usr/share/sounds/sf2/FluidR3_GM.sf2', t + '/page.mid'], check=True)
    rate, a = wavfile.read(t + '/p.wav')
a = a.astype(float)[:int(4.5 * 48000)]; a = a / abs(a).max() * 32767 * .30
a *= np.minimum(1, np.arange(len(a))[::-1] / (48000 * 1.4))[:, None]
wavfile.write(Path(__file__).with_name('page.wav'), 48000, a.astype(np.int16))
