// Mapa de curvas de indiferencia: cada curva es el título de un artículo de la lista de publicaciones.
(async () => {
  const hero = document.querySelector('[data-hero]'), canvas = document.querySelector('[data-map]');
  if (!canvas) return;
  // Con WebGL todas las letras van a la gráfica en una sola orden. Si no hay gráfica real se usa 2D, que ahí es más rápido.
  const hardware = () => {
    const g = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!g) return false;
    const info = g.getExtension('WEBGL_debug_renderer_info'), card = String(g.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : g.RENDERER));
    g.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|software|basic render/i.test(card);
  };
  const gl = hardware() && canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true });
  const flat = gl ? null : canvas.getContext('2d'), ctx = document.createElement('canvas').getContext('2d');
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

  let stale = true, lite = false, slow = 0, frames = 0;
  const lens = { x: 0, y: 0, vx: 0, vy: 0, r: 0, on: false };
  const top = document.querySelector('.top'), bar = top.querySelector('.top-in'), panel = hero.querySelector('.now');
  let aim = null, floor = 0, roof = 0, name = { r: 0, t: 0 };
  let W = 0, H = 0, size = 0, gap = 0, C = { x: 0, y: 0 }, r0 = 0, start = 0, end = 0;
  const layout = () => {
    const box = hero.getBoundingClientRect(), txt = anchor.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, lite ? 1 : 2, Math.max(1, Math.sqrt(4.2e6 / (box.width * box.height))));
    W = box.width; H = box.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const small = W < 705;
    size = small ? 14.5 : Math.max(16, Math.min(21, W / 72));
    gap = size * (small ? 1.56 : 1.72);
    r0 = gap * (lines.length + (small ? 5 : 7));
    start = 88 * PAD; end = (small ? 3 : 5) * PAD;
    const head = txt.top - box.top;
    const A = small ? { x: W * 0.17, y: head - 62 } : { x: Math.min(txt.left - box.left + 470, W * 0.42), y: head + 26 };
    lens.r = small ? 66 : Math.max(96, Math.min(150, W * 0.092));
    roof = top.offsetHeight + lens.r * 0.55;
    floor = (small ? head : panel.getBoundingClientRect().top - box.top) - lens.r * 0.8;
    const h1 = anchor.firstElementChild, range = document.createRange(); range.selectNodeContents(h1);
    name = { r: range.getBoundingClientRect().right - box.left, t: head };
    lens.on = false;
    C = { x: A.x + r0 * 0.7071, y: A.y - r0 * 0.7071 };
    stale = true;
  };

  let ink = [], far = [], hot = [];
  const paint = () => {
    const css = getComputedStyle(document.documentElement);
    const rgb = (name) => css.getPropertyValue(name).trim().slice(1).match(/../g).map((h) => parseInt(h, 16));
    ink = rgb('--line'); far = rgb('--line-far'); hot = rgb('--tile'); stale = true;
  };
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

  let active = 0, playing = !calm.matches, pointer = false, lastPointer = -1e9, lastChange = 0, born = performance.now();

  const show = (i, t) => {
    if (i === active && nowTitle.dataset.i === String(i)) return;
    active = i; lastChange = t;
    const p = papers[i];
    nowTitle.dataset.i = i; nowTitle.textContent = p.title; nowVenue.textContent = p.venue; now.href = p.url; moved = true;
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
  // Todo lo que no cambia de un fotograma a otro se dibuja una sola vez y después solo se copia.
  const sheet = (w, h, k) => { const c = document.createElement('canvas'); c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); const g = c.getContext('2d'); g.scale(k, k); return [c, g]; };
  const under = document.createElement('canvas'), uctx = under.getContext('2d');
  under.className = 'map lines'; canvas.before(under);
  let back = null, front = null, edge = 0;
  const layer = (old, c, put) => { c.className = 'lens'; c.style.width = c.style.height = `${edge * 2}px`; if (old) old.replaceWith(c); else put(c); return c; };

  const glass = (dpr) => {
    const r = lens.r, night = dark.matches; edge = r + 70;
    const disc = (g, fill) => { g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = fill; g.fill(); };
    let c, g, f;
    [c, g] = sheet(edge * 2, edge * 2, dpr); g.translate(edge, edge);
    g.shadowColor = night ? 'rgba(0,0,0,.55)' : 'rgba(18,62,90,.32)'; g.shadowBlur = 46 * dpr; g.shadowOffsetY = 20 * dpr;
    f = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r);
    f.addColorStop(0, night ? 'rgba(60,130,165,.55)' : 'rgba(255,255,255,.82)'); f.addColorStop(0.7, night ? 'rgba(28,80,108,.5)' : 'rgba(240,250,255,.55)'); f.addColorStop(1, night ? 'rgba(150,75,45,.5)' : 'rgba(255,214,190,.6)');
    disc(g, f); back = layer(back, c, (e) => canvas.before(e));
    // Borde grueso que recoge la luz y un reflejo arriba a la izquierda.
    [c, g] = sheet(edge * 2, edge * 2, dpr); g.translate(edge, edge);
    f = g.createRadialGradient(0, 0, r * 0.8, 0, 0, r);
    f.addColorStop(0, 'rgba(255,255,255,0)'); f.addColorStop(0.75, `rgba(255,255,255,${night ? 0.1 : 0.3})`); f.addColorStop(1, `rgba(255,255,255,${night ? 0.28 : 0.75})`);
    disc(g, f);
    f = g.createLinearGradient(-r, -r, r, r);
    f.addColorStop(0, `rgba(255,255,255,${night ? 0.8 : 1})`); f.addColorStop(0.45, 'rgba(255,255,255,.15)'); f.addColorStop(1, night ? 'rgba(243,154,115,.8)' : 'rgba(200,85,35,.55)');
    g.lineWidth = 1.75; g.strokeStyle = f; g.beginPath(); g.arc(0, 0, r - 0.9, 0, 7); g.stroke();
    g.lineCap = 'round'; g.lineWidth = r * 0.035; g.strokeStyle = `rgba(255,255,255,${night ? 0.45 : 0.9})`;
    g.beginPath(); g.arc(0, 0, r * 0.9, 3.55, 4.5); g.stroke(); front = layer(front, c, (e) => canvas.after(e));
  };
  // Curvas sin texto que siguen hacia fuera. Van en su propio lienzo, que no se vuelve a pintar.
  const contours = (dpr) => {
    under.width = canvas.width; under.height = canvas.height; uctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = uctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, `rgba(255,255,255,${dark.matches ? 0.16 : 0.75})`); g.addColorStop(1, dark.matches ? 'rgba(243,154,115,.3)' : 'rgba(190,80,35,.35)');
    uctx.strokeStyle = g; uctx.lineWidth = 1.25;
    for (let i = 1; i <= 7; i++) {
      const r = r0 + gap * i * 1.15; uctx.globalAlpha = 1 - i / 8.5; uctx.beginPath();
      const p = (a, d) => [C.x - r * Math.sin(a) + d * Math.cos(a), C.y + r * Math.cos(a) + d * Math.sin(a)];
      uctx.moveTo(...p(start, -H)); uctx.arc(C.x, C.y, r, start + Math.PI / 2, end + Math.PI / 2, true); uctx.lineTo(...p(end, W)); uctx.stroke();
    }
  };
  // Lámina de letras en los dos pesos, a tamaño suficiente para verse nítidas bajo la lente.
  const BIG = 1.34, STRIDE = 14;
  let cells = [], em = 1, data = new Float32Array(STRIDE * 4096), count = 0, buffer = null, scale = null;
  const compile = () => {
    const shader = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, `#version 300 es
      layout(location=0) in vec2 pos; layout(location=1) in vec4 mat; layout(location=2) in vec4 cell; layout(location=3) in vec4 tint;
      uniform vec2 view; uniform vec3 sheet; out vec2 uv; flat out vec4 ink;
      void main() {
        vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1);
        vec2 p = (q - .5) * cell.zw / sheet.z;
        vec2 at = pos + mat.xy * p.x + mat.zw * p.y;
        gl_Position = vec4(at / view * vec2(2, -2) + vec2(-1, 1), 0, 1);
        uv = (cell.xy + q * cell.zw) / sheet.xy; ink = vec4(tint.rgb * tint.a, tint.a);
      }`));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `#version 300 es
      precision mediump float; uniform sampler2D tex; in vec2 uv; flat in vec4 ink; out vec4 o;
      void main() { o = ink * texture(tex, uv, -.4).a; }`));
    gl.linkProgram(prog); gl.useProgram(prog);
    scale = { view: gl.getUniformLocation(prog, 'view'), sheet: gl.getUniformLocation(prog, 'sheet') };
    buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
    [[0, 2, 0], [1, 4, 2], [2, 4, 6], [3, 4, 10]].forEach(([i, n, at]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, at * 4); gl.vertexAttribDivisor(i, 1); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  const letters = (dpr) => {
    em = Math.ceil(size * BIG * dpr * 1.6);
    const wide = 2048, h = Math.ceil(em * 1.5), pad = Math.ceil(em * 0.15), jobs = []; let x = 0, y = 0;
    const all = new Set(lines.flatMap((l) => l.text)); all.delete(' ');
    cells = [500, 800].map((weight) => {
      ctx.font = `${weight} ${em}px ${FACE}`; const m = new Map();
      for (const ch of all) {
        const w = Math.ceil(ctx.measureText(ch).width) + pad * 2;
        if (x + w > wide) { x = 0; y += h; }
        m.set(ch, [x, y, w, h]); jobs.push([ch, x + w / 2, y + h / 2, weight]); x += w;
      }
      return m;
    });
    const [c, g] = sheet(wide, y + h, 1); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#fff';
    for (const [ch, jx, jy, weight] of jobs) { g.font = `${weight} ${em}px ${FACE}`; g.fillText(ch, jx, jy); }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(scale.view, W, H); gl.uniform3f(scale.sheet, c.width, c.height, em);
  };
  // Añade una letra: centro, matriz 2x2, peso (0 normal, 1 negrita), tamaño, color y opacidad.
  const put = (ch, x, y, a, b, c, d, bold, px, rgb, alpha) => {
    if (flat) {
      const k = canvas.width / W; flat.setTransform(a * k, b * k, c * k, d * k, x * k, y * k); flat.globalAlpha = alpha;
      flat.font = `${bold ? 800 : 500} ${px.toFixed(1)}px ${FACE}`; flat.fillStyle = `rgb(${rgb.map(Math.round)})`; flat.fillText(ch, 0, 0); return;
    }
    if (count * STRIDE === data.length) { const more = new Float32Array(data.length * 2); more.set(data); data = more; }
    const q = cells[bold].get(ch), o = count++ * STRIDE;
    data[o] = x; data[o + 1] = y; data[o + 2] = a * px; data[o + 3] = b * px; data[o + 4] = c * px; data[o + 5] = d * px;
    data[o + 6] = q[0]; data[o + 7] = q[1]; data[o + 8] = q[2]; data[o + 9] = q[3];
    data[o + 10] = rgb[0] / 255; data[o + 11] = rgb[1] / 255; data[o + 12] = rgb[2] / 255; data[o + 13] = alpha;
  };
  const flush = () => {
    if (flat) return;
    gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * STRIDE);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  };
  if (gl) {
    compile();
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); });
    canvas.addEventListener('webglcontextrestored', () => { compile(); stale = true; wake(); });
  }
  const prepare = (dpr) => { stale = false; glass(dpr); contours(dpr); if (gl) letters(dpr); };
  const WARM = [255, 122, 60], COOL = [31, 164, 255];

  // Zonas tapadas por el menú y la ficha: ahí no se dibujan letras y así no hace falta desenfocar en cada fotograma.
  let clear = null, holes = [];
  const cover = () => {
    const box = hero.getBoundingClientRect(), hole = (e) => { const q = e.getBoundingClientRect(); return [q.left - box.left, q.top - box.top, q.right - box.left, q.bottom - box.top]; };
    holes = [hole(panel)];
    // El menú solo necesita desenfoque cuando ya tiene texto de la página detrás.
    const free = anchor.getBoundingClientRect().top > bar.getBoundingClientRect().bottom + 4;
    if (free) holes.push(hole(bar));
    if (free !== clear) { clear = free; top.classList.toggle('clear', free); }
  };

  let drift = 0, moved = true;
  const draw = (t, dt) => {
    if (playing && dt) drift += dt * 1000;
    const dpr = canvas.width / W;
    if (stale) prepare(dpr);
    if (moved) { cover(); moved = false; }
    count = 0;
    if (flat) { flat.setTransform(1, 0, 0, 1, 0, 0); flat.clearRect(0, 0, canvas.width, canvas.height); flat.textBaseline = 'middle'; flat.textAlign = 'center'; }
    const arc = start - end, n = lines.length;
    if (!lines[0].r) lines.forEach((l, i) => { l.r = r0 - gap * (i + 0.5); });
    moveLens(t, dt);
    back.style.transform = front.style.transform = `translate3d(${(lens.x - edge).toFixed(2)}px,${(lens.y - edge).toFixed(2)}px,0)`;
    let depth = 0;
    lines.forEach((l, i) => {
      const goal = i === active ? 1 : 0;
      l.w = dt === null ? goal : l.w + (goal - l.w) * (1 - Math.exp(-dt * 5));
      const h = gap * (1 + l.w * 0.5);
      depth += h; l.half = h / 2; l.r = r0 - depth + h / 2;
      if (playing && dt) l.phase += l.speed * dt * (1 + l.w * 0.8);

      const px = size * (1 + l.w * (BIG - 1));
      const at = (k) => (l.thin[k] + (l.bold[k] - l.thin[k]) * l.w) * px;
      const period = at(l.text.length), mid = l.r * arc / 2, reach = W + H;
      // Entrada: cada curva se escribe desde arriba, escalonada.
      const age = Math.max(0, (t - born) / 1000 - i * 0.045);
      const grown = calm.matches ? 1 : 1 - Math.pow(2, -9 * Math.min(1, age / 1.7)) * (age < 1.7 ? 1 : 0);
      const from = -mid - H, to = mid + reach, limit = from + (to - from) * grown;
      const color = mix(mix(ink, far, i / (n - 1)), hot, l.w);
      // Durante el cambio de activo se funden los dos pesos de la letra.
      const w = l.w < 0.01 ? 0 : l.w > 0.99 ? 1 : l.w;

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
          let veil = 1;
          for (const q of holes) veil = Math.min(veil, 1 - Math.min(x - q[0], q[2] - x, y - q[1], q[3] - y) / 9);
          if (veil <= 0) continue;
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
          const ch = l.text[k];
          // Dispersión del color cerca del borde.
          if (split && !lite) {
            put(ch, x + ux * split, y + uy * split, c, sn, c2, s2, +(w > 0.5), px, WARM, 0.5);
            put(ch, x - ux * split, y - uy * split, c, sn, c2, s2, +(w > 0.5), px, COOL, 0.5);
          }
          if (w < 1) put(ch, x, y, c, sn, c2, s2, 0, px, color, (1 - w * w) * veil);
          if (w > 0) put(ch, x, y, c, sn, c2, s2, 1, px, color, w * veil);
        }
      }
    });
    flush();
  };

  // ¿Qué curva hay bajo el puntero?
  const pick = (e) => {
    const b = canvas.getBoundingClientRect(), x = e.clientX - b.left - C.x, y = e.clientY - b.top - C.y;
    const a = Math.atan2(-x, y), k = Math.max(end, Math.min(start, a));
    const r = k === a ? Math.hypot(x, y) : -x * Math.sin(k) + y * Math.cos(k);
    return lines.findIndex((l) => Math.abs(l.r - r) <= l.half);
  };

  let frame = 0, last = 0, seen = true;
  addEventListener('scroll', () => { moved = true; }, { passive: true });
  const settled = () => lines.every((l, i) => Math.abs(l.w - (i === active ? 1 : 0)) < 0.004) && Math.hypot(lens.vx, lens.vy) < 0.5;
  const tick = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; frame = 0;
    // En equipos lentos se quita el desenfoque y se baja la resolución del lienzo.
    if (!lite && playing && dt && t - born > 2500 && slow < 1.5) {
      frames++; slow += dt;
      if (slow >= 1.5 && slow / frames > 0.021) { lite = true; hero.classList.add('lite'); layout(); }
    }
    if (playing && !pointer && t - lastPointer > 2500 && t - lastChange > 4500 && !panel.matches(':hover, :focus-within')) show((active + 1) % papers.length, t);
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
  new ResizeObserver(() => { layout(); moved = true; wake(); }).observe(hero);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; hero.classList.toggle('away', !seen); if (seen) { last = performance.now(); wake(); } }).observe(hero);
  document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
  dark.addEventListener('change', () => { paint(); wake(); });
  calm.addEventListener('change', () => { playing = !calm.matches; label(); wake(); });

  layout(); paint(); label(); button.hidden = false; show(0, performance.now()); born = lastChange = performance.now(); wake();
})();
