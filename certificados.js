/* Certificados (Aluno Nota 10 e Aluno Destaque/AEE) e medalhas — arte nova da escola, estilo post */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TIPOS = {
    nota10: { rotulo: 'ALUNO NOTA 10', emoji: '⭐', grande: 'NOTA 10', cor: '#ffd600', cor2: '#ffb300', texto2: '#0b1a4a', claro: 'rgba(255,214,0,.35)', painel: 'linear-gradient(180deg,#fff8a6 0,#ffe11a 45%,#ffb800 100%)', brilho: '#ffd600', balao: 'Você é demais! 🌟',
      texto: 'do(a) ______ ano, turma ______, alcançou NOTA 10 em ____________________ no {BIMESTRE} bimestre de {ANO}, com dedicação e excelência. Seu esforço merece reconhecimento. Parabéns!' },
    destaque: { rotulo: 'ALUNO DESTAQUE', emoji: '🧩', pecas: true, grande: 'DESTAQUE', cor: '#5dff4a', cor2: '#00c853', texto2: '#06183f', claro: 'rgba(93,255,74,.32)', painel: 'linear-gradient(180deg,#d6ffb8 0,#6dff52 45%,#00c853 100%)', brilho: '#5dff4a', balao: 'Cada jeito de aprender é especial! 🧩',
      texto: 'do(a) ______ ano, turma ______, foi reconhecido(a) como ALUNO(A) DESTAQUE do {BIMESTRE} bimestre de {ANO}, pela disciplina, pelo esforço, pela evolução e pela inspiração que demonstrou. Parabéns!' },
    aprovado: { rotulo: 'ALUNO APROVADO', emoji: '🎓', grande: 'APROVADO', cor: '#ff9a1f', cor2: '#ff6a00', texto2: '#0b1a4a', claro: 'rgba(255,154,31,.32)', painel: 'linear-gradient(180deg,#ffe0b0 0,#ffb347 45%,#ff7a00 100%)', brilho: '#ff9a1f', balao: 'Partiu próxima série! 🚀', anual: true,
      texto: 'do(a) ______ ano, turma ______, filho(a) de {PAI} e {MAE}, nascido(a) em {NASC}, natural de {NATURAL}, foi APROVADO(A) no ano letivo de {ANO}, em virtude de sua aprovação em todos os componentes curriculares. Parabéns!' }
  };
  const TIPOS_L = ['nota10', 'destaque', 'aprovado'];
  // texto do Aprovado montado por cliques: cada informação entra ou sai do texto
  const CHIPS = [['serie', 'Série / ano'], ['turma', 'Turma'], ['pai', 'Nome do pai'], ['mae', 'Nome da mãe'], ['nasc', 'Nascimento'], ['natural', 'Naturalidade']];
  const FIM_AP = 'foi APROVADO(A) no ano letivo de {ANO}, em virtude de sua aprovação em todos os componentes curriculares. Parabéns!';
  const montaAp = c => { const p = []; if (c.serie) p.push('do(a) {SERIE}'); if (c.turma) p.push('turma {TURMA}');
    if (c.pai || c.mae) p.push('filho(a) de ' + [c.pai && '{PAI}', c.mae && '{MAE}'].filter(Boolean).join(' e ')); if (c.nasc) p.push('nascido(a) em {NASC}'); if (c.natural) p.push('natural de {NATURAL}');
    return p.concat(FIM_AP).join(', '); };
  TIPOS.aprovado.texto = montaAp({ serie: 1, turma: 1, pai: 1, mae: 1, nasc: 1, natural: 1 });
  const CHAVE = 'sei-certificados2';
  let st = { bim: '3º', ano: String(new Date().getFullYear()), nota10: '', destaque: '', aprovado: '', txt_nota10: TIPOS.nota10.texto, txt_destaque: TIPOS.destaque.texto, txt_aprovado: TIPOS.aprovado.texto, tamMed: 33, fichas: {}, aba: 'aprovado', chipsAp: { serie: 1, turma: 1, pai: 1, mae: 1, nasc: 1, natural: 1 } };
  try { const v = JSON.parse(localStorage.getItem(CHAVE) || '{}'); if (!v.msgV3) { delete v.txt_nota10; delete v.txt_destaque; delete v.txt_aprovado; v.msgV3 = 1; } if (!v.msgV5) { delete v.txt_aprovado; delete v.chipsAp; v.msgV4 = v.msgV5 = 1; } Object.assign(st, v); st.fichas = st.fichas || {}; } catch (e) {}
  const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  if (!st.dataManual || !st.data) st.data = hojeISO();
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const dataTxt = () => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(st.data || ''); return m ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : `____ de ______________ de ${esc(st.ano)}`; };
  const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(st)); } catch (e) {} };
  const nomes = tipo => (st[tipo] || '').split(/\r?\n/).map(s => s.replace(/^\s*\d+[\s.)-]*/, '').trim()).filter(Boolean);
  // no certificado o nome sai com iniciais maiúsculas
  const bonito = n => n.toLowerCase().replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()).replace(/ (Da|De|Do|Das|Dos|E)(?= )/g, w => w.toLowerCase());
  const tamNomeMm = nm => Math.min(10.6, 158 / Math.max(8, nm.length * .62));
  // cada linha: "Nome — 6º ano, turma A" (ano e turma são opcionais)
  const parte = l => { const [nome, ...r] = String(l).split(/\s+[—–-]\s+/); const resto = r.join(' - ').trim(), m = resto.match(/^(.*?)(?:,?\s*turma\s+(.+))?$/i) || [];
    return { nome: nome.trim(), serie: (m[1] || '').replace(/,\s*$/, '').trim(), turma: (m[2] || '').trim() }; };
  const normN = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const dataLonga = iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${+m[3]} de ${MESES[+m[2] - 1]} de ${m[1]}` : iso; };
  const TURMAS = ['Maternal', 'Pré I', 'Pré II', '1º ano', '2º ano', '3º ano', '4º ano', '5º ano', '6º ano', '7º ano', '8º ano', '9º ano', '1ª série (Médio)', '2ª série (Médio)', '3ª série (Convênio)'];
  const nomeTitulo = n => bonito(String(n || '').trim());
  const fichaDe = a => { const rs = (a.responsaveis || []).filter(r => r.nome), ac = re => (rs.find(r => re.test(r.parentesco || '')) || {}).nome || '';
    return { pai: nomeTitulo(ac(/\bpai\b/i)), mae: nomeTitulo(ac(/m[ãa]e/i)), nasc: a.nasc || '', natural: (a.natural || '').trim() }; };
  const serieTxt = s => s.replace(/\s*\(Médio\)/i, ' do Ensino Médio').replace(/\s*\(Convênio\)/i, ' (Convênio)');
  const msg = (tipo, info) => { let t = (st['txt_' + tipo] || TIPOS[tipo].texto).replace(/\{BIMESTRE\}/g, st.bim).replace(/\{ANO\}/g, st.ano);
    if (info && info.serie) { const sv = /ano|série|pré|maternal/i.test(info.serie) ? serieTxt(info.serie) : info.serie + ' ano';
      t = /_+\s*ano\b/.test(t) ? t.replace(/_+\s*ano\b/, sv) : t.replace(/(do\(a\)\s*)_*\s*ano\b/i, (m, a) => a + sv); }
    if (/\{SERIE\}|\{TURMA\}/.test(t)) { const sv = info && info.serie ? (/ano|série|pré|maternal/i.test(info.serie) ? serieTxt(info.serie) : info.serie + ' ano') : '______ ano';
      t = t.replace(/\{SERIE\}/g, sv).replace(/\{TURMA\}/g, (info && info.turma) || '______'); }
    const fi = (info && (st.fichas[normN(info.nome)] || (x => x ? fichaDe(x) : null)((alunosCache || []).find(x => normN(x.nome) === normN(info.nome))))) || {}, br = '______________';
    t = t.replace(/\{PAI\}/g, fi.pai || br).replace(/\{M[AÃ]E\}/g, fi.mae || br).replace(/\{NASC\}/g, fi.nasc ? dataLonga(fi.nasc) : br).replace(/\{NATURAL\}/g, fi.natural || br);
    if (info && info.turma) t = /turma\s*_+/.test(t) ? t.replace(/turma\s*_+/, 'turma ' + info.turma) : t.replace(/\bturma(?=\s*[,.])/i, 'turma ' + info.turma); return t; };
  const carregar = (g, src) => window[g] ? Promise.resolve() : new Promise((ok, er) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = er; document.head.append(s); });

  /* ---------- artes ---------- */
  const DISC = ['π', '📐', '∑', 'x²', 'Aa', '📖', '✍️', '🧬', '🔬', '🌱', '⚛️', 'E=mc²', '🧪', 'H₂O', '🏛️', '📜', '🌎', '🧭', 'Hello!', 'ABC', '🎨', '🎭', '⚽', '🏅', '💭', '🌳', '🦜', '🎵', '💡', '🔭', 'Δ', '🧮'];
  function rabiscos(W, H, op) { let s = 5, h = '', i = 0; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280, cel = Math.min(W, H) * .13, cs = ['#7df9ff', '#ffe600', '#8fb8ff', '#7df9ff', '#ffffff'];
    for (let y = -cel * .2; y < H; y += cel) for (let x = -cel * .2; x < W; x += cel) { const t = DISC[i++ % DISC.length], emo = /\p{Extended_Pictographic}/u.test(t);
      h += `<span style="position:absolute;left:${x + rnd() * cel * .5}mm;top:${y + rnd() * cel * .5}mm;font-size:${cel * (emo ? .3 : .24)}mm;transform:rotate(${(rnd() - .5) * 40}deg);opacity:${emo ? op * .7 : op};color:${cs[i % cs.length]};font-family:SeiRubik,Arial Black,sans-serif;white-space:nowrap">${t}</span>`; }
    return h; }
  // selo "Honra ao Mérito" desenhado em SVG
  // medalha "Nº 1 em aprovação": a mão fazendo o número 1, com o lema ao redor (SVG convertido em PNG)
  const UM = (() => { const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 320"><defs>
      <linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff8c4"/><stop offset=".35" stop-color="#ffd21f"/><stop offset=".7" stop-color="#e39a00"/><stop offset="1" stop-color="#ffe680"/></linearGradient>
      <linearGradient id="pele" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#f3f7ff"/><stop offset="1" stop-color="#c9d8f5"/></linearGradient><radialGradient id="c" cx=".5" cy=".4" r=".6"><stop offset="0" stop-color="#2f7bff"/><stop offset=".7" stop-color="#0b2a8a"/><stop offset="1" stop-color="#061650"/></radialGradient>
      <path id="cima" d="M44 122 A76 76 0 0 1 196 122"/><path id="baixo" d="M36 122 A84 84 0 0 0 204 122"/></defs>
      <path d="M92 196 L54 316 L80 300 L94 318 L130 206Z" fill="#00d9ff" stroke="#0b2a6b" stroke-width="3"/><path d="M148 196 L186 316 L160 300 L146 318 L110 206Z" fill="#1e6bff" stroke="#0b2a6b" stroke-width="3"/>
      <polygon points="120.0,10.0 130.7,20.6 143.3,12.4 151.5,25.0 165.6,19.7 171.0,33.7 185.8,31.4 188.3,46.2 203.2,47.1 202.5,62.0 217.0,66.0 213.2,80.5 226.5,87.4 219.8,100.8 231.4,110.3 222.0,122.0 231.4,133.7 219.8,143.2 226.5,156.6 213.2,163.5 217.0,178.0 202.5,182.0 203.2,196.9 188.3,197.8 185.8,212.6 171.0,210.3 165.6,224.3 151.5,219.0 143.3,231.6 130.7,223.4 120.0,234.0 109.3,223.4 96.7,231.6 88.5,219.0 74.4,224.3 69.0,210.3 54.2,212.6 51.7,197.8 36.8,196.9 37.5,182.0 23.0,178.0 26.8,163.5 13.5,156.6 20.2,143.2 8.6,133.7 18.0,122.0 8.6,110.3 20.2,100.8 13.5,87.4 26.8,80.5 23.0,66.0 37.5,62.0 36.8,47.1 51.7,46.2 54.2,31.4 69.0,33.7 74.4,19.7 88.5,25.0 96.7,12.4 109.3,20.6" fill="url(#o)" stroke="#9a6a00" stroke-width="3"/>
      <circle cx="120" cy="122" r="96" fill="url(#c)" stroke="#fff3a8" stroke-width="4"/>
      <circle cx="120" cy="122" r="60" fill="none" stroke="#ffd21f" stroke-width="3" stroke-dasharray="2 5"/>
      <g transform="translate(121 124) scale(1.16) translate(-46 -49)">
        <g transform="translate(1.8 2.6)" fill="#061650" opacity=".45"><path d="M28.5 47 C27 34 26.5 20 28.5 13.5 C30.5 8 40 8 42 13.5 C44 20 44.5 34 42.5 46 L73 70 C69 82 59 87 46 87.5 C32 88 20.5 81.5 17 70 C14 60 17 48 27.5 45.5Z"/><ellipse cx="73.5" cy="60" rx="7" ry="8.5"/><ellipse cx="65" cy="52.5" rx="7.8" ry="10.5"/><ellipse cx="53.5" cy="47" rx="9" ry="14"/></g>
        <g fill="url(#pele)" stroke="#0b1a4a" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">
        <path d="M28.5 47 C27 34 26.5 20 28.5 13.5 C30.5 8 40 8 42 13.5 C44 20 44.5 34 42.5 46"/>
        <path d="M27.5 45.5 C17 48 14 60 17 70 C20.5 81.5 32 88 46 87.5 C59 87 69 82 73 70 L50 56 Z"/>
        <ellipse cx="73.5" cy="60" rx="7" ry="8.5" transform="rotate(-20 73.5 60)"/><ellipse cx="65" cy="52.5" rx="7.8" ry="10.5" transform="rotate(-12 65 52.5)"/><ellipse cx="53.5" cy="47" rx="9" ry="14" transform="rotate(-6 53.5 47)"/>
        <path d="M17.5 66 C15 55 20 47 30 45.5 C38 44.5 45 47 45.5 52 C46 57 40 60 35.5 61.5 C40 63 44 68 44.5 76"/><path d="M35.5 61.5 C39.5 63 43.5 68 44.5 76" fill="none"/></g>
        <g fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".95"><path d="M31.5 16 C30.8 24 30.8 32 31.5 38"/><path d="M48.5 38 C47.8 42 48 46 48.8 49"/><path d="M21.5 58 C20.5 63 21 68 23 72"/></g>
        <g fill="none" stroke="#8fa8d8" stroke-width="1.4" stroke-linecap="round"><path d="M31 41 C34 42.5 38 42.5 41 41"/><path d="M60.5 46 C62 48 62 50 61 52"/><path d="M70 55 C71 56.5 71 58 70 59.5"/></g></g></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); })();
  let umPng = null;
  const prepararUm = () => umPng ? Promise.resolve(umPng) : new Promise(ok => { const im = new Image(); im.onload = async () => {
    try { if (document.fonts) await document.fonts.load('60px SeiRubik'); } catch (e) {}
    const K = 4, c = document.createElement('canvas'); c.width = 240 * K; c.height = 320 * K; const g = c.getContext('2d'); g.drawImage(im, 0, 0, c.width, c.height);
    const ouro = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(.45, '#ffd84a'); gr.addColorStop(.75, '#e8a300'); gr.addColorStop(1, '#fff0a0'); return gr; };
    const letra = (ch, x, y, ang, px, fill) => { g.save(); g.translate(x, y); g.rotate(ang); g.font = `${px}px SeiRubik, "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = px * .18; g.shadowOffsetY = px * .06; g.lineWidth = px * .2; g.strokeStyle = '#061650'; g.strokeText(ch, 0, 0); g.shadowColor = 'transparent'; g.fillStyle = fill(px); g.fillText(ch, 0, 0); g.restore(); };
    const arco = (txt, cx, cy, r, px, cima, fill, esp = 1.06) => { g.font = `${px}px SeiRubik, "Arial Black", sans-serif`; const ws = [...txt].map(ch => g.measureText(ch).width * esp), tot = ws.reduce((a, b) => a + b, 0); let a = -tot / r / 2;
      [...txt].forEach((ch, k) => { const m = a + ws[k] / 2 / r; if (cima) letra(ch, cx + r * Math.sin(m), cy - r * Math.cos(m), m, px, fill); else letra(ch, cx + r * Math.sin(m), cy + r * Math.cos(m), -m, px, fill); a += ws[k] / r; }); };
    // "Nº 1 EM APROVAÇÃO" contornando o círculo
    arco('Nº 1 EM APROVAÇÃO', 120 * K, 122 * K, 79 * K, 17 * K, true, px => ouro(-px / 2, px / 2));
    // faixa "HONRA AO MÉRITO" cruzando a medalha
    const fy = 196 * K, R = 520 * K, fcy = fy - R, larg = 196 * K, alt = 26 * K;
    const curva = (dy) => { g.beginPath(); for (let t = -1; t <= 1.0001; t += .05) { const x = 120 * K + t * larg / 2, y = fcy + Math.sqrt(R * R - (x - 120 * K) ** 2) + dy; t === -1 ? g.moveTo(x, y) : g.lineTo(x, y); } };
    for (const lado of [-1, 1]) { const x0 = 120 * K + lado * (larg / 2 - 4 * K), yb = fcy + Math.sqrt(R * R - (larg / 2) ** 2) + 5 * K, a2 = alt / 2;
      g.beginPath(); g.moveTo(x0, yb - a2); g.lineTo(x0 + lado * 24 * K, yb - a2); g.lineTo(x0 + lado * 15 * K, yb); g.lineTo(x0 + lado * 24 * K, yb + a2); g.lineTo(x0, yb + a2); g.closePath();
      const gt = g.createLinearGradient(0, yb - a2, 0, yb + a2); gt.addColorStop(0, '#1e4fb8'); gt.addColorStop(1, '#061650'); g.fillStyle = gt; g.fill(); g.lineWidth = 1.3 * K; g.strokeStyle = '#ffd21f'; g.stroke(); }
    g.save(); curva(-alt / 2); for (let t = 1; t >= -1.0001; t -= .05) { const x = 120 * K + t * larg / 2, y = fcy + Math.sqrt(R * R - (x - 120 * K) ** 2) + alt / 2; g.lineTo(x, y); } g.closePath();
    const fb = g.createLinearGradient(0, fy - alt, 0, fy + alt); fb.addColorStop(0, '#2f7bff'); fb.addColorStop(.5, '#1240b8'); fb.addColorStop(1, '#0b2a8a'); g.fillStyle = fb; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 6 * K; g.shadowOffsetY = 2 * K; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2.6 * K / 2; g.strokeStyle = '#ffd21f'; g.stroke(); g.restore();
    arco('HONRA AO MÉRITO', 120 * K, fcy, R - 1.2 * K, 14.5 * K, false, px => ouro(-px / 2, px / 2), 1.04);
    umPng = c.toDataURL('image/png'); ok(umPng); }; im.onerror = () => ok(UM); im.src = UM; });
  function confete() { let s = 3, h = ''; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280, cs = ['#ffd600', '#00d9ff', '#ffffff', '#4f8bff', '#7df9ff', '#ffe600'];
    for (let i = 0; i < 46; i++) { const lado = i % 2, x = lado ? 196 + rnd() * 80 : 6 + rnd() * 80, y = 14 + rnd() * 46, w = 1.2 + rnd() * 1.6; h += `<i style="left:${x}mm;top:${y}mm;width:${w}mm;height:${w * 2.4}mm;background:${cs[i % cs.length]};transform:rotate(${rnd() * 180}deg)"></i>`; }
    return h; }
  // peças de quebra-cabeça coloridas (símbolo da inclusão) para o Aluno Destaque do AEE
  const PECA_D = 'M20 30 H40 C36 22 40 14 50 14 C60 14 64 22 60 30 H80 V50 C88 46 96 50 96 60 C96 70 88 74 80 70 V90 H60 C64 82 60 74 50 74 C40 74 36 82 40 90 H20 V70 C12 74 4 70 4 60 C4 50 12 46 20 50 Z';
  const pecaPng = {};
  const desenhaPeca = c => pecaPng[c] || (pecaPng[c] = (() => { const k = 3, cv = document.createElement('canvas'); cv.width = cv.height = 100 * k; const g = cv.getContext('2d'); g.scale(k, k); const p = new Path2D(PECA_D);
    g.fillStyle = c; g.fill(p); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeStyle = '#ffffff'; g.stroke(p); const gr = g.createLinearGradient(0, 14, 0, 90); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fill(p); return cv.toDataURL('image/png'); })());
  function pecas() { let s = 7, h = ''; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280, cs = ['#ff3b3b', '#ffd600', '#00c853', '#00b8ff', '#ff7a00', '#9d5cff'];
    for (let i = 0; i < 16; i++) { const lado = i % 2, x = lado ? 198 + rnd() * 74 : 12 + rnd() * 70, y = 12 + rnd() * 46, w = 8.5 + rnd() * 5; h += `<img alt="" src="${desenhaPeca(cs[i % cs.length])}" style="position:absolute;left:${x}mm;top:${y}mm;width:${w}mm;height:${w}mm;transform:rotate(${rnd() * 360}deg);opacity:.92;filter:drop-shadow(0 .4mm .6mm rgba(0,0,0,.35))">`; }
    return h; }
  // folha do certificado (A4 deitada, em mm). semTexto: só a arte, para o fundo do Word
  function certificado(tipo, nome, semTexto) {
    const info = parte(nome), T = TIPOS[tipo], el = document.createElement('div'), nm = bonito(info.nome), some = semTexto ? ' style="visibility:hidden"' : ''; el.className = 'ct-art cn';
    el.classList.add('cn3', 'cn6', 'k-' + tipo);
    el.innerHTML = `<img class="c3-fundo" src="assets/certificados/fundo-gerado.jpg?v=2" alt=""><div class="cn-moldura"></div>
      <div class="cn-papel-logo"></div><img class="cn-logo" src="assets/docs/logo-sei.png" alt="">
      <div class="c6-selo"><div class="c6-selo-in"><small>CÓDIGO INEP</small><b>15590798</b><i>Credenciado · Cert. nº 059/2006<br>Autorizado · Res. nº 614/2024<br>CEE/PA</i></div></div>
      <img class="c3-titulo t-${tipo}" src="assets/certificados/titulo-${tipo === 'nota10' ? 'nota10-novo' : tipo}.webp?v=27" alt="">
      <img class="c6-masc" src="assets/certificados/mascote-sentado.webp?v=2" alt="">
      <div class="c2-card"></div>
      <div class="c2-txt"><div class="c5-cert">CERTIFICADO</div>${T.anual ? '' : `<div class="c5-sub">DE RECONHECIMENTO · ${esc(st.bim)} BIMESTRE · ${esc(st.ano)}</div>`}<div class="cn-para"${some}>Certificamos que</div>
        <div class="cn-nome"><span style="font-size:${Math.min(9.5, tamNomeMm(nm))}mm${semTexto ? ';visibility:hidden' : ''}">${esc(nm)}</span></div>
        <p class="cn-msg"${some}>${esc(msg(tipo, info))}</p>
        <div class="cn-data">São Miguel do Guamá – PA, ${dataTxt()}.</div>
        <div class="cn-ass${tipo === 'aprovado' && st.assAluno !== 0 ? ' ass3' : ''}"><div><i></i>Direção</div>${tipo === 'aprovado' && st.assAluno !== 0 ? '<div><i></i>Aluno(a)</div>' : ''}<div><i></i>Coordenação Pedagógica</div></div></div>`;
    return el;
  }
  // medalha redonda (desenhada a 60 mm e reduzida na folha)
  function medalha(tipo) {
    const T = TIPOS[tipo], el = document.createElement('div'); el.className = 'md-art';
    el.innerHTML = `<div class="md-anel" style="background:linear-gradient(135deg,#ffd600,#00d9ff 55%,#1e6bff)"><div class="md-disco">
      <div class="md-risc">${rabiscos(56, 56, .22)}</div><img class="md-logo" src="assets/docs/logo-sei.png" alt="">
      <div class="md-grande" style="font-size:${tipo === 'nota10' ? 11 : 8.4}mm;color:${tipo === 'nota10' ? '#fff200' : tipo === 'aprovado' ? '#ffc46b' : '#7df9ff'};text-shadow:0 0 1.4mm ${T.cor},0 .6mm 0 #0b2a6b">${T.grande}</div>
      <div class="md-fita" style="background:${T.cor};color:${T.texto2}">${T.anual ? 'ANO LETIVO' : esc(st.bim) + ' BIMESTRE'} · ${esc(st.ano)}</div>
      <img class="md-masc" src="assets/docs/mascote-sei.png?v=14" alt=""><div class="md-estrela">${T.emoji}</div></div></div>`;
    return el;
  }
  async function render(el, dpi, transparente) {
    if (!umPng) { await prepararUm(); const im = el.querySelector('.ca-um img'); if (im) im.src = umPng; }
    const fora = document.createElement('div'); Object.assign(fora.style, { position: 'absolute', left: '0', top: '0', zIndex: '-5', pointerEvents: 'none' }); fora.append(el); document.body.append(fora);
    await Promise.all([...el.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }))); if (document.fonts) { await document.fonts.load('10px SeiRubik'); await document.fonts.load('10px SeiPoppins'); await document.fonts.load('10px SeiInter'); await document.fonts.load('10px SeiBarlow'); }
    await carregar('html2canvas', 'assets/vendor/html2canvas-1.4.1.min.js');
    const r = el.getBoundingClientRect(); const cv = await html2canvas(el, { ignoreElements: n => n.parentElement === document.body && !n.contains(el), scale: dpi / 96, useCORS: true, backgroundColor: transparente ? null : '#ffffff', logging: false, x: r.left + scrollX, y: r.top + scrollY, width: r.width, height: r.height, windowWidth: Math.max(document.documentElement.clientWidth, Math.ceil(r.width)), windowHeight: Math.max(innerHeight, Math.ceil(r.height)), scrollX: 0, scrollY: 0 });
    fora.remove(); return cv;
  }

  /* ---------- PDF ---------- */
  const novoPdf = async o => { await carregar('html2pdf', 'assets/vendor/html2pdf.bundle.min.js'); return html2pdf().set({ jsPDF: { unit: 'mm', format: 'a4', orientation: o } }).from('<div></div>').toPdf().get('pdf'); };
  const lista = () => TIPOS_L.flatMap(t => nomes(t).map(n => [t, n]));
  async function certificadosPdf(aviso) {
    const l = lista(); if (!l.length) return alert('Coloque pelo menos um nome.'); const doc = await novoPdf('l');
    for (const [i, [t, n]] of l.entries()) { aviso(`⏳ ${i + 1} de ${l.length}…`); const cv = await render(certificado(t, n), 300); if (i) doc.addPage('a4', 'l'); doc.addImage(cv.toDataURL('image/jpeg', .95), 'JPEG', 0, 0, 297, 210, undefined, 'FAST'); }
    (window.seiBaixar ? seiBaixar.entregar(doc.output('blob'), `Certificados-${st.bim}-Bimestre-${st.ano}.pdf`, 'PDF') : doc.save(`Certificados-${st.bim}-Bimestre-${st.ano}.pdf`));
  }
  // grade das medalhas na folha A4 em pé, conforme o tamanho escolhido
  const grade = (dd) => { const d = dd || +st.tamMed || 33, passo = d + 1.2, col = Math.floor((210 - 6 + 1.2) / passo + 1e-6), lin = Math.floor((297 - 8 + 1.2) / passo + 1e-6); return { d, passo, col, lin, x0: (210 - (col - 1) * passo - d) / 2, y0: (297 - (lin - 1) * passo - d) / 2 }; };
  async function medalhasImgs() { const out = {}; for (const t of TIPOS_L) if (nomes(t).length) out[t] = (await render(medalha(t), 300, true)).toDataURL('image/png'); return out; }
  async function medalhasPdf(aviso) {
    const l = lista(); if (!l.length) return alert('Coloque pelo menos um nome.'); aviso('⏳ Desenhando…'); const imgs = await medalhasImgs(), g = grade(), por = g.col * g.lin, doc = await novoPdf('p');
    l.forEach(([t], i) => { if (i && i % por === 0) doc.addPage('a4', 'p'); const j = i % por; doc.addImage(imgs[t], 'PNG', g.x0 + (j % g.col) * g.passo, g.y0 + Math.floor(j / g.col) * g.passo, g.d, g.d, 'm-' + t, 'FAST'); });
    (window.seiBaixar ? seiBaixar.entregar(doc.output('blob'), `Medalhas-${st.bim}-Bimestre-${st.ano}.pdf`, 'PDF') : doc.save(`Medalhas-${st.bim}-Bimestre-${st.ano}.pdf`));
  }

  /* ---------- Word ---------- */
  const X = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  const desenho = (rid, id, cx, cy, ancorado) => { const g = `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Imagem ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`;
    return ancorado ? `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="1" locked="1" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>0</wp:posOffset></wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Fundo ${id}"/><wp:cNvGraphicFramePr/>${g}</wp:anchor></w:drawing></w:r>`
      : `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Medalha ${id}"/><wp:cNvGraphicFramePr/>${g}</wp:inline></w:drawing></w:r>`; };
  async function docx(corpo, midias, cabecalhos) {
    await carregar('JSZip', 'assets/vendor/jszip.min.js'); const z = new JSZip();
    z.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>${cabecalhos.map((h, i) => `<Override PartName="/word/header${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>`).join('')}</Types>`);
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/settings.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:zoom w:percent="100"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>');
    let rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rSet" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>';
    for (const m of midias) { z.file('word/media/' + m.arq, m.dados); rels += `<Relationship Id="${m.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.arq}"/>`; }
    cabecalhos.forEach((h, i) => { z.file('word/media/' + h.arq, h.dados); z.file(`word/header${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}><w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>${h.xml}</w:p></w:hdr>`); z.file(`word/_rels/header${i + 1}.xml.rels`, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="${h.rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${h.arq}"/></Relationships>`); rels += `<Relationship Id="rH${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header${i + 1}.xml"/>`; });
    z.file('word/_rels/document.xml.rels', rels + '</Relationships>');
    z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}><w:body>${corpo}</w:body></w:document>`);
    return z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  const baixar = (blob, nome) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const tw = mm => Math.round(mm * 56.7);
  async function certificadosWord(aviso) {
    const grupos = TIPOS_L.map(t => [t, nomes(t)]).filter(g => g[1].length); if (!grupos.length) return alert('Coloque pelo menos um nome.');
    const cabs = []; let corpo = '';
    for (const [gi, [t, ns]] of grupos.entries()) {
      aviso('⏳ Desenhando a arte…'); const P = medir(t, ns[0]); const cv = await render(certificado(t, ns[0], true), 300);
      cabs.push({ rid: 'rF' + gi, arq: `fundo-${t}.jpeg`, dados: await (await fetch(cv.toDataURL('image/jpeg', .95))).arrayBuffer(), xml: desenho('rF' + gi, 900 + gi, 297 * 36000, 210 * 36000, true) });
      const sect = `<w:sectPr><w:headerReference w:type="default" r:id="rH${gi + 1}"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="${tw(P.para)}" w:right="${tw(P.lado)}" w:bottom="${tw(8)}" w:left="${tw(P.lado)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`;
      ns.forEach((n, i) => { const info = parte(n), nm = bonito(info.nome), fim = i === ns.length - 1, rp = (fonte, sz, cor, b) => `<w:rPr><w:rFonts w:ascii="${fonte}" w:hAnsi="${fonte}" w:cs="${fonte}"/>${b ? '<w:b/>' : ''}<w:color w:val="${cor}"/><w:sz w:val="${Math.round(sz * 2)}"/></w:rPr>`;
        corpo += `<w:p><w:pPr>${i ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="0" w:after="0" w:line="${tw(P.lPara)}" w:lineRule="exact"/><w:jc w:val="center"/></w:pPr><w:r>${rp('Arial', P.fPara, '1E4FB8', 1)}<w:t>Certificamos que</w:t></w:r></w:p>`;
        const nl = 1, lh = P.lNome, fz = Math.min(tamNomeMm(nm), 9), pad = 0;
        corpo += `<w:p><w:pPr><w:spacing w:before="${tw(pad)}" w:after="${tw(pad)}" w:line="${tw(lh)}" w:lineRule="exact"/><w:jc w:val="center"/></w:pPr><w:r>${rp('Arial Black', fz * 2.835 * .9, '0B2A6B', 1)}<w:t xml:space="preserve">${X(nm)}</w:t></w:r></w:p>`;
        corpo += `<w:p><w:pPr><w:spacing w:before="${tw(P.antesMsg)}" w:after="0" w:line="${tw(P.lMsg)}" w:lineRule="exact"/><w:jc w:val="center"/>${fim && gi < grupos.length - 1 ? sect : ''}</w:pPr><w:r>${rp('Arial', P.fMsg, '1D2B4F', 0)}<w:t xml:space="preserve">${X(msg(t, info))}</w:t></w:r></w:p>`;
        if (fim && gi === grupos.length - 1) corpo += sect; });
    }
    baixar(await docx(corpo, [], cabs), `Certificados-${st.bim}-Bimestre-${st.ano}.docx`);
  }
  // posições (mm) do texto no certificado — as mesmas do CSS (.ca-para, .ca-nome, .ca-msg)
  // mede no próprio desenho onde ficam as linhas do texto (mm), para o Word cair no mesmo lugar
  function medir(t, nome) {
    const el = certificado(t, nome, true), fora = document.createElement('div'); Object.assign(fora.style, { position: 'absolute', left: '-4000px', top: '0' }); fora.append(el); document.body.append(fora);
    const k = 297 / el.getBoundingClientRect().width, b = el.getBoundingClientRect(), q = c => el.querySelector(c).getBoundingClientRect(), cs = c => getComputedStyle(el.querySelector(c));
    const pa = q('.cn-para'), no = q('.cn-nome'), me = q('.cn-msg'), tx = q('.c2-txt');
    const r = { para: (pa.top - b.top) * k, lPara: (no.top - pa.top) * k, lNome: no.height * k, antesMsg: (me.top - no.bottom) * k, lMsg: parseFloat(cs('.cn-msg').lineHeight) * k, fMsg: parseFloat(cs('.cn-msg').fontSize) * k * 2.835, fPara: parseFloat(cs('.cn-para').fontSize) * k * 2.835, lado: (tx.left - b.left) * k };
    fora.remove(); return r;
  }
  const Mm = { para: 95, lParaN: 7, lNome: 14, antesMsg: 4.5, lMsg: 6.9, lado: 30, msgRec: 0, esq: 50.3, dir: 50.3 };
  async function medalhasWord(aviso) {
    const l = lista(); if (!l.length) return alert('Coloque pelo menos um nome.'); aviso('⏳ Desenhando…'); const imgs = await medalhasImgs(), g = grade(), midias = [], rid = {};
    for (const t of Object.keys(imgs)) { rid[t] = 'rM' + t; midias.push({ arq: `medalha-${t}.png`, rid: rid[t], dados: await (await fetch(imgs[t])).arrayBuffer() }); }
    const cx = Math.round(g.d * 36000), colW = tw(g.passo); let corpo = '', id = 1;
    for (let i = 0; i < l.length; i += g.col) { const lin = l.slice(i, i + g.col);
      corpo += `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${tw(g.passo)}" w:hRule="exact"/></w:trPr>${Array.from({ length: g.col }, (_, k) => `<w:tc><w:tcPr><w:tcW w:w="${colW}" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr><w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr>${lin[k] ? desenho(rid[lin[k][0]], id++, cx, cx, false) : ''}</w:p></w:tc>`).join('')}</w:tr>`; }
    const tbl = `<w:tbl><w:tblPr><w:tblW w:w="${colW * g.col}" w:type="dxa"/><w:jc w:val="center"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${colW}"/>`.repeat(g.col)}</w:tblGrid>${corpo}</w:tbl>`;
    baixar(await docx(tbl + `<w:p/><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tw(g.y0)}" w:right="226" w:bottom="226" w:left="226" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr>`, midias, []), `Medalhas-${st.bim}-Bimestre-${st.ano}.docx`);
  }

  /* ---------- puxar do diário e do AEE ---------- */
  async function puxarNota10() {
    const D = window.seiDados; if (!D) return; const [al, bol] = await Promise.all([D.listar('alunos'), D.listar('boletins')]); const av = st.bim.replace('º', 'ª') + ' Avaliação';
    const l = al.filter(a => { const ns = ((((bol.find(b => b.id === a.id) || {}).anos || {})[st.ano]) || {}).notas || {}; return Object.values(ns).some(d => +d[av] === 10); }).sort((a, b) => a.nome.localeCompare(b.nome)).map(a => a.nome + (a.turma ? ' — ' + a.turma : ''));
    if (!l.length) return alert(`Nenhum aluno com nota 10 na ${av} de ${st.ano} no diário deste aparelho. Digite os nomes.`); st.nota10 = l.join('\n'); guardar(); desenhar(); alert(l.length + ' aluno(s) com nota 10 na ' + av + '.');
  }
  function puxarListao() {
    let l = []; try { const x = JSON.parse(localStorage.getItem('sei-listao') || 'null'); l = ((x && x.turmas) || []).flatMap(t => (t.nomes || '').split(/\r?\n/).map(n => n.replace(/^\s*\d+[\s.)-]*/, '').replace(/\s*\*+\s*$/, '').trim()).filter(Boolean).map(n => n + (t.turma ? ' — ' + t.turma : ''))); } catch (e) {}
    if (!l.length) return alert('O listão dos aprovados deste aparelho está vazio. Monte o listão primeiro ou digite os nomes.'); st.aprovado = l.join('\n'); guardar(); desenhar(); alert(l.length + ' aluno(s) aprovados trazidos do listão.');
  }
  async function puxarAee() {
    const D = window.seiDados, l = new Map(), k = n => String(n).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(); if (D) (await D.listar('alunos')).filter(a => a.aee && (a.situacao || 'Ativo') === 'Ativo').forEach(a => l.set(k(a.nome), a.nome + (a.turma ? ' — ' + a.turma : '')));
    await new Promise(ok => { try { const r = indexedDB.open('sei-aee'); r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains('alunos')) return ok(); const q = db.transaction('alunos').objectStore('alunos').getAll(); q.onsuccess = () => { (q.result || []).forEach(a => { if (!a.nome) return; const s2 = a.serie || '', c = a.classe || ''; const v = a.nome + (s2 || c ? ' — ' + [s2, c ? 'turma ' + c : ''].filter(Boolean).join(', ') : ''); if (!l.has(k(a.nome)) || c) l.set(k(a.nome), v); }); ok(); }; q.onerror = ok; }; r.onerror = ok; } catch (e) { ok(); } });
    if (!l.size) return alert('Nenhum aluno do AEE cadastrado neste aparelho. Digite os nomes.'); st.destaque = [...l.values()].sort((a, b) => a.localeCompare(b)).join('\n'); guardar(); desenhar(); alert(l.size + ' aluno(s) do AEE.');
  }

  /* ---------- escolher alunos pela turma (com pai, mãe, nascimento e naturalidade da ficha) ---------- */
  let alunosCache = null;
  async function listarTurma() {
    const box = $('#ct-als'), ab = st.aba, t = st['tur_' + ab]; if (!box) return; if (!t) { box.innerHTML = ''; return; }
    const D = window.seiDados; if (!alunosCache) { try { alunosCache = D ? await D.listar('alunos') : []; } catch (e) { alunosCache = []; } }
    const l = alunosCache.filter(a => a.turma === t && !['Transferido', 'Desistente'].includes(a.situacao)).sort((a, b) => a.nome.localeCompare(b.nome));
    if (!l.length) { box.innerHTML = '<p class="es-dica">Nenhum aluno desta turma no cadastro deste aparelho.</p>'; return; }
    const ja = new Set(nomes(ab).map(n => normN(parte(n).nome)));
    box.innerHTML = `<div class="ct-als-l">${l.map(a => { const f = fichaDe(a), falta = ['pai', 'mae', 'nasc', 'natural'].filter(k => !f[k]).map(k => ({ pai: 'pai', mae: 'mãe', nasc: 'nascimento', natural: 'naturalidade' }[k]));
      return `<label class="ct-al"><input type="checkbox" value="${esc(a.id)}" ${ja.has(normN(a.nome)) ? 'checked' : ''}><span><b>${esc(a.nome)}</b>${ab !== 'aprovado' ? '' : falta.length ? `<small>falta na ficha: ${falta.join(', ')}</small>` : '<small>ficha completa</small>'}</span></label>`; }).join('')}</div>
      <div class="es-linha" style="gap:6px;flex-wrap:wrap"><button type="button" class="b" id="ct-todos">☑ Marcar todos</button><button type="button" class="b main" id="ct-usar">✔ Colocar os marcados na lista</button></div>`;
    $('#ct-todos').onclick = () => { const cs = [...box.querySelectorAll('input')], tudo = cs.every(c => c.checked); cs.forEach(c => { c.checked = !tudo; }); };
    $('#ct-usar').onclick = () => { const ids = new Set([...box.querySelectorAll('input:checked')].map(c => c.value)); if (!ids.size) return alert('Marque pelo menos um aluno.');
      const sel = l.filter(a => ids.has(a.id)), daTurma = new Set(l.map(a => normN(a.nome)));
      const outros = nomes(ab).filter(n => !daTurma.has(normN(parte(n).nome)));
      sel.forEach(a => { st.fichas[normN(a.nome)] = fichaDe(a); });
      st[ab] = outros.concat(sel.map(a => a.nome + ' — ' + t)).join('\n'); guardar(); desenhar(); };
  }

  /* ---------- tela ---------- */
  let prevVez = 0;
  async function previa() {
    const vez = ++prevVez, box = $('#ct-prev'); if (!box) return; /* ano e turma vêm de cada linha */ const n1 = nomes('nota10'), n2 = nomes('destaque');
    const n3 = nomes('aprovado'), ab = TIPOS[st.aba] ? st.aba : 'aprovado', itens = [[ab, nomes(ab)[0] || 'Ana Exemplo — 9º ano'], ...TIPOS_L.filter(t => t !== ab && nomes(t).length).map(t => [t, nomes(t)[0]])], cvs = [], meds = [];
    for (const [t, n] of itens) cvs.push(await render(certificado(t, n), 60));
    for (const t of TIPOS_L) meds.push(await render(medalha(t), 110, true));
    if (vez !== prevVez) return; box.innerHTML = ''; cvs.forEach(c => { c.className = 'ct-cv'; box.append(c); }); const m = document.createElement('div'); m.className = 'ct-meds'; meds.forEach(c => { c.style.width = '120px'; c.style.height = 'auto'; m.append(c); }); box.append(m);
  }
  const ROT = { nota10: '⭐ Aluno Nota 10', destaque: '💙 Aluno Destaque (AEE)', aprovado: '🎓 Aluno Aprovado' };
  const PUXA = { nota10: ['ct-p10', '↧ Trazer do diário (quem tirou 10)'], destaque: ['ct-paee', '↧ Trazer os alunos do AEE'], aprovado: ['ct-plist', '↧ Trazer do listão dos aprovados'] };
  function desenhar() {
    if (!TIPOS[st.aba]) st.aba = 'aprovado'; const ab = st.aba, T = TIPOS[ab], ns = nomes(ab), g = grade();
    const cont = TIPOS_L.map(t => [t, nomes(t).length]), tot = cont.reduce((a, x) => a + x[1], 0);
    const ex = ns[0] || 'Ana Exemplo — 9º ano', exInfo = parte(ex);
    const frase = `Certificamos que <b>${esc(bonito(exInfo.nome))}</b> ${esc(msg(ab, exInfo))}`;
    $('#ct').innerHTML = `<section class="es-sec"><h2>🏅 Certificados e medalhas</h2>
      <nav class="ct-abas">${TIPOS_L.map(t => `<button type="button" class="ct-aba${t === ab ? ' on' : ''}" data-aba="${t}">${ROT[t]}<span>${nomes(t).length}</span></button>`).join('')}</nav>
      <form class="es-form ct-passos" id="ct-f" onsubmit="return false">
        <div class="ct-passo"><h3><i>1</i> Quando</h3><div class="es-g3">${T.anual ? '' : `<label>Bimestre<select name="bim">${['1º', '2º', '3º', '4º'].map(x => `<option ${x === st.bim ? 'selected' : ''}>${x}</option>`).join('')}</select></label>`}
          <label>Ano letivo<input name="ano" inputmode="numeric" value="${esc(st.ano)}"></label>
          <label>Data do certificado<span class="ct-dt"><input type="date" name="data" value="${esc(st.data || '')}"><button type="button" class="b" id="ct-hoje">Hoje</button></span></label></div></div>
        <div class="ct-passo"><h3><i>2</i> Alunos <small>${ns.length ? ns.length + ' escolhido(s)' : 'nenhum ainda'}</small></h3>
          <div class="ct-esc"><label>Escolher pela turma<select id="ct-tur"><option value="">— escolha a turma —</option>${TURMAS.map(t => `<option ${t === st['tur_' + ab] ? 'selected' : ''}>${t}</option>`).join('')}</select></label><div id="ct-als"></div></div>
          <div class="es-linha" style="gap:6px;flex-wrap:wrap"><button type="button" class="b" id="${PUXA[ab][0]}">${PUXA[ab][1]}</button></div>
          <label>Lista que vai para os certificados <small>(um por linha; dá para digitar: Nome — 6º ano, turma A)</small><textarea data-l="${ab}" rows="5" placeholder="Escolha a turma acima ou digite os nomes">${esc(st[ab])}</textarea></label></div>
        <div class="ct-passo"><h3><i>3</i> Texto do certificado</h3>
          ${ab === 'aprovado' ? `<p class="ct-leg">Toque para colocar ou tirar uma informação do texto:</p><div class="ct-chips">${CHIPS.map(([k, r]) => `<button type="button" class="ct-chip${st.chipsAp[k] ? ' on' : ''}" data-chip="${k}">${st.chipsAp[k] ? '✓' : '+'} ${r}</button>`).join('')}</div><p class="ct-leg">Assinaturas:</p><div class="ct-chips"><button type="button" class="ct-chip${st.assAluno !== 0 ? ' on' : ''}" data-assal="1">${st.assAluno !== 0 ? '✓' : '+'} Assinatura do aluno</button></div>` : ''}
          <p class="ct-leg">Como fica${ns.length ? ` (${esc(bonito(exInfo.nome))})` : ' (exemplo)'}:</p><blockquote class="ct-frase">${frase}</blockquote>
          <details class="ct-mao"><summary>✏️ Escrever o texto à mão</summary><textarea name="txt_${ab}" rows="4">${esc(st['txt_' + ab])}</textarea>
            <small>Os códigos entre chaves são trocados sozinhos: {ANO}${T.anual ? '' : ', {BIMESTRE}'}, {SERIE}, {TURMA}, {PAI}, {MAE}, {NASC}, {NATURAL}.</small><button type="button" class="b" id="ct-padrao">↺ Voltar ao texto padrão</button></details></div>
        <div class="ct-passo"><h3><i>4</i> Baixar</h3>
          <p class="ct-leg">${tot ? `Vai sair: <b>${cont.filter(x => x[1]).map(([t, n]) => `${ROT[t].replace(/^\S+ /, '')}: ${n}`).join(' · ')}</b>. Um certificado por folha A4 deitada; os três tipos saem juntos no mesmo arquivo.` : 'Escolha os alunos para gerar.'}</p>
          <div class="es-acoes" style="margin:0"><button class="b main" id="ct-cpdf">📄 Certificados em PDF</button><button class="b" id="ct-cdoc">⬇ Certificados em Word</button></div>
          <div class="es-linha ct-med"><label>Medalhas<select name="tamMed">${[[33, '3,3 cm'], [40, '4 cm'], [50, '5 cm']].map(([v, t]) => `<option value="${v}" ${+st.tamMed === v ? 'selected' : ''}>${t} (${grade(v).col * grade(v).lin} por folha)</option>`).join('')}</select></label><button class="b" id="ct-mpdf">🏅 Medalhas em PDF</button><button class="b" id="ct-mdoc">⬇ Medalhas em Word</button></div></div>
      </form>
      <h2 style="margin-top:14px">👀 Prévia</h2><div class="ct-prev" id="ct-prev"><p class="es-dica">⏳ Desenhando…</p></div></section>`;
    let t = null; const f = $('#ct-f'); f.oninput = f.onchange = e => { const el = e.target; if (!el.name) return; const v = el.value;
      if (el.name === 'data') { st.data = v || ''; st.dataManual = (v || '') !== hojeISO(); } else if (el.name === 'tamMed') st.tamMed = +v; else if (el.name === 'ano') st.ano = v.trim(); else st[el.name] = v;
      guardar(); if (e.type === 'change' && el.tagName !== 'TEXTAREA') return desenhar(); if (el.tagName === 'TEXTAREA' && e.type === 'change') return desenhar(); clearTimeout(t); t = setTimeout(previa, 700); };
    document.querySelectorAll('[data-l]').forEach(x => { x.oninput = () => { st[x.dataset.l] = x.value; guardar(); }; x.onchange = desenhar; });
    $('#ct-tur').onchange = e => { st['tur_' + ab] = e.target.value; guardar(); listarTurma(); }; listarTurma();
    previa();
  }
  document.addEventListener('click', async e => {
    const ta = e.target.closest('[data-aba]'); if (ta) { st.aba = ta.dataset.aba; guardar(); return desenhar(); }
    if (e.target.closest('[data-assal]')) { st.assAluno = st.assAluno !== 0 ? 0 : 1; guardar(); return desenhar(); }
    const ch = e.target.closest('[data-chip]'); if (ch) { const k = ch.dataset.chip; st.chipsAp[k] = st.chipsAp[k] ? 0 : 1; st.txt_aprovado = montaAp(st.chipsAp); guardar(); return desenhar(); }
    const b = e.target.closest('button'); if (!b || !b.id.startsWith('ct-')) return;
    if (b.id === 'ct-padrao') { if (st.aba === 'aprovado') st.chipsAp = { serie: 1, turma: 1, pai: 1, mae: 1, nasc: 1, natural: 1 }; st['txt_' + st.aba] = TIPOS[st.aba].texto; guardar(); return desenhar(); }
    if (b.id === 'ct-hoje') { st.data = hojeISO(); st.dataManual = false; guardar(); return desenhar(); }
    if (b.id === 'ct-p10') return puxarNota10();
    if (b.id === 'ct-paee') return puxarAee();
    if (b.id === 'ct-plist') return puxarListao();
    const fn = { 'ct-cpdf': certificadosPdf, 'ct-cdoc': certificadosWord, 'ct-mpdf': medalhasPdf, 'ct-mdoc': medalhasWord }[b.id]; if (!fn) return;
    const t0 = b.textContent; b.disabled = true; b.textContent = '⏳ Gerando…'; try { await fn(m => { b.textContent = m; }); } catch (er) { alert('Não consegui gerar: ' + (er && er.message || er)); } b.disabled = false; b.textContent = t0;
  });
  desenhar();
  (async () => { try { if (window.seiDados) { alunosCache = await window.seiDados.listar('alunos'); previa(); } } catch (e) {} })();
})();
