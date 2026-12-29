// Собирает data/*.json в data/bundle.js, который загружает сайт.
// Запуск после любой правки базы: node tools/build.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
execFileSync(process.execPath, [fileURLToPath(new URL('./validate.mjs', import.meta.url))], { stdio: 'inherit' });
const dir = new URL('../data/', import.meta.url);
const list = readdirSync(dir).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8')))
  .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
writeFileSync(new URL('bundle.js', dir), `// Файл создан автоматически: node tools/build.mjs\nwindow.SUBJECTS = ${JSON.stringify(list)};\n`);
console.log(`Готово: data/bundle.js, предметов: ${list.length}`);
