import { openAsBlob } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const LANGUAGES = { 'te-IN': 'Telugu', 'hi-IN': 'Hindi' };

export async function sarvam(path, body) {
  const isForm = body instanceof FormData;
  const res = await fetch(`https://api.sarvam.ai${path}`, {
    method: 'POST',
    headers: {
      'api-subscription-key': process.env.SARVAM_API_KEY,
      ...(!isForm && { 'Content-Type': 'application/json' }),
    },
    body: isForm ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  });
  if (!res.ok) throw new Error(`Sarvam ${path} returned ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function talk(audio, filename, language) {
  const form = new FormData();
  form.append('file', audio, filename);
  form.append('model', 'saaras:v4');
  form.append('mode', 'transcribe');
  form.append('language_code', language);
  const { transcript } = await sarvam('/speech-to-text', form);
  if (!transcript?.trim()) throw new Error('No speech found in the recording');

  const chat = await sarvam('/v2/chat/completions', {
    model: 'sarvam-105b-conversations',
    messages: [
      { role: 'system', content: `Reply in ${LANGUAGES[language]}, in at most two short spoken sentences.` },
      { role: 'user', content: transcript },
    ],
  });
  const reply = chat.choices[0].message.content;
  if (!reply?.trim()) throw new Error('The model returned an empty reply');

  const speech = await sarvam('/text-to-speech', {
    model: 'bulbul:v4-flash',
    text: reply,
    language_code: language,
  });
  return { transcript, reply, wav: Buffer.from(speech.audios.join(''), 'base64') };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, language = 'te-IN'] = process.argv.slice(2);
  if (!file || !LANGUAGES[language] || !process.env.SARVAM_API_KEY) {
    console.error('Usage: npm start -- <audio file> [te-IN|hi-IN]   (needs SARVAM_API_KEY in .env)');
    process.exit(1);
  }
  const { transcript, reply, wav } = await talk(await openAsBlob(file), basename(file), language);
  await writeFile('reply.wav', wav);
  console.log(`You:   ${transcript}\nReply: ${reply}\nSaved reply.wav`);
}
