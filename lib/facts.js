// Decides whether each fact in a line can still be heard in its transcripts. Plain rules, no AI.
// Every check answers true (heard), false (lost or changed) or null (a person must decide).
import { toWords } from './words.js';

const key = (word) => toWords(word, 'hi-IN').join('');
const table = (rows, value = (_, i) => i) => new Map(rows.flatMap((row, i) => row.split(' ').map((word) => [key(word), value(row, i)])));
const set = (words) => new Set(words.split(' ').map(key));

const NUMBERS = new Map([
  ...table(('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen').split(' ')),
  ...table('twenty thirty forty fifty sixty seventy eighty ninety'.split(' '), (_, i) => 20 + i * 10),
  ...table('first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' '), (_, i) => i + 1),
  ...table(['शून्य ज़ीरो जीरो', 'एक वन', 'दो टू', 'तीन थ्री', 'चार फोर फ़ोर', 'पाँच पांच फाइव फ़ाइव', 'छह छः छ छे छै सिक्स', 'सात सेवन', 'आठ एट', 'नौ नाइन', 'दस टेन',
    'ग्यारह इलेवन', 'बारह ट्वेल्व', 'तेरह थर्टीन', 'चौदह फोर्टीन', 'पंद्रह पन्द्रह पंद्रा फिफ्टीन', 'सोलह सिक्सटीन', 'सत्रह सतरह सेवनटीन', 'अठारह अट्ठारह एटीन', 'उन्नीस नाइनटीन', 'बीस ट्वेंटी', 'इक्कीस', 'बाईस बाइस', 'तेईस तेइस', 'चौबीस', 'पच्चीस', 'छब्बीस', 'सत्ताईस सत्ताइस', 'अट्ठाईस अठाईस अट्ठाइस अठ्ठाईस', 'उनतीस उन्तीस', 'तीस थर्टी',
    'इकतीस इकत्तीस', 'बत्तीस', 'तैंतीस तेंतीस तैतीस', 'चौंतीस चौतीस', 'पैंतीस पैतीस', 'छत्तीस', 'सैंतीस सैतीस', 'अड़तीस', 'उनतालीस उन्तालीस', 'चालीस फोर्टी', 'इकतालीस', 'बयालीस बयालिस ब्यालीस', 'तैंतालीस तेतालीस तिरतालीस', 'चवालीस चौवालीस चौंवालीस', 'पैंतालीस पैतालीस', 'छियालीस छयालीस', 'सैंतालीस सैतालीस', 'अड़तालीस', 'उनचास उनंचास', 'पचास फिफ्टी',
    'इक्यावन', 'बावन', 'तिरपन तिरेपन', 'चौवन चौअन', 'पचपन', 'छप्पन', 'सत्तावन', 'अट्ठावन अठावन', 'उनसठ', 'साठ सिक्सटी', 'इकसठ', 'बासठ', 'तिरसठ तिरेसठ', 'चौंसठ चौसठ', 'पैंसठ पैसठ', 'छियासठ', 'सड़सठ सरसठ', 'अड़सठ', 'उनहत्तर उनसत्तर', 'सत्तर सेवेंटी',
    'इकहत्तर इकत्तर', 'बहत्तर', 'तिहत्तर', 'चौहत्तर', 'पचहत्तर पिचहत्तर पछत्तर', 'छिहत्तर छियत्तर', 'सतहत्तर सतत्तर', 'अठहत्तर अठत्तर', 'उन्यासी उनासी उन्नासी', 'अस्सी एटी', 'इक्यासी', 'बयासी', 'तिरासी', 'चौरासी', 'पचासी पिचासी', 'छियासी', 'सत्तासी सतासी', 'अट्ठासी अठासी', 'नवासी', 'नब्बे नाइंटी',
    'इक्यानवे इक्यानबे', 'बानवे बानबे', 'तिरानवे तिरानबे', 'चौरानवे चौरानबे', 'पचानवे पंचानवे पंचानबे पिचानवे', 'छियानवे छियानबे', 'सत्तानवे सत्तानबे', 'अट्ठानवे अठानवे अट्ठानबे', 'निन्यानवे निन्यानबे']),
]);
for (const [tens, n] of [...NUMBERS].filter(([w, n]) => /^[a-z]+ty$/.test(w) && n % 10 === 0)) {
  NUMBERS.set(tens.replace(/y$/, 'ieth'), n);
  for (const [ones, m] of [...NUMBERS].filter(([w, m]) => /^[a-z]+$/.test(w) && m > 0 && m < 10)) NUMBERS.set(tens + ones, n + m); // "thirtyfirst" is sometimes one word
}
const ROMAN_HINDI = new Map(['ek', 'do', 'teen tin', 'char chaar', 'paanch panch', 'chhah chhe chah', 'saat sat', 'aath aat', 'nau', 'das dus'].flatMap((row, i) => row.split(' ').map((w) => [w, i + 1])));
const SCALES = table(['hundred सौ sau हंड्रेड', 'thousand हज़ार hazar hazaar थाउज़ेंड', 'lakh lakhs lac lacs लाख', 'million मिलियन', 'crore crores करोड़ karod', 'billion बिलियन'], (_, i) => [100, 1e3, 1e5, 1e6, 1e7, 1e9][i]);
const POINT = set('pointx point दशमलव पॉइंट पॉइन्ट पॉइंट् पाइंट प्वाइंट डॉट'), AND = set('and और एंड');
const MORE = table(['सवा', 'साढ़े', 'पौने'], (_, i) => [0.25, 0.5, -0.25][i]), WHOLE = table(['आधा आधी आधे half हाफ', 'डेढ़', 'ढाई अढ़ाई'], (_, i) => [0.5, 1.5, 2.5][i]);
const TWICE = table(['double डबल', 'triple ट्रिपल'], (_, i) => i + 2);
const MINUS = set('minus माइनस मायनस ऋण'), NEGATIVE = set('negative नेगेटिव निगेटिव');
const TO = set('to से तक till until through टु upto'), BETWEEN = set('between बीच');
const RUPEE = set('rupee rupees रुपये रुपए रुपया रुपयों रूपये रूपए rs rupaye rupay'), OTHER_MONEY = set('dollar dollars डॉलर euro euros यूरो pound pounds पाउंड'), PAISE = set('paise paisa पैसे पैसा');

const LETTERS = new Map(Object.entries({ ए: 'a', बी: 'b', सी: 'c', डी: 'd', ई: 'e', एफ: 'f', जी: 'g', एच: 'h', आई: 'i', जे: 'j', के: 'k', एल: 'l', एम: 'm', एन: 'n', ओ: 'o', पी: 'p', क्यू: 'q', आर: 'r', एस: 's', टी: 't', यू: 'u', वी: 'v', डब्ल्यू: 'w', डब्लू: 'w', एक्स: 'x', वाई: 'y', ज़ेड: 'z' }).map(([k, v]) => [key(k), v]));
const SPELLED = new RegExp(`^(?:${[...LETTERS.keys()].sort((a, b) => b.length - a.length).join('|')})+$`), ONE_LETTER = new RegExp([...LETTERS.keys()].sort((a, b) => b.length - a.length).join('|'), 'g');

const UNITS = {
  mg: 'mg mgs milligram milligrams मिलीग्राम मिलिग्राम', ml: 'ml mls milliliter milliliters millilitre millilitres मिलीलीटर मिलिलीटर मिली', mcg: 'mcg microgram micrograms माइक्रोग्राम µg ug',
  g: 'g gm gms gram grams ग्राम', kg: 'kg kgs kilo kilos kilogram kilograms किलो किलोग्राम केजी', l: 'l liter liters litre litres लीटर',
  km: 'km kms kilometer kilometers kilometre kilometres किलोमीटर किमी', m: 'm meter meters metre metres मीटर', cm: 'cm centimeter centimeters centimetre centimetres सेंटीमीटर',
  'km/h': 'kmh kmph', 'mg/dL': 'mgdl mgperdl', '°C': 'degreecelsius', '°F': 'degreefahrenheit', degree: 'degree degrees डिग्री', '%': 'percent प्रतिशत परसेंट पर्सेंट फ़ीसदी फीसद',
  tablet: 'tablet tablets pill pills गोली गोलियाँ गोलियां गोलियों टैबलेट', capsule: 'capsule capsules कैप्सूल', drop: 'drop drops बूँद बूँदें', spoon: 'spoon spoons teaspoon teaspoons tsp चम्मच', unit: 'unit units यूनिट', dose: 'dose doses खुराक',
  second: 'second seconds sec secs सेकंड सेकेंड', minute: 'minute minutes min mins मिनट', hour: 'hour hours hr hrs घंटा घंटे घंटों आवर', day: 'day days दिन दिनों', week: 'week weeks हफ्ता हफ्ते हफ्तों सप्ताह', month: 'month months महीना महीने महीनों', year: 'year years साल सालों वर्ष',
};
const unitNames = new Map(Object.entries(UNITS).flatMap(([unit, names]) => names.split(' ').map((n) => [key(n), unit])));
for (const [unit, top, bottom] of [['km/h', 'km', 'hour'], ['mg/dL', 'mg', null]]) {
  const below = bottom ? UNITS[bottom].split(' ') : 'dl deciliter deciliters decilitre decilitres डेसीलीटर डेसिलीटर'.split(' ');
  for (const a of UNITS[top].split(' ')) for (const b of below) for (const p of ['', 'per', 'प्रति', 'पर', 'slashx', 'बाय', 'by']) unitNames.set(key(a) + key(p) + key(b), unit);
}
for (const d of UNITS.degree.split(' ')) for (const [unit, names] of [['°C', 'c celsius centigrade सेल्सियस सेल्सीयस सेंटीग्रेड'], ['°F', 'f fahrenheit फ़ारेनहाइट फारेनहाईट']]) for (const n of names.split(' ')) unitNames.set(key(d) + key(n), unit);
const LONGEST_UNIT = Math.max(...[...unitNames.keys()].map((n) => n.length));
const MONTHS = table(['january jan जनवरी', 'february feb फ़रवरी फेब्रुअरी', 'march mar मार्च', 'april apr अप्रैल', 'may मई', 'june jun जून', 'july jul जुलाई', 'august aug अगस्त ऑगस्ट', 'september sep sept सितंबर सितम्बर सेप्टेंबर', 'october oct अक्टूबर अक्तूबर ऑक्टोबर', 'november nov नवंबर नवम्बर नोवेंबर', 'december dec दिसंबर दिसम्बर डिसेंबर'], (_, i) => i + 1);
const OCLOCK = set('बजे oclock बजकर बजके बज मिनट minutes minute hours hour'), JOINS_MINUTES = set('colonx बजकर बजके बज बजे hours hour oclock');
const MORNING = set('morning सुबह सवेरे तड़के भोर midnight'), EVENING = set('evening शाम सायं noon'), AFTERNOON = set('afternoon दोपहर'), NIGHT = set('night tonight रात');
const MARKS = set('dashx slashx colonx pointx plus प्लस');

const same = (a, b) => Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b));
const allOf = (...answers) => (answers.includes(false) ? false : answers.includes(null) ? null : true);
const best = (answers) => (answers.includes(true) ? true : answers.includes(null) ? null : false);

