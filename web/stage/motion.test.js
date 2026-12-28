import test from 'node:test'
import assert from 'node:assert/strict'
import { Spring, elbow, pieces, measure, saying, money, Crawl } from './motion.js'

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

test('a spring overshoots, then settles, and survives a long frame', () => {
  const s = new Spring(0, 3, 0.3); s.to = 1
  let top = 0
  for (let i = 0; i < 600; i++) top = Math.max(top, s.step(1 / 120))
  assert.ok(top > 1.1)
  assert.ok(Math.abs(s.x - 1) < 1e-3)
  for (let i = 0; i < 100; i++) s.step(0.1)
  assert.ok(Math.abs(s.x - 1) < 1e-2)
})

test('an arm keeps its bone lengths, even out of reach or folded flat', () => {
  for (const h of [[0.3, -0.2, 0.1], [5, 5, 5], [0, 0, 0], [0, -0.5, 0]]) {
    const s = [0, 0, 0], e = elbow(s, h, 0.3, 0.28, [0, -1, 0])
    assert.ok(Math.abs(dist(s, e) - 0.3) < 1e-3, `upper ${h}`)
    assert.ok(Math.abs(dist(e, h) - 0.28) < 1e-3, `lower ${h}`)
  }
})

test('a line is cut into cards that fall away until the last text is left', () => {
  const at = (texts, turn) => pieces(texts).filter(p => p.from <= turn && turn <= p.until).map(p => p.text).join('|')
  const dose = ['Take 5-10 ml twice a day.', 'Take 5-10 ml', '5-10 ml', '5-10']
  assert.deepEqual([0, 1, 2, 3].map(k => at(dose, k)), ['Take|5-10|ml|twice|a|day.', 'Take|5-10|ml', '5-10|ml', '5-10'])
  assert.equal(pieces(['Take a pill', 'a']).findIndex(p => p.until === 1), 1) // the word, not the letter in Take
  assert.equal(at(['one two three', 'one three'], 1), 'one|three') // a word lost from the middle
  const debt = pieces(['आपका बैलेंस -₹500 है।', '-₹500', '-'])
  assert.deepEqual(debt.map(p => [p.text, p.until, p.glued]), [['आपका', 0, false], ['बैलेंस', 0, false], ['-', 2, false], ['₹500', 1, true], ['है।', 0, false]])
  assert.equal(at(['5-10', 'five'], 1), 'five') // not in the line: new cards
  assert.equal(at(['लें, खाने के बाद।', 'लें खाने'], 0), 'लें|खाने|के|बाद।') // no card for a lone comma
  assert.deepEqual(pieces([]), [])
})

test('an answer is low, right or high, and never off the scale', () => {
  const pour = amount => measure({ kind: 'pour', amount, low: 5, high: 10 })
  assert.deepEqual([null, NaN, 0, 5, 10, 50].map(a => pour(a).at), ['none', 'none', 'low', 'right', 'right', 'high'])
  assert.ok(pour(11).over < pour(50).over && pour(50).over < pour(510).over)
  assert.equal(pour(9999999).over, 1)
  assert.deepEqual([349, 350, 351, 1070, 9999999].map(amount => measure({ kind: 'board', amount, low: 350, high: 350 }).at), ['low', 'right', 'high', 'high', 'high'])
})

test('answers are written the way people write them', () => {
  assert.deepEqual([[350, 'clock'], [1070, 'clock'], [0, 'clock'], [250000, 'rupees'], [2.5, 'rupees'], [1, 'days'], [3045, 'minutes'], [510, 'ml'], [null, 'ml']].map(a => saying(...a)),
    ['5:50 AM', '5:50 PM', '12:00 AM', '₹2,50,000', '₹2.5', '1 day', '3,045 minutes', '510 ml', 'Not sure'])
  assert.deepEqual([2.5, 1000, 250000].map(money).map(m => [m.coins, m.piece, m.notes, m.bundles]), [[2, 0.5, 0, 0], [0, 0, 10, 0], [0, 0, 0, 5]])
})

test('a crawling machine loses the detail first, then the 3D, and one slow second costs nothing', () => {
  const run = (c, fps, sec) => { let cut = 0; for (let i = 0; i < fps * sec; i++) cut += c.frame(1000 / fps); return cut }
  const slow = new Crawl(); assert.equal(run(slow, 8, 4.3), 1); assert.equal(slow.struggling, false); run(slow, 8, 5); assert.equal(slow.struggling, true)
  const saved = new Crawl(); run(saved, 10, 5); run(saved, 30, 60); assert.equal(saved.bare, true); assert.equal(saved.struggling, false)
  const blip = new Crawl(); run(blip, 60, 3); run(blip, 5, 1); assert.equal(run(blip, 60, 20), 0); assert.equal(blip.bare, false)
})
