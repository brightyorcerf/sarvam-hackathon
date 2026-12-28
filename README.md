# Bulbul Says

**What does Sarvam's newest voice get wrong, in which languages, and how do you fix it?** A listening test of Sarvam's latest TTS model. You can hear every mistake, hear it said right, and repeat it with the exact request.

**[Open the results](https://bulbul-says.vercel.app)** (sound on) · [Every bug, with its request](https://bulbul-says.vercel.app/bugs/) · [Report for Sarvam](REPORT.md)

> An app sends: "Take **5-10 ml** twice a day."
> The voice says: "Take **five one zero ml** twice a day."

Built solo for the Sarvam Year-End Hackathon, Beta Testers track.

## What we found

- **13 of 59 everyday lines were misread**, in Hindi and English, with no warning. All 13 came out right when spelled out. A person listened to every line the code called wrong.
- **It isn't only Hindi and English.** We tried six common patterns in 11 languages, and **65 of 66 came out wrong**, twice each. Every one was right when spelled out.
- **26 distinct bugs**, each repeated 5 to 10 times. `.5 mg` is read as five milligrams, ten times the dose. A person has heard 12 of them. Code checked the other 14.
- **The older voice isn't the whole answer.** `bulbul:v3` reads 7 of the 13 lines right, but in the other nine languages it never clearly read `5-10 ml` right either.

**So our main request is: turn symbols and short forms into words before the voice speaks, in all 11 languages.** The [report](REPORT.md) lists the rules to add, most useful first.

## What's here

| Part | What it does |
|---|---|
| **The results page** (`web/home/`) | Every line, language and bug, with clips. 3D puppets do what the voice said, so you can see the damage |
| **The line benchmark** (`bench/`, `bench.js`) | 60 lines, with the rules published before the first recording |
| **The language test** (`langs.js`, `bench/langs.json`) | 10 patterns in 11 languages, with ordinary text as a control, and the older voices on what failed |
| **The bug page** (`web/bugs/`) | 26 bugs with clips, exact requests, request IDs, and a tested fix for 24 of them |
| **The fixer** (`mend.js`) | Under 70 lines of text rules. It repaired 8 of the 13 and broke none |
| **The game** (`web/play/`) | Would you notice the mistakes? Two minutes, in English or Hindi. The [rules](web/play/RULES.md) are public |

## How it works

1. **Speak.** Sarvam's latest TTS model reads each line as typed, and again spelled out.
2. **Listen.** Saaras v4 writes down what was said, word for word.
3. **Check** (`facts.js`). Plain code, with no AI judge, looks for each fact in Hindi or English, in digits or words. "₹1,000" and "एक हज़ार रुपये" are the same fact.
4. **Shrink** (`shrink.js`, `trigger.js`). Words are removed until only the piece that breaks the voice is left, using as few paid clips as possible.
5. **Mend** (`mend.js`). A few text rules, made only from bugs we had already confirmed, rewrite the piece. They were frozen before the benchmark ran.
6. **Hear it yourself.** A person listens, and the person's answer beats the code's.

**How Sarvam's models are used:** the latest TTS model is what we test, and it speaks the clips on the site, unless a label names an older voice. The public voices, Bulbul v4 Flash and Bulbul v3, are recorded for comparison. Saaras v4 does the listening.

**Who checks the checker?** We gave it 34 planted mistakes, clips that say something different from the text. It caught all 34, after one of them exposed a flaw that we fixed. The fixer never saw the benchmark lines, and the benchmark lines were written without seeing the fixer.

## Run it

Needs Node 22.9 or newer. There is nothing to install.

```sh
npm test                        # no key, no credits
npx serve web                   # open /home/. Serve only web/, never the main folder
```

To record your own results, copy `.env.example` to `.env`, and add your Sarvam key and the ID of the model to test.

```sh
node --env-file=.env bench.js typed              # shows the cost, and spends nothing
node --env-file=.env bench.js typed --spend 240  # records, at most 240 requests
node bench.js compare old.json new.json          # fails if a medicine or money line got worse
```

All the commands are in [bench/FORMAT.md](bench/FORMAT.md). Clips are saved, so nothing is paid for twice.

## What it can't show

For the benchmark, one person listened, and that person made the project. The language test was judged by code, and no native speaker has checked our sentences. The players of the game are volunteers, not a fair sample. We chose the lines, so the score describes this set, not all speech. The [report](REPORT.md#what-to-be-careful-about) lists every limit.

## Thanks

[vaani-bench](https://github.com/ATREAY/vaani-bench), [vox-trace](https://github.com/kBrutal/vox-trace) and [Anomaly](https://github.com/srishtipandey1/Anomaly) found some of these bugs before us. Each bug says who was first.

## Earlier in the week

`web/index.html` is our first version of the show: three bugs, played by puppets. `longread.js` and `study/` hold our first test: does a voice stay steady through a 40-minute reading? In 180 clips, none were broken and none skipped a word. `talk.js` is the day 1 voice loop. `cut.js`, `episode.js`, `votes.js`, `api/secret.js` and `api/vote.js` belong to a puppet comedy we dropped, and are not online.
