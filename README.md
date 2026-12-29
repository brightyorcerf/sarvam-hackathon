# Bulbul Says

**A reading test for Sarvam's latest TTS model. It shows what the voice misreads in 11 languages, and what fixes it.**

![Three string puppets on a stage. One pours a whole bottle of syrup under a sign that says 510 ml, and purple syrup floods the room](docs/puppets.jpg)

**[▶ Try it, sound on](https://bulbul-says.vercel.app)** · [All 26 bugs](https://bulbul-says.vercel.app/bugs/) · [Report for Sarvam](REPORT.md) · [Demo video](https://x.com/idkdoesmtmatter/status/2137242909330362744) (an earlier version, under its old name, Kathputli)

*Built solo for the Sarvam Year-End Hackathon, Beta Testers track.*

---

## Let's start with a puzzle

Read this out loud:

> Take 5-10 ml twice a day.

You said "five **to** ten". But look again. There is no "to" on the page, only a small dash. You added a word that isn't there, and you didn't notice yourself doing it.

Now a voice model gets the same sentence. It sounds warm, clear and very sure of itself. It says:

> "Take **five one zero** ml twice a day."

That can be heard as 510 ml, which is **51 times** the largest dose. Nothing crackled, and no error came back. The puppet above did exactly what it was told.

So here is the question behind this whole project:

> **When a voice sounds perfect, how do you find out that it said the wrong thing?**

## Is the mouth broken, or the reading glasses?

Speaking is really two jobs:

```mermaid
flowchart LR
    A["5-10 ml<br/><i>what the app sends</i>"] -->|"1. READ<br/>symbols become words"| B["five to ten millilitres"]
    B -->|"2. SPEAK<br/>words become sound"| C(("🔊"))
```

If the voice gets it wrong, which job failed? From outside, we only hear the end.

**Pause and think: how would you tell them apart?**

Here's the trick. Do job 1 yourself. Send the words already spelled out, so all the voice has to do is speak:

| We send | The voice says | |
|---|---|---|
| `Take 5-10 ml twice a day.` | "five one zero ml" | ✗ |
| `Take 5 to 10 ml twice a day.` | "five to ten" | ✓ |

The mouth is fine. The trouble seems to be the reading glasses.

That one idea, **say it as typed, then say it spelled out**, is the engine of everything here.

## What happened when we ran it

**First, 59 everyday lines in Hindi and English.** Doses, bills, train times, OTPs. The voice misread **13**, with no warning. Spelled out, it got **all 13 right**.

**Then the obvious next question: is this only a Hindi and English problem?** We took six patterns to 11 languages:

| | `5-10 ml` | `₹5L` | `-₹500` | `O-` blood | `8:30 PM` | `1/2` tablet | | `25%` | OTP | `500 mg` |
|---|:-:|:-:|:-:|:-:|:-:|:-:|---|:-:|:-:|:-:|
| Hindi | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| English | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ | | ✓ | ✓ | ✓ |
| Bengali | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Tamil | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Telugu | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Gujarati | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Kannada | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Malayalam | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Marathi | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Punjabi | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |
| Odia | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | | ✓ | ✓ | ✓ |

**65 of 66 wrong. All 65 right when spelled out.** The columns on the right are ordinary text, and they pass everywhere. So the voice can handle these languages and handle numbers. It trips on *symbols*.

<sub>Every ✗ failed in two recordings out of two, judged by code. A fourth control, `₹1,250`, passed in 10 languages and failed in Kannada. "One by two" can mean a half in casual speech, so that column is the weakest.</sub>

**Then we went hunting, and found 26 distinct bugs.** Some favourites:

| The app sends | The voice says | |
|---|---|---|
| `Take .5 mg` | "five milligram" | ten times the dose |
| `She needs O- blood` | "O blood" | a different blood group |
| `₹500 Dr.` on a statement | "five hundred rupees, **Doctor**" | he was not consulted |
| `The façade is new` | "The **Masam** is new" | we have no idea either |

Could this be bad luck? The first three each failed **10 times out of 10**. A fair coin does that once in 1,024 tries. This isn't noise, it's a rule, and rules can be fixed.

## The one thing to fix

> **Turn symbols and short forms into words before the voice speaks, in all 11 languages.**

"Just copy the older voice" sounds easier, and it nearly works: `bulbul:v3` reads 7 of our 13 failed lines right. But in the other nine languages, it never clearly read `5-10 ml` right either. The [report](REPORT.md) lists the exact rules to add, most useful first.

**Who is this for?**
- **Sarvam's speech team:** what breaks, where, how often, and the request IDs to repeat it.
- **Anyone building with the voice:** how to write a dose, a bill or a train time so it's read right today. 24 of the 26 bugs have a wording fix we tested.

## How Sarvam's models solve this

The problem needs a voice to test, an ear that doesn't "help", and something to compare against. Sarvam has all three.

| Model | Its job here | Why this problem needs it |
|---|---|---|
| **Sarvam's latest TTS model** (beta) | Speaks every line, as typed and spelled out | It's the one on trial, and it covers all 11 languages |
| **Saaras v4**, `verbatim` mode | Writes down each sound as it was said | A tidy transcript turns "five one zero" into 510 and hides the clue. Verbatim keeps it |
| **Saaras v4**, `transcribe` mode | Second opinion when the first isn't clearly right | One mishearing must never become a "bug" |
| **Bulbul v3** | Reads the lines the new voice failed | Shows what the older voice already does better |
| **Bulbul v4 Flash** | Reads some of those lines too | Shows whether the public voice shares the problem |
| **Sarvam 105B Conversations** | Thinks up the replies in `talk.js`, our day 1 voice loop | Not part of the results. It's where we first got the models talking |

## The machine

```mermaid
flowchart LR
    L["a line<br/><b>5-10 ml</b>"] --> T["🗣 latest TTS<br/>as typed"]
    L --> S["🗣 latest TTS<br/>spelled out"]
    T --> E["👂 Saaras v4"]
    S --> E
    E --> F{"did the fact<br/>survive?"}
    F -->|"no, twice"| B["🐛 bug"]
    B --> K["✂️ shrink it<br/>to the trigger"]
    K --> M["🩹 write a rule"]
```

- **Check** (`facts.js`). Plain code compares meaning, not spelling: "₹1,000" and "एक हज़ार रुपये" are the same fact. No AI marks the homework.
- **Shrink** (`shrink.js`). Remove words until the bug stops, and what's left is the culprit. `O-` fails completely on its own.
- **Mend** (`mend.js`). Under 70 lines of text rules, frozen before the benchmark ran. They repaired **8 of the 13** and broke **none**.
- **Listen.** A person heard 141 of the 266 benchmark recordings, including every one the code called wrong. If the ear and the code disagree, the ear wins.

**But who checks the checker?** We planted 34 mistakes, clips that say something different from their text. It caught all 34, after one of them exposed a flaw that we fixed.

## Try it in one minute

No login. Open **[bulbul-says.vercel.app](https://bulbul-says.vercel.app)** with the sound on.

1. Press **Hear a mistake**, and watch a puppet do exactly what it was told.
2. Pick any box in the language grid. Try your own language first.
3. Open a bug to hear the mistake beside its fix, with the request to repeat it.
4. Think you'd catch these by ear? [Play the two-minute game](https://bulbul-says.vercel.app/play/).

## Run it yourself

You need Node 22.9 or newer. There is nothing to install.

```sh
npm test                        # no key, no credits
npx serve web                   # open /home/. Serve only web/, never the main folder
```

To make your own recordings, copy `.env.example` to `.env`, then add your Sarvam key and the ID of the model to test. Git ignores `.env`, so your key stays with you.

```sh
node --env-file=.env bench.js typed              # shows the cost, and spends nothing
node --env-file=.env bench.js typed --spend 240  # records, at most 240 requests
node bench.js compare old.json new.json          # fails if a medicine or money line got worse
```

Got a new model? That last command tells you if it got better or worse. Clips are saved, so nothing is paid for twice. More in [bench/FORMAT.md](bench/FORMAT.md).

<details>
<summary><b>Where everything lives</b></summary>

| Part | What it is |
|---|---|
| `web/home/` | The results page, with every line, language and bug |
| `web/bugs/` | 26 bugs with clips, requests and request IDs |
| `bench/`, `bench.js` | The 60 lines, [the rules](bench/RULES.md) we published before recording, and all results |
| `langs.js`, `bench/langs.json` | The 11-language test |
| `fair.js` | The same failed lines on the older voices |
| `web/play/` | The game. Voting closed with 2 finished games. We had said we need 15, so we claim nothing from it |
| `web/index.html` | Our first version: three bugs, played by puppets |
| `longread.js`, `study/` | Our first test: does the voice stay steady through a 40-minute reading? In 180 clips, none broke and none skipped a word |

</details>

## Where we could be wrong

A good result should come with a list of ways to attack it. Here's ours:

- **One person listened, and that person built this.**
- **A person has heard 12 of the 26 bugs.** Code judged the other 14, and the whole language grid.
- **No native speaker has checked our sentences**, and each language pattern is one sentence in one voice.
- **We picked the lines.** 13 of 59 describes this set, not all speech.
- **The older voices were recorded once per line**, only where the new one failed. That doesn't make them better overall.

The [report](REPORT.md#what-to-be-careful-about) has the full list.

## Standing on shoulders

Other testers reported 19 of our 26 bugs first, or something very close: [vaani-bench](https://github.com/ATREAY/vaani-bench), [vox-trace](https://github.com/kBrutal/vox-trace) and [Anomaly](https://github.com/srishtipandey1/Anomaly). We recorded and measured each one ourselves, and every bug says who was first. For the other 7, we found no earlier report.

---

*The next time a voice reads you a number, listen for the "to".*
