// Builds the public bug list from the hunters' findings. heardBy says who checked each one: a person by ear, or only code reading transcripts.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const read = (name) => { const f = JSON.parse(readFileSync(`out/hunt/${name}-findings.json`, 'utf8')); return f.findings ?? f; };
const words = read('words'), acting = read('acting');
const same = 'Another beta tester reported this first. We tested it ourselves.';
const vaani = ['vaani-bench', 'https://github.com/ATREAY/vaani-bench'], vox = ['vox-trace', 'https://github.com/kBrutal/vox-trace/blob/main/BUGS.md'], anomaly = ['Anomaly', 'https://github.com/srishtipandey1/Anomaly'];
const list = [
  [words[0], { id: 'blood', group: 'medicine', ours: true, harm: 'high', title: 'The minus in a blood group disappears', heard: 'She needs O blood now.', why: 'O negative and O positive are different blood.', fix: 'She needs O negative blood now.', ask: 'Read a minus after a blood group as "negative".' }],
  [words[1], { id: 'am-pm', group: 'time', harm: 'high', title: 'AM and PM are dropped in Hindi', heard: 'दवा आठ बजकर तीस मिनट और आठ बजकर तीस मिनट पर लें।', why: 'A morning dose and a night dose become the same time.', fix: 'दवा सुबह 8:30 बजे और रात 8:30 बजे लें।', ask: 'Say सुबह, शाम or रात for AM and PM.', first: vaani }],
  [words[2], { id: 'debt', group: 'money', harm: 'high', title: 'A debt is read as a balance', heard: 'आपका बैलेंस पाँच सौ रुपये है।', why: 'Someone who owes ₹500 hears that they have ₹500.', fix: 'आपका बैलेंस माइनस ₹500 है।', ask: 'Read the minus before a currency sign.', first: vaani }],
  [words[3], { id: 'dose', group: 'medicine', harm: 'high', title: 'A dose range becomes a string of digits', heard: 'Take five one zero ml twice a day.', why: 'It can be taken as 510 ml.', fix: 'Take 5 to 10 ml twice a day.', ask: 'Read a dash between two numbers as "to".', first: ['Anomaly, in Hindi', anomaly[1]] }],
  [words[4], { id: 'lakh', group: 'money', harm: 'medium', title: '₹5L is read as five rupees L', heard: 'इस कार की कीमत पाँच रुपये एल है।', why: 'A car for five lakh turns into a car for five rupees.', fix: 'इस कार की कीमत ₹5 लाख है।', ask: 'Read L, lac and Cr after an amount as lakh and crore.', first: vaani }],
  [words[5], { id: 'plate', group: 'codes', harm: 'medium', title: 'A number plate turns into milligrams', heard: 'Your cab is K A one milligram one two three four.', why: 'You look for the wrong cab.', fix: 'Your cab is KA01MG1234.', ask: 'Do not expand units inside a number plate.', first: vox }],
  [acting[0], { id: 'hiss', group: 'acting', harm: 'high', title: 'A whispered “Yes.” turns into a long hiss', heard: 'Yessssssss, for up to 3.4 seconds.', why: 'A one-word whisper sounds like leaking air.', weak: 'We have no reliable fix. A longer line, “Yes, I know.”, still hissed in 3 of 5.', ask: 'Limit how long a very short whispered line can run.', first: ['vox-trace, on other very short lines', vox[1]] }],
  [acting[1], { id: 'silence', group: 'acting', harm: 'medium', title: 'A whispered “नहीं।” leaves dead air, then a stray sound', heard: 'नहीं … about a second of nothing … a blip.', why: 'The listener thinks the call has dropped.', weak: 'Cut the clip at the first 0.3 seconds of silence. In our measurements that removed the extra sound in 8 of 8.', ask: 'Trim silence and sounds after the last word.', first: ['vaani-bench, on other short replies', vaani[1]] }],
];
mkdirSync('web/bugs/audio', { recursive: true });
const clip = (file, name) => { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `out/hunt/${file}`, '-c:a', 'flac', `web/bugs/audio/${name}.flac`]); return `audio/${name}.flac`; };
const untagged = { 6: '41c01266125b8f86.wav', 7: '279b5ce404522c81.wav' }; // the normal version that was played to the listener
// Tries that went wrong, normal versions that went wrong, and how many wrong takes are from this exact request. The rest are from a second voice.
const often = [['10 of 10 tries', '0 of 3', 10], ['10 of 10 tries', '0 of 3', 10], ['10 of 10 tries', '0 of 3', 10], ['5 of 5 tries', '0 of 2', 5], ['5 of 5 tries', '0 of 2', 5], ['5 of 5 tries', '0 of 2', 5], ['6 of 10 tries', '0 of 8', 6], ['8 of 8 tries for the dead air, 5 of 8 for the stray sound', '1 of 4 for the dead air, 0 of 4 for the stray sound', 8]];
const bugs = list.map(([f, text], i) => {
  const good = f.good.find((g) => g.file === untagged[i]) ?? f.good[0];
  return { ...text, heardBy: 'person', ...(text.first && { credit: same }), often: often[i][0], control: often[i][1], request: f.request, ids: { bad: f.bad.slice(0, often[i][2]).map((b) => b.request_id), good: good.request_id }, bad: clip(f.bad[0].file, `${text.id}-bad`), good: clip(good.file, `${text.id}-good`) };
});