function near(a, b) { // one letter added, dropped or swapped
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}

function tokenize(text) { // symbols become words first, because toWords drops them
  const plain = text.replace(/<[^>]*>|\[[A-Z]+\]/g, ' ').replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x966).replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/(?<![\p{L}\p{N}])(AB|A|B|O)(?:([-+])|\s?([-+])ve)(?![\p{L}\p{N}])/gu, (_, group, sign, ve) => `${group} ${(sign ?? ve) === '-' ? 'negative' : 'positive'} `)
    .replace(/(\d),(?=(?:\d\d,)*\d{3}(?!\d))/g, '$1')
    .replace(/(?<![\p{L}\p{M}])([ap])\.?\s?m\b\.?/giu, ' $1m ').replace(/o['’]clock/gi, 'oclock')
    .replace(/(?<![\p{L}\p{M}\p{N}%]|\d\s)-(?=(?:(?:₹|\$|Rs\.?)\s?)?\d)/giu, ' minus ')
    .replace(/((?:₹|\bRs\.?)\s?[\d.]+)\s?(k|cr)\b(?!\s?\d)/gi, (_, money, scale) => `${money} ${/k/i.test(scale) ? 'thousand' : 'crore'} `)
    .replace(/₹|\bRs\b\.?|\bINR\b|रु\.?(?=\s*\d)/gi, ' rupee ').replace(/\$/g, ' dollar ').replace(/%/g, ' percent ').replace(/°/g, ' degree ')
    .replace(/(\d)\s?-\s?(?=\d)/g, '$1 dashx ').replace(/(\d):(?=\d)/g, '$1 colonx ').replace(/(\d)\/(?=\d)/g, '$1 slashx ').replace(/(\d)\.(?=\d)/g, '$1 pointx ')
    .replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/([\p{L}\p{M}])(?=\d)/gu, '$1 ')
    .replace(/(?<!\p{L})[A-Z]{2,}(?![a-z])/gu, (word) => [...word].join(' '));
  return toWords(plain, 'hi-IN').map((w) => {
    const spelled = SPELLED.test(w) ? w.replace(ONE_LETTER, (l) => LETTERS.get(l)) : /^[a-z]$/.test(w) ? w : '';
    return { w, l: spelled || w, spelled: spelled.length };
  });
}

