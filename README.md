# Bulbul Says

**An AI voice tells you what to do. What would you do?** You hear a line, with no text. You type what you would really do, and 3D puppets do it. Then you see what the voice was meant to say.

**[Play the game](https://bulbul-says.vercel.app)** (about two minutes, with sound) · [Watch why it slips](https://bulbul-says.vercel.app/index.html) · [Hear eight bugs](https://bulbul-says.vercel.app/bugs/) · [Report for Sarvam](REPORT.md)

> An app sends: "Take **5-10 ml** twice a day."
> The voice says: "Take **five one zero ml** twice a day."
> Type 510, and syrup floods the stage.

An AI voice can sound perfect and still say the wrong thing. The game asks the question that matters: **when that happens, do real people do the wrong thing?**

Built solo for the Sarvam Year-End Hackathon, Beta Testers track, to test **Sarvam's latest TTS model**.

## What we found

**The new voice reads "5-10 ml" as "five one zero ml". Sarvam's older voice, `bulbul:v3`, reads number ranges like that right.**

- The new voice read **13 of 59** everyday lines wrong, with no warning. All 13 were right when we spelled them out.
- The older voice reads **7 of those 13** right, including all 5 number ranges. That is one recording each, checked by code.
- So our main request is: bring that reading to the new voice.

Read the [one-page report for Sarvam](REPORT.md): what fails, the smallest piece that breaks it, and what to fix.

## What's here

| Part | What it does |
|---|---|
| **The game** (`web/play/`) | Four clips in English or Hindi. Two are the voice as it is, two are repaired, picked at random, so we can compare. The [rules](web/play/RULES.md) were published before anyone's answer was counted |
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

**How Sarvam's models are used:** the latest TTS model is what we test, and it speaks every clip in the game and the show. The public voices, Bulbul v4 Flash and Bulbul v3, are recorded for comparison. Saaras v4 does the listening.

**Who checks the checker?** We gave it 34 planted mistakes, clips that say something different from the text. It caught all 34, after one of them exposed a flaw that we fixed. The fixer never saw the benchmark lines, and the benchmark lines were written without seeing the fixer.

## Run it

Needs Node 22.9 or newer. There is nothing to install.

```sh
npm test                        # no key, no credits
npx serve web                   # open /play/. Serve only web/, never the main folder
```

To record your own results, copy `.env.example` to `.env`, and add your Sarvam key and the ID of the model to test.

```sh
node --env-file=.env bench.js typed              # shows the cost, and spends nothing
node --env-file=.env bench.js typed --spend 240  # records, at most 240 requests
node bench.js compare old.json new.json          # fails if a medicine or money line got worse
```

All the commands are in [bench/FORMAT.md](bench/FORMAT.md). Clips are saved, so nothing is paid for twice.

## What it can't show

For the benchmark, one person listened, and that person made the project. The players of the game are volunteers, not a fair sample. We chose the lines, so the score describes this set, not all speech. The [report](REPORT.md#what-to-be-careful-about) lists every limit.

## Thanks

[vaani-bench](https://github.com/ATREAY/vaani-bench) and [Anomaly](https://github.com/srishtipandey1/Anomaly) found some of these bugs before us. The report says which.

## Earlier in the week

`longread.js` and `study/` hold our first test: does a voice stay steady through a 40-minute reading? In 180 clips, none were broken and none skipped a word. `talk.js` is the day 1 voice loop. `cut.js`, `episode.js`, `votes.js`, `api/secret.js` and `api/vote.js` belong to a puppet comedy we dropped, and are not online.
