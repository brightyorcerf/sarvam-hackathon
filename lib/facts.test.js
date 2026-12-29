import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkFacts } from './facts.js';

const EN = 'en-IN', HI = 'hi-IN';
const ok = (fact, heard, lang = EN) => checkFacts({ facts: [{ key: 'k', label: 'l', ...fact }] }, [heard].flat(), lang)[0].ok;
const run = (rows) => { for (const [fact, heard, want, lang] of rows) assert.equal(ok(fact, heard, lang ?? (/[\u0900-\u097f]/.test(heard) ? HI : EN)), want, `${JSON.stringify(fact)} heard as "${heard}"`); };
const number = (value) => ({ type: 'number', value }), money = (value) => ({ type: 'money', value, currency: 'INR' });
const range = (from, to) => ({ type: 'range', from, to }), amount = (value, unit) => ({ type: 'quantity', value, unit }), dose = (from, to, unit) => ({ type: 'quantity', from, to, unit });
const time = (hour, minute) => ({ type: 'time', hour, minute, half: hour < 12 ? 'am' : 'pm' }), date = (day, month, year) => ({ type: 'date', day, month, year });
const digits = (value) => ({ type: 'digits', value }), word = (...any) => ({ type: 'word', any }), absent = (...any) => ({ type: 'absent', any });

test('real transcripts: catches the six bugs a person confirmed, and passes their fixed versions', () => {
  run([
    [word('negative', 'नेगेटिव'), ['She needs O blood now.', 'She needs O blood now.'], false],
    [word('negative', 'नेगेटिव'), ['She needs O negative blood now.'], true],
    [time(8, 30), ['दवा आठ बजकर तीस मिनट और आठ बजकर तीस मिनट पर लें।', 'दवा 8:30 और 8:30 पर लें।'], false],
    [time(20, 30), ['दवा आठ बजकर तीस मिनट और आठ बजकर तीस मिनट पर लें।', 'दवा 8:30 मिनट और 8:30 मिनट पर लें।'], false],
    [time(8, 30), ['दवा सुबह आठ बजकर तीस मिनट और रात आठ बजकर तीस मिनट लें।'], true],
    [time(20, 30), ['दवा सुबह आठ बजकर तीस मिनट और रात आठ बजकर तीस मिनट लें।'], true],
    [money(-500), ['आपका बैलेंस पाँच सौ रुपये है।', 'आपका बैलेंस ₹500 है।'], false],
    [money(-500), ['आपका बैलेंस माइनस पाँच सौ रुपये है।'], true],
    [dose(5, 10, 'ml'), ['Take five one zero m l twice a day', 'Take 510 ml twice a day.'], false],
    [dose(5, 10, 'ml'), ['Take five to ten milliliter twice a day.', 'Take 5 to 10 milliliter twice a day.'], true],
    [money(500000), ['इस कार की कीमत पाँच रुपये एल है।', 'इस कार की कीमत ₹5 एल है।'], false],
    [money(500000), ['इस कार की कीमत पाँच लाख रुपये है।'], true],
    [digits('KA01MG1234'), ['Your cab is K A one milligram one two three four', 'Your cab is K A, 1 milligram, 1 2 3 4.'], false],
    [absent('milligram'), ['Your cab is K A one milligram one two three four'], false],
    [digits('KA01MG1234'), ['Your cab is K A zero one M G one two three four'], true],
    [absent('milligram', 'मिलीग्राम'), ['Your cab is K A zero one M G one two three four'], true],
  ]);
});