function readNumbers(tokens, hindi) {
  const at = (i) => tokens[i]?.w ?? '';
  const literal = (i) => /^\d+$/.test(at(i));
  const small = (i) => (literal(i) ? +at(i) : NUMBERS.get(at(i)) ?? NUMBERS.get(at(i).replace(/व(ां|ीं|ें)$/, '')) ?? (hindi ? ROMAN_HINDI.get(at(i)) : undefined));
  const items = [];

  function read(i) {
    let j = i, total = 0, last = Infinity, cur = null, curAt = i, room = 0, text = null, parts = 0, first;
    const take = (n, more) => { // room: how large a number may still be added to this one
      room = !literal(j) && n >= 20 && n < 100 && n % 10 === 0 && /^[a-z]/.test(at(j)) ? 10 : 0;
      cur = more ? cur + n : n;
      if (!parts++) { first = n; text = at(j); }
      j++;
    };
    if (TWICE.has(at(i)) && small(i + 1) < 10) {
      const digits = String(small(i + 1)).repeat(TWICE.get(at(i)));
      return { value: +digits, text: digits, start: i, end: i + 2 };
    }
    for (;;) {
      const w = at(j), n = small(j), size = SCALES.get(w);
      if (WHOLE.has(w) && cur === null && !total) {
        cur = first = WHOLE.get(w); parts++; j++;
      } else if (MORE.has(w) && cur === null) {
        const next = small(j + 1);
        if (next === undefined && !SCALES.has(at(j + 1))) break;
        curAt = j;
        cur = (next ?? 1) + MORE.get(w); parts += 2; j += next === undefined ? 1 : 2;
      } else if (AND.has(w) && cur !== null && at(j + 1) === 'a' && at(j + 2) === 'half') {
        cur += 0.5; parts++; j += 3;
      } else if (w === 'and' && (room === 100 || (total && cur === null)) && small(j + 1) < 100 && !SCALES.has(at(j + 2))) {
        j++;
      } else if (n !== undefined) {
        const padded = literal(j) && at(j).length > 1 && at(j)[0] === '0';
        if (cur === null && (!total || (n > 0 && n < last && !padded))) { curAt = j; take(n); }
        else if (cur !== null && n > 0 && !padded && n < room && SCALES.get(at(j + 1)) !== 100 && (room > 10 || !literal(j))) take(n, true);
        else break;
      } else if (size === 100) {
        if (cur >= 100) break;
        cur = (cur ?? 1) * 100; room = 100; j++;
      } else if (size) {
        if (cur === null && total) total *= size;
        else if (size < last) { total += (cur ?? 1) * size; last = size; cur = null; }
        else { cur = null; j = curAt; break; } // "five thousand ten thousand" is two numbers
        room = 0; j++;
      } else if (POINT.has(w) && small(j + 1) !== undefined && (cur === null ? !total : Number.isInteger(cur))) {
        let part = '';
        j++;
        if (literal(j)) part = at(j++);
        else if (small(j) >= 10) {
          let two = small(j++);
          if (two % 10 === 0 && small(j) < 10 && /^[a-z]/.test(at(j))) two += small(j++);
          part = String(two);
        } else while (small(j) < 10 && !literal(j)) part += small(j++);
        text = `${cur ?? 0}.${part}`;
        cur = first = +text; parts = 1; room = 0;
        if (!SCALES.has(at(j))) return { value: total + cur, text, start: i, end: j };
      } else break;
    }
    if (j === i) return null;
    const value = total + (cur ?? 0);
    return { value, text: j === i + 1 && literal(i) ? text : String(value), start: i, end: j, scale: parts < 2 && first ? value / first : 1 };
  }

  for (let i = 0; i < tokens.length;) {
    const zero = /^(o|oh)$/.test(tokens[i].l) && items.at(-1)?.end === i && small(i + 1) !== undefined;
    const item = zero ? { value: 0, text: '0', start: i, end: i + 1 } : read(i);
    if (!item) { i++; continue; }
    const lead = RUPEE.has(at(i - 1)) ? at(i - 2) : at(i - 1);
    items.push({ scale: 1, ...item, minus: MINUS.has(lead), negative: NEGATIVE.has(lead) });
    i = item.end;
  }
  for (let i = 0, j; i < items.length; i = j) { // a run is a row of numbers with nothing between them
    for (j = i + 1; items[j]?.start === items[j - 1].end;) j++;
    const run = items.slice(i, j);
    for (const item of run) item.run = run;
  }
  return items;
}

