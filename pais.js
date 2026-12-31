/* Portal da Família e Portal do Aluno: cada um vê só o que é seu (com a nuvem ligada).
   A mesma página serve aos dois: <body data-nuvem="familia"> ou <body data-nuvem="aluno">. */
(function () {
  'use strict';
  const D = window.seiDados, $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pd = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hoje = () => iso(new Date()), dif = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const fmtS = s => s ? `${SEM[pd(s).getDay()]}, ${s.slice(8, 10)}/${s.slice(5, 7)}` : '';
  const periodo = it => it.de && it.ate && it.de !== it.ate ? `${fmtS(it.de)} a ${fmtS(it.ate)}` : fmtS(it.ate || it.de);
  const EI = ['Maternal', 'Pré I', 'Pré II'], AVAL = ['1ª Avaliação', '2ª Avaliação', '1ª Recuperação', '3ª Avaliação', '4ª Avaliação', '2ª Recuperação', 'Recuperação'];
  const LISTA = { 'Maternal': 'maternal', 'Pré I': 'pre-i', 'Pré II': 'pre-ii', '1º ano': '1-ano', '2º ano': '2-ano', '3º ano': '3-ano', '4º ano': '4-ano', '5º ano': '5-ano' };
  const ZAP = '5591981248323';
  const MODO = document.body.dataset.nuvem === 'aluno' ? 'aluno' : 'familia', FAM = MODO === 'familia';
  const ABAS = FAM ? [['inicio', '🏠', 'Início'], ['desemp', '📊', 'Desempenho'], ['fin', '🧾', 'Financeiro'], ['conversa', '💬', 'Conversa'], ['docs', '📄', 'Documentos']]
    : [['inicio', '🏠', 'Início'], ['desemp', '📊', 'Desempenho'], ['estudo', '📚', 'Estudos']];
  let filho = '', aba = (location.hash || '').slice(1) || 'inicio';
  if (!ABAS.some(([k]) => k === aba)) aba = 'inicio';
    const AV4 = ['1ª Avaliação', '2ª Avaliação', '3ª Avaliação', '4ª Avaliação'];
  // Regra SEI: 1ª Rec. troca a menor nota entre a 1ª e a 2ª avaliação (se for maior);
  // 2ª Rec. troca a menor das 4 notas (se for maior). Média de aprovação: 7.
  function mediaSEI(a1, a2, r1, a3, a4, r2, rf) { const ok = x => typeof x === 'number' && !isNaN(x);
    let s1 = [a1, a2]; if (ok(r1) && ok(a1) && ok(a2)) { const i = a1 <= a2 ? 0 : 1; if (r1 > s1[i]) s1[i] = r1; }
    let v = [...s1, a3, a4]; const tem = v.filter(ok); if (!tem.length) return null;
    if (v.every(ok)) for (const r of [r2, rf]) if (ok(r)) { const i = v.indexOf(Math.min(...v)); if (r > v[i]) v[i] = r; }
    return Math.round(v.filter(ok).reduce((s, x) => s + x, 0) / v.filter(ok).length * 10) / 10; }
  function media(n) { const g = k => typeof n[k] === 'number' ? n[k] : null; return mediaSEI(g('1ª Avaliação'), g('2ª Avaliação'), g('1ª Recuperação'), g('3ª Avaliação'), g('4ª Avaliação'), g('2ª Recuperação'), g('Recuperação')); }
  const fmtN = n => n == null ? '—' : String(n).replace('.', ',');
  const brl = v => { const n = Number(String(v || '').replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')); return isFinite(n) && n ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : (v || ''); };

  // gráfico de rendimento: média de cada disciplina, com a linha da média 7
  function rendimento(b) {
    const ds = Object.keys(b.notas || {}).sort(); const ms = ds.map(d => [d, media(b.notas[d] || {})]).filter(([, m]) => m != null);
    if (!ms.length) return '';
    const geral = Math.round(ms.reduce((s, [, m]) => s + m, 0) / ms.length * 10) / 10, abaixo = ms.filter(([, m]) => m < 7);
    return `<section class="es-sec"><h2>📈 Rendimento <small>média de cada disciplina</small></h2>
      <div class="es-num"><div style="--c:${geral >= 7 ? '#2e7d32' : '#b3261e'}"><b>${fmtN(geral)}</b><span>média geral</span></div><div style="--c:#1e4fb8"><b>${ms.length - abaixo.length}</b><span>disciplina(s) na média</span></div><div style="--c:#b3261e"><b>${abaixo.length}</b><span>abaixo de 7</span></div></div>
      <div class="pa-graf">${ms.map(([d, m]) => `<div class="pa-barra"><span class="pa-d">${esc(d)}</span><span class="pa-t"><i style="width:${Math.min(100, m * 10)}%;background:${m >= 8 ? '#2e7d32' : m >= 7 ? '#1e4fb8' : '#d93025'}"></i><em style="left:70%"></em></span><b style="color:${m < 7 ? '#b3261e' : '#0b2a5b'}">${fmtN(m)}</b></div>`).join('')}</div>
      <p class="es-dica" style="margin-top:6px">A linha tracejada é a média 7. ${abaixo.length ? `${FAM ? 'Vale acompanhar de perto' : 'Capriche mais em'}: <b>${abaixo.map(([d]) => esc(d)).join(', ')}</b>.` : FAM ? 'Parabéns! Todas as disciplinas estão na média.' : 'Parabéns! Você está na média em todas as disciplinas. 🎉'}</p></section>`;
  }
  async function financeiro(a) {
    const rs = (await D.listar('recibos')).filter(r => r.alunoId === a.id).sort((p, q) => (q.data || '').localeCompare(p.data || ''));
    const pedir = `https://wa.me/${ZAP}?text=${encodeURIComponent(`Olá! Sou responsável por ${a.nome} (${a.turma || ''}). Gostaria de falar com o Financeiro.`)}`;
    return `<section class="es-sec"><h2>🧾 Recibos <small>${rs.length}</small></h2>${rs.length ? `<div class="es-grid">${rs.map(r => `<article class="es-card" style="--c:#2e7d32"><span class="chip">${fmtS(r.data)}${r.numero ? ' · Nº ' + esc(r.numero) : ''}</span><h3>✅ ${esc(r.refs || 'Pagamento')}</h3><p style="font-size:20px;font-weight:800;color:#1b5e20">${esc(brl(r.valor))}</p><p>Recebido de ${esc(r.de || '—')}</p><div class="es-linha"><button class="b main" data-recibo="${esc(r.id)}">🖨️ Ver comprovante</button></div></article>`).join('')}</div>` : '<p class="es-dica">Os recibos dos pagamentos aparecem aqui assim que o Financeiro registrar.</p>'}
      <div class="es-acoes" style="margin-top:10px"><a class="b es-zap" href="${pedir}" target="_blank" rel="noopener">💬 Falar com o Financeiro</a></div></section>`;
  }
  async function conversa(a, u) {
    const ms = (await D.listar('mensagens')).filter(m => m.alunoId === a.id).sort((p, q) => (p.criado || 0) - (q.criado || 0));
    const hora = t => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    return `<section class="es-sec"><h2>💬 Conversa com a escola</h2><p class="es-dica">Escreva para a secretaria, a coordenação ou o financeiro. A resposta chega aqui.</p>
      <div class="pa-chat" id="pa-chat">${ms.length ? ms.map(m => `<div class="pa-msg ${m.de === 'familia' ? 'eu' : ''}"><small>${m.de === 'familia' ? esc(m.autor || 'Você') : '🏫 ' + esc(m.autor || 'Escola')} · ${hora(m.criado)}</small>${esc(m.texto).replace(/\n/g, '<br>')}</div>`).join('') : '<p class="es-dica" style="text-align:center;margin:30px 0">Nenhuma mensagem ainda. Mande a primeira! 👋</p>'}</div>
      <form class="pa-envia" id="pa-envia"><select id="pa-para" aria-label="Para"><option>Secretaria</option><option>Coordenação</option><option>Financeiro</option><option>Direção</option></select><textarea id="pa-txt" rows="2" placeholder="Escreva a sua mensagem…" required></textarea><button class="b main">Enviar ➤</button></form></section>`;
  }
  function estudos(a) {
    return `<section class="es-sec"><h2>📚 Estudos</h2><div class="es-grid">
      <article class="es-card" style="--c:#1e4fb8"><h3>📖 Material didático</h3><p>Livros, apostilas e atividades da sua etapa na Biblioteca Digital.</p><div class="es-linha"><a class="b main" href="index.html#ensino">Abrir</a></div></article>
      <article class="es-card" style="--c:#00838f"><h3>⏰ Horário de aula</h3><p>As aulas da semana da sua turma (${esc(a.turma || '')}).</p><div class="es-linha"><a class="b main" href="horarios.html">Abrir</a></div></article>
      <article class="es-card" style="--c:#e6b422"><h3>🏆 Listão dos aprovados</h3><p>Os alunos do SEI aprovados nos vestibulares. O próximo pode ser você!</p><div class="es-linha"><a class="b main" href="listao.html">Abrir</a></div></article>
      <article class="es-card" style="--c:#0b2a6b"><h3>📘 Regimento Escolar</h3><p>Como funcionam avaliação, frequência e convivência.</p><div class="es-linha"><a class="b main" href="assets/institucional/regimento-escolar.pdf?v=2" target="_blank" rel="noopener">Abrir</a></div></article></div></section>`;
  }
  // bolinha nas abas com novidade (mensagem da escola não lida)
  async function marcarNovas(a) {
    if (!FAM) return; const ms = (await D.listar('mensagens')).filter(m => m.alunoId === a.id && m.de === 'escola');
    const visto = Number(localStorage.getItem('sei-pa-visto-' + a.id) || 0), novas = ms.filter(m => (m.criado || 0) > visto).length;
    const bol = document.querySelector('[data-bol="conversa"]'); if (bol) { bol.hidden = !novas || aba === 'conversa'; bol.textContent = novas; }
    if (aba === 'conversa') { localStorage.setItem('sei-pa-visto-' + a.id, Date.now()); const c = $('#pa-chat'); if (c) c.scrollTop = c.scrollHeight; }
  }
  async function verRecibo(id) {
    const w = window.open('', '_blank'); // abre já no toque (o iPhone bloqueia janelas abertas depois)
    const r = await D.obter('recibos', id); if (!r) { if (w) w.close(); return; } if (!w) { alert('Permita abrir janelas para ver o comprovante.'); return; }
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Comprovante</title><style>body{font:15px/1.5 system-ui,Arial;color:#10213f;margin:0;padding:24px;background:#eef3fb}.c{max-width:560px;margin:auto;background:#fff;border-radius:16px;padding:24px;box-shadow:0 6px 24px rgba(0,0,0,.1);border-top:8px solid #0b2a8a}.t{display:flex;align-items:center;gap:14px;border-bottom:2px solid #e3eaf5;padding-bottom:12px}.t img{width:110px}h1{font-size:20px;margin:0;color:#0b2a6b}.v{font-size:28px;font-weight:800;color:#1b5e20;margin:14px 0}p{margin:6px 0}small{color:#5a6a8c}button{margin-top:16px;font:700 15px system-ui;padding:10px 16px;border-radius:10px;border:0;background:#0b2a8a;color:#fff;cursor:pointer}@media print{button{display:none}body{background:#fff}.c{box-shadow:none}}</style></head><body><div class="c"><div class="t"><img src="${location.href.replace(/[^/]*$/, '')}assets/docs/logo-sei.png" alt=""><div><h1>Comprovante de pagamento</h1><small>Sistema de Ensino Incentivo · INEP 15590798</small></div></div>
      <div class="v">${esc(brl(r.valor))}</div><p><b>Referente a:</b> ${esc(r.refs || '')}</p><p><b>Aluno(a):</b> ${esc(r.aluno || '')} ${r.turma ? '· ' + esc(r.turma) : ''}</p><p><b>Recebido de:</b> ${esc(r.de || '')}</p><p><b>Data:</b> ${esc((r.data || '').split('-').reverse().join('/'))}${r.numero ? ' · <b>Recibo Nº</b> ' + esc(r.numero) : ''}</p>
      <p style="margin-top:14px"><small>Tv. Padre Sátiro, 442 – São Manoel, São Miguel do Guamá/PA · (91) 9 8124-8323</small></p><button onclick="print()">🖨️ Imprimir ou salvar em PDF</button></div></body></html>`); w.document.close();
  }
  async function desenhar() {
    const nv = D.nuvem && D.nuvem.ligada, u = nv ? D.nuvem.usuario : null; if (nv && !u) return; // esperando o login
    let alunos = await D.listar('alunos'); if (u && (u.perfil === 'familia' || u.perfil === 'aluno')) alunos = alunos.filter(a => (u.alunos || []).includes(a.id));
    alunos.sort((a, b) => a.nome.localeCompare(b.nome));
    const sel = $('#pa-filho'); $('#pa-filho-l').hidden = alunos.length < 2 && !!nv;
    if (!alunos.find(a => a.id === filho)) filho = alunos[0] ? alunos[0].id : '';
    sel.innerHTML = alunos.map(a => `<option value="${a.id}" ${a.id === filho ? 'selected' : ''}>${esc(a.nome.split(' ').slice(0, 2).join(' '))}</option>`).join(''); sel.onchange = () => { filho = sel.value; desenhar(); };
    if (u) $('#pa-rod').innerHTML = `Conectado como <b>${esc(u.nome || u.email)}</b>. <button class="b" id="pa-sair">Sair</button> · Dúvidas? Secretaria: <a href="https://wa.me/${ZAP}" style="color:#ffd34d;font-weight:700">(91) 9 8124-8323</a>`;
    let x = nv ? '' : `<p class="es-aviso">👀 <b>Prévia neste aparelho.</b> O ${FAM ? 'Portal da Família' : 'Portal do Aluno'} abre de verdade quando a nuvem for ligada: cada responsável entra com o próprio e-mail e vê só ${FAM ? 'os filhos dele' : 'as próprias notas'}. Aqui aparecem os alunos cadastrados neste aparelho.</p>`;
    const a = alunos.find(z => z.id === filho);
    if (!a) { $('#pa-filho-l').hidden = true; $('#pa').innerHTML = x + (nv ? `<div class="es-vazio"><b>Nenhum aluno ligado a esta conta.</b>${FAM ? 'Peça à secretaria para conferir o seu e-mail no cadastro do aluno.' : 'Peça à secretaria para conferir o seu e-mail de aluno no cadastro.'}</div>` : '<div class="es-vazio"><b>Nenhum aluno cadastrado neste aparelho.</b>Cadastre os alunos na <a href="escola.html#cad">Gestão Escolar</a> para ver a prévia.</div>'); return; }
    const [bols, crono, coms] = await Promise.all([D.listar('boletins'), D.listar('cronograma'), D.listar('comunicados')]);
    const ano = hoje().slice(0, 4), b = ((bols.find(z => z.id === a.id) || {}).anos || {})[ano] || {}, ei = EI.includes(a.turma), h = hoje();
    x += `<nav class="pa-abas">${ABAS.map(([k, ic, n]) => `<button class="${k === aba ? 'on' : ''}" data-aba="${k}"><span>${ic}</span>${n}<i class="pa-bol" data-bol="${k}" hidden></i></button>`).join('')}</nav>`;
    x += `<section class="es-sec"><div class="es-card" style="--c:#e6b422;flex-direction:row;align-items:center;gap:14px"><img src="assets/docs/mascote-sei.png?v=14" alt="" width="64" height="57"><div><h3 style="font-size:19px;color:#0b2a5b">${esc(a.nome)}</h3><p>🏫 ${esc(a.turma || 'Turma a definir')} · Ano letivo ${ano}</p></div></div></section>`;
    x += `<div class="pa-aba" data-p="inicio" ${aba === 'inicio' ? '' : 'hidden'}>`;
    // avisos
    const cs = coms.filter(c => !(c.turmas || []).length || c.turmas.includes(a.turma)).filter(c => !c.data || dif(c.data, h) <= 60).sort((p, q) => (q.data || '').localeCompare(p.data || ''));
    x += `<section class="es-sec"><h2>📢 Avisos da escola</h2>${cs.length ? `<div class="es-grid">${cs.map(c => `<article class="es-card" style="--c:#00838f"><span class="chip">${fmtS(c.data)}</span><h3>${esc(c.titulo)}</h3><p style="white-space:pre-line">${esc(c.texto)}</p></article>`).join('')}</div>` : '<p class="es-dica">Nenhum aviso novo.</p>'}</section>`;
    // agenda
    const ag = crono.filter(it => (it.quem || []).includes('familias') && (it.ate || it.de) >= h && dif(h, it.de || it.ate) <= 45).sort((p, q) => (p.de || '').localeCompare(q.de || ''));
    x += `<section class="es-sec"><h2>🗓️ Próximas datas <small>${MESES[new Date().getMonth()]} e as próximas semanas</small></h2>${ag.length ? `<div class="es-grid">${ag.map(it => `<article class="es-card" style="--c:${/Avalia/.test(it.grupo) ? '#1e4fb8' : '#00838f'}"><div class="es-data">🗓️ ${periodo(it)}</div><h3>${/provas/i.test(it.titulo) ? '✏️' : /Reuni/.test(it.titulo) ? '👨‍👩‍👧' : '📌'} ${esc(it.titulo)}</h3>${it.obs ? `<p>${esc(it.obs)}</p>` : ''}</article>`).join('')}</div>` : '<p class="es-dica">Nenhuma data marcada para as próximas semanas.</p>'}<div class="es-acoes" style="margin-top:10px"><a class="b" href="calendario.html">📅 Calendário escolar completo</a></div></section>`;
    x += '</div>';
    x += `<div class="pa-aba" data-p="desemp" ${aba === 'desemp' ? '' : 'hidden'}>`;
    // desempenho
    if (ei) { const rel = b.relatorios || {}; const blocos = Object.entries(rel).flatMap(([q, sem]) => Object.entries(sem).filter(([, t]) => t).map(([s, t]) => [q, s, t]));
      x += `<section class="es-sec"><h2>🌱 Desenvolvimento</h2>${blocos.length ? blocos.map(([q, s, t]) => `<article class="es-card" style="--c:#2e7d32;margin-bottom:10px"><span class="chip">${esc(s)} · ${esc(q.replace(' (professora regente)', ''))}</span><p style="white-space:pre-line">${esc(t)}</p></article>`).join('') : '<p class="es-dica">Os relatórios de desenvolvimento aparecem aqui ao fim de cada semestre.</p>'}`; }
    else { const ds = Object.keys(b.notas || {}).sort(); const avs = AVAL.filter(av => ds.some(d => (b.notas[d] || {})[av] !== undefined));
      x += `<section class="es-sec"><h2>📊 Notas e frequência</h2>${ds.length ? `<div style="overflow:auto;background:#fff;border-radius:12px"><table style="min-width:0;font-size:14px"><thead><tr><th style="text-align:left;padding:8px">Disciplina</th>${avs.map(v => `<th style="padding:8px">${v.replace(' Avaliação', '').replace('Recuperação', 'Rec.')}</th>`).join('')}<th style="padding:8px">Faltas</th></tr></thead><tbody>${ds.map(d => `<tr><td style="padding:8px;border-top:1px solid #e3eaf5;font-weight:600">${esc(d)}</td>${avs.map(v => { const n = (b.notas[d] || {})[v]; return `<td style="text-align:center;padding:8px;border-top:1px solid #e3eaf5;${n !== undefined && n < 6 ? 'color:#b3261e;font-weight:800' : ''}">${fmtN(n)}</td>`; }).join('')}<td style="text-align:center;padding:8px;border-top:1px solid #e3eaf5">${(b.faltas || {})[d] ?? 0}</td></tr>`).join('')}</tbody></table></div><p class="es-dica" style="margin-top:6px">Média para aprovação: 6. Notas abaixo disso aparecem em vermelho.</p>` : '<p class="es-dica">As notas aparecem aqui assim que os professores lançarem.</p>'}`; }
    const aulas = Object.values(b.aulas || {}).reduce((s, n) => s + n, 0), faltas = Object.values(b.faltas || {}).reduce((s, n) => s + n, 0);
    if (aulas) x += `<div class="es-num" style="margin-top:12px"><div style="--c:#2e7d32"><b>${Math.round((aulas - faltas) * 100 / aulas)}%</b><span>de frequência</span></div><div style="--c:#1e4fb8"><b>${aulas}</b><span>aulas registradas</span></div><div style="--c:#b3261e"><b>${faltas}</b><span>faltas</span></div></div>`;
    x += '</section>';
    if (!ei) x += rendimento(b);
    x += '</div>';
    if (FAM) { x += `<div class="pa-aba" data-p="fin" ${aba === 'fin' ? '' : 'hidden'}>${await financeiro(a)}</div>`; x += `<div class="pa-aba" data-p="conversa" ${aba === 'conversa' ? '' : 'hidden'}>${await conversa(a, u)}</div>`; }
    else x += `<div class="pa-aba" data-p="estudo" ${aba === 'estudo' ? '' : 'hidden'}>${estudos(a)}</div>`;
    x += `<div class="pa-aba" data-p="docs" ${aba === 'docs' ? '' : 'hidden'}>`;
    // material e documentos
    const pedir = t => `https://wa.me/${ZAP}?text=${encodeURIComponent(`Olá! Sou responsável por ${a.nome} (${a.turma || ''}). Gostaria de solicitar: ${t}.`)}`;
    if (FAM) x += `<section class="es-sec"><h2>📄 Documentos e material</h2><div class="es-grid">
      ${LISTA[a.turma] ? `<article class="es-card" style="--c:#ef6c00"><h3>🎒 Lista de material 2027</h3><p>Lista do ${esc(a.turma)}. Entrega até 15/01/2027.</p><div class="es-linha"><a class="b main" href="assets/material/2027/lista-material-2027-${LISTA[a.turma]}.pdf" target="_blank" rel="noopener">📄 Abrir</a></div></article>` : ''}
      <article class="es-card" style="--c:#0b2a6b"><h3>📘 ${ei ? 'PPP da Educação Infantil' : 'Regimento Escolar'}</h3><p>${ei ? 'Projeto Político-Pedagógico 2027–2031: como cuidamos e educamos as crianças.' : 'As regras da escola: avaliação, frequência e convivência.'}</p><div class="es-linha"><a class="b main" href="${ei ? 'ppp.html' : 'assets/institucional/regimento-escolar.pdf?v=2'}" target="_blank" rel="noopener">📄 Abrir</a><a class="b" href="institucional.html">Todos</a></div></article>
      <article class="es-card" style="--c:#2e7d32"><h3>📝 Contrato e declarações</h3><p>Peça uma cópia do contrato, declaração de matrícula ou de frequência. A secretaria envia pelo WhatsApp.</p><div class="es-linha"><a class="b es-zap" href="${pedir('cópia do contrato')}" target="_blank" rel="noopener">💬 Contrato</a><a class="b es-zap" href="${pedir('declaração de matrícula')}" target="_blank" rel="noopener">💬 Declaração</a></div></article>
      </div></section></div>`;
    $('#pa').innerHTML = x; marcarNovas(a);
  }
  document.addEventListener('click', e => {
    if (e.target.id === 'pa-sair' && D.nuvem) D.nuvem.sair();
    const ab = e.target.closest('[data-aba]'); if (ab) { aba = ab.dataset.aba; history.replaceState(null, '', '#' + aba); document.querySelectorAll('[data-aba]').forEach(x => x.classList.toggle('on', x === ab)); document.querySelectorAll('.pa-aba').forEach(p => p.hidden = p.dataset.p !== aba); const a = { id: filho }; marcarNovas(a); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    const rc = e.target.closest('[data-recibo]'); if (rc) verRecibo(rc.dataset.recibo);
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'pa-envia') return; e.preventDefault(); const t = $('#pa-txt').value.trim(); if (!t || !filho) return;
    const a = await D.obter('alunos', filho), u = D.nuvem && D.nuvem.usuario;
    const resp = ((a && a.responsaveis) || []).find(r => u && r.email === u.email);
    await D.salvar('mensagens', { alunoId: filho, aluno: a ? a.nome : '', turma: a ? a.turma : '', de: 'familia', para: $('#pa-para').value, autor: (resp && resp.nome) || (u && u.nome) || 'Responsável', email: u ? u.email : '', texto: t, criado: Date.now(), lida: false });
  });
  document.addEventListener('sei-nuvem', desenhar);
  D.ouvir(() => { const t = document.querySelector('#pa-txt'); if (t && t.value.trim() && document.activeElement === t) return; desenhar(); });
  desenhar();
})();
