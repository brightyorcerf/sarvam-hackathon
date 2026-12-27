# Rules for the 60 lines

Published before the first recording of these lines. We will not change the lines or the rules after that.

**The question:** when an app sends a normal line to the voice, does the listener still get the right facts?

## The lines

- `lines.json` has 60 lines, 30 Hindi and 30 English, grouped by what might cause trouble: ranges, minus signs, units, lakh and crore, dates and times, codes, short forms, and mixed Hindi and English.
- Each line is written the way people type it, and again fully spelled out in words.
- Each line lists its facts: the amount, the unit, the minus, the time and so on.
- Harm is our own judgement, set before the run. **High:** could hurt someone, lose a lot of money or make them miss a trip. **Medium:** costs money, time or a second call. **Low:** a small nuisance.
- Our 8 known bugs are not in the set. Some lines test the same cause in a new sentence, because we want to know if the problem spreads.
- The lines were written without looking at the fixer. The fixer is written without looking at this folder, and frozen before the first run.

## The recordings

- On the new voice, every line is recorded **twice as typed** and **twice spelled out**. The same speaker is used for all of them.
- If the fixer changes a line, the fixed text is also recorded twice. If it doesn't, there is nothing new to record.
- On the public voice, each line is recorded once as typed and once spelled out. Those results get their own table and never enter the headline.
- We keep the first recordings. We never record again because we don't like a result. If a request fails, we send the same one again, up to three times.

## What counts as a failure

- A recording is **wrong** if at least one listed fact is missing or changed. "₹1,000" and "one thousand rupees" are the same fact. "One hundred rupees" is not.
- Plain code compares the facts with what was heard. No AI model decides. If the code is unsure, a person listens and decides.
- Accent, tone, speed and odd sounds don't count if every fact is clear.

## When the two recordings disagree

| Two recordings as typed | The line is |
|---|---|
| Both right | right |
| Both wrong | **wrong** |
| One right, one wrong | **unsteady** |

Unsteady lines get their own number. They are never added to the wrong ones.

## The spelled-out control

- Typed is wrong and spelled out is right both times: the way the line is written is the trigger.
- Spelled out is wrong too, even once: the line still counts as wrong, but we don't blame the way it's written.

## What the headline means

> X of 60 lines changed meaning with no warning. Y were right when spelled out. Our fixer repaired Z and broke W.

- **X:** lines that were wrong in both typed recordings, where the service sent no warning about the text. Wrong lines that came with a warning are listed apart.
- **Y:** how many of those X were right in both spelled-out recordings.
- **Z:** how many of those X were right in both recordings of the fixed text.
- **W:** lines that were right in both typed recordings and wrong in at least one recording of the fixed text. One is enough, so this rule is stricter on us.
- We also show the results by group, language and harm. Those numbers are small, so we make no big claims from them.

## What is left out

- The 8 known bugs, the planted mistakes and the small variations made later to find a trigger. None of them enter the score.
- A line whose request still fails after three more tries.
- A line where we find our own mistake in the text or the facts. We don't correct or replace it.
- Every line we leave out is named, with the reason, and the 60 in the headline goes down to match.

## Who listens

- **First listener:** every recording the code calls wrong or unsure, every typed and fixed recording of a medicine or money line, and 30 recordings picked at random from the rest that passed.
- **Second listener:** about 40 recordings from the same pile, with both kinds in it. If we find no second listener in time, we say so next to the score.
- Listeners hear the clips in mixed order. They are not told what the code decided or which version it is.
- If a listener and the code disagree, the listener wins. If the two listeners disagree, that recording is **unsure**, its line is left out of X, Y, Z and W, and we list it.
- We publish how often the code and the listeners disagreed.

## If credits run short

We record these 40 first: 5 from each group, 20 Hindi and 20 English. If we can't finish all 60, only these 40 are scored and the headline says 40.

- **Range:** range-01, range-04, range-05, range-06, range-08
- **Minus:** minus-01, minus-02, minus-05, minus-06, minus-07
- **Unit:** unit-01, unit-02, unit-05, unit-07, unit-08
- **Lakh:** lakh-02, lakh-03, lakh-04, lakh-05, lakh-07
- **Time:** time-01, time-02, time-03, time-05, time-06
- **Code:** code-01, code-02, code-04, code-05, code-06
- **Short:** short-01, short-03, short-04, short-06, short-07
- **Mixed:** mixed-01, mixed-02, mixed-03, mixed-05, mixed-06

## What this can't show

We chose the lines, so the score describes this set, not all Indian speech. It shows which text goes wrong, not why the model does it.
