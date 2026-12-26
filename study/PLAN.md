# The 40-minute test: plan

Sarvam's latest TTS model takes at most 500 characters per request. A 40-minute reading is about 90 separate requests with our splitter (whole sentences, about 390 characters each), not 75.

**Questions**
1. Do loudness, pitch or pace drift as the run goes on?
2. Are some pieces odd compared with ordinary take-to-take variation?
3. Are joins rougher than sentence breaks inside one piece?
4. Can a listener hear what the script flags, and does one redo fix it?

**What drift can mean here.** Each request is separate, and we send nothing about earlier ones. The model has no way to know it is on piece 60. A drift would therefore come from the text or from the service changing over time. Random piece-to-piece variation is the likelier problem.

## Conditions

One voice per language, no emotion tags, same settings throughout.

| | Pilot English | Pilot Hindi | Full English |
|---|---|---|---|
| Pass A: pieces in order | 12 | 11 | 90 |
| Pass B: same pieces, new take, shuffled order | 12 | 11 | 90 |
| Control: one paragraph (pilot piece 10) repeated | 6 | 4 | 20 |
| Redo budget: at most 10 flagged pieces, 3 takes each | - | - | 30 |
| **Requests** | **30** | **26** | **230 at most** |
| **Characters** | **12,476** | **11,744** | **94,216 at most** |

**Pilot total: 56 requests, 24,220 characters.** That leaves 3 retries before the limit of 60. **Pilot plus full: at most 286 requests, 118,436 characters.** Controls are spread evenly through both passes. Send one request at a time and save its start time.

**Voices.** A calm narration voice in each language, chosen from the docs before the run. If time allows, repeat the pilot with a second English voice (30 more requests). One voice cannot speak for all.

## Keeping text separate from voice

Text changes pitch and pace: a question or a list does not sound like a plain statement. So never compare two different pieces and call the gap a fault.
- **Same piece, two takes.** Pass A minus pass B cancels the text. Ordinary variation = spread of those differences / √2.
- **Control paragraph.** Its spread is pure take-to-take variation, and its values over time show service changes.
- **Flagged in both takes:** probably the text. **Flagged in one take:** probably the recording.

## Tests

Measure loudness (dB), pitch (semitones) and pace (% of the median).
- **Trend.** For each piece, take (A minus B) against (its place in A minus its place in B) and fit a line. Slope x (pieces - 1) is the drift over one pass. Get a 98% interval by resampling pieces 10,000 times. 98% because there are three measures. The control paragraph against time must point the same way.
- **Outliers.** A piece is odd if A minus B is more than 3.5 robust spreads from the median difference. Compare the current flags from `longread.js` with this.
- **Joins.** Change in loudness and pitch from the last 3 s of one piece to the first 3 s of the next, against the same change across the longest pause inside each piece.
- **Listening.** 20 blind snippets, 10 flagged and 10 not, scored with Fisher's exact test. "Can't tell" counts as not hearing a problem.

## Decided before seeing results

These limits are our judgement, not a standard.
- **No drift found:** the whole interval lies within ±1 dB, ±0.5 semitone and ±5% pace. If it crosses a limit, the answer is "can't tell", not "no problem".
- **No odd-piece problem:** at most 5% of pieces are odd in one take only.
- **No join problem:** the median change at joins is no larger than inside pieces, and the listener says "no" to at most 2 of the 10 unflagged snippets.
- **Flags are useful:** the listener says "no" to clearly more flagged than unflagged snippets (p < 0.05, for example 8 of 10 against 2 of 10). Otherwise say the flags do not match what people hear.
- **Redo works:** at least 8 in 10 redone pieces are no longer flagged after one new take.

The pilot only checks the method and estimates the spread. It has too few pieces to claim "no drift". Change cut-offs after the pilot if needed, then freeze them for the full run.

## Not to be claimed

- That the model "gets tired" or "forgets" its voice.
- Anything about other voices, languages, emotion tags or other TTS models.
- That it is the same voice identity: we measure loudness, pitch and pace, not timbre.
- That one listener speaks for listeners in general, or that Hindi sounds correct without a Hindi speaker.
- A difference between English and Hindi: the texts and voices differ too.

## Needed before the run

- `longread.js` must save each clip's WAV name as `file` in `report.json`, for `snippets.js`.
- It reuses a saved clip when the text and settings match, so a second take would return the first one. Add a take number to the saved name.
- A small runner for the shuffled order and controls, and the analysis above. Neither is written yet.
- The pilot may flag too few joins for 20 snippets. `snippets.js` then makes a smaller balanced set and says so.
