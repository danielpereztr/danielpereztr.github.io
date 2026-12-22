// Mapa de curvas de indiferencia: cada curva es el título de un artículo de la lista de publicaciones.
(async () => {
  const hero = document.querySelector('[data-hero]'), canvas = document.querySelector('[data-map]');
  const ctx = canvas && canvas.getContext('2d');
  if (!ctx) return;
  const papers = [...document.querySelectorAll('li[data-type=paper]')].map((li) => {
    const a = li.querySelector('h4 a');
    return { title: a.textContent, url: a.href, lang: a.lang, venue: `${li.querySelector('cite').textContent}, ${li.closest('.year').querySelector('h3').textContent}` };
  });
  const FACE = 'Schibsted, sans-serif', PAD = Math.PI / 180;
  try { await Promise.all([document.fonts.load(`500 20px ${FACE}`, 'á'), document.fonts.load(`800 20px ${FACE}`, 'á')]); } catch { /* usa la fuente de reserva */ }

  const now = hero.querySelector('[data-now]'), nowTitle = hero.querySelector('[data-now-title]'), nowVenue = hero.querySelector('[data-now-venue]');
  const button = hero.querySelector('[data-play]'), anchor = hero.querySelector('[data-anchor]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), dark = matchMedia('(prefers-color-scheme: dark)');

  // Anchura acumulada de cada carácter en los dos pesos extremos; el resto se interpola.
  const lines = papers.map((p, i) => {
    const text = [...`${p.title}   ${p.venue}      `];
    const measure = (weight) => {
      ctx.font = `${weight} 100px ${FACE}`;
      const at = []; let s = '';
      for (const ch of text) { at.push(ctx.measureText(s).width / 100); s += ch; }
      at.push(ctx.measureText(s).width / 100);
      return at;
    };
    return { text, thin: measure(500), bold: measure(800), phase: i * 7.3, speed: 0.55 + (i * 5 % 4) * 0.14, w: 0, r: 0, half: 0 };
  });

  let W = 0, H = 0, size = 0, gap = 0, C = { x: 0, y: 0 }, r0 = 0, start = 0, end = 0;
  const layout = () => {
    const box = hero.getBoundingClientRect(), txt = anchor.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = box.width; H = box.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const small = W < 705;
    size = small ? 14.5 : Math.max(16, Math.min(21, W / 72));
    gap = size * (small ? 1.56 : 1.72);
    r0 = gap * (lines.length + (small ? 5 : 7));
    start = 88 * PAD; end = (small ? 3 : 5) * PAD;
    const top = txt.top - box.top;
    const A = small ? { x: W * 0.17, y: top - 62 } : { x: Math.min(txt.left - box.left + 470, W * 0.42), y: top + 26 };
    C = { x: A.x + r0 * 0.7071, y: A.y - r0 * 0.7071 };
  };

  let ink = [], far = [], hot = [];
  const paint = () => {
    const css = getComputedStyle(document.documentElement);
    const rgb = (name) => css.getPropertyValue(name).trim().slice(1).match(/../g).map((h) => parseInt(h, 16));
    ink = rgb('--line'); far = rgb('--line-far'); hot = rgb('--tile');
  };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  let active = 0, playing = !calm.matches, pointer = false, lastPointer = -1e9, lastChange = 0, born = performance.now();

  const show = (i, t) => {
    if (i === active && nowTitle.dataset.i === String(i)) return;
    active = i; lastChange = t;
    const p = papers[i];
    nowTitle.dataset.i = i; nowTitle.textContent = p.title; nowVenue.textContent = p.venue; now.href = p.url;
    if (p.lang) nowTitle.lang = p.lang; else nowTitle.removeAttribute('lang');
  };

  const draw = (t, dt) => {
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'middle';
    const dpr = canvas.width / W, arc = start - end, n = lines.length;
    let depth = 0;
    lines.forEach((l, i) => {
      const goal = i === active ? 1 : 0;
      l.w = dt === null ? goal : l.w + (goal - l.w) * (1 - Math.exp(-dt * 5));
      const h = gap * (1 + l.w * 0.75);
      depth += h; l.half = h / 2; l.r = r0 - depth + h / 2;
      if (playing && dt) l.phase += l.speed * dt * (1 + l.w * 0.8);

      const px = size * (1 + l.w * 0.6), wt = Math.round(500 + 300 * l.w);
      const at = (k) => (l.thin[k] + (l.bold[k] - l.thin[k]) * l.w) * px;
      const period = at(l.text.length), mid = l.r * arc / 2, reach = W + H;
      // Entrada: cada curva se escribe desde arriba, escalonada.
      const age = Math.max(0, (t - born) / 1000 - i * 0.045);
      const grown = calm.matches ? 1 : 1 - Math.pow(2, -9 * Math.min(1, age / 1.7)) * (age < 1.7 ? 1 : 0);
      const from = -mid - H, to = mid + reach, limit = from + (to - from) * grown;
      const color = mix(mix(ink, far, i / (n - 1)), hot, l.w).map(Math.round);
      ctx.fillStyle = `rgb(${color})`; ctx.font = `${wt} ${px.toFixed(2)}px ${FACE}`;

      const shift = (l.phase * px) % period;
      for (let base = from - shift; base < limit; base += period) {
        for (let k = 0; k < l.text.length; k++) {
          if (l.text[k] === ' ') continue;
          const s = base + at(k) + (at(k + 1) - at(k)) / 2;
          if (s > limit) break;
          if (s < from) continue;
          let a, x, y;
          if (s < -mid) { a = start; const d = s + mid; x = C.x - l.r * Math.sin(a) + d * Math.cos(a); y = C.y + l.r * Math.cos(a) + d * Math.sin(a); }
          else if (s > mid) { a = end; const d = s - mid; x = C.x - l.r * Math.sin(a) + d * Math.cos(a); y = C.y + l.r * Math.cos(a) + d * Math.sin(a); }
          else { a = start - (s + mid) / l.r; x = C.x - l.r * Math.sin(a); y = C.y + l.r * Math.cos(a); }
          if (x > W + 20) break;
          if (x < -20 || y < -20 || y > H + 20) continue;
          const c = Math.cos(a) * dpr, sn = Math.sin(a) * dpr;
          ctx.setTransform(c, sn, -sn, c, x * dpr, y * dpr);
          ctx.fillText(l.text[k], -(at(k + 1) - at(k)) / 2, 0);
        }
      }
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  // ¿Qué curva hay bajo el puntero?
  const pick = (e) => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left - C.x, y = e.clientY - b.top - C.y;
    const a = Math.atan2(-x, y), k = Math.max(end, Math.min(start, a));
    const r = k === a ? Math.hypot(x, y) : -x * Math.sin(k) + y * Math.cos(k);
    return lines.findIndex((l) => Math.abs(l.r - r) <= l.half);
  };

  let frame = 0, last = 0, seen = true;
  const settled = () => lines.every((l, i) => Math.abs(l.w - (i === active ? 1 : 0)) < 0.004);
  const tick = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; frame = 0;
    if (playing && !pointer && t - lastPointer > 2500 && t - lastChange > 4500 && !hero.querySelector('.now').matches(':hover, :focus-within')) show((active + 1) % papers.length, t);
    draw(t, calm.matches && !playing ? null : dt);
    if (seen && !document.hidden && (playing || !settled() || t - born < 3000)) wake();
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  const label = () => {
    button.classList.toggle('off', !playing);
    button.querySelector('span').textContent = playing ? button.dataset.pause : button.dataset.start;
  };
  button.addEventListener('click', () => { playing = !playing; lastChange = performance.now(); label(); wake(); });
  canvas.addEventListener('pointermove', (e) => {
    const i = pick(e); pointer = i >= 0 && e.pointerType === 'mouse'; lastPointer = performance.now();
    canvas.classList.toggle('on', pointer);
    if (pointer) show(i, lastPointer);
    wake();
  });
  canvas.addEventListener('pointerleave', () => { pointer = false; lastPointer = performance.now(); canvas.classList.remove('on'); });
  canvas.addEventListener('click', (e) => {
    const i = pick(e); if (i < 0) return;
    if (e.pointerType === 'touch') { lastPointer = performance.now(); show(i, lastPointer); wake(); } else location.href = papers[i].url;
  });
  new ResizeObserver(() => { layout(); wake(); }).observe(hero);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { last = performance.now(); wake(); } }).observe(hero);
  document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
  dark.addEventListener('change', () => { paint(); wake(); });
  calm.addEventListener('change', () => { playing = !calm.matches; label(); wake(); });

  layout(); paint(); label(); button.hidden = false; show(0, performance.now()); born = lastChange = performance.now(); wake();
})();
