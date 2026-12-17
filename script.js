(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // Text size (the Aa button): saved on this device
  const SIZES = [1, 1.15, 1.3, 1.5], root = document.documentElement;
  let zi = 0;
  try { zi = Math.max(0, SIZES.indexOf(+localStorage.getItem('picanto-taille'))); } catch {}
  const applySize = () => {
    const z = SIZES[zi];
    if (z === 1) root.style.removeProperty('--z'); else root.style.setProperty('--z', z);
    // Wide tables turn into cards when the screen is narrow or the text is large
    root.classList.toggle('nw', innerWidth / z < 460);
    root.classList.toggle('nw2', innerWidth / z < 330);
    $$('.aa').forEach(b => {
      b.querySelector('small').textContent = Math.round(z * 100) + ' %';
      b.setAttribute('aria-label', 'Taille du texte : ' + Math.round(z * 100) + ' %. Toucher pour changer.');
    });
  };
  $$('table.t').forEach(t => {
    const two = t.classList.contains('two');
    if (t.classList.length > (two ? 2 : 1) || t.querySelector('[rowspan],[colspan]') || !t.tHead) return;
    const heads = [...t.tHead.rows[0].cells].map(c => c.textContent.trim());
    $$('tbody tr', t).forEach(r => [...r.cells].forEach((c, i) => { if (heads[i]) c.dataset.l = heads[i]; }));
    t.classList.add(two ? 'stk2' : 'stk');
  });
  $$('.aa').forEach(b => b.addEventListener('click', () => {
    const el = $('#gm')?.open ? null : [...$$('main .step, main .tt, main .ph')].find(x => x.getBoundingClientRect().bottom > 80);
    zi = (zi + 1) % SIZES.length;
    try { localStorage.setItem('picanto-taille', SIZES[zi]); } catch {}
    applySize();
    el?.scrollIntoView({ block: 'start' });
  }));
  addEventListener('resize', applySize);
  applySize();

  // Works offline once opened (on the website only, not inside the Claude page)
  if ('serviceWorker' in navigator && window.top === window && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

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
  const paints = [];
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
    paint(); paints.push(paint);
    const go = document.createElement('button');
    go.type = 'button'; go.className = 'gmb'; go.textContent = 'Mode atelier';
    go.setAttribute('aria-label', 'Mode atelier : une étape à la fois, en gros caractères');
    $('.tt', art).after(go);
    go.addEventListener('click', () => garage(art));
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

  // Garage mode: one step at a time, large text on a dark screen
  const gm = $('#gm'), gmb = $('#gmb'), prev = $('#gmprev'), next = $('#gmnext'), tick = $('#gmd');
  let pages = [], at = 0, lock = null;
  const keepOn = async () => {
    try { lock = navigator.wakeLock ? await navigator.wakeLock.request('screen') : null; } catch { lock = null; }
    $('#gmw').hidden = !lock;
  };
  document.addEventListener('visibilitychange', () => { if (gm.open && document.visibilityState === 'visible') keepOn(); });
  const render = i => {
    at = Math.max(0, Math.min(i, pages.length - 1));
    const p = pages[at], last = at === pages.length - 1;
    const c = p.el.cloneNode(true);
    c.removeAttribute('id'); $$('[id]', c).forEach(x => x.removeAttribute('id'));
    $$('.im', c).forEach(im => im.addEventListener('click', () => show(im)));
    gmb.replaceChildren(c); gmb.scrollTop = 0;
    $('#gms').textContent = p.sec;
    $('#gmn').innerHTML = (p.id ? 'Étape ' + p.n : 'À lire') + ' <small>' + (at + 1) + '/' + pages.length + '</small>';
    $('#gmp').style.width = ((at + 1) / pages.length * 100) + '%';
    tick.hidden = !p.id;
    if (p.id) { tick.setAttribute('aria-pressed', !!done[p.id]); tick.textContent = done[p.id] ? '✓ Faite' : 'Marquer comme faite'; }
    prev.disabled = at === 0;
    next.textContent = last ? 'Terminer' : p.id ? 'Fait, étape suivante ›' : 'Lu, continuer ›';
  };
  const garage = art => {
    pages = []; let ph = '', pt = '';
    $$('.ph, .pt, .step, .free', art).forEach(el => {
      if (el.classList.contains('ph')) { ph = el.textContent; pt = ''; return; }
      if (el.classList.contains('pt')) { pt = el.textContent; return; }
      const step = el.classList.contains('step');
      pages.push({ el, id: step ? el.id : null, n: step ? $('.num', el).textContent : '', sec: [ph, pt].filter(Boolean).join(' · ') });
    });
    if (!pages.length) return;
    $('#gmt').textContent = $('.tt', art).textContent;
    const todo = pages.findIndex(p => p.id && !done[p.id]);
    const first = pages.findIndex(p => p.id && done[p.id]) === -1 ? 0 : todo;
    gm.showModal(); render(first === -1 ? 0 : first); keepOn();
  };
  const mark = on => { const p = pages[at]; if (!p.id) return; if (on) done[p.id] = 1; else delete done[p.id]; save(); paints.forEach(f => f()); };
  next.addEventListener('click', () => { mark(true); if (at === pages.length - 1) gm.close(); else render(at + 1); });
  prev.addEventListener('click', () => render(at - 1));
  tick.addEventListener('click', () => { mark(!done[pages[at].id]); render(at); });
  $('#gmx').addEventListener('click', () => gm.close());
  gm.addEventListener('close', () => {
    lock?.release().catch(() => {}); lock = null;
    pages[at]?.el.scrollIntoView({ block: 'start' });
  });
  gm.addEventListener('keydown', e => {
    if (zoom.open) return;
    if (e.key === 'ArrowRight') render(at + 1);
    if (e.key === 'ArrowLeft') render(at - 1);
  });
  let sx = 0, sy = 0;
  gmb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  gmb.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) render(at + (dx < 0 ? 1 : -1));
  });
})();
