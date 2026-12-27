# Listening test files

`pairs.js` in the repo root makes all of these. Nobody should write them by hand.

## `pairs.json` (public)

```json
{
  "closes": "2026-12-29T14:00:00+05:30",
  "pairs": {
    "k3v9x2ab": {
      "secret": { "english": "…", "roman": "…" },
      "clips": ["9f2c01d4be77.flac", "03ab55c1e920.flac"]
    }
  },
  "sets": [["k3v9x2ab", "…", "…", "…", "…"]]
}
```

- A pair id is 8 random characters from `a-z0-9`. Clip names are random too. Neither says which version it is.
- The two clips are in random order. The page picks which one goes first.
- A clip used in two pairs is saved twice, under two names and with a slightly different silence at the end.
- One set is one person's five pairs, already mixed. The page mixes them again.

## The key (private until voting closes)

```json
{
  "salt": "32 random hex characters",
  "pairs": {
    "k3v9x2ab": { "question": "main", "line": "t1", "size": "tiny", "clips": ["C", "B"] }
  }
}
```

- `question` is `main` (B against C), `tag` (B against A) or `luck` (B against B2, the same request again).
- `clips` names the versions in the same order as in `pairs.json`.
- It lives outside the repo. `key.sha256` holds its SHA-256, so anyone can check later that it never changed. The salt stops people from guessing the key until the hash fits.

## A vote

One line of text, the same in the database and when copied by hand:

```
CUT1 <32 hex characters> <set number> <pair>:<first><pick> … five times
```

- `set number` counts from 0.
- `first` is the clip on the first button, 1 or 2 as listed in `pairs.json`.
- `pick` is the clip chosen, 1 or 2, or 0 for "no real difference".
- Saved votes have the time in front.
