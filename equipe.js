/* Equipe do cadastro (Gestão Escolar → Funcionários) nas folhas: os campos de Direção, Secretaria, Professor(a),
   regente e profissional do AEE ganham a lista de nomes do cadastro e já vêm preenchidos quando estão vazios.
   Tudo continua editável. */
(function () {
  'use strict';
  let equipe = [];
  const ativos = () => equipe.filter(p => p.ativo !== false);
  const de = (...perfis) => ativos().filter(p => perfis.includes(p.perfil)).map(p => p.nome).sort((a, b) => a.localeCompare(b, 'pt'));
  const eu = () => { try { const D = window.seiDados, u = D && D.usuario(); return u && u.pessoaId ? equipe.find(p => p.id === u.pessoaId) : null; } catch (e) { return null; } };
  // campo → quem pode estar nele e quem entra sozinho
  const CAMPOS = [
    { sel: '#diretor', nomes: () => de('direcao'), auto: () => de('direcao')[0] },
    { sel: '#secret', nomes: () => de('secretaria'), auto: () => de('secretaria')[0] },
    { sel: '#pRegente', nomes: () => de('professor'), auto: () => null },
    { sel: '#pAee', nomes: () => de('aee'), auto: () => { const m = eu(); return m && m.perfil === 'aee' ? m.nome : de('aee').length === 1 ? de('aee')[0] : null; } },
    { sel: '#prof', so: el => /professor/i.test((el.closest('label') || {}).textContent || ''), nomes: () => de('professor', 'aee'), auto: () => { const m = eu(); return m && (m.perfil === 'professor' || m.perfil === 'aee') ? m.nome : null; } }
  ];
  function lista(id, nomes) {
    let dl = document.getElementById(id); if (!dl) { dl = document.createElement('datalist'); dl.id = id; document.body.append(dl); }
    dl.innerHTML = nomes.map(n => `<option value="${String(n).replace(/"/g, '&quot;')}">`).join(''); return id;
  }
  function aplicar(raiz) {
    if (!equipe.length) return;
    CAMPOS.forEach((c, i) => (raiz || document).querySelectorAll(c.sel).forEach(el => {
      if (el.tagName !== 'INPUT' || el.dataset.equipe || (c.so && !c.so(el))) return;
      el.dataset.equipe = '1';
      const nomes = c.nomes(); if (nomes.length) el.setAttribute('list', lista('sei-equipe-' + i, nomes));
      if (!el.value.trim()) { const v = c.auto(); if (v) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } }
    }));
  }
  async function carregar() {
    const D = window.seiDados; if (!D) return;
    try { equipe = await D.listar('pessoas'); } catch (e) { equipe = []; }
    document.querySelectorAll('[data-equipe]').forEach(el => delete el.dataset.equipe);
    aplicar();
  }
  window.seiEquipe = { carregar, todos: () => ativos(), de, eu };
  new MutationObserver(ms => { if (equipe.length && ms.some(m => m.addedNodes.length)) aplicar(); }).observe(document.documentElement, { childList: true, subtree: true });
  const iniciar = () => { carregar(); try { window.seiDados && window.seiDados.ouvir(ev => { if (ev && (ev.col === 'pessoas' || ev.tipo === 'usuario')) carregar(); }); } catch (e) { } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
