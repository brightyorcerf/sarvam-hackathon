# Report for Sarvam: where the voice misreads text

**Tested:** Sarvam's latest TTS model, December 27 and 28, 2026. **By:** one person, for the Year-End Hackathon.

> **13 of 59 everyday lines were read wrong, with no warning from the API. All 13 were right when we spelled them out.**

So the voice can say every one of these facts. The trouble starts earlier, when symbols and short forms are turned into words.

**It happens in every language we tried.** Six common patterns in 11 languages: **65 of 66 came out wrong**, and all 65 were right when spelled out.

**So our main request is: turn symbols and short forms into words before the voice speaks, in all 11 languages.**

## The same mistakes in 11 languages

| The text | Wrong in | What the new voice says | `bulbul:v3` on the ones that failed |
|---|---|---|---|
| `5-10 ml` | 11 of 11 | "five one zero ml" | right in Hindi and English, wrong in 7, unsure in 2 |
| `₹5L` | 11 of 11 | "five rupees L" | wrong in all 11 |
| `-₹500` | 11 of 11 | "five hundred rupees" | wrong in all 11 |
| `O-` blood | 11 of 11 | "O blood" | wrong in 8, unsure in 2, one not recorded |
| `8:30 PM` | 10 of 11 | "eight thirty", with no morning or evening. English is right | wrong in all 10 |
| `1/2 tablet` | 11 of 11 | "one by two tablet" | right in Hindi and English, wrong in 8, one not recorded |

**What works:** `25%`, a 4-digit OTP and `500 mg` were right in all 11 languages. `₹1,250` was right in 10. In Kannada it lost the fifty in both recordings, which is a lead and not yet a proven bug.

A cell is wrong only if two recordings were both wrong, and both of Saaras's transcripts showed it. **Code judged all of this. We wrote the sentences ourselves, and no native speaker has checked them.** Three cells moved from unsure to wrong when we changed a rule after seeing transcripts: Kannada `₹1,250`, Punjabi `O-` and Odia `1/2`. "One by two" can mean a half in casual speech, so it is the weakest of the six. In 16 of the 65 wrong cells the API sent a general quality notice on at least one recording (in 12, on both). It didn't name the problem. Everything is in [`langs.json`](bench/results/langs.json).

## What the older voices do

`bulbul:v3` reads 7 of the 13 lines right, including all 5 number ranges. Those lines are Hindi and English. The table above shows that its reading doesn't carry over to the other nine languages, so copying it would not be enough.

| The same 13 lines, as typed | Right | Wrong | Unsure |
|---|---|---|---|
| `bulbul:v3`, clean-up switch off | 7 | 5 | 1 |
| `bulbul:v3`, clean-up switch on | 7 | 5 | 1 |
| `bulbul:v4-flash`, clean-up switch on | 0 | 10 | 3 |

**A correction.** The first version of this report compared the new voice with `bulbul:v4-flash`, but we had left off its text clean-up switch, `enable_preprocessing`. It is off by default. We ran the 13 lines again with it on, once each. It said the same words on every line, with 10 clear mistakes. The switch changed no result on `bulbul:v3` either. Your docs say it has no effect on the new voice. We also said the two voices seemed to share a step. We can't show that, so we took it out.

These are one recording per line and setting, judged by code from transcripts. **Nobody has listened to them.** We ran only the 13 lines the new voice got wrong, so this doesn't show that `bulbul:v3` is better overall. In the language test, `bulbul:v4-flash` with the switch on did read `5-10 ml` right in Hindi and English, so its result depends on the line.

## What to fix, most useful first

| # | The text | What the new voice says | The request | Lines hit | `bulbul:v3` |
|---|---|---|---|---|---|
| 1 | `7-10 दिन`, `15-20 मिनट`, `₹800-1,200` | "seven one zero days", "one five two zero minutes" | Read a dash between two numbers as "to" or "से" | 5 of 8 | all 5 right |
| 2 | `₹2.5L`, `50L`, `3 L` | "two point five rupees L", "five zero L" | Read L as lakh after money, and as litre after a volume | 3 | `3 L` right. `₹2.5L` wrong, and `50L` became "fifty litres" |
| 3 | `4:15 PM`, `5:50 AM` in Hindi | "चार बजकर पंद्रह मिनट", with no morning or evening | Say सुबह, दोपहर, शाम or रात | 2 of 2 | both wrong too |
| 4 | `Rd.`, `tab.`, `रु.` | "R D", "tab", "रु" | Read common short forms in full | 3 | `Rd.` right, `tab.` wrong, `रु.` unsure |

`15-20 मिनट` was a line about taking insulin before a meal. `7-10 दिन` was how long to take a syrup.

