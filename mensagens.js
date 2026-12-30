/* Conversas com as famílias: a escola lê e responde o que chega pelo Portal da Família */
(function () {
  'use strict';
  const D = window.seiDados, $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const hora = t => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const SETOR = { secretaria: 'Secretaria', coordenacao: 'Coordenação', financeiro: 'Financeiro', direcao: 'Direção' };
  let aberto = '', filtro = 'todas';

  async function desenhar() {
    const nv = D.nuvem && D.nuvem.ligada; if (nv && !D.nuvem.usuario) return;
    const [ms, als] = await Promise.all([D.listar('mensagens'), D.listar('alunos')]);
    const por = {}; for (const m of ms) (por[m.alunoId] = por[m.alunoId] || []).push(m);
    let cs = Object.entries(por).map(([id, l]) => { l.sort((a, b) => (a.criado || 0) - (b.criado || 0)); const al = als.find(a => a.id === id) || {}; const ult = l[l.length - 1];
      return { id, nome: al.nome || ult.aluno || 'Aluno', turma: al.turma || ult.turma || '', l, ult, nl: l.filter(m => m.de === 'familia' && !m.lida).length, para: [...new Set(l.filter(m => m.para).map(m => m.para))] }; })
      .sort((a, b) => (b.ult.criado || 0) - (a.ult.criado || 0));
    const tot = cs.reduce((s, c) => s + c.nl, 0);
    if (filtro === 'novas') cs = cs.filter(c => c.nl); else if (filtro !== 'todas') cs = cs.filter(c => c.para.includes(filtro));
    const c = cs.find(x => x.id === aberto);
    $('#ms').innerHTML = `${nv ? '' : '<p class="es-aviso">👀 <b>Prévia neste aparelho.</b> Com a nuvem ligada, as mensagens que as famílias mandam pelo Portal da Família chegam aqui em todos os aparelhos da equipe.</p>'}
      <div class="ms-wrap ${c ? 'aberta' : ''}"><div class="ms-col1"><div class="ms-filtro">${[['todas', 'Todas'], ['novas', `Não lidas${tot ? ' (' + tot + ')' : ''}`], ['Secretaria', 'Secretaria'], ['Coordenação', 'Coordenação'], ['Financeiro', 'Financeiro'], ['Direção', 'Direção']].map(([k, t]) => `<button class="${k === filtro ? 'on' : ''}" data-f="${k}">${t}</button>`).join('')}</div>
      <div class="ms-lista">${cs.map(x => `<button class="ms-it ${x.id === aberto ? 'on' : ''}" data-c="${esc(x.id)}"><b>${esc(x.nome)}</b>${x.nl ? `<span class="ms-n">${x.nl}</span>` : `<span style="font-size:12px;color:#8a97b1">${hora(x.ult.criado)}</span>`}<small>${esc(x.turma)} · ${x.ult.de === 'familia' ? '' : 'Você: '}${esc(x.ult.texto)}</small></button>`).join('') || '<p class="es-dica">Nenhuma conversa ainda.</p>'}</div></div>
      <div class="ms-col2">${c ? `<div class="es-acoes" style="margin:0 0 8px"><button class="b" data-c="">‹ Voltar</button><b style="align-self:center;color:#0b2a5b">${esc(c.nome)} <small style="color:#5a6a8c">${esc(c.turma)}</small></b></div>
        <div class="pa-chat" id="ms-chat">${c.l.map(m => `<div class="pa-msg ${m.de === 'escola' ? 'eu' : ''}"><small>${m.de === 'escola' ? '🏫 ' + esc(m.autor || 'Escola') : '👨‍👩‍👧 ' + esc(m.autor || 'Responsável') + (m.para ? ' → ' + esc(m.para) : '')} · ${hora(m.criado)}</small>${esc(m.texto).replace(/\n/g, '<br>')}</div>`).join('')}</div>
        <form class="pa-envia" id="ms-envia" style="grid-template-columns:1fr auto"><textarea id="ms-txt" rows="2" placeholder="Responder à família…" required></textarea><button class="b main">Enviar ➤</button></form>` : '<div class="es-vazio"><b>Escolha uma conversa</b>As mensagens das famílias aparecem na lista.</div>'}</div></div>`;
    if (c) { const ch = $('#ms-chat'); ch.scrollTop = ch.scrollHeight; for (const m of c.l.filter(m => m.de === 'familia' && !m.lida)) await D.mesclar('mensagens', m.id, { lida: true }); }
  }
  document.addEventListener('click', e => {
    const it = e.target.closest('[data-c]'); if (it) { aberto = it.dataset.c; desenhar(); }
    const f = e.target.closest('[data-f]'); if (f) { filtro = f.dataset.f; desenhar(); }
  });
  document.addEventListener('submit', async e => {
    if (e.target.id !== 'ms-envia') return; e.preventDefault(); const t = $('#ms-txt').value.trim(); if (!t || !aberto) return;
    const u = D.usuario(), al = await D.obter('alunos', aberto);
    const nome = u ? (u.nome || '').split(' ')[0] : ''; const setor = u && SETOR[u.perfil] ? SETOR[u.perfil] : 'Escola';
    await D.salvar('mensagens', { alunoId: aberto, aluno: al ? al.nome : '', turma: al ? al.turma : '', de: 'escola', autor: nome && nome !== setor ? `${nome} (${setor})` : setor, texto: t, criado: Date.now(), lida: true });
  });
  document.addEventListener('sei-nuvem', desenhar);
  D.ouvir(m => { if (!m || !m.col || m.col === 'mensagens' || m.col === 'alunos') desenhar(); });
  desenhar();
})();
