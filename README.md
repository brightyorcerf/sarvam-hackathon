# Kathputli

**An AI voice can sound perfect and still say the wrong thing.** Kathputli finds the moment it happens, shows it to you, and tells Sarvam what to fix.

**[Watch the show](https://kathputli.vercel.app)** (90 seconds, with sound) · [Hear all eight bugs](https://kathputli.vercel.app/bugs/) · [Report for Sarvam](REPORT.md) · [Video](docs/checkpoint3.mp4)

A *kathputli* is a string puppet. Here the voice is the puppet, and every fact in your message is a string: the dose, the amount, the minus, the time. When the voice loses a fact, its string snaps.

> An app sends: "Take **5-10 ml** twice a day."
> The voice says: "Take **five one zero ml** twice a day."

Built solo for the Sarvam Year-End Hackathon, Beta Testers track, to test **Sarvam's latest TTS model**.

## What we found

**13 of 59 everyday lines changed meaning, with no warning. All 13 were right when we spelled them out.** So the voice is ready, and the reading isn't yet.

Read the [one-page report for Sarvam](REPORT.md): what fails, the smallest piece that breaks it, and four things to fix.

## What's here

| Part | What it does |
|---|---|
| **The show** (`web/`) | Three bugs, played by 3D puppets with real clips. Each one goes: the text, the slip, the cause, the fix |
| **The bug page** (`web/bugs/`) | 8 bugs confirmed by ear, with clips, exact requests and request IDs |
| **The benchmark** (`bench/`, `bench.js`) | 60 lines, with the rules published before the first recording |

## How it works

1. **Speak.** Sarvam's latest TTS model reads each line as typed, and again spelled out.
2. **Listen.** Saaras v4 writes down what was said, word for word.
3. **Check** (`facts.js`). Plain code, with no AI judge, looks for each fact in Hindi or English, in digits or words. "₹1,000" and "एक हज़ार रुपये" are the same fact.
4. **Shrink** (`shrink.js`, `trigger.js`). Words are removed until only the piece that breaks the voice is left, using as few paid clips as possible.
5. **Mend** (`mend.js`). A few text rules, made only from bugs we had already confirmed, rewrite the piece. They were frozen before the benchmark ran.
6. **Hear it yourself.** A person listens, and the person's answer beats the code's.

**How Sarvam's models are used:** the latest TTS model is what we test, and it speaks every clip in the show. The public voice, Bulbul v4 Flash, is recorded for comparison. Saaras v4 does the listening.

**Who checks the checker?** We gave it 34 planted mistakes, clips that say something different from the text. It caught all 34, after one of them exposed a flaw that we fixed. The fixer never saw the benchmark lines, and the benchmark lines were written without seeing the fixer.

## Run it

Needs Node 22.9 or newer. There is nothing to install.

```sh
npm test                        # no key, no credits
npx serve web                   # the show. Serve only web/, never the main folder
```

To record your own results, copy `.env.example` to `.env`, and add your Sarvam key and the ID of the model to test.

```sh
node --env-file=.env bench.js typed              # shows the cost, and spends nothing
node --env-file=.env bench.js typed --spend 240  # records, at most 240 requests
node bench.js compare old.json new.json          # fails if a medicine or money line got worse
```

All the commands are in [bench/FORMAT.md](bench/FORMAT.md). Clips are saved, so nothing is paid for twice.

## What it can't show

One person listened, and that person made the project. We chose the lines, so the score describes this set, not all speech. The [report](REPORT.md#what-to-be-careful-about) lists every limit.

## Thanks

[vaani-bench](https://github.com/ATREAY/vaani-bench) and [Anomaly](https://github.com/srishtipandey1/Anomaly) found some of these bugs before us. The report says which.

## Earlier in the week

`longread.js` and `study/` hold our first test: does a voice stay steady through a 40-minute reading? In 180 clips, none were broken and none skipped a word. `talk.js` is the day 1 voice loop. `cut.js`, `episode.js`, `votes.js` and `api/` belong to a puppet comedy we dropped, and are not online.
