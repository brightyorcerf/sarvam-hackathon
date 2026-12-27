# Rules for the listening test

Written and committed before the first vote. We will not change them after that.

**The question:** if an AI voice says a secret first and we cut the secret off, can people hear it in the line that is left?

## The clips

- 12 lines, sound only. Six are tiny replies like "Achha", where the words carry no feeling. Six are full lines.
- Every version of a line uses the same voice.
  - **A:** the line with the closest emotion tag the model has.
  - **B:** no tag. A fitting secret comes first and is cut off.
  - **C:** no tag. The opposite secret comes first and is cut off the same way.
- We use the first take with the right words, never the best one.
- Loudness and the silence at the start are matched.

## What each person does

Each person reads a secret and hears two clips. The question is always "Which one is thinking this?" The answers are the first, the second, or no real difference. They must hear both clips before they answer.

Everyone gets five questions, in random order with random sides:

- three **main** questions: B against C
- one **second** question: B against A
- one **luck check**: B against the same request made again. Four lines have this pair. It looks like every other question.

The server hands out the sets of questions in turn, so every line gets about the same number of listeners. Nobody sees results or right answers.

## How we count

- We count people, not clicks.
- **Main question:** someone who picks B more often than C counts as 1. C more often counts as 0. A tie counts as half. "No real difference" goes to neither side.
- **Second question and luck check:** B counts as 1, the other clip as 0, "no real difference" as half. In the luck check, B is the first take.
- Each result comes with a 95% range.
- We also show the answers for each line, with tiny replies and full lines apart. We make no claims from those, because the numbers are too small.

## What we may say

| People who finish | People who must agree |
|---|---|
| Under 15 | We claim nothing |
| 15 to 29 | 12 in 15 (80%), rounded up |
| 30 or more | 20 in 30 (two thirds), rounded up |

- The same limits apply if C or A wins. Then we say so.
- **If it could be luck:** for each pair we take the share of answers that went to the more popular clip. If that share is as high in the luck check as in the main question, we claim nothing, whatever the other numbers say.
- The aim is 30 people.

## Which votes count

- Voting closes at the time in `web/listen/pairs.json`. Later votes are left out.
- One vote for each random id. If an id sends two, the first counts.
- Only finished tests count.
- If saving fails, the page shows a line of text to send us by hand. We count those lines by the same rules.
- We can't fully stop one person from voting twice, for example on two phones.
- We look only at the number of votes, not the answers, until voting closes.

## Kept honest

- File names and `pairs.json` don't say which version is which. The answer key stays private until voting closes. Its SHA-256 is in `web/listen/key.sha256`, so anyone can check that we didn't change it.
- Afterwards we publish the key, every counted vote and the result, even if we lose.
- `node votes.js <key file> votes.txt` does all the counting.

## What this can't show

It covers one language, a few voices and 12 lines we wrote ourselves. The people are whoever opened the link, many of them our friends. It says nothing about other models.
