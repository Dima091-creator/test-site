// Логика без интерфейса: выбор вопросов, проверка, статистика. Проверяется в tests/.
(function (root) {
  'use strict';
  function shuffle(list, rnd = Math.random) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  // Сначала вопросы, которые встречались реже: новый тест не повторяет прошлый, пока есть невиданные.
  function pick(pool, count, stats, rnd = Math.random) {
    const seen = (q) => (stats[q.id] ? stats[q.id].seen : 0);
    const chosen = shuffle(pool, rnd).sort((a, b) => seen(a) - seen(b)).slice(0, count);
    return shuffle(chosen, rnd).map((q) => ({
      id: q.id,
      order: (q.shuffle === false ? ['A', 'B', 'C', 'D'] : shuffle(['A', 'B', 'C', 'D'], rnd)).join(''),
      a: null,
    }));
  }
  // Ошибка уходит из списка после двух верных ответов подряд.
  function record(stats, id, right) {
    const s = stats[id] || (stats[id] = { seen: 0, streak: 0, known: false, mistake: false });
    s.seen++;
    s.known = right;
    if (right) { s.streak++; if (s.streak >= 2) s.mistake = false; }
    else { s.streak = 0; s.mistake = true; }
    return s;
  }
  function score(items, byId) {
    const right = items.filter((x) => x.a && x.a === byId[x.id].answer).length;
    return { right, total: items.length, empty: items.filter((x) => !x.a).length, percent: items.length ? Math.round((right / items.length) * 100) : 0 };
  }
  function escapeHtml(t) {
    return String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // ^{...} и _{...} превращаются в индексы, остальной текст экранируется.
  function format(t) {
    return escapeHtml(t).replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>').replace(/_\{([^}]*)\}/g, '<sub>$1</sub>').replace(/\n/g, '<br>');
  }
  const api = { shuffle, pick, record, score, escapeHtml, format };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Logic = api;
})(typeof window !== 'undefined' ? window : globalThis);
