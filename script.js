(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Menu on small screens
  const nav = $('#nav'), menu = $('#menu');
  const setMenu = open => { nav.classList.toggle('show', open); menu.setAttribute('aria-expanded', open); };
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('show')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  $('main').addEventListener('click', () => setMenu(false));

  // Highlight the current topic in the menu
  const links = new Map($$('#nav a').map(a => [a.hash.slice(1), a]));
  const marks = $$('main [id]').filter(el => links.has(el.id));
  let current;
  const spy = () => {
    let id = null;
    for (const el of marks) { if (el.getBoundingClientRect().top < 140) id = el.id; else break; }
    if (id === current) return;
    links.get(current)?.classList.remove('on');
    current = id;
    const a = links.get(id);
    if (!a) return;
    a.classList.add('on');
    const d = a.closest('details');
    if (d && !d.open) { $$('#nav details[open]').forEach(x => { x.open = false; }); d.open = true; }
    const r = a.getBoundingClientRect(), n = nav.getBoundingClientRect();
    if (r.top < n.top || r.bottom > n.bottom) nav.scrollTop += r.top - n.top - 120;
  };
  let wait = false;
  addEventListener('scroll', () => {
    if (wait) return;
    wait = true;
    requestAnimationFrame(() => { wait = false; spy(); });
  }, { passive: true });
  spy();

  // Steps that can be ticked off; saved on this device only
  const KEY = 'picanto-etapes';
  let done = {};
  try { done = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(done)); } catch {} };
  $('.demo .num').addEventListener('click', e => {
    const b = e.currentTarget;
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
  });
  $$('article').forEach(art => {
    const steps = $$('.step', art);
    if (!steps.length) return;
    const reset = document.createElement('button');
    reset.type = 'button'; reset.className = 'rst'; reset.textContent = 'Effacer les coches de cette procédure';
    $('.tt', art).after(reset);
    const items = steps.map((s, i) => { s.id = `e${art.dataset.t}-${i + 1}`; return [s.id, $('.num', s)]; });
    const paint = () => {
      items.forEach(([id, b]) => b.setAttribute('aria-pressed', !!done[id]));
      reset.hidden = !items.some(([id]) => done[id]);
    };
    items.forEach(([id, b]) => b.addEventListener('click', () => {
      if (done[id]) delete done[id]; else done[id] = 1;
      save(); paint();
    }));
    reset.addEventListener('click', () => { items.forEach(([id]) => delete done[id]); save(); paint(); });
    paint();
  });

  // Shopping lists on the job sheets: ticks saved on this device, list can be shared or copied
  $$('.buy').forEach(box => {
    const boxes = $$('input', box);
    boxes.forEach(c => {
      c.checked = !!done[c.dataset.k];
      c.addEventListener('change', () => { if (c.checked) done[c.dataset.k] = 1; else delete done[c.dataset.k]; save(); });
    });
    const btn = $('.cp', box), label = btn.textContent;
    const say = t => { btn.textContent = t; setTimeout(() => { btn.textContent = label; }, 2500); };
    btn.addEventListener('click', async () => {
      const title = $('.tt', box.closest('article')).textContent;
      const text = title + '\n' + boxes.filter(c => !c.checked).map(c => '- ' + c.nextElementSibling.textContent).join('\n');
      try { if (navigator.share) { await navigator.share({ title, text }); return; } } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(text); say('Liste copiée'); }
      catch { say('Copie impossible ici'); }
    });
  });

  // Search
  const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ');
  const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
  let n = 0;
  const index = $$('article').flatMap(art => {
    let topic = $('.tt', art);
    return $$('.tt, .step, .diag, .spec tr:not(.g), .torq tr:not(.g), .tool, .leg li, .pt, .ph', art).map(el => {
      if (el.closest('thead')) return null;
      if (el.classList.contains('tt')) topic = el;
      if (!el.id) el.id = `r${++n}`;
      const text = (el.tagName === 'TR' ? [...el.cells].map(c => c.textContent).filter(Boolean).join(' · ') : el.innerText || el.textContent).replace(/\s+/g, ' ').trim();
      return { id: el.id, topic: topic.textContent, text, key: norm(text), head: /^H\d$/.test(el.tagName) };
    }).filter(Boolean);
  });
  const q = $('#q'), res = $('#res');
  const run = () => {
    const words = norm(q.value).split(/\s+/).filter(w => w.length > 1);
    if (!words.length) { res.hidden = true; return; }
    const hits = index.filter(x => words.every(w => x.key.includes(w))).sort((a, b) => b.head - a.head).slice(0, 40);
    res.innerHTML = hits.length ? hits.map(x => {
      const at = Math.max(0, x.key.indexOf(words[0]) - 40);
      let cut = x.text.slice(at, at + 130);
      cut = (at ? '…' : '') + cut + (x.text.length > at + 130 ? '…' : '');
      return `<a href="#${x.id}"><small>${esc(x.topic)}</small>${esc(cut)}</a>`;
    }).join('') : '<p>Aucun résultat. Essayez un mot plus court, par exemple « huile ».</p>';
    res.hidden = false;
  };
  q.addEventListener('input', run);
  q.addEventListener('focus', () => { setMenu(false); run(); });
  q.addEventListener('keydown', e => {
    if (e.key === 'Escape') { res.hidden = true; q.blur(); }
    if (e.key === 'Enter') $('a', res)?.click();
  });
  res.addEventListener('click', e => { if (e.target.closest('a')) res.hidden = true; });
  document.addEventListener('click', e => { if (!e.target.closest('.find')) res.hidden = true; });

  // Enlarge a drawing
  const zoom = $('#zoom'), box = $('#zc');
  const show = im => { box.replaceChildren(im.cloneNode(true)); $('img', box).loading = 'eager'; zoom.showModal(); };
  $$('main .im').forEach(im => {
    im.tabIndex = 0; im.setAttribute('role', 'button'); im.setAttribute('aria-label', 'Agrandir le dessin');
    im.addEventListener('click', () => show(im));
    im.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); show(im); } });
  });
  $('#zx').addEventListener('click', () => zoom.close());
  box.addEventListener('click', () => zoom.close());
})();
