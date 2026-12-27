// Builds the public bug list from the hunters' findings. Only bugs a person confirmed by ear are in it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const read = (name) => { const f = JSON.parse(readFileSync(`out/hunt/${name}-findings.json`, 'utf8')); return f.findings ?? f; };
const words = read('words'), acting = read('acting');
const same = 'Another beta tester reported this first. We tested it ourselves.';
const list = [
  [words[0], { id: 'blood', harm: 'high', title: 'The minus in a blood group disappears', heard: 'She needs O blood now.', why: 'O negative and O positive are different blood.', fix: 'She needs O negative blood now.', ask: 'Read a minus after a blood group as "negative".' }],
  [words[1], { id: 'am-pm', harm: 'high', title: 'AM and PM are dropped in Hindi', heard: 'दवा आठ बजकर तीस मिनट और आठ बजकर तीस मिनट पर लें।', why: 'A morning dose and a night dose become the same time.', fix: 'दवा सुबह 8:30 बजे और रात 8:30 बजे लें।', ask: 'Say सुबह, शाम or रात for AM and PM.', first: ['vaani-bench', 'https://github.com/ATREAY/vaani-bench'] }],
  [words[2], { id: 'debt', harm: 'high', title: 'A debt is read as a balance', heard: 'आपका बैलेंस पाँच सौ रुपये है।', why: 'Someone who owes ₹500 hears that they have ₹500.', fix: 'आपका बैलेंस माइनस ₹500 है।', ask: 'Read the minus before a currency sign.', first: ['vaani-bench', 'https://github.com/ATREAY/vaani-bench'] }],
  [words[3], { id: 'dose', harm: 'high', title: 'A dose range becomes a string of digits', heard: 'Take five one zero ml twice a day.', why: 'It can be taken as 510 ml.', fix: 'Take 5 to 10 ml twice a day.', ask: 'Read a dash between two numbers as "to".', first: ['Anomaly, in Hindi', 'https://github.com/srishtipandey1/Anomaly'] }],
  [words[4], { id: 'lakh', harm: 'medium', title: '₹5L is read as five rupees L', heard: 'इस कार की कीमत पाँच रुपये एल है।', why: 'A car for five lakh turns into a car for five rupees.', fix: 'इस कार की कीमत ₹5 लाख है।', ask: 'Read L and Cr after an amount as lakh and crore.' }],
  [words[5], { id: 'plate', harm: 'medium', title: 'A number plate turns into milligrams', heard: 'Your cab is K A one milligram one two three four.', why: 'You look for the wrong cab.', fix: 'Your cab is KA01MG1234.', ask: 'Do not expand units inside a number plate.' }],
  [acting[0], { id: 'hiss', harm: 'high', title: 'A whispered “Yes.” turns into a long hiss', heard: 'Yessssssss, for up to 3.4 seconds.', why: 'A one-word whisper sounds like leaking air.', weak: 'We have no reliable fix. A longer line, “Yes, I know.”, still hissed in 3 of 5.', ask: 'Limit how long a very short whispered line can run.' }],
  [acting[1], { id: 'silence', harm: 'medium', title: 'A whispered “नहीं।” leaves dead air, then a stray sound', heard: 'नहीं … about a second of nothing … a blip.', why: 'The listener thinks the call has dropped.', weak: 'Cut the clip at the first 0.3 seconds of silence. In our measurements that removed the extra sound in 8 of 8.', ask: 'Trim silence and sounds after the last word.' }],
];
mkdirSync('web/bugs/audio', { recursive: true });
const clip = (file, name) => { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `out/hunt/${file}`, '-c:a', 'flac', `web/bugs/audio/${name}.flac`]); return `audio/${name}.flac`; };
const untagged = { 6: '41c01266125b8f86.wav', 7: '279b5ce404522c81.wav' }; // the normal version that was played to the listener
// Tries that went wrong, normal versions that went wrong, and how many wrong takes are from this exact request. The rest are from a second voice.
const often = [['10 of 10 tries', '0 of 3', 10], ['10 of 10 tries', '0 of 3', 10], ['10 of 10 tries', '0 of 3', 10], ['5 of 5 tries', '0 of 2', 5], ['5 of 5 tries', '0 of 2', 5], ['5 of 5 tries', '0 of 2', 5], ['6 of 10 tries', '0 of 8', 6], ['8 of 8 tries for the dead air, 5 of 8 for the stray sound', '1 of 4 for the dead air, 0 of 4 for the stray sound', 8]];
const bugs = list.map(([f, text], i) => {
  const good = f.good.find((g) => g.file === untagged[i]) ?? f.good[0];
  return { ...text, ...(text.first && { credit: same }), often: often[i][0], control: often[i][1], request: f.request, ids: { bad: f.bad.slice(0, often[i][2]).map((b) => b.request_id), good: good.request_id }, bad: clip(f.bad[0].file, `${text.id}-bad`), good: clip(good.file, `${text.id}-good`) };
});
const text = JSON.stringify(bugs, null, 1);
if (process.env.TTS_MODEL && text.includes(process.env.TTS_MODEL)) throw new Error('The private model name is in the bug list');
writeFileSync('web/bugs/bugs.json', text);
console.log(bugs.map((b) => `${b.id}: ${b.often} | ${b.control} | ${b.ids.bad.length} ids | ${JSON.stringify(b.request)}`).join('\n'));
