# "It Works On My Machine": lyric videos

Two canvas-based lyric videos for the song, plus an offline renderer that turns either one into
a frame-exact 1080p60 MP4.

| Folder | What it is |
| --- | --- |
| `gemini/index.html` | The page Gemini wrote, saved unchanged. |
| `claude/` | The version built from scratch: `index.html` + `video.js`, with `lyrics.js` (per-word timings) and `beats.js` (beat grid). |
| `claude-3d/` | The cinematic cut: the same synced lyrics and scenes as holographic panels over WebGL shader worlds (synthwave horizon, neon city flyover, server-rack corridor, hyperspace tunnel, nebula, spotlight void, sunrise), with bloom, chromatic aberration and glitch transitions. |
| `render.mjs` | Headless-Chromium renderer that pipes frames into ffmpeg. |
| `tools/` | `align.py` (lyrics ↔ Whisper timing), `beats.py` (beat tracking), `stills.mjs` (review frames). |

## Watch live in a browser

Open `claude/index.html`, click **Load song**, pick the MP3, and press **Play**
(`space` toggles play/pause, `H` hides the UI, `←`/`→` seek 5 s).

## The 3D cut (`claude-3d/`)

`claude/video.js` runs in `LAYER_MODE`: it draws lyrics, scenes and the status bars onto a
transparent canvas. `claude-3d/world.js` then renders the world shader at half resolution,
crossfades worlds at section changes, composites the layer with a slight floating tilt and a
dark readability halo, and adds bloom, chromatic aberration, glitch slices, scanlines and grain.
Camera travel speed follows the song: slow in the verses, accelerating through the pre-chorus,
fastest in the choruses. Rendering uses Chromium's software WebGL (SwiftShader), about 0.5 s
per frame, so the full song renders at 1080p30.

## How the Claude version is synced

1. The song was transcribed with Whisper (`small.en`) using word timestamps.
2. `tools/align.py` matches the real lyric sheet against those timestamps. Whisper's text is
   thrown away (it hears "Docker swarm" as "doctor's home") and only its timing is kept.
   Words that don't match get interpolated between their matched neighbours.
3. `tools/beats.py` finds the tempo (~122 BPM) and the beat grid. Scene elements, flashes and
   camera shake land on those beats.

Each word pops in when it is sung. The frame is a pure function of `(time, spectrum)`,
so live playback and offline rendering produce identical frames.

## Rendering to MP4

```bash
# 1. decode audio and precompute the analyser spectrum the page would see live
ffmpeg -i audio.mp3 -ac 1 -ar 44100 -f f32le a44.f32
python3 tools/analyze.py a44.f32 60 freq60.bin   # 256 bytes per frame

# 2. render a frame range (run several ranges in parallel, one per core)
node render.mjs claude/index.html native freq60.bin 60 0 16077 video.mp4
node render.mjs gemini/index.html gemini freq60.bin 60 0 16077 video.mp4
node render.mjs claude-3d/index.html native freq30.bin 30 0 8039 video.mp4   # 3D cut, 30 fps

# 3. add the audio
ffmpeg -i video.mp4 -i audio.mp3 -map 0:v -map 1:a -c:v copy -c:a aac -shortest out.mp4
```

`gemini` mode drives Gemini's page through its own globals (it fakes the `<video>` element's
`currentTime` and the `AnalyserNode`), so its code runs unmodified. The renderer needs the
Inter and JetBrains Mono fonts installed system-wide.

## Known issues in the Gemini page (rendered as-is)

- **Timing drift:** its scene times are guesses. It invents a 24-second "guitar solo" at
  2:00 that the song doesn't have, so from verse 2 onward the lyrics run 10–25 s behind the vocals.
- **A lyric that isn't sung:** the "Panic: runtime error … nil pointer dereference" bridge lines.
- **Ghosting:** the canvas is never cleared, and the background gradient is see-through in
  the middle, so earlier frames show through behind new lyrics.
