"""Usage: python3 tools/analyze.py audio_44k_mono.f32 <fps> [out.bin]"""
# Emulates Web Audio AnalyserNode.getByteFrequencyData (fftSize=512, smoothing 0.8, -100..-30 dB)
# polled at 60 Hz (the browser's rAF rate) and sampled down to the requested fps.
import numpy as np, sys
sr = 44100
a = np.fromfile(sys.argv[1], dtype=np.float32)
N = 512
win = np.blackman(N)
dur = len(a) / sr
fps = int(sys.argv[2]) if len(sys.argv) > 2 else 30
polls = int(dur * 60) + 2
prev = np.zeros(N // 2)
out = []
for k in range(polls):
    t = k / 60
    e = int(t * sr)
    seg = a[max(0, e - N):e]
    if len(seg) < N: seg = np.pad(seg, (N - len(seg), 0))
    X = np.abs(np.fft.rfft(seg * win))[:N // 2] / N
    prev = 0.8 * prev + 0.2 * X
    db = 20 * np.log10(np.maximum(prev, 1e-12))
    out.append(np.clip(255 * (db + 100) / 70, 0, 255).astype(np.uint8))
out = np.array(out)
step = 60 // fps
frames = out[::step][: int(np.ceil(dur * fps))]
frames.tofile(sys.argv[3] if len(sys.argv) > 3 else f'freq{fps}.bin')
print('duration', dur, 'frames', len(frames), frames.shape)
