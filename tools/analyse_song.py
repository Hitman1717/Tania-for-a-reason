"""Turns a song into src/song.json (loudness envelope + onsets).
usage: ffmpeg -i song.mp3 -ac 1 -ar 22050 -f s16le a.raw && python tools/analyse_song.py a.raw src/song.json"""
import sys, json, numpy as np
from scipy.signal import stft, find_peaks
from scipy.ndimage import uniform_filter1d, maximum_filter1d
sr, hop = 22050, 441                      # 50 frames / second
a = np.fromfile(sys.argv[1], dtype='<i2') / 32768
f, t, Z = stft(a, sr, nperseg=1024, noverlap=1024 - hop)
M = np.log1p(200 * np.abs(Z))
flux = np.maximum(0, np.diff(M, axis=1, prepend=M[:, :1])).sum(0)
local = uniform_filter1d(flux, 50) + 1e-6
peaks, _ = find_peaks(flux, height=local * 1.35 + flux.max() * .02, distance=8)
strength = np.clip(flux[peaks] / np.percentile(flux[peaks], 95), 0, 1)
n = len(a) // hop
rms = np.sqrt((a[:n * hop].reshape(n, hop) ** 2).mean(1))
rms = uniform_filter1d(rms, 15)
rms = np.clip(rms / np.percentile(rms, 98), 0, 1)
env = rms[::5]                            # 10 / second
json.dump({'duration': round(len(a) / sr, 2), 'envRate': 10,
  'env': [round(float(x), 2) for x in env],
  'onsets': [[round(float(t[p]), 2), round(float(s), 2)] for p, s in zip(peaks, strength)]},
  open(sys.argv[2], 'w'), separators=(',', ':'))
print(len(peaks), 'onsets')
for lo, hi in ((0, 14), (68, 78), (144, 153), (218, 227)):
    print(lo, [(round(float(t[p]),2), round(float(s),2)) for p, s in zip(peaks, strength) if lo <= t[p] < hi])
    print('  env', [round(float(x),2) for x in env[lo*10:hi*10:2]])
