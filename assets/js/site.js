(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const show = (e) => { if (e) e.hidden = false; };

  const pubs = $('[data-pubs]');
  if (pubs) {
    const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const items = $$('li[data-topics]', pubs).map((el) => ({
      el, topics: el.dataset.topics.split(' '),
      text: norm([$('h4', el), $('.venue', el), $('.auth', el), el.closest('.year').querySelector('h3')].map((n) => n.textContent).join(' ')),
    }));
    const q = $('#q'), chips = $$('[data-topic]', pubs);
    let topic = '';
    const run = () => {
      const words = norm(q.value).split(/\s+/).filter(Boolean);
      let n = 0;
      for (const i of items) {
        const ok = (!topic || i.topics.includes(topic)) && words.every((w) => i.text.includes(w));
        i.el.hidden = !ok; n += ok;
      }
      for (const y of $$('[data-year]', pubs)) y.hidden = !$('li:not([hidden])', y);
      for (const c of chips) c.setAttribute('aria-pressed', c.dataset.topic === topic);
      $('[data-count]', pubs).textContent = `${n} ${n === 1 ? pubs.dataset.one : pubs.dataset.many}`;
      $('[data-empty]', pubs).hidden = n > 0;
    };
    q.addEventListener('input', run);
    for (const c of chips) c.addEventListener('click', () => { topic = c.dataset.topic; run(); });
    $('[data-reset]', pubs).addEventListener('click', () => { topic = ''; q.value = ''; run(); q.focus(); });
    show($('.find', pubs)); run();
  }

  if (navigator.clipboard) for (const b of $$('.copy')) {
    const label = b.firstChild, idle = label.textContent;
    show(b);
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.cite); label.textContent = b.dataset.ok; }
      catch { label.textContent = b.dataset.bad; }
      setTimeout(() => { label.textContent = idle; }, 2500);
    });
  }

  // El correo va cifrado (AES-GCM) y la clave no está en la página: es la respuesta de quien pregunta.
  const ask = $('[data-ask]');
  if (ask && window.crypto?.subtle && !navigator.webdriver) {
    const open = $('[data-open]', ask), box = $('div', ask), input = $('input', ask), go = $('.btn', ask), say = $('[role=status]', ask);
    const bytes = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0));
    show(ask);
    open.addEventListener('click', (e) => { if (!e.isTrusted) return; open.hidden = true; box.hidden = false; input.focus(); });
    ask.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!e.isTrusted || go.disabled) return;
      const word = input.value.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();
      go.disabled = true; say.textContent = ask.dataset.wait;
      try {
        const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(word), 'PBKDF2', false, ['deriveKey']);
        const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(ask.dataset.salt), iterations: +ask.dataset.rounds }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
        const mail = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(ask.dataset.iv) }, key, bytes(ask.dataset.box))).trim();
        const a = document.createElement('a');
        a.className = 'mail'; a.href = `mailto:${mail}`; a.textContent = mail;
        ask.replaceWith(a); a.focus();
      } catch { say.textContent = ask.dataset.bad; go.disabled = false; input.select(); }
    });
  }

  // Las curvas de FORECAST se dibujan la primera vez que se ven.
  const fc = $('[data-draw]');
  if (fc && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    fc.classList.add('wait');
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { fc.classList.replace('wait', 'draw'); o.disconnect(); } }, { threshold: 0.35 }).observe(fc);
  }

  for (const b of $$('[data-print]')) { show(b); b.addEventListener('click', () => window.print()); }

  // Retira el service worker de la web anterior en visitantes que ya lo tenían.
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.update().catch(() => {}))).catch(() => {});
})();
