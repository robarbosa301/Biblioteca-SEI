/* Crachás da equipe: feitos a partir do cadastro de funcionários (Gestão Escolar → 'pessoas').
   Edição na plataforma (lista e direto no crachá), PDF (html2canvas por folha), Word editável e volta do Word editado (mammoth). */
(function () {
  const $ = id => document.getElementById(id);
  const D = window.seiDados;
  const CHAVE = 'sei-crachas';
  const SO = new URLSearchParams(location.search).get('p'); // só o crachá de uma pessoa (vindo do cadastro)
  const FUNC = { direcao: 'Direção', secretaria: 'Secretaria', coordenacao: 'Coordenação', professor: 'Professor(a)', aee: 'Professor(a) do AEE', financeiro: 'Financeiro', apoio: 'Apoio' };
  const ORDEM = ['direcao', 'coordenacao', 'secretaria', 'financeiro', 'aee', 'professor', 'apoio'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const msg = t => { $('crMsg').textContent = t || ''; };
  const PEQ = ['da', 'de', 'do', 'das', 'dos', 'e'];
  const curto = n => { const p = String(n || '').trim().split(/\s+/).filter(Boolean); if (p.length <= 2) return p.join(' '); let u = p.length - 1; return p[0] + ' ' + p[u]; };
  const iniciais = n => { const p = String(n || '').trim().split(/\s+/).filter(w => w && !PEQ.includes(w.toLowerCase())); return ((p[0] || '')[0] || '') + (p.length > 1 ? p[p.length - 1][0] : ''); };
  const tamNome = n => { const l = String(n || '').length; return l > 24 ? 3.4 : l > 20 ? 4 : l > 16 ? 4.7 : l > 12 ? 5.4 : 6; };

  let E = { ano: String(new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0)), fil: 'todos', sel: {}, ed: {}, extras: [], ultimo: [] };
  try { Object.assign(E, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch (e) { }
  const guardar = () => { try { localStorage.setItem(CHAVE, JSON.stringify(E)); } catch (e) { msg('Não consegui guardar neste aparelho (fotos muito grandes?).'); } };
  let pessoas = [];

  function itens() {
    const ps = pessoas.filter(p => p.ativo !== false).sort((a, b) => (ORDEM.indexOf(a.perfil) - ORDEM.indexOf(b.perfil)) || String(a.nome).localeCompare(String(b.nome), 'pt'));
    const l = ps.map(p => { const ed = E.ed[p.id] || {}; return { id: p.id, origem: p.nome, foto: p.foto || '', nome: ed.nome != null ? ed.nome : curto(p.nome), fn: ed.fn != null ? ed.fn : (FUNC[p.perfil] || ''), dt: ed.dt != null ? ed.dt : (p.perfil === 'professor' || p.perfil === 'aee' ? (p.disciplinas || []).join(', ') : '') }; });
    return l.concat(E.extras.map(x => ({ ...x, extra: true })));
  }
  const marcado = it => E.sel[it.id] !== false;
  const escolhidos = () => SO ? itens().filter(it => String(it.id) === SO) : itens().filter(marcado);

  /* ---------- arte ---------- */
  const TOPO = `<svg viewBox="0 0 54 42" preserveAspectRatio="none"><defs>
    <linearGradient id="crG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b2a7a"/><stop offset=".5" stop-color="#1450d8"/><stop offset="1" stop-color="#3cc8f4"/></linearGradient>
    <pattern id="crP" width="2.2" height="2.2" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="1.1" cy="1.1" r=".35" fill="#fff"/></pattern>
    <linearGradient id="crM" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".9"/></linearGradient><mask id="crK"><rect width="54" height="42" fill="url(#crM)"/></mask></defs>
    <path d="M0 0H54V31C40 39 20 27 0 35Z" fill="url(#crG)"/>
    <path d="M0 0H54V31C40 39 20 27 0 35Z" fill="url(#crP)" mask="url(#crK)" opacity=".35"/>
    <path d="M-4 30L34 -4H44L4 34Z" fill="#fff" opacity=".06"/><path d="M14 36L52 2H56L18 38Z" fill="#fff" opacity=".05"/>
    <path d="M0 36.6C20 28.6 40 40.6 54 32.6" fill="none" stroke="#ffe100" stroke-width="1.4"/><path d="M0 38.6C20 30.6 40 42.6 54 34.6" fill="none" stroke="#3cc8f4" stroke-width=".6"/>
    <g fill="#ffe100"><rect x="5" y="15" width="1.8" height=".7" transform="rotate(-40 5.9 15.3)"/><rect x="47" y="8" width="1.8" height=".7" transform="rotate(35 47.9 8.3)"/><rect x="45" y="22" width="1.4" height=".6" transform="rotate(-15 45.7 22.3)"/></g>
    <g fill="#fff" opacity=".7"><rect x="7" y="7" width="1.8" height=".7" transform="rotate(30 7.9 7.4)"/><rect x="8" y="25" width="1.4" height=".6" transform="rotate(60 8.7 25.3)"/><rect x="48" y="16" width="1.6" height=".6" transform="rotate(-25 48.8 16.3)"/></g></svg>`;
  const FAIXA = `<svg viewBox="0 0 54 6.6" preserveAspectRatio="none"><path d="M0 1.2H6V5.4H0L1.6 3.3Z" fill="#d9a800"/><path d="M54 1.2H48V5.4H54L52.4 3.3Z" fill="#d9a800"/><path d="M4 0H50V6.6H4Z" fill="#ffe100"/><path d="M4 6.6L6 5.4V6.6Z M50 6.6L48 5.4V6.6Z" fill="#9c7a00"/><path d="M4 .55H50" stroke="#fff" stroke-width=".35" opacity=".7"/><path d="M4 6.05H50" stroke="#0b2a7a" stroke-width=".3" opacity=".5"/></svg>`;
  const BASE = `<svg viewBox="0 0 54 8.4" preserveAspectRatio="none"><path d="M0 3.2C18 1.2 36 4.2 54 1.6V8.4H0Z" fill="#0b2a7a"/><path d="M0 2.6C18 .6 36 3.6 54 1" fill="none" stroke="#ffe100" stroke-width=".55"/></svg>`;
  const nomeHtml = n => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? `${esc(p[0])} <span class="s">${esc(p.slice(1).join(' '))}</span>` : esc(n); };
  function cracha(it, ed) {
    const ce = ed ? ' contenteditable="true" spellcheck="false"' : '';
    return `<div class="cz" data-id="${esc(it.id)}"><div class="tp">${TOPO}</div><div class="fu"></div><img class="lg" src="assets/docs/logo-sei.png" alt="">
      <div class="ft" style="${it.foto ? `background-image:url('${it.foto}')` : ''}">${it.foto ? '' : esc(iniciais(it.nome))}</div>
      <div class="nm" data-k="nome" style="font-size:${tamNome(it.nome)}mm"${ce}>${nomeHtml(it.nome)}</div>
      ${it.fn ? `<div class="fx">${FAIXA}</div><div class="fn" data-k="fn"${ce}>${esc(it.fn)}</div>` : ''}
      <div class="dt" data-k="dt"${ce}>${esc(it.dt)}</div>
      <div class="bs">${BASE}</div><div class="rd">SISTEMA DE ENSINO INCENTIVO · INEP 15590798 <b>${esc(E.ano)}</b></div></div>`;
  }
  function folhas(ed) {
    const l = escolhidos(); if (!l.length) return '<div class="pg"></div>';
    let h = ''; for (let i = 0; i < l.length; i += 9) h += `<div class="pg">${l.slice(i, i + 9).map(it => cracha(it, ed)).join('')}</div>`;
    return h;
  }

  /* ---------- lista ---------- */
  function lista() {
    const todos = itens();
    const l = SO ? todos.filter(it => String(it.id) === SO) : todos.filter(it => E.fil === 'todos' || marcado(it));
    const so = SO && l[0];
    $('crSo').hidden = !SO;
    if (SO) $('crSo').innerHTML = so ? `🪪 Crachá de <b>${esc(so.origem || so.nome)}</b>, feito com o cadastro. Baixe em PDF ou Word, ou <a href="cracha.html">veja os crachás de toda a equipe</a>.` : 'Essa pessoa não está no cadastro deste aparelho. <a href="cracha.html">Ver todos</a>';
    document.querySelectorAll('.cr-topo').forEach(x => { x.hidden = !!SO; });
    $('crLista').innerHTML = !todos.length ? '<div class="cr-vazio"><b>Nenhum funcionário cadastrado neste aparelho.</b> Cadastre a equipe em Gestão Escolar → Cadastro → Funcionários: o crachá de cada pessoa fica pronto sozinho. Também dá para usar <b>➕ Pessoa fora do cadastro</b>.</div>'
      : l.map(it => `<div class="cr-it" data-id="${esc(it.id)}">
        <input type="checkbox" class="ck" ${SO || marcado(it) ? 'checked' : ''} ${SO ? 'disabled' : ''} title="Recebe crachá">
        <label class="fo" style="${it.foto ? `background-image:url('${it.foto}')` : ''}" title="Pôr ou trocar a foto">${it.foto ? '' : esc(iniciais(it.nome))}<input type="file" accept="image/*" class="fin"></label>
        <input class="nm-in" data-k="nome" value="${esc(it.nome)}" placeholder="Nome no crachá">
        <input class="fn-in" data-k="fn" value="${esc(it.fn)}" placeholder="Função">
        <input class="dt-in" data-k="dt" value="${esc(it.dt)}" placeholder="Linha de baixo (disciplina, setor...)">
        ${it.extra ? '<button class="x" title="Tirar">✕</button>' : '<span></span>'}
        ${!it.extra && it.origem && it.origem !== it.nome ? `<small>No cadastro: ${esc(it.origem)}</small>` : ''}</div>`).join('');
  }
  function prever() {
    $('crEsc').innerHTML = folhas(true);
    const W = $('crPrev').clientWidth - 24, mm = 3.7795, esc2 = Math.min(1, W / (210 * mm));
    $('crEsc').style.transform = `scale(${esc2})`; $('crEsc').style.height = ($('crEsc').scrollHeight * esc2) + 'px';
  }
  function desenhar() { $('crAno').value = E.ano; $('crFil').value = E.fil; lista(); prever(); }

  function mudar(id, k, v) {
    const x = E.extras.find(e => String(e.id) === String(id));
    if (x) x[k] = v; else { E.ed[id] = E.ed[id] || {}; E.ed[id][k] = v; }
    guardar();
  }
  $('crLista').addEventListener('input', e => {
    const r = e.target.closest('.cr-it'); if (!r || !e.target.dataset.k) return;
    mudar(r.dataset.id, e.target.dataset.k, e.target.value); prever();
  });
  $('crLista').addEventListener('change', async e => {
    const r = e.target.closest('.cr-it'); if (!r) return; const id = r.dataset.id;
    if (e.target.classList.contains('ck')) { E.sel[id] = e.target.checked; guardar(); return desenhar(); }
    if (e.target.classList.contains('fin')) {
      const f = e.target.files[0]; if (!f) return;
      try {
        const foto = await recortar(f), x = E.extras.find(z => String(z.id) === String(id));
        if (x) { x.foto = foto; guardar(); }
        else { const p = pessoas.find(z => String(z.id) === String(id)); if (p) { p.foto = foto; await D.salvar('pessoas', p); } }
        msg('Foto colocada. Ela fica guardada no cadastro da pessoa.'); desenhar();
      } catch (er) { msg(er.message || 'Não consegui abrir a foto.'); }
    }
  });
  $('crLista').addEventListener('click', e => {
    const b = e.target.closest('.x'); if (!b) return; const id = b.closest('.cr-it').dataset.id;
    E.extras = E.extras.filter(x => String(x.id) !== String(id)); guardar(); desenhar();
  });
  $('crEsc').addEventListener('input', e => {
    const c = e.target.closest('[data-k]'), cz = e.target.closest('.cz'); if (!c || !cz) return;
    const v = c.textContent.replace(/\s+/g, ' ').trim(), k = c.dataset.k; mudar(cz.dataset.id, k, v);
    const inp = document.querySelector(`.cr-it[data-id="${CSS.escape(cz.dataset.id)}"] [data-k="${k}"]`); if (inp) inp.value = v;
  });
  $('crEsc').addEventListener('focusout', () => setTimeout(() => { if (!$('crEsc').contains(document.activeElement)) prever(); }, 50));
  $('crAno').oninput = e => { E.ano = e.target.value.trim(); guardar(); prever(); };
  $('crFil').onchange = e => { E.fil = e.target.value; guardar(); desenhar(); };
  $('crTodos').onclick = () => { itens().forEach(it => { E.sel[it.id] = true; }); guardar(); desenhar(); };
  $('crNenhum').onclick = () => { itens().forEach(it => { E.sel[it.id] = false; }); guardar(); desenhar(); };
  $('crNovo').onclick = () => { E.extras.push({ id: 'x' + Date.now().toString(36), nome: '', fn: '', dt: '', foto: '' }); guardar(); desenhar(); const l = document.querySelectorAll('.cr-it .nm-in'); if (l.length) l[l.length - 1].focus(); };
  $('crImp').onclick = () => { prever(); window.print(); };

  // foto: recorta o meio em quadrado (um pouco acima em fotos em pé, onde fica o rosto) e reduz para 600 px. Sem retoque.
  async function recortar(fl) {
    if (!/^image\//.test(fl.type)) throw new Error('Escolha uma foto.');
    const url = URL.createObjectURL(fl);
    try {
      const im = await new Promise((ok, er) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => er(new Error('Não consegui abrir a foto.')); i.src = url; });
      const lado = Math.min(im.naturalWidth, im.naturalHeight), T = Math.min(600, lado), cv = document.createElement('canvas'); cv.width = cv.height = T;
      const sx = (im.naturalWidth - lado) / 2, sy = Math.max(0, (im.naturalHeight - lado) / 2 - (im.naturalHeight > im.naturalWidth ? lado * .12 : 0));
      cv.getContext('2d').drawImage(im, sx, sy, lado, lado, 0, 0, T, T); return cv.toDataURL('image/jpeg', .86);
    } finally { URL.revokeObjectURL(url); }
  }

  /* ---------- baixar ---------- */
  const nomeArq = ext => { const u = SO && escolhidos()[0]; return u ? `Cracha-${(u.nome || 'pessoa').replace(/[^\wÀ-ú]+/g, '-')}-${E.ano}.${ext}` : `Crachas-equipe-${E.ano}.${ext}`; };
  function baixar(blob, arq) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = arq; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  const carregar = src => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.append(s); });
  const vazio = () => { if (!escolhidos().length) { msg('Marque pelo menos uma pessoa.'); return true; } };

  $('crPdf').onclick = async () => {
    if (vazio()) return;
    try {
      msg('Gerando o PDF…');
      if (!window.html2pdf) await carregar('assets/vendor/html2pdf.bundle.min.js');
      if (!window.html2canvas) await carregar('assets/vendor/html2canvas-1.4.1.min.js');
      await document.fonts.ready;
      const caixa = document.createElement('div'); caixa.className = 'cr-pdf';
      caixa.style.cssText = 'position:fixed;left:-9999px;top:0;width:210mm;background:#fff';
      caixa.innerHTML = folhas(false); document.body.append(caixa);
      await Promise.all([...caixa.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
      await new Promise(r => setTimeout(r, 300));
      const pgs = [...caixa.querySelectorAll('.pg')];
      const doc = await html2pdf().set({ margin: 0, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' } }).from('<div></div>').toPdf().get('pdf');
      for (let i = 0; i < pgs.length; i++) {
        const cv = await html2canvas(pgs[i], { scale: 3.2, useCORS: true, backgroundColor: '#ffffff' });
        if (i) doc.addPage('a4', 'portrait');
        doc.addImage(cv.toDataURL('image/jpeg', .94), 'JPEG', 0, 0, 210, 297);
      }
      caixa.remove(); baixar(doc.output('blob'), nomeArq('pdf'));
      msg('PDF pronto. Imprima em A4, tamanho real (100%), e recorte na linha tracejada.');
    } catch (e) { console.error(e); msg('Não foi possível gerar o PDF. Use o botão Imprimir e escolha "Salvar como PDF".'); }
  };

  /* Word: uma tabela por folha, 3 crachás por linha (54 | 5 | 54 | 5 | 54 mm) */
  const TW = 56.6929, EMU = 36000;
  const xe = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const run = (t, o) => `<w:r><w:rPr><w:rFonts w:ascii="${o.f}" w:hAnsi="${o.f}" w:cs="${o.f}"/>${o.b ? '<w:b/>' : ''}<w:color w:val="${o.c}"/>${o.sp ? `<w:spacing w:val="${o.sp}"/>` : ''}<w:sz w:val="${o.s}"/><w:szCs w:val="${o.s}"/></w:rPr><w:t xml:space="preserve">${xe(t)}</w:t></w:r>`;
  const par = r => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="center"/></w:pPr>${r}</w:p>`;
  function img(rid, mm, id, mmH) {
    const c = Math.round(mm * EMU), ch = Math.round((mmH || mm) * EMU);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${c}" cy="${ch}"/><wp:docPr id="${id}" name="Imagem ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="img${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${c}" cy="${ch}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }
  const corte = '<w:top w:val="dashed" w:sz="4" w:color="B7C0CF"/><w:left w:val="dashed" w:sz="4" w:color="B7C0CF"/><w:bottom w:val="dashed" w:sz="4" w:color="B7C0CF"/><w:right w:val="dashed" w:sz="4" w:color="B7C0CF"/>';
  const semBorda = '<w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/>';
  function celula(w, fill, conteudo, bordas, va) {
    return `<w:tc><w:tcPr><w:tcW w:w="${w}" w:type="dxa"/><w:tcBorders>${bordas}</w:tcBorders>${fill ? `<w:shd w:val="clear" w:color="auto" w:fill="${fill}"/>` : ''}<w:vAlign w:val="${va || 'center'}"/></w:tcPr>${conteudo || '<w:p/>'}</w:tc>`;
  }
  $('crDoc').onclick = async () => {
    if (vazio()) return;
    try {
      msg('Gerando o Word…');
      const l = escolhidos(), W = Math.round(54 * TW), G = Math.round(5 * TW);
      const midias = [], rels = ['<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.png"/>'];
      let id = 1, corpo = '';
      const fotoRid = it => { if (!it.foto) return ''; const n = midias.length + 1, rid = 'rIdF' + n; midias.push(['media/f' + n + '.jpg', it.foto.split(',')[1]]); rels.push(`<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/f${n}.jpg"/>`); return rid; };
      const SEC = [['topo', 29], ['foto', 30], ['nome', 9], ['fn', 7], ['dt', 5.5], ['rd', 5.5]];
      const bordaSec = (k, it) => {
        const t = k === 'topo' ? '<w:top w:val="dashed" w:sz="4" w:color="B7C0CF"/>' : '<w:top w:val="nil"/>', b = k === 'rd' ? '<w:bottom w:val="dashed" w:sz="4" w:color="B7C0CF"/>' : '<w:bottom w:val="nil"/>';
        return t + '<w:left w:val="dashed" w:sz="4" w:color="B7C0CF"/>' + b + '<w:right w:val="dashed" w:sz="4" w:color="B7C0CF"/>';
      };
      for (let p = 0; p < l.length; p += 9) {
        const folha = l.slice(p, p + 9); let linhas = '';
        for (let r = 0; r < folha.length; r += 3) {
          const tri = folha.slice(r, r + 3), rids = tri.map(fotoRid);
          SEC.forEach(([k, alt]) => {
            let tr = `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${Math.round(alt * TW)}" w:hRule="exact"/></w:trPr>`;
            for (let c = 0; c < 3; c++) {
              const it = tri[c]; if (c) tr += celula(G, '', '', semBorda);
              if (!it) { tr += celula(W, '', '', semBorda); continue; }
              let fill = '', cont = '';
              if (k === 'topo') { fill = '1450D8'; cont = par(img('rIdLogo', 30, id++, 30 * 383 / 533)); }
              else if (k === 'foto') cont = rids[c] ? par(img(rids[c], 27, id++)) : par(run(iniciais(it.nome), { f: 'Arial Black', b: 1, c: '1450D8', s: 56 }));
              else if (k === 'nome') cont = par(run(it.nome, { f: 'Arial Black', b: 1, c: '0B2A7A', s: Math.round(tamNome(it.nome) * 4.2) }));
              else if (k === 'fn') { fill = 'FFE100'; cont = par(run(String(it.fn || '').toUpperCase(), { f: 'Arial', b: 1, c: '0B2A7A', s: 16, sp: 30 })); }
              else if (k === 'dt') { fill = 'E3F6FF'; cont = par(run(it.dt, { f: 'Arial', b: 1, c: '4A5A7C', s: 12 })); }
              else { fill = '0B2A7A'; cont = par(run('SISTEMA DE ENSINO INCENTIVO · INEP 15590798  ', { f: 'Arial', b: 1, c: 'FFFFFF', s: 8 }) + run(E.ano, { f: 'Arial Black', b: 1, c: 'FFE100', s: 11 })); }
              tr += celula(W, fill, cont, bordaSec(k, it));
            }
            linhas += tr + '</w:tr>';
          });
          if (r + 3 < folha.length) linhas += `<w:tr><w:trPr><w:trHeight w:val="${G}" w:hRule="exact"/></w:trPr>${[W, G, W, G, W].map(w => celula(w, '', '', semBorda)).join('')}</w:tr>`;
        }
        corpo += `<w:tbl><w:tblPr><w:tblW w:w="${3 * W + 2 * G}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${[W, G, W, G, W].map(w => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${linhas}</w:tbl>`;
        corpo += p + 9 < l.length ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
      }
      const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${corpo}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${Math.round(12.5 * TW)}" w:right="0" w:bottom="0" w:left="${Math.round(17 * TW)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
      const z = new JSZip();
      z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
      z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file('word/_rels/document.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`);
      z.file('word/document.xml', docXml);
      z.file('word/media/logo.png', await (await fetch('assets/docs/logo-sei.png')).arrayBuffer());
      midias.forEach(([n, b64]) => z.file('word/' + n, b64, { base64: true }));
      E.ultimo = l.map(it => String(it.id)); guardar();
      baixar(await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), nomeArq('docx'));
      msg('Word pronto. Nome, função e linha de baixo podem ser editados no Word; depois use ⬆ Enviar Word editado para trazer as mudanças de volta.');
    } catch (e) { console.error(e); msg('Não foi possível gerar o Word.'); }
  };

  /* volta do Word editado: lê as tabelas (7 linhas por fileira de crachás: 6 partes + espaço) */
  $('crUp').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      msg('Lendo o Word…');
      if (!window.mammoth) await carregar('assets/vendor/mammoth.browser.min.js');
      const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
      const box = document.createElement('div'); box.innerHTML = r.value;
      const lidos = [];
      box.querySelectorAll('table').forEach(t => {
        const trs = [...t.querySelectorAll('tr')];
        for (let i = 0; i + 5 < trs.length; i += 7) {
          const cel = n => [...trs[i + n].children].map(td => td.textContent.replace(/\s+/g, ' ').trim());
          const nm = cel(2), fn = cel(3), dt = cel(4);
          [0, 2, 4].forEach(c => { if (nm[c] != null && (nm[c] || fn[c])) lidos.push({ nome: nm[c], fn: fn[c] || '', dt: dt[c] || '' }); });
        }
      });
      const ids = (E.ultimo || []).length ? E.ultimo : escolhidos().map(it => String(it.id));
      if (!lidos.length) return msg('Não achei crachás neste Word. Use um Word baixado aqui pelo botão ⬇ Baixar Word.');
      const atuais = itens(); let n = 0;
      lidos.forEach((x, i) => {
        const id = ids[i]; if (!id) return; const it = atuais.find(a => String(a.id) === id); if (!it) return;
        const fnAtual = String(it.fn || '');
        mudar(id, 'nome', x.nome); mudar(id, 'fn', x.fn && x.fn === fnAtual.toUpperCase() ? fnAtual : (x.fn ? x.fn.charAt(0) + x.fn.slice(1).toLowerCase() : '')); mudar(id, 'dt', x.dt); n++;
      });
      desenhar(); msg(`${n} crachá(s) atualizado(s) com o Word. Confira a prévia e baixe o PDF.`);
    } catch (er) { console.error(er); msg('Não consegui ler esse Word.'); }
  };

  async function iniciar() {
    try { pessoas = D ? await D.listar('pessoas') : []; } catch (e) { pessoas = []; }
    desenhar();
  }
  window.addEventListener('resize', prever);
  if (D && D.ouvir) try { D.ouvir(ev => { if (ev && ev.col === 'pessoas') iniciar(); }); } catch (e) { }
  iniciar(); document.fonts && document.fonts.ready.then(prever);
})();
