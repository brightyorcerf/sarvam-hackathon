import test from 'node:test'
import assert from 'node:assert/strict'
import { Spring, elbow } from './motion.js'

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
