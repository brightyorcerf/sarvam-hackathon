# How to run the 60 lines

`RULES.md` says what counts. This page says which command does it, what the files look like, and what the planted mistakes can and can't prove.

## The commands

Run them from the repo's main folder, in this order. Add `--first40` to **every** command to use only the 40 lines that `RULES.md` puts first.

| Command | What it does | Paid |
|---|---|---|
| `node --env-file=.env bench/bench.js planted` | Tests the checker with planted mistakes. The saved ones are free, four need a new clip | 4 clips |
| `node --env-file=.env bench/bench.js typed` | Every line as typed, twice | yes |
| `node --env-file=.env bench/bench.js spelled` | Every line spelled out, twice | yes |
| `node --env-file=.env bench/bench.js mended` | The fixed text, twice, only for lines the fixer changes | yes |
| `node --env-file=.env bench/bench.js check` | Listens a second time, in another mode, to every recording that isn't clearly right | listening only |
| `node --env-file=.env bench/bench.js public` | The public voice: each line once as typed and once spelled out | yes |
| `node --env-file=.env bench/bench.js check --run public` | The second listen for the public voice | listening only |
| `node bench/bench.js sheet` | A page with the recordings the first listener has to hear | free |
| `node bench/bench.js sheet --second` | The same for the second listener, 40 recordings from that pile | free |
| `node bench/bench.js report --ears first.json --ears second.json` | The score. The listeners' answers win over the code | free |
| `node bench/bench.js report --run public` | The public voice's own table | free |

- **Nothing is paid without `--spend <number>`.** Without it, a command only prints the clips, characters and requests it would use. The number is the most requests this one command may send, retries included.
- Recording and listening are separate requests, and both cost credits. Prices aren't in the code, so check the balance after a small first run.
- Speech requests also count against the caps in `hunt/hunt.js`: 450 for this script and 1,500 for everything together. Listening has its own cap of 600.
- If the credits or a limit run out, the command stops and keeps what it has. Run the same command again later: saved clips and transcripts are never paid for twice.
- A failed request is sent again up to three times, over all runs together. After that the line is left out and named. Refusals because the account is out of credits don't count as failures. A request that timed out may still have been billed, and we can't see that.
- The model's name comes from `TTS_MODEL` and `PUBLIC_MODEL`, or from `--model`. It is never written to a file or printed.

## Listening

The sheet shows the typed message and asks, for each fact, whether it came through. It doesn't say what the code decided or which version is playing. **Save my answers** downloads a file for `--ears`:

```json
{ "<request id>": { "amount": true, "unit": false, "time": null } }
```

`null` means the listener isn't sure. Then the recording is unsure too, and its line is left out of the score and listed.

If we find our own mistake in a line, name it with `--left-out reasons.json`, a file like `{ "<line id>": "the reason" }`. The number of lines in the headline goes down to match.

## Comparing a new model

```
TTS_MODEL=<new model> node --env-file=.env bench/bench.js typed --run next --spend 300
TTS_MODEL=<new model> node --env-file=.env bench/bench.js check --run next --spend 120
node bench/bench.js report --run next
node bench/bench.js compare out/lines/new-results.json out/lines/next-results.json
```

`compare` looks at the lines as typed. A line is worse if any fact is lost in more recordings than before.

| Exit code | Meaning |
|---|---|
| 0 | No medicine or money line got worse |
| 1 | At least one got worse, or the command failed |
| 2 | None got worse for certain, but some are unsure, missing or different, so it can't tell |

With two recordings for each line, one step worse can be chance. Listen before you block a release.

## The files

- `out/lines/<run>-results.json` holds the score, how often listeners and code disagreed, and every line with its recordings: the text sent, request id, warnings, transcripts and the answer for each fact. This is the file to publish and to compare with.
- `out/lines/<run>.json` is the private record of what was paid for. Don't publish it, and don't delete it.
- `planted.json` has `cases`, which reuse saved clips, and `needClip`, which don't. In each, `typed` and `facts` are what the line claims, `heard` is what the recording was heard to say, `spoken` is the text that was really sent, and `wrong` lists the facts the checker has to catch. An empty `wrong` means everything is right.

## Three choices the rules leave open

- **A second listen:** the code never calls a recording wrong after hearing it once. Until the second transcript is there, the recording is unsure.
- **Unsure recordings:** the rules leave a line out if two listeners disagree. We do the same when the code is unsure and nobody has listened yet, or the listener isn't sure.
- **Warnings:** a wrong line with any warning, on either recording, is listed apart, even a general one such as "some of the audio could not be quality-checked". That can only make the headline smaller.

## The planted mistakes

We took clips that were already recorded and wrote down a claim they don't match. The clip says "five to ten", the line claims 5-15. The checker should catch all 30. The right cases use the same kind of clips with the true claim, so we also see how often it cries wolf.

**What this can show**

- That the checker notices when an amount, unit, sign, time, date or code is different from the claim.
- That it doesn't flag correct speech just because a number was written in words or in Hindi.

**What it can't show**

- **How many real mistakes we miss.** We chose the mistakes, and we wrote them after reading the transcripts. Even 30 out of 30 fits with missing about 1 in 9 mistakes of this kind.
- **Whether the listening is right.** The transcripts came from Sarvam's speech recognition, and nobody has checked all of these clips by ear. If it writes down what should have been said instead of what was said, the checker can't know.
- **Slurred or half-spoken words.** Every clip here is clear speech that says something else. A swallowed syllable is a different problem, and only listeners can catch it.
- **Independence.** The checker was written by the same project, which knows these kinds of mistakes. Many cases also share a clip: a right and a wrong claim about the same recording.

That's why people listen to every failure, every medicine and money line, and 30 recordings that passed.
