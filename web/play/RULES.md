# Rules for the game

Written before anyone played. We will not change them after the first vote.

**The question:** when an AI voice reads a line wrongly, do real people do the wrong thing?

## What each person does

- They pick English or Hindi and play four rounds, one for each line, in random order.
- They hear a line with no text and type what they would really do, as a number or a time. They can also say "Not sure".
- Two random lines are **broken**: the text as people usually write it, which the voice reads badly. Two are **repaired**: the same line with the text rewritten.
- Nobody hears both versions of a line in one game.
- After each answer they see the real text. A clip can be replayed once.

## How we count

- **Fooled** means a wrong answer or "Not sure". An answer is right if it is inside the range in `rounds.json`, ends included. So "fooled" also means "could not tell what to do", as when the voice never says morning or evening.
- **Main number:** the share of broken clips that fooled people, next to the same share for repaired clips. We count over people. Someone fooled by one of their two broken clips is half a point.
- **Main comparison:** was a person fooled by more of their broken clips than their repaired clips? Yes is 1, no is 0, a tie is half.
- **Fairest check:** the same shares from the first round only. After the first reveal, players know the trick and listen differently.
- Every result has a 95% range. Answers from one person are not independent, so the ranges use the number of people, not the number of answers.
- We also show each line and its common wrong answers. We make no claims from those, because the numbers are small.

## What we may say

- **Under 15 people: we claim nothing.**
- With 15 or more, we say broken clips fool people more only if the whole 95% range of the main comparison is above 50%. If it is all below 50%, we say the opposite. Otherwise we claim nothing.
- We always give the first-round result next to it. If the range of its gap includes zero, we say that check is not clear.

## Which votes count

- Votes close on **Dec 29, 2026, 3:00 PM IST**. The server's clock decides. Later votes are not saved.
- Only finished games count, one for each random id. If an id is sent again, the first vote stays.
- Test plays are left out: `?test=1` saves nothing. We use it whenever we play ourselves.
- We save the answers, the language, the replays and the server time. We save no names and no addresses. The server holds the network address in memory for a while, only to limit how often one address can vote.
- Running counts are public while votes are open. The closing time is fixed, so we can't stop early on a good number.
- `node tools/players.js` does all the counting.

## What this can't show

- The players are volunteers, mostly our own contacts. They are not a fair sample of anyone.
- There is one voice clip for each version of a line, and only eight lines. We picked lines that we knew the voice reads badly, so this does not say how often a voice makes mistakes.
- Someone who misheard can still land inside the right range: 5 for "5-10 ml", or a lucky "morning". That makes the broken clips look better than they are.
- We don't control headphones, noise, or who uses the replay.
- One person can play twice, and we can't tell. "People" really means finished games.
