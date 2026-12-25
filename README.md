# Sarvam Year-End Hackathon

A solo project for people who would rather speak Telugu or Hindi than type.

**Status, day 1:** choosing the exact problem. This repo has the voice loop the project will build on. It passes tests with fake API replies and has not been run against the live API yet.

## How Sarvam is used

| Step | Model |
| --- | --- |
| Understand the recording | Saaras (`saaras:v4`) |
| Write a short reply | Sarvam 105B (`sarvam-105b-conversations`) |
| Speak the reply | Bulbul (`bulbul:v4-flash`) |

## Run it

Needs Node 22.9 or newer. There is nothing to install.

1. Copy `.env.example` to `.env` and add your Sarvam API key.
2. Run `npm start -- question.wav te-IN` (or `hi-IN`).
3. Play `reply.wav`.

Run the tests with `npm test`. They need no key and use no credits.
