import test from 'node:test'
import assert from 'node:assert/strict'
import { Spring, elbow, pieces } from './motion.js'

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