const oneDigit = (item) => /^\d$/.test(item.text);
const digitsInRow = (item) => (oneDigit(item) ? item.run.filter(oneDigit).length : 1);

function joined(items) { // "nineteen oh five", "twenty twenty six", "one one two"
  const runs = [...new Set(items.map((item) => item.run))].filter((run) => run.length > 1);
  const pairs = runs.flatMap((run) => run.slice(1).map((item, i) => [run[i], item]).filter((pair) => pair.every((item) => /^\d\d$/.test(item.text))));
  return [...runs, ...pairs].filter((run) => run.every((item) => /^\d+$/.test(item.text)))
    .map((run) => ({ ...run[0], value: +run.map((item) => item.text).join(''), end: run.at(-1).end, scale: 1, whole: true }));
}

const NUMBER_NAMES = [...NUMBERS.keys()].filter((name) => name.length > 4);
const NOT_NUMBERS = set('night right light might sight fight weight height'); // one letter from "eight"
const unsureNumber = ({ tokens }) => tokens.some(({ w }) => w.length > 4 && !NOT_NUMBERS.has(w) && !NUMBERS.has(w) && !unitNames.has(w) && NUMBER_NAMES.some((name) => near(w, name)));

// Every place where this number is heard with the right sign, and the answer.
function findNumber(want, heard, extra = [], longestRow = 1) {
  const { tokens, items } = heard;
  const places = [...items, ...joined(items), ...extra].filter((item) => same(item.value, Math.abs(want)));
  // "five one zero" is one number read digit by digit, so its five is not an amount of five
  const alone = places.filter((item) => item.whole || digitsInRow(item) <= longestRow);
  const good = alone.filter((item) => (want < 0 ? item.minus || item.negative : !item.minus));
  if (good.length) return { good, answer: true };
  if (alone.length) return { good, answer: want < 0 && tokens.some(({ w }) => MINUS.has(w)) ? null : false };
  return { good, answer: places.length || unsureNumber(heard) ? null : false };
}

