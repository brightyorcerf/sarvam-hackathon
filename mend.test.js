import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mend } from './mend.js';

const EN = 'en-IN', HI = 'hi-IN';
const all = (lang, pairs) => { for (const [from, to] of pairs) assert.equal(mend(from, lang).text, to); };

test('mends the six confirmed text bugs the way the person heard them fixed', () => {
  all(EN, [
    ['She needs O- blood now.', 'She needs O negative blood now.'],
    ['Take 5-10 ml twice a day.', 'Take 5 to 10 ml twice a day.'],
    ['Your cab is KA 01 MG 1234.', 'Your cab is KA01MG1234.'],
  ]);
  all(HI, [
    ['दवा 8:30 AM और 8:30 PM पर लें।', 'दवा सुबह 8:30 बजे और रात 8:30 बजे लें।'],
    ['आपका बैलेंस -₹500 है।', 'आपका बैलेंस माइनस ₹500 है।'],
    ['इस कार की कीमत ₹5L है।', 'इस कार की कीमत ₹5 लाख है।'],
  ]);
  assert.deepEqual(mend('Take 5-10 ml.', EN).changes, [{ from: '5-10 ml', to: '5 to 10 ml', rule: 'range' }]);
});

test('covers the general form of each bug', () => {
  all(EN, [
    ['Donors: A-, AB- or B+ blood.', 'Donors: A negative, AB negative or B+ blood.'],
    ['Her type is O-, call now', 'Her type is O negative, call now'],
    ['We need O -ve today', 'We need O negative today'],
    ['Balance: -Rs. 1,250.50', 'Balance: minus Rs. 1,250.50'],
    ['−₹500 is due', 'minus ₹500 is due'],
    ['Wait 10–15 minutes, a 5-10-minute walk', 'Wait 10 to 15 minutes, a 5 to 10-minute walk'],
    ['Give 0.5-1 ml, 5mg-10mg or 2 - 3 tablets', 'Give 0.5 to 1 ml, 5mg to 10mg or 2 to 3 tablets'],
    ['Keep it at 2-8°C, 10-15% off', 'Keep it at 2 to 8°C, 10 to 15% off'],
    ['It costs ₹500-1,000 or ₹500-₹700', 'It costs ₹500 to ₹1,000 or ₹500 to ₹700'],
    ['It costs ₹5-10L or ₹5-10 lakh', 'It costs ₹5 lakh to ₹10 lakh or ₹5 lakh to ₹10 lakh'],
    ['It costs ₹5L-10L', 'It costs ₹5 lakh to ₹10 lakh'],
    ['Open 9-5 PM and 9 AM - 5 PM', 'Open 9 to 5 PM and 9 AM to 5 PM'],
    ['Rs 2.5L and ₹2Cr', 'Rs 2.5 lakh and ₹2 crore'],
    ['Cab MH-12-KM-4500', 'Cab MH12KM4500'],
  ]);
  all(HI, [
    ['आपका ब्लड ग्रुप O- है।', 'आपका ब्लड ग्रुप O नेगेटिव है।'],
    ['5-10 मिली लें, 10-15 दिन तक', '5 से 10 मिली लें, 10 से 15 दिन तक'],
    ['फ्लाइट 5 p.m. की है', 'फ्लाइट शाम 5 बजे की है'],
    ['12 AM, 12 PM, 2 AM, 3:15 pm', 'रात 12 बजे, दोपहर 12 बजे, रात 2 बजे, दोपहर 3:15 बजे'],
    ['सुबह 8:30 AM बजे', 'सुबह 8:30 बजे'],
    ['दुकान 9 AM-5 PM, क्लास 5-7 PM, लंच 11-1 PM', 'दुकान सुबह 9 बजे से शाम 5 बजे, क्लास शाम 5 से 7 बजे, लंच सुबह 11 से दोपहर 1 बजे'],
    ['गाड़ी MH 12 AM 4500 है', 'गाड़ी MH12AM4500 है'],
  ]);
});

test('leaves everything else exactly as it was', () => {
  const same = [
    'Call 98765-43210 or +91-98765-43210 or 1800-425-3800 or 022-2345-6789.',
    'Meet on 5-10-2026, 2026-10-05, 5/10/2026 or 5-10 May.', 'The 2026-27 budget, 2026-27 साल', 'यह बजट 2026-27 का है।',
    'India won 3-2, then lost 6-4, 6-7.', 'We won 3-1 in 90 minutes.', 'यह दवा 1-0-1 लेनी है।', 'Open 24-7', 'See pages 5-10.', 'Flat 12-4, Sector 5-10',
    'a well-known co-op, a T-shirt, an X-ray, an O-ring and an A-level', 'A Covid-19 test in 2-in-1 packs', 'Vitamin B-12 and B12-15 mg',
    'She got an A- in maths and a B+ in art.', 'An O+ grade', 'She needs O+ blood, or O+ve blood, or B +ve blood', 'ब्लड ग्रुप O+ है', 'Plan A - blood tests, plan B - scans',
    'It is -5°C, down -2.5%, code X-500, SKU AB-1234', 'Lunch - ₹500', 'Balance ₹-500', 'Items -500', '₹500 -₹200 cashback',
    'Tank of 5L, a 5 L can, ₹12 LPA, ₹45 lakh, ₹15K', 'BP is 120/80, take 1/2 tablet', 'Rs. 8500/- only', 'Order KA-1234, ref MG 1234 KA',
    'DL 3C AB 0786', 'KA01MG1234', 'Open x.com/5-10ml', 'Type <whisper>Yes.', 'नहीं।', 'Take 10-5 ml', '', 'Room 10 AM/PM',
  ];
  for (const lang of [EN, HI]) for (const text of same) assert.deepEqual(mend(text, lang), { text, changes: [] });
  assert.equal(mend('Your flight is at 5:30 PM.', EN).text, 'Your flight is at 5:30 PM.'); // English says PM correctly
  assert.equal(mend('1080 AM रेडियो, 13:30 PM', HI).text, '1080 AM रेडियो, 13:30 PM');
});

test('a mended line is not changed again', () => {
  for (const [text, lang] of [['Take 5-10 ml of A- blood at 9-5 PM for ₹5-10L', EN], ['दवा 9 AM-5 PM, -₹5L, KA 01 MG 1234, 2-3 गोली', HI]]) {
    const once = mend(text, lang).text;
    assert.notEqual(once, text);
    assert.deepEqual(mend(once, lang), { text: once, changes: [] });
  }
});
