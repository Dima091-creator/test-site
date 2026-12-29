// Проверка базы вопросов. Запуск: node tools/validate.mjs
import { readFileSync, readdirSync } from 'node:fs';
const expected = { 'physics-1': 300, 'academic-writing': 198 };
let errors = 0;
const fail = (m) => { errors++; console.error('ОШИБКА:', m); };
const names = readdirSync(new URL('../data/', import.meta.url)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
for (const name of names) {
  const count = expected[name];
  const s = JSON.parse(readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8'));
  if (count && s.questions.length !== count) fail(`${name}: ${s.questions.length} вопросов вместо ${count}`);
  const ids = new Set(), sections = new Set(s.sections.map((x) => x.id));
  for (const q of s.questions) {
    if (ids.has(q.id)) fail(`повтор id ${q.id}`);
    ids.add(q.id);
    if (!sections.has(q.section)) fail(`${q.id}: неизвестный раздел`);
    if (q.options.map((o) => o.key).join('') !== 'ABCD') fail(`${q.id}: нужны варианты A-D`);
    if (!q.options.some((o) => o.key === q.answer)) fail(`${q.id}: нет ответа`);
    for (const l of s.languages) {
      if (q.solution && !q.solution[l]?.trim()) fail(`${q.id}: нет решения (${l})`);
      if (!q.question[l]?.trim()) fail(`${q.id}: нет текста (${l})`);
      const t = q.options.map((o) => o.text[l]?.trim());
      if (t.some((x) => !x)) fail(`${q.id}: пустой вариант (${l})`);
      const right = q.options.find((o) => o.key === q.answer)?.text[l]?.trim();
      if (t.filter((x) => x === right).length > 1) fail(`${q.id}: верный вариант повторяется (${l})`);
      else if (new Set(t).size !== 4) console.warn(`Внимание: ${q.id}: повторяются неверные варианты (${l})`);
    }
  }
  console.log(`${name}: ${s.questions.length} вопросов`);
}
console.log(errors ? `Ошибок: ${errors}` : 'База в порядке');
process.exit(errors ? 1 : 0);