function numberIn(want, heard) {
  const { tokens, items } = heard;
  const parts = items.slice(1).filter((b, i) => b.value && b.start === items[i].end + 1).map((b) => {
    const a = items[items.indexOf(b) - 1];
    return { ...a, value: a.value / b.value, end: b.end, whole: true, sign: tokens[a.end].w };
  });
  const found = findNumber(want, heard, parts.filter((p) => p.sign === key('बटा')));
  // "one by two" may pass for a half, and "1/2" does not show which was said
  if (found.answer === false && parts.some((p) => ['slashx', 'by', key('बाय')].includes(p.sign) && !Number.isInteger(want) && same(p.value, want))) found.answer = null;
  return found;
}

function findRange(from, to, heard) {
  const { tokens, items } = heard;
  const starts = findNumber(from, heard, [], 2);
  const ends = findNumber(to, heard, to < from ? items.filter((i) => i.value === from - (from % 100) + to).map((i) => ({ ...i, value: to, whole: true })) : [], 2);
  const good = [];
  let partly = starts.answer !== false;
  for (const b of ends.good) {
    const short = items.filter((a) => b.scale > 1 && same(a.value * b.scale, from)); // "five to ten lakh"
    if (short.length) partly = true;
    for (const a of [...starts.good, ...short]) {
      if (a.end > b.start || b.start - a.end > 5) continue;
      const between = tokens.slice(a.end, b.start), inside = items.filter((i) => i.start >= a.end && i.end <= b.start);
      const around = [...tokens.slice(Math.max(0, a.start - 3), a.start), ...tokens.slice(b.end, b.end + 3)];
      const saysTo = between.some(({ w }) => TO.has(w)) || (between.some(({ w }) => AND.has(w)) && around.some(({ w }) => BETWEEN.has(w)));
      const hindiTo = inside.length === 1 && tokens[inside[0].start].w === key('टू'); // the English "to", also the digit 2
      const nextNumber = heard.hindi && (to === from + 1 || to === (from % 100) + 1) && between.every(({ w }) => w === 'dashx'); // "दो तीन गोली" is how people say it
      if ((saysTo && !inside.length) || hindiTo || nextNumber) good.push(b);
    }
  }
  if (good.length) return { good, answer: true };
  return { good, answer: partly && ends.answer !== false ? null : false }; // null: both ends are there, but nothing says "to"
}