test('amounts and signs', () => {
  run([
    [money(1000), 'Pay one thousand rupees', true], [money(1000), 'Pay one hundred rupees', false], [money(1000), '₹1,000', true],
    [money(17500000), 'एक करोड़ पचहत्तर लाख रुपये', true], [money(17500000), 'one point seven five crore rupees', true], [money(17500000), '1.75 करोड़ रुपये', true], [money(17500000), 'पौने दो करोड़ रुपये', true],
    [money(150000), 'डेढ़ लाख रुपये', true], [money(250), 'ढाई सौ रुपये', true], [money(5500), 'साढ़े पाँच हज़ार रुपये', true], [money(125000), 'सवा लाख रुपये', true],
    [money(99.5), 'ninety nine rupees and fifty paise', true], [money(500), 'five hundred dollars', false], [money(500), 'five hundred', null], [money(500), 'minus five hundred rupees', false],
    [number(-2.5), 'minus two point five', true], [number(-2.5), 'माइनस दो पॉइंट पाँच', true], [number(-2.5), 'माइनस दो दशमलव पाँच', true], [number(-2.5), 'two point five', false], [number(2.5), 'two and a half', true],
    [number(2), 'five and two thousand ten thousand', false], [number(100), 'between one hundred and two hundred', true], [number(200), 'between one hundred and two hundred', true], [number(600), 'पाँच सौ छह सौ', true],
    [number(510), 'five one zero', true], [number(5), 'five one zero', null], [number(500), 'paanch sau log', true, HI], [number(47), 'सैंतालिस लोग', null],
    [number(21), 'वह इक्कीसवें स्थान पर आया', true], [number(31), 'the thirtyfirst floor', true], [number(22), 'the twentysecond floor', true], [number(40), 'the fortieth floor', true], [number(30), 'the thirtyfirst floor', false],
  ]);
});

test('units', () => {
  run([
    [amount(5, 'mg'), 'five milligrams', true], [amount(5, 'mg'), 'five micrograms', false], [amount(5, 'mg'), 'पाँच एमजी', true], [amount(5, 'mg'), 'five twice a day', false], [amount(5, 'mg'), 'five grams', false],
    [amount(25, 'mcg'), 'पच्चीस एम सी जी', true], [amount(25, 'mcg'), 'पच्चीस एम सी एफ', null], [amount(110, 'mg/dL'), 'one hundred and ten milligrams per deciliter', true], [amount(110, 'mg/dL'), '110 mg/dL', true], [amount(110, 'mg/dL'), '110 milligrams', false],
    [amount(60, 'km/h'), 'sixty kilometers per hour', true], [amount(60, 'km/h'), 'साठ किलोमीटर प्रति घंटा', true], [amount(60, 'km'), '60 km/h', false], [amount(-5, '°C'), 'minus five degrees Celsius', true], [amount(-5, '°C'), 'minus five degrees Fahrenheit', false], [amount(-5, '°C'), 'minus five degrees', null],
    [amount(8.75, '%'), 'आठ दशमलव सात पाँच प्रतिशत', true], [amount(2, 'l'), 'दो लीटर पानी', true], [amount(2, 'kg'), 'दो किलो', true], [amount(0.5, 'tablet'), 'half a tablet', true], [amount(0.5, 'tablet'), 'one by two tablet', null], [amount(0.5, 'g'), 'zero point five grams', true],
  ]);
});

test('ranges', () => {
  run([
    [range(5, 10), 'five to ten', true], [range(5, 10), 'पाँच से दस', true], [range(5, 10), 'between five and ten', true], [range(5, 10), 'five and ten', null], [range(5, 10), 'पाँच दस मिनट', null], [range(5, 10), 'five to twenty', false], [range(5, 10), 'fifty ten', false],
    [range(2, 3), 'दो तीन गोली', true], [range(2, 3), 'twenty three tablets', false], [range(500000, 1000000), 'पाँच से दस लाख रुपये', true], [range(2026, 27), 'दो हज़ार छब्बीस टू दो हज़ार सत्ताईस', true], [dose(5, 10, 'kg'), '5 kg to 10 kg', true], [dose(5, 10, 'ml'), 'five to ten milligrams', false],
  ]);
});

