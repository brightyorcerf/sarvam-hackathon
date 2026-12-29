// Rewrites the pieces of a line that the voice is known to get wrong. Every rule comes from a bug a person confirmed by ear.
const NOT_IN_WORD = '(?<![\\p{L}\\p{M}\\p{N}])', WORD_ENDS = '(?![\\p{L}\\p{M}\\p{N}])';
const DASH = '[-\u2010-\u2015\u2212]', MONEY = '(?:₹|Rs\\.?|INR|\\$|€|£)';
const NUM = '(?:0|[1-9]\\d*(?:,\\d{2,3})*)(?:\\.\\d+)?', HOUR = '(?:0?[1-9]|1[0-2])(?:[:.][0-5]\\d)?', HALF = '([ap])\\.?m(?:\\.|\\b)';
const SCALE = 'lakhs?|crores?|thousand|million|cr|k|l|लाख|करोड़|करोड़|हज़ार|हज़ार|हजार';
const UNIT = `${SCALE}|%|percent|°\\s?[CF]|degrees?|ml|mg|mcg|µg|μg|kg|kgs|gm|g|litres?|liters?|cm|mm|m|km|km/h|kmph|ft|feet|inch(?:es)?|met(?:re|er)s?|kilomet(?:re|er)s?|kilos?|(?:milli|micro|kilo)?grams?|millilit(?:re|er)s?`
  + '|sec(?:ond)?s?|min(?:ute)?s?|hrs?|hours?|days?|nights?|weeks?|months?|years?|times|tablets?|pills?|capsules?|drops?|puffs?|doses?|(?:tea|table)?spoons?|tsp|tbsp|people|rupees?|units?'
  + '|प्रतिशत|फ़ीसदी|फीसदी|डिग्री|मिलीलीटर|मिली|एमएल|एमजी|मिलीग्राम|माइक्रोग्राम|ग्राम|किलोग्राम|किलोमीटर|किलो|किमी|मीटर|सेंटीमीटर|लीटर|फुट|फ़ुट|इंच|सेकंड|मिनट|घंटे|घंटों|दिन|दिनों|रात|हफ़्ते|हफ्ते|सप्ताह|महीने|महीनों|साल|सालों|वर्ष|बार'
  + '|गोली|गोलियाँ|गोलियां|टैबलेट|कैप्सूल|बूँद|बूंद|बूँदें|बूंदें|चम्मच|खुराक|यूनिट|लोग|लोगों|रुपये|रुपए|रुपयों';
const PLATE_STATES = 'AN|AP|AR|AS|BR|CG|CH|DD|DL|DN|GA|GJ|HP|HR|JH|JK|KA|KL|LA|LD|MH|ML|MN|MP|MZ|NL|OD|PB|PY|RJ|SK|TN|TR|TS|TG|UK|UP|WB';
const ABOUT_BLOOD = /blood|donor|plasma|platelet|transfusion|ब्लड|रक्त|ख़ून|ख़ून|खून|डोनर|प्लाज़्मा/i;
const PART = '(?:सुबह|सवेरे|दोपहर|शाम|रात)';

const rx = (source, flags = 'giu') => new RegExp(source, flags);
const amount = (n) => +n.replaceAll(',', '');
const partOfDay = (time, half) => {
  const hour = parseInt(time, 10) % 12;
  if (half === 'a') return hour < 4 ? 'रात' : 'सुबह';
  return hour < 4 ? 'दोपहर' : hour < 8 ? 'शाम' : 'रात';
};
const clock = (time) => time.replace('.', ':');