function find(tokens, wanted, field, from = 0, to = tokens.length) {
  for (let i = from; i < to; i++) for (let j = i, said = ''; j < tokens.length && said.length < wanted.length;) {
    said += tokens[j++][field];
    if (said === wanted) return true;
  }
  return false;
}

function unitAt(tokens, i) {
  let longest = '';
  for (const field of ['w', 'l']) for (let j = i, said = ''; j < tokens.length && said.length < LONGEST_UNIT;) {
    said += tokens[j++][field];
    if (unitNames.has(said) && said.length > longest.length) longest = said;
  }
  if (longest.length === 1 && tokens[i + 1]?.spelled) return undefined; // the m in "m c g" is not a metre
  return unitNames.get(longest);
}

function unitAfter(unit, end, tokens) {
  const wanted = tokenize(unit).map((t) => t.l).join(''), name = unitNames.get(wanted) ?? wanted, next = unitAt(tokens, end);
  if (!unitNames.has(wanted)) return find(tokens, wanted, 'l', end, end + 2) || null; // a unit this file does not know
  if (next === name) return true;
  if (next) return next === 'degree' && name.startsWith('°') ? null : false;
  if ([1, 2].some((k) => unitAt(tokens, end + k) === name)) return true;
  if (tokens[end]?.spelled || tokens.some((_, i) => unitAt(tokens, i) === name)) return null;
  return false;
}

const hears = (words, tokens) => ['w', 'l'].some((field) => {
  const said = words.map((t) => t[field]).join('');
  return said !== '' && (find(tokens, said, field) || (/^[a-z]{3,}$/.test(said) && find(tokens, `${said}s`, field)));
});
const almost = (wanted, tokens) => wanted.some((words) => words.length === 1 && words[0].w.length > 4 && tokens.some(({ w }) => near(w, words[0].w)));

