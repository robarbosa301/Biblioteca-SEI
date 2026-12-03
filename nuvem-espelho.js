/* Espelho na nuvem de tudo o que fica guardado no aparelho (fora a Gestão Escolar, que já sincroniza pelo nuvem.js):
   documentos da Secretaria, Coordenação, Financeiro, Calendário e Horários; AEE; aulas dos professores; folhas montadas;
   e as listas de certificados e do listão. Também desenha o botão da nuvem (☁️) em todas as páginas da equipe.
   Funciona assim: de tempos em tempos (e ao sair da página) compara o que está no aparelho com o que já foi enviado
   e manda só o que mudou; e escuta a nuvem para trazer o que outro aparelho mudou. */
(function () {
  'use strict';
  const D = window.seiDados, CFG = window.SEI_FIREBASE;
  const GESTAO = ['direcao', 'secretaria', 'coordenacao'];
  const EQUIPE = ['direcao', 'secretaria', 'coordenacao', 'professor', 'aee', 'financeiro'];

  /* ---------- o que é espelhado ---------- */
  const upDocs = d => { if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'id' }); };
  const upAee = d => { if (!d.objectStoreNames.contains('alunos')) d.createObjectStore('alunos', { keyPath: 'id' }); for (const n of ['atend', 'pei', 'parecer', 'docs']) if (!d.objectStoreNames.contains(n)) d.createObjectStore(n, { keyPath: 'id' }).createIndex('aluno', 'aluno'); };
  const upAulas = d => { if (!d.objectStoreNames.contains('aulas')) d.createObjectStore('aulas', { keyPath: 'id' }).createIndex('professor', 'professor'); };
  const upDossie = d => { if (!d.objectStoreNames.contains('docs')) d.createObjectStore('docs', { keyPath: 'id' }).createIndex('aluno', 'aluno'); };
  const upMontar = d => { if (!d.objectStoreNames.contains('folhas')) d.createObjectStore('folhas'); };
  const ESP = [
    { col: 'x_docs', db: 'sei-docs', v: 1, st: 'docs', up: upDocs, quem: GESTAO.concat(['financeiro']) },
    { col: 'x_aee_alunos', db: 'sei-aee', v: 3, st: 'alunos', up: upAee, quem: GESTAO.concat(['aee']) },
    { col: 'x_aee_atend', db: 'sei-aee', v: 3, st: 'atend', up: upAee, quem: GESTAO.concat(['aee']) },
    { col: 'x_aee_pei', db: 'sei-aee', v: 3, st: 'pei', up: upAee, quem: GESTAO.concat(['aee']) },
    { col: 'x_aee_parecer', db: 'sei-aee', v: 3, st: 'parecer', up: upAee, quem: GESTAO.concat(['aee']) },
    { col: 'x_aee_docs', db: 'sei-aee', v: 3, st: 'docs', up: upAee, quem: GESTAO.concat(['aee']) },
    { col: 'x_dossie', db: 'sei-dossie', v: 1, st: 'docs', up: upDossie, quem: GESTAO.concat(['financeiro']) },
    { col: 'x_aulas', db: 'sei-aulas', v: 1, st: 'aulas', up: upAulas, quem: EQUIPE },
    { col: 'x_montar', db: 'sei-montar', v: 1, st: 'folhas', up: upMontar, fora: true, quem: EQUIPE }
  ];
  const LS = ['sei-certificados2', 'sei-listao', 'sei-professores', 'sei-classes', 'sei-perfis-prof'];
  const LS_QUEM = EQUIPE;

  /* ---------- IndexedDB genérico ---------- */
  const abertos = {};
  const abrir = e => abertos[e.db] || (abertos[e.db] = new Promise((ok, er) => { const r = indexedDB.open(e.db, e.v); r.onupgradeneeded = () => e.up(r.result); r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); delete abertos[e.db]; }; ok(d); }; r.onerror = () => er(r.error); r.onblocked = () => er(new Error('bloqueado')); }));
  const tx = (e, modo, fn) => abrir(e).then(d => new Promise((ok, er) => { const t = d.transaction(e.st, modo); const o = fn(t.objectStore(e.st)); t.oncomplete = () => ok(o && o.result !== undefined ? o.result : o); t.onerror = () => er(t.error); }));
  async function lerTudo(e) { // [{ id, valor }]
    if (!e.fora) return (await tx(e, 'readonly', s => s.getAll()) || []).map(v => ({ id: String(v.id), valor: v }));
    const out = []; await tx(e, 'readonly', s => { const c = s.openCursor(); c.onsuccess = () => { const k = c.result; if (k) { out.push({ id: String(k.key), valor: k.value }); k.continue(); } }; return null; }); return out;
  }
  const gravarLocal = (e, id, valor) => tx(e, 'readwrite', s => e.fora ? s.put(valor, id) : s.put(valor));
  const apagarLocal = (e, id) => tx(e, 'readwrite', s => s.delete(id));

  /* ---------- marcas do que já foi sincronizado (por coleção) ---------- */
  const hash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return h.toString(36) + ':' + t.length; };
  const marcas = col => { try { return JSON.parse(localStorage.getItem('sei-sync:' + col) || '{}'); } catch (x) { return {}; } };
  const guardarMarcas = (col, m) => { try { localStorage.setItem('sei-sync:' + col, JSON.stringify(m)); } catch (x) {} };
  const idNuvem = id => encodeURIComponent(id).replace(/\./g, '%2E').slice(0, 1400);
  const idLocal = id => decodeURIComponent(id);
  const MAX = 900000; // limite de cada registro na nuvem (≈ 0,9 MB)

  /* ---------- botão da nuvem ---------- */
  const css = `.nb-bt{position:fixed;right:12px;bottom:12px;z-index:40;display:flex;align-items:center;gap:6px;background:#0b2a6b;color:#fff;border:2px solid #ffd21c;border-radius:99px;padding:8px 14px;font:700 13px system-ui,Arial;box-shadow:0 6px 18px rgba(0,0,0,.35);cursor:pointer}
    .nb-bt.off{background:#5b6886;border-color:#c9d6ea}.nb-bt.ok i{color:#7dffb0}.nb-bt i{font-style:normal}
    .nb-av{position:fixed;left:50%;bottom:64px;transform:translateX(-50%);z-index:41;background:#ffd21c;color:#0b2a6b;border-radius:14px;padding:10px 14px;font:700 14px system-ui,Arial;box-shadow:0 6px 18px rgba(0,0,0,.35);display:flex;gap:10px;align-items:center;max-width:92vw}
    .nb-av button{font:800 13px system-ui;background:#0b2a6b;color:#fff;border:0;border-radius:10px;padding:7px 12px;cursor:pointer}
    .nb-fundo{position:fixed;inset:0;z-index:60;background:rgba(3,20,70,.85);display:flex;align-items:center;justify-content:center;padding:16px}
    .nb-cx{background:#fff;border-radius:18px;max-width:460px;width:100%;padding:20px 22px;font:15px/1.5 system-ui,Arial;color:#10213f;max-height:90vh;overflow:auto}
    .nb-cx h2{margin:0 0 8px;color:#0b2a5b;font-size:20px}.nb-cx ol{padding-left:20px;margin:8px 0}.nb-cx li{margin:4px 0}
    .nb-cx .nb-l{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.nb-cx .nb-l button{font:700 14px system-ui;border-radius:10px;padding:9px 14px;cursor:pointer;border:1px solid #cdd8ea;background:#fff;color:#0b2a5b}
    .nb-cx .nb-l button.p{background:#1a73e8;color:#fff;border-color:#1a73e8}.nb-cx small{color:#5b6886}
    @media print{.nb-bt,.nb-av{display:none!important}}`;
  let bt = null, estado = { txt: 'Nuvem desligada', cls: 'off', ic: '☁️' };
  function botao() {
    if (bt || !document.body) return; const st = document.createElement('style'); st.textContent = css; document.head.append(st);
    bt = document.createElement('button'); bt.type = 'button'; bt.className = 'nb-bt no-print'; bt.onclick = painel; document.body.append(bt); pinta();
  }
  function pinta() { if (!bt) return; bt.className = 'nb-bt no-print ' + estado.cls; bt.innerHTML = `<i>${estado.ic}</i>${estado.txt}`; }
  const muda = (txt, cls, ic) => { estado = { txt, cls, ic: ic || '☁️' }; pinta(); };
  function caixa(html) { const f = document.createElement('div'); f.className = 'nb-fundo'; f.innerHTML = `<div class="nb-cx">${html}</div>`; f.onclick = e => { if (e.target === f || e.target.closest('[data-fecha]')) f.remove(); }; document.body.append(f); return f; }
  function painel() {
    if (!CFG) return caixa(`<h2>☁️ Sincronização ainda desligada</h2><p>Por enquanto, o que cada pessoa faz fica salvo <b>só no aparelho dela</b>. Para todos os aparelhos ficarem iguais, a Direção precisa ligar a nuvem (uma vez só):</p>
      <ol><li>Entrar em <b>console.firebase.google.com</b> com a conta da escola.</li><li>Criar o projeto <b>biblioteca-sei</b>.</li><li>Em <b>Authentication</b>, ativar <b>Google</b> e <b>Link por e-mail</b>.</li><li>Em <b>Firestore Database</b>, criar o banco (São Paulo, modo de produção).</li><li>Em <b>Configurações do projeto → Seus apps → Web</b>, copiar o bloco <b>firebaseConfig</b> e enviar para quem cuida do site.</li></ol>
      <p><small>Depois disso, este botão vira <b>☁️ Sincronizado</b> e tudo o que for feito aqui aparece nos outros aparelhos da escola.</small></p><div class="nb-l"><button class="p" data-fecha>Entendi</button></div>`);
    const u = D && D.nuvem && D.nuvem.usuario;
    if (!u) return caixa(`<h2>☁️ Nuvem da escola</h2><p>Entre com a sua conta para sincronizar.</p><div class="nb-l"><button class="p" data-fecha onclick="location.reload()">Entrar</button><button data-fecha>Fechar</button></div>`);
    const f = caixa(`<h2>☁️ ${esc(estado.txt)}</h2><p>Conectado como <b>${esc(u.nome)}</b> <small>(${esc(u.email)} · ${esc(u.perfil)})</small>.</p>
      <p>Tudo o que você faz aqui é enviado para a nuvem sozinho, e o que outras pessoas fazem chega neste aparelho.</p>${ultima ? `<p><small>Última sincronização: ${new Date(ultima).toLocaleString('pt-BR')}</small></p>` : ''}
      <div class="nb-l"><button class="p" id="nb-agora">🔄 Sincronizar agora</button><button id="nb-sair">Sair da conta</button><button data-fecha>Fechar</button></div>`);
    f.querySelector('#nb-agora').onclick = async () => { f.remove(); await ciclo(true); };
    f.querySelector('#nb-sair').onclick = () => { f.remove(); D.nuvem.sair(); };
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let aviso = null;
  function chegou() {
    if (aviso) return; aviso = document.createElement('div'); aviso.className = 'nb-av no-print';
    aviso.innerHTML = '🔔 Chegaram mudanças de outro aparelho. <button>Atualizar</button>';
    aviso.querySelector('button').onclick = () => location.reload(); document.body.append(aviso);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', botao); else botao();
  if (!CFG || !D) return;
  muda('Conectando…', 'off', '⏳');

  /* ---------- sincronização ---------- */
  // registro grande (ex.: PDF de laudo): vai dividido em partes de até 0,9 MB, numa subcoleção "partes"
  const LIMITE = 21000000; // ≈ 15 MB de arquivo
  async function gravarNuvem(col, id, txt, t) {
    const d = db.collection(col).doc(idNuvem(id));
    if (txt.length <= MAX) return d.set({ id, v: txt, t, por: u.email });
    const n = Math.ceil(txt.length / MAX);
    for (let i = 0; i < n; i++) await d.collection('partes').doc(String(i)).set({ v: txt.slice(i * MAX, (i + 1) * MAX), t });
    await d.set({ id, partes: n, t, por: u.email }); // por último: quem recebe só lê depois que todas as partes chegaram
  }
  async function juntarPartes(col, id, r) {
    const d = db.collection(col).doc(idNuvem(id)); const ps = [];
    for (let i = 0; i < r.partes; i++) { const s = await d.collection('partes').doc(String(i)).get(); if (!s.exists || s.data().t !== r.t) throw new Error('parte ' + i + ' ainda não chegou'); ps.push(s.data().v); }
    return ps.join('');
  }
  async function apagarNuvem(col, id, extras) {
    const d = db.collection(col).doc(idNuvem(id));
    try { const s = await d.collection('partes').get(); for (const x of s.docs) await x.ref.delete(); } catch (x) {}
    await d.delete().catch(() => {});
  }
  let db = null, u = null, ultima = 0, rodando = false, parar = [];
  const meus = () => ESP.filter(e => e.quem.includes(u.perfil));
  async function enviarEspelho(e) {
    const m = marcas(e.col), loc = await lerTudo(e), vistos = new Set(); let n = 0;
    for (const { id, valor } of loc) {
      vistos.add(id); const txt = JSON.stringify(valor), h = hash(txt); if (m[id] && m[id].h === h) continue;
      if (txt.length > LIMITE) { console.warn('nuvem: arquivo grande demais (mais de 15 MB), fica só no aparelho', e.col, id); continue; }
      const t = Date.now(); await gravarNuvem(e.col, id, txt, t);
      m[id] = { h, t, p: Math.max(0, Math.ceil(txt.length / MAX) - 1) }; n++;
    }
    for (const id of Object.keys(m)) if (!vistos.has(id)) { await apagarNuvem(e.col, id, m[id].p || 0); delete m[id]; n++; } // apagado neste aparelho
    guardarMarcas(e.col, m); return n;
  }
  async function aplicarEspelho(e, snap) {
    const m = marcas(e.col); let mudou = false, loc = null;
    for (const ch of snap.docChanges()) {
      if (ch.doc.metadata.hasPendingWrites) continue; const r = ch.doc.data(), id = r && r.id ? r.id : idLocal(ch.doc.id);
      if (ch.type === 'removed') { if (m[id]) { await apagarLocal(e, id).catch(() => {}); delete m[id]; mudou = true; } continue; }
      if (m[id] && m[id].t >= r.t) continue; // já temos esta versão (ou mais nova)
      let txt = r.v; if (r.partes) { try { txt = await juntarPartes(e.col, id, r); } catch (x) { console.warn('nuvem: partes', x); continue; } }
      let valor; try { valor = JSON.parse(txt); } catch (x) { continue; }
      if (!loc) loc = new Map((await lerTudo(e)).map(x => [x.id, x.valor]));
      const aqui = loc.get(id);
      if (aqui) { const h = hash(JSON.stringify(aqui)), mexeu = !m[id] || h !== m[id].h, ts = aqui.atualizado || aqui.atualizada || 0;
        if (h === hash(txt)) { m[id] = { h, t: r.t }; continue; } // igual
        if (mexeu && ts > r.t) continue; } // a versão deste aparelho é mais nova: vai ser enviada
      await gravarLocal(e, id, valor); m[id] = { h: hash(txt), t: r.t }; mudou = true;
    }
    guardarMarcas(e.col, m); if (mudou) chegou();
  }
  // listas guardadas no localStorage (certificados, listão, professores…)
  async function enviarLS() {
    const m = marcas('x_ls'); let n = 0;
    for (const k of LS) { let v = null; try { v = localStorage.getItem(k); } catch (x) {} if (v == null) continue; const h = hash(v); if (m[k] && m[k].h === h) continue;
      const t = Date.now(); await db.collection('x_ls').doc(idNuvem(k)).set({ id: k, v, t, por: u.email }); m[k] = { h, t }; n++; }
    guardarMarcas('x_ls', m); return n;
  }
  function aplicarLS(snap) {
    const m = marcas('x_ls'); let mudou = false;
    snap.docChanges().forEach(ch => { if (ch.type === 'removed' || ch.doc.metadata.hasPendingWrites) return; const r = ch.doc.data(); if (!LS.includes(r.id)) return;
      if (m[r.id] && m[r.id].t >= r.t) return; let atual = null; try { atual = localStorage.getItem(r.id); } catch (x) {}
      if (atual != null && m[r.id] && hash(atual) !== m[r.id].h) return; // mexeram aqui e ainda não enviou
      try { localStorage.setItem(r.id, r.v); } catch (x) {} m[r.id] = { h: hash(r.v), t: r.t }; mudou = true; });
    guardarMarcas('x_ls', m); if (mudou) chegou();
  }
  async function ciclo(manual) {
    if (rodando || !u) return; rodando = true; muda('Sincronizando…', '', '🔄'); let erro = null;
    try { for (const e of meus()) await enviarEspelho(e); if (LS_QUEM.includes(u.perfil)) await enviarLS(); ultima = Date.now(); }
    catch (x) { erro = x; console.warn('nuvem espelho', x); }
    rodando = false; muda(erro ? 'Sem conexão · tenta de novo' : 'Sincronizado', erro ? 'off' : 'ok', erro ? '⚠️' : '✓');
    if (manual && erro) alert('Não consegui sincronizar agora. Verifique a internet e tente de novo.');
  }
  function comecar(usuario) {
    u = usuario; parar.forEach(f => f()); parar = [];
    if (!EQUIPE.includes(u.perfil)) { muda('Área das famílias', 'ok', '☁️'); return; }
    db = firebase.firestore();
    // primeiro traz o que está na nuvem; só depois envia o que é deste aparelho
    const primeiros = [];
    const ouvir = (col, fn) => primeiros.push(new Promise(ok => { let um = false; parar.push(db.collection(col).onSnapshot(s => { Promise.resolve(fn(s)).catch(x => console.warn(x)).then(() => { if (!um) { um = true; ok(); } }); }, x => { console.warn('nuvem: sem acesso a', col, x.code); ok(); })); }));
    for (const e of meus()) ouvir(e.col, s => aplicarEspelho(e, s));
    if (LS_QUEM.includes(u.perfil)) ouvir('x_ls', s => aplicarLS(s));
    Promise.all(primeiros).then(() => { ciclo(); clearInterval(comecar.t); comecar.t = setInterval(ciclo, 20000); });
  }
  document.addEventListener('sei-nuvem', ev => comecar(ev.detail));
  document.addEventListener('sei-nuvem-sair', () => { parar.forEach(f => f()); parar = []; clearInterval(comecar.t); u = null; muda('Desconectado', 'off', '☁️'); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') ciclo(); });
  window.seiEspelho = { ciclo, ESP, LS };
})();
