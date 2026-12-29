// Запуск: node --test tests/logic.test.cjs
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const L = require('../js/logic.js');
const load = (n) => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', n + '.json'), 'utf8')).questions;
const phys = load('physics-1'), acad = load('academic-writing');
test('шесть тестов по 50 охватывают все 300 вопросов без повторов', () => {
  const stats = {}, seen = new Set();
  for (let i = 0; i < 6; i++) for (const x of L.pick(phys, 50, stats)) { assert(!seen.has(x.id)); seen.add(x.id); L.record(stats, x.id, true); }
  assert.equal(seen.size, 300);
});
test('shuffle: false сохраняет порядок вариантов', () => {
  const lock = new Set(acad.filter((q) => !q.shuffle).map((q) => q.id));
  for (const x of L.pick(acad, 198, {})) { assert.equal([...x.order].sort().join(''), 'ABCD'); if (lock.has(x.id)) assert.equal(x.order, 'ABCD'); }
});
test('ошибка уходит после двух верных подряд', () => {
  const s = {}; L.record(s, 'a', false); L.record(s, 'a', true); assert(s.a.mistake);
  L.record(s, 'a', false); L.record(s, 'a', true); L.record(s, 'a', true); assert(!s.a.mistake);
});
test('подсчёт результата', () => {
  const by = { a: { answer: 'A' }, b: { answer: 'B' }, c: { answer: 'C' } };
  assert.deepEqual(L.score([{ id: 'a', a: 'A' }, { id: 'b', a: 'C' }, { id: 'c', a: null }], by), { right: 1, total: 3, empty: 1, percent: 33 });
});
test('индексы и экранирование', () => {
  assert.equal(L.format('B^{2}/μ_{0} <b>\nx'), 'B<sup>2</sup>/μ<sub>0</sub> &lt;b&gt;<br>x');
});