test('times and dates', () => {
  run([
    [time(17, 30), 'at five thirty p.m.', true], [time(17, 30), 'at five thirty a.m.', false], [time(17, 30), 'at seventeen thirty', true], [time(17, 30), 'at 17:30 hours', true], [time(17, 30), 'at half past five in the evening', true], [time(17, 30), 'at five thirty', false], [time(17, 30), 'शाम साढ़े पाँच बजे', true], [time(17, 30), 'सत्रह बजकर तीस मिनट', true],
    [time(18, 5), 'at eighteen o five', true], [time(18, 5), 'at eighteen fifty', false], [time(8, 0), 'at 8 I am leaving', false], [time(8, 0), 'tomorrow morning the bus is at eight', true], [time(0, 15), 'रात बारह बजकर पंद्रह मिनट', true], [time(12, 0), 'दोपहर बारह बजे', true], [time(21, 0), 'नौ बजे पीएम', true],
    [time(17, 0), 'शाम पाँच से सात बजे', true], [time(19, 0), 'शाम पाँच से सात बजे', true], [time(9, 0), '9 am to 5 pm', true], [time(17, 0), '9 am to 5 pm', true], [time(8, 0), 'सुबह आठ बजे, रात नौ बजे', true], [time(8, 0), 'रात आठ बजे', false],
    [date(3, 11, 2026), 'on the third of November twenty twenty six', true], [date(3, 11, 2026), 'November 3rd, 2026', true], [date(3, 11, 2026), 'तीन नवंबर दो हज़ार छब्बीस', true], [date(3, 11, 2026), 'three November twenty twenty five', false], [date(3, 11), 'thirteen November', false], [date(5, 10, 2026), 'five ten twenty twenty six', true], [date(5, 10), '5 दिसंबर', false],
    [date(31, 12), 'on the thirtyfirst of December', true], [date(22, 5), 'May twentysecond', true], [date(31, 12), 'on the thirtieth of December', false],
  ]);
});

test('codes, read singly or in groups', () => {
  run([
    [digits('MH16AB4500'), 'M H one six A B four five zero zero', true], [digits('MH16AB4500'), 'एम एच सोलह ए बी पैंतालीस सौ', true], [digits('MH16AB4500'), 'MH 16 AB 4500', true], [digits('MH16AB4500'), 'M H sixteen A B five four zero zero', false], [digits('MH16AB4500'), 'M H sixteen A P four five zero zero', null],
    [digits('9876543210'), 'ninety eight seventy six five four three two one zero', true], [digits('9876543210'), 'नौ आठ सात छह पाँच चार तीन दो एक', false], [digits('0070'), 'double zero seven zero', true], [digits('0070'), 'seventy', false], [digits('0070'), 'zero zero zero seven zero', null],
  ]);
});

test('words, silence and what decides between two transcripts', () => {
  run([
    [word('नहीं'), 'यह दवा ज़हरीली है', false], [word('नेगेटिव'), 'ओ निगेटिव खून', null], [word('KYC'), 'आपका के वाई सी बाकी है', true], [word('minus', 'माइनस'), 'It is -5 today', true], [absent('milligram'), 'two milligrams', false],
    [word('yes'), '', null], [absent('x-ray'), '', null], [{ type: 'mystery' }, 'anything', null],
  ]);
  assert.equal(ok(number(47), ['सैंतालिस लोग', '47 लोग'], HI), true);
  const line = { lang: HI, facts: [{ key: 'a', label: '-₹500', ...money(-500) }] };
  assert.deepEqual(checkFacts(line, ['पाँच सौ रुपये', '₹500']), [{ key: 'a', label: '-₹500', ok: false, heard: 'पाँच सौ रुपये' }]);
});

test('"at night" is not a misheard eight', () => {
  const line = { facts: [{ key: 'amount', label: '50 mg', type: 'quantity', value: 50, unit: 'mg' }] };
  assert.equal(checkFacts(line, ['Take fifteen mg at night.'], 'en-IN')[0].ok, false);
});
