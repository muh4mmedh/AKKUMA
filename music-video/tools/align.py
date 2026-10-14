"""Align the real lyric sheet to Whisper word timestamps.

Whisper mishears a lot of dev slang ("doctor's home" for "Docker swarm", "rimmy" for
"README"), so its *text* is thrown away and only its *timing* is used: each canonical
word is matched to a transcribed word inside the line's window, and words that don't
match get interpolated between their matched neighbours.

    python3 tools/align.py words.json > claude/lyrics.js
"""
import json, re, sys
from difflib import SequenceMatcher

# (start, end, section, lyric)  -- windows taken from the transcript
LINES = [
    (11.1, 18.4, "intro",  "Port 8080, green across the board"),
    (18.9, 21.0, "intro",  "Just push it."),
    (21.5, 22.3, "intro",  "Yeah."),
    (22.9, 27.0, "intro",  "It works on my machine."),
    (27.7, 28.3, "intro",  "Ship it."),
    (28.2, 32.8, "verse1", "2 AM, four containers in a Docker swarm"),
    (32.8, 36.9, "verse1", "GPU fans spinning, keeping the whole bedroom warm"),
    (36.9, 40.5, "verse1", "Wrote the backend in Go, kept the pointers clean"),
    (40.8, 44.7, "verse1", "Fastest API that the localhost has ever seen"),
    (44.7, 47.6, "verse1", "Frontend in React, yeah, the state is tight"),
    (47.6, 52.1, "verse1", "Except a useEffect running infinite all night"),
    (52.1, 56.0, "verse1", "Console logging \"here\", console logging \"why\""),
    (56.0, 59.9, "verse1", "Console logging \"please just work before I start to cry\""),
    (59.9, 63.8, "verse1", "Database migration, transpiling all the procs"),
    (63.8, 67.9, "verse1", "Dropping tables in the dark like I'm picking locks"),
    (67.9, 72.2, "verse1", "Bypass the linter, throwing any on the type"),
    (71.7, 75.6, "verse1", "README looks elite, yeah, we're building up the hype"),
    (75.6, 79.4, "pre",    "Said I'd just fix a bug, now I rewrote the core"),
    (79.4, 83.4, "pre",    "Twenty-seven tabs of Stack Overflow on the floor"),
    (83.4, 87.0, "pre",    "Staging is a myth, yeah, we testing prod tonight"),
    (87.0, 91.2, "pre",    "Close my eyes, hit the merge, pray the pipeline's alright"),
    (91.2, 96.4, "chorus", "It works on my machine, so I'm pushing straight to main"),
    (96.4, 100.1, "chorus", "Deploy on a Friday, and I'm wired for the pain"),
    (100.1, 103.7, "chorus", "Zero documentation, all the logic in my head"),
    (103.7, 107.9, "chorus", "Wait, the server's throwing 500s, the whole cluster's dead"),
    (107.9, 111.8, "chorus", "Roll it back, roll it back, hotfix on the fly"),
    (111.8, 115.8, "chorus", "Burning through the cloud credits, watching dollars fly"),
    (116.2, 120.1, "chorus", "I should close the lid, I should go to sleep"),
    (120.7, 125.6, "chorus", "But I'm ten commits deep, I'm too ten commits deep"),
    (126.4, 130.2, "chorus", "I'm too ten commits deep"),
    (130.7, 134.6, "verse2", "PagerDuty screaming, Discord blowing up my phone"),
    (134.6, 138.8, "verse2", "Client in the DMs asking why the dashboard's gone"),
    (138.8, 142.8, "verse2", "\"Must be Cloudflare, bro, yeah, the DNS is slow\""),
    (142.8, 146.6, "verse2", "While I'm SSH'd in root tryna figure where to go"),
    (146.6, 150.9, "verse2", ".env file missing, leaked the keys inside the git"),
    (150.4, 154.3, "verse2", "Force push history like none of us saw any of it"),
    (154.3, 158.0, "verse2", "CORS policy blocked it, man, who invented CORS?"),
    (158.0, 162.2, "verse2", "Slap a wildcard star on it, open all the doors"),
    (162.2, 166.0, "verse2", "Bought three new domains for a project I won't finish"),
    (166.0, 170.0, "verse2", "Motivation at a hundred, watch it instantly diminish"),
    (170.0, 173.8, "verse2", "Got a graveyard of repos sitting private in the dark"),
    (173.8, 178.5, "verse2", "Every single one of 'em was gonna leave a mark"),
    (179.1, 182.5, "bridge", "Wait... there's a missing comma."),
    (183.8, 186.7, "bridge", "Six hours... for a missing comma."),
    (188.9, 192.7, "bridge", "Rebuild the image, clear the cache. Here we go—"),
    (192.6, 196.2, "final",  "It works on my machine, so I'm pushing straight to main"),
    (197.2, 201.0, "final",  "Deploy on a Friday, and I'm wired for the pain"),
    (201.0, 204.6, "final",  "Zero documentation, all the logic in my head"),
    (204.6, 208.8, "final",  "Wait, the server's throwing 500s, the whole cluster's dead"),
    (208.8, 212.8, "final",  "Roll it back, roll it back, hotfix on the fly"),
    (212.8, 216.7, "final",  "Burning through the cloud credits, watching dollars fly"),
    (217.1, 219.9, "final",  "I should close the lid, I should go to sleep"),
    (219.8, 226.0, "final",  "But I'm... I'm ten commits deep, yeah, I'm ten commits deep"),
    (229.7, 233.2, "final",  "I'm ten commits deep, yeah"),
    (233.8, 238.2, "outro",  "git commit -m \"final fix for real this time\""),
    (240.4, 242.3, "outro",  "git push"),
    (243.7, 245.4, "outro",  "Build passing."),
    (245.3, 247.4, "outro",  "Wait."),
    (250.7, 253.4, "outro",  "Why is the CPU at a hundred percent?"),
    (254.9, 256.6, "outro",  "One more hotfix."),
    (260.4, 262.4, "outro",  "Just one more."),
]

