(() => {
  const lang = document.documentElement.lang;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const show = (e) => { if (e) e.hidden = false; };

  // Plano coste-efectividad: 500 px = 1 AVAC, 470 px = 18.000 €, origen en (140, 385.6)
  const plane = $('[data-plane]');
  if (plane) {
    const range = $('#wtp', plane), line = $('.wtp', plane), dots = $$('circle', plane)
      .map((el) => ({ el, q: (el.cx.baseVal.value - 140) / 500, c: (385.6 - el.cy.baseVal.value) * 18000 / 470 }));
    const eur = new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0, useGrouping: 'always' });
    const pct = new Intl.NumberFormat(lang, { style: 'percent' });
    const draw = () => {
      const k = +range.value, y = (q) => 385.6 - q * k * 470 / 18000;
      const qMax = Math.min(0.8, k ? 14000 / k : 0.8), qMin = Math.max(-0.2, k ? -4000 / k : -0.2);
      line.setAttribute('d', `M${140 + qMin * 500} ${y(qMin)}L${140 + qMax * 500} ${y(qMax)}`);
      let n = 0;
      for (const d of dots) { const ok = d.q * k > d.c; d.el.classList.toggle('ok', ok); n += ok; }
      $('[data-wtp]', plane).textContent = eur.format(k);
      range.setAttribute('aria-valuetext', eur.format(k));
      $('[data-prob]', plane).textContent = pct.format(n / dots.length);
    };
    range.addEventListener('input', draw);
    show($('.ctl', plane)); show($('.prob', plane)); draw();
  }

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

  for (const b of $$('[data-print]')) { show(b); b.addEventListener('click', () => window.print()); }

  // Retira el service worker de la web anterior en visitantes que ya lo tenían.
  if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.update().catch(() => {}))).catch(() => {});
})();
