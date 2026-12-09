/* Anton Lecock – portfolio v2. No dependencies, no build step.
   Loaded as a blocking script in <head>: the js class is set at once, everything that
   touches the body waits for DOMContentLoaded. Motion follows the design export. */
(() => {
  document.documentElement.classList.add('js');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Work rows ------------------------------------------------------------ */

  const EASE = 'cubic-bezier(.2,.7,.2,1)';
  const SWAP = 'cubic-bezier(.65,0,.35,1)';
  const SIZES_OPEN = '(min-width: 701px) 38vw, 100vw';
  const SIZES_CLOSED = '120px';

  let open = null;          // key of the row that is logically open
  const jobs = {};          // running open/close sequence per key
  const hits = new Map();   // button -> animation that currently owns its --hit inset

  function rowEl(k) {
    const el = k ? document.getElementById('i-' + k) : null;
    return el && el.matches('li.row') ? el : null;
  }
  const buttonOf = el => el.querySelector('.cl button');

  // Layout: null (closed), 'exp' (expanded box, closed cells) or 'exp open'.
  // Only the exp and open classes are touched; other classes on the row are kept.
  function applyLay(el, cls) {
    el.classList.toggle('exp', !!cls);
    el.classList.toggle('open', cls === 'exp open');
  }
  function setLay(k, cls) {
    const el = rowEl(k);
    if (!el) return;
    applyLay(el, cls);
    if (!cls && open !== k) setSizes(el, SIZES_CLOSED);
  }
  function setSizes(el, sizes) {
    const s = el.querySelector('.th source');
    if (s) s.setAttribute('sizes', sizes);
  }
  // Run fn with the row temporarily in layout cls, then restore its classes.
  function withLay(el, cls, fn) {
    const exp = el.classList.contains('exp'), op = el.classList.contains('open');
    applyLay(el, cls);
    const v = fn();
    el.classList.toggle('exp', exp);
    el.classList.toggle('open', op);
    return v;
  }
  const measure = (el, cls) => withLay(el, cls, () => el.getBoundingClientRect().height);

  function finishRow(k) {
    const job = jobs[k];
    if (!job) return;
    job.timers.forEach(clearTimeout);
    job.anims.forEach(a => { try { a.cancel(); } catch (err) {} });
    delete jobs[k];
    setLay(k, job.end);
  }

  function blurAnim(els, dir, dur, stagger, job) {
    const out = dir === 'out';
    const kf = out
      ? [{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(14px)' }]
      : [{ opacity: 0, filter: 'blur(14px)' }, { opacity: 1, filter: 'blur(0px)' }];
    return els.map((c, n) => {
      const a = c.animate(kf, { duration: dur, delay: n * stagger, easing: EASE, fill: out ? 'forwards' : 'backwards' });
      job.anims.push(a);
      return a;
    });
  }

  // A transform on h3.cl makes it the containing block of the button's ::after, which would
  // shrink the row-wide hit area to the client name. While animation a runs, the --hit
  // custom property stretches ::after back over the row, measured from the h3's resting box.
  function coverRow(el, a) {
    const btn = buttonOf(el);
    if (!btn) return;
    const cb = btn.parentElement.getBoundingClientRect(), r = el.getBoundingClientRect();
    const top = r.top + el.clientTop, left = r.left + el.clientLeft;
    const inset = [top - cb.top, cb.right - (left + el.clientWidth), cb.bottom - (top + el.clientHeight), left - cb.left];
    btn.style.setProperty('--hit', inset.map(v => v + 'px').join(' '));
    hits.set(btn, a);
    const done = () => {
      if (hits.get(btn) !== a) return;
      hits.delete(btn);
      btn.style.removeProperty('--hit');
      if (!btn.style.length) btn.removeAttribute('style');
    };
    a.addEventListener('finish', done);
    a.addEventListener('cancel', done);
  }

  // Switch layout and slide the number and client name from their old to their new place.
  function swapLay(k, el, cls, job) {
    const head = [el.querySelector('.no'), el.querySelector('.cl')].filter(Boolean);
    const r0 = el.getBoundingClientRect();
    const p0 = head.map(c => { const b = c.getBoundingClientRect(); return [b.left - r0.left, b.top - r0.top]; });
    setLay(k, cls);
    const r1 = el.getBoundingClientRect();
    head.forEach((c, n) => {
      const b = c.getBoundingClientRect();
      const dx = p0[n][0] - (b.left - r1.left), dy = p0[n][1] - (b.top - r1.top);
      if (Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5) return;
      const a = c.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 380, easing: SWAP });
      job.anims.push(a);
      if (c.classList.contains('cl')) coverRow(el, a);
    });
  }

  function openSeq(k) {
    finishRow(k);
    const el = rowEl(k);
    if (!el) return;
    const job = { timers: [], anims: [], end: 'exp open' };
    jobs[k] = job;
    const h0 = el.getBoundingClientRect().height;
    const h1 = measure(el, 'exp open');
    setLay(k, 'exp');
    const pt0 = getComputedStyle(el).paddingTop;
    const grow = el.animate([
      { height: h0 + 'px', boxSizing: 'border-box', paddingTop: pt0 },
      { height: h1 + 'px', boxSizing: 'border-box', paddingTop: '24px' },
    ], { duration: 520, easing: SWAP, fill: 'forwards' });
    job.anims.push(grow);
    const vals = Array.from(el.querySelectorAll('.c3, .c4, .c5'));
    let outs = [];
    job.timers.push(setTimeout(() => { outs = blurAnim(vals, 'out', 260, 40, job); }, 300));
    job.timers.push(setTimeout(() => {
      swapLay(k, el, 'exp open', job);
      const th = el.querySelector('.th');
      if (th) blurAnim([th], 'in', 640, 0, job);
      blurAnim(Array.from(el.querySelectorAll('.st > p, .st > .meta')), 'in', 560, 70, job);
      outs.forEach(a => a.cancel());
      grow.cancel();
      job.timers.push(setTimeout(() => { if (jobs[k] === job) delete jobs[k]; }, 900));
    }, 660));
  }

  function closeSeq(k) {
    finishRow(k);
    const el = rowEl(k);
    if (!el) return;
    const job = { timers: [], anims: [], end: null };
    jobs[k] = job;
    const vals = Array.from(el.querySelectorAll('.c3, .c4, .c5'));
    const th = el.querySelector('.th');
    const h0 = el.getBoundingClientRect().height;
    const pt0 = getComputedStyle(el).paddingTop;
    const h1 = measure(el, 'exp');
    const pt1 = withLay(el, 'exp', () => getComputedStyle(el).paddingTop);
    const clip = 'inset(0px -12px 0px -12px)';
    const shrink = el.animate([
      { height: h0 + 'px', boxSizing: 'border-box', paddingTop: pt0, clipPath: clip },
      { height: h1 + 'px', boxSizing: 'border-box', paddingTop: pt1, clipPath: clip },
    ], { duration: 620, easing: SWAP, fill: 'forwards' });
    job.anims.push(shrink);
    const outs = blurAnim((th ? [th] : []).concat(Array.from(el.querySelectorAll('.st > p, .st > .meta')).reverse()), 'out', 240, 30, job);
    job.timers.push(setTimeout(() => {
      swapLay(k, el, 'exp', job);
      blurAnim(vals, 'in', 420, 40, job);
      outs.forEach(a => a.cancel());
    }, 340));
    job.timers.push(setTimeout(() => {
      shrink.cancel();
      if (jobs[k] === job) { delete jobs[k]; setLay(k, null); }
    }, 820));
  }

  // Make `next` (a key or null) the open row. The logical state (open, aria-expanded, image
  // sizes, URL) changes at once; the layout follows, animated when `motion`. The page scrolls
  // when `always`, or when the open row would end up above 72px or below the fold minus 24px.
  function setOpen(next, always, motion) {
    const prev = open;
    const nx = rowEl(next), pe = prev !== next ? rowEl(prev) : null;
    let target = null;
    if (nx) {
      let top = nx.getBoundingClientRect().top;
      if (pe && (pe.compareDocumentPosition(nx) & Node.DOCUMENT_POSITION_FOLLOWING)) top -= pe.getBoundingClientRect().height - measure(pe, null);
      const hOpen = measure(nx, 'exp open');
      if (always || top < 72 || top + hOpen > window.innerHeight - 24) target = window.scrollY + top - 96;
    }
    const animate = motion && !!(nx || pe) && typeof (nx || pe).animate === 'function';
    if (prev !== next) {
      open = next;
      if (nx) revealNow(nx);
      if (pe) revealNow(pe);
      if (pe) buttonOf(pe).setAttribute('aria-expanded', 'false');
      if (nx) { buttonOf(nx).setAttribute('aria-expanded', 'true'); setSizes(nx, SIZES_OPEN); }
      history.replaceState(null, '', next ? '#i-' + next : location.pathname + location.search);
      if (animate) {
        if (pe) closeSeq(prev);
        if (nx) openSeq(next);
      } else {
        if (pe) { finishRow(prev); setLay(prev, null); }
        if (nx) { finishRow(next); setLay(next, 'exp open'); }
      }
    }
    if (target !== null) window.scrollTo({ top: Math.max(0, target), behavior: animate ? 'smooth' : 'instant' });
  }

  // The single entry point for changing the open row. A row click toggles; fromHero always
  // opens, scrolls the row to 96px below the top and moves focus to its button.
  function openRow(k, fromHero) {
    if (k && !rowEl(k)) return;
    setOpen(fromHero ? k : (open === k ? null : k), !!fromHero, !reduced);
    if (fromHero && k) buttonOf(rowEl(k)).focus({ preventScroll: true });
  }

  /* Hero: phrase cycle and viewer ---------------------------------------- */

  const CYCLE = 2800;
  const NARROW = matchMedia('(max-width: 1023px)');   // where the CSS hides .stick
  const seq = [];           // keys of the hero phrases, in cycle order
  const links = {};         // key -> phrase link
  let cur = null;           // key of the current phrase
  let timer = null;
  let heroIn = true, paused = false, hoverK = null, focusK = null, overViewer = false;
  let viewer = null, stick = null;
  let ahead = null;         // the next layer, built and loading but not yet in the viewer
  let showing = 0;          // token of the latest show(); a slower decode never wins
  let shown = 0;            // token of the latest show() that reached the viewer

  const viewerOn = () => !!stick && getComputedStyle(stick).display !== 'none';
  const nextOf = k => seq[(seq.indexOf(k) + 1) % seq.length];
  const running = () => !reduced && !paused && heroIn && document.visibilityState === 'visible'
    && !hoverK && !focusK && !overViewer;

  // Start or stop the interval to match the conditions; restart starts a fresh 2.8 s period.
  function sync(restart) {
    if (!running()) { clearInterval(timer); timer = null; return; }
    if (timer && !restart) return;
    clearInterval(timer);
    // A tick waits while the viewer's image is still loading (slow connection), so the phrase
    // never runs ahead of the viewer and no download is abandoned; hover and focus still move.
    timer = setInterval(() => { if (!viewerOn() || shown === showing) setCurrent(nextOf(cur)); }, CYCLE);
  }

  function setCurrent(k) {
    if (!links[k]) return;
    if (k !== cur) {
      if (cur) links[cur].classList.remove('on');
      links[k].classList.add('on');
      cur = k;
    }
    show(k);
    if (!reduced) preload(nextOf(k));
  }

  // Hover or focus leaves: a phrase still held stays current, else the cycle restarts from here.
  function release() {
    if (hoverK || focusK) setCurrent(hoverK || focusK);
    sync(true);
  }

  // Viewer layer for key k: the tele card from its template, otherwise the screenshot.
  function build(k) {
    const t = viewer.querySelector('template[data-k="' + k + '"]');
    let fig;
    if (t) {
      fig = t.content.firstElementChild.cloneNode(true);
    } else {
      const row = rowEl(k);
      if (!row) return null;
      const src = 'assets/img/work/' + (row.dataset.viewerImg || k);
      fig = document.createElement('figure');
      fig.className = 'vw';
      const img = document.createElement('img');
      img.alt = '';
      img.width = 1400;
      img.height = 900;
      img.sizes = '432px';
      img.srcset = src + '-960.webp 960w, ' + src + '-1400.webp 1400w';
      img.src = src + '-960.webp';
      const cap = document.createElement('figcaption');
      cap.textContent = row.dataset.caption || '';
      fig.append(img, cap);
    }
    fig.dataset.k = k;
    return fig;
  }
  const live = k => viewer.querySelector(':scope > figure[data-k="' + k + '"]');
  function layer(k) {
    const f = live(k);
    if (f) return f;
    if (ahead && ahead.dataset.k === k) { const a = ahead; ahead = null; return a; }
    return build(k);
  }
  function preload(k) {
    if (!k || !viewerOn() || live(k) || (ahead && ahead.dataset.k === k)) return;
    ahead = build(k);
    const img = ahead && ahead.querySelector('img');
    if (img) img.decode().catch(() => {});
  }
  // Show k's layer once its image is decoded (or failed), so the cross-fade never shows a blank.
  function show(k) {
    if (!viewerOn()) return;
    const fig = layer(k);
    if (!fig) return;
    const token = ++showing;
    const img = fig.querySelector('img');
    (img ? img.decode().catch(() => {}) : Promise.resolve()).then(() => { if (token === showing) { shown = token; swap(fig); } });
  }
  // Cross-fade to fig, keeping only it and the layer it replaces.
  function swap(fig) {
    const prev = viewer.querySelector(':scope > .vw.on');
    if (fig === prev) return;
    if (!fig.isConnected) {
      viewer.insertBefore(fig, viewer.querySelector(':scope > template'));
      void getComputedStyle(fig).opacity;     // resolve its hidden style first, so .on transitions
    }
    fig.classList.add('on');
    viewer.querySelectorAll(':scope > figure').forEach(f => {
      if (f === prev) f.classList.remove('on');
      else if (f !== fig) f.remove();
    });
  }

  // Wrap each word of a phrase in span.w for the reveal; the text, spaces included, is unchanged.
  function wrapWords(a) {
    const parts = a.textContent.split(/(\s+)/);
    a.textContent = '';
    parts.forEach(s => {
      if (!s) return;
      if (/^\s+$/.test(s)) { a.append(s); return; }
      const w = document.createElement('span');
      w.className = 'w';
      w.textContent = s;
      a.append(w);
    });
  }

  function initHero() {
    viewer = document.querySelector('.viewer');
    stick = document.querySelector('.stick');
    document.querySelectorAll('.journeys a.ph').forEach(a => {
      wrapWords(a);
      const m = /^#i-(.+)$/.exec(a.getAttribute('href') || '');
      if (!m || !rowEl(m[1])) return;                // "and more." keeps its native anchor
      const k = m[1];
      seq.push(k);
      links[k] = a;
      // Only a real mouse holds: a tap fires an emulated mouseenter that no mouseleave follows.
      a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hoverK = k; setCurrent(k); sync(); } });
      a.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hoverK = null; release(); } });
      a.addEventListener('focus', () => { focusK = k; setCurrent(k); sync(); });
      a.addEventListener('blur', () => { focusK = null; release(); });
      a.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;   // new tab, window, download
        e.preventDefault();
        openRow(k, true);
      });
    });
    if (!seq.length) return;
    if (viewer) {
      viewer.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { overViewer = true; sync(); } });
      viewer.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { overViewer = false; release(); } });
      viewer.addEventListener('click', () => { if (cur) openRow(cur, true); });
    } else {
      stick = null;
    }
    const toggle = document.querySelector('.cycle-toggle');
    // The label names the action; no aria-pressed, which would announce "Play animation, pressed".
    if (toggle && !reduced) {
      toggle.hidden = false;
      toggle.addEventListener('click', () => {
        paused = !paused;
        toggle.textContent = paused ? 'Play animation' : 'Pause animation';
        sync();
      });
    }
    const top = document.getElementById('top');
    if (top && typeof IntersectionObserver === 'function') {
      new IntersectionObserver(es => { heroIn = es[es.length - 1].isIntersecting; sync(); }).observe(top);
    }
    document.addEventListener('visibilitychange', () => sync());
    NARROW.addEventListener('change', () => { if (cur) setCurrent(cur); });
    setCurrent(seq[0]);
    sync();
  }

  /* Reveal ---------------------------------------------------------------- */

  // As in the export, except that h3.cl is revealed through a span inside its button: a filter
  // on the h3 would make it the containing block of the button's row-wide ::after. The reveal
  // runs as a CSS transition out of .pre (opacity 0, blur 14px) with the export's timing.
  const REVEAL = '.journeys .w, .journeys .cm, .rv, .row > :not(.th):not(.st):not(.cl), .row > .cl button > span';
  let revealIO = null;

  // Chrome writes CSSOM changes back to the style attribute lazily, so a style emptied through
  // CSSOM can reappear as style="" after removeAttribute; reading it first syncs it.
  function dropEmptyStyle(el) {
    if (el.style.length) return;
    el.getAttribute('style');
    el.removeAttribute('style');
  }

  function reveal(el, delay) {
    el.style.transition = ['opacity', 'filter'].map(p => p + ' 900ms ' + EASE + ' ' + delay + 'ms').join(', ');
    el.classList.remove('pre');
    const done = e => {
      if (e.target !== el || e.propertyName !== 'opacity') return;
      el.removeEventListener('transitionend', done);
      el.removeEventListener('transitioncancel', done);
      el.style.removeProperty('transition');
      dropEmptyStyle(el);
    };
    el.addEventListener('transitionend', done);
    el.addEventListener('transitioncancel', done);
  }

  // A row that opens or closes shows its cells at once; the open/close sequence animates them.
  function revealNow(root) {
    if (!revealIO) return;
    root.querySelectorAll('.pre').forEach(el => { revealIO.unobserve(el); el.classList.remove('pre'); });
  }

  function initReveal() {
    if (reduced || typeof IntersectionObserver !== 'function') return;
    document.querySelectorAll('.row > .cl button').forEach(b => {
      const s = document.createElement('span');
      s.append(...b.childNodes);
      b.append(s);
    });
    revealIO = new IntersectionObserver(entries => {
      const vis = entries.filter(e => e.isIntersecting).map(e => e.target);
      vis.sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      vis.forEach((el, n) => { revealIO.unobserve(el); reveal(el, 150 + n * 20); });
    }, { rootMargin: '0px 0px -6% 0px' });
    document.querySelectorAll(REVEAL).forEach(el => { el.classList.add('pre'); revealIO.observe(el); });
  }

  /* Hover thumbnail ------------------------------------------------------- */

  // WCAG 1.4.13: the thumbnail that appears on row hover covers text, so Escape hides it
  // until the pointer leaves that row. An open row's image is content and stays.
  function initThumbs() {
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape') return;
      const row = document.querySelector('li.row:hover:not(.open)');
      if (!row || row.classList.contains('th-off')) return;
      row.classList.add('th-off');
      row.addEventListener('mouseleave', () => row.classList.remove('th-off'), { once: true });
    });
  }

  // A project hash (#i-<key>) opens its row; any other hash is left alone.
  const hashKey = () => { const m = /^#i-(.+)$/.exec(location.hash); return m && rowEl(m[1]) ? m[1] : null; };

  document.addEventListener('DOMContentLoaded', () => {
    // The rows come first and the extras cannot take them down. If the rows themselves fail,
    // html.js goes, so every project's details show as without JS.
    try {
      document.querySelectorAll('li.row[id^="i-"]').forEach(row => {
        const btn = buttonOf(row);
        if (btn) btn.addEventListener('click', () => openRow(row.id.slice(2), false));
      });
    } catch (err) {
      document.documentElement.classList.remove('js');
      return;
    }
    try { initHero(); } catch (err) {}
    try { initReveal(); } catch (err) {
      revealIO = null;
      document.querySelectorAll('.pre').forEach(el => el.classList.remove('pre'));
    }
    try { initThumbs(); } catch (err) {}
    // after the reveal is set up, so the deep-linked row shows at once (revealNow)
    const k = hashKey();
    if (k) setOpen(k, true, false);
    // a project link followed in an open tab; setOpen's replaceState fires no hashchange
    window.addEventListener('hashchange', () => {
      const h = hashKey();
      if (h && h !== open) setOpen(h, true, !reduced);
    });
  });
})();
