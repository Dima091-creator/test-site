(function () {
  'use strict';
  const L = window.Logic, F = L.format, E = L.escapeHtml;
  const SUBJECTS = window.SUBJECTS || [];
  const Q = {}, SUBJ = {};
  SUBJECTS.forEach((s) => { SUBJ[s.id] = s; s.questions.forEach((q) => { Q[q.id] = q; }); });
  const KEY = 'test-prep.v1';
  const app = document.getElementById('app'), dlg = document.getElementById('dlg');
  let db = { ui: 'ru', theme: null, size: 0, stats: {}, best: {}, cfg: {}, run: null };
  try { db = Object.assign(db, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* хранилище недоступно */ }
  if (db.run && (!SUBJ[db.run.subject] || db.run.items.some((x) => !Q[x.id]))) db.run = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* хранилище недоступно */ } };
  const t = () => window.I18N[db.ui];
  const title = (o) => E(o.title[db.ui] || o.title.uz);
  const tx = (o, lang) => F(o[lang] || o.uz || o.ru);
  const go = (h) => { if (location.hash === h) render(); else location.hash = h; };
  const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const pressed = (v) => `aria-pressed="${!!v}"`;
  let reviewAll = false, timeUp = false, listState = { q: '', sec: '', n: 40 };

  function ask(text, yes) {
    dlg.querySelector('p').textContent = text;
    const [y, n] = dlg.querySelectorAll('button');
    y.textContent = yes; n.textContent = t().cancel;
    return new Promise((res) => {
      const done = (v) => { y.onclick = n.onclick = dlg.oncancel = null; dlg.close(); res(v); };
      y.onclick = () => done(true); n.onclick = () => done(false);
      dlg.oncancel = (e) => { e.preventDefault(); done(false); };
      dlg.showModal();
    });
  }
  function counts(s) {
    let k = 0, m = 0;
    s.questions.forEach((q) => { const x = db.stats[q.id]; if (x) { if (x.mistake) m++; else if (x.known) k++; } });
    return { k, m, u: s.questions.length - k - m };
  }
  const ICONS = {
    atom: '<g fill="none" stroke="#2c63c9" stroke-width="3"><ellipse cx="32" cy="32" rx="28" ry="11"/><ellipse cx="32" cy="32" rx="28" ry="11" transform="rotate(60 32 32)"/><ellipse cx="32" cy="32" rx="28" ry="11" transform="rotate(120 32 32)"/></g><circle cx="32" cy="32" r="5" fill="#e5484d"/>',
    document: '<path d="M12 5h28l12 12v42H12z" fill="#dcf5e5" stroke="#1e8059" stroke-width="3" stroke-linejoin="round"/><path d="M40 5v12h12M20 28h24M20 37h24M20 46h14" fill="none" stroke="#1e8059" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    book: '<path d="M32 14C24 8 14 8 6 10v42c8-2 18-2 26 4 8-6 18-6 26-4V10c-8-2-18-2-26 4zM32 14v42" fill="#fff3c4" stroke="#1c2b4a" stroke-width="3" stroke-linejoin="round"/>',
  };
  const BACK = '<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const icon = (s) => `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[s.icon] || ICONS.book}</svg>`;
  const active = () => db.run && !db.run.end;

  /* ---------- главная ---------- */
  function home() {
    const T = t();
    let h = `<h1>${T.title}</h1><p style="margin-top:.5rem">${T.lead}</p>`;
    if (!Object.keys(db.stats).length && !active()) h += `<ol class="steps">${T.steps.map((x) => `<li>${x}</li>`).join('')}</ol>`;
    if (active()) {
      const r = db.run;
      h += `<div class="resume"><div><h3>${title(SUBJ[r.subject])}</h3><p>${T.answered(r.items.filter((x) => x.a).length, r.items.length)}</p></div><a class="btn" href="#/test">${T.resume}</a></div>`;
    }
    h += '<div class="subjects">';
    SUBJECTS.forEach((s) => {
      const c = counts(s), n = s.questions.length;
      h += `<a class="cover" href="#/subject/${s.id}"><div class="label"><div><h2>${title(s)}</h2><p>${T.questions(n)}</p></div>${icon(s)}</div>
        <div class="cover-info"><div class="bar" aria-hidden="true"><i style="width:${(c.k / n) * 100}%"></i><i style="width:${(c.m / n) * 100}%"></i></div>
        <p>${T.knownOf(c.k, n)}${c.m ? `. ${T.toFix(c.m)}` : ''}${db.best[s.id] != null ? `<br>${T.best(db.best[s.id])}` : ''}</p><p class="go">${T.open}</p></div></a>`;
    });
    h += '</div>';
    if (Object.keys(db.stats).length) h += `<p style="margin-top:2rem"><button class="btn soft" data-act="reset">${T.reset}</button></p>`;
    app.innerHTML = h;
  }

  /* ---------- настройка ---------- */
  function cfgOf(s) {
    const c = db.cfg[s.id] || (db.cfg[s.id] = {});
    if (!s.languages.includes(c.lang)) c.lang = s.languages.includes(db.ui) ? db.ui : s.languages[0];
    if (!Array.isArray(c.sections)) c.sections = s.sections.map((x) => x.id);
    if (!c.count) c.count = 50;
    if (!c.mode) c.mode = 'training';
    if (c.perQ == null) c.perQ = 1;
    return c;
  }
  const poolOf = (s, c) => s.questions.filter((q) => c.sections.includes(q.section));
  function subject(s) {
    const T = t(), c = cfgOf(s), pool = poolOf(s, c), n = Math.min(c.count, pool.length), m = counts(s).m;
    const sizes = [50, 100, 150, 200].filter((x) => x < pool.length), wasOpen = app.querySelector('details.fold');
    const mode = (id, name, hint) => `<button data-set="mode:${id}" ${pressed(c.mode === id)}><b>${name}</b><i aria-hidden="true">${c.mode === id ? '✓' : ''}</i><span>${hint}</span></button>`;
    let h = `<div class="setup"><div><a class="btn soft" href="#/">${BACK}${T.back}</a><h1 style="margin-top:1rem">${title(s)}</h1></div>`;
    h += `<fieldset><legend>${T.mode}</legend><div class="modes">${mode('training', T.training, T.trainingHint)}${mode('exam', T.exam, T.examHint)}</div></fieldset>`;
    h += s.languages.length > 1
      ? `<fieldset><legend>${T.lang}</legend><div class="seg">${s.languages.map((l) => `<button data-set="lang:${l}" ${pressed(c.lang === l)}>${T.langs[l]}</button>`).join('')}</div></fieldset>`
      : `<p class="muted">${T.onlyUz}</p>`;
    if (pool.length) h += `<fieldset><legend>${T.count}</legend><div class="seg">${sizes.map((x) => `<button data-set="count:${x}" ${pressed(n === x)}>${x}</button>`).join('')}<button data-set="count:9999" ${pressed(n === pool.length)}>${T.all(pool.length)}</button></div><p class="muted" style="margin-top:.5rem">${T.fresh}</p></fieldset>`;
    if (c.mode === 'exam' && n) h += `<fieldset><legend><label for="time">${T.time}</label></legend><select id="time">${[1, 1.5, 2, 0].map((x) => `<option value="${x}" ${x === c.perQ ? 'selected' : ''}>${x ? T.minutes(Math.round(x * n)) : T.noTime}</option>`).join('')}</select></fieldset>`;
    if (s.sections.length > 1) h += `<details class="fold" ${!pool.length || (wasOpen && wasOpen.open) ? 'open' : ''}><summary><span>${T.sections}: ${c.sections.length === s.sections.length ? T.allSections : T.picked(c.sections.length, s.sections.length)}</span></summary><div class="checks">${s.sections.map((x) => `<label><input type="checkbox" data-sec="${x.id}" ${c.sections.includes(x.id) ? 'checked' : ''}><span>${title(x)}</span><span>${s.questions.filter((q) => q.section === x.id).length}</span></label>`).join('')}</div></details>`;
    h += pool.length ? `<button class="btn big" data-act="start">${T.startN(n)}</button>` : `<p class="note">${T.noSection}</p>`;
    h += `<div class="row">${m ? `<button class="btn ghost" data-act="mistakes">${T.workMistakes(m)}</button>` : ''}<a class="btn ghost" href="#/list/${s.id}">${T.browse}</a></div>`;
    if (s.questions.some((q) => q.answerSource === 'solved')) h += `<p class="muted">${T.noKey}</p>`;
    app.innerHTML = h + '</div>';
  }
  async function begin(s, items, mode, limit) {
    if (active() && db.run.items.some((x) => x.a) && !(await ask(t().replace, t().yesNew))) return;
    db.run = { subject: s.id, lang: cfgOf(s).lang, mode, items, i: 0, start: Date.now(), limit, end: null };
    timeUp = false; save(); go('#/test');
  }
  function startMistakes(s) {
    const pool = s.questions.filter((q) => db.stats[q.id] && db.stats[q.id].mistake);
    if (pool.length) begin(s, L.pick(pool, pool.length, {}), 'training', 0);
  }

  /* ---------- тест ---------- */
  function optionList(q, order, lang, cls, attrs) {
    return order.split('').map((k, i) => {
      const o = q.options.find((x) => x.key === k);
      return `<li><button class="opt ${cls(k)}" data-key="${k}" ${attrs(k)}><span class="bubble" aria-hidden="true">${{ right: '✓', wrong: '✕' }[cls(k)] || 'ABCD'[i]}</span><span>${tx(o.text, lang)}</span></button></li>`;
    }).join('');
  }
  function extra(q, lang) {
    const T = t();
    return (q.solution ? `<p>${T.solution}: ${tx(q.solution, lang)}</p>` : '') + (q.answerSource === 'suggested' ? `<p class="muted">${T.unsure}</p>` : '');
  }
  function test() {
    const r = db.run, T = t();
    if (!r) return go('#/');
    if (r.end) return go('#/result');
    const s = SUBJ[r.subject], it = r.items[r.i], q = Q[it.id], train = r.mode === 'training', shown = train && it.a, last = r.i === r.items.length - 1;
    const cls = (k) => shown ? (k === q.answer ? 'right' : k === it.a ? 'wrong' : '') : (k === it.a ? 'sel' : '');
    const cell = (x) => !x.a ? '' : train ? (x.a === Q[x.id].answer ? 'r' : 'w') : 'f';
    const done = r.items.filter((x) => x.a).length, wide = matchMedia('(min-width: 62rem)').matches, fold = app.querySelector('.test details');
    const good = it.a === q.answer;
    app.innerHTML = `<div class="test"><section><div class="test-bar"><h3>${T.q(r.i + 1, r.items.length)}</h3><span class="timer" id="timer" role="timer"></span>
      ${s.languages.length > 1 ? `<div class="seg small" role="group" aria-label="${T.lang}">${s.languages.map((l) => `<button data-ql="${l}" ${pressed(r.lang === l)}>${T.langs[l]}</button>`).join('')}</div>` : ''}</div>
      <progress class="prog" max="${r.items.length}" value="${done}" aria-label="${T.answered(done, r.items.length)}"></progress>
      <div class="paper"><p class="question" lang="${r.lang}">${tx(q.question, r.lang)}</p>
      <ul class="options" lang="${r.lang}">${optionList(q, it.order, r.lang, cls, (k) => `${shown ? 'disabled' : ''} ${pressed(k === it.a)}`)}</ul>
      <div class="verdict ${shown ? (good ? 'ok' : 'bad') : ''}" aria-live="polite">${shown ? `<b>${good ? T.correct : `${T.wrong}. ${T.rightIs}: ${'ABCD'[it.order.indexOf(q.answer)]}`}</b>${extra(q, r.lang)}` : ''}</div></div>
      <div class="nav"><button class="btn ghost" data-act="prev" ${r.i ? '' : 'disabled'}>${T.prev}</button>${last ? `<button class="btn" data-act="finish">${T.finish}</button>` : `<button class="btn" data-act="next">${T.next}</button>`}</div></section>
      <aside class="stack" style="gap:.75rem;align-content:start"><details class="fold" ${(fold ? fold.open : wide) ? 'open' : ''}><summary>${T.sheet}</summary><div class="cells">${r.items.map((x, i) => `<button class="${cell(x)}" data-go="${i}" ${i === r.i ? 'aria-current="true"' : ''}>${i + 1}</button>`).join('')}</div></details>
      <div class="quit"><a class="btn soft" href="#/">${T.exit}</a>${last ? '' : `<button class="btn soft" data-act="finish">${T.finish}</button>`}</div></aside></div>`;
    const cur = app.querySelector('.cells [aria-current]'), box = app.querySelector('.cells');
    box.scrollTop = cur.offsetTop - box.clientHeight / 2;
    tick();
  }
  function tick() {
    const r = db.run;
    if (!active() || !r.limit) return;
    const left = r.start + r.limit - Date.now();
    if (left <= 0) { timeUp = true; if (dlg.open) dlg.querySelectorAll('button')[1].click(); return finish(); }
    const el = document.getElementById('timer');
    if (el) { el.textContent = clock(left); el.classList.toggle('low', left < 300000); }
  }
  function answer(k) {
    const r = db.run, it = r.items[r.i];
    if (r.mode === 'training') {
      if (it.a) return;
      it.a = k; L.record(db.stats, it.id, k === Q[it.id].answer);
    } else it.a = it.a === k ? null : k;
    save(); test();
    const f = app.querySelector(r.mode === 'training' ? '[data-act="next"],[data-act="finish"]' : `[data-key="${k}"]`);
    if (f) f.focus({ preventScroll: true });
  }
  const move = (i) => { const r = db.run; if (i < 0 || i >= r.items.length) return; r.i = i; save(); test(); window.scrollTo(0, 0); };
  function finish() {
    const r = db.run;
    r.end = r.limit ? Math.min(Date.now(), r.start + r.limit) : Date.now();
    if (r.mode === 'exam') {
      r.items.forEach((x) => { if (x.a) L.record(db.stats, x.id, x.a === Q[x.id].answer); });
      db.best[r.subject] = Math.max(db.best[r.subject] || 0, L.score(r.items, Q).percent);
    }
    reviewAll = false; save(); go('#/result');
  }
  async function askFinish() {
    const e = L.score(db.run.items, Q).empty;
    if (!e || await ask(`${t().finishQ} ${t().leftEmpty(e)}`, t().finish)) { if (active()) finish(); }
  }

  /* ---------- результат ---------- */
  function result() {
    const r = db.run, T = t();
    if (!r) return go('#/');
    if (!r.end) return go('#/test');
    const s = SUBJ[r.subject], sc = L.score(r.items, Q);
    const list = r.items.filter((x) => reviewAll || x.a !== Q[x.id].answer);
    let h = `<div class="stack"><div><a class="btn soft" href="#/subject/${s.id}">${BACK}${title(s)}</a><h1 style="margin-top:1rem">${T.result}</h1></div>${timeUp ? `<p class="note">${T.timeUp}</p>` : ''}
      <div class="result"><p class="score">${sc.percent}%</p><h2>${T.praise[sc.percent >= 86 ? 3 : sc.percent >= 71 ? 2 : sc.percent >= 50 ? 1 : 0]}</h2><p>${T.rightOf(sc.right, sc.total)}. ${T.spent}: ${clock(r.end - r.start)}</p></div>
      <div class="row">${counts(s).m ? `<button class="btn" data-act="mistakes">${T.fixNow}</button>` : ''}<a class="btn ghost" href="#/subject/${s.id}">${T.again}</a></div>`;
    if (s.sections.length > 1) {
      h += `<div class="bars"><h2>${T.bySection}</h2>`;
      s.sections.forEach((x) => {
        const part = r.items.filter((y) => Q[y.id].section === x.id);
        if (part.length) { const p = L.score(part, Q); h += `<div style="display:block"><div><span>${title(x)}</span><b>${p.right}/${p.total}</b></div><progress class="prog" max="${p.total}" value="${p.right}" aria-label="${title(x)}"></progress></div>`; }
      });
      h += '</div>';
    }
    h += `<div><h2>${T.review}</h2><div class="seg" style="margin:.75rem 0 1rem"><button data-rev="0" ${pressed(!reviewAll)}>${T.onlyWrong}</button><button data-rev="1" ${pressed(reviewAll)}>${T.showAll}</button></div>`;
    h += list.length ? `<ul class="items">${list.map((x) => {
      const q = Q[x.id], txt = (k) => tx(q.options.find((o) => o.key === k).text, r.lang), ok = x.a === q.answer;
      return `<li><p class="q" lang="${r.lang}">${q.number}. ${tx(q.question, r.lang)}</p>${ok ? '' : `<p class="bad-t">${T.yours}: ${x.a ? txt(x.a) : T.none}</p>`}<p class="ok-t">${T.rightIs}: ${txt(q.answer)}</p>${extra(q, r.lang)}</li>`;
    }).join('')}</ul>` : `<p>${T.perfect}</p>`;
    app.innerHTML = h + '</div></div>';
  }

  /* ---------- все вопросы ---------- */
  function list(s) {
    const T = t(), c = cfgOf(s);
    app.innerHTML = `<div class="stack"><div><a class="btn soft" href="#/subject/${s.id}">${BACK}${title(s)}</a><h1 style="margin-top:.75rem">${T.browse}</h1></div>
      <div class="row">${s.languages.length > 1 ? `<div class="seg">${s.languages.map((l) => `<button data-set="lang:${l}" ${pressed(c.lang === l)}>${T.langs[l]}</button>`).join('')}</div>` : ''}
      ${s.sections.length > 1 ? `<select id="sec" aria-label="${T.sections}"><option value="">${T.sections}: ${T.all(s.questions.length)}</option>${s.sections.map((x) => `<option value="${x.id}" ${listState.sec === x.id ? 'selected' : ''}>${title(x)}</option>`).join('')}</select>` : ''}</div>
      <input type="search" id="search" placeholder="${T.search}" aria-label="${T.search}" value="${E(listState.q)}"><div id="found"></div></div>`;
    fill(s);
  }
  const norm = (x) => x.toLowerCase().replace(/[‘’ʻʼ`']/g, '').replace(/ё/g, 'е').replace(/ℓ/g, 'l').replace(/[\^_]\{([^}]*)\}/g, '$1').replace(/\s+/g, ' ');
  function fill(s) {
    const T = t(), lang = cfgOf(s).lang, needle = norm(listState.q.trim());
    const hit = s.questions.filter((q) => (!listState.sec || q.section === listState.sec) && (!needle || (/^\d+$/.test(needle) ? String(q.number) === needle : norm([q.question[lang], ...q.options.map((o) => o.text[lang])].join(' ')).includes(needle))));
    document.getElementById('found').innerHTML = `<p class="muted" aria-live="polite" style="margin-bottom:.75rem">${T.found(hit.length)}</p>` + (hit.length ? `<ul class="items" lang="${lang}">${hit.slice(0, listState.n).map((q) => `<li><p class="q">${q.number}. ${tx(q.question, lang)}</p><ol>${q.options.map((o) => `<li>${o.key}) ${tx(o.text, lang)}</li>`).join('')}</ol><details><summary>${T.show}</summary><p class="ok-t">${q.answer}) ${tx(q.options.find((o) => o.key === q.answer).text, lang)}</p>${extra(q, lang)}</details></li>`).join('')}</ul>${hit.length > listState.n ? `<button class="btn ghost" data-act="more">${T.more}</button>` : ''}` : `<p>${T.nothing}</p>`);
  }

  /* ---------- маршруты и события ---------- */
  const route = () => location.hash.replace(/^#\/?/, '').split('/');
  const current = () => SUBJ[route()[1]] || (db.run && SUBJ[db.run.subject]);
  function render() {
    const T = t(), [page, id] = route();
    document.documentElement.lang = db.ui; document.title = T.title;
    const dark = db.theme ? db.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.dataset.size = db.size || 0;
    document.getElementById('size').setAttribute('aria-label', T.size);
    document.getElementById('size').title = T.size;
    document.getElementById('theme').title = T.theme;
    document.querySelector('.brand').textContent = T.title;
    document.querySelector('.brand').hidden = page === '';
    document.getElementById('theme').setAttribute('aria-label', T.theme);
    document.getElementById('uiLang').setAttribute('aria-label', T.uiLang);
    document.querySelectorAll('[data-ui]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.ui === db.ui));
    if (page === 'test') test();
    else if (page === 'result') result();
    else if (page === 'subject' && SUBJ[id]) subject(SUBJ[id]);
    else if (page === 'list' && SUBJ[id]) list(SUBJ[id]);
    else home();
  }
  const keepFocus = (sel, fn) => { fn(); const el = document.querySelector(sel); if (el) el.focus({ preventScroll: true }); };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b || dlg.contains(b)) return;
    const d = b.dataset, s = current();
    if (b.id === 'theme') { db.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; save(); document.documentElement.dataset.theme = db.theme; }
    else if (b.id === 'size') { db.size = ((db.size || 0) + 1) % 3; save(); document.documentElement.dataset.size = db.size; }
    else if (d.ui) { db.ui = d.ui; save(); render(); }
    else if (d.set) { const [k, v] = d.set.split(':'); cfgOf(s)[k] = k === 'count' ? +v : v; save(); keepFocus(`[data-set="${d.set}"]`, render); }
    else if (d.ql) { db.run.lang = d.ql; save(); keepFocus(`[data-ql="${d.ql}"]`, test); }
    else if (d.key) answer(d.key);
    else if (d.go) move(+d.go);
    else if (d.rev) { reviewAll = d.rev === '1'; keepFocus(`[data-rev="${d.rev}"]`, result); }
    else if (d.act === 'start') { const c = cfgOf(s), items = L.pick(poolOf(s, c), c.count, db.stats); begin(s, items, c.mode, c.mode === 'exam' ? Math.round(c.perQ * items.length) * 60000 : 0); }
    else if (d.act === 'mistakes') startMistakes(s);
    else if (d.act === 'prev') move(db.run.i - 1);
    else if (d.act === 'next') move(db.run.i + 1);
    else if (d.act === 'finish') askFinish();
    else if (d.act === 'more') { listState.n += 40; fill(s); }
    else if (d.act === 'reset' && await ask(t().resetQ, t().yesReset)) { db.stats = {}; db.best = {}; db.run = null; save(); render(); }
  });
  document.addEventListener('change', (e) => {
    const s = current(), x = e.target;
    if (x.dataset.sec) { const c = cfgOf(s); c.sections = s.sections.map((y) => y.id).filter((y) => (y === x.dataset.sec ? x.checked : c.sections.includes(y))); save(); keepFocus(`[data-sec="${x.dataset.sec}"]`, render); }
    else if (x.id === 'time') { cfgOf(s).perQ = +x.value; save(); }
    else if (x.id === 'sec') { listState.sec = x.value; listState.n = 40; fill(s); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'search') { listState.q = e.target.value; listState.n = 40; fill(current()); } });
  document.addEventListener('keydown', (e) => {
    if (route()[0] !== 'test' || !active() || dlg.open || e.ctrlKey || e.metaKey || e.altKey) return;
    const r = db.run;
    if (/^[1-4]$/.test(e.key)) { e.preventDefault(); answer(r.items[r.i].order[e.key - 1]); }
    else if (e.key === 'ArrowRight') move(r.i + 1);
    else if (e.key === 'ArrowLeft') move(r.i - 1);
    else if (e.key === 'Enter' && (!e.target.closest('button') || e.target.closest('.opt'))) { e.preventDefault(); if (r.i < r.items.length - 1) move(r.i + 1); else askFinish(); }
  });
  addEventListener('hashchange', () => { listState = { q: '', sec: '', n: 40 }; render(); window.scrollTo(0, 0); app.focus({ preventScroll: true }); });
  setInterval(tick, 1000);
  render(); tick();
})();
