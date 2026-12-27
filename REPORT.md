# Report for Sarvam: where the voice misreads text

**Tested:** Sarvam's latest TTS model, December 27, 2026. **By:** one person, for the Year-End Hackathon.

> **13 of 59 everyday lines changed meaning, with no warning from the API. All 13 were right when we spelled them out.**

So the voice can say every one of these facts. The trouble starts earlier, when symbols and short forms are turned into words. We can't see inside the system, but there is a second hint: checked by code alone, the public voice failed on **the same 12 lines** as the new one. That suggests a shared step, where one repair would help both.

## What to fix, most useful first

| # | The text | What the voice says | The request | Lines hit |
|---|---|---|---|---|
| 1 | `7-10 दिन`, `15-20 मिनट`, `₹800-1,200` | "seven one zero days", "one five two zero minutes" | Read a dash between two numbers as "to" or "से" | 5 of 8 |
| 2 | `₹2.5L`, `50L`, `3 L` | "two point five rupees L", "five zero L" | Read L as lakh after money, and as litre after a volume | 3 |
| 3 | `4:15 PM`, `5:50 AM` in Hindi | "चार बजकर पंद्रह मिनट", with no morning or evening | Say सुबह, दोपहर, शाम or रात | 2 of 2 |
| 4 | `Rd.`, `tab.`, `रु.` | "R D", "tab", "रु" | Read common short forms in full | 3 |

`15-20 मिनट` was a line about taking insulin before a meal. `7-10 दिन` was how long to take a syrup.

**Two more, from our bug hunt, not in the 59:** the minus is dropped in `O-` (10 of 10 tries) and in `-₹500` (10 of 10).

**The smallest piece that breaks it.** We removed words until only the trigger was left. `5-10`, `O-` and `-₹500` each fail completely on their own, so you can repeat these bugs with one tiny request.

## What already works

- **Minus signs:** 8 of 8 lines right, for temperatures, eye power and percentages. The minus gets lost next to a rupee sign or a blood group.
- **Codes:** 7 of 7 right: OTPs, PNRs, PIN codes, account digits and number plates.
- **Hindi and English in one line:** 6 of 6 right.
- **Short ranges** like `3-4 drops` come out as "three four drops". The dash is skipped, but our listener found it clear.

## A few text rules go a long way

We wrote a small fixer from bugs we already knew, and froze it before recording these lines. It repaired **8 of the 13** and broke none. The other 5 are short forms it has no rule for. It is under 70 lines of plain code (`mend.js`), if it's useful to you.

## Repeat it

- The [bug page](https://kathputli.vercel.app/bugs/) has 8 bugs with clips, exact requests and request IDs.
- [`bench/results/new-voice.json`](bench/results/new-voice.json) has the request ID, the transcript and the verdict for all 266 recordings.
- `node bench.js compare <old results> <new results>` checks a new model, and fails if any medicine or money line got worse.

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
- The public voice was recorded once per line and checked by code only.
- We chose the lines, so 13 of 59 describes this set, not all text.

## Others who found some of these first

[vaani-bench](https://github.com/ATREAY/vaani-bench) reported the dropped AM and PM, the lost minus on money and the lost dash in ranges. [Anomaly](https://github.com/srishtipandey1/Anomaly) reported "5-10" in Hindi. We tested each one ourselves.