const CHECKS = {
  number: ({ value }, heard) => numberIn(value, heard).answer,
  range: ({ from, to }, heard) => findRange(from, to, heard).answer,
  quantity({ value, from, to, unit }, heard) {
    const { good, answer } = from == null ? numberIn(value, heard) : findRange(from, to, heard);
    return answer ? best(good.map((item) => unitAfter(unit, item.end, heard.tokens))) : answer;
  },
  money({ value }, heard) {
    const { tokens, items } = heard;
    const paise = items.slice(1).flatMap((b, i) => {
      const a = items[i], between = tokens.slice(a.end, b.start);
      return between.length < 3 && between.some(({ w }) => RUPEE.has(w)) && PAISE.has(tokens[b.end]?.w) ? [{ ...a, value: a.value + b.value / 100, end: b.end + 1, whole: true, rupees: true }] : [];
    });
    const { good, answer } = findNumber(value, heard, paise);
    if (!answer) return answer;
    return best(good.map((item) => {
      const around = [...tokens.slice(Math.max(0, item.start - 2), item.start), ...tokens.slice(item.end, item.end + 2)];
      if (item.rupees || around.some(({ w }) => RUPEE.has(w))) return true;
      return around.some(({ w }) => OTHER_MONEY.has(w)) ? false : null;
    }));
  },
  time: ({ hour, minute = 0, half }, heard) => timeIn(hour, minute, half?.toLowerCase(), heard),
  date({ day, month, year }, heard) {
    const { tokens, items } = heard, isMonth = ({ w }) => MONTHS.get(w) === month;
    const days = findNumber(day, heard, [], 2).good;
    const named = days.some((d) => [...tokens.slice(Math.max(0, d.start - 3), d.start), ...tokens.slice(d.end, d.end + 3)].some(isMonth));
    const numeric = days.some((d) => items.some((m) => m.value === month && m.start >= d.end && m.start - d.end < 2));
    const dayMonth = named || numeric || (unsureNumber(heard) || (days.length && tokens.some(isMonth)) ? null : false);
    return year ? allOf(dayMonth, best([year, year % 100].map((y) => findNumber(y, heard).answer))) : dayMonth;
  },
  digits: ({ value }, heard) => digitsIn(value, heard),
  word({ any }, { tokens }) {
    const wanted = any.map(tokenize);
    if (wanted.some((words) => hears(words, tokens))) return true;
    if (any.some((word) => MINUS.has(key(word))) && tokens.some(({ w }) => MINUS.has(w))) return true;
    const units = wanted.map((words) => unitNames.get(words.map((t) => t.w).join(''))).filter(Boolean);
    if (tokens.some((_, i) => units.includes(unitAt(tokens, i)))) return true;
    return almost(wanted, tokens) ? null : false;
  },
  absent({ any }, { tokens }) {
    const wanted = any.map(tokenize);
    return wanted.some((words) => hears(words, tokens)) ? false : almost(wanted, tokens) ? null : true;
  },
};

function timesIn({ tokens, items }) {
  const times = [];
  for (const [i, a] of items.entries()) {
    const add = (h, m, end = a.end) => times.push({ h, m, start: a.start, end });
    const before = tokens[a.start - 1]?.w, share = { half: 30, quarter: 15 }[tokens[a.start - 2]?.w];
    if (share && before === 'past') { add(a.value, share); continue; }
    if (share && before === 'to') { add((a.value + 23) % 24, 60 - share); continue; }
    const written = a.text.match(/^(\d?\d)\.?([0-5]\d)$/);
    if (written) add(+written[1], +written[2]);
    if (!Number.isInteger(a.value)) {
      if (!a.text.includes('pointx') && Number.isInteger(a.value * 4)) add(Math.floor(a.value), (a.value % 1) * 60); // साढ़े, सवा, पौने
      continue;
    }
    if (a.value > 24) continue;
    const b = items[i + 1], c = items[i + 2], between = b ? tokens.slice(a.end, b.start) : [];
    const linked = between.length > 0 && between.length < 3 && between.every(({ w }) => JOINS_MINUTES.has(w));
    if (b && (linked || !between.length) && b.value < 60) {
      if (b.text === '0' && c?.start === b.end && oneDigit(c)) add(a.value, c.value, c.end);
      else add(a.value, b.value, b.end);
    }
    if (!linked) add(a.value, 0);
  }
  return times;
}

function partOfDay({ w, l }, h, touching) {
  if (/^[ap]m$/.test(l)) return touching ? l : null; // "at 8 I am leaving"
  if (MORNING.has(w)) return 'am';
  if (EVENING.has(w)) return 'pm';
  if (AFTERNOON.has(w)) return h === 10 || h === 11 ? null : 'pm';
  if (NIGHT.has(w)) return h % 12 > 5 ? 'pm' : 'am';
  return null;
}

