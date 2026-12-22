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

  let lite = false, slow = 0, frames = 0;
  const lens = { x: 0, y: 0, vx: 0, vy: 0, r: 0, on: false };
  let aim = null, floor = 0, roof = 0, name = { r: 0, t: 0 };
  let W = 0, H = 0, size = 0, gap = 0, C = { x: 0, y: 0 }, r0 = 0, start = 0, end = 0;
  const layout = () => {
    const box = hero.getBoundingClientRect(), txt = anchor.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, lite ? 1 : 2);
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
    lens.r = small ? 66 : Math.max(96, Math.min(150, W * 0.092));
    roof = document.querySelector('.top').offsetHeight + lens.r * 0.55;
    floor = (small ? top : hero.querySelector('.now').getBoundingClientRect().top - box.top) - lens.r * 0.8;
    const h1 = anchor.firstElementChild, range = document.createRange(); range.selectNodeContents(h1);
    name = { r: range.getBoundingClientRect().right - box.left, t: top };
    lens.on = false;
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

  // Punto de la curva activa donde descansa la lente, siempre dentro de la zona libre.
  const rest = (t) => {
    const r = lines[active].r, wish = (0.42 + 0.24 * Math.sin(t / 3700)) * start;
    let best = null, low = Infinity;
    for (let a = end; a <= start; a += 0.03) {
      const x = C.x - r * Math.sin(a), y = C.y + r * Math.cos(a);
      const out = Math.max(0, lens.r * 0.75 - x) + Math.max(0, x - W + lens.r * 1.1) + Math.max(0, roof - y) + Math.max(0, y - floor) + (x - lens.r < name.r ? Math.max(0, y + lens.r * 1.02 - name.t) : 0);
      const cost = Math.abs(a - wish) * 40 + out * 3;
      if (cost < low) { low = cost; best = { x, y }; }
    }
    return best;
  };
  const moveLens = (t, dt) => {
    if (!playing && !aim && lens.on) { lens.vx = lens.vy = 0; return; }
    const to = aim || rest(calm.matches ? 0 : drift);
    if (!lens.on || dt === null) { Object.assign(lens, { x: to.x, y: to.y, vx: 0, vy: 0, on: true }); return; }
    // Muelle amortiguado, en pasos cortos para que sea estable.
    const k = aim ? 90 : 9, c = 2 * Math.sqrt(k) * (aim ? 0.8 : 1);
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      lens.vx += ((to.x - lens.x) * k - lens.vx * c) * h; lens.vy += ((to.y - lens.y) * k - lens.vy * c) * h;
      lens.x += lens.vx * h; lens.y += lens.vy * h;
    }
  };
  const disc = (fill) => { ctx.beginPath(); ctx.arc(lens.x, lens.y, lens.r, 0, 7); ctx.fillStyle = fill; ctx.fill(); };
  const glassBack = () => {
    const { x, y, r } = lens, night = dark.matches;
    ctx.save(); ctx.shadowColor = night ? 'rgba(0,0,0,.55)' : 'rgba(18,62,90,.32)'; ctx.shadowBlur = 46; ctx.shadowOffsetY = 20;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r);
    g.addColorStop(0, night ? 'rgba(60,130,165,.55)' : 'rgba(255,255,255,.82)'); g.addColorStop(0.7, night ? 'rgba(28,80,108,.5)' : 'rgba(240,250,255,.55)'); g.addColorStop(1, night ? 'rgba(150,75,45,.5)' : 'rgba(255,214,190,.6)');
    disc(g); ctx.restore();
  };
  const glassFront = () => {
    const { x, y, r } = lens, night = dark.matches;
    // Borde grueso que recoge la luz y un reflejo arriba a la izquierda.
    let g = ctx.createRadialGradient(x, y, r * 0.8, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, `rgba(255,255,255,${night ? 0.1 : 0.3})`); g.addColorStop(1, `rgba(255,255,255,${night ? 0.28 : 0.75})`);
    disc(g);
    g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, `rgba(255,255,255,${night ? 0.8 : 1})`); g.addColorStop(0.45, 'rgba(255,255,255,.15)'); g.addColorStop(1, night ? 'rgba(243,154,115,.8)' : 'rgba(200,85,35,.55)');
    ctx.lineWidth = 1.75; ctx.strokeStyle = g; ctx.beginPath(); ctx.arc(x, y, r - 0.9, 0, 7); ctx.stroke();
    ctx.lineCap = 'round'; ctx.lineWidth = r * 0.035; ctx.strokeStyle = `rgba(255,255,255,${night ? 0.45 : 0.9})`;
    ctx.beginPath(); ctx.arc(x, y, r * 0.9, 3.55, 4.5); ctx.stroke();
  };
  // Curvas sin texto que siguen hacia fuera y pasan por detrás del cristal.
  const contours = () => {
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, `rgba(255,255,255,${dark.matches ? 0.16 : 0.75})`); g.addColorStop(1, dark.matches ? 'rgba(243,154,115,.3)' : 'rgba(190,80,35,.35)');
    ctx.strokeStyle = g;
    for (let i = 1; i <= 7; i++) {
      const r = r0 + gap * i * 1.15; ctx.globalAlpha = 1 - i / 8.5; ctx.lineWidth = 1.25; ctx.beginPath();
      const p = (a, d) => [C.x - r * Math.sin(a) + d * Math.cos(a), C.y + r * Math.cos(a) + d * Math.sin(a)];
      ctx.moveTo(...p(start, -H)); ctx.arc(C.x, C.y, r, start + Math.PI / 2, end + Math.PI / 2, true); ctx.lineTo(...p(end, W)); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };

  let drift = 0;
  const draw = (t, dt) => {
    if (playing && dt) drift += dt * 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.textBaseline = 'middle';
    const dpr = canvas.width / W, arc = start - end, n = lines.length;
    contours(); if (!lines[0].r) lines.forEach((l, i) => { l.r = r0 - gap * (i + 0.5); });
    moveLens(t, dt); glassBack();
    let depth = 0;
    lines.forEach((l, i) => {
      const goal = i === active ? 1 : 0;
      l.w = dt === null ? goal : l.w + (goal - l.w) * (1 - Math.exp(-dt * 5));
      const h = gap * (1 + l.w * 0.5);
      depth += h; l.half = h / 2; l.r = r0 - depth + h / 2;
      if (playing && dt) l.phase += l.speed * dt * (1 + l.w * 0.8);

      const px = size * (1 + l.w * 0.34), wt = Math.round(500 + 300 * l.w);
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
          const half = (at(k + 1) - at(k)) / 2;
          // Refracción: aumenta en el centro de la lente y comprime en el borde.
          let split = 0, ux = 0, uy = 0, c = Math.cos(a), sn = Math.sin(a), c2 = -sn, s2 = c;
          const lx = x - lens.x, ly = y - lens.y, u = Math.hypot(lx, ly) / lens.r;
          if (u < 1) {
            const m = 0.85, f = (1 + m) / (1 + m * u);
            x = lens.x + lx * f; y = lens.y + ly * f;
            // Cada letra se estira igual que el espacio: f en tangencial, f/(1+mu) en radial.
            const d = u * lens.r || 1, dr = f / (1 + m * u) - f; ux = lx / d; uy = ly / d;
            const p = (ux * c + uy * sn) * dr, q = (ux * c2 + uy * s2) * dr;
            c = c * f + ux * p; sn = sn * f + uy * p; c2 = c2 * f + ux * q; s2 = s2 * f + uy * q;
            if (u > 0.4) split = (u - 0.4) * 3.2;
          }
          if (split) {
            // Dispersión del color cerca del borde.
            ctx.globalAlpha = 0.5;
            for (const [off, tone] of [[split, '#ff7a3c'], [-split, '#1fa4ff']]) {
              ctx.fillStyle = tone; ctx.setTransform(c * dpr, sn * dpr, c2 * dpr, s2 * dpr, (x + ux * off) * dpr, (y + uy * off) * dpr); ctx.fillText(l.text[k], -half, 0);
            }
            ctx.globalAlpha = 1; ctx.fillStyle = `rgb(${color})`;
          }
          ctx.setTransform(c * dpr, sn * dpr, c2 * dpr, s2 * dpr, x * dpr, y * dpr);
          ctx.fillText(l.text[k], -half, 0);
        }
      }
    });
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    glassFront();
  };

  // ¿Qué curva hay bajo el puntero?
  const pick = (e) => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left - C.x, y = e.clientY - b.top - C.y;
    const a = Math.atan2(-x, y), k = Math.max(end, Math.min(start, a));
    const r = k === a ? Math.hypot(x, y) : -x * Math.sin(k) + y * Math.cos(k);
    return lines.findIndex((l) => Math.abs(l.r - r) <= l.half);
  };

  let frame = 0, last = 0, seen = true;
  const settled = () => lines.every((l, i) => Math.abs(l.w - (i === active ? 1 : 0)) < 0.004) && Math.hypot(lens.vx, lens.vy) < 0.5;
  const tick = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; frame = 0;
    // En equipos lentos se quita el desenfoque y se baja la resolución del lienzo.
    if (!lite && playing && dt && t - born > 2500 && frames < 90) {
      frames++; slow += dt;
      if (frames === 90 && slow / frames > 0.026) { lite = true; hero.classList.add('lite'); layout(); }
    }
    if (playing && !pointer && t - lastPointer > 2500 && t - lastChange > 4500 && !hero.querySelector('.now').matches(':hover, :focus-within')) show((active + 1) % papers.length, t);
    draw(t, calm.matches && !playing ? null : dt);
    if (seen && !document.hidden && (playing || !settled() || t - born < 3000)) wake();
  };
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  const label = () => {
    button.classList.toggle('off', !playing); hero.classList.toggle('still', !playing);
    button.querySelector('span').textContent = playing ? button.dataset.pause : button.dataset.start;
  };
  button.addEventListener('click', () => { playing = !playing; lastChange = performance.now(); label(); wake(); });
  canvas.addEventListener('pointermove', (e) => {
    const i = pick(e); pointer = i >= 0 && e.pointerType === 'mouse'; lastPointer = performance.now();
    const b = canvas.getBoundingClientRect(); aim = i >= 0 ? { x: e.clientX - b.left, y: e.clientY - b.top } : null;
    canvas.classList.toggle('on', pointer);
    if (pointer) show(i, lastPointer);
    wake();
  });
  canvas.addEventListener('pointerleave', () => { pointer = false; aim = null; lastPointer = performance.now(); canvas.classList.remove('on'); });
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
