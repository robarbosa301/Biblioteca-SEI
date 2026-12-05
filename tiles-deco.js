/* Desenhos dos cartões (estilo das capas da página inicial): figura principal + figuras menores + rabiscos claros */
(function () {
  const S = {
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    env: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    star: '<path d="M12 3c.6 4.2 1.8 5.4 6 6-4.2.6-5.4 1.8-6 6-.6-4.2-1.8-5.4-6-6 4.2-.6 5.4-1.8 6-6z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m5 12 4.5 4.5L19 7"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M14.5 9.2c-.6-.8-1.5-1.2-2.6-1.2-1.6 0-2.6.8-2.6 2s1 1.6 2.6 2 2.8.9 2.8 2.1-1.2 2-2.8 2c-1.2 0-2.2-.5-2.8-1.3M12 6.5V8M12 16v1.5"/>',
    chart: '<path d="M4 19h16M5 16l4-5 4 3 6-7"/><path d="M16 7h3v3"/>',
    cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    chat: '<path d="M5 6h14v9H10l-4 3v-3H5z"/><path d="M8.5 10.5h7"/>',
    book: '<path d="M4 5.5C7 4.5 9.5 4.8 12 6.5c2.5-1.7 5-2 8-1v13c-3-1-5.5-.7-8 1-2.5-1.7-5-2-8-1z"/><path d="M12 6.5v13"/>',
    pencil: '<path d="m15 4 5 5L9 20H4v-5z"/><path d="m13 6 5 5"/>',
    heart: '<path d="M12 19s-7-4.4-7-9.3A3.8 3.8 0 0 1 12 7.5a3.8 3.8 0 0 1 7 2.2C19 14.6 12 19 12 19z"/>',
    music: '<path d="M9 17V6l10-2v11"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="15" r="2"/>',
    inf: '<path d="M12 12c-2-2.8-3.6-4-5.4-4a4 4 0 0 0 0 8c1.8 0 3.4-1.2 5.4-4s3.6-4 5.4-4a4 4 0 0 1 0 8c-1.8 0-3.4-1.2-5.4-4z"/>',
    atom: '<ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>',
    sun: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    mega: '<path d="M4 10v4h3l7 4V6L7 10z"/><path d="M17 9.5a3.5 3.5 0 0 1 0 5"/>',
    abc: '<path d="M3 17l3-9 3 9M4 14h4M12 8v9h3a2.2 2.2 0 0 0 0-4.5h-3M12 12.5h2.6a2.2 2.2 0 0 0 0-4.5H12M22 9.3A3.5 3.5 0 1 0 22 15.7"/>',
    puzzle: '<path d="M5 8h3.5a2 2 0 1 1 4 0H16v3.5a2 2 0 1 0 0 4V19H5z"/>'
  };
  const M = {
    '📜': [['✒️', '🏫'], ['doc', 'check', 'star']], '✍️': [['📄', '🤝'], ['doc', 'pencil', 'check']], '🧾': [['💵', '🪙'], ['coin', 'doc', 'check']],
    '💳': [['📅', '💰'], ['cal', 'coin', 'chart']], '🎒': [['📚', '✏️'], ['book', 'pencil', 'star']], '👥': [['🎓', '📋'], ['chat', 'heart', 'star']],
    '💵': [['🪙', '🧾'], ['coin', 'chart', 'plus']], '💸': [['💼', '🧾'], ['coin', 'chart', 'check']], '🏢': [['🔑', '📄'], ['doc', 'coin', 'star']],
    '🧑‍💼': [['💼', '📋'], ['chart', 'chat', 'check']], '👩‍🏫': [['📚', '🍎'], ['book', 'abc', 'star']], '🧸': [['🎨', '🧩'], ['music', 'heart', 'star']],
    '✏️': [['📒', '🖍️'], ['abc', 'book', 'star']], '📘': [['🌍', '📐'], ['book', 'abc', 'plus']], '🔬': [['⚗️', '📐'], ['atom', 'chart', 'plus']],
    '🎓': [['📚', '🏆'], ['star', 'book', 'check']], '📩': [['📄', '✒️'], ['env', 'doc', 'star']], '📨': [['📄', '🏛️'], ['env', 'doc', 'check']],
    '💌': [['🎉', '📄'], ['env', 'heart', 'star']], '📢': [['💬', '🔔'], ['chat', 'mega', 'star']], '🗓️': [['⏰', '🎉'], ['cal', 'sun', 'star']],
    '🕘': [['📅', '🔔'], ['clock', 'cal', 'plus']], '🕒': [['📅', '🔔'], ['clock', 'cal', 'plus']], '📋': [['✂️', '🖍️'], ['check', 'pencil', 'star']],
    '📊': [['📈', '✅'], ['chart', 'check', 'plus']], '📝': [['✅', '📚'], ['doc', 'check', 'pencil']], '🪪': [['📸', '🏫'], ['doc', 'star', 'check']],
    '🚌': [['🍽️', '🎫'], ['coin', 'cal', 'plus']], '🗳️': [['✅', '📄'], ['check', 'doc', 'star']], '🖊️': [['📄', '✅'], ['doc', 'pencil', 'check']],
    '📎': [['📄', '🗂️'], ['doc', 'check', 'plus']], '💼': [['📄', '💵'], ['doc', 'coin', 'chart']], '👪': [['🏠', '💛'], ['heart', 'chat', 'star']],
    '🏷️': [['📦', '✅'], ['check', 'doc', 'plus']], '✅': [['📋', '⭐'], ['check', 'chart', 'star']], '⚠️': [['🔔', '📄'], ['mega', 'doc', 'plus']],
    '📁': [['🧾', '✅'], ['doc', 'check', 'plus']], '🗒️': [['✅', '📝'], ['check', 'chart', 'pencil']], '🤝': [['🌈', '🧩'], ['inf', 'heart', 'puzzle']],
    '🧭': [['🗺️', '⭐'], ['star', 'chart', 'plus']], '✨': [['⭐', '🎉'], ['star', 'plus', 'heart']], '🏫': [['📚', '🔔'], ['book', 'abc', 'star']]
  };
  const svg = (k, i) => `<svg class="dd dd${i}" viewBox="0 0 24 24">${S[k] || S.plus}</svg>`;
  const png = e => 'assets/emoji/' + [...e].filter(c => c !== '️').map(c => c.codePointAt(0).toString(16)).join('-') + '.png';
  const img = (e, cl) => `<img${cl ? ` class="${cl}"` : ''} src="${png(e)}" alt="" onerror="this.replaceWith(document.createTextNode('${e}'))">`;
  const ONDA = '<svg class="onda" viewBox="0 0 300 170" preserveAspectRatio="none"><defs><linearGradient id="dgA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5fe6ff"/><stop offset=".35" stop-color="#2fb4ff" stop-opacity=".9"/><stop offset=".75" stop-color="#1a78ff" stop-opacity=".35"/><stop offset="1" stop-color="#1a5bff" stop-opacity="0"/></linearGradient><linearGradient id="dgV" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a2a8a" stop-opacity="0"/><stop offset="1" stop-color="#061f6e" stop-opacity=".85"/></linearGradient><linearGradient id="dgB" x1="0" x2="1"><stop offset="0" stop-color="#3cc8ff" stop-opacity=".55"/><stop offset="1" stop-color="#2a7bff" stop-opacity="0"/></linearGradient><filter id="dgF"><feGaussianBlur stdDeviation="1.6"/></filter></defs><path d="M0 52 C55 40 120 70 300 150 L300 170 L0 170Z" fill="url(#dgB)" opacity=".55"/><path d="M0 78 C60 62 125 92 250 170 L0 170Z" fill="url(#dgA)"/><path d="M0 104 C55 94 110 120 190 170 L0 170Z" fill="url(#dgV)"/><path d="M0 77 C60 61 125 91 250 170" fill="none" stroke="#e6fcff" stroke-width="3" filter="url(#dgF)"/><path d="M0 77 C60 61 125 91 250 170" fill="none" stroke="#ffffff" stroke-width="1.1" opacity=".9"/><path d="M0 120 C40 112 80 130 120 170" fill="none" stroke="#8eeaff" stroke-width="1.2" opacity=".55"/></svg>';
  const LUZ = '<svg class="luz" viewBox="0 0 120 170" preserveAspectRatio="none"><defs><linearGradient id="dgC" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bff6ff" stop-opacity="0"/><stop offset=".45" stop-color="#8aeaff" stop-opacity=".9"/><stop offset="1" stop-color="#8aeaff" stop-opacity="0"/></linearGradient></defs><path d="M120 20 C80 40 50 80 30 150" fill="none" stroke="url(#dgC)" stroke-width="3"/><path d="M120 20 C80 40 50 80 30 150" fill="none" stroke="url(#dgC)" stroke-width="9" opacity=".25"/></svg>';
  const TROCA = { '👥': '🧑‍🎓' };
  const enfeita = el => { if (el.querySelector(':scope > .deco')) return; const ti = el.querySelector(':scope > .ti'); if (!ti) return;
    const k = ti.textContent.trim(), m = M[k] || M[k.replace(/️/g, '')] || [['⭐', '📄'], ['star', 'doc', 'plus']];
    const d = document.createElement('span'); d.className = 'deco'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = ONDA + LUZ + m[1].map((s, i) => svg(s, i + 1)).join('') + '<i class="dsp dsp1">+</i><i class="dsp dsp2">✦</i>' + m[0].map((e, i) => `<span class="dm dm${i + 1}">${img(e)}</span>`).join('');
    el.insertBefore(d, el.firstChild); ti.innerHTML = img(TROCA[k] || k);
    const em = el.querySelector(':scope > em'); if (em && /^(novo|abrir|ver|entrar)$/i.test(em.textContent.trim())) em.classList.add('em-acao'); };
  const tudo = r => (r.querySelectorAll ? r.querySelectorAll('.tile-doc') : []).forEach(enfeita);
  const ini = () => { tudo(document); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; if (n.classList.contains('tile-doc')) enfeita(n); tudo(n); }))).observe(document.body, { childList: true, subtree: true }); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ini); else ini();
})();