function halfNear(time, tokens) {
  if (time.h === 0 || time.h > 12) return { half: time.h > 12 && time.h < 24 ? 'pm' : 'am' };
  const isNumber = (token) => token && (/^\d+$/.test(token.w) || NUMBERS.has(token.w));
  for (const step of [-1, 1]) {
    let shared = false, linked = false, touching = step > 0;
    for (let i = step < 0 ? time.start - 1 : time.end, left = 4; tokens[i] && left > 0; i += step) {
      const token = tokens[i];
      if (OCLOCK.has(token.w) || token.w === 'colonx') continue;
      if (AND.has(token.w)) break;
      if (TO.has(token.w) || token.w === 'dashx') { linked = true; touching = false; continue; }
      if (isNumber(token)) { if (!linked) break; shared = touching = true; continue; }
      const half = partOfDay(token, time.h, touching && step > 0);
      if (half) {
        if (step > 0 && !shared && !/^[ap]m$/.test(token.l) && isNumber(tokens[i + 1])) break; // it belongs to the next time
        return { half, shared };
      }
      touching = false;
      left--;
    }
  }
  return {};
}

function timeIn(hour, minute, half, heard) {
  const { tokens, items } = heard, times = timesIn(heard).filter((t) => t.h % 12 === hour % 12 && t.m === minute);
  if (!times.length) return unsureNumber(heard) ? null : false;
  if (!half) return true;
  return best(times.map((time) => {
    const told = halfNear(time, tokens);
    if (told.half) return told.half === half || (told.shared ? null : false); // "11 to 1 pm" says nothing sure about 11
    if (!tokens.some((token) => partOfDay(token, time.h, false) === half)) return false;
    return items.every((item) => item.start >= time.start && item.end <= time.end) || null; // said elsewhere, fine if this is the only time
  }));
}

function digitsIn(value, heard) {
  const zero = (text) => text.replaceAll('o', '0'), want = zero(value.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const pieces = [];
  for (let i = 0; i < heard.tokens.length;) {
    const item = heard.items.find((n) => n.start === i), token = heard.tokens[i];
    if (item) pieces.push({ text: item.text.replace('.', ''), digit: true });
    else if (!MARKS.has(token.w)) pieces.push({ text: token.l === 'oh' ? '0' : token.spelled ? zero(token.l) : token.l, spelled: token.spelled });
    i = item?.end ?? i + 1;
  }
  let extra = false;
  for (let i = 0; i < pieces.length; i++) for (let j = i, said = ''; j < pieces.length && said.length < want.length;) {
    said += pieces[j++].text;
    if (said !== want) continue;
    const front = pieces.slice(0, i).map((p) => (p.digit ? p.text : ' ')).join('').match(/\d*$/)[0];
    const countryCode = want.length === 10 && front === '91';
    if ((/^\d/.test(want) && front && !countryCode) || (/\d$/.test(want) && pieces[j]?.digit)) extra = true;
    else return true;
  }
  if (extra || unsureNumber(heard)) return null;
  const numbers = pieces.filter((p) => p.digit).map((p) => p.text).join(''), letters = pieces.reduce((n, p) => n + (p.spelled ?? 0), 0);
  // The digits are right and every letter was spelled, so a letter may only be misheard. Fewer letters means one became a word.
  return numbers.includes(want.replace(/\D/g, '')) && letters >= want.replace(/\d/g, '').length ? null : false;
}

export function checkFacts(line, transcripts, lang = line.lang ?? 'en-IN') {
  const hindi = lang.startsWith('hi');
  const heard = transcripts.filter((text) => text?.trim()).map((text) => {
    const tokens = tokenize(text);
    return { text, tokens, items: readNumbers(tokens, hindi), hindi };
  });
  return line.facts.map((fact) => {
    const answers = heard.map((h) => CHECKS[fact.type]?.(fact, h) ?? null), yes = answers.indexOf(true);
    // Without support, the first transcript decides: it writes what was said, the second one is tidied.
    return { key: fact.key, label: fact.label, ok: yes >= 0 ? true : answers[0] ?? null, heard: heard[Math.max(yes, 0)]?.text ?? '' };
  });
}
