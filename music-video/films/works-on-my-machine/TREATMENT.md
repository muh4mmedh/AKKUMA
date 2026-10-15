# TREATMENT: It Works On My Machine

## 1. Inventory
- **The name evokes:** the developer's alibi. Everything is fine *here*; the bug lives somewhere
  you aren't looking.
- **Non-obvious behaviour:** unlike the obvious "dev disaster" video (crashing servers, red alerts
  everywhere), this one shows the cause from the first minute. The viewer watches the culprit the
  whole time; the singer only finds it at the bridge. It's dramatic irony carried by one character.
- **The world's own objects:** a config file (`{"host": "0.0.0.0" "port": 8080}`), the comma, the
  caret, a merge button, a docker image's layers, a pipeline's checks, CPU cores, the clock from
  2 AM to 6 AM.

## 2. Three concepts
- **(a) Verb made literal: "push".** Every chorus line physically pushes the previous one off
  screen. *Rejected:* it's generic; any song about shipping could use it.
- **(b) Pain made visible: "six hours".** A clock runs from 02:00 to 06:00 behind every line.
  *Rejected as the concept,* but kept as the stage's luminance arc: night → dawn.
- **(c) Formal device: the relay object.** The comma falls out of the config on "Just push it" and
  travels through every lyric line as that line's comma, in the accent, until the bridge puts it
  back. *Chosen.* Its props (this config, this comma) belong only to this song.

## 3. Concept
- **Logline:** One comma falls out on push. We watch it all night. (11 words)
- **Device:** the red comma. It is the only red in the film. Path in §4.
- **Specificity test:** would the film be just as true of another dev song? No. The comma is
  the song's punchline ("six hours for a missing comma"), and it is visible from 0:19.
- **Feature-word test:** muted, a stranger would say "a comma is missing": that is the word.
- **Deletion test:** remove the lyrics and the comma's journey (out, wandering, back in, slipping
  again) still tells the story; remove the comma and it's a plain lyric video.
- **Stage arc:** ink (02:00) through the night; the outro flips to paper at "Build passing"
  (dawn), and the end card sits on paper.

## 3b. Drawn techniques (seed 2397687816)
| id | Beat | Use |
|---|---|---|
| oh-quiet-intro-drop | Intro, 0:00–0:11 | the config types in, sparse; the first hard cut lands on the first sung word (11.2 s) |
| tr-path-relay | every line change | the comma's hop from its slot in one line to its slot in the next: an arc with a short hairline trace |
| ty-reading-order-exit | every line change | words leave in reading order, leaving only the comma, which then relays |
| cl-read-state-tone-ladder | every lyric line | the sung word is NOW (paper), sung words are WAS (mute); unsung words don't exist yet |
| ty-blur-swap-rescale | Chorus entries (1:31, 3:12) | a giant "IT WORKS" blur-swaps into the full line |
| lc-hub-spoke-diagram | "four containers in a Docker swarm" | a swarm hub with 4 container chips; the orbit streak in paper, not the accent (the accent means only the comma) |
| pd-single-control-hero | "hit the merge" | one "Merge" button at 4× native size, pressed on the sung word |
| cam-isolating-push | Bridge, "Wait… there's a missing" | the camera dives into the config's empty slot as the other lines fade |
| tr-portal-aspect-zoom | Bridge, "comma" | the film's one accent flood: the comma grows to fill the frame, and a window inside it opens onto the config |
| tx-brushed-micro-streaks | Bridge flood | the comma's face at hero scale gets a 0.06 overlay satin; it fades out as it shrinks |
| d3-exploded-layer-stack | "Rebuild the image, clear the cache" | the docker image's layers separate and restack on the beat |
| ps-music-hole-slam | the song's own holes ("Wait." 4:05, "Here we go—" 3:12) | the picture holds through the hole and slams on the re-entry frame |
| mi-spinner-to-check | "Build passing." | pipeline steps resolve spinner → check on the beat |
| dn-bar-sweep-lit-caps | "Why is the CPU at a hundred percent?" | 16 core bars sweep to 100%; caps in paper rather than the accent (accent = comma only) |
| ui-container-morph | Outro, "git commit…" | the config card morphs into the terminal |
| le-seed-stroke-build | End card | `{ }` braces stroke-draw around the title; the comma takes its slot |

## 4. Arc and device path
Hook (config typed) → turn (push: the comma falls out) → proof (it wanders through every line;
the choruses burn because of it) → reveal (bridge: it goes home) → promise (dawn, build passing)
→ lockup (the title, braces drawn, the comma in place, slipping one last time).

**Device chain:** in the config, typed in red (0:04) → knocked loose on "push" (0:19), falls to
the eye line → "Port 8080, ..."-style slots: it lands as each line's comma, or rests after the
last word when a line has none → hops on every line change (path relay) → slams with each chorus
line → stops on "Wait…" (2:59) → floods the frame (one flood) → shrinks into the config's empty
slot → locked in place, small, top of frame through the final chorus → the outro terminal:
the config morphs into the terminal and the comma rides along → end card: the comma in the title
braces, wobbling on "Just one more." (bookend).

## 5. Beat sheet (by section; cues are the song's measured word and beat frames)
| Time | Section | Picture | Copy (sung) | Sound (the song) |
|---|---|---|---|---|
| 0:00–0:11 | intro | caret blinks; the config types in on beats, comma in red | none | instrumental intro |
| 0:11–0:28 | intro vocals | hard cut on "Port"; config above, lines on the eye line; "push": config whips up, comma falls | Port 8080… / Just push it / It works on my machine / Ship it | vocals enter |
| 0:28–1:15 | verse 1 | one line at a time; comma relays; swarm hub-spoke on "Docker swarm" | 12 lines | verse groove |
| 1:15–1:31 | pre-chorus | type grows, camera dolly speeds up; Merge button pressed on "merge" | 4 lines | build |
| 1:31–2:10 | chorus 1 | blur-swap "IT WORKS" → line; slams per line on downbeats; comma rides each line | 9 lines | chorus |
| 2:10–2:59 | verse 2 | lines + comma; type at statement size | 12 lines | verse |
| 2:59–3:12 | bridge | hole: dive into config; comma flood → home; docker layers explode/restack | Wait… / Six hours… / Rebuild… | breakdown |
| 3:12–3:53 | final chorus | slam on re-entry; comma pinned in config strip | 9 lines | final chorus |
| 3:53–4:22 | outro | config morphs to terminal; typed commit/push; dawn flip to paper; spinner → check; CPU sweep; hotfix | 7 lines | outro |
| 4:22–4:28 | end card | braces seed-build round the title; comma slips | title | tail |

## 6. Copy
Lyrics: the song's 61 lines, aligned per word (`../../claude/lyrics.js`), as `kind: 'ui'`.
Film copy: the end card title only, "It works on my machine" (5 words).

## 7. Final frame (the poster)
Paper stage. `{ It works on my machine }` with the red comma in its slot.

## 8. Gate
- Logline ≤ 15 words: yes (11).
- Specificity test: passes (see §3).
- Word count: film copy 5 words; lyrics budgeted apart as stated in BRIEF.
- Lines: lyric lines are the song's; ≤ 2 rows per shot.
- Device in every beat row: yes. Every drawn technique placed: yes (16/16).
