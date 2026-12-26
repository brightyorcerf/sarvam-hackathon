# The 40-minute test

**Does an AI voice still sound like the same person at the end of an audiobook?**

A voice model reads a long script in many short pieces, up to 500 characters each. Every piece is a new performance. This project joins them, looks for pieces that don't match the rest, and will re-record only those.

Built solo for the Sarvam Year-End Hackathon, Beta Testers track, to test **Sarvam's latest TTS model**.

**Status, day 2:** it works on the real voice ([17-second recording](docs/checkpoint2.mp4), voice track added from the saved file). The first longer run was 12 clips, just over 6 minutes, in one voice. No clip was flagged for loudness, pitch or pace. That is one small run, and the cut-off for "odd" is a guess until people have checked it by ear.

## Run it

Needs Node 22.9 or newer. There is nothing to install.

1. Copy `.env.example` to `.env`. Add your Sarvam API key and the ID of the voice model to test.
2. Run `npm run longread -- script.txt <speaker> en-IN`.
3. Listen to `out/full.wav`. `out/report.json` has the loudness, pitch and pace of each piece, and which ones stand out.

Clips are saved in `out/`, so running it again does not pay for them twice.

Run the tests with `npm test`. They need no key and use no credits.

## Also here

`talk.js` is the day 1 voice loop: Saaras (`saaras:v4`) hears you, Sarvam 105B (`sarvam-105b-conversations`) replies and Bulbul (`bulbul:v4-flash`) speaks. It has only been tested with fake replies.