// Order matters: plates go first, or the "12 AM" in "MH 12 AM 4500" looks like a time.
const RULES = [
  ['plate', rx(`${NOT_IN_WORD}(${PLATE_STATES})[ -]?(\\d{1,2})[ -]?([A-Z]{1,3})[ -]?(\\d{4})${WORD_ENDS}`, 'gu'), () => (_, ...m) => m.slice(0, 4).join('')],
  ['blood group', rx(`${NOT_IN_WORD}(?<!${DASH})(AB|A|B|O|एबी|ए|बी|ओ)(?:${DASH}|\\s?${DASH}(ve))(?![\\p{L}\\p{M}\\p{N}+-])`, 'gu'), (hindi, text) => (all, group, ve) => {
    if (!ve && !ABOUT_BLOOD.test(text) && !/^(O|AB)$/.test(group)) return all; // "A-" is also a school grade
    return `${group} ${hindi ? 'नेगेटिव' : 'negative'}`;
  }],
  ['minus before money', rx(`(?<![\\p{L}\\p{M}\\p{N}₹$€£.%)]|\\d\\s)${DASH}(?=${MONEY}\\s?\\d)`), (hindi) => () => (hindi ? 'माइनस ' : 'minus ')],
  ['AM and PM', rx(`(?<![\\p{L}\\p{M}\\p{N}:.,/-])(?:(${PART})\\s+)?(?:(${HOUR})(?:\\s?${HALF})?\\s?${DASH}\\s?)?(${HOUR})\\s?${HALF}(?![\\p{L}\\p{M}\\p{N}/])(?:\\s*बजे${WORD_ENDS})?(?:\\s+पर${WORD_ENDS})?`),
    (hindi) => (all, part, from, fromHalf, to, half) => {
      if (!hindi) return all;
      half = half.toLowerCase();
      const end = partOfDay(to, half);
      if (!from) return `${part ?? end} ${clock(to)} बजे`;
      const turns = parseInt(from, 10) % 12 > parseInt(to, 10) % 12; // "11-1 PM" starts before noon
      const start = part ?? partOfDay(from, fromHalf?.toLowerCase() ?? (turns ? (half === 'a' ? 'p' : 'a') : half));
      return `${start} ${clock(from)}${fromHalf ? ' बजे' : ''} से ${start === end ? '' : `${end} `}${clock(to)} बजे`;
    }],
  ['clock range', rx(`(?<![\\p{L}\\p{M}\\p{N}:.,/-])(${HOUR}(?:\\s?[ap]\\.?m\\.?)?)\\s?${DASH}\\s?(${HOUR}\\s?(?:[ap]\\.?m${WORD_ENDS}|बजे${WORD_ENDS}))`), (hindi) => (_, from, to) => `${from} ${hindi ? 'से' : 'to'} ${to}`],
  ['range', rx(`(?<![₹$€£\\p{L}\\p{M}\\p{N}:.,/+]|${DASH})(${MONEY}\\s?)?(${NUM})(?:\\s?(${UNIT}))?\\s?${DASH}\\s?(${MONEY}\\s?)?(${NUM})(?![\\d,.:/]*\\d)(?:([\\s-]?)(${UNIT})${WORD_ENDS})?(?!${DASH}\\d)`),
    (hindi) => (all, money, from, fromUnit, money2, to, gap, unit) => {
      if (!money && !unit) return all; // could be a score, a phone number or a date
      const [a, b] = [from, to].map(amount), scaled = rx(`^(?:${SCALE})$`).test(unit ?? '');
      if (!(a < b) && (!fromUnit || fromUnit === unit)) return all; // "2026-27" is not a range of amounts
      const word = hindi ? 'से' : 'to', tail = unit ? `${gap}${unit}` : '';
      if (!money) return `${from}${fromUnit ? all.slice(from.length).match(rx(`^\\s?(?:${UNIT})(?=\\s?${DASH})`))[0] : ''} ${word} ${to}${tail}`;
      // "₹5 to 10 lakh" could be heard as five rupees, so both ends get the scale.
      return `${money}${from}${fromUnit ?? (scaled ? tail : '')} ${word} ${money2 ?? money}${to}${tail}`;
    }],
  ['lakh and crore', rx(`(${NOT_IN_WORD}(?:₹|Rs\\.?|INR)\\s?${NUM})\\s?(L|Cr)${WORD_ENDS}`), (hindi) => (_, money, scale) => `${money} ${/l/i.test(scale) ? (hindi ? 'लाख' : 'lakh') : (hindi ? 'करोड़' : 'crore')}`],
];

export function mend(text, lang = 'en-IN') {
  const changes = [];
  for (const [rule, pattern, how] of RULES) {
    const fix = how(lang.startsWith('hi'), text);
    text = text.replace(pattern, (...match) => {
      const to = fix(...match);
      if (to !== match[0]) changes.push({ from: match[0], to, rule });
      return to;
    });
  }
  return { text, changes };
}
