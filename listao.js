/* Listão dos Aprovados: arte no estilo post (cores neon), em folhas A4 para montar ou numa impressão só */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TURMAS = ['Maternal', 'Pré I', 'Pré II', '1º ano', '2º ano', '3º ano', '4º ano', '5º ano', '6º ano', '7º ano', '8º ano', '9º ano', '1ª série (Médio)', '2ª série (Médio)', '3ª série (Convênio)', 'Pré-vestibular'];
  // cor clara (fundo dos nomes) e cor forte (faixa da turma), em neon
  const NEON = [['#fff35c', '#ffd600'], ['#ff9be8', '#ff2bd6'], ['#8ff8ff', '#00d9ff'], ['#b8ff7a', '#39e600'], ['#ffc46b', '#ff7b00'], ['#d7b8ff', '#9d5cff']];
  const neonDe = t => NEON[Math.max(0, TURMAS.indexOf(t)) % NEON.length];
  const clarear = (h, k) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (255 - v) * k)); return '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''); };
  const GRITOS = ['Arrasaram! 🚀', 'Turma nota mil! ✨', 'Missão cumprida! ✅', 'Que orgulho! 💙', 'Bora pro próximo! 🔥', 'Vocês brilharam! 🌟', 'Show de turma! 🎉', 'Mandaram bem! 👏'];
  // tamanhos: colunas × linhas de folhas A4 e a folha em pé (p) ou deitada (l), para o painel em pé
  const TAM = [['1 folha A4', 1, 1, 'p'], ['2 folhas · A3', 1, 2, 'l'], ['4 folhas · A2', 2, 2, 'p'], ['8 folhas · A1', 2, 4, 'l'], ['9 folhas · 3 × 3', 3, 3, 'p'], ['16 folhas · A0', 4, 4, 'p']];
  const M = 7; // margem de corte em cada folha (mm)
  const CHAVE = 'sei-listao';
  const anoPad = () => { const d = new Date(); return String(d.getMonth() >= 8 ? d.getFullYear() : d.getFullYear() - 1); };
  const PADRAO = { titulo: 'APROVADOS', chamada: 'É OFICIAL: VOCÊS PASSARAM! 🎉', sub: 'Cada nome aqui é uma conquista. Orgulho do SEI! 💙', balao: 'Eu sabia que vocês conseguiam! 😄',
    fala1: 'Professores: Vocês arrasaram! 👏', fala2: 'Famílias: Que orgulho de vocês! 💙', tags: '#AprovadosSEI #FamíliaSEI #OrgulhoSEI' };
  let st = Object.assign({ ano: anoPad(), modo: 'turma', tam: 0, ori: 'p', fundo: 'arte', turmas: [], tipo: 'aprovados', tituloRes: 'RESULTADO FINAL' }, PADRAO);
  try { const s = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (s) { if (!s.arteV1) { s.fundo = 'arte'; s.arteV1 = 1; } st = Object.assign(st, s); } } catch (e) {}
  const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch (e) {} };
  // listão de resultados: situação em cada disciplina e o resultado final
  const SIGLA = { 'língua portuguesa': 'L.POR', 'português': 'L.POR', 'arte': 'ART', 'artes': 'ART', 'história': 'HIS', 'geografia': 'GEO', 'matemática': 'MAT', 'ciências': 'CIE', 'educação física': 'ED.FI', 'inglês': 'ING', 'língua inglesa': 'ING', 'espanhol': 'ESP', 'ensino religioso': 'E.REL', 'biologia': 'BIO', 'física': 'FIS', 'química': 'QUI', 'filosofia': 'FIL', 'sociologia': 'SOC', 'literatura': 'LIT', 'redação': 'RED', 'estudos amazônicos': 'E.AM', 'educação financeira': 'E.FIN', 'empreendedorismo': 'EMP', 'informática': 'INF' };
  const ORD_SG = ['L.POR', 'LIT', 'RED', 'ART', 'HIS', 'GEO', 'MAT', 'CIE', 'BIO', 'FIS', 'QUI', 'ED.FI', 'ING', 'ESP', 'E.REL', 'FIL', 'SOC', 'E.AM', 'E.FIN', 'EMP', 'INF'];
  const siglaDe = n => SIGLA[(n || '').toLowerCase().trim()] || (n || '').trim().slice(0, 3).toUpperCase();
  const ordenaSg = l => [...new Set(l)].sort((a, b) => (ORD_SG.indexOf(a) + 1 || 99) - (ORD_SG.indexOf(b) + 1 || 99));
  const SG_PAD = 'L.POR, ART, HIS, GEO, MAT, CIE, ED.FI, ING';
  const RES_OP = ['', 'Aprovado(a)', 'Recuperação', 'Reprovado(a)', 'Desistente', 'Transferido(a)', 'Remanejado(a)'], RES_ESP = ['Desistente', 'Transferido(a)', 'Remanejado(a)'];
  const RES_COR = { 'Aprovado(a)': '#1565c0', 'Recuperação': '#c77700', 'Reprovado(a)': '#c62828' };
  const sgDe = t => (t.discs || SG_PAD).split(',').map(x => x.trim()).filter(Boolean);
  const linhasDe = t => (t.res || []).filter(l => l.n && l.n.trim());
  const ehRes = () => st.tipo === 'resultado';
  const nomesDe = t => (t.nomes || '').split(/\r?\n/).map(s => s.replace(/^\s*\d+[\s.)-]*/, '').replace(/\s*\*+\s*$/, '').trim()).filter(Boolean);

  /* ---------- medidas ---------- */
  function medidas() {
    const [, c0, r0, o0] = TAM[st.tam] || TAM[2]; const deitado = st.ori === 'l';
    const c = deitado ? r0 : c0, r = deitado ? c0 : r0, o = deitado ? (o0 === 'p' ? 'l' : 'p') : o0;
    const m = c * r === 1 ? 0 : M, pw = o === 'p' ? 210 : 297, ph = o === 'p' ? 297 : 210, tw = pw - 2 * m, th = ph - 2 * m;
    return { m, c, r, o, pw, ph, tw, th, W: c * tw, H: r * th, Wf: c * pw, Hf: r * ph };
  }

  /* ---------- a arte ---------- */
  // fundo com as disciplinas: Matemática, Português, Ciências, Física, Química, História, Geografia, Inglês, Arte, Ed. Física, Filosofia…
  const DISC = ['π', '📐', '∑', '√x', '➗', 'x²', 'Aa', '📖', '✍️', '🧬', '🔬', '🌱', '⚛️', 'E=mc²', '🧲', '🧪', 'H₂O', '⚗️', '🏛️', '📜', '🌎', '🧭', '🗺️', 'Hello!', 'ABC', '🎨', '🎭', '⚽', '🏅', '💭', '🌳', '🦜', '🎵', '💡', '🔭', 'Δ', '∞', '📊', '🖋️', '🧮'];
  function fundoDisc(W, H, festa) {
    let s = 11, h = ''; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280, base = Math.min(W, H), cel = base * .1, tam = base * .042;
    const cs = festa ? ['#7df9ff', '#ff7ae0', '#fff35c', '#b8ff7a', '#d7b8ff'] : ['#00a7c4', '#d61fb0', '#c9a800', '#2fa800', '#7a3dff']; let i = 0;
    for (let y = -cel * .3; y < H; y += cel) for (let x = -cel * .3; x < W; x += cel) { const t = DISC[i++ % DISC.length], emo = /\p{Extended_Pictographic}/u.test(t), dx = x + rnd() * cel * .55, dy = y + rnd() * cel * .55;
      h += `<span style="position:absolute;left:${dx}mm;top:${dy}mm;font-size:${tam * (emo ? 1 : .8) * (.8 + rnd() * .5)}mm;transform:rotate(${(rnd() - .5) * 40}deg);opacity:${festa ? (emo ? .22 : .38) : (emo ? .14 : .22)};color:${cs[i % cs.length]};font-family:SeiRubik,Arial Black,sans-serif;white-space:nowrap">${t}</span>`; }
    return h;
  }
  const tabelaRes = (t, lw) => { const ck = { ok: '<b class="zr-ok">✓</b>', x: '<b class="zr-x">✗</b>' }, wc = lw * .38 / Math.max(1, t.sg.length);
    const cols = `grid-template-columns:${lw * .065}mm ${lw * .395}mm ${t.sg.map(() => wc + 'mm').join(' ')} ${lw * .16}mm`;
    const cab2 = `<div class="zr-l zr-h" style="${cols}"><span class="zr-n">Nº</span><span class="zr-a">NOME</span>${t.sg.map(x => `<span>${esc(x)}</span>`).join('')}<span class="zr-r">RESULTADO</span></div>`;
    return `<div class="zr-t" style="width:${lw}mm">${cab2}${t.res.map((l, i) => `<div class="zr-l" style="${cols}"><span class="zr-n">${String(i + 1).padStart(2, '0')}</span><span class="zr-a">${esc(l.n.toUpperCase())}</span>${RES_ESP.includes(l.r) ? `<span class="zr-e" style="grid-column:3 / -1">${esc((l.o || l.r).toUpperCase())}</span>` : `${t.sg.map(x => `<span class="zr-c">${ck[(l.m || {})[x]] || ''}</span>`).join('')}<span class="zr-r" style="color:${RES_COR[l.r] || '#1d2b4f'}">${esc((l.r || '').toUpperCase())}</span>`}</div>`).join('')}</div>`; };
  // ajusta a letra da tabela para ocupar o papel sem passar
  function ajustarRes(el) { const c = el.querySelector('.cz-corpo'), t = el.querySelector('.zr-t'); let lo = 1.6, hi = 6;
    const cabe = f => { t.style.fontSize = f + 'mm'; return t.offsetHeight <= c.clientHeight + 1 && [...t.querySelectorAll('.zr-a,.zr-r,.zr-h span')].every(x => x.scrollWidth <= x.clientWidth + 1); };
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (cabe(m)) lo = m; else hi = m; } cabe(lo);
    const ls = [...t.querySelectorAll('.zr-l:not(.zr-h)')], sobra = c.clientHeight - t.offsetHeight - 4; if (sobra > 0 && ls.length) { const ex = Math.min(sobra / ls.length, t.querySelector('.zr-l').offsetHeight * 1.2); ls.forEach(l => { l.style.minHeight = (l.offsetHeight + ex * .7) + 'px'; l.style.marginBottom = 'calc(.25em + ' + ex * .3 + 'px)'; }); }
    return [lo, 1]; }
  // estilo "arte nova": mesmo visual dos certificados (fundo da arte, emblema, papel cortado, mascote e rodapé)
  function montarArte(lista, W, H) {
    const s = Math.min(W, H * .78), p = s * .045, uma = st.modo === 'turma' && lista.length === 1 || ehRes(), tot = ehRes() ? lista[0].res.filter(l => l.r === 'Aprovado(a)').length : lista.reduce((a, t) => a + t.nomes.length, 0);
    const hero = Math.min(H * .34, W * .5), rod = Math.max(s * .07, 10), moldura = s * .018;
    const titulo = ehRes() ? (st.tituloRes || 'RESULTADO FINAL') : (st.titulo || 'APROVADOS'); const tit = Math.min(hero * .34, (W * .6) / (Math.max(5, titulo.length) * .72));
    const el = document.createElement('div'); el.className = 'cz arte' + (uma ? ' cz-uma' : '');
    Object.assign(el.style, { width: W + 'mm', height: H + 'mm', padding: `${moldura * 2.2}mm ${p}mm 0` });
    const rot = uma ? `${esc(lista[0].turma)} · ${esc(st.ano)}` : `Ano letivo ${esc(st.ano)}`;
    el.innerHTML = `<img class="za-fundo" src="assets/certificados/fundo-listao.jpg?v=5" alt=""><div class="za-veu"></div><div class="za-moldura" style="inset:${moldura}mm;border-width:${moldura * .3}mm;border-radius:${moldura * 1.2}mm"></div>
      <div class="za-papel-logo" style="left:${p * .4}mm;top:${moldura * 1.5}mm;width:${hero * .69}mm;height:${hero * .47}mm"></div><img class="za-logo" src="assets/docs/logo-sei.png" alt="" style="left:${p * .4 + hero * .05}mm;top:${moldura * 1.5 + hero * .027}mm;width:${hero * .59}mm">
      <div class="za-qt" style="right:${p * .7}mm;top:${moldura * 2.4}mm;font-size:${hero * .06}mm"><b style="font-size:2.3em;line-height:.9;display:block">${tot}</b>aprovado${tot === 1 ? '' : 's'} 🎓</div>
      <div class="za-hero" style="height:${hero}mm"><img class="za-pincelada" src="assets/certificados/pincel-azul.webp?v=1" alt="" style="width:${W * .95}mm;top:${hero * .08}mm">
        <img class="za-estrela" src="assets/certificados/estrela.webp?v=2" alt="" style="height:${hero * .5}mm">
        <b class="za-tit" style="font-size:${tit}mm;margin-top:-${hero * .09}mm">${esc(titulo)}</b>
        <div class="za-pincel" style="font-size:${hero * .115}mm;margin-top:-${hero * .1}mm;padding-top:${hero * .07}mm;background-image:url(assets/certificados/pincel.webp?v=1)">${rot}</div>
        <img class="za-selo" src="assets/docs/selo-n1.png?v=1" alt="Nº 1 em aprovação" style="width:${W * .44}mm;margin-top:${hero * .045}mm"></div>
      <img class="za-medalha" src="assets/certificados/medalha.webp?v=2" alt="" style="left:${p * .15}mm;top:${moldura * 2.2 + hero * .86}mm;width:${hero * .24}mm">
      <img class="za-masc3" src="assets/docs/mascote-sei.png?v=14" alt="" style="right:${p * .3}mm;top:${moldura * 2.2 + hero * .6}mm;height:${hero * .5}mm">
      <div class="za-papel" style="padding:${p * .75}mm ${p * .85}mm ${p * .6}mm ${p * .85}mm;margin-bottom:${p * .35}mm"><div class="cz-corpo">${ehRes() ? tabelaRes(lista[0], W - 2 * p - 2 * p * .85 - 2) : '<div class="cz-cols"></div>'}</div></div>
      
      <div class="za-rod" style="height:${rod}mm;font-size:${Math.min(rod * .24, (W - 2 * p) / 70)}mm;margin:0 -${p}mm;padding:0 ${p}mm"><span>📍 Travessa Padre Sátiro, nº 442 · São Miguel do Guamá – PA</span><span>📞 (91) 9 8124-8323</span><span>📷 @_sei01</span><span class="za-frase">INCENTIVO É SÓ PARA <b>QUEM ACREDITA.</b></span></div>`;
    return { el, p };
  }
  function montar(lista, W, H) {
    if (st.fundo === 'arte' || ehRes()) return montarArte(lista, W, H);
    const deitado = W > H, s = Math.min(W, H * .78), p = s * .035, festa = st.fundo !== 'leve', uma = st.modo === 'turma' && lista.length === 1;
    const topo = s * .075, hero = deitado ? Math.min(H * .3, W * .18) : Math.min(H * .25, W * .36), rod = Math.max(s * .06, 10);
    const el = document.createElement('div'); el.className = 'cz ' + (festa ? 'festa' : 'leve') + (uma ? ' cz-uma' : '');
    Object.assign(el.style, { width: W + 'mm', height: H + 'mm', padding: `0 ${p}mm` });
    const palco = hero * 1.05, livre = W - 2 * p - palco - p, tot = lista.reduce((a, t) => a + t.nomes.length, 0);
    const tit = Math.min(hero * .3, livre / (Math.max(5, (st.titulo || 'APROVADOS').length) * .7)), lin = Math.min(hero * .075, livre / 26);
    const mh = hero * .8, deg = [hero * .1, hero * .16, hero * .07]; // altura do mascote e dos degraus do pódio
    el.innerHTML = `<div class="cz-disc">${fundoDisc(W, H, festa)}</div>
      <div class="cz-topo" style="height:${topo}mm;font-size:${topo * .3}mm;margin:0 -${p}mm;padding:0 ${p}mm">
        <span class="cz-avatar" style="width:${topo * .72}mm;height:${topo * .72}mm"><img src="assets/docs/logo-sei.png" alt="" style="width:80%"></span>
        <span class="cz-perfil"><b>Sistema de Ensino Incentivo 💙</b><small>@_sei01 · São Miguel do Guamá – PA</small></span><span class="cz-pontos">• • •</span></div>
      <div class="cz-hero" style="height:${hero}mm;gap:${p}mm;margin:${p * .35}mm 0 ${p * .45}mm">
        <div class="cz-palco" style="width:${palco}mm;height:${hero}mm">
          <div class="cz-podio" style="height:${deg[1]}mm">${[1, 0, 2].map(k => `<span class="g${k}" style="height:${deg[k]}mm;font-size:${deg[k] * .55}mm">${k + 1}º</span>`).join('')}</div>
          <img class="cz-masc" src="assets/docs/mascote-sei.png?v=14" alt="" style="height:${mh}mm;bottom:${deg[0] - hero * .005}mm">
          <span class="cz-sombra" style="bottom:${deg[0] - hero * .02}mm;width:${mh * .55}mm;height:${hero * .045}mm"></span>
          ${st.balao ? `<div class="cz-balao" style="font-size:${Math.min(lin * .85, hero * .062)}mm;width:${palco * .46}mm;left:${palco * .56}mm;top:${hero * .02}mm">${esc(st.balao)}</div>` : ''}</div>
        <div class="cz-tit">${st.chamada ? `<span class="cz-chama" style="font-size:${lin}mm;margin-bottom:${hero * .035}mm">${esc(st.chamada)}</span>` : ''}
          <b class="cz-grande" style="font-size:${tit}mm">${esc(st.titulo || 'APROVADOS')}</b>
          <span style="margin-top:${hero * .025}mm">${uma ? `<i class="cz-pill t" style="font-size:${lin * 1.15}mm">${esc(lista[0].turma)}</i> ` : ''}<i class="cz-pill" style="font-size:${lin * 1.15}mm">${esc(st.ano)}</i> <i class="cz-pill v" style="font-size:${lin * 1.15}mm">🎓 ${tot} aprovado${tot === 1 ? '' : 's'}</i></span>
          ${st.sub ? `<span class="cz-sub" style="font-size:${Math.min(lin * 1.05, livre / (st.sub.length * .5 + 2))}mm;margin-top:${hero * .035}mm">${esc(st.sub)}</span>` : ''}
          <span class="cz-falas" style="font-size:${Math.min(lin * .85, livre / ((st.fala1 + st.fala2).length * .5 + 6))}mm;margin-top:${hero * .04}mm">${[st.fala1, st.fala2].filter(Boolean).map((f, i) => { const [quem, ...r] = f.split(':'); return `<span class="cz-fala f${i}">${r.length ? `<b>${esc(quem)}</b> ${esc(r.join(':').trim())}` : esc(f)}</span>`; }).join('')}</span></div>
      </div>
      <div class="cz-corpo"><div class="cz-cols"></div></div>
      <div class="cz-acoes" style="height:${rod}mm;font-size:${Math.min(rod * .27, (W - 2 * p) / ((st.tags || '').length * .52 + 62))}mm;margin:0 -${p}mm;padding:0 ${p}mm"><span class="cz-ic">❤️ 💬 ➤</span><span>Curtido por toda a <b>Família SEI</b> 💛 · Nos vemos em ${(+st.ano || new Date().getFullYear()) + 1}! 🚀</span><span class="cz-tags">${esc(st.tags || '')}</span></div>`;
    return { el, p };
  }
  // acha o maior tamanho de letra (e o número de colunas) que faz todos os nomes caberem
  function ajustar(el, p, lista) {
    const cols = el.querySelector('.cz-cols'), corpo = el.querySelector('.cz-corpo'), uma = el.classList.contains('cz-uma'), mb = p * .55;
    cols.style.cssText = `display:flex;gap:${p * .6}mm;align-items:${uma ? 'center' : 'flex-start'};height:100%`;
    const bloco = (t, k, f) => { const n = t.nomes, q = Math.ceil(n.length / k), partes = Array.from({ length: k }, (_, i) => n.slice(i * q, i * q + q)), [cl, cf] = neonDe(t.turma), ix = Math.max(0, TURMAS.indexOf(t.turma)), tint = clarear(cl, .55);
      const arte = st.fundo === 'arte'; return `<div class="cz-bloco" style="font-size:${f}mm;margin-bottom:${mb}mm;box-shadow:${arte ? 'none' : `0 0 .7em ${cf},0 .3em .8em rgba(0,0,0,.35)`}"><div class="cz-faixa" style="background:${arte ? 'linear-gradient(90deg,#0b2a6b,#1e4fb8)' : `linear-gradient(90deg,${cf},${cl})`}"><h3 style="font-size:${f * 1.3}mm">${esc(t.turma)}</h3><span class="cz-grito" style="font-size:${f * .78}mm">${GRITOS[ix % GRITOS.length]}</span><span class="cz-qt" style="font-size:${f * .78}mm">${n.length} 🎓</span></div><div class="cz-nomes" style="gap:.5em">${partes.map(ps => `<ol style="flex:1 1 0;min-width:0">${ps.map(x => `<li style="background:${tint};border-left-color:${cf}">${esc(x)}</li>`).join('')}</ol>`).join('')}</div></div>`; };
    const monta = (f, k) => {
      cols.innerHTML = ''; const nova = () => { const c = document.createElement('div'); c.style.cssText = 'flex:1 1 0;min-width:0'; cols.append(c); return c; };
      if (uma) { nova().innerHTML = bloco(lista[0], k, f); return; }
      const cs = Array.from({ length: k }, nova); cs[0].innerHTML = lista.map(t => bloco(t, 1, f)).join(''); const bs = [...cs[0].children], alt = bs.map(b => b.offsetHeight + 1);
      const parte = cap => { const g = [[]]; let acc = 0; alt.forEach((h, i) => { if (acc && acc + h > cap) { g.push([]); acc = 0; } g[g.length - 1].push(i); acc += h; }); return g; };
      let lo = Math.max(...alt), hi = alt.reduce((a, b) => a + b, 0); while (hi - lo > 1) { const m = (lo + hi) / 2; if (parte(m).length <= k) hi = m; else lo = m; }
      parte(hi).forEach((g, ci) => g.forEach(i => (cs[ci] || cs[k - 1]).append(bs[i])));
    };
    const cabe = () => { const lim = corpo.clientHeight + 1; return [...cols.children].every(c => c.offsetHeight <= lim) && cols.scrollWidth <= cols.clientWidth + 1 && [...el.querySelectorAll('.cz-bloco li')].every(li => li.scrollWidth <= li.clientWidth + 1); };
    const res = []; const max = Math.min(el.offsetWidth / 96 * 25.4 * .05, 40);
    for (let k = 1; k <= 8; k++) {
      let lo = 1.2, hi = max; monta(lo, k); if (!cabe()) continue;
      for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; monta(m, k); if (cabe()) lo = m; else hi = m; }
      monta(lo, k); if (!uma && [...cols.children].some(c => !c.children.length)) continue; // coluna vazia: não serve
      res.push([lo, k]);
    }
    const fmax = Math.max(0, ...res.map(r => r[0])), melhor = res.filter(r => r[0] >= fmax * (uma ? .9 : .97)).pop() || [1.2, 8]; monta(melhor[0], melhor[1]);
    // sobrou espaço embaixo: as etiquetas dos nomes ficam mais altas, até o painel ficar cheio
    const lim = corpo.clientHeight, alto = Math.max(...[...cols.children].map(c => c.offsetHeight)), lis = [...el.querySelectorAll('.cz-bloco li')];
    if (alto < lim * .97) { let q = Math.min(3, 1 + (lim / alto - 1) * 2.2); const poe = v => lis.forEach(li => { li.style.paddingTop = li.style.paddingBottom = .12 * v + 'em'; li.style.marginBottom = .22 * v + 'em'; }); const ok = () => [...cols.children].every(c => c.offsetHeight <= lim);
      for (let i = 0; i < 10; i++) { poe(q); if (ok()) break; q = 1 + (q - 1) * .8; } if (!ok()) poe(1); }
    el.querySelectorAll('.cz-grito').forEach(g => { if (g.scrollWidth > g.clientWidth + 1) g.textContent = ''; });
    return melhor;
  }
  const carregar = (g, src) => window[g] ? Promise.resolve() : new Promise((ok, er) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = er; document.head.append(s); });
  async function render(lista, { escala, W, H, semNomes } = {}) {
    if (!W) ({ W, H } = medidas()); const { el, p } = montar(lista, W, H);
    const fora = document.createElement('div'); Object.assign(fora.style, { position: 'absolute', left: '0', top: '0', zIndex: '-5', pointerEvents: 'none' }); fora.append(el); document.body.append(fora);
    await Promise.all([...el.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }))); if (document.fonts) { await document.fonts.load('10px SeiRubik'); await document.fonts.load('10px SeiPoppins'); }
    const fit = ehRes() ? ajustarRes(el) : ajustar(el, p, lista);
    let caixa = null; if (semNomes) { const r0 = el.getBoundingClientRect(), c = el.querySelector('.cz-corpo'), r1 = c.getBoundingClientRect(), k = W / r0.width; caixa = { x: (r1.left - r0.left) * k, y: (r1.top - r0.top) * k, w: r1.width * k, h: r1.height * k }; c.style.visibility = 'hidden'; }
    await carregar('html2pdf', 'assets/vendor/html2pdf.bundle.min.js'); await carregar('html2canvas', 'assets/vendor/html2canvas-1.4.1.min.js');
    const pxmm = 96 / 25.4, area = W * H * pxmm * pxmm; const sc = escala || Math.min(150 / 96, Math.sqrt(15.5e6 / area));
    const r = el.getBoundingClientRect(); const canvas = await html2canvas(el, { ignoreElements: n => n.parentElement === document.body && !n.contains(el), scale: sc, useCORS: true, backgroundColor: '#ffffff', logging: false, x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height, windowWidth: Math.max(document.documentElement.clientWidth, Math.ceil(r.width)), windowHeight: Math.max(innerHeight, Math.ceil(r.height)), scrollX: 0, scrollY: 0 });
    fora.remove(); return { canvas, fit, W, H, caixa };
  }
  const paineis = () => { if (ehRes()) return st.turmas.map(x => ({ turma: x.turma, nomes: linhasDe(x).map(l => l.n), res: linhasDe(x), sg: sgDe(x) })).filter(x => x.turma && x.res.length).map(x => [x]);
    const t = st.turmas.map(x => ({ turma: x.turma, nomes: nomesDe(x) })).filter(x => x.turma && x.nomes.length); return st.modo === 'turma' ? t.map(x => [x]) : t.length ? [t] : []; };
  const nomeDe = (ps, i) => ps.length > 1 ? ps[i][0].turma : 'Painel geral';
  const novoPdf = (fmt, o) => html2pdf().set({ jsPDF: { unit: 'mm', format: fmt, orientation: o } }).from('<div></div>').toPdf().get('pdf');
  async function comBotao(id, fn) { const bt = $(id), t0 = bt.textContent; bt.disabled = true; try { await fn(t => { bt.textContent = t; }); } catch (e) { alert('Não consegui gerar: ' + (e && e.message || e)); } bt.disabled = false; setTimeout(() => { bt.textContent = t0; }, 3500); }

  /* ---------- saída 1: folhas A4 para montar ---------- */
  const gerarFolhas = () => comBotao('#lt-pdf', async msg => {
    const ps = paineis(); if (!ps.length) return alert('Coloque pelo menos uma turma com nomes.');
    const md = medidas(); let doc = null, total = 0;
    for (let i = 0; i < ps.length; i++) {
      msg(`⏳ Montando ${i + 1} de ${ps.length}…`); const { canvas } = await render(ps[i]), nome = nomeDe(ps, i);
      if (!doc) doc = await novoPdf('a4', 'p'); else doc.addPage('a4', 'p');
      const so1 = !md.m; if (!so1) guia(doc, canvas, md, nome); const kx = canvas.width / md.W;
      for (let r = 0; r < md.r; r++) for (let c = 0; c < md.c; c++) {
        if (!so1) doc.addPage('a4', md.o);
        const sx = Math.round(c * md.tw * kx), sy = Math.round(r * md.th * kx), sw = Math.round(md.tw * kx), sh = Math.round(md.th * kx);
        const cv = document.createElement('canvas'); cv.width = sw; cv.height = sh; cv.getContext('2d').drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
        doc.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', md.m, md.m, md.tw, md.th, undefined, 'FAST'); if (md.m) {
        doc.setDrawColor(120); doc.setLineWidth(.2); const L = 5;
        for (const [x, y] of [[md.m, md.m], [md.m + md.tw, md.m], [md.m, md.m + md.th], [md.m + md.tw, md.m + md.th]]) { doc.line(x - L - 1, y, x - 1, y); doc.line(x + 1, y, x + L + 1, y); doc.line(x, y - L - 1, x, y - 1); doc.line(x, y + 1, x, y + L + 1); }
        doc.setFontSize(8); doc.setTextColor(90); doc.text(`Folha ${r * md.c + c + 1} de ${md.r * md.c}  ·  linha ${r + 1}, coluna ${c + 1}  ·  ${nome}`, md.pw / 2, md.ph - 2.5, { align: 'center' }); } total++;
      }
    }
    (window.seiBaixar ? seiBaixar.entregar(doc.output('blob'), `Listao-dos-Aprovados-${st.ano}${st.modo === 'turma' ? '-por-turma' : ''}-folhas-A4.pdf`, 'PDF') : doc.save(`Listao-dos-Aprovados-${st.ano}${st.modo === 'turma' ? '-por-turma' : ''}-folhas-A4.pdf`)); msg(`✅ PDF pronto: ${total} folhas A4`);
  });
  function guia(doc, canvas, md, nome) { // primeira folha: como montar
    doc.setFontSize(18); doc.setTextColor(11, 42, 91); doc.text('Como montar o painel', 105, 20, { align: 'center' });
    doc.setFontSize(11); doc.setTextColor(40); doc.text(`${nome}  ·  ${md.r * md.c} folha(s) A4  ·  painel de ${Math.round(md.W / 10)} × ${Math.round(md.H / 10)} cm`, 105, 28, { align: 'center' });
    const k = Math.min(150 / md.W, 170 / md.H), w = md.W * k, h = md.H * k, x = (210 - w) / 2, y = 36;
    const cv = document.createElement('canvas'); const ks = Math.min(1, 1400 / canvas.width); cv.width = canvas.width * ks; cv.height = canvas.height * ks; cv.getContext('2d').drawImage(canvas, 0, 0, cv.width, cv.height);
    doc.addImage(cv.toDataURL('image/jpeg', .8), 'JPEG', x, y, w, h); doc.setDrawColor(230, 180, 34); doc.setLineWidth(.6);
    for (let c = 1; c < md.c; c++) doc.line(x + w * c / md.c, y, x + w * c / md.c, y + h); for (let r = 1; r < md.r; r++) doc.line(x, y + h * r / md.r, x + w, y + h * r / md.r); doc.rect(x, y, w, h);
    doc.setFontSize(Math.max(10, 22 - md.c * 3)); doc.setTextColor(255, 211, 77);
    for (let r = 0; r < md.r; r++) for (let c = 0; c < md.c; c++) { const cx = x + w * (c + .5) / md.c, cy = y + h * (r + .5) / md.r; doc.setFillColor(11, 42, 91); doc.circle(cx, cy, 5, 'F'); doc.text(String(r * md.c + c + 1), cx, cy + 1.6, { align: 'center' }); }
    const passos = ['1. Imprima em TAMANHO REAL (100%), sem "ajustar à página".', '2. Em cada folha, corte a margem branca seguindo as marcas cinzas dos cantos.', '3. Monte as folhas na ordem dos números acima (o número também está no rodapé de cada folha).', '4. Junte as bordas sem sobrepor e prenda com fita por trás ou cole numa cartolina.'];
    doc.setFontSize(10.5); doc.setTextColor(40); passos.forEach((t, i) => doc.text(t, 22, y + h + 12 + i * 7));
  }

  /* ---------- saída 2: a arte inteira numa impressão só ---------- */
  const gerarArte = () => comBotao('#lt-arte', async msg => {
    const ps = paineis(); if (!ps.length) return alert('Coloque pelo menos uma turma com nomes.');
    const md = medidas(), o = md.Wf > md.Hf ? 'l' : 'p'; let doc = null;
    for (let i = 0; i < ps.length; i++) { msg(`⏳ Montando ${i + 1} de ${ps.length}…`); const { canvas } = await render(ps[i], { W: md.Wf, H: md.Hf });
      if (!doc) doc = await novoPdf([md.Wf, md.Hf], o); else doc.addPage([md.Wf, md.Hf], o);
      doc.addImage(canvas.toDataURL('image/jpeg', .92), 'JPEG', 0, 0, md.Wf, md.Hf, undefined, 'FAST'); }
    (window.seiBaixar ? seiBaixar.entregar(doc.output('blob'), `Listao-dos-Aprovados-${st.ano}${st.modo === 'turma' ? '-por-turma' : ''}-arte-${Math.round(md.Wf / 10)}x${Math.round(md.Hf / 10)}cm.pdf`, 'PDF') : doc.save(`Listao-dos-Aprovados-${st.ano}${st.modo === 'turma' ? '-por-turma' : ''}-arte-${Math.round(md.Wf / 10)}x${Math.round(md.Hf / 10)}cm.pdf`)); msg('✅ Arte pronta');
  });
  /* ---------- saída 3: imagem para postar ---------- */
  // Word editável: a arte vai de fundo (sem os nomes) e os nomes ficam em texto, para acrescentar ou trocar
  const X = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const fundoXml = (rid, id, cx, cy) => `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Arte ${id}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Arte ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`;
  const tw = mm => Math.round(mm * 56.7);
  const gerarWord = () => comBotao('#lt-doc', async msg => {
    const ps = ehRes() ? paineis().map(x => x[0]) : st.turmas.map(x => ({ turma: x.turma, nomes: nomesDe(x) })).filter(x => x.turma && x.nomes.length); if (!ps.length) return alert('Coloque pelo menos uma turma com nomes.');
    await carregar('JSZip', 'assets/vendor/jszip.min.js'); const z = new JSZip(); let corpo = '', rels = '', ct = '';
    const W = 210, H = 297;
    for (let i = 0; i < ps.length; i++) {
      msg(`⏳ Turma ${i + 1} de ${ps.length}…`); const { canvas, fit, caixa } = await render([ps[i]], { W, H, semNomes: true, escala: 150 / 96 });
      const dados = await (await fetch(canvas.toDataURL('image/jpeg', .9))).arrayBuffer(); z.file(`word/media/arte${i}.jpeg`, dados);
      z.file(`word/header${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}><w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>${fundoXml('rA', 100 + i, W * 36000, H * 36000)}</w:p></w:hdr>`);
      z.file(`word/_rels/header${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rA" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/arte${i}.jpeg"/></Relationships>`);
      rels += `<Relationship Id="rH${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header${i + 1}.xml"/>`; ct += `<Override PartName="/word/header${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>`;
      const t = ps[i], k = Math.max(1, Math.min(3, (fit && fit[1]) || 1)), f = Math.min(7, Math.max(3.2, (fit && fit[0]) || 5)), lin = Math.ceil(t.nomes.length / k), lh = Math.min(f * 2.2, (caixa.h - f * 3.2) / lin);
      const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rH${i + 1}"/><w:pgSz w:w="${tw(W)}" w:h="${tw(H)}"/><w:pgMar w:top="${tw(caixa.y + 1)}" w:right="${tw(W - caixa.x - caixa.w + 1)}" w:bottom="${tw(H - caixa.y - caixa.h)}" w:left="${tw(caixa.x + 1)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
      const rp = (sz, cor, b) => `<w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/>${b ? '<w:b/>' : ''}<w:color w:val="${cor}"/><w:sz w:val="${Math.round(sz * 2)}"/></w:rPr>`;
      corpo += `<w:p><w:pPr>${i ? '<w:pageBreakBefore/>' : ''}<w:shd w:val="clear" w:color="auto" w:fill="0B2A6B"/><w:spacing w:before="0" w:after="${tw(f * .5)}" w:line="${tw(f * 2)}" w:lineRule="exact"/><w:ind w:left="${tw(2)}"/></w:pPr><w:r>${rp(f * 2.835 * 1.15, 'FFFFFF', 1)}<w:t xml:space="preserve">${X(t.turma)}   </w:t></w:r><w:r>${rp(f * 2.835 * .75, 'FFD21C', 1)}<w:t xml:space="preserve">${ehRes() ? `${t.res.filter(l => l.r === 'Aprovado(a)').length} aprovado(s) de ${t.res.length}` : `${t.nomes.length} aprovado${t.nomes.length === 1 ? '' : 's'}`}</w:t></w:r></w:p>`;
      if (ehRes()) {
        const W0 = tw(caixa.w - 2), ws = [.07, .38, ...t.sg.map(() => .38 / Math.max(1, t.sg.length)), .17].map(x => Math.floor(W0 * x)), fr = f * 2.835 * .78, lr = Math.min(9, (caixa.h - f * 3.2) / (t.res.length + 1.4));
        const bd = '<w:tcBorders><w:top w:val="single" w:sz="4" w:color="C9D6EA"/><w:bottom w:val="single" w:sz="4" w:color="C9D6EA"/><w:left w:val="single" w:sz="4" w:color="C9D6EA"/><w:right w:val="single" w:sz="4" w:color="C9D6EA"/></w:tcBorders>';
        const tc = (w, txt, o = {}) => `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/>${o.span ? `<w:gridSpan w:val="${o.span}"/>` : ''}${bd}<w:shd w:val="clear" w:color="auto" w:fill="${o.fill || 'F4F7FD'}"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="${o.jc || 'center'}"/></w:pPr><w:r>${rp(o.sz || fr, o.cor || '0B2A6B', o.b !== false)}<w:t xml:space="preserve">${X(txt)}</w:t></w:r></w:p></w:tc>`;
        const cab2 = ['Nº', 'NOME', ...t.sg, 'RESULTADO'].map((x, c) => tc(ws[c], x, { fill: c === ws.length - 1 ? '1E4FB8' : '0B2A6B', cor: 'FFFFFF', sz: fr * .9, jc: c === 1 ? 'left' : 'center' })).join('');
        const ck = { ok: ['✓', '1B8A3A'], x: ['✗', 'C62828'] }, cor = { 'Aprovado(a)': '1565C0', 'Recuperação': 'C77700', 'Reprovado(a)': 'C62828' };
        let rows = `<w:tr><w:trPr><w:trHeight w:val="${tw(lr)}" w:hRule="atLeast"/><w:tblHeader/></w:trPr>${cab2}</w:tr>`;
        t.res.forEach((l, j) => { let cs = tc(ws[0], String(j + 1).padStart(2, '0')) + tc(ws[1], l.n.toUpperCase(), { jc: 'left' });
          if (RES_ESP.includes(l.r)) cs += tc(ws.slice(2).reduce((a2, b2) => a2 + b2, 0), (l.o || l.r).toUpperCase(), { span: t.sg.length + 1, cor: '5B6886' });
          else cs += t.sg.map((x, c) => { const v = ck[(l.m || {})[x]]; return tc(ws[c + 2], v ? v[0] : '', { cor: v ? v[1] : '0B2A6B', sz: fr * 1.2 }); }).join('') + tc(ws[ws.length - 1], (l.r || '').toUpperCase(), { cor: cor[l.r] || '1D2B4F', sz: fr * .85 });
          rows += `<w:tr><w:trPr><w:trHeight w:val="${tw(lr)}" w:hRule="atLeast"/><w:cantSplit/></w:trPr>${cs}</w:tr>`; });
        corpo += `<w:tbl><w:tblPr><w:tblW w:w="${ws.reduce((a2, b2) => a2 + b2, 0)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${tw(1)}" w:type="dxa"/><w:right w:w="${tw(1)}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${ws.map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${rows}</w:tbl>`;
        corpo += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${i < ps.length - 1 ? sect : ''}</w:pPr></w:p>`; if (i === ps.length - 1) corpo += sect;
        continue;
      }
      const cw = Math.floor(tw(caixa.w - 2) / k), cel = n => `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/><w:tcBorders><w:top w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:left w:val="nil"/></w:tcBorders></w:tcPr><w:p><w:pPr><w:pBdr><w:left w:val="single" w:sz="24" w:space="6" w:color="FFD21C"/></w:pBdr><w:shd w:val="clear" w:color="auto" w:fill="${n ? 'EEF3FC' : 'FFFFFF'}"/><w:spacing w:before="0" w:after="0" w:line="${tw(lh * .8)}" w:lineRule="exact"/><w:ind w:left="${tw(1.5)}" w:right="${tw(1.5)}"/></w:pPr><w:r>${rp(f * 2.835 * .9, '0B2A6B', 1)}<w:t xml:space="preserve">${X(n || '')}</w:t></w:r></w:p></w:tc>`;
      let linhas = ''; for (let r = 0; r < lin; r++) linhas += `<w:tr><w:trPr><w:trHeight w:val="${tw(lh)}" w:hRule="exact"/><w:cantSplit/></w:trPr>${Array.from({ length: k }, (_, c) => cel(t.nomes[c * lin + r])).join('')}</w:tr>`;
      corpo += `<w:tbl><w:tblPr><w:tblW w:w="${cw * k}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="${tw(1.5)}" w:type="dxa"/><w:right w:w="${tw(1.5)}" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${Array.from({ length: k }, () => `<w:gridCol w:w="${cw}"/>`).join('')}</w:tblGrid>${linhas}</w:tbl>`;
      corpo += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${i < ps.length - 1 ? sect : ''}</w:pPr></w:p>`; if (i === ps.length - 1) corpo += sect;
    }
    z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>${ct}</Types>`);
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`);
    z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${corpo}</w:body></w:document>`);
    const blob = await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${ehRes() ? 'Listao-de-Resultados' : 'Listao-dos-Aprovados'}-${st.ano}-por-turma.docx`; document.body.append(a); a.click(); a.remove(); msg('✅ Word pronto');
  });
  const gerarImagem = () => comBotao('#lt-png', async msg => {
    const ps = paineis(); if (!ps.length) return alert('Coloque pelo menos uma turma com nomes.');
    const md = medidas();
    for (let i = 0; i < ps.length; i++) { msg(`⏳ Imagem ${i + 1} de ${ps.length}…`); const { canvas } = await render(ps[i], { W: md.Wf, H: md.Hf, escala: Math.min(2, 2200 / (md.Wf * 96 / 25.4)) });
      const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png')); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `Aprovados-${st.ano}-${nomeDe(ps, i).replace(/[^\wÀ-ú]+/g, '-')}.png`; document.body.append(a); a.click(); a.remove(); await new Promise(r => setTimeout(r, 600)); }
    msg('✅ Imagem pronta');
  });

  /* ---------- puxar do cadastro e do diário ---------- */
  // situação de cada aluno: aprovado, em recuperação (ainda sem a nota da recuperação) ou não aprovado
  const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
  function situacaoDe(a, bol) {
    if (a.situacao === 'Retido') return 'reprovado';
    const b = (((bol.find(x => x.id === a.id) || {}).anos || {})[st.ano]) || {}, ns = b.notas || {};
    if (!Object.keys(ns).length) return 'semNota';
    let pend = false, rep = false;
    Object.values(ns).forEach(d => {
      const v = ['1ª Avaliação', '2ª Avaliação', '3ª Avaliação', '4ª Avaliação'].map(k => num(d[k])).filter(x => x !== null); if (!v.length) return;
      const media = v.reduce((s2, x) => s2 + x, 0) / v.length; if (media >= 6) return;
      const rec = [d['Recuperação Final'], d['Recuperação']].map(num).filter(x => x !== null);
      if (!rec.length) pend = true; else if (Math.max(...rec) < 6) rep = true;
    });
    return rep ? 'reprovado' : pend ? 'recuperacao' : 'aprovado';
  }
  async function puxar(turma) {
    const D = window.seiDados; if (!D) return null; const [al, bol] = await Promise.all([D.listar('alunos'), D.listar('boletins')]);
    const lista = al.filter(a => a.turma === turma && (a.situacao || 'Ativo') !== 'Transferido' && a.situacao !== 'Desistente').sort((a, b) => a.nome.localeCompare(b.nome));
    const g = { aprovado: [], semNota: [], recuperacao: [], reprovado: [] }; lista.forEach(a => g[situacaoDe(a, bol)].push(a.nome));
    return { nomes: g.aprovado.concat(g.semNota), rec: g.recuperacao, rep: g.reprovado, sem: g.semNota, fora: g.recuperacao.length + g.reprovado.length, semNota: g.semNota.length, total: lista.length };
  }
  async function puxarRes(turma) {
    const D = window.seiDados; if (!D) return null; const [al, bol] = await Promise.all([D.listar('alunos'), D.listar('boletins')]);
    return al.filter(a => a.turma === turma).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(a => {
      if (a.situacao === 'Desistente') return { n: a.nome, r: 'Desistente', o: 'DESISTENTE', m: {} };
      if (a.situacao === 'Transferido') return { n: a.nome, r: 'Transferido(a)', o: 'TRANSFERIDO(A)', m: {} };
      const ns = ((((bol.find(x => x.id === a.id) || {}).anos || {})[st.ano]) || {}).notas || {}, m = {}; let pend = false, rep = false;
      Object.entries(ns).forEach(([disc, d]) => { const v = ['1ª Avaliação', '2ª Avaliação', '3ª Avaliação', '4ª Avaliação'].map(k => num(d[k])).filter(x => x !== null); if (!v.length) return;
        const med = v.reduce((s2, x) => s2 + x, 0) / v.length, rec = [d['Recuperação Final'], d['Recuperação']].map(num).filter(x => x !== null), sg = siglaDe(disc);
        if (med >= 6 || (rec.length && Math.max(...rec) >= 6)) m[sg] = 'ok'; else { m[sg] = 'x'; if (rec.length) rep = true; else pend = true; } });
      return { n: a.nome, r: a.situacao === 'Retido' || rep ? 'Reprovado(a)' : pend ? 'Recuperação' : Object.keys(m).length ? 'Aprovado(a)' : '', o: '', m };
    });
  }
  const SIMB = { ok: '✓', x: '✗', '': '' };
  const gradeRes = (t, i) => { const ss = sgDe(t), ls = (t.res && t.res.length) ? t.res : [{ n: '', r: '', o: '', m: {} }];
    return `<thead><tr><th>Nº</th><th>Nome</th>${ss.map(x => `<th>${esc(x)}</th>`).join('')}<th>Resultado</th><th></th></tr></thead><tbody>${ls.map((l, j) => { const esp = RES_ESP.includes(l.r);
      return `<tr><td>${String(j + 1).padStart(2, '0')}</td><td><input class="rn" value="${esc(l.n)}" placeholder="Nome do aluno"></td>${ss.map(x => `<td><button type="button" class="rc ${(l.m || {})[x] || ''}" data-s="${esc(x)}" data-v="${(l.m || {})[x] || ''}" ${esp ? 'disabled' : ''}>${SIMB[(l.m || {})[x] || '']}</button></td>`).join('')}<td><select class="rr">${RES_OP.map(o => `<option ${o === l.r ? 'selected' : ''}>${o}</option>`).join('')}</select><input class="ro" value="${esc(l.o || '')}" placeholder="Ex.: P/ 2º ANO" ${esp ? '' : 'hidden'}></td><td><button type="button" class="b ghost rx" title="Tirar">🗑️</button></td></tr>`; }).join('')}</tbody>`; };
  const lerGrade = i => { const g = document.querySelector(`[data-g="${i}"]`); if (!g) return; st.turmas[i].res = [...g.querySelectorAll('tbody tr')].map(tr => ({ n: tr.querySelector('.rn').value, r: tr.querySelector('.rr').value, o: tr.querySelector('.ro').value, m: Object.fromEntries([...tr.querySelectorAll('.rc')].filter(c => c.dataset.v).map(c => [c.dataset.s, c.dataset.v])) })); guardar();
    const ch = g.closest('.lt-turma').querySelector('.chip'); if (ch) ch.textContent = linhasDe(st.turmas[i]).length + ' aluno(s)'; };
  const resumo = (rs) => { const rec = rs.flatMap(r => r.rec), rep = rs.flatMap(r => r.rep), sem = rs.flatMap(r => r.sem);
    return (rec.length ? `\n\n⏳ Em recuperação (não entram até sair a nota): ${rec.length}\n• ${rec.join('\n• ')}` : '') + (rep.length ? `\n\n❌ Não aprovados (não entram): ${rep.length}\n• ${rep.join('\n• ')}` : '') + (sem.length ? `\n\n⚠️ Sem notas no diário (entraram, confira): ${sem.length}\n• ${sem.join('\n• ')}` : ''); };

  /* ---------- tela ---------- */
  function desenhar() {
    const md = medidas(), n = paineis().length;
    $('#lt').innerHTML = `<div class="lt-tipos"><button class="b ${ehRes() ? '' : 'main'}" data-tipo="aprovados">🏆 Listão dos Aprovados</button><button class="b ${ehRes() ? 'main' : ''}" data-tipo="resultado">📋 Listão de Resultados (por disciplina)</button></div>
      <section class="es-sec"><h2>${ehRes() ? '📋 Listão de Resultados' : '🏆 Listão dos Aprovados'}</h2><p class="es-dica">${ehRes() ? 'Mesma arte do listão, com o <b>nome de cada aluno</b>, a <b>situação em cada disciplina</b> (✓ ou ✗) e o <b>resultado final</b>: aprovado, recuperação ou reprovado. Uma folha por turma.</p><p hidden>' : ''}É só colocar os nomes: a arte se ajusta sozinha à quantidade de alunos de cada turma, sem perder o formato. Saem as duas versões: <b>folhas A4 para montar</b> e a <b>arte inteira numa impressão só</b> (gráfica ou impressora grande).</p>
      <form class="es-form${ehRes() ? ' lt-modo-res' : ''}" id="lt-f"><div class="es-g3"><label>Chamada (em cima)<input name="chamada" value="${esc(st.chamada)}"></label><label>Título<input name="titulo" value="${esc(ehRes() ? st.tituloRes : st.titulo)}"></label><label>Ano<input name="ano" value="${esc(st.ano)}" inputmode="numeric"></label></div>
      <div class="es-g2"><label>Frase<input name="sub" value="${esc(st.sub)}"></label><label>Balão do mascote<input name="balao" value="${esc(st.balao)}"></label><label>Comentário 1 (quem: mensagem)<input name="fala1" value="${esc(st.fala1)}"></label><label>Comentário 2 (quem: mensagem)<input name="fala2" value="${esc(st.fala2)}"></label></div>
      <label>Hashtags<input name="tags" value="${esc(st.tags)}"></label>
      <div class="es-g3"><label>Painel<select name="modo"><option value="geral" ${st.modo === 'geral' ? 'selected' : ''}>Um painel com todas as turmas</option><option value="turma" ${st.modo === 'turma' ? 'selected' : ''}>Um painel para cada turma</option></select></label>
      <label>Tamanho<select name="tam">${TAM.map((t, i) => `<option value="${i}" ${i === +st.tam ? 'selected' : ''}>${t[0]}</option>`).join('')}</select></label>
      <label>Posição<select name="ori"><option value="p" ${st.ori === 'p' ? 'selected' : ''}>Em pé</option><option value="l" ${st.ori === 'l' ? 'selected' : ''}>Deitado</option></select></label>
      <label>Estilo<select name="fundo"><option value="arte" ${st.fundo === 'arte' ? 'selected' : ''}>Arte nova (como os certificados)</option><option value="festa" ${st.fundo === 'festa' ? 'selected' : ''}>Neon (fundo escuro)</option><option value="leve" ${st.fundo === 'leve' ? 'selected' : ''}>Claro (gasta menos tinta)</option></select></label></div>
      <p class="es-dica" style="margin:0">📐 <b>Folhas A4:</b> ${md.c * md.r} folha(s) por painel (${md.c} × ${md.r}), painel montado de ${Math.round(md.W / 10)} × ${Math.round(md.H / 10)} cm · <b>Impressão só:</b> arte de ${Math.round(md.Wf / 10)} × ${Math.round(md.Hf / 10)} cm${st.modo === 'turma' ? ` · ${n} painel(is)` : ''}.</p>
      <div class="es-acoes" style="margin:0"><button type="button" class="b" id="lt-padrao">↺ Voltar os textos ao padrão</button></div></form>
      <h2 style="margin-top:16px">🎓 Turmas e nomes</h2><p class="es-dica">${ehRes() ? 'Adicione a turma e toque em <b>Puxar do Diário</b>: vêm todos os alunos, com ✓ ou ✗ em cada disciplina e o resultado (aprovado, recuperação, reprovado, desistente). Toque nos quadrinhos para corrigir e use <b>➕ Aluno</b> para acrescentar.</p><p hidden>' : ''}Um nome por linha. A quantidade pode mudar à vontade: o site recalcula o tamanho das letras. Ao <b>puxar do cadastro</b>, entram <b>só os aprovados</b>: quem está <b>em recuperação</b> (ainda sem a nota) e quem <b>não foi aprovado</b> fica de fora, e o site mostra a lista de cada um.</p><div class="es-acoes"><button class="b main" id="lt-todas">↧ Puxar todas as turmas do cadastro</button><select id="lt-add" class="es-busca" style="flex:0 1 220px"><option value="">➕ Adicionar turma…</option>${TURMAS.filter(t => !st.turmas.some(x => x.turma === t)).map(t => `<option>${t}</option>`).join('')}</select></div>
      <div class="lt-turmas">${ehRes() ? st.turmas.map((t, i) => `<div class="lt-turma lt-res" style="--c:#1e4fb8"><div class="es-linha"><b style="font-size:17px;flex:1">${esc(t.turma)}</b><span class="chip">${linhasDe(t).length} aluno(s)</span><button class="b main" data-puxares="${i}">↧ Puxar do Diário</button><button class="b" data-maisres="${i}">➕ Aluno</button><button class="b" data-tira="${i}" title="Tirar a turma">🗑️</button></div><label class="lt-sg">Disciplinas (siglas, separadas por vírgula)<input data-sg="${i}" value="${esc(t.discs || SG_PAD)}"></label><div class="tab"><table class="res-grade" data-g="${i}">${gradeRes(t, i)}</table></div></div>`).join('') : st.turmas.map((t, i) => `<div class="lt-turma" style="--c:${neonDe(t.turma)[1]}"><div class="es-linha"><b style="font-size:17px;flex:1">${esc(t.turma)}</b><span class="chip">${nomesDe(t).length} nome(s)</span><button class="b" data-puxa="${i}">↧ Puxar do cadastro</button><button class="b" data-tira="${i}" title="Tirar a turma">🗑️</button></div><textarea data-nomes="${i}" placeholder="Um nome por linha">${esc(t.nomes)}</textarea></div>`).join('')}${st.turmas.length ? '' : '<div class="es-vazio"><b>Nenhuma turma ainda.</b>Adicione as turmas e digite (ou cole) um nome por linha — ou puxe do cadastro da Gestão Escolar.</div>'}</div>
      <div class="es-acoes" style="margin-top:14px"><button class="b" id="lt-ver">👀 Ver prévia</button><button class="b main" id="lt-pdf">🧩 PDF em folhas A4 (para montar)</button><button class="b main" id="lt-arte">🖼️ Arte inteira (uma impressão só)</button><button class="b main" id="lt-doc">⬇ Word editável (uma folha por turma)</button><button class="b" id="lt-png">📱 Imagem para postar</button></div><div id="lt-prev"></div></section>`;
    $('#lt-f').oninput = $('#lt-f').onchange = e => { const f = new FormData($('#lt-f')); const antes = st.modo + st.tam + st.ori; Object.assign(st, ehRes() ? { tituloRes: f.get('titulo') } : { titulo: f.get('titulo') }, { chamada: f.get('chamada'), balao: f.get('balao'), fala1: f.get('fala1'), fala2: f.get('fala2'), tags: f.get('tags'), ano: f.get('ano').trim(), sub: f.get('sub'), modo: f.get('modo'), tam: +f.get('tam'), ori: f.get('ori'), fundo: f.get('fundo') }); guardar(); if (e.type === 'change' && antes !== st.modo + st.tam + st.ori) desenhar(); };
    $$('[data-nomes]').forEach(t => { t.oninput = () => { st.turmas[+t.dataset.nomes].nomes = t.value; guardar(); t.closest('.lt-turma').querySelector('.chip').textContent = nomesDe(st.turmas[+t.dataset.nomes]).length + ' nome(s)'; }; });
    $$('[data-sg]').forEach(x => { x.onchange = () => { const i = +x.dataset.sg; lerGrade(i); st.turmas[i].discs = x.value; guardar(); desenhar(); }; });
    $$('[data-g]').forEach(g => { const i = +g.dataset.g;
      g.onclick = e => { const c = e.target.closest('.rc'); if (c) { const nx = { '': 'ok', ok: 'x', x: '' }[c.dataset.v || '']; c.dataset.v = nx; c.className = 'rc ' + nx; c.textContent = SIMB[nx]; return lerGrade(i); }
        const x = e.target.closest('.rx'); if (x) { x.closest('tr').outerHTML = ''; lerGrade(i); } };
      g.onchange = e => { if (e.target.classList.contains('rr')) { const tr = e.target.closest('tr'), esp = RES_ESP.includes(e.target.value), o = tr.querySelector('.ro'); o.hidden = !esp; if (esp && !o.value) o.value = e.target.value.toUpperCase(); tr.querySelectorAll('.rc').forEach(c => { c.disabled = esp; }); } lerGrade(i); };
      g.oninput = () => lerGrade(i); });
    $('#lt-add').onchange = e => { if (!e.target.value) return; st.turmas.push({ turma: e.target.value, nomes: '' }); st.turmas.sort((a, b) => TURMAS.indexOf(a.turma) - TURMAS.indexOf(b.turma)); guardar(); desenhar(); };
  }
  document.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (b.id === 'lt-padrao') { Object.assign(st, PADRAO); guardar(); return desenhar(); }
    if (d.tipo) { st.tipo = d.tipo; guardar(); return desenhar(); }
    if (d.maisres) { const i = +d.maisres; lerGrade(i); (st.turmas[i].res = st.turmas[i].res || []).push({ n: '', r: '', o: '', m: {} }); guardar(); desenhar(); const ns = document.querySelectorAll(`[data-g="${i}"] .rn`); if (ns.length) ns[ns.length - 1].focus(); return; }
    if (d.puxares) { const i = +d.puxares, t = st.turmas[i]; const r = await puxarRes(t.turma); if (!r || !r.length) return alert('Nenhum aluno do ' + t.turma + ' no cadastro deste aparelho. Cadastre na Gestão Escolar ou digite os nomes.');
      if (linhasDe(t).length && !confirm('Trocar a lista atual pelos alunos e notas do Diário?')) return; const sg = r.flatMap(l => Object.keys(l.m)); if (sg.length) t.discs = ordenaSg(sg).join(', '); t.res = r; guardar(); desenhar();
      const q = k => r.filter(l => l.r === k).length; alert(`${r.length} aluno(s) no ${t.turma}: ${q('Aprovado(a)')} aprovado(s), ${q('Recuperação')} em recuperação, ${q('Reprovado(a)')} reprovado(s).` + (r.some(l => !l.r) ? `\n${r.filter(l => !l.r).length} sem notas no Diário: complete à mão.` : '')); return; }
    if (d.tira) { if (confirm('Tirar esta turma do painel?')) { st.turmas.splice(+d.tira, 1); guardar(); desenhar(); } return; }
    if (d.puxa) { const t = st.turmas[+d.puxa]; const r = await puxar(t.turma); if (!r || !r.total) return alert('Nenhum aluno do ' + t.turma + ' no cadastro deste aparelho. Cadastre na Gestão Escolar ou digite os nomes.');
      if (t.nomes.trim() && !confirm('Trocar os nomes digitados pelos do cadastro?')) return; t.nomes = r.nomes.join('\n'); guardar(); desenhar();
      alert(`✅ ${r.nomes.length} aprovado(s) no listão do ${t.turma}.` + resumo([r])); return; }
    if (b.id === 'lt-todas' && ehRes()) { const D = window.seiDados; const al = D ? await D.listar('alunos') : []; const ts = TURMAS.filter(t => al.some(a => a.turma === t)); if (!ts.length) return alert('Nenhum aluno cadastrado neste aparelho. Cadastre na Gestão Escolar ou adicione as turmas e digite os nomes.');
      let ap = 0, rc = 0, rp2 = 0; for (const t of ts) { const r = await puxarRes(t); const sg = r.flatMap(l => Object.keys(l.m)); let x = st.turmas.find(y => y.turma === t); if (!x) { x = { turma: t, nomes: '' }; st.turmas.push(x); } x.res = r; if (sg.length) x.discs = ordenaSg(sg).join(', ');
        ap += r.filter(l => l.r === 'Aprovado(a)').length; rc += r.filter(l => l.r === 'Recuperação').length; rp2 += r.filter(l => l.r === 'Reprovado(a)').length; }
      st.turmas.sort((a, c) => TURMAS.indexOf(a.turma) - TURMAS.indexOf(c.turma)); guardar(); desenhar(); alert(`${ts.length} turma(s) puxada(s): ${ap} aprovado(s), ${rc} em recuperação, ${rp2} reprovado(s).`); return; }
    if (b.id === 'lt-todas') { const D = window.seiDados; const al = D ? await D.listar('alunos') : []; const ts = TURMAS.filter(t => al.some(a => a.turma === t)); if (!ts.length) return alert('Nenhum aluno cadastrado neste aparelho. Cadastre na Gestão Escolar ou adicione as turmas e digite os nomes.');
      const rs = []; for (const t of ts) { const r = await puxar(t); rs.push(r); const x = st.turmas.find(y => y.turma === t); if (x) x.nomes = r.nomes.join('\n'); else st.turmas.push({ turma: t, nomes: r.nomes.join('\n') }); }
      st.turmas.sort((a, c) => TURMAS.indexOf(a.turma) - TURMAS.indexOf(c.turma)); guardar(); desenhar(); alert(`✅ ${ts.length} turma(s) puxada(s): ${rs.reduce((a, r) => a + r.nomes.length, 0)} aprovado(s) no listão.` + resumo(rs)); return; }
    if (b.id === 'lt-ver') { const ps = paineis(); if (!ps.length) return alert('Coloque pelo menos uma turma com nomes.'); b.disabled = true; b.textContent = '⏳ Montando…';
      try { const md = medidas(); const { canvas, fit } = await render(ps[0], { escala: Math.min(1, 1100 / (md.W * 96 / 25.4)) }); const g = canvas.getContext('2d'); g.strokeStyle = 'rgba(255,211,77,.9)'; g.setLineDash([12, 8]); g.lineWidth = 3;
        for (let c = 1; c < md.c; c++) { const x = canvas.width * c / md.c; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, canvas.height); g.stroke(); } for (let r = 1; r < md.r; r++) { const y = canvas.height * r / md.r; g.beginPath(); g.moveTo(0, y); g.lineTo(canvas.width, y); g.stroke(); }
        $('#lt-prev').innerHTML = '<div class="lt-prev"></div>'; $('#lt-prev .lt-prev').append(canvas); $('#lt-prev .lt-prev').insertAdjacentHTML('beforeend', `<p>Prévia${ps.length > 1 ? ` do 1º de ${ps.length} painéis` : ''} · as linhas tracejadas mostram onde cada folha A4 termina · letra dos nomes com ${(fit[0] / .3528).toFixed(0)} pt</p>`);
        $('#lt-prev').scrollIntoView({ behavior: 'smooth' }); } catch (er) { alert('Não consegui montar a prévia: ' + er.message); }
      b.disabled = false; b.textContent = '👀 Ver prévia'; return; }
    if (b.id === 'lt-pdf') return gerarFolhas();
    if (b.id === 'lt-arte') return gerarArte();
    if (b.id === 'lt-png') return gerarImagem();
    if (b.id === 'lt-doc') return gerarWord();
  });
  desenhar();
})();