**The worst from our bug hunt, not in the 59.** We have [26 distinct bugs](https://bulbul-says.vercel.app/bugs/), each repeated 5 to 10 times:

| The text | What the new voice says | Tries | Checked by |
|---|---|---|---|
| `.5 mg` | "five milligram", ten times the dose | 10 of 10 | code |
| `½ tablet` | "tablet", with no half | 10 of 10 | code |
| `O-` blood | "O blood" | 10 of 10 | a person |
| `-₹500` | "five hundred rupees" | 10 of 10 | a person |
| `−5°C`, with a real minus sign | "five degree Celsius" | 10 of 10 | code |
| `₹500 Dr.` on a statement | "five hundred rupees, Doctor" | 10 of 10 | code |

**The smallest piece that breaks it.** We removed words until only the trigger was left. `5-10`, `O-` and `-₹500` each fail completely on their own, so you can repeat these bugs with one tiny request.

## What already works

- **Minus signs:** 8 of 8 lines right, for temperatures, eye power and percentages. The minus gets lost next to a rupee sign or a blood group.
- **Codes:** 7 of 7 right: OTPs, PNRs, PIN codes, account digits and number plates.
- **Hindi and English in one line:** 6 of 6 right.
- **Short ranges** like `3-4 drops` come out as "three four drops". The dash is skipped, but our listener found it clear.

## A few text rules go a long way

We wrote a small fixer from bugs we already knew, and froze it before recording these lines. It repaired **8 of the 13** and broke none. The other 5 are short forms it has no rule for. It is under 70 lines of plain code (`lib/mend.js`), if it's useful to you.

## Repeat it

- The [bug page](https://bulbul-says.vercel.app/bugs/) has 26 bugs with clips, exact requests and request IDs. A person has heard 12 of them, and code checked the rest. [`bugs.json`](bench/results/bugs.json) has every take of the 18 newest.
- [`bench/results/new-voice.json`](bench/results/new-voice.json) has the request ID, the transcript and the verdict for all 266 recordings.
- [`bench/results/fair.json`](bench/results/fair.json) has the same for the 39 recordings of the two public voices, with the exact settings. `bench/fair.js` makes them.
- `node bench/bench.js compare <old results> <new results>` checks a new model, and fails if any medicine or money line got worse.

## How we tested

- We published [60 lines and the scoring rules](bench/RULES.md) before the first recording. 30 are Hindi and 30 English.
- Each line was recorded twice as typed and twice spelled out. It counts as wrong only if **both** typed recordings are wrong.
- Plain code compares the facts, with no AI judge. We tested that code with 34 planted mistakes, and it caught all of them. One of those exposed a flaw, which we fixed.
- A person then listened to 141 of the 266 recordings: every one the code wasn't sure of or called wrong, every typed or fixed medicine and money line, and 30 others. The person's answer wins.

## What to be careful about

- **One listener,** who is also the maker. We found no second listener in time.
- **Not fully blind.** The listener had already seen the code's results for the first five range lines.
- **Four lines were rechecked after seeing the transcripts.** The listener didn't know the word दशमलव ("point"), and wasn't sure if a missing AM or PM should count. Two lines went from wrong to right and two from right to wrong, so the 13 didn't move. Both sets of answers are in [`recheck.json`](bench/results/recheck.json).
- **The listener and the code disagreed on 17 of 141 recordings.** For example, the code accepted "तीन एल" for `3 L`, and the listener didn't.
- **Left out:** one line, `0.5 ml`, which the listener wasn't sure of. **Counted apart:** `180 mg/dL`, wrong but with a general quality warning, and one line that was wrong in one recording of two.
- **Spelling out isn't perfect either.** In two other lines, the listener marked one spelled-out recording of two as wrong, where the code heard it as right.
- **The public voices were recorded once per line and checked by code only.** They ran at temperature 0.01, as your docs advise for comparing. Our first `bulbul:v4-flash` run, with the switch off, used the default temperature. `bulbul:v3` has its own speakers, so the voices differ too.
- **"Unsure" is our choice.** The code accepts "रु" and "तीन एल", but our listener had marked both wrong in the new voice. So we left them open. The third is `₹800-1,200`, heard as "eight hundred rupees one two hundred".
- We chose the lines, so 13 of 59 describes this set, not all text.

## Others who found some of these first

[vaani-bench](https://github.com/ATREAY/vaani-bench) reported the dropped AM and PM, the lost minus on money and the lost dash in ranges. [Anomaly](https://github.com/srishtipandey1/Anomaly) reported "5-10" in Hindi, and that `bulbul:v3` reads ranges like `10-15 mg` correctly. [vox-trace](https://github.com/kBrutal/vox-trace) reported several of the newer ones, such as the hidden character in an amount and `/-` after a price. The bug page names who was first on each. We tested each one ourselves.
