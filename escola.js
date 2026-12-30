/* Gestão Escolar: painel "Hoje", cronograma com prazos automáticos e cadastro de alunos e funcionários */
(function () {
  'use strict';
  const D = window.seiDados, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- tabelas fixas ---------- */
  const ETAPAS = { ei: ['Educação Infantil', ['Maternal', 'Pré I', 'Pré II']], f1: ['Fundamental I', ['1º ano', '2º ano', '3º ano', '4º ano', '5º ano']], f2: ['Fundamental II', ['6º ano', '7º ano', '8º ano', '9º ano']],
    em: ['Ensino Médio', ['1ª série (Médio)', '2ª série (Médio)']], cv: ['Convênio', ['3ª série (Convênio)']], pv: ['Pré-vestibular', ['Pré-vestibular']] };
  const TURMAS = Object.values(ETAPAS).flatMap(e => e[1]);
  const etapaDe = t => Object.keys(ETAPAS).find(k => ETAPAS[k][1].includes(t)) || '';
  const PERFIS = { direcao: '⭐ Direção', secretaria: '🗂️ Secretaria', coordenacao: '🧩 Coordenação', professor: '👩‍🏫 Professores', aee: '🤝 AEE', financeiro: '💰 Financeiro', familias: '👨‍👩‍👧 Famílias' };
  const TURMAS_PROF = ['Maternal', 'Pré I', 'Pré II', '1º ano', '2º ano', '3º ano', '4º ano', '5º ano', '6º ano', '7º ano', '8º ano', '9º ano', '1ª série (Médio)', '2ª série (Médio)', '3ª série (Convênio)', 'Pré-vestibular'];
  const FUNCOES = [['Direção', 'direcao'], ['Secretaria', 'secretaria'], ['Coordenação pedagógica', 'coordenacao'], ['Professor(a)', 'professor'], ['AEE', 'aee'], ['Financeiro', 'financeiro'], ['Apoio / serviços gerais', 'apoio']];
  const GRUPOS = ['1ª Avaliação', '2ª Avaliação', '3ª Avaliação', '4ª Avaliação', 'Recuperação', 'Planejamento', 'Reunião', 'Conselho de Classe', 'Matrícula', 'Evento', 'Meta do PPP', 'Outra'];
  const COR = { '1ª Avaliação': '#1e4fb8', '2ª Avaliação': '#2e7d32', '3ª Avaliação': '#ef6c00', '4ª Avaliação': '#6a1b9a', 'Recuperação': '#c62828', 'Planejamento': '#6d4c41', 'Reunião': '#00838f', 'Conselho de Classe': '#ad1457', 'Matrícula': '#0b2a6b', 'Evento': '#00acc1', 'Meta do PPP': '#b8860b', 'Outra': '#5a6f8e' };
  const ETAPA_AV = { questoes: '📝', prontas: '🖨️', provas: '✏️', notas: '📊' };

  /* ---------- datas ---------- */
  const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const soma = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
  const util = s => { const d = pd(s), w = d.getDay(); if (w === 6) d.setDate(d.getDate() - 1); if (w === 0) d.setDate(d.getDate() - 2); return iso(d); }; // prazo no fim de semana -> sexta antes
  const utilDepois = s => { const d = pd(s), w = d.getDay(); if (w === 6) d.setDate(d.getDate() + 2); if (w === 0) d.setDate(d.getDate() + 1); return iso(d); };
  const hoje = () => iso(new Date());
  const dif = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const fmt = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '';
  const fmtS = s => s ? SEM[pd(s).getDay()] + ', ' + fmt(s) : '';
  const periodo = it => it.de && it.ate && it.de !== it.ate ? `${fmtS(it.de)} a ${fmtS(it.ate)}` : fmtS(it.ate || it.de);
  const falta = n => n === 0 ? 'termina hoje' : n === 1 ? 'falta 1 dia' : n > 0 ? `faltam ${n} dias` : n === -1 ? 'venceu ontem' : `venceu há ${-n} dias`;

  /* ---------- estado ---------- */
  let comunicados = [], emEntregas = null, aba = 'hoje', sub = 'alunos', pessoas = [], alunos = [], crono = [], filtroG = '', busca = '', editando = null;
  const anoAtual = () => { const d = new Date(); return String(d.getMonth() >= 9 ? d.getFullYear() + 1 : d.getFullYear()); };
  let ano = anoAtual();
  const eu = () => D.usuario();
  const gestor = () => ['direcao', 'secretaria', 'coordenacao'].includes(eu().perfil);
  const podeAluno = () => gestor() || eu().perfil === 'financeiro'; // o Financeiro também faz a matrícula

  /* ---------- DOSSIÊ DO ALUNO: documentos anexados (foto do papel ou PDF), guardados no aparelho e espelhados na nuvem ---------- */
  const TIPOS_DOC = ['Histórico escolar', 'Ressalva / declaração de transferência', 'Certidão de nascimento', 'RG / CPF do aluno', 'Documento do responsável', 'Comprovante de residência', 'Cartão de vacina', 'Laudo ou relatório (AEE)', 'Foto 3x4', 'Contrato de matrícula assinado', 'Outro'];
  const ESSENCIAIS = ['Histórico escolar', 'Ressalva / declaração de transferência', 'Certidão de nascimento', 'Documento do responsável', 'Comprovante de residência'];
  let dosP = null;
  const dosDb = () => dosP || (dosP = new Promise((ok, er) => { const r = indexedDB.open('sei-dossie', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('docs')) r.result.createObjectStore('docs', { keyPath: 'id' }).createIndex('aluno', 'aluno'); }; r.onsuccess = () => ok(r.result); r.onerror = () => er(r.error); }));
  const dosTx = (modo, fn) => dosDb().then(d => new Promise((ok, er) => { const t = d.transaction('docs', modo); const o = fn(t.objectStore('docs')); t.oncomplete = () => ok(o && o.result !== undefined ? o.result : o); t.onerror = () => er(t.error); }));
  const dossieDe = alunoId => dosTx('readonly', s => s.index('aluno').getAll(alunoId)).then(l => (l || []).sort((a, b) => (a.criado || 0) - (b.criado || 0)));
  let dosConta = {};
  async function contarDossie() { try { const l = await dosTx('readonly', s => s.getAll()); dosConta = {}; for (const x of l || []) (dosConta[x.aluno] = dosConta[x.aluno] || []).push(x.tipo); } catch (e) { dosConta = {}; } }
  const lerArq = f => new Promise((ok, er) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => er(r.error); r.readAsDataURL(f); });
  // foto do documento: reduz para no máximo 1800 px e JPEG, para caber bem no aparelho e na nuvem
  async function prepararArq(f) {
    if (f.type === 'application/pdf') { if (f.size > 8e6) throw new Error(`O PDF “${f.name}” tem ${(f.size / 1e6).toFixed(1)} MB. O limite é 8 MB.`); return { mime: f.type, dados: await lerArq(f), tam: f.size }; }
    if (!/^image\//.test(f.type)) throw new Error(`“${f.name}” não é foto nem PDF.`);
    const url = URL.createObjectURL(f); try {
      const im = await new Promise((ok, er) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => er(new Error(`Não consegui abrir a foto “${f.name}”.`)); i.src = url; });
      const k = Math.min(1, 1800 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      const dados = c.toDataURL('image/jpeg', 0.75); return { mime: 'image/jpeg', dados, tam: Math.round(dados.length * 0.75) };
    } finally { URL.revokeObjectURL(url); }
  }
  const blobDe = x => fetch(x.dados).then(r => r.blob());
  const nomeArq = (x, a) => `${x.tipo} - ${(a && a.nome) || 'aluno'}`.replace(/[\\/:*?"<>|]/g, '') + (x.mime === 'application/pdf' ? '.pdf' : '.jpg');
  async function desenharDossie(a) {
    const box = $('#es-dos'); if (!box) return; const l = await dossieDe(a.id), tem = new Set(l.map(x => x.tipo));
    box.innerHTML = `<div class="es-linha es-dos-chk">${ESSENCIAIS.map(t => `<span class="chip ${tem.has(t) ? 'ok' : 'breve'}">${tem.has(t) ? '✓' : '○'} ${esc(t)}</span>`).join('')}</div>
      ${l.length ? `<div class="es-dos-grid">${l.map(x => `<figure class="es-dos-it">${x.mime === 'application/pdf' ? '<div class="es-dos-pdf">PDF</div>' : `<img src="${x.dados}" alt="${esc(x.tipo)}">`}<figcaption><b>${esc(x.tipo)}</b><small>${esc(x.obs || '')}${x.obs ? ' · ' : ''}anexado em ${fmt(x.data)}/${(x.data || '').slice(0, 4)}</small></figcaption><div class="es-linha"><button type="button" class="b" data-dosver="${x.id}">👁 Ver</button><button type="button" class="b" data-dosbx="${x.id}">⬇ Baixar</button><button type="button" class="b" data-dosdel="${x.id}">🗑️</button></div></figure>`).join('')}</div>` : '<p class="es-dica">Nenhum documento anexado ainda.</p>'}`;
    box.onclick = async e => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.dosver || b.dataset.dosbx || b.dataset.dosdel; const x = l.find(y => y.id === id); if (!x) return;
      if (b.dataset.dosdel) { if (!confirm(`Tirar “${x.tipo}” do dossiê?`)) return; await dosTx('readwrite', s => s.delete(x.id)); return desenharDossie(a); }
      const bl = await blobDe(x);
      if (b.dataset.dosbx && window.seiBaixar && window.seiBaixar.entregar) return window.seiBaixar.entregar(bl, nomeArq(x, a), x.tipo);
      const u = URL.createObjectURL(bl); if (b.dataset.dosbx) { const k = document.createElement('a'); k.href = u; k.download = nomeArq(x, a); document.body.appendChild(k); k.click(); k.remove(); } else window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  }
  async function anexar(a, files) {
    const tipo = $('#es-dostipo').value, obs = $('#es-dosobs').value.trim(), st = $('#es-dosst'); let n = 0;
    for (const f of files) { try { st.textContent = `⏳ Preparando ${f.name}…`; const p = await prepararArq(f); await dosTx('readwrite', s => s.put(Object.assign({ id: D.uid(), aluno: a.id, tipo, obs, nome: f.name, data: hoje(), criado: Date.now(), atualizado: Date.now(), por: eu().nome || '' }, p))); n++; } catch (er) { alert(er.message || er); } }
    st.textContent = n ? `✅ ${n} documento(s) anexado(s). Já ficam guardados, mesmo sem apertar Salvar.` : ''; $('#es-dosobs').value = ''; await desenharDossie(a);
  }
  async function carregar() { [pessoas, alunos, crono, boletins, notasDocs, freqDocs, comunicados, metasDocs] = await Promise.all(['pessoas', 'alunos', 'cronograma', 'boletins', 'notas', 'frequencia', 'comunicados', 'metas'].map(c => D.listar(c))); pessoas.sort((a, b) => a.nome.localeCompare(b.nome)); alunos.sort((a, b) => a.nome.localeCompare(b.nome)); }

  /* ---------- regras do cronograma ---------- */
  const profsDe = it => pessoas.filter(p => p.ativo !== false && p.perfil === 'professor' && (!(it.etapas || []).length || !(p.etapas || []).length || p.etapas.some(e => it.etapas.includes(e))));
  const entregue = (it, p) => !!(it.entregas || {})[p.id];
  function estado(it) {
    const h = hoje(), de = it.de || it.ate, ate = it.ate || it.de; if (!ate) return ['futuro', 'sem data'];
    if (it.controle) { const ps = profsDe(it), ok = ps.filter(p => entregue(it, p)).length; if (ps.length && ok === ps.length) return ['ok', '✅ todos entregaram']; }
    else if (it.feito) return ['ok', '✅ concluído'];
    if (h < de) { const n = dif(h, de); return [n <= 7 ? 'breve' : 'futuro', n <= 7 ? `⏳ começa em ${n} dia${n > 1 ? 's' : ''}` : `começa ${fmt(de)}`]; }
    if (h <= ate) return ['aberto', '🟢 ' + falta(dif(h, ate))];
    return it.controle ? ['atrasado', '🔴 ' + falta(dif(h, ate))] : ['encerrado', 'encerrado'];
  }
  const meu = (it, u) => u.perfil === 'direcao' || (it.quem || []).includes(u.perfil) || (it.cobra || []).includes(u.perfil);
  const telZap = t => { let n = String(t || '').replace(/\D/g, ''); if (!n) return ''; if (n.length <= 11) n = '55' + n; return n; };
  const zap = (p, it) => { const n = telZap(p.whatsapp); if (!n) return ''; const msg = `Olá, ${p.nome.split(' ')[0]}! 😊 Lembrete do SEI: “${it.titulo}” vai até ${fmtS(it.ate)} (${falta(dif(hoje(), it.ate))}). Pode nos enviar? Obrigado(a)!`; return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`; };

  // gera as etapas de uma avaliação a partir da semana de provas
  function etapasAvaliacao(g, de, ate, etapas, extras) {
    const q2 = util(soma(de, -15)), q1 = utilDepois(soma(q2, -6)), pr = util(soma(de, -3)), n2 = util(soma(ate, 7)), base = { ano, grupo: g, etapas };
    const l = [
      { ...base, etapa: 'questoes', titulo: `Entrega das questões — ${g}`, de: q1, ate: q2, quem: ['professor'], cobra: ['secretaria', 'coordenacao'], controle: true, obs: 'Professores enviam as questões das provas à secretaria.' },
      { ...base, etapa: 'prontas', titulo: `Provas prontas — ${g}`, de: utilDepois(soma(q2, 1)), ate: pr, quem: ['secretaria', 'coordenacao'], cobra: ['direcao'], obs: 'Revisão, montagem e impressão das provas.' },
      { ...base, etapa: 'provas', titulo: `Semana de provas — ${g}`, de, ate, quem: ['professor', 'secretaria', 'coordenacao', 'familias'], cobra: [] },
      { ...base, etapa: 'notas', titulo: `Entrega das notas — ${g}`, de: utilDepois(soma(ate, 1)), ate: n2, quem: ['professor'], cobra: ['secretaria'], controle: true, obs: 'Professores lançam e entregam as notas.' }];
    if (extras.conselho) l.push({ ...base, etapa: 'outra', grupo: 'Conselho de Classe', titulo: `Conselho de Classe — ${g}`, de: utilDepois(soma(n2, 3)), ate: utilDepois(soma(n2, 3)), quem: ['direcao', 'coordenacao', 'professor'], cobra: [] });
    if (extras.reuniao) l.push({ ...base, etapa: 'outra', grupo: 'Reunião', titulo: `Reunião de pais — resultados da ${g}`, de: utilDepois(soma(n2, 7)), ate: utilDepois(soma(n2, 7)), quem: ['coordenacao', 'secretaria', 'familias'], cobra: ['direcao'] });
    return l;
  }
  // semanas de provas sugeridas: do calendário pedagógico deste aparelho, se houver
  function calendarios() { return new Promise(ok => { try { const r = indexedDB.open('sei-docs', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => { const t = r.result.transaction('docs').objectStore('docs').getAll(); t.onsuccess = () => ok((t.result || []).filter(d => d.tipo === 'calendario')); t.onerror = () => ok([]); }; r.onerror = () => ok([]); } catch (e) { ok([]); } }); }
  const ultimaSemana = fim => { let f = util(fim); const d = pd(f); d.setDate(d.getDate() - (d.getDay() - 1)); return [iso(d), f]; }; // segunda a sexta da última semana
  async function sugestaoProvas(a) {
    const cal = (await calendarios()).filter(c => c.ano === a).sort((x, y) => (y.atualizado || 0) - (x.atualizado || 0))[0]; const s = [null, null, null, null];
    if (cal) {
      (cal.eventos || []).filter(e => e.tipo === 'Avaliação' && e.de).forEach(e => { const m = /([1-4])\s*ª/.exec(e.desc || ''); if (!m) return; const i = +m[1] - 1, f = e.ate || e.de; s[i] = s[i] ? [s[i][0] < e.de ? s[i][0] : e.de, s[i][1] > f ? s[i][1] : f] : [e.de, f]; });
      const bim = cal.divisoes && cal.divisoes.bim; for (let i = 0; i < 4; i++) if (!s[i] && bim && bim[i] && bim[i][1]) s[i] = ultimaSemana(bim[i][1]);
      if (s.some(x => !x) && cal.inicio && cal.fim) { const t = dif(cal.inicio, cal.fim); for (let i = 0; i < 4; i++) if (!s[i]) s[i] = ultimaSemana(soma(cal.inicio, Math.round(t * (i + 1) / 4))); }
      return { s, de: 'calendário pedagógico de ' + a };
    }
    const pad = [`${a}-04-24`, `${a}-06-26`, `${a}-09-25`, `${a}-11-27`]; return { s: pad.map(ultimaSemana), de: '' };
  }

  /* ---------- quem está usando ---------- */
  function montaVerComo() {
    const u = eu(), sel = $('#vercomo'); if (D.nuvem && D.nuvem.usuario) { sel.innerHTML = `<option>${esc(u.nome || u.email)}</option>`; sel.disabled = true; return; }
    const ops = [['direcao', 'Direção'], ['secretaria', 'Secretaria'], ['coordenacao', 'Coordenação'], ['aee', 'AEE'], ['financeiro', 'Financeiro']].map(([p, n]) => `<option value="${p}|" ${u.perfil === p ? 'selected' : ''}>Ver como: ${n}</option>`)
      .concat(pessoas.filter(p => p.perfil === 'professor' && p.ativo !== false).map(p => `<option value="professor|${p.id}" ${u.pessoaId === p.id ? 'selected' : ''}>Prof. ${esc(p.nome)}</option>`));
    sel.innerHTML = ops.join(''); sel.onchange = () => { const [perfil, id] = sel.value.split('|'); const p = pessoas.find(x => x.id === id); D.verComo({ perfil, pessoaId: id || '', nome: p ? p.nome : sel.selectedOptions[0].textContent.replace('Ver como: ', '') }); };
  }

  /* ---------- HOJE ---------- */
  function cardHoje(it, u) {
    const [cl, txt] = estado(it), c = COR[it.grupo] || '#1a73e8'; let corpo = '';
    if (it.controle) {
      const ps = profsDe(it), ok = ps.filter(p => entregue(it, p));
      if (u.perfil === 'professor') { const p = pessoas.find(x => x.id === u.pessoaId); if (p) corpo = entregue(it, p) ? `<p>✅ Você já entregou. Obrigado!</p>` : (cl === 'atrasado' ? `<p>⚠️ <b>O prazo venceu em ${fmtS(it.ate)}.</b> Envie à secretaria o quanto antes.</p>` : cl === 'breve' ? `<p>⏳ O período de entrega começa em <b>${fmtS(it.de)}</b> e vai até <b>${fmtS(it.ate)}</b>.</p>` : `<p>📢 <b>Está no período de entrega.</b> Envie à secretaria até <b>${fmtS(it.ate)}</b>.</p>`) + `<div class="es-linha"><button class="b main" data-entreguei="${it.id}">✅ Já entreguei</button></div>`; }
      else {
        corpo = `<div class="es-barra"><i style="width:${ps.length ? Math.round(ok.length * 100 / ps.length) : 0}%"></i></div><p><b>${ok.length} de ${ps.length}</b> professores entregaram.</p>`;
        const pend = ps.filter(p => !entregue(it, p));
        if (pend.length && (it.cobra || []).concat(['direcao']).includes(u.perfil)) corpo += `<ul class="es-pend">${pend.map(p => `<li><b>⏳ ${esc(p.nome)}</b>${zap(p, it) ? `<a class="b es-zap" href="${zap(p, it)}" target="_blank" rel="noopener">💬 Cobrar</a>` : '<span class="chip">sem WhatsApp</span>'}<button class="b" data-recebi="${it.id}|${p.id}">✔ Recebido</button></li>`).join('')}</ul>`;
        if (!ps.length) corpo += '<p class="es-dica">Cadastre os professores (aba Cadastro) para acompanhar as entregas.</p>';
      }
    } else if (it.obs) corpo = `<p>${esc(it.obs)}</p>`;
    return `<article class="es-card" style="--c:${c}"><div class="es-linha"><span class="chip ${cl}">${txt}</span><span class="chip">${esc(it.grupo)}</span></div><h3>${ETAPA_AV[it.etapa] || '📌'} ${esc(it.titulo)}</h3><div class="es-data">🗓️ ${periodo(it)}</div>${corpo}</article>`;
  }
  function telaHoje() {
    const u = eu(), h = hoje(), meus = crono.filter(it => meu(it, u));
    const agora = meus.filter(it => { const [cl] = estado(it); if (cl === 'aberto' || cl === 'breve') return true; if (cl === 'atrasado') return u.perfil !== 'professor' || !entregue(it, { id: u.pessoaId }); return false; }).sort((a, b) => (a.ate || '').localeCompare(b.ate || ''));
    const prox = meus.filter(it => (it.de || it.ate) > h && dif(h, it.de || it.ate) > 7 && dif(h, it.de || it.ate) <= 45).sort((a, b) => (a.de || '').localeCompare(b.de || ''));
    let x = `<section class="es-sec"><h2>📌 Hoje, ${fmtS(h)} <small>${esc(u.nome || '')}</small></h2>`;
    if (!crono.length) x += `<div class="es-vazio"><b>Ainda não há cronograma.</b>Monte o cronograma do ano na aba 🗓️ Cronograma: o site calcula sozinho os prazos de questões, provas prontas e notas.<br><br><button class="b main" data-ir="crono">🗓️ Montar o cronograma</button></div>`;
    else if (!agora.length) x += `<div class="es-vazio"><b>🎉 Nada pendente para você agora.</b>Os próximos prazos aparecem abaixo.</div>`;
    else {
      const atras = agora.filter(it => estado(it)[0] === 'atrasado').length, abertos = agora.filter(it => estado(it)[0] === 'aberto').length;
      x += `<div class="es-num"><div style="--c:#2e7d32"><b>${abertos}</b><span>prazos abertos</span></div><div style="--c:#8a5a00"><b>${agora.length - abertos - atras}</b><span>começam nesta semana</span></div><div style="--c:#b3261e"><b>${atras}</b><span>atrasados</span></div></div>`;
      x += `<div class="es-grid">${agora.map(it => cardHoje(it, u)).join('')}</div>`;
    }
    x += '</section>';
    if (gestor()) { const cs = comunicados.slice().sort((a, b) => (b.data || '').localeCompare(a.data || '')).slice(0, 6);
      x += `<section class="es-sec"><h2>📢 Comunicados para as famílias</h2><div class="es-acoes"><button class="b main" id="es-novocom">➕ Novo comunicado</button></div>${cs.length ? `<div class="es-grid">${cs.map(c => `<article class="es-card" style="--c:#00838f"><div class="es-linha"><span class="chip">${fmtS(c.data)}</span><span class="chip">${(c.turmas || []).length ? esc(c.turmas.join(', ')) : 'Todas as turmas'}</span></div><h3>${esc(c.titulo)}</h3><p>${esc(c.texto).slice(0, 180)}${(c.texto || '').length > 180 ? '…' : ''}</p><div class="es-linha"><button class="b" data-edcom="${c.id}">✏️ Editar</button><button class="b" data-delcom="${c.id}">🗑️</button></div></article>`).join('')}</div>` : '<p class="es-dica">Os comunicados aparecem na Área das Famílias de cada aluno.</p>'}</section>`; }
    if (prox.length) x += `<section class="es-sec"><h2>🔭 Próximas semanas</h2><div class="es-grid">${prox.slice(0, 9).map(it => `<article class="es-card" style="--c:${COR[it.grupo] || '#1a73e8'}"><div class="es-linha"><span class="chip">${esc(it.grupo)}</span></div><h3>${ETAPA_AV[it.etapa] || '📌'} ${esc(it.titulo)}</h3><div class="es-data">🗓️ ${periodo(it)}</div></article>`).join('')}</div></section>`;
    return x;
  }

  function telaCom(c) {
    c = c || { titulo: '', texto: '', turmas: [], data: hoje() };
    $('#es').innerHTML = `<form class="es-form" id="es-fcom"><h3>📢 ${c.id ? 'Editar' : 'Novo'} comunicado para as famílias</h3>
      <div class="es-g2"><label>Título<input name="titulo" required value="${esc(c.titulo)}" placeholder="Ex.: Reunião de pais — 1ª Avaliação"></label><label>Data<input type="date" name="data" value="${c.data}"></label></div>
      <label>Mensagem<textarea name="texto" required style="min-height:140px">${esc(c.texto)}</textarea></label>
      <div><b>Para quais turmas</b> <small>(nenhuma marcada = todas)</small><div class="es-marcas">${TURMAS.map(t => `<label><input type="checkbox" name="t" value="${t}" ${(c.turmas || []).includes(t) ? 'checked' : ''}> ${t}</label>`).join('')}</div></div>
      <div class="es-acoes"><button class="b main">📢 Publicar para as famílias</button><button type="button" class="b" data-ir="hoje">Cancelar</button></div></form>`;
    $('#es-fcom').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); Object.assign(c, { titulo: f.get('titulo').trim(), texto: f.get('texto').trim(), data: f.get('data') || hoje(), turmas: f.getAll('t') }); await D.salvar('comunicados', c); aba = 'hoje'; desenhar(); };
  }

  /* ---------- CRONOGRAMA ---------- */
  function telaCrono() {
    const l = crono.filter(it => it.ano === ano && (!filtroG || it.grupo === filtroG)).sort((a, b) => (a.de || a.ate || '').localeCompare(b.de || b.ate || ''));
    const anos = [...new Set(crono.map(it => it.ano).concat([ano, anoAtual()]))].sort();
    let x = `<section class="es-sec"><h2>🗓️ Cronograma de atividades <select id="es-ano" class="es-busca" style="flex:0 0 auto;min-width:96px;font-size:15px">${anos.map(a => `<option ${a === ano ? 'selected' : ''}>${a}</option>`).join('')}</select></h2>
      ${gestor() ? '' : '<p class="es-dica">Só a direção, a secretaria e a coordenação mudam o cronograma.</p>'}<div class="es-acoes">${gestor() ? `<button class="b main" id="es-gerar">⚙️ ${crono.some(it => it.ano === ano && /Avaliação/.test(it.grupo)) ? 'Refazer prazos das avaliações' : 'Montar as 4 avaliações'}</button><button class="b" id="es-nova">➕ Nova atividade</button>` : ''}${l.length ? '<button class="b" id="es-pdf">📄 PDF para o mural</button><button class="b" id="es-word">⬇ Word</button>' : ''}</div>
      <div class="es-sub">${['', ...GRUPOS].filter(g => !g || crono.some(it => it.ano === ano && it.grupo === g)).map(g => `<button data-fg="${g}" class="${g === filtroG ? 'on' : ''}">${g || 'Tudo'}</button>`).join('')}</div>`;
    if (!l.length) x += `<div class="es-vazio"><b>Cronograma de ${ano} vazio.</b>Toque em <b>⚙️ Montar as 4 avaliações</b>: informe as semanas de provas e o site calcula os prazos de entrega das questões (15 dias antes), provas prontas (3 dias antes) e notas (7 dias depois).</div>`;
    let mes = '';
    x += l.map(it => { const m = (it.de || it.ate || '').slice(0, 7), [cl, txt] = estado(it); let cab = ''; if (m !== mes) { mes = m; cab = `${m ? `</div><div class="es-mes">${MESES[+m.slice(5) - 1]}</div><div class="es-grid">` : ''}`; }
      const ps = it.controle ? profsDe(it) : [], ok = ps.filter(p => entregue(it, p)).length;
      return cab + `<article class="es-card" style="--c:${COR[it.grupo] || '#1a73e8'}"><div class="es-linha"><span class="chip ${cl}">${txt}</span><span class="chip">${esc(it.grupo)}</span></div><h3>${ETAPA_AV[it.etapa] || '📌'} ${esc(it.titulo)}</h3><div class="es-data">🗓️ ${periodo(it)}</div>
        <p>👥 ${(it.quem || []).map(q => PERFIS[q] || q).join(' · ') || '—'}${(it.cobra || []).length ? `<br>📣 Acompanha: ${it.cobra.map(q => PERFIS[q] || q).join(' · ')}` : ''}</p>${it.controle ? `<div class="es-barra"><i style="width:${ps.length ? Math.round(ok * 100 / ps.length) : 0}%"></i></div><p>${ok} de ${ps.length} entregaram</p>` : ''}
        ${gestor() ? `<div class="es-linha"><button class="b" data-ed="${it.id}">✏️ Editar</button>${it.controle ? `<button class="b" data-acomp="${it.id}">📋 Entregas</button>` : `<button class="b" data-feito="${it.id}">${it.feito ? '↩ Reabrir' : '✅ Concluído'}</button>`}<button class="b" data-del="${it.id}" title="Apagar">🗑️</button></div>` : ''}</article>`; }).join('').replace(/^<\/div>/, '') + (l.length ? '</div>' : '');
    return x + '</section>';
  }
  async function telaGerar() {
    const { s, de } = await sugestaoProvas(ano), atuais = crono.filter(it => it.ano === ano && it.etapa === 'provas');
    const val = i => { const a = atuais.find(it => it.grupo === `${i + 1}ª Avaliação`); return a ? [a.de, a.ate] : s[i] || ['', '']; };
    $('#es').innerHTML = `<form class="es-form" id="es-fg"><h3>⚙️ Avaliações de ${ano}</h3>
      <p class="es-dica">Informe a <b>semana de provas</b> de cada avaliação${de ? ` (já preenchida pelo <b>${esc(de)}</b>)` : ' (sugestão: última semana de cada bimestre — confira)'}. O site calcula:<br>📝 <b>entrega das questões</b>: 1 semana, terminando 15 dias antes · 🖨️ <b>provas prontas</b>: 3 dias antes · 📊 <b>notas</b>: até 7 dias depois. Prazos que caem no fim de semana passam para a sexta-feira.</p>
      ${[0, 1, 2, 3].map(i => `<div class="es-av"><b>${i + 1}ª Avaliação</b><label>Provas de<input type="date" name="de${i}" value="${val(i)[0]}"></label><label>até<input type="date" name="ate${i}" value="${val(i)[1]}"></label></div>`).join('')}
      <div><b>Etapas que fazem prova</b><div class="es-marcas">${Object.entries(ETAPAS).filter(([k]) => k !== 'ei').map(([k, e]) => `<label><input type="checkbox" name="et" value="${k}" ${k !== 'pv' ? 'checked' : ''}> ${e[0]}</label>`).join('')}</div></div>
      <div><b>Incluir também</b><div class="es-marcas"><label><input type="checkbox" name="conselho" checked> Conselho de Classe (3 dias após as notas)</label><label><input type="checkbox" name="reuniao" checked> Reunião de pais (1 semana após as notas)</label></div></div>
      ${atuais.length ? '<p class="es-aviso">As etapas das avaliações já existentes serão refeitas com as novas datas. As entregas já marcadas são mantidas.</p>' : ''}
      <div class="es-acoes"><button class="b main">✅ Calcular e salvar</button><button type="button" class="b" data-ir="crono">Cancelar</button></div></form>`;
    $('#es-fg').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), et = f.getAll('et'), extras = { conselho: f.get('conselho'), reuniao: f.get('reuniao') };
      const novos = []; for (let i = 0; i < 4; i++) { const d = f.get('de' + i), a = f.get('ate' + i) || d; if (d) novos.push(...etapasAvaliacao(`${i + 1}ª Avaliação`, d, a, et, extras)); }
      if (!novos.length) return alert('Informe pelo menos uma semana de provas.');
      const velhos = crono.filter(it => it.ano === ano && it.gerado);
      for (const n of novos) { const v = velhos.find(o => o.titulo === n.titulo); n.gerado = true; if (v) { n.id = v.id; n.entregas = v.entregas || {}; n.feito = v.feito; } await D.salvar('cronograma', n); }
      for (const v of velhos) if (!novos.some(n => n.id === v.id)) await D.apagar('cronograma', v.id);
      aba = 'crono'; await desenhar(); };
  }
  function telaItem(it) {
    it = it || { ano, grupo: 'Evento', titulo: '', de: '', ate: '', quem: [], cobra: [], etapas: [] };
    const marcas = (n, sel) => `<div class="es-marcas">${Object.entries(PERFIS).map(([k, v]) => `<label><input type="checkbox" name="${n}" value="${k}" ${(sel || []).includes(k) ? 'checked' : ''}> ${v}</label>`).join('')}</div>`;
    $('#es').innerHTML = `<form class="es-form" id="es-fi"><h3>${it.id ? '✏️ Editar atividade' : '➕ Nova atividade'}</h3>
      <label>O que é<input name="titulo" required value="${esc(it.titulo)}" placeholder="Ex.: Entrega dos planejamentos do 2º bimestre"></label>
      <div class="es-g3"><label>Tipo<select name="grupo">${GRUPOS.map(g => `<option ${g === it.grupo ? 'selected' : ''}>${g}</option>`).join('')}</select></label><label>De<input type="date" name="de" value="${it.de || ''}"></label><label>Até (prazo)<input type="date" name="ate" value="${it.ate || ''}"></label></div>
      <div><b>Quem faz / quem é avisado</b>${marcas('quem', it.quem)}</div>
      <div><b>Quem acompanha e cobra</b>${marcas('cobra', it.cobra)}</div>
      <label class="es-marcas" style="flex-direction:row"><input type="checkbox" name="controle" ${it.controle ? 'checked' : ''} style="width:auto"> Cada professor precisa entregar (o site mostra quem já entregou e quem falta)</label>
      <div><b>Etapas envolvidas</b> <small>(em branco = todas)</small><div class="es-marcas">${Object.entries(ETAPAS).map(([k, e]) => `<label><input type="checkbox" name="et" value="${k}" ${(it.etapas || []).includes(k) ? 'checked' : ''}> ${e[0]}</label>`).join('')}</div></div>
      <label>Observação<textarea name="obs" placeholder="Detalhes, local, o que entregar…">${esc(it.obs || '')}</textarea></label>
      <div class="es-acoes"><button class="b main">💾 Salvar</button><button type="button" class="b" data-ir="crono">Cancelar</button></div></form>`;
    $('#es-fi').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
      Object.assign(it, { titulo: f.get('titulo').trim(), grupo: f.get('grupo'), de: f.get('de') || f.get('ate'), ate: f.get('ate') || f.get('de'), quem: f.getAll('quem'), cobra: f.getAll('cobra'), controle: !!f.get('controle'), etapas: f.getAll('et'), obs: f.get('obs').trim() });
      if (!it.ate) return alert('Informe a data.'); if (it.de > it.ate) [it.de, it.ate] = [it.ate, it.de]; it.ano = it.ate.slice(0, 4);
      await D.salvar('cronograma', it); aba = 'crono'; await desenhar(); };
  }
  function telaEntregas(it) {
    const ps = profsDe(it); emEntregas = it.id;
    $('#es').innerHTML = `<section class="es-sec"><h2>📋 ${esc(it.titulo)} <small>${periodo(it)}</small></h2><div class="es-acoes"><button class="b" data-ir="${aba}">‹ Voltar</button></div>
      ${ps.length ? `<ul class="es-pend">${ps.map(p => { const ok = (it.entregas || {})[p.id]; return `<li class="${ok ? 'feito' : ''}"><b>${ok ? '✅' : '⏳'} ${esc(p.nome)}</b>${ok ? `<span class="chip ok">entregue ${fmt(ok.em)}${ok.por ? ' · ' + esc(ok.por) : ''}</span><button class="b" data-desf="${it.id}|${p.id}">↩ Desfazer</button>` : `${zap(p, it) ? `<a class="b es-zap" href="${zap(p, it)}" target="_blank" rel="noopener">💬 Cobrar</a>` : ''}<button class="b" data-recebi="${it.id}|${p.id}">✔ Recebido</button>`}</li>`; }).join('')}</ul>` : '<div class="es-vazio"><b>Nenhum professor cadastrado para estas etapas.</b>Cadastre na aba 👥 Cadastro → Funcionários.</div>'}</section>`;
  }
  async function marcar(id, pid, on) { const it = crono.find(x => x.id === id); if (!it) return; it.entregas = it.entregas || {}; if (on) it.entregas[pid] = { em: hoje(), por: eu().nome || '' }; else delete it.entregas[pid]; await D.salvar('cronograma', it); }

  // documento para o mural (PDF / Word com a arte da escola)
  function docCrono() {
    const l = crono.filter(it => it.ano === ano).sort((a, b) => (a.de || a.ate).localeCompare(b.de || b.ate)), av = [1, 2, 3, 4].map(i => `${i}ª Avaliação`).filter(g => l.some(it => it.grupo === g && it.gerado));
    const NOMES = { questoes: ['📝', 'Entrega das questões'], prontas: ['🖨️', 'Provas prontas'], provas: ['✏️', 'Semana de provas'], notas: ['📊', 'Entrega das notas'] };
    let h = `<p style="font-size:10pt;color:#24324f;margin:0 0 6px">Prazos de ${ano} para professores, secretaria, coordenação e direção. Prazos que caem no fim de semana já foram passados para a sexta-feira.</p>`;
    for (const g of av) { const c = COR[g];
      h += `<table width="100%" style="border-collapse:collapse;table-layout:fixed;width:100%;margin:8px 0 4px"><tr><td style="background:${c};padding:5px 10px"><b style="font-size:12pt;color:#ffffff">${g}</b></td></tr></table><table width="100%" style="border-collapse:collapse;table-layout:fixed;width:100%"><tr>` +
        ['questoes', 'prontas', 'provas', 'notas'].map((e, k) => { const it = l.find(x => x.grupo === g && x.etapa === e); return `${k ? '<td width="1.5%"></td>' : ''}<td width="23.8%" data-fill="#F3F6FC" style="background:#f3f6fc;padding:6px 8px;vertical-align:top"><p style="font-size:9.5pt;color:${c};font-weight:bold;margin:0">${NOMES[e][0]} ${NOMES[e][1]}</p><p style="font-size:9pt;color:#0b2a6b;font-weight:bold;margin:2px 0 0">${it ? periodo(it) : '—'}</p></td>`; }).join('') + '</tr></table>';
    }
    const outras = l.filter(it => !(it.gerado && ['questoes', 'prontas', 'provas', 'notas'].includes(it.etapa)));
    if (outras.length) { h += `<table width="100%" style="border-collapse:collapse;table-layout:fixed;width:100%;margin:12px 0 4px"><tr><td style="background:#0b2a6b;padding:5px 10px"><b style="font-size:12pt;color:#ffffff">Outras atividades</b></td></tr></table>`;
      h += '<table width="100%" style="border-collapse:collapse;table-layout:fixed;width:100%">' + outras.map((it, i) => `<tr><td width="4%" style="background:${COR[it.grupo] || '#5a6f8e'}"></td><td width="20%" data-fill="${i % 2 ? '#FFFFFF' : '#F3F6FC'}" style="background:${i % 2 ? '#fff' : '#f3f6fc'};padding:4px 8px"><p style="font-size:9pt;color:#0b2a6b;font-weight:bold;margin:0">${periodo(it)}</p></td><td width="76%" data-fill="${i % 2 ? '#FFFFFF' : '#F3F6FC'}" style="background:${i % 2 ? '#fff' : '#f3f6fc'};padding:4px 8px"><p style="font-size:9pt;color:#24324f;margin:0"><b>${esc(it.titulo)}</b>${(it.quem || []).length ? ' — ' + it.quem.map(q => (PERFIS[q] || q).replace(/^\S+ /, '')).join(', ') : ''}</p></td></tr>`).join('') + '</table>'; }
    return h;
  }
  async function exportar(tipo) {
    const F = await window.seiFolha.compor({ estilo: 'folha', titulo: 'Cronograma de Atividades', curto: `Cronograma de Atividades ${ano}`, placa: { grande: ano, linhas: ['CRONOGRAMA', 'DE ATIVIDADES'] },
      campos: [['Documento', 'Cronograma de atividades'], ['Ano letivo', ano], ['Para', 'Professores e equipe'], ['Emitido por', 'Direção']], selo: ['COD. INEP', '15590798'], rodape: ['Direção', 'Sistema de Ensino Incentivo'], num: 'SEI' });
    const html = `<img class="folha-cab" src="${F.cab}" alt="">` + docCrono();
    if (tipo === 'pdf') await window.seiBaixar.pdf(html, `Cronograma de Atividades ${ano}`, F); else await window.seiBaixar.word(html, `Cronograma de Atividades ${ano}`, '', F);
  }

  /* ---------- CADASTRO ---------- */
  function telaCad() {
    const q = busca.trim().toLowerCase(); let x = `<section class="es-sec"><div class="es-sub"><button data-sub="alunos" class="${sub === 'alunos' ? 'on' : ''}">🎒 Alunos (${alunos.length})</button><button data-sub="func" class="${sub === 'func' ? 'on' : ''}">👩‍🏫 Funcionários (${pessoas.length})</button></div>
      <div class="es-acoes"><input class="es-busca" id="es-busca" type="search" placeholder="🔎 Procurar pelo nome" value="${esc(busca)}">${sub === 'alunos' ? (!podeAluno() ? '' : '<button class="b main" id="es-novoal">➕ Nova matrícula</button><button class="b" id="es-colar">📋 Colar lista de nomes</button>' + (gestor() ? '<button class="b" id="es-virada">🎓 Virada do ano</button>' : '')) : !gestor() ? '' : '<button class="b main" id="es-novofu">➕ Novo funcionário</button><button class="b" id="es-trazer">↧ Trazer professores do Horário</button><a class="b" href="cracha.html">🪪 Crachás</a>'}</div>`;
    if (sub === 'alunos') {
      const l = alunos.filter(a => !q || a.nome.toLowerCase().includes(q));
      if (!alunos.length) x += '<div class="es-vazio"><b>Nenhum aluno cadastrado.</b>Cadastre um por um ou use <b>📋 Colar lista de nomes</b> para lançar a turma inteira de uma vez.</div>';
      for (const t of TURMAS.concat([''])) { const lt = l.filter(a => (a.turma || '') === t); if (!lt.length) continue;
        x += `<div class="es-turma">${t ? esc(t) : 'Sem turma'} <span>${lt.length} aluno${lt.length > 1 ? 's' : ''}</span></div><div class="es-grid">` + lt.map(a => { const r = a.responsaveis || [];
          return `<article class="es-card" style="--c:#1e4fb8"><h3>${esc(a.nome)}</h3><div class="es-linha">${a.aee ? '<span class="chip">🤝 AEE</span>' : ''}${a.situacao && a.situacao !== 'Ativo' ? `<span class="chip ${a.situacao === 'Retido' ? 'breve' : 'atrasado'}">${esc(a.situacao)}</span>` : ''}${a.saida ? (a.saida.liberado === false ? `<span class="chip atrasado">🔒 pendência financeira: ${a.saida.bloqueio.qtd} mensalidade(s) — documentos bloqueados</span>` : `<a class="chip ok" href="secretaria.html" style="text-decoration:none">📄 documentos de saída prontos</a>`) : ''}${r.some(x => x.acesso && x.email) ? '<span class="chip ok">👨‍👩‍👧 acesso dos pais</span>' : ''}</div>${r.filter(x => x.nome).map(x => `<p>👤 ${esc(x.nome)}${x.parentesco ? ` (${esc(x.parentesco)})` : ''}${x.whatsapp ? ` · 📱 ${esc(x.whatsapp)}` : ''}</p>`).join('')}${a.origem && a.origem.escola ? `<p>🏫 Veio de: ${esc(a.origem.escola)}${a.origem.cidade ? ` (${esc(a.origem.cidade)})` : ''}</p>` : ''}${(() => { const dl = dosConta[a.id] || [], f = ESSENCIAIS.filter(t => !dl.includes(t)).length; return podeAluno() ? `<p>📁 Dossiê: ${dl.length} documento${dl.length === 1 ? '' : 's'}${dl.length ? (f ? ` · faltam ${f} dos essenciais` : ' · essenciais completos ✓') : ''}</p>` : ''; })()}${podeAluno() ? `<div class="es-linha"><button class="b" data-edal="${a.id}">✏️ Ficha e dossiê</button>${a.saida ? (a.saida.liberado === false ? `<button class="b main" data-libsaida="${a.id}">🔓 Verificar e liberar</button>${eu().perfil === 'direcao' ? `<button class="b" data-forcasaida="${a.id}">Liberar mesmo assim</button>` : ''}` : `<button class="b" data-docsaida="${a.id}">↻ Refazer documentos</button>`) : ''}</div>` : ''}</article>`; }).join('') + '</div>'; }
    } else {
      const l = pessoas.filter(p => !q || p.nome.toLowerCase().includes(q));
      if (!pessoas.length) x += '<div class="es-vazio"><b>Nenhum funcionário cadastrado.</b>Cadastre a equipe com a função e o WhatsApp: é com ele que a secretaria cobra os prazos em um toque. Se os professores já estão no Horário de aula, use <b>↧ Trazer professores do Horário</b>.</div>';
      for (const [fn, pf] of FUNCOES) { const lf = l.filter(p => p.perfil === pf); if (!lf.length) continue;
        x += `<div class="es-turma">${esc(fn)} <span>${lf.length}</span></div><div class="es-grid">` + lf.map(p => `<article class="es-card" style="--c:#2e7d32"><h3>${p.foto ? `<span class="es-ftm" style="background-image:url('${p.foto}')"></span>` : ''}${esc(p.nome)}</h3><div class="es-linha">${p.ativo === false ? '<span class="chip atrasado">inativo</span>' : ''}${(p.etapas || []).map(e => `<span class="chip">${esc(ETAPAS[e] ? ETAPAS[e][0] : e)}</span>`).join('')}</div>${(p.disciplinas || []).length ? `<p>📚 ${esc(p.disciplinas.join(', '))}</p>` : ''}${(p.turmas || []).length ? `<p>🎒 ${esc(p.turmas.map(t => t.replace(/ \((Médio|Convênio)\)$/, '')).join(', '))}</p>` : ''}${p.whatsapp ? `<p>📱 ${esc(p.whatsapp)}</p>` : ''}<div class="es-linha">${gestor() ? `<button class="b" data-edfu="${p.id}">✏️ Editar</button>` : ''}<a class="b" href="cracha.html?p=${encodeURIComponent(p.id)}">🪪 Crachá${p.foto ? '' : ' <small>(sem foto)</small>'}</a></div></article>`).join('') + '</div>'; }
    }
    return x + '</section>';
  }
  /* ---------- VIRADA DO ANO e DOCUMENTOS DE SAÍDA ---------- */
  const PROX = { 'Maternal': 'Pré I', 'Pré I': 'Pré II', 'Pré II': '1º ano', '1º ano': '2º ano', '2º ano': '3º ano', '3º ano': '4º ano', '4º ano': '5º ano', '5º ano': '6º ano', '6º ano': '7º ano', '7º ano': '8º ano', '8º ano': '9º ano', '9º ano': '1ª série (Médio)', '1ª série (Médio)': '2ª série (Médio)', '2ª série (Médio)': '3ª série (Convênio)', '3ª série (Convênio)': null, 'Pré-vestibular': null };
  const SAIU = ['Transferido', 'Desistente'];
  const anoDoAluno = a => a.anoLetivo || String(+hoje().slice(0, 4) - (new Date().getMonth() >= 9 ? 0 : 1));
  // quem passa: todos os ativos, menos os retidos; quem saiu ou concluiu não muda
  function planoVirada(novo) {
    const l = alunos.filter(a => (a.situacao || 'Ativo') !== 'Concluiu' && !SAIU.includes(a.situacao) && a.turma && +anoDoAluno(a) < +novo);
    return l.map(a => { const retido = a.situacao === 'Retido'; const p = retido ? a.turma : PROX[a.turma]; return { a, de: a.turma, para: p, retido, conclui: !retido && p === null }; });
  }
  function telaVirada() {
    const novo = String(+hoje().slice(0, 4) + (new Date().getMonth() >= 9 ? 1 : 0)), pl = planoVirada(novo);
    const grupos = {}; pl.forEach(x => { (grupos[x.de] = grupos[x.de] || []).push(x); });
    $('#es').innerHTML = `<section class="es-sec"><h2>🎓 Virada do ano letivo → ${novo}</h2>
      <p class="es-dica">Todos os alunos ativos passam para a série seguinte. <b>Só não passa</b> quem estiver marcado como <b>Retido</b> (repete a série) ou que <b>saiu da escola</b> (Transferido ou Desistente). Quem termina a última série fica como <b>Concluiu</b>. Confira antes de confirmar.</p>
      ${pl.length ? `<div class="es-grid">${TURMAS.filter(t => grupos[t]).map(t => `<article class="es-card" style="--c:#1e4fb8"><h3>${esc(t)} → ${esc(PROX[t] || 'Concluiu')}</h3><p>${grupos[t].length} aluno(s)</p><ul class="es-pend">${grupos[t].map(x => `<li><b style="font-size:13.5px">${esc(x.a.nome)}</b><span class="chip ${x.retido ? 'atrasado' : x.conclui ? 'ok' : 'aberto'}">${x.retido ? '↺ retido: ' + esc(x.de) : x.conclui ? '🎓 concluiu' : '→ ' + esc(x.para)}</span></li>`).join('')}</ul></article>`).join('')}</div>
      <div class="es-acoes" style="margin-top:12px"><button class="b main" id="es-virar" data-novo="${novo}">✅ Confirmar a passagem para ${novo}</button><button class="b" data-ir="cad">Cancelar</button></div>`
      : `<div class="es-vazio"><b>Nada para passar.</b>Todos os alunos já estão no ano letivo de ${novo}, ou ainda não há alunos cadastrados.</div><div class="es-acoes"><button class="b" data-ir="cad">‹ Voltar</button></div>`}</section>`;
  }
  async function virar(novo) {
    const pl = planoVirada(novo); if (!pl.length) return;
    for (const x of pl) { const a = x.a, velho = anoDoAluno(a);
      a.historico = (a.historico || []).concat([{ ano: velho, turma: x.de, resultado: x.retido ? 'Retido' : 'Aprovado' }]);
      if (x.conclui) { a.situacao = 'Concluiu'; } else { a.turma = x.para; a.etapa = etapaDe(a.turma); a.situacao = 'Ativo'; }
      a.anoLetivo = novo; await D.salvar('alunos', a); }
    alert(`Pronto! ${pl.filter(x => !x.retido && !x.conclui).length} aluno(s) passaram de série, ${pl.filter(x => x.retido).length} ficaram retidos e ${pl.filter(x => x.conclui).length} concluíram. Ano letivo: ${novo}.`);
    aba = 'cad'; sub = 'alunos'; desenhar();
  }
  // documentos que ficam prontos quando o aluno sai da escola (vão para a Secretaria)
  const SEG_DE = t => ({ ei: 'ei', f1: 'ai', f2: 'ef', em: 'em', cv: 'em', pv: 'pv' }[etapaDe(t)] || 'ef');
  const COL_HIST = { '1º ano': '1º', '2º ano': '2º', '3º ano': '3º', '4º ano': '4º', '5º ano': '5º', '6º ano': '6º', '7º ano': '7º', '8º ano': '8º', '9º ano': '9º', '1ª série (Médio)': '1ª EM', '2ª série (Médio)': '2ª EM', '3ª série (Convênio)': '3ª EM' };
  const DISC_HIST = { 'língua portuguesa': 'Língua Portuguesa', 'português': 'Língua Portuguesa', 'arte': 'Ensino das Artes', 'artes': 'Ensino das Artes', 'matemática': 'Matemática', 'ciências': 'Ciências', 'história': 'História', 'geografia': 'Geografia', 'educação física': 'Educação Física', 'química': 'Química', 'biologia': 'Biologia', 'física': 'Física', 'sociologia': 'Sociologia', 'filosofia': 'Filosofia', 'inglês': 'Inglês', 'espanhol': 'Espanhol', 'estudos amazônicos': 'Estudos Amazônicos', 'literatura': 'Literatura', 'redação': 'Redação', 'ensino religioso': 'Ensino Religioso', 'empreendedorismo': 'Empreendedorismo', 'informática': 'Informática' };
  function historicoDe(a) {
    const anos = (((boletins.find(b => b.id === a.id) || {}).anos) || {}), hist = {}, est = {};
    for (const [ano, b] of Object.entries(anos)) { const col = COL_HIST[b.turma]; if (!col) continue; est[col] = { ano, esc: 'Sistema de Ensino Incentivo', cid: 'São Miguel do Guamá/PA' };
      for (const [disc, av] of Object.entries(b.notas || {})) { const k = DISC_HIST[disc.toLowerCase()]; if (!k) continue; const v = ['1ª Avaliação', '2ª Avaliação', '3ª Avaliação', '4ª Avaliação'].map(x => av[x]).filter(x => x !== undefined && x !== '');
        if (v.length) (hist[k] = hist[k] || {})[col] = (Math.round(v.reduce((s, x) => s + +x, 0) / v.length * 10) / 10).toFixed(1).replace('.', ','); } }
    (a.historico || []).forEach(h => { const col = COL_HIST[h.turma]; if (col && !est[col]) est[col] = { ano: h.ano, esc: 'Sistema de Ensino Incentivo', cid: 'São Miguel do Guamá/PA' }; });
    return { hist, est };
  }
  const gravaDoc = o => new Promise(ok => { try { const r = indexedDB.open('sei-docs', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => { const t = r.result.transaction('docs', 'readwrite'); t.objectStore('docs').put(o); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }; r.onerror = () => ok(false); } catch (e) { ok(false); } });
  async function docsDeSaida(a) {
    const data = hoje(), ano = anoDoAluno(a), seg = SEG_DE(a.turma), base = { setor: 'secretaria', seg, criado: Date.now(), atualizado: Date.now(), cargo: 'Secretária Escolar', data, alunoRef: a.id };
    const aprovado = (a.historico || []).some(h => h.ano === ano && h.resultado === 'Aprovado');
    const serie = t => ({ 'Maternal': 'Maternal', 'Pré I': 'Pré I', 'Pré II': 'Pré II' }[t] || t);
    const texto = `Declaramos, para os devidos fins, que o(a) aluno(a) *${a.nome.toUpperCase()}*${a.nasc ? ', nascido(a) em ' + fmt(a.nasc) + '/' + a.nasc.slice(0, 4) : ''}, esteve regularmente matriculado(a) neste Sistema de Ensino, cursando o(a) *${serie(a.turma)}* no ano letivo de ${ano}, e solicitou transferência nesta data.\n\nO histórico escolar será expedido no prazo de até 30 (trinta) dias.`;
    const { hist, est } = historicoDe(a), id = k => 'saida-' + a.id + '-' + k;
    const l = [
      Object.assign({ id: id('dec'), tipo: 'declaracao', modelo: 'transferencia', alunoM: a.nome, nasc: a.nasc || '', turma: a.turma, anoM: ano, texto }, base),
      Object.assign({ id: id('res'), tipo: 'ressalva', aluno: a.nome, nasc: a.nasc || '', turma: aprovado ? (PROX[a.turma] || a.turma) : a.turma, sit: aprovado ? 'Aprovado(a)' : 'Cursando', prazo: '30' }, base),
      Object.assign({ id: id('hist'), tipo: 'historico', aluno: a.nome, nasc: a.nasc || '', estado: 'Pará', hist, est, obs: `Aluno(a) transferido(a) em ${fmt(data)}/${data.slice(0, 4)}, cursando o(a) ${serie(a.turma)}.` }, base)];
    let ok = 0; for (const d of l) if (await gravaDoc(d)) ok++;
    return ok;
  }

  // confere o Financeiro antes de gerar os documentos de saída
  const fichasFin = () => new Promise(ok => { try { const r = indexedDB.open('sei-docs', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => { const t = r.result.transaction('docs').objectStore('docs').getAll(); t.onsuccess = () => ok(t.result || []); t.onerror = () => ok([]); }; r.onerror = () => ok([]); } catch (e) { ok([]); } });
  const normN = n => String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  async function pendenciaFin(a) {
    const docs = (await fichasFin()).filter(d => d.tipo === 'mensalidades' && normN(d.aluno) === normN(a.nome)), lim = (a.saida && a.saida.data) || hoje(), l = [];
    for (const d of docs) { const y = +d.ano || new Date().getFullYear(), pg = d.pagos || {}; for (let i = 0; i < 12; i++) { const vk = `${y}-${String(i + 1).padStart(2, '0')}-${String(d.venc || '05').padStart(2, '0')}`; if (!(pg[i] || {}).d && vk < lim) l.push(`${MESES[i].slice(0, 3)}/${y}`); } }
    return { qtd: l.length, meses: l.join(', '), fichas: docs.length };
  }
  async function liberarSaida(a, forcar) {
    const pd = await pendenciaFin(a);
    if (pd.qtd && !forcar) { a.saida = Object.assign(a.saida || {}, { bloqueio: { qtd: pd.qtd, meses: pd.meses, em: hoje() }, liberado: false }); await D.salvar('alunos', a);
      alert(`🔒 ${a.nome} saiu da escola, mas tem ${pd.qtd} mensalidade(s) em atraso no Financeiro (${pd.meses}).\n\nOs documentos de saída (transferência, ressalva e histórico) ficam BLOQUEADOS até regularizar. Depois que o Financeiro registrar o pagamento, toque em "🔓 Verificar e liberar" no cartão do aluno.`); return false; }
    a.saida = Object.assign(a.saida || {}, { liberado: true, bloqueio: null, forcado: !!(pd.qtd && forcar), liberadoEm: hoje() }); await D.salvar('alunos', a); const n = await docsDeSaida(a);
    alert(`${a.nome}: ${n} documento(s) prontos na Secretaria (Declaração de transferência, Ressalva e Histórico escolar com as notas do diário).` + (pd.fichas ? (pd.qtd ? '\n⚠️ Liberado pela Direção mesmo com pendência.' : '\n✅ Sem pendência no Financeiro.') : '\nℹ️ Não encontrei ficha de mensalidades deste aluno neste aparelho: confira com o Financeiro antes de entregar.'));
    return true;
  }
  function telaAluno(a) {
    a = a || { nome: '', turma: '', situacao: 'Ativo', responsaveis: [{}, {}], matricula: hoje() }; const r = (a.responsaveis || []).concat([{}, {}]).slice(0, 2);
    const novo = !a.id; if (novo) a.id = D.uid(); const o = a.origem || {};
    $('#es').innerHTML = `<form class="es-form" id="es-fa"><h3>${novo ? '➕ Nova matrícula' : '✏️ Ficha do aluno'}</h3>
      <label>Nome completo<input name="nome" required value="${esc(a.nome)}"></label>
      <div class="es-g3"><label>Turma<select name="turma"><option value="">—</option>${TURMAS.map(t => `<option ${t === a.turma ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>Nascimento<input type="date" name="nasc" value="${a.nasc || ''}"></label><label>Naturalidade<input name="natural" value="${esc(a.natural || '')}" placeholder="Ex.: Belém, Estado do Pará"></label><label>Situação<select name="situacao">${[['Ativo', 'Ativo'], ['Retido', 'Retido (repete a série)'], ['Transferido', 'Transferido (saiu)'], ['Desistente', 'Desistente (saiu)'], ['Concluiu', 'Concluiu']].map(([v, t]) => `<option value="${v}" ${v === (a.situacao || 'Ativo') ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
      <label class="es-marcas" style="flex-direction:row"><input type="checkbox" name="aee" ${a.aee ? 'checked' : ''} style="width:auto"> Atendido(a) pelo AEE</label>
      <div class="es-g2"><label>🎒 E-mail do aluno (login do Portal do Aluno)<input name="emailAluno" type="email" value="${esc(a.emailAluno || '')}" placeholder="opcional — o aluno vê as próprias notas"></label><label class="es-marcas" style="flex-direction:row;align-self:end"><input type="checkbox" name="acessoAluno" ${a.acessoAluno !== false && a.emailAluno ? 'checked' : ''} style="width:auto"> Acesso ao Portal do Aluno</label></div>
      <div class="es-resp"><b>🏫 Matrícula e escola de origem</b><div class="es-g2"><label>Data da matrícula<input type="date" name="matricula" value="${esc(a.matricula || '')}"></label><label>Escola de onde vem<input name="oe" value="${esc(o.escola || '')}" placeholder="Nome da escola anterior (ou “Primeira escola”)"></label><label>Cidade / UF<input name="oc" value="${esc(o.cidade || '')}" placeholder="Belém / PA"></label><label>Rede<select name="or">${['', 'Pública municipal', 'Pública estadual', 'Pública federal', 'Particular'].map(v => `<option value="${v}" ${v === (o.rede || '') ? 'selected' : ''}>${v || '—'}</option>`).join('')}</select></label><label>Última série cursada lá<input name="os" value="${esc(o.serie || '')}" placeholder="Ex.: 5º ano"></label><label>Ano em que cursou<input name="oa" inputmode="numeric" value="${esc(o.ano || '')}" placeholder="${new Date().getFullYear() - 1}"></label></div></div>
      ${r.map((x, i) => `<div class="es-resp"><b>👤 Responsável ${i + 1}</b><div class="es-g2"><label>Nome<input name="rn${i}" value="${esc(x.nome || '')}"></label><label>Parentesco<input name="rp${i}" value="${esc(x.parentesco || '')}" placeholder="Mãe, pai, avó…"></label><label>WhatsApp<input name="rw${i}" inputmode="tel" value="${esc(x.whatsapp || '')}" placeholder="(91) 9 0000-0000"></label><label>E-mail (para o acesso dos pais)<input name="re${i}" type="email" value="${esc(x.email || '')}"></label></div><label class="es-marcas" style="flex-direction:row"><input type="checkbox" name="ra${i}" ${x.acesso ? 'checked' : ''} style="width:auto"> Acesso à área dos pais liberado</label></div>`).join('')}
      <label>Observações<textarea name="obs">${esc(a.obs || '')}</textarea></label>
      <div class="es-resp es-dos"><b>📁 Dossiê do aluno <small>histórico, ressalva, certidão, documentos… (foto do papel ou PDF)</small></b>
        <div class="es-g2"><label>Que documento é?<select id="es-dostipo">${TIPOS_DOC.map(t => `<option>${t}</option>`).join('')}</select></label><label>Observação (opcional)<input id="es-dosobs" placeholder="Ex.: 2ª via, frente e verso…"></label></div>
        <div class="es-linha"><label class="b main">📷 Fotografar o papel<input type="file" accept="image/*" capture="environment" id="es-doscam" hidden></label><label class="b">📎 Escolher foto ou PDF<input type="file" accept="image/*,application/pdf" multiple id="es-dosarq" hidden></label></div>
        <p class="es-dica" id="es-dosst"></p><div id="es-dos"></div></div>
      <div class="es-acoes"><button class="b main">💾 Salvar</button><button type="button" class="b" data-ir="cad">Cancelar</button>${!novo ? `<button type="button" class="b" data-delal="${a.id}">🗑️ Apagar</button>` : ''}</div></form>`;
    for (const k of ['#es-doscam', '#es-dosarq']) $(k).onchange = async e => { const fs = [...e.target.files]; e.target.value = ''; if (fs.length) await anexar(a, fs); };
    desenharDossie(a);
    $('#es-fa').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); const antes = a.situacao || 'Ativo';
      Object.assign(a, { nome: f.get('nome').trim(), turma: f.get('turma'), nasc: f.get('nasc'), natural: (f.get('natural') || '').trim(), situacao: f.get('situacao'), aee: !!f.get('aee'), emailAluno: (f.get('emailAluno') || '').trim().toLowerCase(), acessoAluno: !!f.get('acessoAluno'), obs: f.get('obs').trim(), matricula: f.get('matricula'),
        origem: { escola: f.get('oe').trim(), cidade: f.get('oc').trim(), rede: f.get('or'), serie: f.get('os').trim(), ano: f.get('oa').trim() },
        responsaveis: [0, 1].map(i => ({ nome: f.get('rn' + i).trim(), parentesco: f.get('rp' + i).trim(), whatsapp: f.get('rw' + i).trim(), email: f.get('re' + i).trim().toLowerCase(), acesso: !!f.get('ra' + i) })).filter(x => x.nome || x.email || x.whatsapp) });
      a.etapa = etapaDe(a.turma); const saiu = SAIU.includes(a.situacao) && !SAIU.includes(antes); if (saiu) a.saida = { data: hoje(), turma: a.turma, ano: anoDoAluno(a), situacao: a.situacao }; if (!SAIU.includes(a.situacao)) delete a.saida;
      await D.salvar('alunos', a); if (saiu) { await carregar(); await liberarSaida(a, false); } aba = 'cad'; sub = 'alunos'; await desenhar(); };
  }
  function telaColar() {
    $('#es').innerHTML = `<form class="es-form" id="es-fc"><h3>📋 Colar lista de nomes</h3><p class="es-dica">Um nome por linha. Nomes que já estão cadastrados na mesma turma são ignorados.</p>
      <label>Turma<select name="turma" required><option value="">Escolha…</option>${TURMAS.map(t => `<option>${t}</option>`).join('')}</select></label><label>Nomes<textarea name="nomes" style="min-height:200px" required></textarea></label>
      <div class="es-acoes"><button class="b main">💾 Cadastrar</button><button type="button" class="b" data-ir="cad">Cancelar</button></div></form>`;
    $('#es-fc').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target), t = f.get('turma'); const ja = new Set(alunos.filter(a => a.turma === t).map(a => a.nome.toLowerCase())); let n = 0;
      for (const nome of f.get('nomes').split(/\r?\n/).map(s => s.replace(/^\s*\d+[\s.)-]*/, '').trim()).filter(Boolean)) { if (ja.has(nome.toLowerCase())) continue; ja.add(nome.toLowerCase()); await D.salvar('alunos', { nome, turma: t, etapa: etapaDe(t), situacao: 'Ativo', responsaveis: [] }); n++; }
      alert(n + ' aluno(s) cadastrado(s) no ' + t + '.'); aba = 'cad'; sub = 'alunos'; await desenhar(); };
  }
  // foto do crachá: recorta o meio em quadrado (um pouco acima em fotos em pé, onde fica o rosto) e reduz para 600 px; sem retoque
  async function fotoCracha(fl) {
    if (!/^image\//.test(fl.type)) throw new Error('Escolha uma foto.');
    const url = URL.createObjectURL(fl);
    try { const im = await new Promise((ok, er) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => er(new Error('Não consegui abrir a foto.')); i.src = url; });
      const lado = Math.min(im.naturalWidth, im.naturalHeight), T = Math.min(600, lado), cv = document.createElement('canvas'); cv.width = cv.height = T;
      const sx = (im.naturalWidth - lado) / 2, sy = Math.max(0, (im.naturalHeight - lado) / 2 - (im.naturalHeight > im.naturalWidth ? lado * .12 : 0));
      cv.getContext('2d').drawImage(im, sx, sy, lado, lado, 0, 0, T, T); return cv.toDataURL('image/jpeg', .86);
    } finally { URL.revokeObjectURL(url); }
  }
  function telaFunc(p) {
    p = p || { nome: '', perfil: 'professor', etapas: [], disciplinas: [], ativo: true };
    $('#es').innerHTML = `<form class="es-form" id="es-ff"><h3>${p.id ? '✏️ Editar funcionário' : '➕ Novo funcionário'}</h3>
      <div class="es-g2"><label>Nome completo<input name="nome" required value="${esc(p.nome)}"></label><label>Função<select name="perfil">${FUNCOES.map(([n, k]) => `<option value="${k}" ${k === p.perfil ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label>WhatsApp<input name="whatsapp" inputmode="tel" value="${esc(p.whatsapp || '')}" placeholder="(91) 9 0000-0000"></label><label>E-mail (Gmail, para o login)<input name="email" type="email" value="${esc(p.email || '')}"></label></div>
      <div><b>Etapas em que atua</b><div class="es-marcas">${Object.entries(ETAPAS).map(([k, e]) => `<label><input type="checkbox" name="et" value="${k}" ${(p.etapas || []).includes(k) ? 'checked' : ''}> ${e[0]}</label>`).join('')}</div></div>
      <label>Disciplinas (separe por vírgula)<input name="disc" value="${esc((p.disciplinas || []).join(', '))}" placeholder="Matemática, Física"></label>
      <div><b>Turmas em que dá aula</b> <small style="color:#5a6b8f">(vão direto para o Diário e a Caderneta do professor)</small><div class="es-marcas">${TURMAS_PROF.map(t => `<label><input type="checkbox" name="tu" value="${t}" ${(p.turmas || []).includes(t) ? 'checked' : ''}> ${t.replace(/ \((Médio|Convênio)\)$/, '')}</label>`).join('')}</div></div>
      <div class="es-ftc"><span class="es-ftv" id="es-ftv" style="${p.foto ? `background-image:url('${p.foto}')` : ''}">${p.foto ? '' : '🪪'}</span><div><b>Foto para o crachá</b><small>O crachá fica pronto sozinho com o nome e a função. A foto é só recortada em quadrado, sem retoque.</small><div class="es-linha"><label class="b">📷 ${p.foto ? 'Trocar a foto' : 'Pôr a foto'}<input type="file" accept="image/*" id="es-ftin" hidden></label>${p.foto ? '<button type="button" class="b" id="es-ftx">✕ Tirar</button>' : ''}</div></div></div>
      <label class="es-marcas" style="flex-direction:row"><input type="checkbox" name="ativo" ${p.ativo !== false ? 'checked' : ''} style="width:auto"> Ativo(a) na escola</label>
      <div class="es-acoes"><button class="b main">💾 Salvar</button>${p.id ? `<a class="b" href="cracha.html?p=${encodeURIComponent(p.id)}">🪪 Ver crachá</a>` : ''}<button type="button" class="b" data-ir="cad">Cancelar</button>${p.id ? `<button type="button" class="b" data-delfu="${p.id}">🗑️ Apagar</button>` : ''}</div></form>`;
    let foto = p.foto || '';
    $('#es-ftin').onchange = async e => { const fl = e.target.files[0]; if (!fl) return; try { foto = await fotoCracha(fl); const v = $('#es-ftv'); v.style.backgroundImage = `url('${foto}')`; v.textContent = ''; } catch (er) { alert(er.message || 'Não consegui abrir a foto.'); } };
    if ($('#es-ftx')) $('#es-ftx').onclick = () => { foto = ''; const v = $('#es-ftv'); v.style.backgroundImage = ''; v.textContent = '🪪'; };
    $('#es-ff').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); p.foto = foto;
      Object.assign(p, { nome: f.get('nome').trim(), perfil: f.get('perfil'), whatsapp: f.get('whatsapp').trim(), email: f.get('email').trim().toLowerCase(), etapas: f.getAll('et'), disciplinas: f.get('disc').split(',').map(s => s.trim()).filter(Boolean), turmas: f.getAll('tu'), ativo: !!f.get('ativo') });
      await D.salvar('pessoas', p); aba = 'cad'; sub = 'func'; await desenhar(); };
  }
  async function trazerHorario() {
    const docs = await new Promise(ok => { try { const r = indexedDB.open('sei-docs', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => { const t = r.result.transaction('docs').objectStore('docs').getAll(); t.onsuccess = () => ok(t.result || []); }; r.onerror = () => ok([]); } catch (e) { ok([]); } });
    const ja = new Set(pessoas.map(p => p.nome.toLowerCase())); let n = 0;
    for (const d of docs.filter(d => d.tipo === 'professor' && d.nome)) { if (ja.has(d.nome.toLowerCase())) continue; await D.salvar('pessoas', { nome: d.nome, perfil: 'professor', etapas: (d.etapas || []).filter(k => ETAPAS[k]), disciplinas: d.disciplinas || [], ativo: true }); n++; }
    alert(n ? n + ' professor(es) trazido(s) do Horário de aula. Complete o WhatsApp de cada um.' : 'Nenhum professor novo encontrado no Horário de aula deste aparelho.'); await desenhar();
  }

  /* ---------- DIÁRIO: notas, frequência e relatórios ---------- */
  const DISC_PAD = ['Língua Portuguesa', 'Matemática', 'Ciências', 'História', 'Geografia', 'Inglês', 'Arte', 'Educação Física', 'Estudos Amazônicos', 'Redação', 'Literatura', 'Biologia', 'Física', 'Química', 'Filosofia', 'Sociologia', 'Ensino Religioso'];
  const AVAL = ['1ª Avaliação', '2ª Avaliação', '1ª Recuperação', '3ª Avaliação', '4ª Avaliação', '2ª Recuperação'], SEMESTRES = ['1º semestre', '2º semestre'];
  let dTurma = '', dDisc = '', dModo = 'notas', dAv = '1ª Avaliação', dData = '', boletins = [], notasDocs = [], freqDocs = [];
  const anoD = () => hoje().slice(0, 4); // diário: sempre o ano letivo em curso
  const minhaPessoa = () => pessoas.find(p => p.id === eu().pessoaId);
  function turmasMinhas() { const p = eu().perfil === 'professor' ? minhaPessoa() : null; return p && (p.etapas || []).length ? TURMAS.filter(t => p.etapas.includes(etapaDe(t))) : TURMAS; }
  function discsMinhas() { const p = eu().perfil === 'professor' ? minhaPessoa() : null; if (p && (p.disciplinas || []).length) return p.disciplinas; const l = [...new Set(pessoas.flatMap(x => x.disciplinas || []).concat(DISC_PAD))]; return l; }
  const daTurma = t => alunos.filter(a => a.turma === t && (a.situacao || 'Ativo') === 'Ativo');
  const idNota = () => `${anoD()}|${dTurma}|${dDisc}|${dAv}`, idFreq = () => `${dTurma}|${dDisc}|${dData}`;
  function telaDiario() {
    if (!gestor() && dModo === 'bol') dModo = 'notas'; const ts = turmasMinhas(); if (!ts.includes(dTurma)) dTurma = ''; const ei = etapaDe(dTurma) === 'ei'; if (ei && dModo === 'notas') dModo = 'rel'; if (!ei && dModo === 'rel') dModo = 'notas';
    if (!dData) dData = hoje(); const ds0 = discsMinhas(), ds = ei ? ['Turma (professora regente)'].concat(ds0.filter(d => /Física|Inglês|Arte/.test(d))) : ds0; if (dDisc && !ds.includes(dDisc)) dDisc = '';
    let x = `<section class="es-sec"><h2>📒 Diário <small>${esc(eu().nome || '')}</small></h2>
      <div class="es-g3" style="margin-bottom:12px"><label class="es-form" style="padding:8px">Turma<select id="d-turma"><option value="">Escolha…</option>${ts.map(t => `<option ${t === dTurma ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      ${dModo === 'bol' ? '' : `<label class="es-form" style="padding:8px">${ei ? 'Campo / professor(a)' : 'Disciplina'}<select id="d-disc"><option value="">Escolha…</option>${ds.map(d => `<option ${d === dDisc ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select></label>`}</div>
      <div class="es-sub">${(ei ? [['rel', '📝 Relatório'], ['freq', '✅ Frequência']] : [['notas', '📊 Notas'], ['freq', '✅ Frequência']]).concat(gestor() ? [['bol', '📋 Boletim da turma']] : []).map(([k, v]) => `<button data-dmodo="${k}" class="${k === dModo ? 'on' : ''}">${v}</button>`).join('')}</div>`;
    if (!dTurma || (!dDisc && dModo !== 'bol')) return x + `<div class="es-vazio"><b>Escolha a turma${dModo === 'bol' ? '' : ' e a disciplina'}.</b>${alunos.length ? '' : 'Antes, cadastre os alunos na aba 👥 Cadastro.'}</div></section>`;
    const al = daTurma(dTurma); if (!al.length) return x + '<div class="es-vazio"><b>Nenhum aluno ativo nesta turma.</b>Cadastre os alunos na aba 👥 Cadastro.</div></section>';
    if (dModo === 'notas') { const doc = notasDocs.find(n => n.id === idNota()) || { valores: {} };
      x += `<form class="es-form" id="d-fn"><div class="es-linha"><b>Avaliação</b> <select id="d-av" style="width:auto">${AVAL.map(a => `<option ${a === dAv ? 'selected' : ''}>${a}</option>`).join('')}</select>${doc.por ? `<span class="chip ok">salvo por ${esc(doc.por)}</span>` : ''}</div>
        <ul class="es-pend">${al.map((a, i) => `<li><b>${i + 1}. ${esc(a.nome)}</b><input name="n_${a.id}" inputmode="decimal" style="width:90px" placeholder="0 a 10" value="${doc.valores[a.id] ?? ''}"></li>`).join('')}</ul>
        <div class="es-acoes"><button class="b main">💾 Salvar notas</button></div></form>`; }
    else if (dModo === 'freq') { const doc = freqDocs.find(f => f.id === idFreq()) || { faltas: [] }; const dias = freqDocs.filter(f => f.turma === dTurma && f.disciplina === dDisc).length;
      x += `<form class="es-form" id="d-ff"><div class="es-linha"><b>Dia da aula</b> <input type="date" id="d-data" value="${dData}" style="width:auto"><span class="chip">${dias} aula${dias === 1 ? '' : 's'} registrada${dias === 1 ? '' : 's'}</span>${doc.por ? `<span class="chip ok">salvo por ${esc(doc.por)}</span>` : ''}</div>
        <p class="es-dica">Todos começam <b>presentes</b>. Toque em quem <b>faltou</b>.</p>
        <ul class="es-pend">${al.map((a, i) => `<li><b>${i + 1}. ${esc(a.nome)}</b><label class="es-marcas" style="flex-direction:row;font-weight:700"><input type="checkbox" name="f_${a.id}" ${doc.faltas.includes(a.id) ? 'checked' : ''} style="width:22px;height:22px"> Faltou</label></li>`).join('')}</ul>
        <div class="es-acoes"><button class="b main">💾 Salvar frequência</button></div></form>`; }
    else if (dModo === 'rel') { const sem = dAv.includes('semestre') ? dAv : SEMESTRES[0];
      x += `<form class="es-form" id="d-fr"><div class="es-linha"><b>Período</b> <select id="d-sem" style="width:auto">${SEMESTRES.map(s => `<option ${s === sem ? 'selected' : ''}>${s}</option>`).join('')}</select></div><p class="es-dica">Relatório descritivo de cada criança (aparece para a família). Escreva como a criança está se desenvolvendo, o que conquistou e o que vamos estimular.</p>
        ${al.map(a => { const b = boletins.find(x => x.id === a.id), t = (((b || {}).anos || {})[anoD()] || {}).relatorios || {}; return `<label>${esc(a.nome)}<textarea name="r_${a.id}">${esc((t[dDisc] || {})[sem] || '')}</textarea></label>`; }).join('')}
        <div class="es-acoes"><button class="b main">💾 Salvar relatórios</button></div></form>`; }
    else { const dsT = [...new Set(boletins.flatMap(b => Object.keys((((b.anos || {})[anoD()] || {}).notas) || {})))].sort();
      x += `<div class="es-linha" style="margin-bottom:8px"><b>Avaliação</b> <select id="d-av" class="es-busca" style="flex:0 0 auto">${AVAL.map(a => `<option ${a === dAv ? 'selected' : ''}>${a}</option>`).join('')}</select></div>`;
      x += dsT.length ? `<div style="overflow:auto;background:#fff;border-radius:12px"><table style="min-width:0;font-size:14px"><thead><tr><th style="text-align:left;padding:6px">Aluno</th>${dsT.map(d => `<th style="padding:6px">${esc(d)}</th>`).join('')}<th style="padding:6px">Faltas</th></tr></thead><tbody>${al.map(a => { const b = (((boletins.find(x => x.id === a.id) || {}).anos || {})[anoD()]) || {}; const fal = Object.values(b.faltas || {}).reduce((s, n) => s + n, 0);
        return `<tr><td style="padding:6px;border-top:1px solid #e3eaf5">${esc(a.nome)}</td>${dsT.map(d => { const v = ((b.notas || {})[d] || {})[dAv]; return `<td style="text-align:center;padding:6px;border-top:1px solid #e3eaf5;${v !== undefined && +v < 6 ? 'color:#b3261e;font-weight:700' : ''}">${v ?? '—'}</td>`; }).join('')}<td style="text-align:center;padding:6px;border-top:1px solid #e3eaf5">${fal}</td></tr>`; }).join('')}</tbody></table></div><p class="es-dica" style="margin-top:8px">Notas abaixo de 6 em vermelho.</p>` : '<div class="es-vazio"><b>Nenhuma nota lançada nesta turma ainda.</b></div>'; }
    return x + '</section>';
  }
  async function salvarNotas(f) {
    const al = daTurma(dTurma), valores = {}; let erro = '';
    for (const a of al) { let v = (f.get('n_' + a.id) || '').trim().replace(',', '.'); if (v === '') continue; if (isNaN(v) || +v < 0 || +v > 10) { erro = a.nome; break; } valores[a.id] = Math.round(+v * 10) / 10; }
    if (erro) return alert('Nota inválida para ' + erro + '. Use números de 0 a 10.');
    await D.salvar('notas', { id: idNota(), ano: anoD(), turma: dTurma, disciplina: dDisc, av: dAv, valores, alunos: al.map(a => a.id), profId: eu().pessoaId || '' });
    for (const a of al) if (a.id in valores) await D.mesclar('boletins', a.id, { nome: a.nome, turma: a.turma, anos: { [anoD()]: { turma: a.turma, notas: { [dDisc]: { [dAv]: valores[a.id] } } } } });
    alert('Notas salvas: ' + Object.keys(valores).length + ' aluno(s).'); desenhar();
  }
  async function salvarFreq(f) {
    const al = daTurma(dTurma), faltas = al.filter(a => f.get('f_' + a.id)).map(a => a.id);
    await D.salvar('frequencia', { id: idFreq(), ano: dData.slice(0, 4), turma: dTurma, disciplina: dDisc, data: dData, faltas, alunos: al.map(a => a.id) });
    const docs = (await D.listar('frequencia')).filter(x => x.turma === dTurma && x.disciplina === dDisc && x.ano === dData.slice(0, 4));
    for (const a of al) { const n = docs.filter(x => (x.faltas || []).includes(a.id)).length; await D.mesclar('boletins', a.id, { nome: a.nome, turma: a.turma, anos: { [dData.slice(0, 4)]: { turma: a.turma, faltas: { [dDisc]: n }, aulas: { [dDisc]: docs.length } } } }); }
    alert(`Frequência de ${fmt(dData)} salva: ${faltas.length} falta(s).`); desenhar();
  }
  async function salvarRel(f) {
    const sem = $('#d-sem').value;
    for (const a of daTurma(dTurma)) { const t = (f.get('r_' + a.id) || '').trim(); await D.mesclar('boletins', a.id, { nome: a.nome, turma: a.turma, anos: { [anoD()]: { turma: a.turma, relatorios: { [dDisc]: { [sem]: t } } } } }); }
    alert('Relatórios salvos.'); desenhar();
  }

  /* ---------- ACESSOS (só com a nuvem ligada, só a Direção) ---------- */
  let pararUs = null, usuarios = [];
  const NOME_P = { direcao: 'Direção', secretaria: 'Secretaria', coordenacao: 'Coordenação', professor: 'Professor(a)', aee: 'AEE', financeiro: 'Financeiro', familia: 'Família', aluno: 'Aluno(a)' };
  function telaAcessos() {
    if (!pararUs) pararUs = D.nuvem.usuarios(l => { usuarios = l.sort((a, b) => (a.nome || a.email).localeCompare(b.nome || b.email)); if (aba === 'acessos' && !document.activeElement.closest('#es-fu')) telaAcessos(); });
    const eq = usuarios.filter(u => u.perfil !== 'familia' && u.perfil !== 'aluno'), fam = usuarios.filter(u => u.perfil === 'familia'), als = usuarios.filter(u => u.perfil === 'aluno');
    const linha = u => `<li class="${u.ativo === false ? 'feito' : ''}"><b>${u.ativo === false ? '⛔' : '✅'} ${esc(u.nome || u.email)}<br><small>${esc(u.email)}</small></b><span class="chip">${NOME_P[u.perfil] || u.perfil}${u.perfil === 'familia' ? ' · ' + (u.alunos || []).length + ' aluno(s)' : ''}</span>${u.email === D.nuvem.usuario.email ? '<span class="chip ok">você</span>' : `<button class="b" data-usat="${esc(u.email)}">${u.ativo === false ? '✅ Liberar' : '⛔ Bloquear'}</button>`}</li>`;
    $('#es').innerHTML = `<section class="es-sec"><h2>🔐 Quem pode entrar</h2><p class="es-dica">Só entra quem estiver liberado aqui. Bloquear tira o acesso na hora, em todos os aparelhos.</p>
      <div class="es-acoes"><button class="b main" id="es-libeq">👩‍🏫 Liberar a equipe do cadastro</button><button class="b main" id="es-libpais">👨‍👩‍👧 Liberar pais e alunos do cadastro</button></div>
      <form class="es-form" id="es-fu"><h3>➕ Liberar um e-mail</h3><div class="es-g3"><label>E-mail<input name="email" type="email" required></label><label>Nome<input name="nome"></label><label>Perfil<select name="perfil">${Object.entries(NOME_P).filter(([k]) => k !== 'familia' && k !== 'aluno').map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div><div class="es-acoes"><button class="b main">✅ Liberar</button></div></form>
      <h2 style="margin-top:18px">👥 Equipe <small>${eq.length}</small></h2><ul class="es-pend">${eq.map(linha).join('') || '<li>Ninguém ainda.</li>'}</ul>
      <h2 style="margin-top:18px">👨‍👩‍👧 Famílias <small>${fam.length}</small></h2><ul class="es-pend">${fam.map(linha).join('') || '<li>Nenhuma família liberada. Marque “Acesso à área dos pais” no cadastro do aluno e toque em “Liberar pais e alunos do cadastro”.</li>'}</ul>
      <h2 style="margin-top:18px">🎒 Alunos <small>${als.length}</small></h2><ul class="es-pend">${als.map(linha).join('') || '<li>Nenhum aluno liberado. Coloque o e-mail do aluno na ficha dele, marque “Acesso ao Portal do Aluno” e toque em “Liberar pais e alunos do cadastro”.</li>'}</ul></section>`;
    $('#es-fu').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); await D.nuvem.salvarUsuario({ email: f.get('email').trim(), nome: f.get('nome').trim(), perfil: f.get('perfil'), ativo: true }); e.target.reset(); };
  }
  async function liberarEquipe() { await carregar(); let n = 0; for (const p of pessoas.filter(p => p.email && p.ativo !== false && p.perfil !== 'apoio')) { await D.nuvem.salvarUsuario({ email: p.email, nome: p.nome, perfil: p.perfil, pessoaId: p.id, ativo: true }); n++; } alert(n ? n + ' pessoa(s) da equipe liberada(s).' : 'Nenhum funcionário com e-mail no cadastro.'); }
  async function liberarPais() {
    await carregar(); const m = {};
    for (const a of alunos.filter(a => a.situacao !== 'Transferido' && a.situacao !== 'Desistente')) for (const r of a.responsaveis || []) if (r.email && r.acesso) { const k = r.email.toLowerCase(); m[k] = m[k] || { nome: r.nome, alunos: [] }; m[k].alunos.push(a.id); }
    for (const [email, x] of Object.entries(m)) await D.nuvem.salvarUsuario({ email, nome: x.nome, perfil: 'familia', alunos: x.alunos, ativo: true });
    let bl = 0; for (const u of usuarios.filter(u => u.perfil === 'familia' && !m[u.email] && u.ativo !== false)) { await D.nuvem.salvarUsuario({ email: u.email, ativo: false, alunos: [] }); bl++; }
    const ma = {}; for (const a of alunos.filter(a => a.situacao !== 'Transferido' && a.situacao !== 'Desistente' && a.emailAluno && a.acessoAluno)) ma[a.emailAluno.toLowerCase()] = a;
    for (const [email, a] of Object.entries(ma)) if (!m[email]) await D.nuvem.salvarUsuario({ email, nome: a.nome, perfil: 'aluno', alunos: [a.id], ativo: true });
    let ba = 0; for (const u of usuarios.filter(u => u.perfil === 'aluno' && !ma[u.email] && u.ativo !== false)) { await D.nuvem.salvarUsuario({ email: u.email, ativo: false, alunos: [] }); ba++; }
    alert(`${Object.keys(m).length} família(s) e ${Object.keys(ma).length} aluno(s) liberado(s)${bl + ba ? ` e ${bl + ba} bloqueado(s) (sem acesso no cadastro)` : ''}.`);
  }

  /* ---------- desenho e eventos ---------- */
  /* ---------- METAS DO PPP 2027–2031 (ligadas ao cronograma) ---------- */
  const ANOS_PPP = ['2027', '2028', '2029', '2030', '2031'];
  let anoMeta = ANOS_PPP.includes(hoje().slice(0, 4)) ? hoje().slice(0, 4) : '2027', metasDocs = [];
  const A = (a, md) => `${a}-${md}`;
  const ac = (meta, titulo, de, ate, extra) => Object.assign({ meta, titulo, de, ate, grupo: 'Meta do PPP', quem: ['coordenacao'], cobra: ['direcao'], etapas: ['ei'] }, extra || {});
  const METAS = [
    { id: 'familias', e: '👨‍👩‍👧', t: 'Famílias presentes', ind: 'Pelo menos 80% das famílias em reuniões e eventos', pz: 'Todo semestre', resp: 'Gestão e coordenação', alvo: 80, un: '%', pede: 'Presença média das famílias (%)',
      acoes: a => [ac('familias', 'Reunião de pais da Educação Infantil — 1º semestre (entrega dos relatórios)', A(a, '07-03'), A(a, '07-03'), { quem: ['coordenacao', 'professor', 'familias'] }), ac('familias', 'Reunião de pais da Educação Infantil — 2º semestre (entrega dos relatórios)', A(a, '12-11'), A(a, '12-11'), { quem: ['coordenacao', 'professor', 'familias'] }), ac('familias', 'Dia da Família na Escola', A(a, '05-15'), A(a, '05-15'), { grupo: 'Evento', quem: ['coordenacao', 'professor', 'familias'] })] },
    { id: 'escuta', e: '🗳️', t: 'Escuta das Famílias', ind: 'Realizada todos os anos', pz: 'Novembro', resp: 'Gestão',
      acoes: a => [ac('escuta', 'Escuta das Famílias — questionário para construir o PPP', A(a, '11-03'), A(a, '11-20'), { quem: ['coordenacao', 'secretaria', 'familias'] })] },
    { id: 'formacao', e: '🎓', t: 'Professores em formação', ind: '4 formações por ano, específicas da Educação Infantil', pz: 'Bimestral', resp: 'Coordenação',
      acoes: a => [['02-05', 'Semana pedagógica: BNCC e planejamento'], ['04-24', 'Brincar e aprender'], ['07-31', 'Registros e documentação pedagógica'], ['10-23', 'Inclusão e saúde emocional do professor']].map(([d, t], i) => ac('formacao', `Formação ${i + 1}/4 da Educação Infantil — ${t}`, A(a, d), A(a, d), { quem: ['coordenacao', 'professor'] })) },
    { id: 'acompanha', e: '📋', t: 'Toda criança acompanhada', ind: '100% das crianças com relatório semestral e portfólio', pz: 'Semestral', resp: 'Professores e coordenação', auto: 'relatorios',
      acoes: a => [ac('acompanha', 'Entrega dos relatórios descritivos — 1º semestre', A(a, '06-08'), A(a, '06-26'), { quem: ['professor'], cobra: ['coordenacao', 'secretaria'], controle: true }), ac('acompanha', 'Entrega dos relatórios descritivos — 2º semestre', A(a, '11-23'), A(a, '12-04'), { quem: ['professor'], cobra: ['coordenacao', 'secretaria'], controle: true })] },
    { id: 'aee', e: '🤝', t: 'AEE para quem precisa', ind: '100% das crianças do AEE com PDI, REA e RDA em dia', pz: 'Anual', resp: 'AEE e coordenação',
      acoes: a => [ac('aee', 'PDI de todas as crianças do AEE', A(a, '02-16'), A(a, '03-31'), { quem: ['aee'] }), ac('aee', 'RDA do 1º semestre (AEE)', A(a, '06-15'), A(a, '06-30'), { quem: ['aee'] }), ac('aee', 'RDA do 2º semestre (AEE)', A(a, '11-23'), A(a, '12-04'), { quem: ['aee'] })] },
    { id: 'transicao', e: '🎒', t: 'Transição para o 1º ano', ind: 'Projeto de transição com todas as crianças do Pré II', pz: '2º semestre', resp: 'Coordenação e professores',
      acoes: a => [ac('transicao', 'Projeto de transição Pré II → 1º ano (visitas e conversa com as famílias)', A(a, '09-14'), A(a, '11-27'), { quem: ['coordenacao', 'professor', 'familias'] })] },
    { id: 'turmas', e: '🐣', t: 'Três turmas sempre', ind: 'Maternal, Pré I e Pré II oferecidos todos os anos', pz: 'Até 2028', resp: 'Gestão', auto: 'turmas',
      acoes: a => [ac('turmas', `Campanha de matrícula ${+a + 1} — Maternal, Pré I e Pré II`, A(a, '10-05'), A(a, '12-18'), { quem: ['secretaria', 'direcao'], etapas: [] })] },
    { id: 'brincar', e: '🧸', t: 'Brincar e ler', ind: 'Brinquedoteca e cantinho de leitura em todas as salas', pz: 'Até 2028', resp: 'Gestão',
      acoes: a => +a <= 2028 ? [ac('brincar', +a === 2027 ? 'Montagem da brinquedoteca e dos cantinhos de leitura' : 'Conclusão da brinquedoteca e dos cantinhos de leitura', A(a, '02-01'), A(a, '06-30'), { quem: ['direcao', 'coordenacao'] })] : [ac('brincar', 'Manutenção da brinquedoteca e renovação do acervo', A(a, '07-20'), A(a, '07-31'), { quem: ['coordenacao'] })] },
    { id: 'acessib', e: '♿', t: 'Acessibilidade plena', ind: 'Adequações físicas e de comunicação revistas todo ano', pz: 'Até 2028', resp: 'Gestão',
      acoes: a => [ac('acessib', 'Revisão anual de acessibilidade (espaços, materiais e comunicação)', A(a, '01-19'), A(a, '01-30'), { quem: ['direcao', 'aee'], etapas: [] })] },
    { id: 'coberto', e: '☂️', t: 'Espaço coberto', ind: 'Área coberta ou quadra para brincar e para a Educação Física', pz: 'Até 2030', resp: 'Gestão e mantenedora',
      acoes: a => ({ 2027: ['Projeto e orçamento do espaço coberto', '08-03', '09-30'], 2028: ['Captação de recursos e aprovação do espaço coberto', '03-02', '06-30'], 2029: ['Obra do espaço coberto', '07-01', '12-18'], 2030: ['Inauguração do espaço coberto', '03-02', '03-31'] }[a] ? [(x => ac('coberto', x[0], A(a, x[1]), A(a, x[2]), { quem: ['direcao'], cobra: ['direcao'], etapas: [] }))({ 2027: ['Projeto e orçamento do espaço coberto', '08-03', '09-30'], 2028: ['Captação de recursos e aprovação do espaço coberto', '03-02', '06-30'], 2029: ['Obra do espaço coberto', '07-01', '12-18'], 2030: ['Inauguração do espaço coberto', '03-02', '03-31'] }[a])] : []) },
    { id: 'paz', e: '🕊️', t: 'Cultura de paz', ind: 'Projeto anual de convivência e combate ao bullying', pz: 'Anual', resp: 'Coordenação',
      acoes: a => [ac('paz', 'Projeto de convivência e cultura de paz', A(a, '04-06'), A(a, '04-30'), { quem: ['coordenacao', 'professor'] })] },
    { id: 'ciclo', e: '🔄', t: 'PPP vivo e novo ciclo', ind: 'Revisão anual do PPP e, em 2031, avaliação final e novo PPP', pz: 'Novembro', resp: 'Toda a comunidade',
      acoes: a => [ac('ciclo', 'Apresentação do PPP às famílias (início do ano)', A(a, '02-20'), A(a, '02-20'), { quem: ['coordenacao', 'familias'] }), ac('ciclo', a === '2031' ? 'Avaliação final do PPP 2027–2031 e aprovação do novo PPP' : `Revisão anual do PPP ${a} (com o Conselho de Classe)`, A(a, '11-23'), A(a, '12-04'), { quem: ['direcao', 'coordenacao', 'professor'] })] }
  ];
  const acoesDe = (m, a) => crono.filter(it => it.meta === m.id && it.ano === a);
  const docMeta = (m, a) => metasDocs.find(x => x.id === m.id + '|' + a) || {};
  function autoMeta(m, a) {
    if (m.auto === 'relatorios') { const ei = alunos.filter(x => ['Maternal', 'Pré I', 'Pré II'].includes(x.turma) && (x.situacao || 'Ativo') === 'Ativo'); if (!ei.length) return null;
      const com = ei.filter(x => { const r = ((((boletins.find(b => b.id === x.id) || {}).anos || {})[a]) || {}).relatorios || {}; return Object.values(r).some(s => Object.values(s).some(t => (t || '').trim())); }).length;
      return { v: Math.round(com * 100 / ei.length), txt: `${com} de ${ei.length} crianças com relatório no diário` }; }
    if (m.auto === 'turmas') { const ts = ['Maternal', 'Pré I', 'Pré II'].filter(t => alunos.some(x => x.turma === t && (x.situacao || 'Ativo') === 'Ativo')); return alunos.length ? { v: Math.round(ts.length * 100 / 3), txt: `Turmas com alunos: ${ts.join(', ') || 'nenhuma'}` } : null; }
    return null;
  }
  function andamento(m, a) {
    const l = acoesDe(m, a), d = docMeta(m, a); if (d.status === 'feito') return { p: 100, cl: 'ok', t: '✅ meta cumprida' }; if (d.status === 'nao') return { p: 0, cl: 'atrasado', t: '🔴 não cumprida' };
    if (!l.length) return { p: 0, cl: 'futuro', t: m.acoes(a).length ? '⚪ ações ainda não estão no cronograma' : '— sem ação neste ano' };
    const ok = l.filter(it => estado(it)[0] === 'ok').length, atr = l.filter(it => ['atrasado', 'encerrado'].includes(estado(it)[0])).length;
    const p = Math.round(ok * 100 / l.length); return { p, cl: p === 100 ? 'ok' : atr ? 'atrasado' : ok ? 'aberto' : 'futuro', t: p === 100 ? '✅ ações concluídas' : atr ? `🔴 ${atr} ação(ões) com prazo vencido` : ok ? `🟢 ${ok} de ${l.length} ações concluídas` : `⏳ ${l.length} ação(ões) programadas` };
  }
  function telaMetas() {
    const a = anoMeta, ger = gestor(), todas = METAS.map(m => andamento(m, a)), media = Math.round(todas.reduce((s, x) => s + x.p, 0) / METAS.length), faltam = METAS.filter(m => m.acoes(a).length && !acoesDe(m, a).length).length;
    const anos = ANOS_PPP.map(x => { const ps = METAS.map(m => andamento(m, x).p); return [x, Math.round(ps.reduce((s, v) => s + v, 0) / ps.length)]; });
    return `<section class="es-sec"><h2>🎯 Metas do PPP 2027–2031 <small>Educação Infantil</small></h2>
      <p class="es-dica">Cada meta do PPP tem ações com data no cronograma: elas aparecem no painel <b>📌 Hoje</b> de quem faz e de quem cobra. Aqui você acompanha o andamento ano a ano.</p>
      <div class="es-sub">${anos.map(([x, p]) => `<button data-anometa="${x}" class="${x === a ? 'on' : ''}">${x} · ${p}%</button>`).join('')}</div>
      <div class="es-num"><div style="--c:#2e7d32"><b>${media}%</b><span>andamento de ${a}</span></div><div style="--c:#1e4fb8"><b>${METAS.filter((m, i) => todas[i].p === 100).length}/12</b><span>metas cumpridas em ${a}</span></div><div style="--c:#ef6c00"><b>${faltam}</b><span>metas sem ações no cronograma</span></div></div>
      <div class="es-acoes">${ger && faltam ? `<button class="b main" id="es-metacrono">📌 Colocar as ações de ${a} no cronograma</button>` : ''}<button class="b" id="es-metapdf">📄 Relatório das metas (PDF)</button><button class="b" id="es-metaword">⬇ Word</button><a class="b" href="ppp.html#metas" target="_blank">📖 Ver no PPP</a></div>
      <div class="es-grid">${METAS.map((m, i) => { const st = todas[i], l = acoesDe(m, a).sort((x, y) => x.de.localeCompare(y.de)), d = docMeta(m, a), au = autoMeta(m, a);
        return `<article class="es-card" style="--c:${st.cl === 'ok' ? '#2e7d32' : st.cl === 'atrasado' ? '#c62828' : '#b8860b'}"><div class="es-linha"><span class="chip ${st.cl}">${st.t}</span><span class="chip">⏳ ${m.pz}</span></div>
          <h3>${m.e} ${i + 1}. ${m.t}</h3><p>${m.ind}</p><p style="color:var(--tx2);font-size:13px">👤 ${m.resp}</p>
          <div class="es-barra"><i style="width:${st.p}%"></i></div>
          ${au ? `<p>📊 <b>${au.v}%</b> — ${esc(au.txt)}</p>` : ''}${m.alvo ? `<p>📊 ${d.valor !== undefined && d.valor !== '' ? `<b>${esc(d.valor)}${m.un}</b> (meta: ${m.alvo}${m.un})` : 'Sem valor lançado'}</p>` : ''}
          ${l.length ? `<ul class="es-pend">${l.map(it => { const [cl, tx] = estado(it); return `<li><b style="font-size:13.5px">${esc(it.titulo)}<br><small style="font-weight:600;color:var(--tx2)">${periodo(it)}</small></b><span class="chip ${cl}">${tx}</span>${ger && !it.controle ? `<button class="b" data-feito="${it.id}" style="padding:4px 8px">${it.feito ? '↩' : '✔'}</button>` : ''}</li>`; }).join('')}</ul>` : ''}
          ${ger ? `<div class="es-linha"><button class="b" data-metaed="${m.id}">✏️ Registrar resultado</button></div>` : ''}${d.nota ? `<p style="font-size:13px">📝 ${esc(d.nota)}</p>` : ''}</article>`; }).join('')}</div></section>`;
  }
  function telaMetaEd(id) {
    const m = METAS.find(x => x.id === id), d = docMeta(m, anoMeta);
    $('#es').innerHTML = `<form class="es-form" id="es-fmeta"><h3>${m.e} ${esc(m.t)} — ${anoMeta}</h3><p class="es-dica">${esc(m.ind)}</p>
      ${m.alvo ? `<label>${esc(m.pede)}<input name="valor" inputmode="numeric" value="${esc(d.valor ?? '')}"></label>` : ''}
      <label>Situação da meta em ${anoMeta}<select name="status"><option value="">Automática (pelas ações do cronograma)</option><option value="feito" ${d.status === 'feito' ? 'selected' : ''}>✅ Cumprida</option><option value="nao" ${d.status === 'nao' ? 'selected' : ''}>🔴 Não cumprida</option></select></label>
      <label>O que foi feito / observações<textarea name="nota">${esc(d.nota || '')}</textarea></label>
      <div class="es-acoes"><button class="b main">💾 Salvar</button><button type="button" class="b" data-ir="metas">Cancelar</button></div></form>`;
    $('#es-fmeta').onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target); await D.salvar('metas', { id: m.id + '|' + anoMeta, meta: m.id, ano: anoMeta, valor: (f.get('valor') || '').trim(), status: f.get('status'), nota: f.get('nota').trim() }); aba = 'metas'; desenhar(); };
  }
  async function metasNoCrono() {
    let n = 0; for (const m of METAS) { if (acoesDe(m, anoMeta).length) continue; for (const x of m.acoes(anoMeta)) { await D.salvar('cronograma', Object.assign(x, { ano: anoMeta, de: utilDepois(x.de), ate: util(x.ate) < utilDepois(x.de) ? utilDepois(x.de) : util(x.ate), obs: `Meta ${METAS.indexOf(m) + 1} do PPP: ${m.t} — ${m.ind}.` })); n++; } }
    alert(`${n} ação(ões) das metas colocadas no cronograma de ${anoMeta}. Elas já aparecem no painel Hoje de quem faz e de quem acompanha.`); desenhar();
  }
  async function relatorioMetas(tipo) {
    const a = anoMeta, F = await window.seiFolha.compor({ estilo: 'folha', titulo: 'Metas do PPP', curto: `Acompanhamento das metas do PPP — ${a}`, placa: { grande: a, linhas: ['METAS', 'DO PPP'] },
      campos: [['Documento', 'Acompanhamento das metas'], ['PPP', 'Educação Infantil 2027–2031'], ['Ano', a], ['Emitido por', 'Coordenação']], selo: ['COD. INEP', '15590798'], rodape: ['Coordenação Pedagógica', 'Sistema de Ensino Incentivo'], num: 'SEI' });
    let h = `<img class="folha-cab" src="${F.cab}" alt=""><p style="font-size:10pt;color:#24324f;margin:0 0 6px">Situação das 12 metas do PPP da Educação Infantil em ${a}, com as ações do cronograma e os resultados registrados. Documento para a revisão anual do PPP.</p>`;
    h += '<table width="100%" style="border-collapse:collapse;table-layout:fixed;width:100%">' + METAS.map((m, i) => { const st = andamento(m, a), d = docMeta(m, a), au = autoMeta(m, a), l = acoesDe(m, a), c = st.cl === 'ok' ? '#2e7d32' : st.cl === 'atrasado' ? '#c62828' : '#b8860b', fl = i % 2 ? '#FFFFFF' : '#F3F6FC';
      return `<tr><td width="5%" style="background:${c}" align="center"><p style="font-size:10pt;color:#ffffff;margin:0">${i + 1}</p></td><td width="58%" data-fill="${fl}" style="background:${fl};padding:4px 8px"><p style="font-size:9.5pt;color:#0b2a6b;font-weight:bold;margin:0">${m.e} ${esc(m.t)}</p><p style="font-size:8.5pt;color:#24324f;margin:0">${esc(m.ind)}${l.length ? ' · Ações: ' + l.map(it => esc(it.titulo) + (estado(it)[0] === 'ok' ? ' ✔' : '')).join('; ') : ''}${au ? ` · Indicador: ${au.v}% (${esc(au.txt)})` : ''}${d.valor ? ` · Resultado: ${esc(d.valor)}${m.un || ''}` : ''}${d.nota ? ` · ${esc(d.nota)}` : ''}</p></td><td width="37%" data-fill="${fl}" style="background:${fl};padding:4px 8px"><p style="font-size:9pt;color:${c};font-weight:bold;margin:0">${st.t.replace(/^\S+ /, '')}</p><p style="font-size:8pt;color:#55627e;margin:0">Prazo: ${esc(m.pz)} · ${esc(m.resp)}</p></td></tr>`; }).join('') + '</table>';
    if (tipo === 'pdf') await window.seiBaixar.pdf(h, `Metas do PPP ${a}`, F); else await window.seiBaixar.word(h, `Metas do PPP ${a}`, '', F);
  }

  /* ---------- GASTOS DE EVENTOS: o que a escola gastou em jogos, confraternizações e eventos ---------- */
  const CAT_G = ['Jogos / esportes', 'Confraternização', 'Festa / evento da escola', 'Formatura', 'Data comemorativa', 'Passeio / excursão', 'Projeto pedagógico', 'Outro'];
  const COR_G = { 'Jogos / esportes': '#2e7d32', 'Confraternização': '#ad1457', 'Festa / evento da escola': '#1e4fb8', 'Formatura': '#6a1b9a', 'Data comemorativa': '#ef6c00', 'Passeio / excursão': '#00838f', 'Projeto pedagógico': '#6d4c41', 'Outro': '#546e7a' };
  let gastos = [], anoG = anoAtual(), catG = '';
  const podeGasto = () => gestor() || eu().perfil === 'financeiro';
  const brl = n => (+n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const num = s => { s = String(s == null ? '' : s).trim(); if (!s) return 0; if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); return +s || 0; };
  const totalItem = i => i.total !== undefined && i.total !== '' ? num(i.total) : num(i.qtd || 1) * num(i.valor);
  const totalG = g => (g.itens || []).reduce((s, i) => s + totalItem(i), 0);
  // eventos do calendário pedagógico e do cronograma, para escolher o nome sem digitar
  async function eventosDoAno(a) {
    const l = [];
    for (const c of (await calendarios()).filter(c => String(c.ano) === String(a))) for (const e of c.eventos || []) if (e.desc && !/Feriado|Recesso|Ponto/i.test(e.tipo || '')) l.push({ nome: e.desc, data: e.de || '' });
    for (const it of crono.filter(x => String(x.ano) === String(a) && (x.grupo === 'Evento' || x.grupo === 'Reunião'))) l.push({ nome: it.titulo, data: it.de || '' });
    const vistos = new Set(); return l.filter(x => { const k = x.nome.toLowerCase(); if (vistos.has(k)) return false; vistos.add(k); return true; }).sort((x, y) => (x.data || '').localeCompare(y.data || ''));
  }
  function telaGastos() {
    if (!podeGasto()) return '<div class="es-vazio"><b>Só a gestão e o financeiro veem os gastos.</b></div>';
    const anos = [...new Set([anoAtual(), String(+anoAtual() - 1), ...gastos.map(g => String(g.ano))])].sort().reverse();
    const doAno = gastos.filter(g => String(g.ano) === String(anoG)), lista = doAno.filter(g => !catG || g.categoria === catG).sort((a, b) => (b.data || '').localeCompare(a.data || ''));
    const tot = doAno.reduce((s, g) => s + totalG(g), 0), porCat = CAT_G.map(c => [c, doAno.filter(g => g.categoria === c).reduce((s, g) => s + totalG(g), 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    return `<section class="es-sec"><h2>💸 Gastos com eventos <small>jogos, confraternizações e eventos da escola</small></h2>
      <p class="es-dica">Registre o que foi gasto em cada evento: o nome (pode escolher um do calendário ou digitar), a data, o tipo e os insumos com quantidade e valor. O total é somado sozinho. O relatório e a folha de cada evento saem na folha da escola: edite aqui mesmo (👁 Ver / editar) ou baixe em Word, edite no computador e envie de volta.</p>
      <div class="es-acoes"><button class="b main" id="es-novog">➕ Registrar gasto</button><button class="b" id="es-gver">👁 Ver / editar relatório</button><button class="b" id="es-gpdf">📄 PDF</button><button class="b" id="es-gword">⬇ Word</button>
        <select id="es-anog" class="es-busca" style="flex:0;min-width:110px">${anos.map(a => `<option ${a === String(anoG) ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
      <div class="es-num"><div style="--c:#c62828"><b>${brl(tot)}</b><span>gasto em ${esc(anoG)}</span></div><div style="--c:#1e4fb8"><b>${doAno.length}</b><span>evento(s) registrado(s)</span></div><div style="--c:#2e7d32"><b>${porCat[0] ? esc(porCat[0][0]) : '—'}</b><span>${porCat[0] ? 'maior gasto: ' + brl(porCat[0][1]) : 'maior gasto'}</span></div></div>
      ${porCat.length ? `<div class="es-sub"><button data-catg="" class="${catG ? '' : 'on'}">Todos</button>${porCat.map(([c, v]) => `<button data-catg="${esc(c)}" class="${catG === c ? 'on' : ''}">${esc(c)} · ${brl(v)}</button>`).join('')}</div>` : ''}
      ${lista.length ? `<div class="es-grid">${lista.map(g => `<article class="es-card" style="--c:${COR_G[g.categoria] || '#546e7a'}"><div class="es-linha"><span class="chip">${esc(g.categoria || 'Outro')}</span>${g.data ? `<span class="chip">📅 ${fmt(g.data)}/${g.data.slice(0, 4)}</span>` : ''}</div>
          <h3>${esc(g.evento)}</h3><p style="font-size:20px;font-weight:800;color:var(--c)">${brl(totalG(g))}</p>
          ${(g.itens || []).length ? `<ul class="es-pend">${g.itens.map(i => `<li><b style="font-weight:600">${esc(i.insumo)}${num(i.qtd) > 1 || (i.qtd && num(i.qtd) !== 1) ? ` <small style="color:var(--tx2)">× ${esc(i.qtd)}</small>` : ''}</b><span>${brl(totalItem(i))}</span></li>`).join('')}</ul>` : ''}
          ${g.obs ? `<p style="font-size:13px">📝 ${esc(g.obs)}</p>` : ''}${g.por ? `<p style="font-size:12px;color:var(--tx2)">Lançado por ${esc(g.por)}</p>` : ''}
          <div class="es-linha"><button class="b" data-edg="${g.id}">✏️ Editar</button><button class="b" data-folg="${g.id}">📄 Folha</button><button class="b" data-dupg="${g.id}">⧉ Duplicar</button><button class="b" data-delg="${g.id}">🗑️</button></div></article>`).join('')}</div>`
        : `<div class="es-vazio"><b>Nenhum gasto registrado${catG ? ' nesse tipo' : ''} em ${esc(anoG)}.</b>Toque em ➕ Registrar gasto para lançar o primeiro.</div>`}</section>`;
  }
  const linhaG = (i = {}) => `<div class="es-gi"><input class="gi-ins" placeholder="Insumo (ex.: refrigerante 2 L)" value="${esc(i.insumo || '')}"><input class="gi-qtd" inputmode="decimal" placeholder="Qtd" value="${esc(i.qtd ?? '1')}"><input class="gi-val" inputmode="decimal" placeholder="Valor unit. (R$)" value="${esc(i.valor ?? '')}"><b class="gi-tot">${brl(totalItem({ qtd: i.qtd ?? 1, valor: i.valor }))}</b><button type="button" class="b gi-x" aria-label="Tirar">✕</button></div>`;
  async function telaGastoEd(g) {
    const novo = !g; g = g || { ano: anoG, categoria: 'Festa / evento da escola', itens: [{}] };
    const evs = await eventosDoAno(g.ano || anoG);
    $('#es').innerHTML = `<form class="es-form" id="es-fg"><h3>${novo ? '➕ Registrar gasto' : '✏️ Editar gasto'}</h3>
      ${evs.length ? `<label>Escolher um evento do calendário<select id="g-evcal"><option value="">— digitar o nome abaixo —</option>${evs.map((e, k) => `<option value="${k}">${e.data ? fmt(e.data) + ' · ' : ''}${esc(e.nome)}</option>`).join('')}</select></label>` : '<p class="es-dica">Os eventos do calendário pedagógico e do cronograma aparecem aqui para escolher. Por enquanto, digite o nome.</p>'}
      <div class="es-g2"><label>Evento<input name="evento" required value="${esc(g.evento || '')}" placeholder="Ex.: Jogos internos, Confraternização de fim de ano"></label><label>Tipo<select name="categoria">${CAT_G.map(c => `<option ${c === g.categoria ? 'selected' : ''}>${c}</option>`).join('')}</select></label></div>
      <div class="es-g2"><label>Data<input type="date" name="data" value="${esc(g.data || '')}"></label><label>Responsável pela compra<input name="resp" value="${esc(g.resp || '')}" placeholder="Opcional"></label></div>
      <div><b style="color:var(--azul)">Insumos e valores</b><p class="es-dica" style="margin:4px 0 8px">Uma linha por item. O total de cada linha é quantidade × valor unitário.</p>
        <div id="g-itens">${(g.itens && g.itens.length ? g.itens : [{}]).map(linhaG).join('')}</div>
        <div class="es-linha" style="margin-top:8px"><button type="button" class="b" id="g-mais">➕ Adicionar insumo</button><b style="margin-left:auto;font-size:18px;color:var(--azul)">Total: <span id="g-total">${brl(totalG(g))}</span></b></div></div>
      <label>Observações<textarea name="obs" placeholder="Ex.: comprado no mercado X, nota fiscal guardada na secretaria">${esc(g.obs || '')}</textarea></label>
      <div class="es-acoes"><button class="b main">💾 Salvar</button><button type="button" class="b" data-ir="gastos">Cancelar</button></div></form>`;
    const f = $('#es-fg'), ler = () => [...f.querySelectorAll('.es-gi')].map(r => ({ insumo: r.querySelector('.gi-ins').value.trim(), qtd: r.querySelector('.gi-qtd').value.trim(), valor: r.querySelector('.gi-val').value.trim() })).filter(i => i.insumo || i.valor);
    const soma = () => { f.querySelectorAll('.es-gi').forEach(r => { r.querySelector('.gi-tot').textContent = brl(totalItem({ qtd: r.querySelector('.gi-qtd').value || 1, valor: r.querySelector('.gi-val').value })); }); $('#g-total').textContent = brl(totalG({ itens: ler() })); };
    f.addEventListener('input', soma);
    f.addEventListener('click', e => { if (e.target.closest('.gi-x')) { e.target.closest('.es-gi').remove(); if (!f.querySelector('.es-gi')) $('#g-itens').insertAdjacentHTML('beforeend', linhaG()); soma(); } });
    $('#g-mais').onclick = () => { $('#g-itens').insertAdjacentHTML('beforeend', linhaG()); [...f.querySelectorAll('.gi-ins')].pop().focus(); };
    const ec = $('#g-evcal'); if (ec) ec.onchange = () => { const e = evs[+ec.value]; if (!e) return; f.evento.value = e.nome; if (e.data) f.data.value = e.data; if (/jogo|esport|olimp|gincana/i.test(e.nome)) f.categoria.value = 'Jogos / esportes'; else if (/confratern/i.test(e.nome)) f.categoria.value = 'Confraternização'; else if (/formatura/i.test(e.nome)) f.categoria.value = 'Formatura'; };
    f.onsubmit = async e => { e.preventDefault(); const d = new FormData(f), dt = d.get('data');
      Object.assign(g, { evento: d.get('evento').trim(), categoria: d.get('categoria'), data: dt, ano: dt ? dt.slice(0, 4) : (g.ano || anoG), resp: d.get('resp').trim(), itens: ler(), obs: d.get('obs').trim() });
      await D.salvar('gastos', g); anoG = g.ano; aba = 'gastos'; await desenhar(); };
  }
  // monta a folha da escola (relatório do ano ou ficha de um evento)
  async function folhaGastos(ch) {
    const td = 'style="border:1px solid #c9d6ea;padding:3px 6px"', th = 'data-fill="#0b2a6b" bgcolor="#0b2a6b" style="border:1px solid #0b2a6b;padding:3px 6px;background:#0b2a6b"', tc = 'data-fill="#eef3fb" bgcolor="#eef3fb" style="border:1px solid #c9d6ea;padding:3px 6px;background:#eef3fb;color:#0b2a6b"';
    const tabEv = g => `<table width="100%" style="border-collapse:collapse;width:100%;font-size:9.5pt"><tr><td ${th} width="56%"><b style="color:#ffffff">Insumo</b></td><td ${th} width="10%" align="center"><b style="color:#ffffff">Qtd</b></td><td ${th} width="17%" align="right"><b style="color:#ffffff">Valor unit.</b></td><td ${th} width="17%" align="right"><b style="color:#ffffff">Total</b></td></tr>
        ${(g.itens || []).map(i => `<tr><td ${td}>${esc(i.insumo)}</td><td ${td} align="center">${esc(i.qtd || '1')}</td><td ${td} align="right">${brl(num(i.valor))}</td><td ${td} align="right">${brl(totalItem(i))}</td></tr>`).join('')}
        <tr><td ${tc} colspan="3" align="right"><b>Total do evento</b></td><td ${tc} align="right"><b>${brl(totalG(g))}</b></td></tr></table>${g.obs ? `<p style="font-size:9pt;color:#55627f;margin:2px 0 0">Obs.: ${esc(g.obs)}</p>` : ''}`;
    const ass = `<table width="100%" style="margin-top:28px;font-size:9.5pt"><tr><td width="45%" align="center">______________________________<br>Responsável pelas compras</td><td width="10%"></td><td width="45%" align="center">______________________________<br>Direção</td></tr></table>`;
    if (ch.tipo === 'ev') {
      const g = gastos.find(x => x.id === ch.id); if (!g) return null; const a = g.ano || anoG;
      const F = await window.seiFolha.compor({ estilo: 'folha', titulo: 'Gastos do evento', curto: `Gastos — ${g.evento}`, placa: { grande: a, linhas: ['GASTOS', 'EVENTO'] },
        campos: [['Evento', g.evento], ['Data', g.data ? fmt(g.data) + '/' + g.data.slice(0, 4) : '—'], ['Tipo', g.categoria || '—'], ['Total', brl(totalG(g))]], selo: ['COD. INEP', '15590798'], rodape: ['Gestão Escolar', 'Sistema de Ensino Incentivo'], num: 'SEI' });
      const h = `<img class="folha-cab" src="${F.cab}" alt=""><p style="font-size:10pt;color:#24324f;margin:0 0 6px">Prestação de contas do evento <b>${esc(g.evento)}</b>${g.resp ? ', compras feitas por ' + esc(g.resp) : ''}.</p>${tabEv(g)}${ass}`;
      return { h, F, nome: `Gastos - ${g.evento}`, chave: 'ev|' + g.id, titulo: g.evento };
    }
    const a = ch.ano, cat = ch.cat || '', l = gastos.filter(g => String(g.ano) === String(a) && (!cat || g.categoria === cat)).sort((x, y) => (x.data || '').localeCompare(y.data || ''));
    const tot = l.reduce((s, g) => s + totalG(g), 0);
    const F = await window.seiFolha.compor({ estilo: 'folha', titulo: 'Gastos com eventos', curto: `Gastos com eventos — ${a}`, placa: { grande: a, linhas: ['GASTOS', 'EVENTOS'] },
      campos: [['Documento', 'Relatório de gastos'], ['Ano', a], ['Tipo', cat || 'Todos os eventos'], ['Total', brl(tot)]], selo: ['COD. INEP', '15590798'], rodape: ['Gestão Escolar', 'Sistema de Ensino Incentivo'], num: 'SEI' });
    let h = `<img class="folha-cab" src="${F.cab}" alt=""><p style="font-size:10pt;color:#24324f;margin:0 0 6px">Relatório dos gastos com eventos da escola em ${a}${cat ? ' (' + esc(cat) + ')' : ''}: ${l.length} evento(s), total de <b>${brl(tot)}</b>.</p>`;
    if (!l.length) h += '<p style="font-size:10pt">Nenhum gasto registrado. Escreva aqui ou registre os gastos na aba Gastos.</p>';
    for (const g of l) h += `<p style="font-size:11pt;color:#0b2a6b;font-weight:bold;margin:10px 0 2px">${esc(g.evento)} <span style="font-weight:normal;color:#55627f;font-size:9.5pt">· ${esc(g.categoria || '')}${g.data ? ' · ' + fmt(g.data) + '/' + g.data.slice(0, 4) : ''}${g.resp ? ' · Resp.: ' + esc(g.resp) : ''}</span></p>${tabEv(g)}`;
    const pc = CAT_G.map(c => [c, l.filter(g => g.categoria === c).reduce((s, g) => s + totalG(g), 0)]).filter(x => x[1] > 0);
    if (pc.length) h += `<p style="font-size:11pt;color:#0b2a6b;font-weight:bold;margin:14px 0 2px">Resumo por tipo</p><table width="100%" style="border-collapse:collapse;width:100%;font-size:10pt">${pc.map(([c, v]) => `<tr><td ${td}>${esc(c)}</td><td ${td} align="right">${brl(v)}</td></tr>`).join('')}<tr><td ${th}><b style="color:#ffffff">TOTAL GERAL</b></td><td ${th} align="right"><b style="color:#ffffff">${brl(tot)}</b></td></tr></table>`;
    h += ass;
    return { h, F, nome: `Gastos com eventos ${a}${cat ? ' - ' + cat.replace(/\//g, '-') : ''}`, chave: `rel|${a}|${cat}`, titulo: `Relatório ${a}${cat ? ' · ' + cat : ''}` };
  }
  // versão editada (na plataforma ou vinda do Word) fica guardada junto com os gastos
  const edDe = async k => (await D.obter('gastos', 'doc|' + k)) || null;
  let pvG = null;
  function janelaG() {
    let w = $('#pvG'); if (w) return w;
    document.body.insertAdjacentHTML('beforeend', `<div id="pvG" class="pv-jan no-print" hidden><div class="pv-jan-in"><div class="pv-bar"><b>👁 Folha da escola</b><small id="pvGSub"></small><span class="pv-acoes">
      <button type="button" class="b" id="pvGEd">✏️ Editar na folha</button><button type="button" class="b main" id="pvGSalva" hidden>💾 Salvar mudanças</button><button type="button" class="b" id="pvGOrig" hidden>↺ Voltar ao original</button>
      <button type="button" class="b" id="pvGWord">⬇ Word</button><button type="button" class="b" id="pvGPdf">⬇ PDF</button><label class="b">⬆ Enviar Word editado<input type="file" id="pvGArq" accept=".docx" hidden></label></span>
      <button type="button" class="b ghost" id="pvGX">✕ Fechar</button></div><p class="pv-dica" id="pvGDica">Edite o texto direto aqui na folha, ou baixe em Word, edite no computador e envie o arquivo de volta. A folha da escola (cabeçalho e rodapé) continua igual.</p><div class="pv-box" id="pvGBox"><div class="pv-pag sei-pdf" id="pvGPag"></div></div></div></div>`);
    w = $('#pvG'); w.onclick = e => { if (e.target === w) w.hidden = true; };
    const pag = () => $('#pvGPag'), html = () => { const c = pag().cloneNode(true); c.querySelectorAll('[data-pg]').forEach(s => { s.innerHTML = '&nbsp;'; }); return c.innerHTML; };
    const modo = on => { pag().contentEditable = on ? 'true' : 'false'; pag().style.pointerEvents = on ? 'auto' : 'none'; pag().classList.toggle('pv-ed', on); $('#pvGEd').textContent = on ? '✔ Parar de editar' : '✏️ Editar na folha'; $('#pvGSalva').hidden = !on; if (on) pag().focus(); };
    const salvar = async (h, origem) => { await D.salvar('gastos', { id: 'doc|' + pvG.chave, doc: true, chave: pvG.chave, htmlEd: h, origem, em: hoje() }); };
    w.addEventListener('click', async e => { const t = e.target.closest('button'); if (!t || !pvG) return;
      if (t.id === 'pvGX') { w.hidden = true; modo(false); return; }
      if (t.id === 'pvGEd') return modo(pag().contentEditable !== 'true');
      if (t.id === 'pvGSalva') { await salvar(html(), 'plataforma'); modo(false); $('#pvGOrig').hidden = false; $('#pvGSub').textContent = ' · versão editada'; return; }
      if (t.id === 'pvGOrig') { if (!confirm('Desfazer as mudanças e voltar à folha montada com os dados dos gastos?')) return; await D.apagar('gastos', 'doc|' + pvG.chave); return verFolhaG(pvG.ch); }
      if (t.id === 'pvGWord') return window.seiBaixar.word(html(), pvG.nome, '', pvG.F);
      if (t.id === 'pvGPdf') return window.seiBaixar.pdf(html(), pvG.nome, pvG.F);
    });
    $('#pvGArq').onchange = async e => { const arq = e.target.files[0]; e.target.value = ''; if (!arq || !pvG) return;
      try {
        if (!window.mammoth) await new Promise((ok, er) => { const sc = document.createElement('script'); sc.src = 'assets/vendor/mammoth.browser.min.js'; sc.onload = ok; sc.onerror = er; document.head.append(sc); });
        const r = await mammoth.convertToHtml({ arrayBuffer: await arq.arrayBuffer() }, { convertImage: mammoth.images.imgElement(() => Promise.resolve({ src: '' })) });
        const dv = document.createElement('div'); dv.innerHTML = r.value; dv.querySelectorAll('img').forEach(i => i.remove());
        dv.querySelectorAll('table').forEach(t => { t.setAttribute('width', '100%'); t.style.cssText = 'border-collapse:collapse;width:100%;font-size:9.5pt';
          const ass = /_{6,}/.test(t.textContent);
          t.querySelectorAll('td,th').forEach(c => { c.style.cssText = ass ? 'padding:3px 6px;text-align:center' : 'border:1px solid #c9d6ea;padding:3px 6px'; c.querySelectorAll('p').forEach(p => { p.style.margin = '0'; }); });
          if (ass) return;
          t.querySelectorAll('tr').forEach((tr, i) => { const tx = tr.textContent.trim();
            if (i === 0 && /^Insumo/i.test(tx)) tr.querySelectorAll('td,th').forEach(c => { c.style.background = '#0b2a6b'; c.setAttribute('data-fill', '#0b2a6b'); c.style.color = '#fff'; c.style.fontWeight = 'bold'; c.querySelectorAll('*').forEach(x => { x.style.color = '#ffffff'; }); });
            else if (/^TOTAL GERAL/i.test(tx)) tr.querySelectorAll('td,th').forEach(c => { c.style.background = '#0b2a6b'; c.setAttribute('data-fill', '#0b2a6b'); c.style.color = '#fff'; c.style.fontWeight = 'bold'; c.querySelectorAll('*').forEach(x => { x.style.color = '#ffffff'; }); });
            else if (/^Total do evento/i.test(tx)) tr.querySelectorAll('td,th').forEach(c => { c.style.background = '#eef3fb'; c.style.color = '#0b2a6b'; c.setAttribute('data-fill', '#eef3fb'); }); }); });
        dv.querySelectorAll('p').forEach(p => { if (!p.textContent.trim() && !p.querySelector('br')) p.remove(); });
        // tira as linhas do cabeçalho/rodapé da folha que o Word trouxe como texto
        const h = `<img class="folha-cab" src="${pvG.F.cab}" alt="">` + dv.innerHTML;
        await salvar(h, 'word'); await verFolhaG(pvG.ch); $('#pvGSub').textContent = ' · versão do Word enviada (' + arq.name + ')';
      } catch (er) { console.error(er); alert('Não foi possível ler esse arquivo. Envie um .docx (Word).'); }
    };
    return w;
  }
  async function verFolhaG(ch) {
    const w = janelaG(), f = await folhaGastos(ch); if (!f) return; const ed = await edDe(f.chave);
    pvG = Object.assign(f, { ch }); w.hidden = false;
    let h = ed && ed.htmlEd ? ed.htmlEd : f.h; if (window.seiBaixar.numerar) h = await window.seiBaixar.numerar(h, f.F);
    const pag = $('#pvGPag'); pag.contentEditable = 'false'; pag.style.pointerEvents = 'none'; pag.classList.remove('pv-ed'); $('#pvGEd').textContent = '✏️ Editar na folha'; $('#pvGSalva').hidden = true;
    $('#pvGOrig').hidden = !ed; $('#pvGSub').textContent = ' · ' + f.titulo + (ed ? (ed.origem === 'word' ? ' · versão do Word' : ' · versão editada') + (ed.em ? ' em ' + fmt(ed.em) : '') : '');
    pag.innerHTML = h; pag.style.setProperty('--pvfundo', f.F && f.F.fundo ? `url(${f.F.fundo})` : 'url(assets/docs/moldura-doc.jpg?v=3)');
    await Promise.all([...pag.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    const box = $('#pvGBox'), k = box.clientWidth / pag.offsetWidth; pag.style.transform = `scale(${k})`; box.style.height = Math.ceil(pag.offsetHeight * k) + 'px';
  }
  async function relatorioGastos(tipo, ch) {
    ch = ch || { tipo: 'rel', ano: anoG, cat: catG };
    const f = await folhaGastos(ch); if (!f) return; const ed = await edDe(f.chave), h = ed && ed.htmlEd ? ed.htmlEd : f.h;
    if (tipo === 'pdf') await window.seiBaixar.pdf(h, f.nome, f.F); else await window.seiBaixar.word(h, f.nome, '', f.F);
  }

  async function desenhar() {
    emEntregas = null; await carregar(); montaVerComo(); $$('#abas button').forEach(b => b.classList.toggle('on', b.dataset.aba === aba));
    const nv = D.nuvem && D.nuvem.usuario, dir = nv && nv.perfil === 'direcao'; $('[data-aba=acessos]').hidden = !dir; if (aba === 'acessos' && !dir) aba = 'hoje';
    if (nv) $('#es-onde').innerHTML = `☁️ Conectado como <b>${esc(nv.nome)}</b> (${esc(nv.email)}). Tudo o que você salva aparece nos outros aparelhos da escola. <button class="b" id="es-sair">Sair</button>`;
    if (aba === 'acessos') return telaAcessos();
    if (aba === 'metas') { $('#es').innerHTML = telaMetas(); return; }
    $('[data-aba=gastos]').hidden = !podeGasto(); if (aba === 'gastos') { if (!podeGasto()) aba = 'hoje'; else { gastos = (await D.listar('gastos')).filter(g => !g.doc); $('#es').innerHTML = telaGastos(); const ag = $('#es-anog'); if (ag) ag.onchange = () => { anoG = ag.value; catG = ''; desenhar(); }; return; } }
    if (aba === 'cad') await contarDossie();
    $('#es').innerHTML = aba === 'hoje' ? telaHoje() : aba === 'crono' ? telaCrono() : aba === 'diario' ? telaDiario() : telaCad();
    if (aba === 'diario') { const on = (sel, f) => { const el = $(sel); if (el) el.onchange = f; };
      on('#d-turma', e => { dTurma = e.target.value; desenhar(); }); on('#d-disc', e => { dDisc = e.target.value; desenhar(); }); on('#d-av', e => { dAv = e.target.value; desenhar(); }); on('#d-data', e => { dData = e.target.value; desenhar(); }); on('#d-sem', e => { dAv = e.target.value; desenhar(); });
      const fs = { '#d-fn': salvarNotas, '#d-ff': salvarFreq, '#d-fr': salvarRel }; for (const [k, fn] of Object.entries(fs)) { const fm = $(k); if (fm) fm.onsubmit = e => { e.preventDefault(); fn(new FormData(fm)); }; } }
    const bu = $('#es-busca'); if (bu) bu.oninput = () => { busca = bu.value; const p = bu.selectionStart; desenhar().then(() => { const n = $('#es-busca'); n.focus(); n.setSelectionRange(p, p); }); };
    const an = $('#es-ano'); if (an) an.onchange = () => { ano = an.value; filtroG = ''; desenhar(); };
  }
  $('#abas').onclick = e => { const b = e.target.closest('button'); if (b) { aba = b.dataset.aba; desenhar(); } };
  $('#es').addEventListener('click', async e => {
    const b = e.target.closest('button,a'); if (!b) return; const d = b.dataset, item = id => crono.find(x => x.id === id);
    if (d.ir) { aba = d.ir; return desenhar(); }
    if (b.id === 'es-novocom') return telaCom();
    if (d.edcom) return telaCom(comunicados.find(c => c.id === d.edcom));
    if (d.delcom) { if (confirm('Apagar este comunicado? Ele some da área das famílias.')) { await D.apagar('comunicados', d.delcom); await desenhar(); } return; }
    if (b.id === 'es-libeq') return liberarEquipe();
    if (b.id === 'es-libpais') return liberarPais();
    if (d.usat) { const u = usuarios.find(x => x.email === d.usat); return D.nuvem.salvarUsuario({ email: u.email, ativo: u.ativo === false }); }
    if (b.id === 'es-novog') return telaGastoEd();
    if (d.edg) return telaGastoEd(gastos.find(x => x.id === d.edg));
    if (d.dupg) { const o = gastos.find(x => x.id === d.dupg); return telaGastoEd(Object.assign(JSON.parse(JSON.stringify(o)), { id: undefined, evento: o.evento + ' (cópia)' })); }
    if (d.delg) { if (confirm('Apagar este gasto?')) { await D.apagar('gastos', d.delg); await desenhar(); } return; }
    if (d.catg !== undefined) { catG = d.catg; return desenhar(); }
    if (b.id === 'es-gver') return verFolhaG({ tipo: 'rel', ano: anoG, cat: catG });
    if (d.folg) return verFolhaG({ tipo: 'ev', id: d.folg });
    if (b.id === 'es-gpdf') return relatorioGastos('pdf');
    if (b.id === 'es-gword') return relatorioGastos('word');
    if (b.id === 'es-gerar') return telaGerar();
    if (d.anometa) { anoMeta = d.anometa; return desenhar(); }
    if (b.id === 'es-metacrono') return metasNoCrono();
    if (b.id === 'es-metapdf') return relatorioMetas('pdf');
    if (b.id === 'es-metaword') return relatorioMetas('word');
    if (d.metaed) return telaMetaEd(d.metaed);
    if (b.id === 'es-nova') return telaItem();
    if (b.id === 'es-pdf') return exportar('pdf');
    if (b.id === 'es-word') return exportar('word');
    if (d.fg !== undefined) { filtroG = d.fg; return desenhar(); }
    if (d.ed) return telaItem(item(d.ed));
    if (d.acomp) return telaEntregas(item(d.acomp));
    if (d.feito) { const it = item(d.feito); it.feito = !it.feito; await D.salvar('cronograma', it); return desenhar(); }
    if (d.del) { if (confirm('Apagar esta atividade do cronograma?')) { await D.apagar('cronograma', d.del); await desenhar(); } return; }
    if (d.entreguei) { await marcar(d.entreguei, eu().pessoaId, true); return desenhar(); }
    if (d.recebi || d.desf) { const [id, pid] = (d.recebi || d.desf).split('|'); const ali = emEntregas; await marcar(id, pid, !!d.recebi); if (ali) { await carregar(); return telaEntregas(item(id)); } return desenhar(); }
    if (d.sub) { sub = d.sub; busca = ''; return desenhar(); }
    if (d.dmodo) { dModo = d.dmodo; return desenhar(); }
    if (b.id === 'es-novoal') return telaAluno();
    if (b.id === 'es-virada') return telaVirada();
    if (b.id === 'es-virar') { if (confirm('Confirmar a passagem de série de todos os alunos listados?')) await virar(d.novo); return; }
    if (d.docsaida) { const al = alunos.find(x => x.id === d.docsaida); await liberarSaida(al, false); return desenhar(); }
    if (d.libsaida) { await liberarSaida(alunos.find(x => x.id === d.libsaida), false); return desenhar(); }
    if (d.forcasaida) { if (confirm('Liberar os documentos mesmo com mensalidades em atraso? Fica registrado que foi liberado pela Direção.')) await liberarSaida(alunos.find(x => x.id === d.forcasaida), true); return desenhar(); }
    if (b.id === 'es-colar') return telaColar();
    if (b.id === 'es-novofu') return telaFunc();
    if (b.id === 'es-trazer') return trazerHorario();
    if (d.edal) return telaAluno(alunos.find(a => a.id === d.edal));
    if (d.edfu) return telaFunc(pessoas.find(p => p.id === d.edfu));
    if (d.delal) { if (confirm('Apagar este aluno do cadastro? Os documentos do dossiê dele também saem.')) { await D.apagar('alunos', d.delal); try { for (const x of await dossieDe(d.delal)) await dosTx('readwrite', s => s.delete(x.id)); } catch (er) {} aba = 'cad'; await desenhar(); } return; }
    if (d.delfu) { if (confirm('Apagar este funcionário do cadastro?')) { await D.apagar('pessoas', d.delfu); aba = 'cad'; await desenhar(); } return; }
  });
  // cópia de segurança
  $('#es-exp').onclick = async () => { const l = await D.tudo(); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ sei: 'escola', em: new Date().toISOString(), itens: l })], { type: 'application/json' })); a.download = `SEI-gestao-${hoje()}.json`; document.body.append(a); a.click(); a.remove(); };
  $('#es-imp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.sei !== 'escola') throw new Error('arquivo de outro tipo'); await D.importar(j.itens || []); alert('Cópia importada.'); await desenhar(); } catch (er) { alert('Não consegui importar: ' + er.message); } e.target.value = ''; };
  D.ouvir(() => { if (!document.querySelector('#es form') && !emEntregas && aba !== 'diario') desenhar(); });
  document.addEventListener('sei-nuvem', () => desenhar());
  document.addEventListener('click', e => { if (e.target.id === 'es-sair' && D.nuvem) D.nuvem.sair(); });
  const h = location.hash.slice(1); if (['hoje', 'crono', 'diario', 'metas', 'gastos', 'cad', 'acessos'].includes(h)) aba = h;
  if (h === 'matricula') { aba = 'cad'; sub = 'alunos'; desenhar().then(() => { if (podeAluno()) telaAluno(); }); } else desenhar();
})();
