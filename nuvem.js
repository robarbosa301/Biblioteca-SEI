/* Nuvem da Biblioteca SEI (Firebase): login, perfis e sincronização entre aparelhos.
   Só entra em ação quando nuvem-config.js tiver o firebaseConfig. Sem ele, o site continua só no aparelho.
   A página diz quem pode entrar em <body data-nuvem="equipe"> ou <body data-nuvem="familia">. */
(function () {
  'use strict';
  const CFG = window.SEI_FIREBASE, D = window.seiDados; if (!CFG || !D) return;
  const V = 'assets/vendor/firebase/firebase-', VER = '-compat-10.14.1.js';
  const AREA = document.body.dataset.nuvem || 'equipe';
  // quem pode abrir esta página (a Direção abre todas); vazio = toda a equipe. 'livre' = página aberta, sem tela de entrada
  const PERFIS = (document.body.dataset.perfis || '').split(',').map(x => x.trim()).filter(Boolean);
  const CASA = { direcao: 'escola.html', secretaria: 'secretaria.html', coordenacao: 'coordenacao.html', financeiro: 'financeiro.html', professor: 'aulas.html', aee: 'aee.html', familia: 'pais.html', aluno: 'aluno.html' };
  const NOME_P = { direcao: 'Direção', secretaria: 'Secretaria', coordenacao: 'Coordenação', financeiro: 'Financeiro', professor: 'Professor(a)', aee: 'AEE', familia: 'Família', aluno: 'Aluno(a)' };
  const SETORES = [['direcao', '🏛️', 'Direção'], ['coordenacao', '🧭', 'Coordenação'], ['secretaria', '🗂️', 'Secretaria'], ['professor', '👩‍🏫', 'Professores'], ['aee', '🤝', 'AEE'], ['financeiro', '💰', 'Financeiro'], ['familia', '👨‍👩‍👧', 'Família'], ['aluno', '🎒', 'Aluno']];
  const PAGINA = location.pathname.split('/').pop() || 'index.html';
  // setor já marcado: o último escolhido neste aparelho, senão o da própria página
  const setorPadrao = () => localStorage.getItem('sei-setor') || (AREA === 'familia' || AREA === 'aluno' ? AREA : PERFIS[0] || 'direcao');
  const ERRO = c => ({ 'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'Este e-mail ainda não tem senha. Toque em “Primeiro acesso”.', 'auth/invalid-email': 'Digite um e-mail válido.', 'auth/email-already-in-use': 'Este e-mail já tem senha. Use “Entrar” ou “Esqueci a senha”.', 'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.', 'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos e tente de novo.', 'auth/network-request-failed': 'Sem internet. Verifique a conexão.' }[c] || ('Não foi possível: ' + c));
  const EQUIPE = ['direcao', 'secretaria', 'coordenacao', 'professor', 'aee', 'financeiro'], GESTAO = ['direcao', 'secretaria', 'coordenacao'];
  const COLS = ['cronograma', 'pessoas', 'alunos', 'notas', 'frequencia', 'boletins', 'comunicados', 'gastos', 'recibos', 'mensagens'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const carregar = src => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => erro(new Error('não carregou ' + src)); document.head.appendChild(s); });

  /* ---------- tela de entrada ---------- */
  const css = `.nv-fundo[hidden]{display:none}
    .nv-fundo{position:fixed;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;padding:18px;overflow:auto;
      background:radial-gradient(1200px 600px at 15% 10%,#1f6ff0 0,transparent 60%),radial-gradient(900px 500px at 90% 95%,#19b7f0 0,transparent 55%),linear-gradient(160deg,#04185a,#0a2f9a 55%,#0b1f6b);
      font:15px/1.45 Inter,system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#10213f}
    .nv-fundo:before{content:"";position:absolute;inset:0;background:radial-gradient(circle at 1px 1px,rgba(255,255,255,.10) 1px,transparent 1.5px) 0 0/22px 22px;pointer-events:none}
    .nv-caixa{position:relative;display:grid;grid-template-columns:1fr;background:#fff;border-radius:24px;max-width:430px;width:100%;overflow:hidden;box-shadow:0 30px 80px rgba(0,8,40,.55),0 0 0 1px rgba(255,255,255,.15);margin:auto}
    .nv-arte{position:relative;background:linear-gradient(180deg,#012a86,#0446c4 55%,#012a86);aspect-ratio:1024/446;overflow:hidden}
    .nv-arte img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 40%}
    .nv-arte:after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:26px;background:#fff;clip-path:ellipse(70% 100% at 50% 100%)}
    .nv-corpo{padding:6px 26px 22px;text-align:center}
    .nv-corpo h2{margin:2px 0 2px;color:#0b2a6b;font:800 22px/1.2 Poppins,Inter,system-ui,sans-serif}.nv-corpo p{margin:4px 0 10px;color:#4a5b7d}
    .nv-setor-t{text-align:left;font:700 12.5px Inter,system-ui;color:#5a6a8c;text-transform:uppercase;letter-spacing:.6px;margin:6px 2px 6px}
    .nv-setores{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:6px}
    .nv-st{display:flex;flex-direction:column;align-items:center;gap:2px;font:700 11.5px Inter,system-ui;color:#2b3d63;background:#f3f6fd;border:1.5px solid #dfe6f3;border-radius:12px;padding:8px 2px;cursor:pointer;transition:all .15s}
    .nv-st span{font-size:19px;line-height:1.1}.nv-st:hover{border-color:#9db8ec}
    .nv-st.on{background:#0b2a8a;color:#fff;border-color:#0b2a8a;box-shadow:0 4px 12px rgba(11,42,138,.3)}
    .nv-campo{position:relative;margin:10px 0;text-align:left}
    .nv-campo i{position:absolute;left:13px;top:50%;transform:translateY(-50%);font-style:normal;font-size:16px;opacity:.75}
    .nv-campo input{font:inherit;width:100%;box-sizing:border-box;padding:13px 44px 13px 40px;border:1.5px solid #d3ddef;border-radius:14px;background:#f6f9ff;color:#10213f;transition:border-color .15s,box-shadow .15s,background .15s}
    .nv-campo input:focus{outline:none;border-color:#1a5fe0;background:#fff;box-shadow:0 0 0 4px rgba(26,95,224,.15)}
    .nv-olho{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:none;cursor:pointer;font-size:17px;padding:6px;opacity:.7}
    .nv-b{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;box-sizing:border-box;font:700 15.5px Inter,system-ui,Arial;border-radius:14px;padding:13px 14px;margin:10px 0;cursor:pointer;border:1.5px solid #d3ddef;background:#fff;color:#0b2a5b;text-decoration:none;transition:transform .1s,box-shadow .15s}
    .nv-b:hover{box-shadow:0 6px 16px rgba(10,40,120,.15)}.nv-b:active{transform:translateY(1px)}
    .nv-b.g{background:linear-gradient(180deg,#ffe14d,#ffc700);color:#0b2a6b;border-color:#e8b400;box-shadow:0 6px 18px rgba(255,190,0,.35);font-size:16px}
    .nv-b svg{width:20px;height:20px}
    .nv-links{display:flex;justify-content:space-between;gap:8px;margin:2px 2px 0}
    .nv-ou{display:flex;align-items:center;gap:10px;color:#8a97b1;font-size:13px;margin:12px 0 2px}.nv-ou:before,.nv-ou:after{content:"";flex:1;height:1px;background:#e1e8f4}
    .nv-erro{color:#b3261e!important;font-weight:600;background:#fdecea;border-radius:10px;padding:8px 10px}
    .nv-sair{font:700 13.5px Inter,system-ui;background:none;border:0;color:#1a5fe0;cursor:pointer;margin-top:6px;padding:4px}
    .nv-rod{margin-top:14px;font-size:11.5px;color:#8a97b1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    @media (min-width:820px){.nv-caixa{max-width:470px}.nv-corpo{padding:8px 34px 24px}}`;
  let fundo = null;
  function tela(html) { if (!fundo) { const st = document.createElement('style'); st.textContent = css; document.head.append(st); fundo = document.createElement('div'); fundo.className = 'nv-fundo'; document.body.append(fundo); } fundo.hidden = false; fundo.innerHTML = `<div class="nv-caixa"><div class="nv-arte"><img src="assets/portal/login-topo.jpg?v=3" alt="Sistema de Ensino Incentivo"></div><div class="nv-corpo">${html}<div class="nv-rod">Sistema de Ensino Incentivo · São Miguel do Guamá – PA</div></div></div>`; return fundo; }
  const fechar = () => { if (fundo) fundo.hidden = true; };
  function telaEntrar(msg, modo) {
    if (AREA === 'livre') return fechar();
    const novo = modo === 'novo';
    const f = tela(`<h2>${novo ? 'Primeiro acesso' : AREA === 'familia' ? 'Portal da Família' : AREA === 'aluno' ? 'Portal do Aluno' : 'Bem-vindo(a)!'}</h2>
      <p>${novo ? 'Crie a sua senha usando o e-mail que a escola cadastrou.' : AREA === 'familia' || AREA === 'aluno' ? 'Entre com o e-mail que a escola cadastrou para você.' : 'Entre para acessar a Biblioteca Digital SEI.'}</p>
      ${msg ? `<p class="nv-erro">${esc(msg)}</p>` : ''}
      ${novo ? '' : `<div class="nv-setor-t">Sou da…</div><div class="nv-setores">${SETORES.map(([k, ic, n]) => `<button type="button" class="nv-st${k === setorPadrao() ? ' on' : ''}" data-st="${k}"><span>${ic}</span>${n}</button>`).join('')}</div>`}
      <div class="nv-campo"><i>✉️</i><input id="nv-email" type="email" placeholder="Seu e-mail" autocomplete="email" value="${esc(localStorage.getItem('sei-ultimo-email') || '')}"></div>
      <div class="nv-campo"><i>🔒</i><input id="nv-senha" type="password" placeholder="${novo ? 'Crie uma senha (mínimo 6)' : 'Sua senha'}" autocomplete="${novo ? 'new-password' : 'current-password'}"><button type="button" class="nv-olho" data-olho="nv-senha" title="Mostrar a senha">👁️</button></div>
      ${novo ? '<div class="nv-campo"><i>🔒</i><input id="nv-senha2" type="password" placeholder="Repita a senha" autocomplete="new-password"></div>' : ''}
      <button class="nv-b g" id="nv-ok">${novo ? 'Criar minha senha' : 'Entrar'}</button>
      ${novo ? '<button class="nv-sair" id="nv-volta">‹ Já tenho senha</button>' : '<div class="nv-links"><button class="nv-sair" id="nv-novo">Primeiro acesso</button><button class="nv-sair" id="nv-esq">Esqueci a senha</button></div>'}
      <p class="nv-ou">ou</p><button class="nv-b" id="nv-google"><svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Entrar com o Google</button>`);
    f.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { f.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x === b)); localStorage.setItem('sei-setor', b.dataset.st); });
    f.querySelectorAll('[data-olho]').forEach(b => b.onclick = () => { const i = f.querySelector('#' + b.dataset.olho); i.type = i.type === 'password' ? 'text' : 'password'; b.textContent = i.type === 'password' ? '👁️' : '🙈'; });
    const em = () => f.querySelector('#nv-email').value.trim().toLowerCase(), se = () => f.querySelector('#nv-senha').value;
    f.querySelector('#nv-google').onclick = entrarGoogle;
    f.querySelector('#nv-senha').onkeydown = e => { if (e.key === 'Enter') f.querySelector('#nv-ok').click(); };
    const marcarSetor = () => { const on = f.querySelector('.nv-st.on'); if (on) sessionStorage.setItem('sei-setor-ir', on.dataset.st); };
    f.querySelector('#nv-google').addEventListener('click', marcarSetor, true);
    f.querySelector('#nv-ok').onclick = async () => { marcarSetor();
      if (!/^\S+@\S+\.\S+$/.test(em())) return telaEntrar('Digite um e-mail válido.', modo);
      localStorage.setItem('sei-ultimo-email', em());
      try {
        if (novo) { if (se().length < 6) return telaEntrar('A senha precisa ter pelo menos 6 caracteres.', modo); if (se() !== f.querySelector('#nv-senha2').value) return telaEntrar('As duas senhas não são iguais.', modo);
          const r = await auth.createUserWithEmailAndPassword(em(), se()); await r.user.sendEmailVerification({ url: location.href.split('#')[0] }); }
        else await auth.signInWithEmailAndPassword(em(), se());
      } catch (e) { telaEntrar(ERRO(e.code || e.message), modo); }
    };
    if (novo) f.querySelector('#nv-volta').onclick = () => telaEntrar();
    else {
      f.querySelector('#nv-novo').onclick = () => telaEntrar('', 'novo');
      f.querySelector('#nv-esq').onclick = async () => { if (!/^\S+@\S+\.\S+$/.test(em())) return telaEntrar('Digite o seu e-mail e toque de novo em “Esqueci a senha”.');
        try { await auth.sendPasswordResetEmail(em(), { url: location.href.split('#')[0] }); tela(`<h2>📬 Confira seu e-mail</h2><p>Enviamos para <b>${esc(em())}</b> um link para criar uma senha nova.</p><p style="font-size:13px">Não chegou? Veja a caixa de spam ou promoções.</p><button class="nv-b g" id="nv-vt">Voltar para entrar</button>`); fundo.querySelector('#nv-vt').onclick = () => telaEntrar(); }
        catch (e) { telaEntrar(ERRO(e.code || e.message)); } };
    }
  }
  function telaConfirmar(user) {
    tela(`<h2>📬 Confirme o seu e-mail</h2><p>Enviamos um link de confirmação para <b>${esc(user.email)}</b>. Abra o e-mail, toque no link e volte aqui.</p><p style="font-size:13px">Não chegou? Veja a caixa de spam ou promoções.</p>
      <button class="nv-b g" id="nv-ja">✅ Já confirmei</button><button class="nv-b" id="nv-re">✉️ Enviar de novo</button><button class="nv-sair" id="nv-sair">Entrar com outra conta</button>`);
    fundo.querySelector('#nv-ja').onclick = async () => { await user.reload(); if (auth.currentUser && auth.currentUser.emailVerified) { await auth.currentUser.getIdToken(true); aoEntrar(auth.currentUser); } else alert('Ainda não aparece confirmado. Toque no link do e-mail e tente de novo.'); };
    fundo.querySelector('#nv-re').onclick = async () => { try { await user.sendEmailVerification({ url: location.href.split('#')[0] }); alert('Enviado de novo.'); } catch (e) { alert(ERRO(e.code || e.message)); } };
    fundo.querySelector('#nv-sair').onclick = () => auth.signOut();
  }
  async function entrarGoogle() {
    const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
    const app = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    try { if (app) await auth.signInWithRedirect(p); else await auth.signInWithPopup(p); }
    catch (e) { if (/popup/.test(e.code || '')) { try { await auth.signInWithRedirect(p); } catch (e2) { telaEntrar('Não foi possível entrar: ' + (e2.code || e2.message)); } } else if (e.code !== 'auth/cancelled-popup-request') telaEntrar('Não foi possível entrar: ' + (e.code || e.message)); }
  }
  function telaEspera(email) {
    tela(`<h2>⏳ Aguardando liberação</h2><p>A conta <b>${esc(email)}</b> ainda não foi liberada${AREA === 'familia' || AREA === 'aluno' ? ' pela secretaria' : ' pela direção'}.</p><p>Peça para a escola liberar este e-mail e depois toque em <b>Tentar de novo</b>.</p><button class="nv-b g" id="nv-de-novo">↻ Tentar de novo</button><button class="nv-sair" id="nv-sair">Entrar com outra conta</button>`);
    fundo.querySelector('#nv-de-novo').onclick = () => location.reload(); fundo.querySelector('#nv-sair').onclick = () => auth.signOut();
  }

  /* ---------- sincronização ---------- */
  let auth, db, parar = [];
  const ref = (col, id) => db.collection(col).doc(id);
  const limpo = o => JSON.parse(JSON.stringify(o)); // sem undefined / funções
  async function aplicar(col, snap) {
    for (const ch of snap.docChanges()) {
      if (ch.doc.metadata.hasPendingWrites) continue; const id = ch.doc.id;
      if (ch.type === 'removed') { await D.apagar(col, id, { daNuvem: true }); continue; }
      const r = ch.doc.data(); const l = await D.obter(col, id);
      if (!l || (r.atualizado || 0) >= (l.atualizado || 0)) await D.salvar(col, Object.assign(r, { id }), { daNuvem: true });
    }
  }
  async function enviarLocais(u) { // primeira vez neste aparelho: manda o que só existe aqui
    const chave = 'sei-enviado-' + u.email; if (localStorage.getItem(chave)) return;
    const podeEscrever = col => u.perfil === 'direcao' || (GESTAO.includes(u.perfil) && col !== 'usuarios') || (u.perfil === 'professor' && ['notas', 'frequencia', 'boletins'].includes(col)) || (u.perfil === 'financeiro' && ['alunos', 'gastos', 'recibos', 'mensagens'].includes(col));
    for (const col of COLS) { if (!podeEscrever(col)) continue; for (const o of await D.listar(col)) { try { const s = await ref(col, o.id).get(); if (!s.exists || (s.data().atualizado || 0) < (o.atualizado || 0)) await ref(col, o.id).set(limpo(o)); } catch (e) { console.warn('envio', col, e.code); } } }
    localStorage.setItem(chave, '1');
  }
  function ouvir(u) {
    parar.forEach(f => f()); parar = [];
    const erro = col => e => console.warn('nuvem: sem acesso a', col, e.code);
    if (u.perfil === 'familia' || u.perfil === 'aluno') {
      const ids = (u.alunos || []).slice(0, 30);
      if (u.perfil === 'familia') for (const id of ids) { parar.push(db.collection('recibos').where('alunoId', '==', id).onSnapshot(s => aplicar('recibos', s), erro('recibos'))); parar.push(db.collection('mensagens').where('alunoId', '==', id).onSnapshot(s => aplicar('mensagens', s), erro('mensagens'))); } if (ids.length) parar.push(db.collection('alunos').where(firebase.firestore.FieldPath.documentId(), 'in', ids).onSnapshot(s => aplicar('alunos', s), erro('alunos')));
      if (ids.length) parar.push(db.collection('boletins').where(firebase.firestore.FieldPath.documentId(), 'in', ids).onSnapshot(s => aplicar('boletins', s), erro('boletins')));
      parar.push(db.collection('comunicados').onSnapshot(s => aplicar('comunicados', s), erro('comunicados')));
      parar.push(db.collection('cronograma').where('quem', 'array-contains', 'familias').onSnapshot(s => aplicar('cronograma', s), erro('cronograma')));
      return;
    }
    for (const col of COLS) parar.push(db.collection(col).onSnapshot(s => aplicar(col, s), erro(col)));
  }

  // a nuvem recusou (sem permissão): volta este aparelho ao que está na nuvem
  async function negado(e, col, id) {
    if (e.code !== 'permission-denied') throw e;
    try { const s = await ref(col, id).get({ source: 'server' }); if (s.exists) await D.salvar(col, Object.assign(s.data(), { id }), { daNuvem: true }); else await D.apagar(col, id, { daNuvem: true }); } catch (e2) { /* sem acesso nem para ler */ await D.apagar(col, id, { daNuvem: true }); }
    alert('Você não tem permissão para fazer essa mudança. Ela foi desfeita.');
  }
  /* ---------- quem é o usuário ---------- */
  async function perfilDe(user) {
    const email = (user.email || '').toLowerCase(), r = ref('usuarios', email);
    let s = null; try { s = await r.get(); } catch (e) { s = null; }
    if (s && s.exists) return Object.assign({ email }, s.data());
    // a conta dona do projeto (definida só nas regras de segurança) se registra sozinha como Direção
    try { await r.set({ email, nome: user.displayName || 'Direção', perfil: 'direcao', ativo: true, criado: Date.now() }); return { email, nome: user.displayName || 'Direção', perfil: 'direcao', ativo: true }; } catch (e) { return null; }
  }
  async function aoEntrar(user) {
    if (!user) { D.nuvem.usuario = null; parar.forEach(f => f()); parar = []; document.dispatchEvent(new Event('sei-nuvem-sair')); return telaEntrar(); }
    if (!user.emailVerified) return AREA === 'livre' ? fechar() : telaConfirmar(user);
    if (AREA !== 'livre') tela('<h2>⏳ Entrando…</h2><p>Buscando seus dados.</p>');
    const u = await perfilDe(user);
    if (!u || u.ativo === false) return AREA === 'livre' ? fechar() : telaEspera(user.email);
    const ir = sessionStorage.getItem('sei-setor-ir'); sessionStorage.removeItem('sei-setor-ir');
    if (ir && AREA !== 'livre') {
      if (u.perfil !== ir && u.perfil !== 'direcao') { tela(`<h2>🔒 Setor diferente</h2><p>Você escolheu <b>${esc(NOME_P[ir] || ir)}</b>, mas a sua conta é de <b>${esc(NOME_P[u.perfil] || u.perfil)}</b>.</p><a class="nv-b g" href="${CASA[u.perfil] || 'index.html'}">Ir para ${esc(NOME_P[u.perfil] || 'a minha área')}</a><button class="nv-sair" id="nv-sair">Entrar com outra conta</button>`); fundo.querySelector('#nv-sair').onclick = () => auth.signOut(); return; }
      if (CASA[ir] && CASA[ir] !== PAGINA) { tela(`<h2>⏳ Abrindo ${esc(NOME_P[ir])}…</h2>`); location.href = CASA[ir]; return; }
    }
    if (AREA === 'livre' && !EQUIPE.includes(u.perfil)) return fechar();
    const certo = AREA === 'familia' || AREA === 'aluno' ? u.perfil === AREA || u.perfil === 'direcao' : EQUIPE.includes(u.perfil);
    if (!certo) { tela(`<h2>🚪 Área errada</h2><p>Esta conta é de <b>${esc(NOME_P[u.perfil] || 'equipe')}</b>.</p><a class="nv-b g" href="${CASA[u.perfil] || 'escola.html'}">Ir para a minha área</a><button class="nv-sair" id="nv-sair">Sair</button>`); fundo.querySelector('#nv-sair').onclick = () => auth.signOut(); return; }
    if (certo && AREA === 'equipe' && PERFIS.length && u.perfil !== 'direcao' && !PERFIS.includes(u.perfil)) { tela(`<h2>🔒 Área restrita</h2><p>A sua conta é de <b>${esc(NOME_P[u.perfil] || u.perfil)}</b> e não tem acesso a esta área.</p><a class="nv-b g" href="${CASA[u.perfil] || 'index.html'}">Ir para a minha área</a><a class="nv-b" href="index.html">Página inicial</a><button class="nv-sair" id="nv-sair">Sair</button>`); fundo.querySelector('#nv-sair').onclick = () => auth.signOut(); return; }
    D.nuvem.usuario = { email: u.email, nome: u.nome || user.displayName || u.email, perfil: u.perfil, pessoaId: u.pessoaId || '', alunos: u.alunos || [] };
    fechar(); await enviarLocais(D.nuvem.usuario).catch(() => {}); ouvir(D.nuvem.usuario);
    document.dispatchEvent(new CustomEvent('sei-nuvem', { detail: D.nuvem.usuario }));
  }

  /* ---------- partida ---------- */
  D.nuvem = {
    usuario: null, ligada: true,
    enviar: (col, o) => db ? ref(col, o.id).set(limpo(o)).catch(e => negado(e, col, o.id)) : Promise.resolve(),
    mesclar: (col, id, patch) => db ? ref(col, id).set(limpo(patch), { merge: true }).catch(e => negado(e, col, id)) : Promise.resolve(),
    apagar: (col, id) => db ? ref(col, id).delete().catch(e => negado(e, col, id)) : Promise.resolve(),
    sair: () => auth && auth.signOut(),
    // administração de acessos (Direção)
    usuarios: fn => db.collection('usuarios').onSnapshot(s => fn(s.docs.map(d => Object.assign({ email: d.id }, d.data()))), e => console.warn(e.code)),
    salvarUsuario: o => ref('usuarios', o.email.toLowerCase()).set(limpo(Object.assign({}, o, { email: o.email.toLowerCase(), atualizado: Date.now() })), { merge: true }),
    apagarUsuario: email => ref('usuarios', email).delete()
  };
  (async () => {
    if (AREA !== 'livre') tela('<h2>⏳ Conectando…</h2>');
    try { await carregar(V + 'app' + VER); await carregar(V + 'auth' + VER); await carregar(V + 'firestore' + VER); }
    catch (e) { tela(`<h2>📴 Sem conexão</h2><p>Não consegui carregar a nuvem. Verifique a internet e tente de novo.</p><button class="nv-b g" onclick="location.reload()">↻ Tentar de novo</button>`); return; }
    firebase.initializeApp(CFG); auth = firebase.auth(); db = firebase.firestore();
    if (window.SEI_EMULADOR) { auth.useEmulator('http://127.0.0.1:9099'); db.useEmulator('127.0.0.1', 8080); }
    try { await db.enablePersistence({ synchronizeTabs: true }); } catch (e) { /* outro aparelho/navegador sem suporte: segue online */ }
    if (auth.isSignInWithEmailLink(location.href)) {
      let em = localStorage.getItem('sei-email-link'); if (!em) em = prompt('Confirme o seu e-mail para entrar:');
      try { await auth.signInWithEmailLink((em || '').trim().toLowerCase(), location.href); localStorage.removeItem('sei-email-link'); history.replaceState(null, '', location.pathname); } catch (e) { telaEntrar('O link expirou ou já foi usado. Peça um novo.'); }
    }
    auth.getRedirectResult().catch(e => telaEntrar('Não foi possível entrar: ' + (e.code || e.message)));
    auth.onAuthStateChanged(u => aoEntrar(u).catch(e => tela(`<h2>⚠️ Erro</h2><p>${esc(e.message)}</p>`)));
  })();
})();
