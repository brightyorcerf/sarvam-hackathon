# The 40-minute test

**Does an AI voice still sound like the same person at the end of an audiobook?**

A voice model reads a long script in many short pieces, up to 500 characters each. Every piece is a new performance. This project joins them, looks for pieces that don't match the rest, and will re-record only those.

Built solo for the Sarvam Year-End Hackathon, Beta Testers track, to test **Sarvam's latest TTS model**.

**Result so far, day 3: in 180 clips, none were broken and none skipped a word.**

We recorded the same lines several times and compared each take only with the other takes of the same line.

| Set | Clips | Broken | Odd loudness, pitch or pace | Skipped words |
|---|---|---|---|---|
| Emotional English story, 12 lines, 6 takes | 72 | 0 | 1 | 0 |
| The same story, second voice, 3 takes | 36 | 0 | 0 | 0 |
| Calm English, 6 passages, 6 takes | 36 | 0 | 0 | 0 |
| Hindi, 6 passages, 6 takes | 36 | 0 | 0 | 0 |

- "Broken" means a long silence, clipped sound, a cut-off ending or a wrong length. The limits were [written down before the results](study/PLAN.md).
- With 72 clips and no failures, the true rate could still be up to about 5 in 100. Takes of one line are related, so it could be a little higher.
- Words were checked by Saaras. It heard 3 of the 36 calm English clips with one word different, and it differs on many old Hindi spellings. We have not confirmed any of these by ear.
- No one has judged the acting yet, and these numbers cannot. This covers three voices, not all of them.

## Run it

Needs Node 22.9 or newer. There is nothing to install.

1. Copy `.env.example` to `.env`. Add your Sarvam API key and the ID of the voice model to test.
2. Optional: run `npm run prepare -- script.txt --to hi-IN`. Sarvam 105B picks where to split and where emotion tags go, and Sarvam Translate makes the other languages. It never rewrites your words.
3. Run `npm run longread -- script.txt <speaker> en-IN`. It also takes the `.json` files from step 2.
4. Run `npm run words -- out/report.json`. Saaras listens to each clip, and the report shows any skipped, extra or changed words.
5. Listen to `out/full.wav`. `out/report.json` has the loudness, pitch and pace of each piece, and which ones stand out.

To repeat the benchmark, use `study/run.js` and then `study/analyse.js`. To see a report as a valley, serve the `web` folder (never this folder, it holds your key).

Clips are saved in `out/`, so running it again does not pay for them twice.

Run the tests with `npm test`. They need no key and use no credits.

## Also here

`talk.js` is the day 1 voice loop: Saaras (`saaras:v4`) hears you, Sarvam 105B (`sarvam-105b-conversations`) replies and Bulbul (`bulbul:v4-flash`) speaks. It has only been tested with fake replies.