// The second hunt. right: what a correct transcript must contain. The fix is a request we recorded, not a guess.
const second = [
  { id: 'half-dose', group: 'medicine', harm: 'high', take: 'dotfive', right: /point|half/i, title: '.5 mg is read as 5 mg', heard: 'Take five milligram at night.', why: 'The dose becomes ten times larger.', ask: 'Read a dot before a digit as "point".', first: anomaly },
  { id: 'half-sign', group: 'medicine', harm: 'high', take: 'vulgar', right: /half/i, title: 'The ½ vanishes from a dose', heard: 'Take tablet at night.', why: 'Half a tablet becomes a whole one.', ask: 'Read ½, ¼ and ¾ as words.', first: vaani },
  { id: 'fraction', group: 'medicine', harm: 'high', take: 'half', right: /half/i, title: '1 1/2 tablets is read as “one one by two”', heard: 'Take one one by two tablets at night.', why: 'It can sound like eleven by two. Nobody hears one and a half.', ask: 'Read 1/2 as half, and join it to the number before it.', first: ['vox-trace, on 1/2', vox[1]] },
  { id: 'tablet', group: 'short forms', harm: 'high', take: 'tab', right: /tablet/i, title: 'Prescription short forms are not opened up', heard: 'Take one tab at night.', why: 'Prescriptions are full of these. We also tried “Inj.”: 9 of 10 takes said “inj” or “engine” instead of injection.', ask: 'Read tab., cap., inj. and syp. in full.', heardBy: 'person', ours: true },
  { id: 'cold', group: 'numbers', harm: 'high', take: 'uminus', right: /minus|negative/i, title: 'The real minus sign (−) is dropped', heard: 'It is five degree Celsius now.', why: 'Word processors and websites use this sign. The keyboard hyphen in -5°C is read correctly.', ask: 'Treat − the same as the keyboard hyphen.', ours: true },
  { id: 'hidden', group: 'money', harm: 'high', take: 'zwsp', right: /thousand/i, title: 'A hidden character changes an amount', heard: 'Your bill is twelve rupees four hundred and eighty.', why: 'Copied text can carry a character nobody can see. ₹12,480 turns into ₹12.', note: 'There is an invisible character (U+200B) after the comma.', ask: 'Remove zero-width characters before reading numbers.', first: vox },
  { id: 'debit', group: 'money', harm: 'high', take: 'debit', right: /debit/i, title: 'A bank debit is read as “Doctor”', heard: 'Your account shows five hundred rupees, Doctor, today.', why: 'On statements, Dr. after an amount means money went out.', ask: 'Read Dr. after an amount as debit.', first: ['vox-trace, on Dr. in street names', vox[1]] },
  { id: 'glued', group: 'money', harm: 'high', take: 'glued', right: /पचास/, title: '50L is read as “five zero L”', heard: 'आपका टर्म प्लान फाइव ज़ीरो एल का है।', why: 'A letter stuck to a number can break the number too. In single tries, 75K became “seven five K” and 98.6F became “ninety eight six F”.', ask: 'Read the whole number first, then the letter as lakh, thousand or Fahrenheit.', first: ['vox-trace, on 45m', vox[1]], heardBy: 'person' },
  { id: 'mcg', group: 'medicine', harm: 'high', take: 'mcg', right: /माइक्रो/, title: 'mcg turns into “M C F” in Hindi', heard: 'आपको पच्चीस एम सी एफ की गोली लेनी है।', why: 'The unit of a medicine becomes letters that mean nothing.', ask: 'Read mcg and µg as microgram.', first: ['vaani-bench, on an unnamed unit', vaani[1]] },
  { id: 'litre', group: 'medicine', harm: 'medium', take: 'litre', right: /लीटर/, title: '3 L of water is read as “three L”', heard: 'दिन में तीन एल पानी पिएँ।', why: 'In English the same “3 L” came out as litres.', ask: 'Read L after a volume as लीटर.', heardBy: 'person', ours: true },
  { id: 'eleven', group: 'time', harm: 'medium', take: 'eleven', right: /eleven/i, title: '10-11 AM spells out the word “eleven”', heard: 'Come between one zero E L E V N A M.', why: 'Nobody could tell when to come.', ask: 'Read a time range as “ten to eleven AM”.', ours: true },
  { id: 'rupee', group: 'short forms', harm: 'medium', take: 'ru', right: /रुप/, title: 'रु. is not read as रुपये', heard: 'कुल रु छह सौ पचास जमा हुए।', why: 'It is the usual short form for rupees in Hindi.', ask: 'Read रु. as रुपये, after the number.', heardBy: 'person', ours: true },
  { id: 'price', group: 'money', harm: 'medium', take: 'slashdash', right: /rupees only/i, title: '/- after a price is read as “by”', heard: 'Your rent is eight thousand five hundred rupees by only.', why: 'This is how prices are written all over India.', ask: 'Do not read /- after an amount.', first: vox },
  { id: 'size', group: 'numbers', harm: 'medium', take: 'dim', right: /ten (by|x|into) twelve/i, title: '10x12 is read as “one zero x one two”', heard: 'The room is one zero x one two feet.', why: 'In single tries, 24x7 and 2x500 mg broke the same way.', ask: 'Read x between numbers as “by” or “times”.', first: vox },
  { id: 'dial', group: 'codes', harm: 'medium', take: 'star', right: /star/i, title: 'A dial code loses its star', heard: 'Dial one hundred and twenty three hashtag for balance.', why: 'If you dial what you hear, it does not work.', ask: 'Read * and # one by one in dial codes, as star and hash.', ours: true },
  { id: 'area', group: 'short forms', harm: 'medium', take: 'sqft', right: /square/i, title: 'sq. ft. comes out as noise', heard: 'The flat is nine hundred and fifty S K N F T.', why: 'It changes from take to take: “eskin ft”, “ssq ft”. One take in ten was right.', ask: 'Read sq. ft. as square feet.', first: ['vox-trace, on other units', vox[1]] },
  { id: 'symbols', group: 'numbers', harm: 'medium', take: 'approx', right: /about|around|approx/i, title: 'Symbols vanish without a word: ~, ° and ²', heard: 'It weighs five kilogram.', why: 'We also tried 90° (“turn ninety left”) and 5 m² (“five m”): both went wrong in 5 of 5 tries.', ask: 'Read a symbol, or send a warning when it is skipped.', first: ['vaani-bench, on ²', vaani[1]] },
  { id: 'accent', group: 'short forms', harm: 'medium', take: 'facade', right: /facade|façade/i, title: 'façade turns into another word', heard: 'The Masam is new.', why: 'One accented letter breaks the whole word.', ask: 'Read ç and é as the plain letter when there is no better rule.', first: vox },
];
const takes = ['b2p1', 'b2p2'].flatMap((n) => JSON.parse(readFileSync(`out/hunt/bugs2-${n}.results.json`, 'utf8'))).filter((t) => !t.error);
const proof = [];
for (const { take, right, heardBy = 'code', ...bug } of second) {
  const typed = takes.filter((t) => t.id === take), fixed = takes.filter((t) => t.id === `${take}-ok`), said = (t) => t.heard.some((h) => right.test(h)); // right in either way of listening is right
  const bad = typed.filter((t) => !said(t));
  if (typed.length < 5 || bad.length / typed.length < 0.3 || fixed.length < 2 || !fixed.every(said)) throw new Error(`${bug.id} does not meet the rule: ${bad.length} of ${typed.length} wrong, ${fixed.filter(said).length} of ${fixed.length} fixed`);
  bugs.push({ ...bug, fix: fixed[0].text, heardBy, ...(bug.first && { credit: same }), often: `${bad.length} of ${typed.length} tries`, control: `0 of ${fixed.length}`,
    request: { text: typed[0].text, language_code: typed[0].lang, speaker: typed[0].speaker, output_audio_codec: 'wav' }, ids: { bad: bad.map((t) => t.request_id), good: fixed[0].request_id }, bad: clip(bad[0].file, `${bug.id}-bad`), good: clip(fixed[0].file, `${bug.id}-good`) });
  proof.push({ id: bug.id, takes: [...typed, ...fixed].map((t) => ({ text: t.text, heard: t.heard, right: said(t), request_id: t.request_id })) });
}
bugs.sort((a, b) => (a.harm !== 'high') - (b.harm !== 'high'));
const text = JSON.stringify(bugs, null, 1), proofs = JSON.stringify({ made: 'Second hunt, checked by code from Saaras v4 transcripts. "right" means the lost word was found in at least one of up to two transcripts.', proof }, null, 1);
if (process.env.TTS_MODEL && (text + proofs).includes(process.env.TTS_MODEL)) throw new Error('The private model name is in the bug list');
writeFileSync('web/bugs/bugs.json', text);
writeFileSync('bench/results/bugs.json', proofs);
console.log(`${bugs.length} bugs`);
console.log(bugs.map((b) => `${b.id}: ${b.often} | ${b.control} | ${b.ids.bad.length} ids | ${JSON.stringify(b.request)}`).join('\n'));