NUM = {"8080": "eighty", "500s": "hundreds", "2": "two", ".env": "and"}

def norm(w):
    w = w.lower().strip()
    w = NUM.get(w.strip('",.!?…—'), w)
    return re.sub(r"[^a-z0-9']", "", w)

def main():
    segs = json.load(open(sys.argv[1]))
    ws = [w for s in segs for w in s["words"]]
    out = []
    for start, end, section, text in LINES:
        words = text.split()
        cand = [w for w in ws if start - 0.25 <= w["s"] < end]
        a = [norm(w) for w in words]
        b = [norm(w["w"]) for w in cand]
        times = [None] * len(words)
        for blk in SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
            for k in range(blk.size):
                times[blk.a + k] = cand[blk.b + k]["s"]
        # First word anchors to the earliest transcribed word in the window.
        if times[0] is None:
            times[0] = cand[0]["s"] if cand else start
        last_end = cand[-1]["e"] if cand else end
        # Interpolate unmatched words by character offset between anchors.
        anchors = [i for i, t in enumerate(times) if t is not None]
        pos = [0]
        for w in words: pos.append(pos[-1] + len(w) + 1)
        for i in range(len(words)):
            if times[i] is not None: continue
            lo = max(j for j in anchors if j < i)
            his = [j for j in anchors if j > i]
            t_lo, p_lo = times[lo], pos[lo]
            if his: t_hi, p_hi = times[his[0]], pos[his[0]]
            else:   t_hi, p_hi = last_end, pos[-1]
            times[i] = t_lo + (t_hi - t_lo) * (pos[i] - p_lo) / max(1, p_hi - p_lo)
        # Keep monotonic.
        for i in range(1, len(times)):
            times[i] = max(times[i], times[i - 1] + 0.05)
        out.append({"s": round(times[0], 3), "e": round(max(last_end, times[-1] + 0.3), 3),
                    "sec": section, "text": text,
                    "w": [[w, round(t, 3)] for w, t in zip(words, times)]})
    print("// Generated by tools/align.py: lyric lines with per-word sung timestamps (seconds).")
    print("window.LYRICS = " + json.dumps(out, ensure_ascii=False, indent=0).replace("\n", "") + ";")

main()
