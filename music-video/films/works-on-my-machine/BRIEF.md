# BRIEF: It Works On My Machine (lyric film)

**Spec:** `1920x1080@60, 267.9s, 122.45 BPM (supplied track), audio: supplied (user's song, mono 44.1 kHz)`

## What it is
A full-length lyric film for the user's song "It Works On My Machine" (a developer at 2 AM ships
on a Friday, prod falls over, and the culprit turns out to be one missing comma). The user asked
for a more visually stunning video than the earlier versions, built with the cinetic skill.

## Assumptions (inferred, not asked)
- **Format.** The closest cinetic row is a *kinetic type piece* (`formats.md` §8): §2 structure,
  words as the device, one line at a time. It runs 4:28 because the song does. Stated deviations
  from the launch-film row:
  - **Words on screen:** the lyrics *are* the content. The copy budget (≤ 35 words) applies only to
    the film's own words (the end card). Lyrics are tracked in `COPY` as `kind: 'ui'`, since they
    are the song's words rather than film copy.
  - **Line length:** lyric lines run to 11 words. They are set one line at a time, at most 2 rows,
    and each word appears when it is sung, so reading keeps pace with listening.
  - **Grid:** the track runs at 122.45 BPM, which is 29.4 f per beat at 60 fps. Following
    `timing-grid.md` §2, fps stays 60 and every cue snaps to the nearest frame of the measured
    beat or word time, marked `offgrid: supplied track`. The track is never re-timed.
  - **Sound:** the user's song is the whole soundtrack; no score or SFX are synthesized. The
    sound-design steps reduce to sync: picture events land on the song's beats, word onsets
    and holes. Loudness is the song's own; it is not remastered.
  - **Technique draw:** `pick.py --format launch --energy high --seconds 40` (16 picks, seed
    2397687816). A 268 s draw would give 107 techniques and a showreel. A lyric film is one
    type system repeated, so it gets about two drawn moves per song section.
  - **Motion blur:** a 268 s blurred master is out of budget on 4 CPUs. Motion is designed to stay
    ≤ 12 px/f on readable elements, so a sharp master is allowed (`SKILL.md` §6, Step 6). The few
    faster moves (the comma's hops, the bridge flood) are short, and their frames get checked at
    full size.
- **Engine:** Remotion 4.0.529 (default).
- **Where shown:** YouTube / shared as a file, 16:9 master only.

## Brand
None was supplied. The film invents its look from the song's world (see `TREATMENT.md`).
- Stage: near-black graphite (2 AM), turning to paper at dawn for the outro.
- Accent: `#FF655A`, a red that means **"the missing comma, the bug"**, and nothing else.
- Type: Space Grotesk (one sans, 2 weights) + JetBrains Mono (code only).

## Hard bans (QA contract; copied from SKILL.md)
- **Words:** no eyebrow or kicker labels; no stacked taglines; no "Introducing…"; no text walls or
  filler text: no decorative mono captions, fake metrics, labels nobody needs, lorem ipsum.
- **Type:** no serif, no italic or oblique (no fake skew). One clean sans, plus a mono for code.
- **Colour:** no orange, amber, beige, cream, tan or sand; no neon (very bright saturated glows,
  bloom, halos); no purple, violet, indigo or multi-hue gradients; no glassmorphism.
- **Decoration:** no emoji or stock icons; no sparkles, particles, confetti, lens flares or code
  rain; no bouncy overshoot on anything that isn't landing.
- **Transitions:** no preset gimmicks (glitch, light leak, film burn, swirl, ripple, dreamy zoom,
  flash through white); no crossfade as default; never through black.

Brand-supplied exceptions: none.
