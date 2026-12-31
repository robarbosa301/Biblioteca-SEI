/* Documentos da Secretaria e da Coordenação: formulários, lista do que já foi feito e impressão
   no formato da escola. Tudo fica guardado neste aparelho (IndexedDB "sei-docs"). */
(function () {
  'use strict';
  const SETOR = document.body.dataset.setor; // 'secretaria' | 'coordenacao'
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rico = s => window.seiTexto && seiTexto.ehHTML(s);
  const br = s => rico(s) ? `<div class="rt">${seiTexto.limpar(s)}</div>` : esc(s).replace(/\n/g, '<br>');
  const hoje = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
  const fmt = d => (d || '').split('-').reverse().join('/');
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const extenso = d => { if (!d) return ''; const [y, m, dd] = d.split('-'); return `${+dd} de ${MESES[+m - 1]} de ${y}`; };
  const novoId = () => 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const CIDADE = 'São Miguel do Guamá — PA';

  /* ---------- armazenamento ---------- */
  let dbp = null;
  const abrir = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open('sei-docs', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const tx = (modo, fn) => abrir().then(d => new Promise((res, rej) => { const t = d.transaction('docs', modo); const o = fn(t.objectStore('docs')); t.oncomplete = () => res(o && o.result !== undefined ? o.result : o); t.onerror = () => rej(t.error); }));
  const todos = () => tx('readonly', s => s.getAll()).then(l => l || []);
  const gravar = o => { o.atualizado = Date.now(); return tx('readwrite', s => s.put(o)).then(() => o); };
  const apagar = id => tx('readwrite', s => s.delete(id));
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

  /* ---------- turmas e disciplinas (da própria Biblioteca) ---------- */
  // etapas (mesmos cartões da página inicial)
  const ETAPAS = {
    ei: { nome: 'Educação Infantil', simples: '🧸', desc: 'Maternal, Pré I e Pré II', turmas: ['Maternal', 'Pré I', 'Pré II'] },
    f1: { nome: 'Fundamental I', pos: '3.77% 55.4%', turmas: ['1º ano', '2º ano', '3º ano', '4º ano', '5º ano'] },
    f2: { nome: 'Fundamental II', pos: '96.2% 55.4%', turmas: ['6º ano', '7º ano', '8º ano', '9º ano'] },
    em: { nome: 'Ensino Médio', pos: '3.77% 79%', turmas: ['1ª série (Médio)', '2ª série (Médio)'] },
    cv: { nome: 'Convênio', pos: '96.2% 79%', turmas: ['3ª série (Convênio)'] },
    pv: { nome: 'Pré-vestibular', pos: '50% 95.5%', largo: true, turmas: ['Pré-vestibular'] }
  };
  // Secretaria dividida por segmento
  const SEGS = {
    ei: { nome: 'Educação Infantil', icone: '🧸', desc: 'Maternal, Pré I e Pré II', turmas: ['Maternal', 'Pré I', 'Pré II'] },
    ai: { nome: 'Anos Iniciais', icone: '✏️', desc: '1º ao 5º ano', turmas: ['1º ano', '2º ano', '3º ano', '4º ano', '5º ano'] },
    ef: { nome: 'Ensino Fundamental', icone: '📘', desc: '6º ao 9º ano', turmas: ['6º ano', '7º ano', '8º ano', '9º ano'] },
    em: { nome: 'Ensino Médio', icone: '🔬', desc: '1ª e 2ª série e Convênio (3ª série)', turmas: ['1ª série (Médio)', '2ª série (Médio)', '3ª série (Convênio)'] },
    pv: { nome: 'Pré-vestibular', icone: '🎓', desc: 'Turmas do pré-vestibular', turmas: ['Pré-vestibular'] }
  };
  // Coordenação dividida em 4 segmentos
  if (SETOR === 'coordenacao') {
    for (const k of Object.keys(SEGS)) delete SEGS[k];
    Object.assign(SEGS, {
      ei: { nome: 'Educação Infantil', icone: '🧸', desc: 'Maternal, Pré I e Pré II', turmas: ['Maternal', 'Pré I', 'Pré II'] },
      ef: { nome: 'Ensino Fundamental', icone: '📘', desc: '1º ao 9º ano', turmas: ['1º ano', '2º ano', '3º ano', '4º ano', '5º ano', '6º ano', '7º ano', '8º ano', '9º ano'] },
      em: { nome: 'Ensino Médio', icone: '🔬', desc: '1ª e 2ª série e Convênio (3ª série)', turmas: ['1ª série (Médio)', '2ª série (Médio)', '3ª série (Convênio)'] },
      pv: { nome: 'Pré-vestibular', icone: '🎓', desc: 'Turmas do pré-vestibular', turmas: ['Pré-vestibular'] } });
  }
  // Secretaria: bloco próprio da equipe (folha de ponto), fora dos segmentos de alunos
  const SO_EQUIPE = ['frequencia', 'equipe'];
  if (SETOR === 'secretaria') SEGS.rh = { nome: 'Folha de ponto', icone: '🕘', desc: 'Entrada e saída da equipe', turmas: [] };
  const TEM_SEG = SETOR === 'secretaria' || SETOR === 'coordenacao';
  let seg = null, segDoc = null;
  // Financeiro: o que a escola recebe (alunos), o que paga (equipe) e aluguel de salas
  const GRUPOS = { rec: { nome: 'Recebimentos', icone: '💵', desc: 'Alunos e responsáveis — o que a escola recebe: matrícula, mensalidades, recibos e declarações' },
    pag: { nome: 'Pagamentos', icone: '💸', desc: 'Equipe do Incentivo — o que a escola paga: salários, vales, recibos e frequência', subs: { prof: { nome: 'Professores', icone: '👩‍🏫', desc: 'Corpo docente' }, gest: { nome: 'Equipe de gestão', icone: '🧑‍💼', desc: 'Direção, coordenação, secretaria e apoio' } } },
    alug: { nome: 'Aluguel de salas', icone: '🏢', desc: 'Locação de salas da escola — contrato e recibos de aluguel' } };
  let fg = null, fs = null;
  const nomeGrupo = d => d && d.grupo && GRUPOS[d.grupo] ? (d.sub && GRUPOS.pag.subs[d.sub] ? GRUPOS.pag.nome + ' · ' + GRUPOS.pag.subs[d.sub].nome : GRUPOS[d.grupo].nome) : '';
  const turmasAtuais = () => (edit && edit.seg && SEGS[edit.seg]) ? SEGS[edit.seg].turmas : etapa ? ETAPAS[etapa].turmas : TURMAS;
  const doSeg = d => (!TEM_SEG || !seg || d.seg === seg || (SETOR === 'coordenacao' && !d.seg && (!d.turma || SEGS[seg].turmas.includes(d.turma)))) && (SETOR !== 'financeiro' || ((!fg || d.grupo === fg) && (!fs || d.sub === fs)));
  const etapaDe = t => Object.keys(ETAPAS).find(k => ETAPAS[k].turmas.includes(t));
  let etapa = null;
  const TURMAS = ['Maternal', 'Pré I', 'Pré II', '1º ano', '2º ano', '3º ano', '4º ano', '5º ano', '6º ano', '7º ano', '8º ano', '9º ano', '1ª série (Médio)', '2ª série (Médio)', '3ª série (Convênio)', 'Pré-vestibular'];
  let mol = null;
  const CAMPOS_EI = ['O eu, o outro e o nós', 'Corpo, gestos e movimentos', 'Traços, sons, cores e formas', 'Escuta, fala, pensamento e imaginação', 'Espaços, tempos, quantidades, relações e transformações'];
  async function disciplinas(turma) {
    if (['Maternal', 'Pré I', 'Pré II'].includes(turma)) return CAMPOS_EI;
    if (!mol) { try { mol = await (await fetch('assets/montar/molduras.json?v=10')).json(); } catch (e) { mol = {}; } }
    const A = window.seiAulas; const alvo = (turma || '').replace(/ \(.*\)$/, '');
    return [...new Set(Object.keys(mol).map(s => A.info(s)).filter(i => i.turma === alvo || (alvo === 'Pré-vestibular' && i.turma === 'Pré-vestibular')).map(i => i.disciplina))].sort((a, b) => a.localeCompare(b, 'pt'));
  }

  /* ---------- campos ---------- */
  const v = id => ($('#' + id) || {}).value || '';
  const lab = (r, h, full) => `<label class="${full ? 'full' : ''}"><span>${r}</span>${h}</label>`;
  const inp = (id, val, ph, type) => `<input id="${id}" type="${type || 'text'}" value="${esc(val || '')}" placeholder="${esc(ph || '')}">`;
  const txt = (id, val, ph, rows) => `<textarea id="${id}" rows="${rows || 5}" placeholder="${esc(ph || '')}">${esc(val || '')}</textarea>`;
  const sel = (id, val, ops) => `<select id="${id}">${ops.map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  const ler = ids => Object.fromEntries(ids.map(i => [i, v(i).trim()]));

  /* ---------- foto do aluno (3x4, guardada no próprio documento) ---------- */
  const fotoCampo = d => `<div class="foto-campo"><div class="foto-prev" id="fotoPrev">${d.foto ? `<img src="${d.foto}" alt="Foto do aluno">` : '<span>📷<br>Sem foto</span>'}</div>
    <div class="foto-ac"><label class="b main">📷 Escolher ou tirar foto<input type="file" id="fotoArq" accept="image/*" hidden></label><button type="button" class="b ghost" id="fotoTira"${d.foto ? '' : ' hidden'}>Tirar a foto</button><p class="dica">Use uma foto de rosto, como a de carteirinha. Ela é cortada sozinha no formato 3×4 e fica guardada neste aparelho.</p></div></div>`;
  function ligaFoto(d) {
    const arq = $('#fotoArq'); if (!arq) return;
    const mostra = () => { $('#fotoPrev').innerHTML = d.foto ? `<img src="${d.foto}" alt="Foto do aluno">` : '<span>📷<br>Sem foto</span>'; $('#fotoTira').hidden = !d.foto; };
    arq.onchange = () => { const f = arq.files[0]; if (!f) return; const im = new Image(); im.onload = () => { const W = 360, H = 480, r = Math.max(W / im.width, H / im.height); const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); const w = im.width * r, h = im.height * r; x.drawImage(im, (W - w) / 2, (H - h) / 2.6, w, h); d.foto = c.toDataURL('image/jpeg', .85); URL.revokeObjectURL(im.src); mostra(); }; im.src = URL.createObjectURL(f); arq.value = ''; };
    $('#fotoTira').onclick = () => { d.foto = ''; mostra(); };
  }
  // a foto da carteirinha do mesmo aluno aparece no boletim
  const fotoDe = d => d.foto || ((lista.find(x => x.tipo === 'carteirinha' && x.foto && normal(x.aluno) === normal(d.aluno)) || {}).foto) || '';

  /* ---------- tipos de documento ---------- */
  const proxNum = (l, tipo, ano) => 1 + l.filter(d => d.tipo === tipo && (d.data || '').startsWith(ano)).reduce((m, d) => Math.max(m, +d.numero || 0), 0);
  const TIPOS = {
    memorando: {
      nome: 'Memorando', icone: '📨', desc: 'Comunicação interna, numerada', setores: ['secretaria'],
      titulo: d => `Memorando nº ${d.numero}/${(d.data || '').slice(0, 4)} — ${d.assunto || ''}`,
      novo: l => ({ data: hoje(), numero: proxNum(l, 'memorando', hoje().slice(0, 4)) }),
      form: d => `<div class="g3">${lab('Número', inp('numero', d.numero, '', 'number'))}${lab('Data', inp('data', d.data, '', 'date'))}${lab('De', inp('de', d.de, 'Ex.: Secretaria'))}</div>
        <div class="g2">${lab('Para', inp('para', d.para, 'Ex.: Professores do Ensino Médio'))}${lab('Assunto', inp('assunto', d.assunto))}</div>
        ${lab('Texto', txt('texto', d.texto, 'Escreva a mensagem', 9), 1)}<div class="g2">${lab('Quem assina', inp('assinante', d.assinante))}${lab('Cargo', inp('cargo', d.cargo, 'Ex.: Secretária Escolar'))}</div>`,
      campos: ['numero', 'data', 'de', 'para', 'assunto', 'texto', 'assinante', 'cargo'],
      doc: d => `${cab('MEMORANDO')}<p class="doc-num"><b>Memorando nº ${esc(d.numero)}/${esc((d.data || '').slice(0, 4))}</b><span>${CIDADE.split(' —')[0]}, ${extenso(d.data)}.</span></p>
        <table class="doc-id"><tr><th>De</th><td>${esc(d.de)}</td></tr><tr><th>Para</th><td>${esc(d.para)}</td></tr><tr><th>Assunto</th><td>${esc(d.assunto)}</td></tr></table>
        <div class="doc-corpo">${br(d.texto)}</div>${assina(d.assinante, d.cargo)}`
    },
    oficio: {
      nome: 'Ofício', icone: '📜', desc: 'Para órgãos e instituições, numerado', setores: ['secretaria'],
      titulo: d => `Ofício nº ${d.numero}/${(d.data || '').slice(0, 4)} — ${d.assunto || ''}`,
      novo: l => ({ data: hoje(), numero: proxNum(l, 'oficio', hoje().slice(0, 4)), fecho: 'Atenciosamente,' }),
      form: d => `<div class="g2">${lab('Número', inp('numero', d.numero, '', 'number'))}${lab('Data', inp('data', d.data, '', 'date'))}</div>
        ${lab('Destinatário (nome, cargo e órgão)', txt('dest', d.dest, 'Ex.: Ao Senhor Fulano de Tal\nSecretário Municipal de Educação\nSão Miguel do Guamá — PA', 3), 1)}
        ${lab('Assunto', inp('assunto', d.assunto), 1)}${lab('Texto', txt('texto', d.texto, 'Prezado(a) Senhor(a),', 9), 1)}
        <div class="g3">${lab('Fecho', inp('fecho', d.fecho))}${lab('Quem assina', inp('assinante', d.assinante))}${lab('Cargo', inp('cargo', d.cargo, 'Ex.: Diretora'))}</div>`,
      campos: ['numero', 'data', 'dest', 'assunto', 'texto', 'fecho', 'assinante', 'cargo'],
      doc: d => `${cab('OFÍCIO')}<p class="doc-num"><b>Ofício nº ${esc(d.numero)}/${esc((d.data || '').slice(0, 4))}</b><span>${CIDADE.split(' —')[0]}, ${extenso(d.data)}.</span></p>
        <div class="doc-dest">${br(d.dest)}</div><p><b>Assunto:</b> ${esc(d.assunto)}</p><div class="doc-corpo">${br(d.texto)}</div><p>${esc(d.fecho)}</p>${assina(d.assinante, d.cargo)}`
    },
    aviso: {
      nome: 'Aviso / Comunicado', icone: '📢', desc: 'Para pais, alunos ou professores', setores: ['avisos'],
      titulo: d => d.titulo || 'Aviso',
      novo: () => ({ data: hoje(), publico: 'Senhores pais e responsáveis' }),
      form: d => `<div class="g2">${lab('Título', inp('titulo', d.titulo, 'Ex.: Reunião de pais'))}${lab('Data', inp('data', d.data, '', 'date'))}</div>
        ${lab('Para', sel('publico', d.publico, ['Senhores pais e responsáveis', 'Alunos', 'Professores', 'Comunidade escolar', 'Funcionários']), 1)}
        ${lab('Mensagem', txt('texto', d.texto, '', 9), 1)}<div class="g2">${lab('Quem assina', inp('assinante', d.assinante, 'Ex.: A Direção'))}${lab('Cópias por folha', sel('copias', d.copias || '1', ['1', '2']))}</div>`,
      campos: ['titulo', 'data', 'publico', 'texto', 'assinante', 'copias'],
      doc: d => { const um = `<div class="doc-aviso">${cab('COMUNICADO')}<h2>${esc(d.titulo)}</h2><p class="doc-para">${esc(d.publico)},</p><div class="doc-corpo grande">${br(d.texto)}</div><p class="doc-fim">${CIDADE.split(' —')[0]}, ${extenso(d.data)}.<br><b>${esc(d.assinante)}</b></p></div>`; return d.copias === '2' ? `<div class="doc-2">${um}<hr class="doc-corte">${um}</div>` : um; }
    },
    calendario: {
      nome: 'Calendário pedagógico', icone: '🗓️', desc: 'Por bimestre, trimestre, semestre ou ano: dias letivos, feriados e eventos', setores: ['calendario', 'coordenacao'],
      titulo: d => `Calendário pedagógico ${/(bimestre|trimestre|semestre)$/.test(d.semestre || '') ? d.semestre + ' ' : /^Completo/.test(d.semestre || '') ? 'completo ' : /bimestres/.test(d.semestre || '') ? '— bimestres ' : /trimestres/.test(d.semestre || '') ? '— trimestres ' : 'geral '}${d.ano || ''}`,
      novo: () => { const y = new Date().getFullYear(); return { ano: String(y), semestre: '1º semestre', inicio: y + '-02-03', fim: y + '-12-12', eventos: [] }; },
      form: d => `<div class="g2">${lab('Ano', inp('ano', d.ano))}${lab('Período', sel('semestre', d.semestre === 'Ano inteiro' ? PER_CAL[2] : d.semestre || PER_CAL[3], PER_CAL))}</div><div class="g2">${lab('Início das aulas', inp('inicio', d.inicio, '', 'date'))}${lab('Fim das aulas', inp('fim', d.fim, '', 'date'))}</div>
        <h4>Datas do ano</h4><div class="ev-leg">${TIPOS_EV.map(t => `<span><i style="background:${COR_EV[t]}"></i>${t}</span>`).join('')}</div>
        <p class="dica">Cada data tem: o dia (e, se durar mais de um dia, até quando), o <b>tipo</b> — que define a cor no calendário — e a descrição que aparece embaixo do mês.</p>
        <div id="evs">${(d.eventos || []).map(linhaEv).join('')}</div><div class="acoes"><button type="button" class="b main" id="maisEv">➕ Adicionar data</button><button type="button" class="b" id="feriados">🇧🇷 Pôr os feriados do ano</button><button type="button" class="b ghost" id="ordenaEv">↕ Pôr em ordem</button></div>
        <h4>Bimestres, trimestres e semestres</h4><p class="dica">O site divide o ano letivo sozinho: semestres de janeiro a junho e de julho a dezembro; bimestres e trimestres com a mesma quantidade de dias de aula. Se a escola usar outras datas, ajuste aqui.</p>
        <div class="dv-g" id="divs">${tabDivs(d)}</div><div class="acoes"><button type="button" class="b" id="divAuto">↻ Dividir automaticamente de novo</button></div>
        <p class="dica">Dias letivos: contados de segunda a sexta entre o início e o fim, tirando feriados, pontos facultativos e recessos. Marque “Letivo (sábado)” para sábados letivos. Cada mês mostra os seus dias letivos e as datas embaixo.</p>`,
      campos: ['ano', 'semestre', 'inicio', 'fim'],
      extra: d => { const dv = {}; document.querySelectorAll('.dv').forEach(i => { const t = i.dataset.t; dv[t] = dv[t] || Array.from({ length: NDIV[t] }, () => ['', '']); dv[t][+i.dataset.i][+i.dataset.p] = i.value; }); d.divisoes = dv; d.eventos = [...document.querySelectorAll('.ev')].map(r => ({ de: r.querySelector('.ev-de').value, ate: r.querySelector('.ev-ate').value, tipo: r.querySelector('.ev-tipo').value, desc: r.querySelector('.ev-desc').value.trim() })).filter(e => e.de); },
      depois: () => { const pinta = () => document.querySelectorAll('.ev').forEach(r => { r.style.borderLeftColor = COR_EV[r.querySelector('.ev-tipo').value] || '#ccc'; }); pinta();
        const lerEv = () => [...document.querySelectorAll('.ev')].map(r => ({ de: r.querySelector('.ev-de').value, ate: r.querySelector('.ev-ate').value, tipo: r.querySelector('.ev-tipo').value, desc: r.querySelector('.ev-desc').value.trim() }));
        $('#maisEv').onclick = () => { $('#evs').insertAdjacentHTML('beforeend', linhaEv({ tipo: 'Evento' })); pinta(); const u = [...document.querySelectorAll('.ev-de')].pop(); u && u.focus(); };
        $('#evs').onclick = e => { if (e.target.matches('.ev-x')) e.target.closest('.ev').remove(); }; $('#evs').onchange = pinta;
        $('#ordenaEv').onclick = () => { const l = lerEv().filter(e => e.de).sort((a, b) => a.de.localeCompare(b.de)); $('#evs').innerHTML = l.map(linhaEv).join(''); pinta(); };
        $('#divAuto').onclick = () => { const tmp = { inicio: v('inicio'), fim: v('fim'), eventos: lerEv().filter(e => e.de) }; if (!tmp.inicio || !tmp.fim) return alert('Preencha o início e o fim das aulas.'); $('#divs').innerHTML = tabDivs(tmp); };
        $('#feriados').onclick = () => { const y = +v('ano') || new Date().getFullYear(); const tem = new Set(lerEv().map(e => e.de)); const novos = feriadosDe(y).filter(e => !tem.has(e.de));
          if (!novos.length) return alert('Os feriados de ' + y + ' já estão na lista.'); $('#evs').insertAdjacentHTML('beforeend', novos.map(linhaEv).join('')); $('#ordenaEv').click(); alert(novos.length + ' feriado(s) de ' + y + ' colocados. Confira e ajuste se a escola tiver outra programação.'); }; },
      // arte das folhas (mascote e placa), mais alegre que os documentos de secretaria
      arte: d => { const per = perDe(d); const sem = per ? per.rot : /bimestres/.test(d.semestre || '') ? 'Bimestres' : /trimestres/.test(d.semestre || '') ? 'Trimestres' : 'Ano letivo'; const nl = per ? letivos(d, null, per.faixa) : letivos(d); return { estilo: 'folha', titulo: 'Calendário Pedagógico', curto: `Calendário Pedagógico — ${sem} ${d.ano || ''}`, placa: { grande: d.ano || '', linhas: sem === 'Ano letivo' ? [/^Completo/.test(d.semestre || '') ? 'COMPLETO' : 'VISÃO GERAL', 'ANO LETIVO'] : [sem.toUpperCase(), per ? fmt(per.faixa[0]).slice(0, 5) + ' a ' + fmt(per.faixa[1]).slice(0, 5) : 'ANO LETIVO'] }, campos: [['Para', 'Alunos, famílias e professores'], ['Atualizado em', fmt(new Date(d.atualizado || Date.now()).toISOString().slice(0, 10))]] }; },
      doc: d => docCalendario(d)
    },
    boletim: {
      nome: 'Boletim', icone: '📊', desc: 'Notas das 4 avaliações e recuperações', setores: ['secretaria'],
      titulo: d => `Boletim — ${d.aluno || ''} (${d.turma || ''})`,
      novo: () => ({ ano: String(new Date().getFullYear()), turma: '6º ano', notas: {} }),
      form: d => `<div class="g3">${lab('Aluno(a)', inp('aluno', d.aluno))}${lab('Turma', sel('turma', d.turma, turmasAtuais()))}${lab('Letra / turno', inp('classe', d.classe, 'A, B, Manhã'))}</div>
        <div class="g3">${lab('Ano', inp('ano', d.ano))}${lab('Média para aprovação', inp('minima', d.minima || '7,0'))}${lab('Data de emissão', inp('data', d.data || hoje(), '', 'date'))}</div>
        <h4>Foto do aluno</h4>${fotoCampo(d)}<h4>Notas</h4><div class="bol-puxa"><button type="button" class="b" id="bolPuxa">↻ Puxar notas e faltas da caderneta</button><small id="bolPuxaMsg">As notas e faltas lançadas na Gestão Escolar (Diário) entram sozinhas ao escolher o aluno. Tudo continua editável.</small></div><div class="tab"><table class="notas" id="notas"></table></div>${lab('Observações', txt('obs', d.obs, '', 2), 1)}`,
      campos: ['aluno', 'turma', 'classe', 'ano', 'minima', 'data', 'obs'],
      depois: async d => { ligaFoto(d); const montar = async () => { const ds = await disciplinas(v('turma')); const n = d.notas || {}; $('#notas').innerHTML = `<thead><tr><th>Disciplina</th>${COLS.map(c => `<th>${c[1]}</th>`).join('')}<th>Média</th><th>Faltas</th></tr></thead><tbody>${ds.map(x => `<tr data-d="${esc(x)}"><td>${esc(x)}</td>${COLS.map(c => `<td><input class="nt" data-c="${c[0]}" inputmode="decimal" value="${esc((n[x] || {})[c[0]] || '')}"></td>`).join('')}<td class="md">${esc(media(n[x]))}</td><td><input class="nt" data-c="faltas" inputmode="numeric" value="${esc((n[x] || {}).faltas || '')}"></td></tr>`).join('')}</tbody>`; }; await montar();
        // alunos da turma (do cadastro) para escolher o nome e puxar o que foi lançado no Diário
        const listaAl = async () => { let al = []; try { al = window.seiDados ? (await window.seiDados.listar('alunos')).filter(a => a.turma === v('turma')).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')) : []; } catch (e) {} let dl = document.getElementById('bolAlunos'); if (!dl) { dl = document.createElement('datalist'); dl.id = 'bolAlunos'; document.body.append(dl); } dl.innerHTML = al.map(a => `<option value="${esc(a.nome)}">`).join(''); $('#aluno').setAttribute('list', 'bolAlunos'); };
        const puxar = async (sobrescrever) => { const r = await notasDaCaderneta(v('aluno'), v('turma'), v('ano')); const m = $('#bolPuxaMsg');
          if (!r) { if (sobrescrever) m.textContent = v('aluno') ? 'Não achei este aluno no cadastro da turma (Gestão Escolar) deste aparelho.' : 'Escreva ou escolha o nome do aluno primeiro.'; return; }
          let n = 0; document.querySelectorAll('#notas tbody tr').forEach(tr => { const x = r.porDisc(tr.dataset.d); if (!x) return; tr.querySelectorAll('.nt').forEach(i => { const val = x[i.dataset.c]; if (val === undefined || val === '') return; if (!sobrescrever && i.value.trim()) return; i.value = String(val).replace('.', ','); n++; }); tr.querySelector('.md').textContent = media(lerLinha(tr)); });
          m.textContent = n ? `✓ ${n} nota(s)/falta(s) puxada(s) da caderneta de ${r.nome}. Confira e ajuste se precisar.` : `Nada lançado ainda para ${r.nome} em ${v('ano')}.`; };
        await listaAl(); if (!Object.keys(d.notas || {}).length) await puxar(false);
        $('#turma').onchange = async () => { d.notas = lerNotas(); await montar(); await listaAl(); await puxar(false); };
        $('#aluno').onchange = () => puxar(false); $('#ano').onchange = () => puxar(false); $('#bolPuxa').onclick = () => puxar(true);
        $('#notas').oninput = e => { const tr = e.target.closest('tr'); if (tr) tr.querySelector('.md').textContent = media(lerLinha(tr)); }; },
      extra: d => { d.notas = lerNotas(); },
      doc: d => docBoletim(d)
    },
    horario: {
      nome: 'Horário de aula', icone: '🕒', desc: 'Grade semanal de cada turma', setores: ['coordenacao', 'horarios'],
      titulo: d => `Horário — ${d.turma || ''}${d.classe ? ' ' + d.classe : ''}${d.turno ? ' (' + d.turno + ')' : ''}`,
      novo: () => ({ turma: '6º ano', turno: 'Manhã', dias: 'Segunda a sexta', aulas: [['07:00', '07:50'], ['07:50', '08:40'], ['08:40', '09:30'], ['INTERVALO', ''], ['09:50', '10:40'], ['10:40', '11:30']], grade: {} }),
      form: d => `<div class="g3">${lab('Turma', sel('turma', d.turma, turmasAtuais()))}${lab('Letra', inp('classe', d.classe, 'A, B…'))}${lab('Turno', inp('turno', d.turno, 'Manhã, Tarde, Noite'))}</div>
        <div class="g3">${lab('Dias', sel('dias', d.dias, ['Segunda a sexta', 'Segunda a sábado']))}${lab('Válido a partir de', inp('data', d.data || hoje(), '', 'date'))}${lab('Estilo das aulas', `<select id="estiloCel">${[['P', 'Post-it colorido (padrão)'], ['A', 'Escuro com moldura dourada (cor de cada disciplina)'], ['D', 'Arte da disciplina (como nas folhas)'], ['B', 'B — na cor da disciplina'], ['C', 'C — cartão com aba colorida']].map(([k, t]) => `<option value="${k}" ${(d.estiloCel || 'P') === k ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}</div>
        <p class="dica">Em cada horário, escolha a disciplina e o professor. Para o intervalo, escreva <b>INTERVALO</b> no início. O site avisa quando o professor não pode naquele dia e turno, ou já está em outra turma no mesmo horário.</p><div id="alertas" class="alertas"></div><datalist id="profsDL"></datalist>
        <div class="tab"><table class="grade" id="grade"></table></div><button type="button" class="b" id="maisAula">➕ Mais um horário</button>`,
      campos: ['turma', 'classe', 'turno', 'dias', 'data', 'estiloCel'],
      depois: async d => { const montar = async () => { const ds = await disciplinas(v('turma')); const dias = DIAS(v('dias')); const g = d.grade || {};
          $('#grade').innerHTML = `<thead><tr><th>Horário</th>${dias.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${(d.aulas || []).map((a, i) => { const iv = /^interv/i.test(a[0]); return `<tr><td class="hr"><input class="hi" value="${esc(a[0])}"> <input class="hf" value="${esc(a[1])}" ${iv ? 'hidden' : ''}></td>${iv ? `<td colspan="${dias.length}" class="iv">INTERVALO</td>` : dias.map(x => { const c = (g[i + '|' + x] || {}); return `<td><select class="gd" data-k="${i}|${x}"><option value="">—</option>${ds.map(s => `<option ${c.d === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select><input class="gp" data-k="${i}|${x}" list="profsDL" placeholder="Professor(a)" value="${esc(c.p || '')}"><span class="alerta-c" data-k="${i}|${x}"></span></td>`; }).join('')}</tr>`; }).join('')}</tbody>`; };
        const montar0 = montar; const montarC = async () => { await montar0(); await ligaChecagem(d); };
        await montarC(); const guarda = () => { d.aulas = [...document.querySelectorAll('#grade tbody tr')].map(r => [r.querySelector('.hi').value, r.querySelector('.hf').value]); d.grade = lerGrade(); };
        $('#turma').onchange = $('#dias').onchange = async () => { guarda(); await montarC(); };
        $('#grade').onchange = async e => { if (e.target.matches('.hi')) { guarda(); await montarC(); } else if (e.target.matches('.hf')) { guarda(); checaForm(d); } else if (e.target.matches('.gd')) { sugere(d, e.target.dataset.k); checaForm(d); } };
        $('#grade').oninput = e => { if (e.target.matches('.gp')) checaForm(d); };
        $('#classe').oninput = $('#turno').oninput = () => checaForm(d);
        $('#maisAula').onclick = async () => { guarda(); d.aulas.push(['', '']); await montarC(); }; },
      extra: d => { d.aulas = [...document.querySelectorAll('#grade tbody tr')].map(r => [r.querySelector('.hi').value.trim(), r.querySelector('.hf').value.trim()]).filter(a => a[0] || a[1]); d.grade = lerGrade(); },
      doc: d => docHorario(d)
    },
    ata: {
      nome: 'Ata de reunião', icone: '📝', desc: 'Reuniões pedagógicas, de pais, conselho', setores: ['coordenacao'],
      titulo: d => `Ata — ${d.tipoR || 'Reunião'} (${fmt(d.data)})`,
      novo: () => ({ data: hoje(), tipoR: 'Reunião pedagógica', local: 'Sala dos professores' }),
      form: d => `<div class="g3">${lab('Tipo de reunião', sel('tipoR', d.tipoR, ['Reunião pedagógica', 'Reunião de pais e responsáveis', 'Conselho de classe', 'Reunião administrativa', 'Planejamento']))}${lab('Data', inp('data', d.data, '', 'date'))}${lab('Horário', inp('hora', d.hora, '', 'time'))}</div>
        ${lab('Local', inp('local', d.local), 1)}${lab('Pauta', txt('pauta', d.pauta, '1. …\n2. …', 4), 1)}${lab('Participantes', txt('part', d.part, 'Nomes (um por linha)', 4), 1)}
        ${lab('O que foi discutido e decidido', txt('texto', d.texto, '', 9), 1)}<div class="g2">${lab('Quem redigiu (secretário/a da reunião)', inp('assinante', d.assinante))}${lab('Quem presidiu', inp('presidente', d.presidente))}</div>`,
      campos: ['tipoR', 'data', 'hora', 'local', 'pauta', 'part', 'texto', 'assinante', 'presidente'],
      doc: d => `${cab('ATA DE REUNIÃO')}<table class="doc-id"><tr><th>Reunião</th><td>${esc(d.tipoR)}</td></tr><tr><th>Data e horário</th><td>${fmt(d.data)}${d.hora ? ' às ' + esc(d.hora) : ''}</td></tr><tr><th>Local</th><td>${esc(d.local)}</td></tr></table>
        ${bloco('Pauta', d.pauta)}${bloco('Participantes', d.part)}${bloco('Registro da reunião', d.texto, true)}
        <p class="doc-fim">Nada mais havendo a tratar, eu, ${esc(d.assinante || '____________________')}, lavrei a presente ata, que vai assinada por mim e pelos presentes.</p>
        <div class="doc-ass"><div><span></span>${esc(d.assinante || 'Secretário(a) da reunião')}</div><div><span></span>${esc(d.presidente || 'Presidente da reunião')}</div></div>`
    },
    ocorrencia: {
      nome: 'Registro de ocorrência', icone: '⚠️', desc: 'Fatos com alunos, providências e ciência', setores: ['coordenacao'],
      titulo: d => `Ocorrência — ${d.aluno || ''} (${fmt(d.data)})`,
      novo: () => ({ data: hoje(), turma: '6º ano' }),
      form: d => `<div class="g3">${lab('Aluno(a)', inp('aluno', d.aluno))}${lab('Turma', sel('turma', d.turma, turmasAtuais()))}${lab('Letra / turno', inp('classe', d.classe))}</div>
        <div class="g3">${lab('Data', inp('data', d.data, '', 'date'))}${lab('Horário', inp('hora', d.hora, '', 'time'))}${lab('Registrado por', inp('quem', d.quem))}</div>
        ${lab('O que aconteceu', txt('texto', d.texto, '', 7), 1)}${lab('Providências tomadas', txt('prov', d.prov, '', 4), 1)}${lab('Responsável pelo aluno', inp('resp', d.resp), 1)}`,
      campos: ['aluno', 'turma', 'classe', 'data', 'hora', 'quem', 'texto', 'prov', 'resp'],
      doc: d => `${cab('REGISTRO DE OCORRÊNCIA')}<table class="doc-id"><tr><th>Aluno(a)</th><td>${esc(d.aluno)}</td></tr><tr><th>Turma</th><td>${esc([d.turma, d.classe].filter(Boolean).join(' · '))}</td></tr><tr><th>Data e horário</th><td>${fmt(d.data)}${d.hora ? ' às ' + esc(d.hora) : ''}</td></tr><tr><th>Registrado por</th><td>${esc(d.quem)}</td></tr></table>
        ${bloco('O que aconteceu', d.texto, true)}${bloco('Providências tomadas', d.prov, true)}
        <p class="doc-fim">Declaro estar ciente do registro acima.</p><div class="doc-ass"><div><span></span>Coordenação</div><div><span></span>${esc(d.resp || 'Responsável pelo aluno')}</div><div><span></span>Aluno(a)</div></div>`
    },
    convocacao: {
      nome: 'Convocação de responsáveis', icone: '📩', desc: 'Chamar os pais à escola', setores: ['coordenacao', 'avisos'],
      titulo: d => `Convocação — ${d.aluno || ''}${d.copias === '2' && d.aluno2 ? ' e ' + d.aluno2 : ''}`,
      novo: () => ({ data: hoje(), turma: '6º ano' }),
      form: d => `<div class="g3">${lab('Aluno(a)', inp('aluno', d.aluno))}${lab('Turma', sel('turma', d.turma, turmasAtuais()))}${lab('Letra / turno', inp('classe', d.classe))}</div>
        <div class="g3">${lab('Comparecer no dia', inp('dia', d.dia, '', 'date'))}${lab('Horário', inp('hora', d.hora, '', 'time'))}${lab('Procurar por', inp('com', d.com, 'Ex.: Coordenação pedagógica'))}</div>
        ${lab('Motivo', txt('texto', d.texto, '', 4), 1)}<div class="g2">${lab('Data do documento', inp('data', d.data, '', 'date'))}${lab('Convocações por folha', sel('copias', d.copias || '2', ['1', '2']))}</div>
        <div class="via2"><h4>✂️ Segunda convocação da folha (metade de baixo)</h4><p class="dica">Para outro aluno, preencha abaixo. Deixe em branco para repetir a mesma convocação.</p><div class="g3">${lab('Aluno(a)', inp('aluno2', d.aluno2))}${lab('Turma', sel('turma2', d.turma2 || d.turma, turmasAtuais()))}${lab('Letra / turno', inp('classe2', d.classe2))}</div></div>`,
      campos: ['aluno', 'turma', 'classe', 'dia', 'hora', 'com', 'texto', 'data', 'copias', 'aluno2', 'turma2', 'classe2'],
      depois: () => { const m = () => { $('.via2').hidden = v('copias') !== '2'; }; m(); $('#copias').onchange = m; },
      doc: d => { const via = (al, tu, cl) => `<div class="doc-aviso">${cab('CONVOCAÇÃO')}<p class="doc-para">Senhor(a) responsável pelo(a) aluno(a) <b>${esc(al)}</b>, ${esc([tu, cl].filter(Boolean).join(' '))}:</p><div class="doc-corpo grande">Solicitamos o seu comparecimento à escola no dia <b>${fmt(d.dia) || '___/___/_____'}</b>${d.hora ? ', às <b>' + esc(d.hora) + '</b>' : ''}, para conversar com ${esc(d.com || 'a coordenação')}.${d.texto ? '<br><br><b>Assunto:</b> ' + br(d.texto) : ''}<br><br>Contamos com a sua presença.</div><p class="doc-fim">${CIDADE.split(' —')[0]}, ${extenso(d.data)}.</p><div class="doc-ass"><div><span></span>Coordenação</div><div><span></span>Ciente do responsável</div></div></div>`; const um = via(d.aluno, d.turma, d.classe); return d.copias === '2' ? `<div class="doc-2">${um}<hr class="doc-corte">${d.aluno2 ? via(d.aluno2, d.turma2 || d.turma, d.classe2) : um}</div>` : um; }
    }
  };
  Object.assign(TIPOS, {
    declaracao: {
      nome: 'Declaração', icone: '📜', desc: 'Pagamento (IR), serviço prestado, liberação de funcionário, matrícula', setores: ['secretaria', 'financeiro'], fin: ['rec', 'pag'],
      titulo: d => `Declaração — ${MOD_DEC[d.modelo] ? MOD_DEC[d.modelo].curto : ''}${d.nome || d.aluno ? ': ' + (d.modelo === 'pagamento' ? d.aluno || d.resp : d.nome || d.aluno) : ''}`,
      novo: () => ({ data: hoje(), modelo: 'pagamento', turma: '6º ano', anoRef: String(new Date().getFullYear() - 1), cargo: 'Secretária Escolar' }),
      form: d => `${lab('Modelo', `<select id="modelo">${Object.entries(MOD_DEC).map(([k, m]) => `<option value="${k}" ${d.modelo === k ? 'selected' : ''}>${m.nome}</option>`).join('')}</select>`, 1)}
        <div class="g3 m-pagamento">${lab('Responsável que pagou', inp('resp', d.resp, 'Nome completo'))}${lab('RG', inp('rg', d.rg))}${lab('CPF', inp('cpf', d.cpf, '000.000.000-00'))}</div>
        <div class="g3 m-pagamento">${lab('Valor pago (R$)', inp('valor', d.valor, 'Ex.: 7.190,00'))}${lab('Aluno(a)', inp('aluno', d.aluno))}${lab('Ano em que estudou', inp('anoRef', d.anoRef))}</div>
        <div class="g3 m-servico m-liberacao">${lab('Funcionário(a)', inp('nome', d.nome, 'Nome completo'))}${lab('RG', inp('rg2', d.rg2))}${lab('CPF', inp('cpf2', d.cpf2, '000.000.000-00'))}</div>
        <div class="g3 m-servico">${lab('Função', inp('funcao', d.funcao, 'Ex.: Pedagoga'))}${lab('Desde', inp('desde', d.desde, 'Ex.: outubro de 2024'))}${lab('Até', inp('ate', d.ate, 'Ex.: abril de 2026 (ou vazio: até hoje)'))}</div>
        <div class="m-servico">${lab('Atividades (opcional)', inp('ativ', d.ativ, 'Ex.: no planejamento e execução de atividades pedagógicas no AEE'), 1)}</div>
        <div class="g2 m-liberacao">${lab('Ao gestor(a) da escola', inp('gestor', d.gestor, 'Nome do gestor(a)'))}${lab('Escola / órgão (opcional)', inp('escola', d.escola))}</div>
        <div class="g3 m-liberacao">${lab('Motivo / evento', inp('motivo', d.motivo, 'Ex.: XVI Jogos Internos do SEI'))}${lab('Dia(s)', inp('quando', d.quando, 'Ex.: 01, 02 e 03 de outubro de 2025'))}${lab('Turno(s)', inp('turno', d.turno, 'Ex.: tarde e noite'))}</div>
        <div class="g3 m-matricula m-transferencia">${lab('Aluno(a)', inp('alunoM', d.alunoM))}${lab('Nascimento', inp('nasc', d.nasc, '', 'date'))}${lab('Turno', inp('turnoM', d.turnoM, 'Manhã'))}</div>
        <div class="g3 m-pagamento m-matricula m-transferencia">${lab('Série / ano', sel('turma', d.turma, turmasAtuais()))}<span class="m-matricula m-transferencia">${lab('Ano letivo', inp('anoM', d.anoM || String(new Date().getFullYear())))}</span></div>
        ${lab('Texto da declaração <small>(montado sozinho a partir dos campos; pode ajustar e formatar com a barra)</small>', txt('texto', d.texto, '', 7), 1)}<button type="button" class="b ghost" id="refazTx">↻ Montar o texto de novo a partir dos campos</button>
        <div class="g3">${lab('Data', inp('data', d.data, '', 'date'))}${lab('Quem assina', inp('assinante', d.assinante))}${lab('Cargo', inp('cargo', d.cargo))}</div>`,
      campos: ['modelo', 'resp', 'rg', 'cpf', 'valor', 'aluno', 'anoRef', 'nome', 'rg2', 'cpf2', 'funcao', 'desde', 'ate', 'ativ', 'gestor', 'escola', 'motivo', 'quando', 'turno', 'alunoM', 'nasc', 'turnoM', 'turma', 'anoM', 'texto', 'data', 'assinante', 'cargo'],
      depois: d => { const f = $('#fDoc'); const mostra = () => { const m = v('modelo'); f.querySelectorAll('[class*="m-"]').forEach(x => { x.hidden = ![...x.classList].includes('m-' + m); }); };
        const monta = () => { const o = ler(TIPOS.declaracao.campos); $('#texto').value = textoDec(o); };
        mostra(); if (!d.texto) monta();
        let manual = !!d.manual; $('#texto').oninput = () => { manual = d.manual = true; };
        f.addEventListener('input', e => { if (e.target.id !== 'texto' && !e.target.closest('.ed-caixa') && !manual) monta(); });
        $('#modelo').onchange = () => { mostra(); manual = d.manual = false; monta(); };
        $('#refazTx').onclick = () => { manual = d.manual = false; monta(); }; },
      doc: d => `${cab('DECLARAÇÃO')}${inep()}${d.modelo === 'liberacao' && d.gestor ? `<p class="doc-dest">Ao gestor(a) da escola${d.escola ? ' ' + esc(d.escola) : ''}<br>${esc(d.gestor)}</p>` : ''}<div class="doc-corpo dec">${neg(d.texto)}</div><p class="doc-data">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p>${assina(d.assinante, d.cargo)}`
    },
    ressalva: {
      nome: 'Ressalva', icone: '📎', desc: 'Matrícula condicional com transferência em andamento', setores: ['secretaria'],
      titulo: d => `Ressalva — ${d.aluno || ''}`,
      novo: () => ({ data: hoje(), turma: '6º ano', sit: 'Cursando', prazo: '30', cargo: 'Secretária Escolar' }),
      form: d => `<div class="g3">${lab('Aluno(a)', inp('aluno', d.aluno))}${lab('Nascimento', inp('nasc', d.nasc, '', 'date'))}${lab('Tem direito à matrícula na', sel('turma', d.turma, turmasAtuais()))}</div>
        <div class="g3">${lab('Situação do aluno(a)', sel('sit', d.sit, SIT_RES))}${lab('Prazo para os documentos (dias)', inp('prazo', d.prazo, '30', 'number'))}${lab('Data', inp('data', d.data, '', 'date'))}</div>
        <div class="g2">${lab('Quem assina', inp('assinante', d.assinante))}${lab('Cargo', inp('cargo', d.cargo))}</div>`,
      campos: ['aluno', 'nasc', 'turma', 'sit', 'prazo', 'data', 'assinante', 'cargo'],
      doc: d => `${cab('RESSALVA')}${inep()}<div class="doc-corpo dec"><p>Declaramos, para fins de matrícula, que deu entrada na secretaria deste Sistema de Ensino o pedido de transferência do(a) aluno(a) <b>${esc((d.aluno || '').toUpperCase()) || '______________________________'}</b>, nascido(a) em ${fmt(d.nasc) || '___/___/_____'}, o(a) qual tem direito à matrícula no(a) <b>${esc(serieNome(d.turma))}</b>.</p><p>Declaramos ainda que os documentos serão entregues no prazo de ${esc(d.prazo || '30')} dias, a contar desta data, servindo esta como condicional para a matrícula.</p></div>
        <div class="ress-sit"><div><b>Situação do aluno(a):</b></div>${SIT_RES.map(s => `<div>( ${s === d.sit ? '<b>X</b>' : '&nbsp;&nbsp;&nbsp;'} ) ${s}</div>`).join('')}</div><p class="doc-data">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p>${assina(d.assinante, d.cargo)}`
    }
  });
  /* ---------- carteirinha de estudante (frente e verso, tamanho de cartão) ---------- */
  TIPOS.carteirinha = {
    nome: 'Carteirinha de estudante', icone: '🪪', desc: 'Com foto, frente e verso, no tamanho de cartão para recortar e plastificar', setores: ['secretaria'],
    titulo: d => `Carteirinha — ${d.aluno || ''}`,
    novo: () => { const y = new Date().getFullYear(); return { data: hoje(), ano: String(y), turma: '6º ano', turno: 'Manhã', validade: y + '-12-31', vias: '1' }; },
    form: d => `<h4>Foto</h4>${fotoCampo(d)}
      <div class="g2">${lab('Nome do aluno(a)', inp('aluno', d.aluno))}${lab('Data de nascimento', inp('nasc', d.nasc, '', 'date'))}</div>
      <div class="g3">${lab('Série / ano', sel('turma', d.turma, turmasAtuais()))}${lab('Turma (letra)', inp('classe', d.classe, 'A, B…'))}${lab('Turno', sel('turno', d.turno || 'Manhã', ['Manhã', 'Tarde', 'Noite', 'Integral']))}</div>
      <div class="g3">${lab('Nº de matrícula', inp('matricula', d.matricula))}${lab('Ano letivo', inp('ano', d.ano))}${lab('Válida até', inp('validade', d.validade, '', 'date'))}</div>
      <h4>Verso</h4><div class="g3">${lab('Responsável', inp('resp', d.resp))}${lab('Telefone do responsável', inp('tel', d.tel, '(91) 9 0000-0000', 'tel'))}${lab('Tipo sanguíneo (opcional)', inp('sangue', d.sangue, 'Ex.: O+'))}</div>
      <div class="g2">${lab('Quem assina (Direção)', inp('assinante', d.assinante))}${lab('Quantas carteirinhas na folha', sel('vias', d.vias || '1', ['1', '2', '3', '4']))}</div>`,
    campos: ['aluno', 'nasc', 'turma', 'classe', 'turno', 'matricula', 'ano', 'validade', 'resp', 'tel', 'sangue', 'assinante', 'vias'],
    depois: d => ligaFoto(d),
    doc: d => docCarteirinha(d)
  };
  let CART_BG = null;
  function docCarteirinha(d) {
    const sg = segDoc && SEGS[segDoc] ? SEGS[segDoc].nome : (Object.values(SEGS).find(g => g.turmas.includes(d.turma)) || {}).nome || '';
    const tur = [d.turma, d.classe].filter(Boolean).join(' ').replace(/ \((Médio|Convênio)\)/, '');
    const linha = (r, v) => `<div class="ct-l"><small>${r}</small><b>${esc(v || '—')}</b></div>`;
    const ic = (k, x, y, r, sz) => `<img class="ct-ic" style="left:${x}mm;top:${y}mm;width:${sz}mm;transform:rotate(${r}deg)" alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='48' height='48' fill='none' stroke='#9fdcff' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'>${ICO_MES[k]}</svg>`)}">`;
    const fundoIc = ic(3, 30, 7, -12, 6) + ic(10, 61, 28, 10, 6) + ic(11, 49, 3.5, 15, 4) + ic(0, 4, 47, 0, 4.5) + ic(6, 25, 44, -20, 4);
    const frente = `<div class="cart cart-f">${CART_BG ? `<img class="ct-bg" src="${CART_BG.f}" alt="">` : fundoIc}<div class="ct-fx"></div>
      <img class="ct-logo" src="assets/docs/logo-sei.png?v=3" alt="">
      <div class="ct-cab"><img class="ct-selo" src="assets/docs/selo-n1.png?v=1" alt="Número 1 em aprovação"><b>CARTEIRA DE ESTUDANTE</b><em class="ct-ano">${esc(d.ano || '')}</em></div>
      <div class="ct-foto">${d.foto ? `<img src="${d.foto}" alt="">` : '<span>FOTO<br>3×4</span>'}</div>
      <div class="ct-dados"><div class="ct-nome">${esc(d.aluno || '')}</div>${linha('Turma', tur)}<div class="ct-2">${linha('Turno', d.turno)}${linha('Matrícula', d.matricula)}</div><div class="ct-2">${linha('Nascimento', fmt(d.nasc))}${linha('Válida até', fmt(d.validade) || '31/12/' + (d.ano || ''))}</div></div>
      <div class="ct-luz"></div><img class="ct-masc" src="assets/docs/mascote-sei.png?v=14" alt="">
      <div class="ct-rod"><span>${esc(sg.toUpperCase())} · ANO LETIVO ${esc(d.ano || '')}</span></div></div>`;
    const verso = `<div class="cart cart-f cart-v">${CART_BG ? `<img class="ct-bg" src="${CART_BG.v}" alt="">` : ic(4, 70, 30, 12, 5) + ic(9, 3, 41, -10, 4.5)}<div class="ct-fx ct-fx2"></div><div class="ct-vtop"><img src="assets/docs/logo-sei.png?v=3" alt=""><span>IDENTIFICAÇÃO ESCOLAR</span></div>
      <div class="ct-vd">${linha('Responsável', d.resp)}<div class="ct-2">${linha('Telefone', d.tel)}${linha('Tipo sanguíneo', d.sangue)}</div>
      <p class="ct-aviso">Documento pessoal e intransferível. Apresente sempre que solicitado. Em caso de perda, comunique a secretaria.</p>
      <div class="ct-ass"><span></span>${esc(d.assinante || '')}<br><small>Direção</small></div></div>
      <div class="ct-qrb"><img src="assets/docs/qr-whatsapp.png" alt=""><small>Fale com a escola</small></div>
      <div class="ct-rod ct-vrod"><span>Tv. Padre Sátiro, 442 — São Miguel do Guamá/PA</span><span>INEP ${INEP}</span></div></div>`;
    const n = Math.max(1, Math.min(4, +d.vias || 1));
    return `${cab('CARTEIRA DE ESTUDANTE')}<p class="ct-dica">✂️ Recorte nas linhas tracejadas, cole frente e verso e plastifique.</p>${Array.from({ length: n }, () => `<div class="cart-par"><div class="ct-cut">${frente}</div><div class="ct-cut">${verso}</div></div>`).join('')}`;
  }

  /* ---------- avaliações: etiqueta do envelope e mapa de notas ---------- */
  const AVS = ['1ª, 2ª, 3ª e 4ª Avaliação', '1ª Avaliação', '2ª Avaliação', '1ª Recuperação', '3ª Avaliação', '4ª Avaliação', '2ª Recuperação', 'Recuperação Final', 'Simulado'];
  const serieGrande = t => (t || '').replace(/ \((Médio|Convênio)\)/, '').replace(/ano$/i, 'ANO').replace(/série$/i, 'SÉRIE').toUpperCase();
  TIPOS.etiqueta = {
    nome: 'Etiqueta das avaliações', icone: '🏷️', desc: 'Para o envelope das provas de cada turma (2 por folha)', setores: ['coordenacao'], livre: true,
    titulo: d => `Etiqueta — ${d.turma || ''}${d.classe ? ' ' + d.classe : ''} · ${d.av || ''}`,
    novo: () => ({ ano: String(new Date().getFullYear()), turma: '6º ano', av: AVS[0], copias: '2' }),
    form: d => `<div class="g3">${lab('Série / ano', sel('turma', d.turma, turmasAtuais()))}${lab('Turma (opcional)', inp('classe', d.classe, 'Ex.: 601, A'))}${lab('Ano letivo', inp('ano', d.ano))}</div>
      <div class="g3">${lab('Avaliação', sel('av', d.av || AVS[0], AVS))}${lab('Disciplina (opcional)', inp('disc', d.disc, 'Deixe em branco para todas'))}${lab('Etiquetas por folha', sel('copias', d.copias || '2', ['1', '2']))}</div>`,
    campos: ['turma', 'classe', 'ano', 'av', 'disc', 'copias'],
    doc: d => { const um = `<div class="etq"><div class="etq-in"><img class="etq-logo" src="assets/docs/logo-sei.png?v=3" alt=""><img class="etq-masc" src="assets/docs/mascote-sei.png?v=14" alt="">
        <img class="etq-selo" src="assets/docs/selo-n1.png?v=1" alt=""><div class="etq-serie">${esc(serieGrande(d.turma))}${d.classe ? `<small>Turma ${esc(d.classe)}</small>` : ''}</div>
        ${d.disc ? `<div class="etq-disc">${esc(d.disc)}</div>` : ''}<div class="etq-fita">${esc((d.av || '').toUpperCase())}</div><div class="etq-ano">ANO LETIVO ${esc(d.ano || '')}</div></div></div>`;
      return `<div class="etq-pag">${um}${d.copias === '2' ? '<hr class="doc-corte">' + um : ''}</div>`; }
  };
  const COLS_MAPA = 'PROVA, TRABALHO, PROVA, TRABALHO, SIMULADO, TOTAL';
  TIPOS.mapa = {
    nome: 'Mapa de notas', icone: '📋', desc: 'Lista da turma para o professor lançar as notas de cada avaliação', setores: ['coordenacao'],
    titulo: d => `Mapa — ${d.av || ''} · ${d.disc || ''} · ${d.turma || ''}${d.classe ? ' ' + d.classe : ''}`,
    novo: () => ({ ano: String(new Date().getFullYear()), turma: '6º ano', av: '1ª Avaliação', turno: 'Manhã', colunas: COLS_MAPA, data: hoje() }),
    form: d => `<div class="g3">${lab('Série / ano', sel('turma', d.turma, turmasAtuais()))}${lab('Turma', inp('classe', d.classe, 'Ex.: 601'))}${lab('Turno', sel('turno', d.turno || 'Manhã', ['Manhã', 'Tarde', 'Noite']))}</div>
      <div class="g3">${lab('Avaliação', sel('av', d.av || '1ª Avaliação', AVS.slice(1)))}${lab('Disciplina', inp('disc', d.disc, 'Ex.: Matemática'))}${lab('Professor(a)', inp('prof', d.prof))}</div>
      <div class="g2">${lab('Ano letivo', inp('ano', d.ano))}${lab('Colunas de notas (separadas por vírgula)', inp('colunas', d.colunas || COLS_MAPA))}</div>
      ${lab('Alunos da turma (um por linha)', `<textarea id="alunos" data-ed="sem" rows="12" placeholder="AMANDA GUERREIRO DOS SANTOS&#10;ARTHUR DE ARAÚJO PEREIRA&#10;…">${esc(d.alunos || '')}</textarea>`, 1)}
      <p class="dica">Dica: depois de fazer o mapa de uma disciplina, use <b>Duplicar</b> e troque só a disciplina e o professor — a lista de alunos já vem pronta.</p>`,
    campos: ['turma', 'classe', 'turno', 'av', 'disc', 'prof', 'ano', 'colunas', 'alunos', 'data'],
    doc: d => { const cols = (d.colunas || COLS_MAPA).split(',').map(x => x.trim()).filter(Boolean); const al = (d.alunos || '').split('\n').map(x => x.trim()).filter(Boolean);
      const linhas = al.length ? al : Array(30).fill(''); const seg = (Object.values(SEGS).find(g => g.turmas.includes(d.turma)) || {}).nome || '';
      return `${cab('MAPA DA ' + (d.av || '').toUpperCase())}<table class="mapa-top"><tr><td class="mt-a"><small>SÉRIE</small><b>${esc(serieGrande(d.turma))}</b></td><td><small>TURMA</small><b>${esc(d.classe || '—')}</b></td><td><small>TURNO</small><b>${esc(d.turno || '')}</b></td><td><small>DISCIPLINA</small><b>${esc((d.disc || '—').toUpperCase())}</b></td><td><small>PROFESSOR(A)</small><b>${esc((d.prof || '—').toUpperCase())}</b></td></tr></table>
        <p class="mapa-sub">${esc(seg.toUpperCase())} · ${esc(d.ano || '')}</p>
        <table class="mapa-t"><thead><tr><th class="mn">Nº</th><th class="ma">ALUNO(A)</th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map((n, i) => `<tr><td class="mn">${String(i + 1).padStart(2, '0')}</td><td class="ma">${esc(n.toUpperCase())}</td>${cols.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>
        <div class="doc-ass"><div><span></span>Professor(a)</div><div><span></span>Coordenação</div></div>`; }
  };

  /* ---------- resultado da turma (parcial ou final): ✓ / ✗ por disciplina e o resultado ---------- */
  const SIGLA = { 'língua portuguesa': 'L.POR', 'português': 'L.POR', 'arte': 'ART', 'artes': 'ART', 'história': 'HIS', 'geografia': 'GEO', 'matemática': 'MAT', 'ciências': 'CIE', 'educação física': 'ED.FI', 'inglês': 'ING', 'língua inglesa': 'ING', 'espanhol': 'ESP', 'ensino religioso': 'E.REL', 'biologia': 'BIO', 'física': 'FIS', 'química': 'QUI', 'filosofia': 'FIL', 'sociologia': 'SOC', 'literatura': 'LIT', 'redação': 'RED', 'estudos amazônicos': 'E.AM', 'educação financeira': 'E.FIN', 'empreendedorismo': 'EMP', 'informática': 'INF' };
  const ORD_SG = ['L.POR', 'LIT', 'RED', 'ART', 'HIS', 'GEO', 'MAT', 'CIE', 'BIO', 'FIS', 'QUI', 'ED.FI', 'ING', 'ESP', 'E.REL', 'FIL', 'SOC', 'E.AM', 'E.FIN', 'EMP', 'INF'];
  const ordenaSg = l => [...new Set(l)].sort((a, b) => (ORD_SG.indexOf(a) + 1 || 99) - (ORD_SG.indexOf(b) + 1 || 99));
  const siglaDe = n => SIGLA[(n || '').toLowerCase().trim()] || (n || '').trim().slice(0, 3).toUpperCase();
  const RES_OP = ['', 'Aprovado(a)', 'Recuperação', 'Reprovado(a)', 'Desistente', 'Transferido(a)', 'Remanejado(a)'];
  const RES_ESP = ['Desistente', 'Transferido(a)', 'Remanejado(a)'];
  const RES_COR = { 'Aprovado(a)': '#1565c0', 'Recuperação': '#c77700', 'Reprovado(a)': '#c62828' };
  const numR = x => { const n = parseFloat(String(x == null ? '' : x).replace(',', '.')); return isNaN(n) ? null : n; };
  // notas e faltas lançadas na Gestão Escolar (Diário → Notas e Frequência) para o boletim de um aluno
  const AV_COL = { '1ª Avaliação': 'a1', '2ª Avaliação': 'a2', '1ª Recuperação': 'r1', '3ª Avaliação': 'a3', '4ª Avaliação': 'a4', '2ª Recuperação': 'r2', 'Recuperação': 'r2' };
  const normD = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^lingua /, '').replace(/^ed\.? /, 'educacao ').replace(/^artes$/, 'arte').replace(/^(portugues|lp)$/, 'portuguesa').replace(/^ingles$/, 'inglesa').trim();
  async function notasDaCaderneta(nome, turma, ano) {
    const D = window.seiDados; if (!D || !String(nome || '').trim()) return null;
    const [al, bol] = await Promise.all([D.listar('alunos'), D.listar('boletins')]); const k = normD(nome);
    const a = al.find(x => x.turma === turma && normD(x.nome) === k) || al.find(x => normD(x.nome) === k); if (!a) return null;
    const b = ((bol.find(x => x.id === a.id) || {}).anos || {})[ano] || {}, porNome = {};
    Object.entries(b.notas || {}).forEach(([disc, avs]) => { const o = porNome[normD(disc)] = porNome[normD(disc)] || {}; Object.entries(avs || {}).forEach(([av, v]) => { const c = AV_COL[av]; if (c && (av !== 'Recuperação' || o.r2 === undefined)) o[c] = v; }); });
    Object.entries(b.faltas || {}).forEach(([disc, f]) => { (porNome[normD(disc)] = porNome[normD(disc)] || {}).faltas = f; });
    return { nome: a.nome, porDisc: d => porNome[normD(d)] };
  }
  async function puxarResultado(turma, ano) {
    const D = window.seiDados; if (!D) return null; const [al, bol] = await Promise.all([D.listar('alunos'), D.listar('boletins')]);
    return al.filter(a => a.turma === turma).sort((a, b) => a.nome.localeCompare(b.nome, 'pt')).map(a => {
      if (a.situacao === 'Desistente') return { n: a.nome, r: 'Desistente', o: 'DESISTENTE', m: {} };
      if (a.situacao === 'Transferido') return { n: a.nome, r: 'Transferido(a)', o: 'TRANSFERIDO(A)', m: {} };
      const ns = ((((bol.find(x => x.id === a.id) || {}).anos || {})[ano]) || {}).notas || {}, m = {}; let pend = false, rep = false;
      Object.entries(ns).forEach(([disc, d]) => { const g = k => numR(d[k]); const v = ['1ª Avaliação', '2ª Avaliação', '3ª Avaliação', '4ª Avaliação'].map(g).filter(x => x !== null); if (!v.length) return;
        const sg = siglaDe(disc), med = mediaSEI(g('1ª Avaliação'), g('2ª Avaliação'), g('1ª Recuperação'), g('3ª Avaliação'), g('4ª Avaliação'), g('2ª Recuperação'), g('Recuperação Final') ?? g('Recuperação'));
        const fezRec2 = [g('2ª Recuperação'), g('Recuperação Final'), g('Recuperação')].some(x => x !== null);
        if (med >= 7) m[sg] = 'ok'; else { m[sg] = 'x'; if (fezRec2) rep = true; else pend = true; } });
      const r = a.situacao === 'Retido' || rep ? 'Reprovado(a)' : pend ? 'Recuperação' : Object.keys(m).length ? 'Aprovado(a)' : '';
      return { n: a.nome, r, o: '', m };
    });
  }
  let lerRes = null;
  TIPOS.resultado = {
    nome: 'Resultado da turma', icone: '✅', desc: 'Parcial ou final: ✓ ou ✗ em cada disciplina e o resultado (aprovado, recuperação ou reprovado)', setores: ['coordenacao'],
    titulo: d => `Resultado ${(d.fase || 'Parcial').toLowerCase()} ${d.ano || ''} — ${d.turma || ''}${d.classe ? ' ' + d.classe : ''}`,
    novo: () => ({ ano: String(new Date().getFullYear()), turma: '1º ano', fase: 'Parcial', discs: '', linhas: [], data: hoje() }),
    form: d => `<div class="g3">${lab('Série / ano', sel('turma', d.turma, turmasAtuais()))}${lab('Turma (opcional)', inp('classe', d.classe, 'Ex.: A'))}${lab('Ano letivo', inp('ano', d.ano))}</div>
      <div class="g3">${lab('Resultado', sel('fase', d.fase || 'Parcial', ['Parcial', 'Final']))}${lab('Disciplinas (siglas, separadas por vírgula)', inp('discs', d.discs, 'L.POR, ART, HIS, GEO, MAT, CIE, ED.FI, ING'))}${lab('Data', inp('data', d.data || hoje(), '', 'date'))}</div>
      <div class="acoes"><button type="button" class="b main" id="resPuxa">↧ Puxar alunos e notas do Diário</button><button type="button" class="b" id="resMais">➕ Aluno</button><button type="button" class="b" id="resTodos">✓ Marcar tudo aprovado</button></div>
      <p class="dica">Toque no quadrinho de cada disciplina para trocar: <b>✓</b> aprovado, <b>✗</b> não aprovado, em branco = sem nota. Em <b>Desistente</b>, <b>Transferido(a)</b> ou <b>Remanejado(a)</b>, a linha toda vira um aviso (pode escrever, por exemplo, “P/ 2º ANO”).</p>
      <div class="tab"><table class="grade res-grade" id="resGrade"></table></div>`,
    campos: ['turma', 'classe', 'ano', 'fase', 'discs', 'data'],
    depois: async d => {
      const siglas = () => v('discs').split(',').map(x => x.trim()).filter(Boolean);
      const ler = () => [...document.querySelectorAll('#resGrade tbody tr')].map(tr => ({ n: tr.querySelector('.rn').value.trim(), r: tr.querySelector('.rr').value, o: tr.querySelector('.ro').value.trim(), m: Object.fromEntries([...tr.querySelectorAll('.rc')].map(c => [c.dataset.s, c.dataset.v || ''])) })).filter(l => l.n);
      const simb = { ok: '✓', x: '✗', '': '' };
      const montar = ls => { const ss = siglas(); $('#resGrade').innerHTML = `<thead><tr><th>Nº</th><th>Nome</th>${ss.map(x => `<th>${esc(x)}</th>`).join('')}<th>Resultado</th><th></th></tr></thead><tbody>${ls.map((l, i) => { const esp = RES_ESP.includes(l.r);
          return `<tr><td>${String(i + 1).padStart(2, '0')}</td><td><input class="rn" value="${esc(l.n)}" placeholder="Nome do aluno"></td>${ss.map(x => `<td><button type="button" class="rc ${l.m[x] || ''}" data-s="${esc(x)}" data-v="${l.m[x] || ''}" ${esp ? 'disabled' : ''}>${simb[l.m[x] || '']}</button></td>`).join('')}<td><select class="rr">${RES_OP.map(o => `<option ${o === l.r ? 'selected' : ''}>${o}</option>`).join('')}</select><input class="ro" value="${esc(l.o || '')}" placeholder="Texto da linha" ${esp ? '' : 'hidden'}></td><td><button type="button" class="b ghost rx" title="Tirar">🗑️</button></td></tr>`; }).join('')}</tbody>`; };
      if (!v('discs')) $('#discs').value = ordenaSg((await disciplinas(v('turma'))).map(siglaDe)).join(', ');
      montar(d.linhas && d.linhas.length ? d.linhas : Array.from({ length: 5 }, () => ({ n: '', r: '', o: '', m: {} })));
      $('#discs').onchange = () => montar(ler());
      $('#turma').onchange = async () => { $('#discs').value = ordenaSg((await disciplinas(v('turma'))).map(siglaDe)).join(', '); montar(ler()); };
      $('#resMais').onclick = () => { const l = ler(); l.push({ n: '', r: '', o: '', m: {} }); montar(l); const ns = document.querySelectorAll('#resGrade .rn'); ns[ns.length - 1].focus(); };
      $('#resTodos').onclick = () => { const l = ler().map(x => RES_ESP.includes(x.r) ? x : Object.assign(x, { r: 'Aprovado(a)', m: Object.fromEntries(siglas().map(sg => [sg, 'ok'])) })); montar(l); };
      $('#resPuxa').onclick = async () => { const r = await puxarResultado(v('turma'), v('ano')); if (!r || !r.length) return alert('Nenhum aluno do ' + v('turma') + ' no cadastro deste aparelho. Cadastre na Gestão Escolar ou digite os nomes.');
        if (ler().length && !confirm('Trocar a lista atual pelos alunos e notas do Diário?')) return; const comNota = r.flatMap(l => Object.keys(l.m)); $('#discs').value = ordenaSg(comNota.length ? comNota : siglas()).join(', '); montar(r);
        const q = k => r.filter(l => l.r === k).length; alert(`${r.length} aluno(s): ${q('Aprovado(a)')} aprovado(s), ${q('Recuperação')} em recuperação, ${q('Reprovado(a)')} reprovado(s).` + (r.some(l => !l.r) ? `\n${r.filter(l => !l.r).length} sem notas no Diário: complete à mão.` : '')); };
      $('#resGrade').onclick = e => { const c = e.target.closest('.rc'); if (c) { const nx = { '': 'ok', ok: 'x', x: '' }[c.dataset.v || '']; c.dataset.v = nx; c.className = 'rc ' + nx; c.textContent = simb[nx]; c.dispatchEvent(new Event('input', { bubbles: true })); return; }
        const x = e.target.closest('.rx'); if (x) { const g = x.closest('table'); x.closest('tr').remove(); g.dispatchEvent(new Event('input', { bubbles: true })); } };
      $('#resGrade').onchange = e => { if (e.target.classList.contains('rr')) { const tr = e.target.closest('tr'), esp = RES_ESP.includes(e.target.value), o = tr.querySelector('.ro'); o.hidden = !esp; if (esp && !o.value) o.value = e.target.value.toUpperCase(); tr.querySelectorAll('.rc').forEach(c => { c.disabled = esp; }); } };
      lerRes = ler;
    },
    extra: d => { if (lerRes && document.querySelector('#resGrade')) d.linhas = lerRes(); },
    doc: d => { const ss = (d.discs || '').split(',').map(x => x.trim()).filter(Boolean), ls = (d.linhas || []).filter(l => l.n), seg = (Object.values(SEGS).find(g => g.turmas.includes(d.turma)) || {}).nome || '';
      const q = k => ls.filter(l => l.r === k).length, ck = { ok: '<b style="color:#1b8a3a">✓</b>', x: '<b style="color:#c62828">✗</b>', '': '' };
      return `${cab('RESULTADO ' + (d.fase || 'PARCIAL').toUpperCase() + ' ' + (d.ano || ''))}
        <table class="rs-top"><tr><td class="rs-ta"><small>TURMA</small><b>${esc(serieGrande(d.turma))}${d.classe ? ' ' + esc(d.classe) : ''}</b></td><td><small>SEGMENTO</small><b>${esc(seg || '—')}</b></td><td><small>APROVADOS</small><b style="color:#1565c0">${q('Aprovado(a)')}</b></td><td><small>RECUPERAÇÃO</small><b style="color:#c77700">${q('Recuperação')}</b></td><td><small>REPROVADOS</small><b style="color:#c62828">${q('Reprovado(a)')}</b></td></tr></table>
        <table class="rs-t"><thead><tr><th class="rs-n">Nº</th><th class="rs-a">NOME</th>${ss.map(x => `<th>${esc(x)}</th>`).join('')}<th class="rs-r">RESULTADO</th></tr></thead><tbody>${ls.map((l, i) => `<tr><td class="rs-n">${String(i + 1).padStart(2, '0')}</td><td class="rs-a">${esc(l.n.toUpperCase())}</td>${RES_ESP.includes(l.r) ? `<td class="rs-e" colspan="${ss.length + 1}">${esc((l.o || l.r).toUpperCase())}</td>` : `${ss.map(x => `<td class="rs-c">${ck[(l.m || {})[x] || '']}</td>`).join('')}<td class="rs-r"><b style="color:${RES_COR[l.r] || '#1d2b4f'}">${esc((l.r || '').toUpperCase())}</b></td>`}</tr>`).join('')}</tbody></table>
        <p class="rs-leg"><b style="color:#1b8a3a">✓</b> aprovado na disciplina · <b style="color:#c62828">✗</b> não aprovado na disciplina</p>
        <p class="doc-data">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p>
        <div class="doc-ass"><div><span></span>Secretaria Escolar</div><div><span></span>Direção</div></div>`; }
  };

  /* ---------- contrato, recibo, frequência e histórico (modelos da secretaria) ---------- */
  const PRECOS = { 'Maternal': [481, 5778, 540, 6480, '6 x R$ 130,00 (R$ 780,00)'], 'Pré I': [481, 5778, 540, 6480, '6 x R$ 130,00 (R$ 780,00)'], 'Pré II': [481, 5778, 540, 6480, '6 x R$ 130,00 (R$ 780,00)'],
    '1º ano': [495, 5940, 554, 6648, '8 x R$ 185,00 (R$ 1.480,00)'], '2º ano': [495, 5940, 554, 6648, '8 x R$ 196,00 (R$ 1.568,00)'], '3º ano': [495, 5940, 554, 6648, '8 x R$ 196,00 (R$ 1.568,00)'],
    '4º ano': [538, 6458, 602.8, 7233.6, '8 x R$ 196,00 (R$ 1.568,00)'], '5º ano': [538, 6458, 602.8, 7233.6, '8 x R$ 196,00 (R$ 1.568,00)'], '6º ano': [554, 6648, 616, 7392, '10 x R$ 198,50 (R$ 1.985,00)'], '7º ano': [554, 6648, 616, 7392, '10 x R$ 198,50 (R$ 1.985,00)'],
    '8º ano': [554, 6648, 616, 7392, '10 x R$ 198,50 (R$ 1.985,00)'], '9º ano': [582, 6988, 652.3, 7827.6, '10 x R$ 198,50 (R$ 1.985,00)'], '1ª série (Médio)': [598, 7176, 669.8, 8007, '10 x R$ 223,00 (R$ 2.230,00)'], '2ª série (Médio)': [620, 7440, 694.4, 8832.8, '10 x R$ 223,00 (R$ 2.230,00)'], '3ª série (Convênio)': [745, 8940, 834.4, 10012.8, '11 x R$ 272,00 (R$ 2.992,00)'] };
  const brl = n => n === '' || n == null ? '' : 'R$ ' + Number(n).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const L_ = '________________________';
  const campo = (r, v, w) => `<span class="cf"${w ? ` style="flex:${w}"` : ''}><small>${r}</small><b>${esc(v || '') || '&nbsp;'}</b></span>`;
  TIPOS.contrato = {
    nome: 'Contrato de matrícula', icone: '✍️', desc: 'Contrato de prestação de serviços educacionais (modelo da escola)', setores: ['secretaria', 'financeiro'], fin: ['rec'],
    titulo: d => `Contrato — ${d.aluno || ''} (${(d.turma || '').replace(/ \(.*\)/, '')})`,
    novo: () => { const y = String(new Date().getFullYear()); const p = PRECOS['6º ano']; return { ano: y, turma: '6º ano', turno: 'Manhã', cidade: 'São Miguel do Guamá', uf: 'PA', data: hoje(), mens: brl(p[0]), anuid: brl(p[1]), mensApos: brl(p[2]), anuidApos: brl(p[3]), material: p[4], orgao: 'SEGUP' }; },
    form: d => `<h4>Dados do(a) aluno(a)</h4><div class="g3">${lab('Nome do(a) aluno(a)', inp('aluno', d.aluno))}${lab('Série / ano', sel('turma', d.turma, turmasAtuais()))}${lab('Turno', sel('turno', d.turno || 'Manhã', ['Manhã', 'Tarde', 'Noite', 'Integral']))}</div>
      <div class="g3">${lab('Turma', inp('classe', d.classe))}${lab('Ano letivo', inp('ano', d.ano))}${lab('Telefone', inp('telA', d.telA, '(91) 9 0000-0000', 'tel'))}</div>
      <div class="g3">${lab('Rua', inp('rua', d.rua))}${lab('Nº', inp('num', d.num))}${lab('Bairro', inp('bairro', d.bairro))}</div>
      <div class="g3">${lab('Cidade', inp('cidade', d.cidade))}${lab('Estado', inp('uf', d.uf))}${lab('CEP', inp('cep', d.cep))}</div>
      <h4>Responsável financeiro (contratante)</h4><div class="g2">${lab('Nome', inp('resp', d.resp))}${lab('Filiação', inp('filiacao', d.filiacao))}</div>
      <div class="g3">${lab('Data de nascimento', inp('rnasc', d.rnasc, '', 'date'))}${lab('CPF', inp('cpf', d.cpf))}${lab('RG nº', inp('rg', d.rg))}</div>
      <div class="g3">${lab('Órgão emissor / data', inp('orgao', d.orgao))}${lab('Naturalidade (cidade / UF)', inp('natural', d.natural))}${lab('Estado civil', inp('civil', d.civil))}</div>
      <div class="g3">${lab('Profissão', inp('prof', d.prof))}${lab('Endereço', inp('rend', d.rend))}${lab('Telefone', inp('rtel', d.rtel, '', 'tel'))}</div>
      <div class="g3">${lab('Bairro', inp('rbairro', d.rbairro))}${lab('CEP', inp('rcep', d.rcep))}${lab('Nome do cônjuge', inp('conjuge', d.conjuge))}</div>
      <h4>Valores (preenchidos pela tabela ${'de'} ${esc(d.ano || '')}; pode ajustar)</h4><div class="g3">${lab('Mensalidade até o vencimento', inp('mens', d.mens))}${lab('Anuidade', inp('anuid', d.anuid))}${lab('Taxa do material didático', inp('material', d.material))}</div>
      <div class="g2">${lab('Mensalidade após o vencimento', inp('mensApos', d.mensApos))}${lab('Anuidade após o vencimento', inp('anuidApos', d.anuidApos))}</div>
      ${lab('Cláusulas do contrato <small>(texto do contrato da escola; pode editar)</small>', txt('texto', d.texto || (window.SEI_CONTRATO || '').replace(/\{ANO\}/g, d.ano || ''), '', 16), 1)}
      <div class="g3">${lab('Data', inp('data', d.data, '', 'date'))}${lab('Testemunha 1', inp('t1', d.t1))}${lab('Testemunha 2', inp('t2', d.t2))}</div>`,
    campos: ['aluno', 'turma', 'turno', 'classe', 'ano', 'telA', 'rua', 'num', 'bairro', 'cidade', 'uf', 'cep', 'resp', 'filiacao', 'rnasc', 'cpf', 'rg', 'orgao', 'natural', 'civil', 'prof', 'rend', 'rtel', 'rbairro', 'rcep', 'conjuge', 'mens', 'anuid', 'material', 'mensApos', 'anuidApos', 'texto', 'data', 't1', 't2'],
    depois: () => { $('#turma').addEventListener('change', () => { const p = PRECOS[v('turma')]; if (!p) return; $('#mens').value = brl(p[0]); $('#anuid').value = brl(p[1]); $('#mensApos').value = brl(p[2]); $('#anuidApos').value = brl(p[3]); $('#material').value = p[4]; }); },
    doc: d => { const ser = serieNome(d.turma);
      const tab = `<table class="doc-bol ct-val"><thead><tr><th>Curso</th><th>Mensalidade até o vencimento</th><th>Anuidade</th><th>Mensalidade após o vencimento</th><th>Anuidade após o vencimento</th><th>Material didático</th></tr></thead><tbody><tr><td>${esc(ser)}</td><td>${esc(d.mens)}</td><td>${esc(d.anuid)}</td><td>${esc(d.mensApos)}</td><td>${esc(d.anuidApos)}</td><td>${esc(d.material)}</td></tr></tbody></table><p class="doc-rev">Obs.: O benefício do desconto (quando houver) só será mantido mediante pagamento das mensalidades em dia; caso contrário, deverá ser pago o valor normal acrescido de 12% de multa.</p>`;
      const corpo = neg(d.texto || (window.SEI_CONTRATO || '').replace(/\{ANO\}/g, d.ano || '')).replace(/<p>\s*\{\{TABELA\}\}\s*<\/p>|\{\{TABELA\}\}/, tab);
      return `${cab('CONTRATO DE PRESTAÇÃO DE SERVIÇOS EDUCACIONAIS')}<p class="ct-adm">INCENTIVO – SISTEMA DE EDUCAÇÃO BÁSICA LTDA · CNPJ 07.869.021/0001-97 · ADMINISTRAÇÃO: RAIMUNDO MOURA BARBOSA</p>
        <div class="doc-b"><h4>Dados do(a) aluno(a)</h4><div class="cfs">${campo('Nome do(a) aluno(a)', d.aluno, 3)}${campo('Telefone', d.telA, 1)}</div><div class="cfs">${campo('Rua', d.rua, 3)}${campo('Nº', d.num, .6)}${campo('Bairro', d.bairro, 1.4)}</div><div class="cfs">${campo('Cidade', d.cidade, 2)}${campo('Estado', d.uf, .6)}${campo('CEP', d.cep, 1)}</div></div>
        <p class="ct-req">O(a) aluno(a) acima vem, através deste, solicitar, nos termos do Regimento do Sistema de Ensino Incentivo, matrícula no(a) <b>${esc(ser)}</b>, turno <b>${esc(d.turno || L_)}</b>${d.classe ? ` e turma <b>${esc(d.classe)}</b>` : ''}, para o ano letivo de <b>${esc(d.ano || '')}</b>.</p>
        <div class="doc-b"><h4>Responsável financeiro — contratante</h4><div class="cfs">${campo('Contratante', d.resp, 3)}${campo('Data de nascimento', fmt(d.rnasc), 1)}</div><div class="cfs">${campo('Filiação', d.filiacao, 1)}</div><div class="cfs">${campo('CPF', d.cpf, 1)}${campo('RG nº', d.rg, 1)}${campo('Órgão emissor / data', d.orgao, 1)}</div>
          <div class="cfs">${campo('Naturalidade', d.natural, 1.4)}${campo('Estado civil', d.civil, 1)}${campo('Profissão', d.prof, 1.4)}</div><div class="cfs">${campo('Endereço', d.rend, 2.4)}${campo('Bairro', d.rbairro, 1.2)}${campo('CEP', d.rcep, .8)}${campo('Fone', d.rtel, 1)}</div><div class="cfs">${campo('Nome do cônjuge', d.conjuge, 1)}</div></div>
        <div class="doc-corpo dec ct-cl">${corpo}</div>
        <p class="ct-aviso">CERTIFIQUE-SE DE QUE TUDO O QUE FOI PACTUADO VERBALMENTE ESTÁ ESCRITO NESTE CONTRATO E, SE HOUVER ALGUMA DÚVIDA, NÃO O ASSINE ANTES DE DIRIMI-LA COM A PRÓPRIA ESCOLA OU COM UM ADVOGADO DE SUA CONFIANÇA. O QUE NÃO ESTIVER NO TEXTO DESTE CONTRATO NÃO REPRESENTA OBJETO DO MESMO, NÃO TENDO VALIDADE MERAS COMBINAÇÕES VERBAIS.</p>
        <p class="doc-data">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p>
        <div class="doc-ass"><div><span></span><b>${esc(d.resp || 'CONTRATANTE')}</b><br>Contratante</div><div><span></span><b>INCENTIVO – SISTEMA DE EDUCAÇÃO BÁSICA LTDA</b><br>Contratado · CNPJ 07.869.021/0001-97</div><div><span></span>${esc(d.t1 || 'Testemunha 1')}</div><div><span></span>${esc(d.t2 || 'Testemunha 2')}</div></div>`; }
  };
  const REFS_G = { rec: ['Mensalidade', 'Matrícula', 'Taxa do material', 'Outro'], pag: ['Salário', 'Vale-transporte', 'Vale-alimentação', 'Serviço prestado', 'Outro'], alug: ['Aluguel de sala', 'Caução', 'Outro'] };
  const refsDe = d => REFS_G[d.grupo] || REFS_G.rec; const REFS = REFS_G.rec;
  const MES_REF = ['Mensalidade', 'Taxa do material', 'Salário', 'Vale-transporte', 'Vale-alimentação', 'Aluguel de sala'];
  const refsOf = d => (d.refs && d.refs.length ? d.refs : [d.ref || refsDe(d)[0]]).filter(Boolean);
  const mesOf = (d, r) => (d.meses || {})[r] || (r === 'Mensalidade' || refsOf(d)[0] === r ? d.mes : '') || d.mes || '';
  const parcOf = d => { const x = (d.parc || {})['Taxa do material'] || {}; return x.n ? `${x.n}ª${x.de ? '/' + x.de : ''}` : ''; };
  const planoMat = t => { const m = String(t || '').match(/(\d+)\s*x\s*(R\$\s*[\d.,]+)?/i); return m ? { de: m[1], v: m[2] ? m[2].replace(/^R\$\s*/, '') : '' } : null; };
  const refTexto = (d, sep) => refsOf(d).map(r => r === 'Taxa do material' ? r + (parcOf(d) ? ' · parcela ' + parcOf(d) : '') + (mesOf(d, r) ? ' · ' + mesOf(d, r) : '') : MES_REF.includes(r) ? r + ' · ' + mesOf(d, r) : r === 'Outro' ? d.outro || 'Outro' : r).join(sep || ' + ');
  const finPadrao = o => { if (o.grupo === 'pag' && o.tipo === 'declaracao') o.modelo = 'servico'; if (o.tipo === 'recibo' && o.grupo && !refsDe(o).includes(o.ref)) o.ref = refsDe(o)[0]; return o; };
  let recPBagora = false, recEnvio = false; const recPB = () => recPBagora;
  const grupoCanh = x => x.turma || (x.grupo === 'pag' ? 'Equipe (pagamentos)' : x.grupo === 'alug' ? 'Aluguel de salas' : 'Sem turma');
  const canhCard = x => { const G = x.grupo || 'rec', PAG = G === 'pag', comMes = ['Mensalidade', 'Salário', 'Vale-transporte', 'Vale-alimentação', 'Aluguel de sala']; const ref = refTexto(x); const v = String(x.valor || '').trim();
    return `<div class="cn-cart"><div class="cn-h"><img src="assets/docs/logo-sei.png?v=3" alt=""><b>CANHOTO</b>${x.numero ? `<em>Nº ${esc(x.numero)}</em>` : ''}</div><p><small>${PAG ? 'Recebedor(a)' : 'Recebi de'}</small><span>${esc(x.de || '—')}</span></p>${x.aluno ? `<p><small>${PAG ? 'Função' : x.grupo === 'alug' ? 'Sala / período' : 'Aluno(a)'}</small><span>${esc(x.aluno)}</span></p>` : ''}${x.turma ? `<p><small>Turma</small><span>${esc(x.turma)}</span></p>` : ''}<p><small>Valor</small><span>${v ? 'R$ ' + esc(v) : '—'}</span></p><p><small>Referente a</small><span>${esc(ref)}</span></p><p><small>Data</small><span>${fmt(x.data) || '—'}</span></p><p class="cn-env">${x.enviado ? '📤 Recibo enviado em ' + fmt(String(x.enviado).slice(0, 10)) : '🖨 Recibo ainda não enviado em PDF'}</p></div>`; }; // preto e branco: escolhido no botão (Imprimir/PDF preto e branco)
  // o recibo do aluno também vai para o Portal da Família (só o resumo: valor, referência, data)
  async function publicarRecibo(d) {
    const D = window.seiDados; if (!D || d.branco === 'sim' || d.lote || d.canhotos || (d.grupo || 'rec') !== 'rec' || !d.aluno) return;
    const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    try { const al = (await D.listar('alunos')).find(a => norm(a.nome) === norm(d.aluno) && (!d.turma || !a.turma || a.turma === d.turma)) || (await D.listar('alunos')).find(a => norm(a.nome) === norm(d.aluno));
      if (!al) return;
      await D.salvar('recibos', { id: d.id, alunoId: al.id, aluno: al.nome, turma: d.turma || al.turma || '', data: d.data || hoje(), numero: d.numero || '', refs: refTexto(d, ' + '), valor: d.valor || '', de: d.de || '' });
    } catch (e) { console.warn('recibo no portal', e); }
  }
  TIPOS.recibo = {
    nome: 'Recibo', icone: '🧾', desc: 'Recibo de pagamento com canhoto (preenchido ou em branco)', setores: ['financeiro'], fin: ['rec', 'pag', 'alug'], livre: true,
    titulo: d => d.canhotos ? `Canhotos — ${d.pasta || ''}` : d.lote ? `Recibos em bloco (${d.lote.length})` : d.branco === 'sim' ? 'Recibos em branco' : `Recibo — ${d.de || ''} · ${refTexto(d, ' + ').replace(/ · /g, ' ')}`,
    novo: l => ({ data: hoje(), ref: 'Mensalidade', refs: ['Mensalidade'], mes: MESES[new Date().getMonth()], meses: { Mensalidade: MESES[new Date().getMonth()] }, vias: '1', branco: 'nao', assinante: ((l || []).filter(x => x.tipo === 'recibo' && x.assinante && !/^(setor financeiro|coordenação)$/i.test(x.assinante.trim())).sort((a, c) => (c.atualizado || c.criado || 0) - (a.atualizado || a.criado || 0))[0] || {}).assinante || '' }),
    form: d => `<div class="g2">${lab('Tipo', `<select id="branco"><option value="nao" ${d.branco !== 'sim' ? 'selected' : ''}>Preenchido</option><option value="sim" ${d.branco === 'sim' ? 'selected' : ''}>Em branco (para preencher à mão)</option></select>`)}${lab('Cópias deste recibo na folha', `<select id="vias">${[['1', '1 — só este recibo'], ['2', '2 cópias'], ['3', '3 cópias'], ['5', '5 cópias']].map(([v, t]) => `<option value="${v}" ${String(d.vias || '1') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}</div>
      ${d.grupo === 'pag' || d.grupo === 'alug' ? '' : `<div class="rc-cad"><b>🎒 Preencher pela ficha do aluno</b><small>Escolha a turma e o aluno: o nome do responsável, o aluno e a turma entram sozinhos. Dá para mudar qualquer campo depois.</small><div class="g3">${lab('Turma', `<select id="rcT"><option value="">— turma —</option>${TURMAS.map(t => `<option ${d.turma === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}${lab('Aluno(a)', '<select id="rcA" disabled><option value="">— escolha a turma —</option></select>')}${lab('Quem paga (responsável)', '<select id="rcR" disabled><option value="">—</option></select>')}</div><p class="rc-cad-av" id="rcAv" hidden></p></div>`}
      <div class="g3">${lab(d.grupo === 'pag' ? 'Quem recebeu (funcionário)' : d.grupo === 'alug' ? 'Recebi de (locatário)' : 'Recebi de', inp('de', d.de, d.grupo === 'pag' ? 'Nome do professor ou funcionário' : 'Nome de quem pagou'))}${lab('Valor (R$)', inp('valor', d.valor, 'Ex.: 554,00'))}${lab(d.grupo === 'pag' ? 'Função (opcional)' : d.grupo === 'alug' ? 'Sala / período (opcional)' : 'Aluno(a) (opcional)', inp('aluno', d.aluno))}</div>
      ${d.grupo === 'pag' || d.grupo === 'alug' ? '' : `<div class="g2">${lab('Turma do aluno (sai no recibo e organiza a pasta de canhotos)', `<select id="turma"><option value="">— escolha —</option>${TURMAS.map(t => `<option ${d.turma === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}</div>`}
      <div class="rc-itens"><b>Referente a <small>— marque um ou mais itens pagos juntos</small></b>${(rs => refsDe(d).map(r => { const on = rs.includes(r), vv = (d.vals || {})[r] || ''; return `<div class="rc-it${on ? ' on' : ''}" data-r="${esc(r)}"><label class="rc-it-ck"><input type="checkbox" class="rcI" value="${esc(r)}" ${on ? 'checked' : ''}><span>${esc(r)}</span></label><span class="rc-it-x">${r === 'Taxa do material' ? (x => `<label>parcela <select class="rcPn"><option value="">—</option>${Array.from({ length: 12 }, (_, k) => `<option value="${k + 1}" ${String(x.n) === String(k + 1) ? 'selected' : ''}>${k + 1}ª</option>`).join('')}</select> de <select class="rcPd"><option value="">—</option>${Array.from({ length: 12 }, (_, k) => `<option value="${k + 1}" ${String(x.de) === String(k + 1) ? 'selected' : ''}>${k + 1}</option>`).join('')}</select></label>`)((d.parc || {})[r] || { n: '1', de: (planoMat((PRECOS[d.turma] || [])[4]) || {}).de || '' }) : ''}${MES_REF.includes(r) ? `<label>mês ${sel('', mesOf(d, r) || MESES[new Date().getMonth()], MESES).replace('<select id=""', '<select class="rcM"')}</label>` : r === 'Outro' ? `<label class="rc-it-o">descreva <input class="rcO" value="${esc(d.outro || '')}" placeholder="Ex.: uniforme"></label>` : ''}<label>R$ <input class="rcV" value="${esc(vv)}" inputmode="decimal" placeholder="valor (opcional)"></label></span></div>`; }).join(''))(refsOf(d))}<small class="rc-it-d">A <b>parcela do material</b> segue o combinado na matrícula (contrato): o sistema sugere a próxima. Preenchendo o valor de cada item, o <b>Valor (R$)</b> total soma sozinho.</small></div>
      <div class="g3">${lab('Data', inp('data', d.data, '', 'date'))}${lab('Nº do recibo (opcional)', inp('numero', d.numero))}${lab(d.grupo === 'pag' ? 'Responsável do Setor Financeiro (opcional)' : 'Nome do responsável (Setor Financeiro)', inp('assinante', d.assinante, 'Ex.: nome de quem assina'))}</div>`,
    campos: ['branco', 'vias', 'de', 'valor', 'aluno', 'turma', 'data', 'numero', 'assinante'],
    extra: d => { const its = [...document.querySelectorAll('.rc-it')]; if (!its.length) return; const refs = [], meses = {}, vals = {};
      its.forEach(el => { const r = el.dataset.r, ck = el.querySelector('.rcI').checked; if (!ck) return; refs.push(r); const m = el.querySelector('.rcM'); if (m) meses[r] = m.value; const vv = el.querySelector('.rcV').value.trim(); if (vv) vals[r] = vv; const o = el.querySelector('.rcO'); if (o) d.outro = o.value.trim(); const pn = el.querySelector('.rcPn'); if (pn) d.parc = { [r]: { n: pn.value, de: el.querySelector('.rcPd').value } }; });
      if (!refs.length) refs.push(refsDe(d)[0]); d.refs = refs; d.meses = meses; d.vals = vals; d.ref = refs[0]; d.mes = meses.Mensalidade || meses[refs.find(r => meses[r])] || d.mes || ''; },
    aposSalvar: async d => { await publicarRecibo(d); if (d.branco === 'sim' || (d.grupo || 'rec') !== 'rec' || !refsOf(d).includes('Mensalidade') || !d.aluno || !MESES.includes(mesOf(d, 'Mensalidade'))) return '';
      const mesM = mesOf(d, 'Mensalidade'), valM = (d.vals || {}).Mensalidade || (refsOf(d).length === 1 ? d.valor : '');
      const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), ano = (d.data || hoje()).slice(0, 4), i = MESES.indexOf(mesM);
      let f = (await todos()).find(x => x.tipo === 'mensalidades' && norm(x.aluno) === norm(d.aluno) && String(x.ano || '') === ano), nova = false;
      if (!f) { const p = PRECOS[d.turma]; f = { id: novoId(), criado: Date.now(), tipo: 'mensalidades', setor: 'financeiro', grupo: 'rec', ano, aluno: d.aluno, turma: d.turma || '', classe: '', resp: d.de || '', tel: '', venc: '05', valor: valM ? 'R$ ' + String(valM).replace(/^R\$\s*/, '') : p ? brl(p[0]) : '', pagos: {}, data: hoje() }; nova = true; }
      f.pagos = f.pagos || {}; f.pagos[i] = { v: String(valM || String(f.valor || '').replace(/^R\$\s*/, '')).replace(/^R\$\s*/, ''), d: d.data || hoje(), r: d.numero || 'recibo do site', recibo: d.id };
      await gravar(f); return `Parcela de ${mesM} marcada como PAGA no Controle de mensalidades${nova ? ' (ficha criada para ' + d.aluno + ')' : ''}.`; },
    depois: async d => { if (!$('#rcT')) return;
      let alunos = []; try { alunos = window.seiDados ? (await window.seiDados.listar('alunos')).filter(a => !['Transferido', 'Desistente', 'Concluiu'].includes(a.situacao)) : []; } catch (e) {}
      const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const rT = $('#rcT'), rA = $('#rcA'), rR = $('#rcR'), av = $('#rcAv'); let atual = null;
      const muda = (id, val) => { const el = $('#' + id); if (!el || val == null) return; el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
      const recDe = nome => lista.filter(x => x.tipo === 'recibo' && x.id !== d.id && norm(x.aluno) === norm(nome)).sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.criado || 0) - (a.criado || 0));
      const cur = () => { const o = {}; TIPOS.recibo.extra(o); return o; };
      const avisa = () => { if (!atual) { av.hidden = true; return; } const c = cur(), ano = (v('data') || hoje()).slice(0, 4), msg = [];
        for (const r of c.refs) { const ja = recDe(atual.nome).filter(x => refsOf(x).includes(r) && (r === 'Taxa do material' && parcOf(c) ? parcOf(x) === parcOf(c) : !MES_REF.includes(r) || mesOf(x, r) === mesOf(c, r)) && (x.data || '').slice(0, 4) === ano); if (ja.length) msg.push(`<b>${esc(r)}${r === 'Taxa do material' && parcOf(c) ? ' — parcela ' + esc(parcOf(c)) : MES_REF.includes(r) ? ' de ' + esc(mesOf(c, r)) : ''}</b> (${ja.map(x => fmt(x.data)).join(', ')})`); }
        av.hidden = !msg.length; av.innerHTML = msg.length ? `⚠️ Já existe recibo de ${msg.join(' e ')} para ${esc(atual.nome)}.` : ''; };
      const mesItem = (r, m) => { const el = document.querySelector(`.rc-it[data-r="${r}"] .rcM`); if (el && m) { el.value = m; el.dispatchEvent(new Event('change', { bubbles: true })); } };
      const soma = () => { const vs = [...document.querySelectorAll('.rc-it.on .rcV')].map(x => x.value.trim()).filter(Boolean); if (!vs.length) return; const n = vs.reduce((a, x) => a + (parseFloat(x.replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) || 0), 0); muda('valor', n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); };
      document.querySelectorAll('.rc-it').forEach(el => { const ck = el.querySelector('.rcI'); ck.addEventListener('change', () => { el.classList.toggle('on', ck.checked); if (!document.querySelector('.rcI:checked')) { ck.checked = true; el.classList.add('on'); } soma(); avisa(); }); el.querySelector('.rcV').addEventListener('input', soma); for (const q of ['.rcM', '.rcPn', '.rcPd']) { const m = el.querySelector(q); if (m) m.addEventListener('change', avisa); } });
      const enchAlunos = () => { const l = alunos.filter(a => a.turma === rT.value).sort((a, b) => a.nome.localeCompare(b.nome));
        rA.disabled = !rT.value; rA.innerHTML = !rT.value ? '<option value="">— escolha a turma —</option>' : l.length ? '<option value="">— aluno(a) —</option>' + l.map(a => `<option value="${a.id}" ${norm(a.nome) === norm(v('aluno')) ? 'selected' : ''}>${esc(a.nome)}</option>`).join('') : '<option value="">Nenhum aluno desta turma no cadastro</option>'; };
      const enchResp = a => { const rs = (a && a.responsaveis || []).filter(r => r.nome); rR.disabled = !rs.length; rR.innerHTML = rs.length ? rs.map((r, i) => `<option value="${i}">${esc(r.nome)}${r.parentesco ? ' (' + esc(r.parentesco) + ')' : ''}</option>`).join('') + '<option value="aluno">O(a) próprio(a) aluno(a)</option>' : '<option value="">Sem responsável na ficha</option>'; return rs; };
      rT.onchange = () => { enchAlunos(); if (rT.value && $('#turma')) muda('turma', rT.value); };
      rA.onchange = async () => { atual = alunos.find(a => a.id === rA.value) || null; if (!atual) { avisa(); return; }
        const rs = enchResp(atual); muda('aluno', atual.nome); muda('turma', atual.turma || rT.value); muda('de', rs.length ? rs[0].nome : atual.nome);
        const ult = recDe(atual.nome)[0]; if (ult && ult.valor && !v('valor')) muda('valor', ult.valor);
        // próximo mês ainda sem recibo (a partir do último pago), senão o mês atual
        const elM = document.querySelector('.rc-it[data-r="Taxa do material"]'); if (elM) { let pl = null; try { const ct = (await todos()).filter(x => x.tipo === 'contrato' && norm(x.aluno) === norm(atual.nome)).sort((a, b) => (b.criado || 0) - (a.criado || 0))[0]; pl = planoMat(ct && ct.material) || planoMat((PRECOS[atual.turma] || [])[4]); } catch (e) {}
          const ultP = recDe(atual.nome).find(x => refsOf(x).includes('Taxa do material') && ((x.parc || {})['Taxa do material'] || {}).n && (x.data || '').slice(0, 4) === hoje().slice(0, 4)), up = ultP ? ultP.parc['Taxa do material'] : null;
          const de = (up && up.de) || (pl && pl.de) || ''; const n = up ? Math.min(+de || 12, +up.n + 1) : 1; elM.querySelector('.rcPd').value = de; elM.querySelector('.rcPn').value = String(n);
          const vv = elM.querySelector('.rcV'); if (!vv.value && pl && pl.v) vv.value = pl.v; elM.querySelector('.rcPn').dispatchEvent(new Event('change', { bubbles: true })); }
        for (const r of ['Mensalidade', 'Taxa do material']) { const ultM = recDe(atual.nome).find(x => refsOf(x).includes(r) && MESES.includes(mesOf(x, r)) && (x.data || '').slice(0, 4) === hoje().slice(0, 4)); if (ultM) mesItem(r, MESES[Math.min(11, MESES.indexOf(mesOf(ultM, r)) + 1)]); }
        avisa(); };
      rR.onchange = () => { if (!atual) return; const rs = (atual.responsaveis || []).filter(r => r.nome); muda('de', rR.value === 'aluno' ? atual.nome : (rs[+rR.value] || {}).nome || ''); };
      for (const id of ['data']) { const el = $('#' + id); if (el) el.addEventListener('change', avisa); }
      if (!alunos.length) { av.hidden = false; av.innerHTML = 'ℹ️ Nenhum aluno no cadastro deste aparelho. Cadastre em <b>🎒 Matrícula do aluno</b> ou digite os nomes abaixo.'; }
      enchAlunos(); if (rA.value) { atual = alunos.find(a => a.id === rA.value) || null; const rs = enchResp(atual); const i = rs.findIndex(r => norm(r.nome) === norm(v('de'))); rR.value = i >= 0 ? String(i) : norm(v('de')) === norm(atual && atual.nome) ? 'aluno' : rR.value; avisa(); } },
    doc: d => { if (d.canhotos) return `${cab('CANHOTOS DOS RECIBOS — ' + String(d.pasta || '').toUpperCase())}${(l => { const g = []; for (let i = 0; i < l.length; i += 4) g.push(l.slice(i, i + 4)); return g; })(d.canhotos).map((g, i) => `<div class="cn-grade"${i ? ' style="page-break-before:always"' : ''}>${g.map(canhCard).join('')}</div>`).join('')}`;
      if (d.lote) { const n = +d.vias === 5 ? 5 : 3; const cx = d.lote.map(x => TIPOS.recibo.doc(Object.assign({}, x, { vias: '1', lote: null })).replace(/^<div class="rec-pag[^"]*">/, '').replace(/<\/div>$/, '')); const pg = []; for (let i = 0; i < cx.length; i += n) pg.push(cx.slice(i, i + n));
        return pg.map((g, i) => `<div class="rec-pag rc-n${n}${recPB() ? ' rc-pb' : ''}"${i ? ' style="page-break-before:always;break-before:page"' : ''}>${g.join('')}</div>`).join(''); }
      const b = d.branco === 'sim'; const vnum = String(d.valor || '').replace(/\./g, '').replace(',', '.'); const val = b ? '' : reais(d.valor) || ''; const vs = b ? '' : brl(vnum);
      const G = d.grupo || 'rec', PAG = G === 'pag', ALG = G === 'alug'; const comMes = ['Mensalidade', 'Salário', 'Vale-transporte', 'Vale-alimentação', 'Aluguel de sala'];
      const refTxt = refTexto(d), RS = refsOf(d);
      const nomeFin = /^(setor financeiro|coordenação)$/i.test((d.assinante || '').trim()) ? '' : (d.assinante || '').trim();
      const fz = t => { const n = String(t || '').length; return n <= 26 ? 'fz0' : n <= 36 ? 'fz1' : n <= 48 ? 'fz2' : n <= 56 ? 'fz3' : n <= 66 ? 'fz4' : 'fz5'; }; const cz = t => { const n = String(t || '').length; return n <= 14 ? 'cz0' : n <= 20 ? 'cz1' : n <= 30 ? 'cz2' : 'cz3'; };
      const chip = (r, t) => `<span class="rc-chip${!b && RS.includes(r) ? ' on' : ''}"><i>${!b && RS.includes(r) ? '✓' : ''}</i>${t}</span>`;
      const chips = refsDe(d).map(r => { const on = !b && RS.includes(r); return r === 'Outro' ? chip('Outro', `Outro:<span class="rc-esp rc-esp-l">${on ? esc(d.outro || '') : ''}</span>`) : r === 'Taxa do material' ? chip(r, `${r} · parcela:<span class="rc-esp rc-esp-p">${on ? esc(parcOf(d)) : ''}</span> mês:<span class="rc-esp">${on ? esc(mesOf(d, r).toUpperCase()) : ''}</span>`) : (r === 'Mensalidade' || r === 'Salário') ? chip(r, `${r} · mês:<span class="rc-esp">${on ? esc(mesOf(d, r).toUpperCase()) : ''}</span>`) : chip(r, r + (on && MES_REF.includes(r) ? ' · ' + esc(mesOf(d, r)) : '')); }).join('');
      const IMG_M = recPB() ? 'assets/docs/mascote-sei-pb.png?v=1' : 'assets/docs/mascote-sei.png?v=14', IMG_L = recPB() ? 'assets/docs/logo-sei-pb.png?v=1' : 'assets/docs/logo-sei.png?v=3';
      const um = `<div class="rc rc-branco${b ? '' : ' rc-cheio'}"><div class="rc-can"><img class="rc-can-masc" src="${IMG_M}" alt=""><img class="rc-can-logo" src="${IMG_L}" alt=""><b>CANHOTO</b>${d.numero ? `<em>Nº ${esc(d.numero)}</em>` : ''}
          <p><small>${PAG ? 'Recebedor(a)' : 'Recebi de'}</small><span class="${b ? '' : cz(d.de)}">${b ? '' : esc(d.de || '')}</span></p><p><small>Valor</small><span class="${cz(vs)}">${esc(vs)}</span></p><p><small>Referente a</small><span class="${b ? '' : cz(refTxt)}">${b ? '' : esc(refTxt)}</span></p><p><small>Data</small><span class="cz0">${b ? '' : fmt(d.data)}</span></p>${PAG || ALG ? '' : `<p class="rc-can-tu"><small>Turma</small><span class="${b ? '' : cz(d.turma || '')}">${b ? '' : esc(d.turma || '')}</span></p>`}<p><small>Visto</small><span></span></p></div>
        <div class="rc-main"><img class="rc-agua" src="${IMG_L}" alt="">
          <div class="rc-top"><img src="${IMG_L}" alt=""><div class="rc-tit"><img class="rc-tit-img rc-tit-cor" src="assets/docs/tit-recibo-c.png?v=1" alt="RECIBO"><img class="rc-tit-img rc-tit-pb" src="assets/docs/tit-recibo-escuro.png?v=1" alt="RECIBO"><small>INCENTIVO – SISTEMA DE EDUCAÇÃO BÁSICA LTDA · CNPJ 07.869.021/0001-97</small></div><div class="rc-data"><small>LOCAL E DATA</small><span>${CIDADE.split(' —')[0]},</span>${b ? '<b class="rc-dt"><i></i>/<i></i>/<i class="a"></i></b>' : `<b>${extenso(d.data)}</b>`}</div>${b ? `<div class="rc-val rc-val-b"><small>VALOR</small><div><b>R$</b><span></span></div></div>` : `<div class="rc-val"><small>${d.numero ? 'Nº ' + esc(d.numero) : 'VALOR'}</small><b>${vs ? esc(vs) : 'R$'}</b></div>`}</div>
          <div class="rc-body">${PAG ? `<p class="rc-l"><small>Eu,</small><span class="${fz(d.de)}">${b ? '' : esc((d.de || '').toUpperCase())}</span></p><p class="rc-l"><small>Recebi do</small><span class="fz1">INCENTIVO – SISTEMA DE EDUCAÇÃO BÁSICA LTDA</span></p>` : `<p class="rc-l"><small>${ALG ? 'Recebi do(a) locatário(a)' : 'Recebi de'}</small><span class="${fz(d.de)}">${b ? '' : esc((d.de || '').toUpperCase())}</span></p>`}
            <p class="rc-l"><small>A importância de</small><span class="rc-ext ${fz(val)}">${esc(val)}</span></p>
            <p class="rc-l"><small>${PAG ? 'Função' : ALG ? 'Sala / período' : 'Aluno(a)'}</small><span class="${PAG || ALG ? fz(d.aluno) : (n => n <= 20 ? 'fz0' : n <= 28 ? 'fz1' : n <= 36 ? 'fz2' : n <= 42 ? 'fz3' : n <= 50 ? 'fz4' : 'fz5')(String(d.aluno || '').length)}">${b ? '' : esc((d.aluno || '').toUpperCase())}</span>${PAG || ALG ? '' : `<small class="rc-tu-l">Turma</small><span class="rc-tu ${b ? '' : (n => n <= 8 ? 'tz0' : n <= 12 ? 'tz1' : n <= 16 ? 'tz2' : 'tz3')(String(d.turma || '').length)}">${b ? '' : esc(d.turma || '')}</span>`}</p>
            <div class="rc-ref"><small>Referente ao pagamento de</small>${chips}</div>
            <div class="rc-fim">${PAG ? `<p class="rc-aviso rc-ok">✔ Declaro ter recebido a importância acima, dando plena quitação do valor referente ao período indicado.</p>` : ALG ? `<p class="rc-aviso rc-ok">✔ Valor referente à locação de sala do Sistema de Ensino Incentivo, conforme contrato de locação.</p>` : `<p class="rc-aviso">⚠️ Prestações até o dia <b>05</b> de cada mês. Após o vencimento: multa de 2% e juros de 0,6% ao dia, com perda de eventual desconto.</p>`}
              <div class="rc-ass"><i></i>${PAG ? `<b>${esc(d.de || 'Recebedor(a)')}</b><br><small>Recebedor(a)</small>` : nomeFin ? `<b class="rc-ass-nome">${esc(nomeFin)}</b><small class="rc-ass-setor">Setor Financeiro</small>` : '<b>Setor Financeiro</b>'}</div></div>
            <img class="rc-masc" src="${IMG_M}" alt=""></div>
          <div class="rc-rod"><span>📍 Tv. Padre Sátiro, 442 — São Miguel do Guamá/PA</span><span>📞 (91) 9 8124-8323</span><span>📷 @_sei01</span></div></div></div>`;
      if (recEnvio && !b) return `<div class="rec-pag rc-n3 rc-envio${recPB() ? ' rc-pb' : ''}"><div class="rc-cx rc-cx-env">${um.replace(/<div class="rc-can">[\s\S]*?<\/div>\s*(?=<div class="rc-main">)/, '').replace('class="rc rc-branco', 'class="rc rc-sem-can rc-branco')}</div></div>`;
      const n = Math.max(1, Math.min(5, +d.vias || 1)); return `<div class="rec-pag rc-n${n === 1 ? 3 : n}${recPB() ? ' rc-pb' : ''}">${Array.from({ length: n }, () => `<div class="rc-cx"><i class="rc-tes">✂</i><i class="rc-tes rc-tes-l">✂</i><i class="rc-tes rc-tes-r">✂</i>${um}</div>`).join('')}</div>`; }
  };
  /* ---------- financeiro: controle de mensalidades e orçamento de vales ---------- */
  const MES_ABR = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  TIPOS.mensalidades = {
    nome: 'Controle de mensalidades', icone: '💳', desc: 'Ficha do aluno com as 12 parcelas: vencimento, valor, pagamento e visto', setores: ['financeiro'], fin: ['rec'],
    titulo: d => `Mensalidades ${d.ano || ''} — ${d.aluno || ''}`,
    novo: () => { const y = String(new Date().getFullYear()); const p = PRECOS['6º ano']; return { ano: y, turma: '6º ano', venc: '05', valor: brl(p[0]), pagos: {}, data: hoje() }; },
    form: d => { const pg = d.pagos || {}; return `<div class="g3">${lab('Aluno(a)', inp('aluno', d.aluno))}${lab('Série / ano', sel('turma', d.turma, turmasAtuais()))}${lab('Turma', inp('classe', d.classe))}</div>
      <div class="g3">${lab('Responsável financeiro', inp('resp', d.resp))}${lab('Telefone', inp('tel', d.tel, '', 'tel'))}${lab('Ano letivo', inp('ano', d.ano))}</div>
      <div class="g3">${lab('Valor da mensalidade', inp('valor', d.valor))}${lab('Dia do vencimento', inp('venc', d.venc || '05'))}${lab('Desconto (opcional)', inp('desc', d.desc, 'Ex.: 10% até o vencimento'))}</div>
      <h4>Pagamentos <small>(preencha a data em que pagou; deixe em branco o que ainda não foi pago)</small></h4>
      <div class="tab"><table class="mens-f"><thead><tr><th>Parcela</th><th>Valor pago</th><th>Data do pagamento</th><th>Recibo nº</th></tr></thead><tbody>${MESES.map((m, i) => { const x = pg[i] || {}; return `<tr><th>${i + 1}ª · ${m}</th><td><input class="pgv" data-i="${i}" value="${esc(x.v || '')}" inputmode="decimal"></td><td><input class="pgd" data-i="${i}" type="date" value="${esc(x.d || '')}"></td><td><input class="pgr" data-i="${i}" value="${esc(x.r || '')}"></td></tr>`; }).join('')}</tbody></table></div>`; },
    campos: ['aluno', 'turma', 'classe', 'resp', 'tel', 'ano', 'valor', 'venc', 'desc', 'data'],
    depois: () => { $('#turma').addEventListener('change', () => { const p = PRECOS[v('turma')]; if (p) $('#valor').value = brl(p[0]); }); },
    extra: d => { const pg = {}; for (let i = 0; i < 12; i++) { const g = c => (document.querySelector(`.${c}[data-i="${i}"]`) || {}).value || ''; const x = { v: g('pgv').trim(), d: g('pgd'), r: g('pgr').trim() }; if (x.v || x.d || x.r) pg[i] = x; } d.pagos = pg; },
    doc: d => { const pg = d.pagos || {}; const y = +d.ano || new Date().getFullYear(); const hojeK = hoje(); let pagos = 0, abertos = 0, atras = 0;
      const rows = MESES.map((m, i) => { const x = pg[i] || {}; const vk = `${y}-${String(i + 1).padStart(2, '0')}-${String(d.venc || '05').padStart(2, '0')}`; const pago = !!x.d; const at = !pago && vk < hojeK;
        if (pago) pagos++; else if (at) atras++; else abertos++;
        return `<tr class="${pago ? 'ok' : at ? 'at' : ''}"><td class="mn">${String(i + 1).padStart(2, '0')}</td><td class="mm">${MES_ABR[i]} <small>${m}</small></td><td>${fmt(vk)}</td><td>${esc(d.valor || '')}</td><td>${esc(x.v ? brl(String(x.v).replace(/\./g, '').replace(',', '.')) : '')}</td><td>${pago ? fmt(x.d) : ''}</td><td>${esc(x.r || '')}</td><td class="ms">${pago ? '<em class="s-ok">PAGO</em>' : at ? '<em class="s-at">EM ATRASO</em>' : '<em class="s-ab">A VENCER</em>'}</td><td></td></tr>`; }).join('');
      return `${cab('CONTROLE DE MENSALIDADES')}<table class="mapa-top"><tr><td class="mt-a"><small>ANO LETIVO</small><b>${y}</b></td><td><small>ALUNO(A)</small><b>${esc((d.aluno || '—').toUpperCase())}</b></td><td><small>SÉRIE / TURMA</small><b>${esc([serieGrande(d.turma), d.classe].filter(Boolean).join(' '))}</b></td><td><small>MENSALIDADE</small><b>${esc(d.valor || '—')}</b></td></tr></table>
        <table class="mapa-top"><tr><td><small>RESPONSÁVEL FINANCEIRO</small><b>${esc((d.resp || '—').toUpperCase())}</b></td><td><small>TELEFONE</small><b>${esc(d.tel || '—')}</b></td><td><small>VENCIMENTO</small><b>Todo dia ${esc(d.venc || '05')}</b></td>${d.desc ? `<td><small>DESCONTO</small><b>${esc(d.desc)}</b></td>` : ''}</tr></table>
        <div class="mens-res"><span class="r-ok"><b>${pagos}</b> pagas</span><span class="r-at"><b>${atras}</b> em atraso</span><span class="r-ab"><b>${abertos}</b> a vencer</span></div>
        <table class="mapa-t mens-t"><thead><tr><th class="mn">Nº</th><th>MÊS</th><th>VENCIMENTO</th><th>VALOR</th><th>VALOR PAGO</th><th>PAGO EM</th><th>RECIBO</th><th>SITUAÇÃO</th><th>VISTO</th></tr></thead><tbody>${rows}</tbody></table>
        <p class="doc-rev">Após o vencimento: multa de 2% e juros de mora de 0,6% ao dia, com perda de eventual desconto (contrato de prestação de serviços educacionais).</p>
        <div class="doc-ass"><div><span></span>Setor financeiro</div><div><span></span>${esc(d.resp || 'Responsável financeiro')}</div></div>`; }
  };
  TIPOS.vales = {
    nome: 'Orçamento de vales', icone: '🚌', desc: 'Vale-transporte e vale-alimentação do mês, por pessoa da equipe', setores: ['financeiro'], fin: ['pag'],
    titulo: d => `Orçamento de vales — ${MESES[+(d.mes || '').slice(5, 7) - 1] || ''} de ${(d.mes || '').slice(0, 4)}`,
    novo: () => { const x = new Date(); return { mes: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`, itens: 'Vale passagem, Almoço, Jantar', data: hoje() }; },
    form: d => `<div class="g2">${lab('Mês', inp('mes', d.mes, '', 'month'))}${lab('Linhas (separadas por vírgula)', inp('itens', d.itens || 'Vale passagem, Almoço, Jantar'))}</div>
      ${lab('Professores / funcionários (um por linha)', `<textarea id="profs" data-ed="sem" rows="8" placeholder="Hugo&#10;Denilson Miranda&#10;Tiely">${esc(d.profs || '')}</textarea>`, 1)}
      <p class="dica">Sai uma tabela por pessoa, com os dias do mês para marcar e o total. Sábados, domingos e feriados ficam sombreados.</p>`,
    campos: ['mes', 'itens', 'profs', 'data'],
    doc: d => { const [y, m] = (d.mes || '').split('-').map(Number); if (!y) return cab('ORÇAMENTO DE VALES'); const nd = new Date(y, m, 0).getDate(); const fer = new Set(feriadosDe(y).map(e => e.de));
      const its = (d.itens || 'Vale passagem, Almoço, Jantar').split(',').map(x => x.trim()).filter(Boolean); const ps = (d.profs || '').split('\n').map(x => x.trim()).filter(Boolean); const lista = ps.length ? ps : ['', '', ''];
      const cls = dd => { const w = new Date(y, m - 1, dd).getDay(); const k = `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`; return w === 0 || w === 6 || fer.has(k) ? ' class="vx"' : ''; };
      const tab = p => `<div class="vl"><div class="vl-h"><small>PROFESSOR(A)</small><b>${esc(p.toUpperCase()) || '&nbsp;'}</b></div><table class="vl-t"><thead><tr><th class="vl-n">DIAS</th>${Array.from({ length: nd }, (_, k) => `<th${cls(k + 1)}>${String(k + 1).padStart(2, '0')}</th>`).join('')}<th class="vl-tot">TOTAL</th></tr></thead><tbody>${its.concat(['TOTAL']).map(it => `<tr${it === 'TOTAL' ? ' class="vl-sum"' : ''}><td class="vl-n">${esc(it.toUpperCase())}</td>${Array.from({ length: nd }, (_, k) => `<td${cls(k + 1)}></td>`).join('')}<td class="vl-tot"></td></tr>`).join('')}</tbody></table></div>`;
      return `${cab('ORÇAMENTO DE VALES')}<table class="mapa-top"><tr><td class="mt-a"><small>MÊS</small><b>${esc((MESES[m - 1] || '').toUpperCase())} ${y}</b></td><td><small>DOCUMENTO</small><b>VALE-TRANSPORTE E VALE-ALIMENTAÇÃO</b></td><td><small>PESSOAS</small><b>${ps.length}</b></td></tr></table>${lista.map(tab).join('')}`; }
  };
  TIPOS.holerite = {
    nome: 'Recibo de salário (holerite)', icone: '💼', desc: 'Pagamento do mês: proventos, descontos e valor líquido', setores: ['financeiro'], fin: ['pag'],
    titulo: d => `Holerite — ${d.nome || ''} · ${MESES[+(d.mes || '').slice(5, 7) - 1] || ''}/${(d.mes || '').slice(0, 4)}`,
    novo: () => { const x = new Date(); return { mes: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`, prov: 'Salário base; ', descs: '', forma: 'PIX', data: hoje() }; },
    form: d => `<div class="g3">${lab('Nome', inp('nome', d.nome))}${lab('Função / cargo', inp('funcao', d.funcao, 'Ex.: Professor de Matemática'))}${lab('Mês de referência', inp('mes', d.mes, '', 'month'))}</div>
      <div class="g3">${lab('CPF', inp('cpf', d.cpf))}${lab('Admissão (opcional)', inp('adm', d.adm, '', 'date'))}${lab('Forma de pagamento', sel('forma', d.forma || 'PIX', ['PIX', 'Transferência', 'Dinheiro', 'Depósito']))}</div>
      <div class="g2">${lab('Proventos <small>(um por linha: descrição; valor)</small>', `<textarea id="prov" data-ed="sem" rows="5" placeholder="Salário base; 1.800,00&#10;Aulas extras (8h); 240,00">${esc(d.prov || '')}</textarea>`)}${lab('Descontos <small>(um por linha: descrição; valor)</small>', `<textarea id="descs" data-ed="sem" rows="5" placeholder="Faltas (1 dia); 60,00&#10;Adiantamento; 300,00">${esc(d.descs || '')}</textarea>`)}</div>
      <div class="g2">${lab('Data do pagamento', inp('data', d.data, '', 'date'))}${lab('Observações (opcional)', inp('obs', d.obs))}</div>`,
    campos: ['nome', 'funcao', 'mes', 'cpf', 'adm', 'forma', 'prov', 'descs', 'data', 'obs'],
    doc: d => { const par = t => (t || '').split('\n').map(l => l.split(';')).filter(x => x[0] && x[0].trim()).map(([a, v]) => [a.trim(), num((v || '').replace(/\./g, '')) || 0]);
      const P = par(d.prov), D = par(d.descs), tp = P.reduce((s2, x) => s2 + x[1], 0), td = D.reduce((s2, x) => s2 + x[1], 0), liq = tp - td; const [y, m] = (d.mes || '').split('-');
      const linhas = Math.max(P.length, D.length, 4);
      return `${cab('RECIBO DE PAGAMENTO DE SALÁRIO')}<table class="mapa-top"><tr><td class="mt-a"><small>REFERÊNCIA</small><b>${esc((MESES[+m - 1] || '').toUpperCase())} ${esc(y || '')}</b></td><td><small>NOME</small><b>${esc((d.nome || '—').toUpperCase())}</b></td><td><small>FUNÇÃO</small><b>${esc((d.funcao || '—').toUpperCase())}</b></td><td><small>CPF</small><b>${esc(d.cpf || '—')}</b></td></tr></table>
        <table class="mapa-t hol-t"><thead><tr><th>PROVENTOS</th><th class="hv">VALOR</th><th>DESCONTOS</th><th class="hv">VALOR</th></tr></thead><tbody>${Array.from({ length: linhas }, (_, i) => `<tr><td>${esc((P[i] || [])[0] || '')}</td><td class="hv">${P[i] ? brl(P[i][1]) : ''}</td><td>${esc((D[i] || [])[0] || '')}</td><td class="hv">${D[i] ? brl(D[i][1]) : ''}</td></tr>`).join('')}
        <tr class="hol-tot"><td>TOTAL DE PROVENTOS</td><td class="hv">${brl(tp)}</td><td>TOTAL DE DESCONTOS</td><td class="hv">${brl(td)}</td></tr></tbody></table>
        <div class="hol-liq"><span>VALOR LÍQUIDO A RECEBER</span><b>${brl(liq)}</b><small>${esc((reais(String(liq.toFixed(2)).replace('.', ',')) || '').replace(/^R\$ [\d.,]+ /, ''))}</small></div>
        <p class="doc-corpo dec" style="min-height:0">Declaro ter recebido do <b>INCENTIVO – SISTEMA DE EDUCAÇÃO BÁSICA LTDA</b> a importância líquida acima, referente aos meus serviços no mês de ${esc((MESES[+m - 1] || ''))} de ${esc(y || '')}, por ${esc(d.forma || '')}, dando plena quitação.</p>${d.obs ? `<p class="doc-rev">Obs.: ${esc(d.obs)}</p>` : ''}
        <p class="doc-data">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p><div class="doc-ass"><div><span></span><b>${esc(d.nome || 'Funcionário(a)')}</b><br>Recebedor(a)</div><div><span></span>Setor financeiro<br>Sistema de Ensino Incentivo</div></div>`; }
  };
  const LOC_TXT = `*CLÁUSULA 1ª – DO OBJETO.* O LOCADOR cede ao LOCATÁRIO, a título de locação, o uso do espaço descrito acima, nas dependências do Sistema de Ensino Incentivo, exclusivamente para a finalidade indicada neste contrato.

*CLÁUSULA 2ª – DO PRAZO E HORÁRIOS.* A locação vigora no período e nos dias e horários indicados acima. O uso fora desses horários depende de autorização prévia e por escrito da direção.

*CLÁUSULA 3ª – DO VALOR E PAGAMENTO.* O LOCATÁRIO pagará o valor indicado acima até a data de vencimento, mediante recibo emitido pela escola. O atraso implica multa de 2% e juros de 0,6% ao dia sobre o valor devido.

*CLÁUSULA 4ª – DA CONSERVAÇÃO.* O LOCATÁRIO se compromete a zelar pelo espaço, móveis e equipamentos, devolvendo-os nas mesmas condições em que os recebeu, respondendo por eventuais danos causados por si ou por terceiros sob sua responsabilidade.

*CLÁUSULA 5ª – DAS NORMAS DA ESCOLA.* O LOCATÁRIO e seus participantes deverão respeitar o Regimento e as normas de convivência e segurança da escola, sendo proibido o consumo de bebidas alcoólicas, cigarros e qualquer atividade ilícita nas dependências.

*CLÁUSULA 6ª – DA RESCISÃO.* Qualquer das partes poderá rescindir este contrato mediante aviso prévio de 15 (quinze) dias. O descumprimento de qualquer cláusula autoriza a rescisão imediata, sem prejuízo dos valores devidos.

*CLÁUSULA 7ª – DO FORO.* As partes elegem o Foro da Comarca de São Miguel do Guamá, Estado do Pará, para dirimir eventuais questões oriundas deste contrato.`;
  TIPOS.locacao = {
    nome: 'Contrato de locação de sala', icone: '🏢', desc: 'Aluguel de salas da escola para cursos, eventos e reuniões', setores: ['financeiro'], fin: ['alug'],
    titulo: d => `Locação — ${d.locatario || ''} · ${d.sala || ''}`,
    novo: () => ({ data: hoje(), venc: '05', periodicidade: 'Mensal' }),
    form: d => `<h4>Locatário</h4><div class="g3">${lab('Nome / razão social', inp('locatario', d.locatario))}${lab('CPF / CNPJ', inp('doc', d.doc))}${lab('Telefone', inp('tel', d.tel, '', 'tel'))}</div>
      <div class="g2">${lab('Endereço', inp('end', d.end))}${lab('RG (se pessoa física)', inp('rg', d.rg))}</div>
      <h4>Locação</h4><div class="g3">${lab('Sala / espaço', inp('sala', d.sala, 'Ex.: Sala 05 (térreo)'))}${lab('Finalidade', inp('fim', d.fim, 'Ex.: Curso preparatório'))}${lab('Capacidade (opcional)', inp('cap', d.cap))}</div>
      <div class="g3">${lab('Início', inp('ini', d.ini, '', 'date'))}${lab('Término', inp('ter', d.ter, '', 'date'))}${lab('Dias e horários', inp('horas', d.horas, 'Ex.: sábados, 8h às 12h'))}</div>
      <div class="g3">${lab('Valor (R$)', inp('valor', d.valor))}${lab('Cobrança', sel('periodicidade', d.periodicidade || 'Mensal', ['Mensal', 'Por dia de uso', 'Valor único']))}${lab('Vencimento (dia)', inp('venc', d.venc || '05'))}</div>
      ${lab('Cláusulas <small>(pode editar)</small>', txt('texto', d.texto || LOC_TXT, '', 12), 1)}
      <div class="g3">${lab('Data', inp('data', d.data, '', 'date'))}${lab('Testemunha 1', inp('t1', d.t1))}${lab('Testemunha 2', inp('t2', d.t2))}</div>`,
    campos: ['locatario', 'doc', 'tel', 'end', 'rg', 'sala', 'fim', 'cap', 'ini', 'ter', 'horas', 'valor', 'periodicidade', 'venc', 'texto', 'data', 't1', 't2'],
    doc: d => `${cab('CONTRATO DE LOCAÇÃO DE SALA')}<p class="ct-adm">LOCADOR: INCENTIVO – SISTEMA DE EDUCAÇÃO BÁSICA LTDA · CNPJ 07.869.021/0001-97 · Tv. Padre Sátiro, 442 — São Miguel do Guamá/PA</p>
      <div class="doc-b"><h4>Locatário</h4><div class="cfs">${campo('Nome / razão social', d.locatario, 3)}${campo('CPF / CNPJ', d.doc, 1.4)}</div><div class="cfs">${campo('Endereço', d.end, 3)}${campo('RG', d.rg, 1)}${campo('Telefone', d.tel, 1.2)}</div></div>
      <div class="doc-b"><h4>Locação</h4><div class="cfs">${campo('Sala / espaço', d.sala, 2)}${campo('Finalidade', d.fim, 2)}${campo('Capacidade', d.cap, 1)}</div><div class="cfs">${campo('Início', fmt(d.ini), 1)}${campo('Término', fmt(d.ter), 1)}${campo('Dias e horários', d.horas, 2.4)}</div>
        <div class="cfs">${campo('Valor', reais(d.valor) || d.valor, 3)}${campo('Cobrança', d.periodicidade, 1)}${campo('Vencimento', d.venc ? 'dia ' + d.venc : '', 1)}</div></div>
      <div class="doc-corpo dec ct-cl">${neg(d.texto || LOC_TXT)}</div>
      <p class="doc-data">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p>
      <div class="doc-ass"><div><span></span><b>INCENTIVO – SISTEMA DE EDUCAÇÃO BÁSICA LTDA</b><br>Locador</div><div><span></span><b>${esc(d.locatario || 'LOCATÁRIO')}</b><br>Locatário</div><div><span></span>${esc(d.t1 || 'Testemunha 1')}</div><div><span></span>${esc(d.t2 || 'Testemunha 2')}</div></div>`
  };
  /* ---------- avaliação institucional (fim de ano): professores e alunos ---------- */
  const ESC = ['Ótimo', 'Bom', 'Regular', 'Ruim'], ESC_NA = [...ESC, 'N/A'], FREQ = ['Sempre', 'Às vezes', 'Raramente'];
  const AV_PROF = `GESTÃO E ORGANIZAÇÃO
Direção da escola (apoio, abertura ao diálogo)
Coordenação pedagógica (acompanhamento e orientação)
Retorno (feedback) que recebo sobre o meu trabalho
Secretaria (atendimento e agilidade)
Comunicação interna (avisos, prazos, informações)
Planejamento e calendário escolar
Reuniões pedagógicas e formações
ENSINO E APRENDIZAGEM
Proposta pedagógica da escola (objetivos claros)
Autonomia para planejar e conduzir as aulas
Sistema de avaliação (provas, simulados, recuperação)
Material didático / apostilas
Plataforma digital e lançamento de notas
Número de alunos por turma
Tempo para planejamento e correções
CONDIÇÕES DE TRABALHO
Estrutura das salas (carteiras, quadro, iluminação)
Climatização / ventilação
Recursos tecnológicos (projetor, internet, impressão)
Sala dos professores (descanso e trabalho)
Limpeza, conservação e segurança
Valorização profissional e pagamentos em dia
CONVIVÊNCIA
Disciplina e comportamento dos alunos
Apoio da escola em casos de indisciplina
Relacionamento entre colegas de trabalho
Participação das famílias
Apoio a alunos com necessidades especiais (AEE)`;
  const AUTO_PROF = `Cumpri o planejamento e o conteúdo previsto
Entreguei diários, notas e planejamentos no prazo
Fui pontual e assíduo(a)
Usei estratégias variadas (jogos, tecnologia, práticas)
Acompanhei de perto os alunos com dificuldade
Mantive bom diálogo com famílias e coordenação`;
  const AV_ALU = `PROFESSORES E AULAS
Os professores explicam bem o conteúdo
Os professores tiram minhas dúvidas
Os professores são pontuais e organizados
Os professores me tratam com respeito
As aulas são interessantes (exemplos, jogos, tecnologia)
MATERIAL E AVALIAÇÕES
Material didático (livros / apostilas)
As provas cobram o que foi ensinado
Recebo as notas e as correções com explicação
Trabalhos e atividades de casa
Simulados e aulas de reforço
Plataforma digital / aplicativo da escola
ESCOLA
Salas de aula (carteiras, quadro, iluminação)
Climatização / ventilação
Banheiros e bebedouros
Limpeza da escola
Intervalo / cantina
Eventos (jogos internos, feiras, festas)
ATENDIMENTO E CONVIVÊNCIA
Coordenação e direção
Secretaria
Sou avisado(a) com antecedência sobre provas e eventos
Respeito entre os colegas (sem bullying)
Sinto-me seguro(a) e bem nesta escola
Tenho com quem conversar quando tenho um problema`;
  const AUTO_ALU = `Presto atenção nas aulas
Faço as tarefas de casa
Estudo para as provas
Peço ajuda quando não entendo
Respeito os professores e os colegas`;
  const DISC_PAD = 'Língua Portuguesa\nLiteratura\nRedação\nMatemática\nCiências / Biologia\nFísica\nQuímica\nHistória\nGeografia\nEstudos Amazônicos\nFilosofia\nSociologia\nInglês\nArte\nEducação Física\nEducação Financeira\nEmpreendedorismo';
  const SEGS_AV = ['Educação Infantil', 'Fund. Anos Iniciais', 'Fund. Anos Finais', 'Ensino Médio', 'Pré-vestibular'];
  const FORM_PROF = ['Tecnologia e inteligência artificial em sala', 'Inclusão e AEE', 'Gestão de sala e indisciplina', 'Avaliação e recuperação da aprendizagem', 'Metodologias ativas', 'Saúde emocional do professor', 'Preparação para ENEM e vestibulares', 'Outro: ________________'];
  const PRIO_PROF = ['Estrutura e climatização', 'Material didático', 'Tecnologia e internet', 'Disciplina dos alunos', 'Formação dos professores', 'Valorização e salários', 'Comunicação interna', 'Participação das famílias', 'Inclusão (AEE)', 'Eventos e projetos'];
  const QUER_ALU = ['Mais aulas de reforço', 'Mais simulados e aulões', 'Aulas de campo e passeios', 'Esportes e jogos internos', 'Feira de ciências', 'Clubes (leitura, robótica, xadrez)', 'Orientação profissional', 'Mais aulas com tecnologia'];
  const SAIDA_ALU = ['Mudança de cidade ou escola', 'Valor da mensalidade', 'Vou concluir os estudos', 'Outro'];
  const linhasAv = t => (t || '').split('\n').map(x => x.trim()).filter(Boolean);
  const ehGrupo = l => l === l.toUpperCase() && /[A-ZÁÉÍÓÚÇ]/.test(l);
  const COR_AV = { 'Ótimo': '#1b8a5a', 'Bom': '#1e4fb8', 'Regular': '#d08a00', 'Ruim': '#c62828', 'N/A': '#7d8aa5', 'Sempre': '#1b8a5a', 'Às vezes': '#d08a00', 'Raramente': '#c62828', 'Tenho dificuldade': '#7b4fb8', 'Total': '#0b1f4d', '% positivo': '#0b1f4d' };
  const blocoAv = (itens, sc = ESC, tit = 'Avalie cada item marcando um X', cls = '', apur) => {
    const cols = apur ? [...sc, 'Total', '% positivo'] : sc; let g = 0;
    const h = linhasAv(itens).map(l => ehGrupo(l) ? `<tr class="avg"><td colspan="${cols.length + 1}"><span class="avg-n">${String(++g).padStart(2, '0')}</span>${esc(l)}</td></tr>` : `<tr><td class="avi">${esc(l)}</td>${cols.map(e => apur ? '<td class="avn"></td>' : `<td class="avc"><i style="border-color:${COR_AV[e] || '#1e4fb8'}"></i></td>`).join('')}</tr>`).join('');
    return `<table class="av-t${cls ? ' ' + cls : ''}${apur ? ' av-ap' : ''}"><thead><tr><th class="avi">${esc(tit)}</th>${cols.map(e => `<th style="background:${COR_AV[e] || '#1e4fb8'};color:#ffffff">${esc(e)}</th>`).join('')}</tr></thead><tbody>${h}</tbody></table>`; };
  const abertas = (qs, n = 3) => qs.map((q, k) => `<div class="av-ab"><div class="av-abq"><span class="av-n">${k + 1}</span><b>${esc(q)}</b></div><div class="av-abl">${'<i></i>'.repeat(n)}</div></div>`).join('');
  const marca = (q, ops, obs) => `<p class="av-ck"><b>${esc(q)}</b>${obs ? ` <small>${esc(obs)}</small>` : ''}<br>${ops.map(o => `<span>☐ ${esc(o)}</span>`).join('&nbsp;&nbsp;&nbsp; ')}</p>`;
  const NPS_COR = i => i < 7 ? 'background:#fdecea;color:#c62828' : i < 9 ? 'background:#fff3d1;color:#a86b00' : 'background:#dff3e8;color:#1b8a5a';
  const npsLinha = () => `<tr>${Array.from({ length: 11 }, (_, i) => `<td width="9%" style="${NPS_COR(i)}">${i}</td>`).join('')}</tr>`;
  const nps = q => `<p class="av-ck"><b>${esc(q)}</b> <small>(circule uma nota)</small></p><table class="av-nps">${npsLinha()}</table><p class="av-nps-l"><span style="color:#c62828">0 a 6: não indicaria</span> · <span style="color:#a86b00">7 e 8: talvez</span> · <span style="color:#1b8a5a">9 e 10: com certeza</span></p>`;
  const contagem = (tit, ops) => `<table class="av-t av-ap av-cont"><thead><tr><th class="avi">${esc(tit)}</th><th style="background:#0b1f4d;color:#ffffff">Total</th></tr></thead><tbody>${ops.map(o => `<tr><td class="avi">${esc(o.replace(/:\s*_+$/, ''))}</td><td class="avn"></td></tr>`).join('')}</tbody></table>`;
  const proxAno = d => (+d.ano || new Date().getFullYear()) + 1;
  const entrega = d => `<p class="av-instr"><b>Como responder:</b> marque um X em cada linha${d.na ? ' (N/A = não se aplica / não sei avaliar)' : ''}. Entregue até <b>${d.prazo ? esc(fmt(d.prazo)) : '____/____'}</b> ${esc(d.local || 'na coordenação pedagógica')}.</p>`;
  const apuracao = (d, pub, blocos, conts, abertasT) => `${cab('APURAÇÃO DA AVALIAÇÃO — ' + pub.toUpperCase())}<p class="av-int"><b>Folha de apuração — uso da coordenação.</b> Conte as marcações de todos os questionários e anote os totais em cada linha. <b>% positivo</b> = (Ótimo + Bom) ÷ total de respostas × 100. Itens com menos de 60% merecem um plano de ação.</p>
      <div class="cfs av-id">${campo('Questionários recebidos', '', 1.3)}${campo('Público', pub, 1)}${campo('Apurado por', '', 2)}${campo('Data', '', 1)}</div>
      ${blocos.map(([it, sc, t]) => blocoAv(it, sc, t, '', 1)).join('')}
      <p class="av-sec">RECOMENDAÇÃO (0 A 10) — QUANTOS MARCARAM CADA NOTA</p><table class="av-nps av-npsa">${npsLinha()}<tr>${Array.from({ length: 11 }, () => '<td width="9%">&nbsp;</td>').join('')}</tr></table>
      <p class="av-nps-l">Nota de recomendação = % de notas 9 e 10 − % de notas 0 a 6. Acima de 50 é muito bom; abaixo de 0 pede atenção.</p>
      ${conts.map(([t, o]) => contagem(t, o)).join('')}
      <div class="av-abs">${abertas(abertasT)}</div>
      <div class="doc-ass"><div><span></span>Coordenação pedagógica</div><div><span></span>Direção</div></div>`;
  TIPOS.avprof = {
    nome: 'Avaliação da escola — professores', icone: '🗳️', desc: 'Questionário de fim de ano para os professores avaliarem o Incentivo, se autoavaliarem e planejarem o próximo ano (com folha de apuração)', setores: ['coordenacao'],
    titulo: d => `${d.folha === 'Folha de apuração' ? 'Apuração — ' : ''}Avaliação institucional ${d.ano || ''} — professores`,
    novo: () => ({ ano: String(new Date().getFullYear()), itens: AV_PROF, auto: AUTO_PROF, ident: 'opcional', folha: 'Questionário', data: hoje() }),
    form: d => `<div class="g3">${lab('Ano', inp('ano', d.ano))}${lab('Identificação', sel('ident', d.ident || 'opcional', ['opcional', 'anônima']))}${lab('Imprimir', sel('folha', d.folha || 'Questionário', ['Questionário', 'Folha de apuração']))}</div>
      <div class="g2">${lab('Entregar até', inp('prazo', d.prazo, '', 'date'))}${lab('Onde entregar', inp('local', d.local, 'na coordenação pedagógica'))}</div>
      ${lab('Itens avaliados <small>(um por linha; linhas em MAIÚSCULAS viram título de grupo)</small>', `<textarea id="itens" data-ed="sem" rows="14">${esc(d.itens || AV_PROF)}</textarea>`, 1)}
      ${lab('Autoavaliação do professor <small>(um por linha)</small>', `<textarea id="auto" data-ed="sem" rows="6">${esc(d.auto == null ? AUTO_PROF : d.auto)}</textarea>`, 1)}
      ${lab('Mensagem de abertura (opcional)', inp('msg', d.msg, 'Ex.: Sua opinião é muito importante para construirmos um ano ainda melhor!'), 1)}`,
    campos: ['ano', 'ident', 'folha', 'prazo', 'local', 'itens', 'auto', 'msg', 'data'],
    doc: d => { const px = proxAno(d), auto = d.auto == null ? AUTO_PROF : d.auto;
      const abs = ['O que a escola faz de melhor? (pontos positivos)', 'O que precisa melhorar? (seja específico)', `Que sugestões você dá para ${px}?`, 'De que você precisa para trabalhar melhor? (recursos, apoio, formação)'];
      if (d.folha === 'Folha de apuração') return apuracao(d, 'Professores', [[d.itens || AV_PROF, ESC_NA, 'Item avaliado'], ...(linhasAv(auto).length ? [[auto, FREQ, 'Autoavaliação']] : [])],
        [['Segmento em que atua', SEGS_AV], [`Temas de formação para ${px}`, FORM_PROF], [`Prioridades para ${px}`, PRIO_PROF], [`Pretende continuar em ${px}?`, ['Sim', 'Não', 'Ainda não sei']]], ['Pontos positivos mais citados', 'O que mais pediram para melhorar', 'Plano de ação: o que faremos e quem será o responsável']);
      return `${cab('AVALIAÇÃO INSTITUCIONAL')}<p class="av-int"><b>Professor(a), sua opinião é muito importante!</b> ${esc(d.msg || `Ajude-nos a avaliar o ano letivo de ${d.ano || ''} e a construir um Incentivo ainda melhor em ${px}. Responda com sinceridade.`)}</p>
      ${entrega({ ...d, na: 1 })}
      ${d.ident === 'anônima' ? '<p class="av-anon">🔒 Esta avaliação é anônima — não é preciso se identificar.</p>' : `<div class="cfs av-id">${campo('Nome (opcional)', '', 3)}${campo('Disciplina(s)', '', 2)}</div>`}
      ${marca('Segmento(s) em que atua:', SEGS_AV)}${marca('Tempo no Incentivo:', ['Primeiro ano', '2 a 3 anos', '4 anos ou mais'])}
      ${blocoAv(d.itens || AV_PROF, ESC_NA)}
      ${linhasAv(auto).length ? blocoAv(auto, FREQ, `Autoavaliação — meu trabalho em ${d.ano || ''}`, 'av-auto') : ''}
      <p class="av-sec">PLANEJANDO ${px}</p>
      ${marca(`Em quais temas você gostaria de receber formação em ${px}?`, FORM_PROF, '(marque quantos quiser)')}
      ${marca(`Quais devem ser as prioridades da escola para ${px}?`, PRIO_PROF, '(marque até 3)')}
      ${nps('De 0 a 10, o quanto você recomendaria o Incentivo como lugar para trabalhar?')}
      ${marca(`Você pretende continuar no Incentivo em ${px}?`, ['Sim', 'Não', 'Ainda não sei'])}
      <div class="av-abs">${abertas(abs)}</div>
      <p class="av-dev">As respostas serão lidas somente pela direção e analisadas em conjunto. Os resultados e as ações de melhoria serão apresentados na Jornada Pedagógica de ${px}.</p>
      <p class="av-fim">Obrigado pela colaboração! 💙 — Direção do Sistema de Ensino Incentivo</p>`; }
  };
  TIPOS.avaluno = {
    nome: 'Avaliação da escola — alunos', icone: '📝', desc: 'Questionário de fim de ano para os alunos avaliarem professores, material, estrutura e bem-estar (com folha de apuração)', setores: ['coordenacao'],
    titulo: d => `${d.folha === 'Folha de apuração' ? 'Apuração — ' : ''}Avaliação institucional ${d.ano || ''} — alunos`,
    novo: () => ({ ano: String(new Date().getFullYear()), itens: AV_ALU, auto: AUTO_ALU, discs: DISC_PAD, ident: 'anônima', folha: 'Questionário', data: hoje() }),
    form: d => `<div class="g3">${lab('Ano', inp('ano', d.ano))}${lab('Identificação', sel('ident', d.ident || 'anônima', ['anônima', 'opcional']))}${lab('Imprimir', sel('folha', d.folha || 'Questionário', ['Questionário', 'Folha de apuração']))}</div>
      <div class="g2">${lab('Entregar até', inp('prazo', d.prazo, '', 'date'))}${lab('Onde entregar', inp('local', d.local, 'ao professor da turma'))}</div>
      ${lab('Itens avaliados <small>(um por linha; linhas em MAIÚSCULAS viram título de grupo)</small>', `<textarea id="itens" data-ed="sem" rows="14">${esc(d.itens || AV_ALU)}</textarea>`, 1)}
      ${lab('Autoavaliação do aluno <small>(um por linha)</small>', `<textarea id="auto" data-ed="sem" rows="5">${esc(d.auto == null ? AUTO_ALU : d.auto)}</textarea>`, 1)}
      ${lab('Disciplinas para avaliar os professores <small>(uma por linha; deixe vazio para não incluir)</small>', `<textarea id="discs" data-ed="sem" rows="6">${esc(d.discs == null ? DISC_PAD : d.discs)}</textarea>`, 1)}
      ${lab('Mensagem de abertura (opcional)', inp('msg', d.msg), 1)}`,
    campos: ['ano', 'ident', 'folha', 'prazo', 'local', 'itens', 'auto', 'discs', 'msg', 'data'],
    doc: d => { const px = proxAno(d), ds = linhasAv(d.discs == null ? DISC_PAD : d.discs), auto = d.auto == null ? AUTO_ALU : d.auto, DISC_C = [...ESC, 'Tenho dificuldade'];
      if (d.folha === 'Folha de apuração') return apuracao(d, 'Alunos', [[d.itens || AV_ALU, ESC, 'Item avaliado'], ...(linhasAv(auto).length ? [[auto, FREQ, 'Autoavaliação dos alunos']] : []), ...(ds.length ? [[ds.join('\n'), DISC_C, 'Professor(a) de…']] : [])],
        [['Bullying neste ano', ['Não', 'Sim, sofri', 'Sim, presenciei']], [`O que querem ter em ${px}`, QUER_ALU], [`Pretende estudar aqui em ${px}?`, ['Sim', 'Não', 'Ainda não sei']], ['Motivo de saída', SAIDA_ALU]], ['Do que os alunos mais gostam', 'O que mais pediram para melhorar', 'Plano de ação: o que faremos e quem será o responsável']);
      return `${cab('AVALIAÇÃO DA ESCOLA')}<p class="av-int"><b>Querido(a) aluno(a), queremos ouvir você!</b> ${esc(d.msg || `Responda com sinceridade: sua opinião vai ajudar o Incentivo a ficar ainda melhor em ${px}.`)} <b>Obrigado pela sua participação! 💙</b></p>
        ${entrega({ ...d, local: d.local || 'ao professor da turma' })}
        ${d.ident === 'anônima' ? `<div class="cfs av-id">${campo('Série / turma', '', 1)}${campo('Turno', '', 1)}</div><p class="av-anon">🔒 Não escreva seu nome — esta avaliação é anônima.</p>` : `<div class="cfs av-id">${campo('Nome (opcional)', '', 3)}${campo('Série / turma', '', 1.4)}${campo('Turno', '', 1)}</div>`}
        ${marca('Há quanto tempo você estuda no Incentivo?', ['Este é o 1º ano', '2 a 3 anos', '4 anos ou mais'])}
        ${blocoAv(d.itens || AV_ALU)}
        ${ds.length ? blocoAv(ds.join('\n'), DISC_C, 'Professor(a) de… (avalie só as disciplinas que você tem)', 'av-d') : ''}
        ${linhasAv(auto).length ? blocoAv(auto, FREQ, 'Sobre você — seja sincero(a)', 'av-auto') : ''}
        <p class="av-sec">QUEREMOS SABER MAIS</p>
        ${marca('Neste ano, você sofreu ou presenciou bullying na escola?', ['Não', 'Sim, sofri', 'Sim, presenciei'])}
        <p class="av-nota">Se quiser conversar sobre isso, procure a coordenação. Você não está sozinho(a). 💙</p>
        ${marca(`O que você gostaria de ter no Incentivo em ${px}?`, QUER_ALU, '(marque até 3)')}
        ${nps('De 0 a 10, você indicaria o Incentivo para um amigo?')}
        <p class="av-ck"><b>Você pretende estudar no Incentivo em ${px}?</b><br><span>☐ Sim</span>&nbsp;&nbsp;&nbsp; <span>☐ Não</span>&nbsp;&nbsp;&nbsp; <span>☐ Ainda não sei</span><br><b>Se não, por quê?</b> ${SAIDA_ALU.map(o => `<span>☐ ${esc(o)}</span>`).join('&nbsp;&nbsp; ')}</p>
        <div class="av-abs">${abertas(['Do que você mais gosta no Incentivo?', 'O que precisa melhorar? Deixe também um recado ou sugestão para os professores e a direção.'], 3)}</div>`; }
  };
  /* ---------- equipe do ano (lista de professores por segmento e corpo administrativo) ---------- */
  const EQ_SEC = `## EDUCAÇÃO INFANTIL: MATERNAL, PRÉ I E PRÉ II | ANO
; MATERNAL (03 ANOS)
; PRÉ I (04 ANOS)
; PRÉ II (05 ANOS)
; EDUCAÇÃO FÍSICA: MATERNAL, PRÉ I E PRÉ II
; LÍNGUA INGLESA: MATERNAL, PRÉ I E PRÉ II
## ENSINO FUNDAMENTAL — ANOS INICIAIS | ANO
; 1º ANO
; 2º ANO
; 3º ANO
; 4º ANO
; 5º ANO
; EDUCAÇÃO FÍSICA: 1º AO 5º ANO
; LÍNGUA INGLESA: 1º AO 5º ANO
## ENSINO FUNDAMENTAL — ANOS FINAIS (6º AO 9º ANO) | COMPONENTE CURRICULAR
; LÍNGUA PORTUGUESA: 6º AO 9º ANO
; REDAÇÃO: 6º AO 9º ANO
; HISTÓRIA: 6º AO 9º ANO
; ESTUDOS AMAZÔNICOS: 6º AO 9º ANO
; GEOGRAFIA: 6º AO 9º ANO
; FILOSOFIA: 6º AO 9º ANO
; CIÊNCIAS: 6º AO 8º ANO
; QUÍMICA: 9º ANO
; FÍSICA: 9º ANO
; BIOLOGIA: 9º ANO
; MATEMÁTICA: 6º AO 9º ANO
; ENSINO DE ARTES: 6º AO 9º ANO
; EDUCAÇÃO FÍSICA: 6º AO 9º ANO
; LÍNGUA INGLESA: 6º AO 9º ANO
; EDUCAÇÃO FINANCEIRA
; EMPREENDEDORISMO
## NOVO ENSINO MÉDIO — 1ª, 2ª E 3ª SÉRIE (CONVÊNIO) | COMPONENTE CURRICULAR
; LÍNGUA PORTUGUESA: 1ª A 3ª SÉRIE
; LITERATURA: 1ª A 3ª SÉRIE
; REDAÇÃO: 1ª A 3ª SÉRIE
; ARTES: 1ª A 3ª SÉRIE
; INGLÊS: 1ª A 3ª SÉRIE
; HISTÓRIA: 1ª A 3ª SÉRIE
; GEOGRAFIA: 1ª A 3ª SÉRIE
; FILOSOFIA: 1ª A 3ª SÉRIE
; SOCIOLOGIA: 1ª A 3ª SÉRIE
; MATEMÁTICA: 1ª A 3ª SÉRIE
; FÍSICA: 1ª A 3ª SÉRIE
; QUÍMICA: 1ª A 3ª SÉRIE
; BIOLOGIA: 1ª A 3ª SÉRIE
; EDUCAÇÃO FÍSICA: 1ª A 3ª SÉRIE
; EDUCAÇÃO FINANCEIRA
; EMPREENDEDORISMO
## PRÉ-VESTIBULAR — TURMA DA TARDE | COMPONENTE CURRICULAR
; LÍNGUA PORTUGUESA
; LITERATURA
; REDAÇÃO
; INGLÊS
; HISTÓRIA
; GEOGRAFIA
; FILOSOFIA
; SOCIOLOGIA
; MATEMÁTICA
; FÍSICA
; QUÍMICA
; BIOLOGIA
## PRÉ-VESTIBULAR — TURMA DE SÁBADO (MANHÃ) | COMPONENTE CURRICULAR
; LÍNGUA PORTUGUESA
; LITERATURA
; REDAÇÃO
; INGLÊS
; HISTÓRIA
; GEOGRAFIA
; FILOSOFIA
; SOCIOLOGIA
; MATEMÁTICA
; FÍSICA
; QUÍMICA
; BIOLOGIA`;
  const EQ_ADM = `Gestor; 
Diretor(a) pedagógico(a); 
Coordenação pedagógica — Educação Infantil e Anos Iniciais; 
Coordenação pedagógica — Anos Finais e Ensino Médio; 
Coordenação pedagógica — 3ª série e Pré-vestibular; 
Coordenação da plataforma; 
Neuropsicopedagoga — Educação Especial; 
Secretaria e serviços gerais; 
Coordenação do material didático; 
Diagramação, impressões e gráfica; 
Administração e marketing; 
Financeiro e cantina; 
Serviços gerais / matrículas / financeiro; 
Serviços gerais; 
Serviços gerais / merendeiras (cantina); `;
  // lê o Word da relação de funcionários (tabelas Nº / Nome / Ano ou Componente / Assinatura)
  async function importaEquipe(arq) {
    if (!window.mammoth) await new Promise((ok, er) => { const sc = document.createElement('script'); sc.src = 'assets/vendor/mammoth.browser.min.js'; sc.onload = ok; sc.onerror = er; document.head.append(sc); });
    const html = (await mammoth.convertToHtml({ arrayBuffer: await arq.arrayBuffer() })).value; const dv = document.createElement('div'); dv.innerHTML = html;
    const limpa = t => (t || '').replace(/\s+/g, ' ').trim(); const secs = []; let tit = '', adm = [], modoAdm = false, cargo = '';
    for (const el of dv.children) {
      const t = limpa(el.textContent); if (!t) continue;
      if (el.tagName === 'TABLE') { const rows = [...el.querySelectorAll('tr')].map(tr => [...tr.children].map(td => limpa(td.textContent)));
        const cab2 = rows.find(r => r.some(c => /NOME/i.test(c))) || []; const col = cab2.find(c => /ANO|COMPONENTE/i.test(c)) || 'COMPONENTE CURRICULAR';
        const linhas = rows.filter(r => /^\d+$/.test(r[0] || '') && (r[1] || r[2])).map(r => `${r[1] || ''}; ${r[2] || ''}`);
        if (linhas.length) { if (secs.length && !tit) secs[secs.length - 1].l.push(...linhas); else secs.push({ t: (tit || 'PROFESSORES') + ' | ' + (/ANO/i.test(col) && !/COMPONENTE/i.test(col) ? 'ANO' : 'COMPONENTE CURRICULAR'), l: linhas }); tit = ''; }
        continue; }
      if (/ESTRUTURA DO CORPO/i.test(t)) { modoAdm = true; continue; }
      if (modoAdm) { const ehCargo = !/^PROF/i.test(t) && (/GESTOR|DIRETOR|COORDENA|NEUROPSICO|SECRETARIA|SERVI[ÇC]OS|DIAGRAMA|ADMINISTRA|FINANCEIRO|MATERIAL|PLATAFORMA|VESTIBULAR|ENSINO|EDUCA|CANTINA|MERENDEIR|^E$/i.test(t)); if (ehCargo) cargo = (cargo ? cargo + ' ' : '') + t; else if (cargo) { adm.push(`${cargo.replace(/\s+E\s*$/i, '').replace(/\.$/, '')}; ${t}`); cargo = ''; } continue; }
      if (/^LISTA DOS PROFESSORES/i.test(t) || /EQUIPE DO INCENTIVO|Autoriza|E-mail|Sistema de Ensino Incentivo Trav/i.test(t)) continue;
      if (/INFANTIL|FUNDAMENTAL|MÉDIO|MEDIO|VESTIBULAR|CONVÊNIO/i.test(t)) tit = t.replace(/\s*-\s*(l{1,3})\b/g, (m, x) => ' ' + 'I'.repeat(x.length)).replace(/[,.]\s*$/, '').toUpperCase();
    }
    return { secoes: secs.map(x => '## ' + x.t + '\n' + x.l.join('\n')).join('\n'), adm: adm.join('\n') };
  }
  const EQ_DATAS = `Jornada pedagógica; 
Entrega do planejamento anual à coordenação; 
Início das aulas; 
Primeira reunião de pais; 
Fim do 1º bimestre e entrega das notas; `;
  const EQ_COMB = `Chegar com 10 minutos de antecedência e registrar a frequência diariamente.
Entregar planejamentos, provas e atividades à coordenação dentro dos prazos.
Manter diários, notas e frequência dos alunos sempre atualizados na plataforma.
Avisar a coordenação com antecedência sobre faltas, para organizar a substituição.
Falar com as famílias somente pelos canais oficiais da escola e com a coordenação ciente.
Usar o celular em sala apenas para fins pedagógicos.
Zelar pelos materiais, equipamentos e pela organização das salas.
Tratar alunos, famílias e colegas com respeito e manter sigilo sobre informações dos alunos.`;
  const EQ_DOCS = `RG e CPF (cópias)
Comprovante de residência atualizado
Diploma ou certificado de formação (cópia)
Carteira de trabalho / PIS
Dados bancários ou chave PIX
Foto 3x4
Certidão de antecedentes criminais`;
  const segCurto = t => /INFANTIL/i.test(t) ? 'Educação Infantil' : /INICIAIS/i.test(t) ? 'Fund. Anos Iniciais' : /FINAIS/i.test(t) ? 'Fund. Anos Finais' : /M[ÉE]DIO/i.test(t) ? 'Ensino Médio' : /VESTIBULAR/i.test(t) ? (/TARDE/i.test(t) ? 'Pré-vestibular (tarde)' : /S[ÁA]BADO/i.test(t) ? 'Pré-vestibular (sábado)' : 'Pré-vestibular') : t.split(/[:—–(|]/)[0].trim();
  const chaveNome = n => n.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/^PROF(ESSOR)?A?\.?(º|ª)?\s+/, '').replace(/\s+/g, ' ').trim();
  TIPOS.equipe = {
    nome: 'Equipe do ano (professores e gestão)', icone: '👥', desc: 'Boas-vindas, quadro-resumo, professores por segmento com assinatura e contato, quadro geral por professor, corpo administrativo e combinados', setores: ['secretaria'],
    titulo: d => `Equipe do Incentivo ${d.ano || ''}`,
    novo: () => ({ ano: String(new Date().getFullYear() + (new Date().getMonth() > 9 ? 1 : 0)), secoes: EQ_SEC, adm: EQ_ADM, datas: EQ_DATAS, comb: EQ_COMB, docsrh: EQ_DOCS, data: hoje() }),
    form: d => `<div class="g2">${lab('Ano letivo', inp('ano', d.ano))}${lab('Importar do Word', `<label class="b">📄 Escolher arquivo .docx<input type="file" id="eqArq" accept=".docx" hidden></label>`)}</div>
      <p class="dica">Você pode importar a relação do ano anterior (Word) e só trocar o que mudou. Formato: <b>## TÍTULO DO SEGMENTO | ANO</b> (ou <b>| COMPONENTE CURRICULAR</b>) e, embaixo, uma linha por professor: <b>Nome; turma ou disciplina</b>.</p>
      ${lab('Mensagem de boas-vindas (opcional)', inp('msg', d.msg, 'Ex.: Sejam bem-vindos a mais um ano de muito trabalho e conquistas!'), 1)}
      ${lab('Professores por segmento', `<textarea id="secoes" data-ed="sem" rows="18">${esc(d.secoes || EQ_SEC)}</textarea>`, 1)}
      ${lab('Corpo administrativo e técnico <small>(uma linha por cargo: Cargo; Nome)</small>', `<textarea id="adm" data-ed="sem" rows="10">${esc(d.adm || EQ_ADM)}</textarea>`, 1)}
      ${lab('Datas importantes <small>(uma por linha: Evento; data — deixe a data vazia para preencher à mão)</small>', `<textarea id="datas" data-ed="sem" rows="5">${esc(d.datas == null ? EQ_DATAS : d.datas)}</textarea>`, 1)}
      ${lab('Combinados da equipe <small>(um por linha)</small>', `<textarea id="comb" data-ed="sem" rows="8">${esc(d.comb == null ? EQ_COMB : d.comb)}</textarea>`, 1)}
      ${lab('Documentos para entregar na secretaria <small>(um por linha)</small>', `<textarea id="docsrh" data-ed="sem" rows="6">${esc(d.docsrh == null ? EQ_DOCS : d.docsrh)}</textarea>`, 1)}`,
    campos: ['ano', 'msg', 'secoes', 'adm', 'datas', 'comb', 'docsrh', 'data'],
    depois: () => { $('#eqArq').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const r = await importaEquipe(f); if (r.secoes) $('#secoes').value = r.secoes; if (r.adm) $('#adm').value = r.adm; $('#secoes').dispatchEvent(new Event('input', { bubbles: true })); alert('Relação importada. Confira e ajuste o que mudou.'); } catch (x) { alert('Não consegui ler este arquivo.'); } }; },
    doc: d => { const secs = []; let cur = null; const ano = esc(d.ano || '');
      (d.secoes || '').split('\n').forEach(l => { l = l.trim(); if (!l) return; if (l.startsWith('##')) { const [t, c] = l.slice(2).split('|'); cur = { t: t.trim(), c: (c || 'COMPONENTE CURRICULAR').trim(), l: [] }; secs.push(cur); } else if (cur) { const [n, x] = l.split(';'); cur.l.push([(n || '').trim(), (x || '').trim()]); } });
      const adm = (d.adm || '').split('\n').map(l => l.split(';')).filter(x => x[0] && x[0].trim()).map(([c, n]) => [c.trim(), (n || '').trim()]);
      const datas = linhasAv(d.datas == null ? EQ_DATAS : d.datas).map(l => l.split(';').map(x => x.trim()));
      const comb = linhasAv(d.comb == null ? EQ_COMB : d.comb), docsrh = linhasAv(d.docsrh == null ? EQ_DOCS : d.docsrh);
      // quadro geral: junta as lotações de cada professor
      const pr = new Map(); secs.forEach(x => x.l.forEach(([n, c]) => { if (!n) return; const k = chaveNome(n); if (!pr.has(k)) pr.set(k, { n, l: [] }); pr.get(k).l.push(segCurto(x.t) + ' — ' + (c || '—')); }));
      const profs = [...pr.values()].sort((a, b) => chaveNome(a.n).localeCompare(chaveNome(b.n)));
      const quebra = ' style="break-before:page;page-break-before:always"';
      const faixa = (s, b) => FOLHA && FOLHA.faixa ? `<div class="eq-faixa arte" style="background-image:url(${FOLHA.faixa})"><small>${s}</small><b>${b}</b></div>` : `<div class="eq-faixa"><small>${s}</small><b>${b}</b></div>`;
      const resumo = secs.map(x => { const ns = new Set(x.l.filter(r => r[0]).map(r => chaveNome(r[0]))); return `<tr><td>${esc(segCurto(x.t))}</td><td align="center">${ns.size}</td><td align="center">${x.l.filter(r => r[0]).length}</td></tr>`; }).join('');
      const admN = adm.filter(a => a[1]).length;
      const capa = `<h2 class="eq-tit">EQUIPE DO INCENTIVO PARA ${ano}</h2>
        <p class="av-int"><b>Seja bem-vindo(a) ao ano letivo de ${ano}!</b> ${esc(d.msg || 'Este documento apresenta a nossa equipe, a lotação de cada professor e os combinados para começarmos o ano juntos e bem organizados.')} Ao assinar a lista do seu segmento, o(a) professor(a) confirma <b>a sua lotação</b> (turmas e componentes) e o <b>recebimento destas orientações</b>. Anote também o seu WhatsApp para os grupos da equipe.</p>
        ${faixa('VISÃO GERAL ' + ano, 'QUADRO-RESUMO DA EQUIPE')}
        <table class="eq-r"><thead><tr><th width="60%">SEGMENTO</th><th width="20%">PROFESSORES</th><th width="20%">LOTAÇÕES</th></tr></thead><tbody>${resumo}
          <tr class="eq-tot"><td>TOTAL DE PROFESSORES DIFERENTES</td><td align="center">${profs.length}</td><td align="center">${secs.reduce((s, x) => s + x.l.filter(r => r[0]).length, 0)}</td></tr>
          ${adm.length ? `<tr class="eq-tot"><td>CORPO ADMINISTRATIVO E TÉCNICO (cargos)</td><td align="center">${admN || adm.length}</td><td align="center">—</td></tr>` : ''}</tbody></table>
        ${datas.length ? `${faixa('ANOTE NA AGENDA', 'DATAS IMPORTANTES DO INÍCIO DO ANO')}<table class="eq-r"><thead><tr><th width="72%">EVENTO</th><th width="28%">DATA</th></tr></thead><tbody>${datas.map(([e, dt]) => `<tr><td>${esc(e)}</td><td align="center">${esc(dt || '') || '____/____/______'}</td></tr>`).join('')}</tbody></table>` : ''}`;
      const post = (r, k) => { const n = String(k + 1).padStart(2, '0');
        if (!r) return `<div class="eq-post eq-novo"><div class="eq-pc" data-cor="#8a96ad"><span class="eq-pn">${n}</span><b>NOVO(A) PROFESSOR(A)</b></div><div class="eq-pt"><span class="eq-pl"><small>Nome e componente</small><i></i></span><span class="eq-pl"><small>WhatsApp</small><i></i></span><span class="eq-pl"><small>Assinatura</small><i></i></span></div></div>`;
        const key = icoDe(r[1] || ''), art = ART_D[key], g = GRAD_HEAD[key];
        const bg = `${art ? `url(assets/horario/post-${art}.jpg?v=1) center/cover,` : ''}${g ? `linear-gradient(180deg,${g[0]} 0%,${g[1]} 55%,${g[2]} 100%)` : 'linear-gradient(135deg,#0a2f86,#071c55)'}`;
        const tira = key === 'arte' ? 'linear-gradient(180deg,#e53935,#fb8c00,#fdd835,#43a047,#1e88e5,#8e24aa)' : key === 'ing' ? 'linear-gradient(180deg,#0648d0 0 50%,#ffffff 50% 60%,#d90e12 60%)' : '#ffd34d';
        return `<div class="eq-post"><div class="eq-pc" style="background:${bg}" data-cor="${g ? g[1] : '#0b2a6b'}"><i style="background:${tira}"></i><span class="eq-pn">${n}</span><b>${esc((r[1] || '').toUpperCase()) || '&nbsp;'}</b></div><div class="eq-pt"><b class="eq-pnm">${esc(r[0].toUpperCase())}</b><span class="eq-pl"><small>WhatsApp</small><i></i></span><span class="eq-pl"><small>Assinatura</small><i></i></span></div></div>`; };
      const tab = x => `<div class="eq-sec"${quebra}>${faixa(`LISTA DOS PROFESSORES ${/ANO/.test(x.c) && !/COMPONENTE/.test(x.c) ? 'POR SEGMENTO E TURMA' : 'POR COMPONENTE CURRICULAR'} ${ano}`, esc(x.t))}
        <div class="eq-posts">${x.l.map((r, k) => post(r, k)).join('')}${(x.l.length % 2 ? [0] : [0, 1]).map(k => post(null, x.l.length + k)).join('')}</div>
        <p class="eq-obs">Ao assinar, confirmo minha lotação para ${ano} e o recebimento das orientações da equipe.</p></div>`;
      const geral = profs.length ? `<div class="eq-sec"${quebra}>${faixa('TODAS AS TURMAS E COMPONENTES DE CADA PROFESSOR ' + ano, 'QUADRO GERAL POR PROFESSOR')}
        <table class="eq-r eq-g"><thead><tr><th width="5%">Nº</th><th width="33%">PROFESSOR(A)</th><th width="52%">LOTAÇÕES (SEGMENTO — TURMA OU COMPONENTE)</th><th width="10%">TOTAL</th></tr></thead><tbody>${profs.map((p, i) => `<tr><td align="center">${String(i + 1).padStart(2, '0')}</td><td class="eq-n">${esc(p.n.toUpperCase())}</td><td class="eq-l">${p.l.map(esc).join('<br>')}</td><td align="center"><b>${p.l.length}</b></td></tr>`).join('')}</tbody></table>
        <p class="eq-obs">Confira se a sua carga está correta. Divergências devem ser comunicadas à coordenação antes do início das aulas.</p></div>` : '';
      const admH = adm.length ? `<div class="eq-sec"${quebra}>${faixa(ano, 'ESTRUTURA DO CORPO ADMINISTRATIVO E TÉCNICO')}<div class="eq-adm">${adm.map(([c, n]) => `<div class="eq-card"><small>${esc(c.toUpperCase())}</small><b>${esc(n) || '&nbsp;'}</b></div>`).join('')}</div></div>` : '';
      const orient = comb.length || docsrh.length ? `<div class="eq-sec"${quebra}>${faixa('PARA COMEÇARMOS BEM ' + ano, 'ORIENTAÇÕES PARA O ANO LETIVO')}
        ${comb.length ? `<p class="av-sec">COMBINADOS DA EQUIPE</p>${comb.map((c, i) => `<p class="eq-li"><b>${i + 1}.</b> ${esc(c)}</p>`).join('')}` : ''}
        ${docsrh.length ? `<p class="av-sec">DOCUMENTOS PARA ENTREGAR NA SECRETARIA (NOVOS PROFISSIONAIS OU ATUALIZAÇÃO)</p>${docsrh.map(c => `<p class="eq-li">☐ ${esc(c)}</p>`).join('')}` : ''}
        <p class="doc-data">${CIDADE.split(' —')[0]} — PA, ${d.data ? extenso(d.data) : `_____ de ____________________ de ${ano}`}.</p>
        <div class="doc-ass"><div><span></span>Direção</div><div><span></span>Coordenação pedagógica</div></div></div>` : '';
      return `${cab('EQUIPE DO INCENTIVO ' + (d.ano || ''))}${capa}${secs.map(tab).join('')}${geral}${admH}${orient}`; }
  };
  /* ---------- eventos: convite, lista de presença e escuta das famílias (PPP) ---------- */
  const SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const diaExt = dt => { if (!dt) return ''; const [y, m, dd] = dt.split('-').map(Number); const w = SEMANA[new Date(y, m - 1, dd).getDay()]; return `${w.charAt(0).toUpperCase() + w.slice(1)}, ${extenso(dt)}`; };
  const horaExt = h => { if (!h) return ''; const [a, b] = h.split(':'); return `${+a}h${b && b !== '00' ? b : ''}`; };
  const PUB_EV = ['Famílias (pais e responsáveis)', 'Funcionários', 'Professores', 'Toda a comunidade escolar'];
  const PPP_TXT = `O Projeto Político-Pedagógico (PPP) é o documento que define a identidade da nossa escola e orienta todo o trabalho educativo. Ele é construído coletivamente, e a sua participação é fundamental para decidirmos juntos os caminhos da educação dos nossos filhos.`;
  const PPP_CHAMADA = 'Venha construir com a gente a escola dos nossos filhos!';
  const MOT_FAM = [['🗣️', 'Sua voz conta', 'Você ajuda a decidir o que a escola deve priorizar.'], ['🤝', 'Escola e família juntas', 'A educação acontece em parceria, todos os dias.'], ['🌱', 'Um futuro melhor', 'O PPP guia o trabalho da escola nos próximos anos.']];
  const ICO_PROG = ['☕', '📘', '🎯', '💬', '✅', '⭐', '📌', '🎉'];
  const PPP_LEI = `De acordo com a Lei de Diretrizes e Bases da Educação Nacional (LDB – Lei nº 9.394/1996), a escola deve elaborar e executar sua proposta pedagógica articulando-se com as famílias e a comunidade (art. 12), observando os princípios da gestão democrática e da participação da comunidade escolar (art. 14).`;
  const PPP_PAUTA = `Acolhida e boas-vindas às famílias
O que é o PPP e por que ele é importante
Missão, visão e valores do Incentivo
Roda de conversa: que escola queremos?
Encaminhamentos e encerramento`;
  const OF_TXT = `Convidamos toda a equipe para a Oficina de Orientação da Biblioteca Digital SEI, a nova ferramenta da escola para criar, editar, imprimir e baixar documentos padronizados (avisos, declarações, boletins, horários, calendário, recibos e muito mais) pelo celular, tablet ou computador.

Traga o seu celular carregado: vamos praticar juntos!`;
  const OF_PAUTA = `Como acessar o site e salvá-lo na tela inicial do celular
Os setores: Secretaria, Coordenação, Financeiro, AEE, Avisos, Calendário e Horários
Criar um documento passo a passo e ver a prévia
Editar, salvar e baixar em PDF e em Word
Cuidados com os dados dos alunos e da equipe
Prática e tira-dúvidas`;
  const cartaoEv = d => `<table class="cv-ev" width="100%"><tr>${[['📅 DATA', diaExt(d.dia) || '____/____/______', 46], ['⏰ HORÁRIO', horaExt(d.hora) || '______', 18], ['📍 LOCAL', d.local || 'Sede do Sistema de Ensino Incentivo', 36]].map(([r, x, w]) => `<td width="${w}%" style="background:#0b2a6b;color:#ffffff"><small style="color:#ffd34d">${r}</small><br><b style="color:#ffffff">${esc(x)}</b></td>`).join('')}</tr></table>`;
  const conviteFam = d => { const pauta = linhasAv(d.pauta || ''), dt = (d.dia || '').split('-'), w = dt[2] ? SEMANA[new Date(+dt[0], +dt[1] - 1, +dt[2]).getDay()] : '';
    return `${cab('CONVITE')}<p class="fm-ola">Querida família,</p><h2 class="fm-tit">${esc(d.chamada || PPP_CHAMADA)}</h2>
      <div class="doc-corpo fm-txt">${br(d.texto || '')}</div>
      <table class="fm-ev" width="100%"><tr><td class="fm-dia" width="25%" align="center" style="background:#0b2a6b;color:#ffffff"><small style="color:#ffd34d">${esc(w.toUpperCase()) || 'DIA'}</small><br><b class="fm-dn" style="color:#ffffff;font-size:26pt">${dt[2] ? +dt[2] : '___'}</b><br><b style="color:#ffd34d">${dt[1] ? MESES[+dt[1] - 1].toUpperCase() : ''}</b></td><td width="2%"></td>
        <td class="fm-inf" width="73%"><p class="fm-l">⏰ <b>Horário:</b> ${esc(horaExt(d.hora)) || '__________'}</p><p class="fm-l">📍 <b>Local:</b> ${esc(d.local || 'Sede do Sistema de Ensino Incentivo')}</p><p class="fm-l">👪 <b>Para:</b> pais, mães e responsáveis</p><p class="fm-l">✨ <b>Evento:</b> ${esc(d.evento || '')}</p></td></tr></table>
      <p class="fm-sec">POR QUE PARTICIPAR?</p>
      <table class="fm-mot" width="100%"><tr>${MOT_FAM.map(([ic, t, x], i) => `<td width="32%" align="center" style="background:${['#e8f1ff', '#fff4d6', '#e3f5ec'][i]};color:#0b2a6b"><span class="fm-ic">${ic}</span><br><b>${t}</b><br><small style="color:#33415f">${x}</small></td>${i < 2 ? '<td width="2%"></td>' : ''}`).join('')}</tr></table>
      ${pauta.length ? `<p class="fm-sec">COMO VAI SER O NOSSO ENCONTRO</p><table class="fm-prog" width="100%">${pauta.map((x, i) => `<tr><td width="7%" align="center" class="fm-pi" style="background:#e8f1ff;color:#0b2a6b">${ICO_PROG[i] || '•'}</td><td width="93%">${esc(x)}</td></tr>`).join('')}</table>` : ''}
      <p class="fm-ppp"><b>💡 O que é o PPP?</b> É como o “mapa” da escola: mostra quem somos, aonde queremos chegar e como vamos chegar lá. E a família faz parte dessa construção!${d.lei ? `<br><small>${esc(d.lei)}</small>` : ''}</p>
      <p class="cv-fim">Sua presença faz toda a diferença. Esperamos por você! 💙</p>
      <p class="doc-fim fm-ass">${CIDADE.split(' —')[0]}, ${extenso(d.data)}.<br><b>${esc(d.assinante || 'A Direção')}</b></p>
      ${d.canhoto === 'Não' ? '' : `<div class="fm-can"><p class="fm-can-t">✂ CONFIRMAÇÃO DE PRESENÇA <small>(destaque e entregue ao professor da turma ou traga no dia)</small></p><table class="w-cfs fm-cant" width="100%"><tr><td width="50%"><small>Responsável</small><br>______________________________</td><td width="34%"><small>Aluno(a)</small><br>______________________</td><td width="16%"><small>Turma</small><br>_________</td></tr></table><p class="fm-can-o">☐ Estarei presente   ☐ Não poderei ir, mas quero contribuir</p></div>`}`; };
  TIPOS.convite = {
    nome: 'Convite para evento', icone: '💌', desc: 'Convite com data, horário, local, programação e base legal (reuniões, PPP, oficinas, eventos)', setores: ['coordenacao', 'avisos'],
    titulo: d => `Convite — ${d.evento || ''}`,
    novo: () => ({ data: hoje(), publico: PUB_EV[0], evento: 'Construção do Projeto Político-Pedagógico (PPP)', texto: PPP_TXT, lei: PPP_LEI, pauta: PPP_PAUTA, assinante: 'Gestão Educacional do Incentivo', copias: '1' }),
    form: d => `<div class="g2">${lab('Evento', inp('evento', d.evento, 'Ex.: Construção do PPP'))}${lab('Para', sel('publico', d.publico || PUB_EV[0], PUB_EV))}</div>
      <p class="dica">Modelos prontos: <button type="button" class="b" id="cvPPP">PPP com as famílias</button> <button type="button" class="b" id="cvOf">Oficina da Biblioteca Digital (funcionários)</button></p>
      <div class="g3">${lab('Dia do evento', inp('dia', d.dia, '', 'date'))}${lab('Horário', inp('hora', d.hora, '', 'time'))}${lab('Local', inp('local', d.local, 'Sede do Sistema de Ensino Incentivo'))}</div>
      ${lab('Frase de destaque (convite às famílias)', inp('chamada', d.chamada, PPP_CHAMADA), 1)}
      ${lab('Mensagem', txt('texto', d.texto, '', 7), 1)}
      ${lab('Programação / pauta <small>(um item por linha; deixe vazio para não mostrar)</small>', `<textarea id="pauta" data-ed="sem" rows="5">${esc(d.pauta || '')}</textarea>`, 1)}
      ${lab('Base legal ou observação em destaque (opcional)', `<textarea id="lei" data-ed="sem" rows="3">${esc(d.lei || '')}</textarea>`, 1)}
      <div class="g3">${lab('Quem assina', inp('assinante', d.assinante, 'Ex.: Gestão Educacional do Incentivo'))}${lab('Data do documento', inp('data', d.data, '', 'date'))}${lab('Convites por folha', sel('copias', d.copias || '1', ['1', '2']))}</div>${lab('Canhoto de confirmação (famílias)', sel('canhoto', d.canhoto || 'Sim', ['Sim', 'Não']))}`,
    campos: ['evento', 'publico', 'dia', 'hora', 'local', 'chamada', 'texto', 'pauta', 'lei', 'assinante', 'data', 'copias', 'canhoto'],
    depois: () => { const poe = (o) => { Object.entries(o).forEach(([k, x]) => { const el = $('#' + k); if (!el) return; el.value = x; }); $('#evento').dispatchEvent(new Event('input', { bubbles: true })); };
      $('#cvPPP').onclick = () => poe({ evento: 'Construção do Projeto Político-Pedagógico (PPP)', publico: PUB_EV[0], texto: PPP_TXT, lei: PPP_LEI, pauta: PPP_PAUTA, assinante: 'Gestão Educacional do Incentivo' });
      $('#cvOf').onclick = () => poe({ evento: 'Oficina de Orientação da Biblioteca Digital SEI', publico: 'Funcionários', texto: OF_TXT, lei: '', pauta: OF_PAUTA, assinante: 'Direção Pedagógica' }); },
    arte: d => { if (!/Fam/.test(d.publico || '')) return {}; const dt = (d.dia || '').split('-'); return { estilo: 'folha', titulo: 'Convite às Famílias', curto: 'Convite às Famílias', placa: { grande: dt[2] ? `${dt[2]}/${dt[1]}` : 'CONVITE', linhas: [dt[2] ? SEMANA[new Date(+dt[0], +dt[1] - 1, +dt[2]).getDay()].toUpperCase() : '', d.hora ? 'ÀS ' + horaExt(d.hora).toUpperCase() : ''] }, campos: [['Evento', (d.evento || '').replace(/\s*\(.*\)/, '')], ['Para', 'Pais, mães e responsáveis'], ['Local', d.local || 'Sede do SEI'], ['Horário', horaExt(d.hora)]] }; },
    doc: d => { if (/Fam/.test(d.publico || '') && d.copias !== '2') return conviteFam(d); const fam = /Fam/.test(d.publico || ''); const sauda = fam ? 'Senhores pais, mães e responsáveis,' : /Funcion/.test(d.publico || '') ? 'Prezada equipe de funcionários,' : /Profess/.test(d.publico || '') ? 'Prezados professores,' : 'Prezada comunidade escolar,';
      const pauta = linhasAv(d.pauta || ''), dois = d.copias === '2';
      const um = `<div class="doc-aviso">${cab('CONVITE')}<h2 class="cv-tit">${esc(d.evento || '')}</h2>
        <p class="doc-para">${sauda}</p><div class="doc-corpo cv-txt">${br(d.texto || '')}</div>
        ${cartaoEv(d)}
        ${!dois && pauta.length ? `<p class="av-sec">PROGRAMAÇÃO</p>${pauta.map((x, i) => `<p class="eq-li"><b>${i + 1}.</b> ${esc(x)}</p>`).join('')}` : ''}
        ${!dois && d.lei ? `<p class="cv-lei">${esc(d.lei)}</p>` : ''}
        <p class="cv-fim">${fam ? 'Contamos com a sua presença! A participação da família faz toda a diferença. 💙' : 'Contamos com a presença de todos! 💙'}</p>
        <p class="doc-fim">${CIDADE.split(' —')[0]}, ${extenso(d.data)}.<br><b>${esc(d.assinante || 'A Direção')}</b></p></div>`;
      return dois ? `<div class="doc-2">${um}<hr class="doc-corte">${um}</div>` : um; }
  };
  TIPOS.presenca = {
    nome: 'Lista de presença', icone: '🖊️', desc: 'Para reuniões, eventos, formações e oficinas (famílias ou equipe)', setores: ['coordenacao'],
    titulo: d => `Lista de presença — ${d.evento || ''}`,
    novo: () => ({ data: hoje(), publico: PUB_EV[0], evento: 'Construção do Projeto Político-Pedagógico (PPP)', linhas: '37' }),
    form: d => `<div class="g2">${lab('Evento', inp('evento', d.evento))}${lab('Participantes', sel('publico', d.publico || PUB_EV[0], PUB_EV))}</div>
      <div class="g3">${lab('Dia', inp('dia', d.dia, '', 'date'))}${lab('Horário', inp('hora', d.hora, '', 'time'))}${lab('Local', inp('local', d.local))}</div>
      <div class="g2">${lab('Responsável pelo evento', inp('resp', d.resp, 'Ex.: Direção Pedagógica'))}${lab('Linhas (páginas completas)', sel('linhas', d.linhas || '37', ['16', '37', '58', '79']))}</div>`,
    campos: ['evento', 'publico', 'dia', 'hora', 'local', 'resp', 'linhas', 'data'],
    arte: d => { if (!/Fam|comunidade/.test(d.publico || '')) return {}; const dt = (d.dia || '').split('-'); return { estilo: 'folha', titulo: 'Lista de Presença', curto: 'Lista de Presença', placa: { grande: dt[2] ? `${dt[2]}/${dt[1]}` : 'PRESENÇA', linhas: [dt[2] ? SEMANA[new Date(+dt[0], +dt[1] - 1, +dt[2]).getDay()].toUpperCase() : '', d.hora ? 'ÀS ' + horaExt(d.hora).toUpperCase() : ''] }, campos: [['Evento', (d.evento || '').replace(/\s*\(.*\)/, '')], ['Para', 'Pais, mães e responsáveis'], ['Local', d.local || 'Sede do SEI'], ['Responsável', d.resp || '']] }; },
    doc: d => { const fam = /Fam|comunidade/.test(d.publico || ''); const n = +d.linhas || 30;
      const cols = fam ? [['NOME DO RESPONSÁVEL', 31], ['ALUNO(A) E TURMA', 25], ['TELEFONE', 14], ['ASSINATURA', 25]] : [['NOME', 38], ['FUNÇÃO / SETOR', 24], ['ASSINATURA', 33]];
      const pags = []; for (let i = 0; i < n; i += i ? 21 : 16) pags.push(i); const por_ = p => p ? 21 : 16; const tot = 16 + 21 * (pags.length - 1);
      return pags.map((ini, p) => `<div class="pr-pag"${p ? ' style="break-before:page;page-break-before:always"' : ''}>${cab('LISTA DE PRESENÇA')}
        <h2 class="cv-tit">${esc(d.evento || '')}</h2>${fam && !p ? '<p class="fm-obr">Obrigado pela sua presença! A participação da família fortalece a nossa escola. 💙</p>' : ''}
        ${p || fam ? '' : `<table class="mapa-top"><tr><td class="mt-a"><small>DATA</small><b>${esc(fmt(d.dia)) || '___/___/_____'}</b></td><td><small>HORÁRIO</small><b>${esc(horaExt(d.hora)) || '&nbsp;'}</b></td><td><small>LOCAL</small><b>${esc((d.local || '').toUpperCase()) || '&nbsp;'}</b></td><td><small>RESPONSÁVEL</small><b>${esc((d.resp || '').toUpperCase()) || '&nbsp;'}</b></td></tr></table>`}
        <table class="eq-r pr-t"><thead><tr><th width="5%">Nº</th>${cols.map(([c, w]) => `<th width="${w}%">${c}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: Math.min(por_(p), tot - ini) }, (_, k) => `<tr class="pr-l"><td align="center">${String(ini + k + 1).padStart(2, '0')}</td>${cols.map(() => '<td></td>').join('')}</tr>`).join('')}</tbody></table>
        ${p === pags.length - 1 ? `<p class="eq-obs">Total de participantes: ______ · Conferido por: ______________________________</p>` : ''}</div>`).join(''); }
  };
  const ESC_PPP = ['💙 O que você mais valoriza no Incentivo hoje?', '🏫 Que escola queremos para os nossos filhos? O que não pode faltar?', '🤝 Como a família pode participar mais da vida escolar?', '💡 Deixe a sua sugestão para o nosso PPP'];
  const VAL_PPP = ['Respeito', 'Responsabilidade', 'Honestidade', 'Solidariedade', 'Autonomia', 'Disciplina', 'Criatividade', 'Fé e espiritualidade', 'Cuidado com o meio ambiente', 'Amor ao estudo'];
  const PRI_PPP = ['Aprendizagem e bons resultados', 'Preparação para ENEM e vestibulares', 'Formação de valores', 'Tecnologia na educação', 'Inclusão (AEE)', 'Esporte, arte e cultura', 'Segurança', 'Comunicação escola–família', 'Saúde emocional', 'Leitura e escrita'];
  TIPOS.escuta = {
    nome: 'Escuta das famílias (PPP)', icone: '👪', desc: 'Ficha para os pais contribuírem com o Projeto Político-Pedagógico', setores: ['coordenacao'],
    titulo: d => `Escuta das famílias — PPP ${d.ano || ''}`,
    novo: () => ({ ano: String(new Date().getFullYear()), data: hoje(), pergs: ESC_PPP.join('\n') }),
    form: d => `<div class="g2">${lab('Ano', inp('ano', d.ano))}${lab('Data', inp('data', d.data, '', 'date'))}</div>
      ${lab('Perguntas abertas <small>(uma por linha)</small>', `<textarea id="pergs" data-ed="sem" rows="5">${esc(d.pergs || ESC_PPP.join('\n'))}</textarea>`, 1)}`,
    campos: ['ano', 'data', 'pergs'],
    arte: d => ({ estilo: 'folha', titulo: 'Que escola queremos?', curto: 'Escuta das Famílias', placa: { grande: 'PPP', linhas: ['ESCUTA DAS', 'FAMÍLIAS'] }, campos: [['Documento', 'Escuta das famílias'], ['Ano', d.ano || ''], ['Para', 'Pais e responsáveis'], ['Nome', 'Não precisa'] ] }),
    doc: d => `${cab('ESCUTA DAS FAMÍLIAS — PPP')}<h2 class="fm-tit">Sua opinião vai ajudar a construir o nosso PPP!</h2><p class="av-int"><b>Querida família,</b> estamos construindo juntos o Projeto Político-Pedagógico (PPP) do Incentivo: o “mapa” que mostra quem somos e aonde queremos chegar. Responda com sinceridade; não é preciso se identificar. 💙</p>
      ${marca('👪 Sou responsável por aluno(s) do segmento:', SEGS_AV)}
      ${marca('💎 Quais valores a escola deve fortalecer nos nossos filhos?', VAL_PPP, '(marque até 3)')}
      ${marca('🎯 Quais devem ser as prioridades da escola?', PRI_PPP, '(marque até 3)')}
      ${marca('📣 Como você avalia a comunicação da escola com a família?', ['Ótima', 'Boa', 'Regular', 'Ruim'])}
      <div class="av-abs">${abertas(linhasAv(d.pergs || ESC_PPP.join('\n')))}</div>
      <p class="av-fim">Obrigado por construir o Incentivo com a gente! 💙 — Gestão Educacional do Incentivo</p>`
  };
  // documentos prontos para usar (aparecem acima da lista de cada tipo)
  const OF_D = { evento: 'Oficina de Orientação da Biblioteca Digital SEI', publico: 'Funcionários', texto: OF_TXT, lei: '', pauta: OF_PAUTA, assinante: 'Direção Pedagógica' };
  TIPOS.convite.prontos = [{ nome: 'Convite — PPP com as famílias', sub: 'Segunda-feira, 23/11/2026, às 9h', dados: { dia: '2026-11-23', hora: '09:00' } }, { nome: 'Convite — Oficina da Biblioteca Digital', sub: 'Funcionários · segunda-feira, 23/11/2026', dados: Object.assign({ dia: '2026-11-23' }, OF_D) }];
  TIPOS.presenca.prontos = [{ nome: 'Presença — PPP com as famílias', sub: '23/11/2026, às 9h · 58 linhas (3 páginas)', dados: { dia: '2026-11-23', hora: '09:00', resp: 'Gestão Educacional', linhas: '58' } }, { nome: 'Presença — Oficina da Biblioteca Digital', sub: 'Funcionários · 23/11/2026 · 37 linhas (2 páginas)', dados: { evento: OF_D.evento, publico: 'Funcionários', dia: '2026-11-23', resp: 'Direção Pedagógica', linhas: '37' } }];
  TIPOS.escuta.prontos = [{ nome: 'Escuta das famílias — PPP 2026', sub: 'Para o encontro de 23/11/2026', dados: { ano: '2026' } }];
  /* ---------- lista de material (Educação Infantil) ---------- */
  const TURMAS_MAT = ['Maternal', 'Pré I', 'Pré II', '1º ano', '2º ano', '3º ano', '4º ano', '5º ano'];
  const TEMA_MAT = { 'Maternal': ['#ef6c00', '#fff3e0'], 'Pré I': ['#2e7d32', '#e8f5e9'], 'Pré II': ['#1565c0', '#e3f2fd'], 'Pré III': ['#6a1b9a', '#f3e5f5'], '1º ano': ['#c62828', '#ffebee'], '2º ano': ['#00838f', '#e0f7fa'], '3º ano': ['#ad1457', '#fce4ec'], '4º ano': ['#283593', '#e8eaf6'], '5º ano': ['#00695c', '#e0f2f1'] };
  const MAT_MATERNAL = `01 - Pacote de palito de picolé
01 - Livro de história
01 - Brinquedo pedagógico (encaixe)
01 - Caderno de desenho grande
01 - Cola branca grande
01 - Caixa de giz de cera grande (06 unid.)
01 - Caixa de porosa grande (06 unid.)
02 - Lápis (jumbo)
01 - Pincel (nº 14)
02 - Caixas de tinta guache
01 - Avental
01 - Caixa de massa de modelar grande (12 unid.)
01 - Tesoura pequena
01 - Resma de papel A4 (500 fls)
05 - Metros de TNT azul-escuro (grosso)
06 - Papel crepom: 02 amarelo, 02 vermelho e 02 verde
02 - Lãs: 01 azul-escuro e 01 vermelho
01 - Pacote de prendedor de madeira
01 - Sabonete líquido
01 - Creme dental
01 - Escova de dente
01 - Caixa para armazenar o material do aluno
01 - Toalhinha para o lanche
01 - Garrafinha para água ou copo
03 - Pacotes de balão
01 - Caixa de lápis de madeira
02 - Cadernos brochura
05 - Bastões de cola quente (fino)`;
  const MAT_TURMAS = { 'Maternal': MAT_MATERNAL, 'Pré I': `01 - Caderno de desenho grande
05 - Bastões de cola quente (grossa)
02 - Colas de isopor grandes
01 - Caixa de giz de cera grande (06 unid.)
01 - Caixa de porosa grande (06 unid.)
02 - Lápis
02 - Borrachas
01 - Pincel (nº 14)
02 - Caixas de tinta guache
01 - Avental
01 - Caixa de massa de modelar grande (12 unid.)
01 - Tesoura pequena
01 - Resma de papel A4 (500 fls)
05 - Metros de TNT preto grosso
06 - Papel crepom: 02 verde, 02 azul, 02 vermelho
02 - Lãs: 01 vermelha e 01 amarela
01 - Sabonete líquido
01 - Creme dental
01 - Escova de dente
01 - Caixa para armazenar o material
01 - Toalhinha para o lanche
01 - Garrafinha para água ou copo
03 - Pacotes de balão amarelo
02 - Cadernos brochura grandes
01 - Caixa de lápis de cor madeira
01 - Palito de picolé (pacote)
01 - Jogo pedagógico (encaixe)
01 - Livro de história
01 - Prendedor de madeira
01 - Algodão`, 'Pré II': `01 - Estojo
01 - Caderno de desenho grande
02 - Cadernos brochura
02 - Colas de isopor grandes
01 - Pacote de palito de picolé
01 - Caixa de giz de cera grande (12 unid.)
01 - Caixa de lápis de cor de madeira
02 - Caixas de porosa grande (12 unid.)
02 - Lápis
02 - Borrachas
01 - Pincel
02 - Caixas de tinta guache
01 - Avental
01 - Caixa de massa de modelar grande (12 unid.)
01 - Tesoura pequena
01 - Resma de papel A4 (500 fls)
05 - Metros de TNT branco grosso
06 - Papel crepom: 02 amarelo, 02 laranja e 02 verde
02 - Lãs: 01 azul e 01 verde
01 - Sabonete líquido
01 - Creme dental
01 - Escova de dente
01 - Caixa para armazenar o material do aluno
01 - Toalhinha para o lanche
01 - Garrafinha para água ou copo
03 - Pacotes de balões azuis
01 - Prendedor de madeira
01 - Livro de história
01 - Brinquedo pedagógico (encaixe)`, '1º ano': `02 - Cadernos brochura
01 - Caderno de desenho grande
01 - Caderno de caligrafia pequeno (somente com linhas)
01 - Caderno pequeno (agenda)
02 - Colas de isopor grandes
01 - Apontador
01 - Caneta preta
01 - Caneta azul
02 - Lápis
02 - Borrachas
01 - Tesoura ponta redonda
01 - Caixa de tinta guache
01 - Caixa de hidrocor (12 unid.)
01 - Caixa de lápis de cor grande (madeira)
03 - Metros de TNT branco
01 - Pincel
01 - Resma de papel A4 (500 fls)
03 - Pacotes de balão colorido
01 - Fita espuma adesiva
01 - Toalhinha para o lanche
01 - Garrafinha para água ou copo`, '2º ano': `04 - Cadernos brochura grandes
01 - Caderno de caligrafia pequeno (só com linhas)
01 - Caderno de desenho grande
05 - Bastões de cola quente fino
02 - Colas de isopor grandes
01 - Caixa de porosa grande (12 unid.)
01 - Caixa de lápis de cor grande (12 unid.)
02 - Lápis
02 - Borrachas
01 - Pincel (nº 14)
01 - Caixa de tinta guache
01 - Tesoura pequena
01 - Resma de papel A4 (500 fls)
05 - Metros de TNT vermelho grosso
06 - Papel crepom: 02 vermelho, 02 amarelo e 02 verde
01 - Caixa para armazenar o material do aluno
01 - Toalhinha para o lanche
01 - Garrafinha para água ou copo
06 - Pacotes de balão: 03 vermelho e 03 azul
01 - Fita espuma dupla face`, '3º ano': `01 - Caderno de desenho grande
01 - Caderno de caligrafia pequeno (só com linhas)
05 - Cadernos brochura
05 - Bastões de cola quente fino
02 - Colas de isopor grandes
01 - Caixa de lápis de cor grande (12 unid.)
01 - Caixa de porosa grande (12 unid.)
03 - Lápis
02 - Borrachas
01 - Pincel (nº 14)
01 - Caixa de tinta guache
01 - Tesoura pequena
01 - Resma de papel A4 (500 fls)
05 - Metros de TNT verde
06 - Papel crepom: 02 azul, 02 laranja e 02 vermelho
03 - Pacotes de balão azul-escuro
01 - Caixa para armazenar o material do aluno
01 - Toalhinha para o lanche
01 - Garrafinha para água ou copo
01 - Apontador de lápis
01 - Jogo de régua (pequeno)
01 - Caneta azul
01 - Caneta preta
01 - Livro infantil
01 - Fita adesiva banana`, '4º ano': `05 - Cadernos brochura grandes
01 - Caderno de caligrafia pequeno (só com linhas)
01 - Caderno de desenho grande
05 - Bastões de cola quente fino
02 - Colas de isopor grandes
01 - Caixa de giz de cera grande (12 unid.)
05 - Caixas de porosa grande (12 unid.)
03 - Lápis
02 - Borrachas de lápis
01 - Caneta azul
01 - Caneta preta
01 - Pincel (nº 14)
01 - Caixa de tinta guache
01 - Tesoura pequena
01 - Resma de papel A4 (500 fls)
05 - Metros de TNT amarelo
06 - Papel crepom: 02 branco, 02 azul e 02 vermelho
03 - Pacotes de balão branco
01 - Caixa para armazenar os materiais
01 - Toalhinha para o lanche
01 - Garrafa para água ou copo
01 - Kit de réguas (pequeno)
01 - Material dourado (pequeno)
01 - Fita espuma adesiva`, '5º ano': `05 - Cadernos brochura
01 - Caderno de desenho grande
01 - Caderno de caligrafia pequeno (somente com linhas)
01 - Caderno pequeno (agenda)
02 - Colas de isopor grandes
01 - Apontador
01 - Caneta preta
01 - Caneta azul
02 - Lápis
02 - Borrachas
01 - Tesoura ponta redonda
01 - Caixa de tinta guache
01 - Caixa de hidrocor
01 - Caixa de lápis de cor
03 - Metros de TNT amarelo
01 - Pincel
01 - Resma de papel A4 (500 fls)
03 - Pacotes de balões pretos
01 - Garrafa para água ou copo
01 - Toalhinha para o lanche
01 - Fita espuma adesiva dupla face
01 - Kit de réguas (pequeno)` };
  const OBS_MAT = 'Todo o material deve vir marcado com o nome do aluno.';
  TIPOS.material = {
    nome: 'Lista de material', icone: '🎒', desc: 'Lista de material por turma (Educação Infantil e Anos Iniciais), simples e econômica: 2 por folha', setores: ['secretaria', 'avisos'],
    titulo: d => `Lista de material ${d.ano || ''} — ${d.turma || ''}`,
    novo: () => ({ ano: String(new Date().getFullYear() + 1), turma: 'Maternal', itens: '', obs: OBS_MAT, local: 'Trav. Padre Sátiro, 442, São Manoel — São Miguel do Guamá', contato: '(91) 9 8124-8323', copias: '2', data: hoje() }),
    form: d => `<div class="g3">${lab('Turma', sel('turma', d.turma || 'Maternal', TURMAS_MAT))}${lab('Ano letivo', inp('ano', d.ano))}${lab('Entregar até', inp('prazo', d.prazo, '', 'date'))}</div>
      ${lab('Materiais <small>(um por linha: quantidade - descrição)</small>', `<textarea id="itens" data-ed="sem" rows="16" placeholder="01 - Caderno de desenho grande">${esc(d.itens || '')}</textarea>`, 1)}
      <div class="g2">${lab('Observação importante', inp('obs', d.obs))}${lab('Informações (telefone)', inp('contato', d.contato))}</div>
      <div class="g2">${lab('Local de entrega', inp('local', d.local))}${lab('Listas por folha', sel('copias', d.copias || '2', ['2', '1']))}</div>`,
    campos: ['turma', 'ano', 'prazo', 'itens', 'obs', 'contato', 'local', 'copias', 'data'],
    depois: () => { const it = $('#itens'); const usa = () => { const atual = it.value.trim(); if (!atual || Object.values(MAT_TURMAS).some(x => x.trim() === atual)) it.value = MAT_TURMAS[v('turma')] || ''; it.dispatchEvent(new Event('input', { bubbles: true })); }; $('#turma').addEventListener('change', usa); if (!it.value.trim()) usa(); },
    arte: d => ({ estilo: 'folha', metades: d.copias !== '1', titulo: 'Lista de Material', curto: `Lista de Material ${d.ano || ''}`, placa: { grande: (d.turma || '').toUpperCase(), linhas: ['ANO LETIVO', d.ano || ''] }, campos: d.copias !== '1' ? [['Turma', d.turma || ''], ['Entrega', d.prazo ? 'até ' + fmt(d.prazo) : '']] : [['Turma', d.turma || ''], ['Ano letivo', d.ano || ''], ['Segmento', /ano/.test(d.turma || '') ? 'Anos Iniciais' : 'Educação Infantil'], ['Entrega', d.prazo ? fmt(d.prazo) : '']] }),
    doc: d => { const [cor] = TEMA_MAT[d.turma] || TEMA_MAT.Maternal, dois = d.copias !== '1';
      const its = (d.itens || '').split('\n').map(x => x.trim()).filter(x => x && !x.startsWith('##')).map(l => { const m = /^(\d+)\s*[-–—]?\s*(.*)$/.exec(l); return m ? [m[1].padStart(2, '0'), m[2]] : ['', l]; });
      const meio = Math.ceil(its.length / 2), tamI = its.length > 27 ? ' ml-id' : its.length <= 22 ? ' ml-ig' : '', col = a => a.map(([q, x]) => `<p class="ml-i${tamI}"><span class="ml-ck">☐</span> ${q ? `<b class="ml-q" style="color:${cor}">${esc(q)}</b> ` : ''}${esc(x)}</p>`).join('');
      const um = `<div class="doc-aviso ml-via${dois ? ' ml-2' : ''}">${cab('LISTA DE MATERIAL')}${dois ? '' : `<h2 class="ml-tit" style="color:${cor}">Materiais para ${esc(d.ano || '')}</h2>`}
        <table class="ml-g" width="100%"><tr><td width="50%" valign="top">${col(its.slice(0, meio))}</td><td width="50%" valign="top">${col(its.slice(meio))}</td></tr></table>
        <p class="ml-rod" style="border-color:${cor}"><b style="color:${cor}">⚠️ ${esc(d.obs || OBS_MAT)}</b><br>${dois ? '' : `📅 Entregar na escola até <b>${d.prazo ? fmt(d.prazo) : '___/___/_____'}</b> · `}📍 Entregar em: ${esc(d.local || '')} · 📞 ${esc(d.contato || '')}</p></div>`;
      return dois ? `<div class="doc-2 metade">${um}<div class="ml-gap"></div>${um}</div>` : um; }
  };
  TIPOS.material.prontos = Object.keys(MAT_TURMAS).map(t => ({ nome: 'Lista de material 2027 — ' + t, sub: 'Entrega até 15/01/2027 · 2 listas por folha', dados: { ano: '2027', turma: t, itens: MAT_TURMAS[t], prazo: '2027-01-15', copias: '2' } }));
  const DSEM = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  TIPOS.frequencia = {
    nome: 'Folha de ponto (frequência dos funcionários)', rotulo: 'Nova folha de ponto', icone: '🕘', desc: 'Entrada e saída do mês, uma página por funcionário — puxa professores e equipe do cadastro', setores: ['secretaria', 'financeiro'], fin: ['pag'],
    titulo: d => `Frequência — ${MESES[+(d.mes || '').slice(5, 7) - 1] || ''} de ${(d.mes || '').slice(0, 4)}`,
    novo: () => { const x = new Date(); return { mes: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`, turnos: 'Manhã e tarde', data: hoje() }; },
    form: d => `<div class="g3">${lab('Mês', inp('mes', d.mes, '', 'month'))}${lab('Turnos', sel('turnos', d.turnos || 'Manhã e tarde', ['Manhã e tarde', 'Manhã', 'Tarde', 'Noite', 'Tarde e noite']))}${lab('Diretor(a)', inp('diretor', d.diretor))}</div>
      ${lab('Funcionários (um por linha: Nome — Função)', `<textarea id="funcs" data-ed="sem" rows="8" placeholder="Maria da Silva — Secretária&#10;João Souza — Porteiro">${esc(d.funcs || '')}</textarea>`, 1)}
      <div class="acoes"><button type="button" class="b" id="fqPuxar">👥 Puxar professores e equipe do cadastro</button><select id="fqQuem"><option value="">Todos</option><option value="prof">Só professores</option><option value="adm">Só equipe (sem professores)</option></select></div>
      <div class="g2">${lab('Gerente / responsável', inp('gerente', d.gerente))}${lab('Outros dias sem expediente (ex.: 20/11, 24/12)', inp('extras', d.extras))}</div>
      <p class="dica">Sábados, domingos e feriados nacionais do mês saem marcados sozinhos.</p>`,
    campos: ['mes', 'turnos', 'diretor', 'funcs', 'gerente', 'extras', 'data'],
    depois: async () => { const FN = { direcao: 'Direção', secretaria: 'Secretaria', coordenacao: 'Coordenação', professor: 'Professor(a)', aee: 'Professor(a) do AEE', financeiro: 'Financeiro', apoio: 'Apoio' }, ORD = ['direcao', 'coordenacao', 'secretaria', 'financeiro', 'professor', 'aee', 'apoio'];
      const puxar = async () => { let ps = []; try { ps = window.seiDados ? await window.seiDados.listar('pessoas') : []; } catch (e) {} const q = $('#fqQuem').value;
        ps = ps.filter(x => x.ativo !== false && x.perfil !== 'familias' && (!q || (q === 'prof') === ['professor', 'aee'].includes(x.perfil))).sort((a, b) => (ORD.indexOf(a.perfil) - ORD.indexOf(b.perfil)) || String(a.nome).localeCompare(String(b.nome), 'pt'));
        if (!ps.length) { alert('Nenhum funcionário cadastrado ainda. Cadastre a equipe em Gestão Escolar › Cadastro.'); return; }
        $('#funcs').value = ps.map(x => `${x.nome} — ${x.cargo || FN[x.perfil] || ''}`).join('\n'); $('#funcs').dispatchEvent(new Event('input', { bubbles: true })); };
      $('#fqPuxar').onclick = puxar; if (!$('#funcs').value.trim()) { let n = 0; try { n = window.seiDados ? (await window.seiDados.listar('pessoas')).length : 0; } catch (e) {} if (n) puxar(); } },
    doc: d => { const [y, m] = (d.mes || '').split('-').map(Number); if (!y) return cab('FREQUÊNCIA DE FUNCIONÁRIOS');
      const nd = new Date(y, m, 0).getDate(); const fer = {}; feriadosDe(y).forEach(e => { fer[e.de] = e.tipo === 'Feriado' ? 'FERIADO' : 'PONTO FACULTATIVO'; });
      (d.extras || '').split(/[,;\s]+/).forEach(x => { const q = /^(\d{1,2})\/(\d{1,2})$/.exec(x); if (q) fer[`${y}-${q[2].padStart(2, '0')}-${q[1].padStart(2, '0')}`] = 'SEM EXPEDIENTE'; });
      const T = { 'Manhã e tarde': ['MANHÃ', 'TARDE'], 'Manhã': ['MANHÃ'], 'Tarde': ['TARDE'], 'Noite': ['NOITE'], 'Tarde e noite': ['TARDE', 'NOITE'] }[d.turnos || 'Manhã e tarde'];
      const fs = (d.funcs || '').split('\n').map(x => x.trim()).filter(Boolean); const lista = fs.length ? fs : [''];
      return lista.map((f, i) => { const [nome, func] = f.split(/\s+[—–-]\s+/);
        const A = d.semHorario ? null : agendaDe(nome); const TT = A && A.turnos.length ? A.turnos : T;
        const prev = w => { const dia = A && A.ag[W2DIA[w]]; return dia ? TT.filter(t => dia[t]).map(t => `${t[0]} ${hhmm(dia[t].ini)}–${hhmm(dia[t].fim)}`).join('<br>') : ''; };
        const rows = Array.from({ length: nd }, (_, k) => { const dd = k + 1, key = `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, w = new Date(y, m - 1, dd).getDay(); const temSab = A && A.ag['Sábado'];
          const lab_ = fer[key] || (w === 0 ? 'DOMINGO' : w === 6 && !temSab ? 'SÁBADO' : A && !A.ag[W2DIA[w]] ? 'SEM AULA NO HORÁRIO' : '');
          const dia = A && A.ag[W2DIA[w]];
          return lab_ ? `<tr class="fq-x${w === 0 || fer[key] ? ' fq-r' : ''}"><td class="fd">${String(dd).padStart(2, '0')}</td><td class="fw">${DSEM[w]}</td><td colspan="${TT.length * 3 + 1 + (A ? 1 : 0)}">${lab_}</td></tr>` : `<tr><td class="fd">${String(dd).padStart(2, '0')}</td><td class="fw">${DSEM[w]}</td>${A ? `<td class="fp">${prev(w)}</td>` : ''}${TT.map(t => A && dia && !dia[t] ? '<td colspan="3" class="fsa">sem aula</td>' : '<td></td><td></td><td class="fa"></td>').join('')}<td></td></tr>`; }).join('');
        const resumo = A ? `<div class="fq-hor"><b>📅 Horário de aula</b> (puxado da grade · ${A.total} aula${A.total > 1 ? 's' : ''} por semana): ${['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'].filter(x => A.ag[x]).map(x => `<span><i>${x.slice(0, 3)}</i> ${Object.entries(A.ag[x]).map(([t, v]) => `${hhmm(v.ini)}–${hhmm(v.fim)} (${[...v.turmas].join(', ')})`).join(' · ')}</span>`).join('')}</div>` : '';
        return `<div class="fq-pag"${i ? ' style="page-break-before:always;break-before:page"' : ''}>${cab('CONTROLE DE FREQUÊNCIA')}<table class="mapa-top"><tr><td class="mt-a"><small>MÊS</small><b>${esc((MESES[m - 1] || '').toUpperCase())} ${y}</b></td><td><small>FUNCIONÁRIO(A)</small><b>${esc((nome || '').toUpperCase()) || '&nbsp;'}</b></td><td><small>FUNÇÃO</small><b>${esc((func || '').toUpperCase()) || '&nbsp;'}</b></td><td><small>DIRETOR(A)</small><b>${esc((d.diretor || '').toUpperCase()) || '&nbsp;'}</b></td></tr></table>
          ${resumo}<table class="fq-t"><thead><tr><th rowspan="2">DIA</th><th rowspan="2"></th>${A ? '<th rowspan="2">HORÁRIO<br>PREVISTO</th>' : ''}${TT.map(t => `<th colspan="3">${t}</th>`).join('')}<th rowspan="2">OBSERVAÇÃO</th></tr><tr>${TT.map(() => '<th>ENTRADA</th><th>SAÍDA</th><th>ASSINATURA</th>').join('')}</tr></thead><tbody>${rows}</tbody></table>
          <div class="doc-ass"><div><span></span>${esc(nome || 'Funcionário(a)')}</div><div><span></span>${esc(d.gerente || 'Gerente / responsável')}</div></div></div>`; }).join(''); }
  };
  const HIST_COLS = ['1º', '2º', '3º', '4º', '5º', '6º', '7º', '8º', '9º', '1ª EM', '2ª EM', '3ª EM'];
  const HIST_BNC = ['Língua Portuguesa', 'Ensino da Hist. e Geog.', 'Ciências', 'Matemática', 'História', 'Geografia', 'Ensino das Artes', 'Química', 'Biologia', 'Física', 'Sociologia', 'Filosofia', 'Educação Física'];
  const HIST_DIV = ['Espanhol', 'Inglês', 'Estudos Amazônicos', 'Literatura', 'Redação', 'Vida Cidadã', 'Ensino Religioso', 'Empreendedorismo', 'Informática'];
  const HIST_TOT = ['% Frequência anual', 'Dias letivos', 'Carga horária anual'];
  TIPOS.historico = {
    nome: 'Histórico escolar', icone: '🎓', desc: 'Notas por série, frequência e estabelecimentos', setores: ['secretaria'],
    titulo: d => `Histórico — ${d.aluno || ''}`,
    novo: () => ({ data: hoje(), estado: 'Pará', hist: {}, est: {} }),
    form: d => { const h = d.hist || {}, e = d.est || {}; const cel = (k, c) => `<td><input class="hn" data-k="${esc(k)}" data-c="${c}" value="${esc((h[k] || {})[c] || '')}"></td>`;
      return `<div class="g3">${lab('Aluno(a)', inp('aluno', d.aluno))}${lab('ID (INEP / Educacenso)', inp('idaluno', d.idaluno))}${lab('Data de nascimento', inp('nasc', d.nasc, '', 'date'))}</div>
      <div class="g3">${lab('Pai', inp('pai', d.pai))}${lab('Mãe', inp('mae', d.mae))}${lab('Naturalidade: cidade / estado', inp('natural', d.natural, 'Ex.: Castanhal — Pará'))}</div>
      <h4>Notas finais (média anual) por série</h4><div class="tab"><table class="hist-f"><thead><tr><th></th>${HIST_COLS.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>
      <tr class="hg"><td colspan="13">BASE NACIONAL COMUM</td></tr>${HIST_BNC.map(k => `<tr><th>${k}</th>${HIST_COLS.map(c => cel(k, c)).join('')}</tr>`).join('')}
      <tr class="hg"><td colspan="13">PARTE DIVERSIFICADA</td></tr>${HIST_DIV.map(k => `<tr><th>${k}</th>${HIST_COLS.map(c => cel(k, c)).join('')}</tr>`).join('')}
      <tr class="hg"><td colspan="13">TOTAIS</td></tr>${HIST_TOT.map(k => `<tr><th>${k}</th>${HIST_COLS.map(c => cel(k, c)).join('')}</tr>`).join('')}</tbody></table></div>
      <h4>Estudos realizados</h4><div class="tab"><table class="hist-f hist-e"><thead><tr><th>Série / ano</th><th>Ano</th><th>Estabelecimento de ensino</th><th>Cidade / UF</th></tr></thead><tbody>${HIST_COLS.map(c => { const x = e[c] || {}; return `<tr><th>${c}</th><td><input class="he" data-c="${c}" data-f="ano" value="${esc(x.ano || '')}"></td><td><input class="he" data-c="${c}" data-f="esc" value="${esc(x.esc || '')}" placeholder="Sistema de Ensino Incentivo"></td><td><input class="he" data-c="${c}" data-f="cid" value="${esc(x.cid || '')}" placeholder="São Miguel do Guamá / PA"></td></tr>`; }).join('')}</tbody></table></div>
      ${lab('Observações (dependência, transferência etc.)', txt('obs', d.obs, '', 3), 1)}<div class="g3">${lab('Data', inp('data', d.data, '', 'date'))}${lab('Secretário(a)', inp('secret', d.secret))}${lab('Diretor(a)', inp('diretor', d.diretor))}</div>`; },
    campos: ['aluno', 'idaluno', 'nasc', 'pai', 'mae', 'natural', 'obs', 'data', 'secret', 'diretor'],
    extra: d => { const h = {}; document.querySelectorAll('.hn').forEach(i => { if (i.value.trim()) (h[i.dataset.k] = h[i.dataset.k] || {})[i.dataset.c] = i.value.trim(); }); d.hist = h;
      const e = {}; document.querySelectorAll('.he').forEach(i => { if (i.value.trim()) (e[i.dataset.c] = e[i.dataset.c] || {})[i.dataset.f] = i.value.trim(); }); d.est = e; },
    doc: d => { const h = d.hist || {}, e = d.est || {}; const usados = HIST_COLS; const lin = k => `<tr><td class="hd">${esc(k.toUpperCase())}</td>${usados.map(c => `<td>${esc((h[k] || {})[c] || '')}</td>`).join('')}</tr>`;
      return `${cab('HISTÓRICO ESCOLAR')}
        <div class="doc-b"><div class="cfs">${campo('Aluno(a)', (d.aluno || '').toUpperCase(), 3)}${campo('ID', d.idaluno, 1)}</div><div class="cfs">${campo('Pai', d.pai, 1)}${campo('Mãe', d.mae, 1)}</div><div class="cfs">${campo('Data de nascimento', fmt(d.nasc), 1)}${campo('Naturalidade', d.natural, 2)}</div></div>
        <table class="hist-t"><thead><tr><th class="hd">COMPONENTES CURRICULARES</th>${usados.map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>
        <tr class="hg"><td colspan="${usados.length + 1}">BASE NACIONAL COMUM</td></tr>${HIST_BNC.map(lin).join('')}<tr class="hg"><td colspan="${usados.length + 1}">PARTE DIVERSIFICADA</td></tr>${HIST_DIV.map(lin).join('')}<tr class="hg"><td colspan="${usados.length + 1}">TOTAIS</td></tr>${HIST_TOT.map(lin).join('')}</tbody></table>
        <table class="hist-t hist-e2"><thead><tr><th>SÉRIE / ANO</th><th>ANO</th><th>ESTABELECIMENTO DE ENSINO</th><th>CIDADE / UF</th></tr></thead><tbody>${usados.map(c => { const x = e[c] || {}; const vaz = !x.ano && !x.esc; return `<tr><td>${c}</td><td>${esc(x.ano || (vaz ? '*****' : ''))}</td><td>${esc((x.esc || (vaz ? '*****' : '')).toUpperCase())}</td><td>${esc((x.cid || (vaz ? '*****' : '')).toUpperCase())}</td></tr>`; }).join('')}</tbody></table>
        ${d.obs ? bloco('Observações', d.obs) : ''}<p class="doc-rev">Histórico transcrito de acordo com o original arquivado na pasta do(a) aluno(a).</p>
        <p class="doc-data" style="margin:3mm 0 1mm">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p><div class="doc-ass hist-ass"><div><span></span>${esc(d.secret || 'Secretário(a)')}<br><small>Secretaria</small></div><div><span></span>${esc(d.diretor || 'Diretor(a)')}<br><small>Direção</small></div></div>`; }
  };

  const DM_ALUNO = `Certidão de nascimento
RG e CPF do(a) aluno(a)
Comprovante de residência
Histórico escolar (original)
Ressalva
2 fotos 3x4`;
  const DM_RESP = `RG e CPF do(a) responsável`;
  const DM_MAT = `1 resma de papel A4 (500 folhas)`;
  const DM_OBS = 'Todos os documentos podem ser cópias, menos o histórico escolar, que deve ser o original. A matrícula só é confirmada com a documentação completa.';
  TIPOS.docmatricula = {
    nome: 'Documentos para matrícula', icone: '📋', desc: 'Lista do que a família traz na matrícula, com quadradinhos para conferir', setores: ['secretaria'],
    titulo: d => `Documentos para matrícula ${d.ano || ''}${d.aluno ? ' — ' + d.aluno : ''}`,
    novo: () => ({ data: hoje(), ano: String(new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0)), lAluno: DM_ALUNO, lResp: DM_RESP, lMat: DM_MAT, lEscola: '', obs: DM_OBS, copias: '3' }),
    form: d => `<div class="g3">${lab('Ano letivo', inp('ano', d.ano))}${lab('Aluno(a) (opcional, para conferir a pasta)', inp('aluno', d.aluno, 'Deixe em branco para a lista geral'))}${lab('Turma (opcional)', sel('turma', d.turma || '', [''].concat(TURMAS)))}</div>
      <p class="dica">Um documento por linha. Apague o que não pedir e acrescente o que precisar.</p>
      <div class="g2">${lab('Documentos do(a) aluno(a)', txt('lAluno', d.lAluno, '', 7))}${lab('Documentos do(a) responsável', txt('lResp', d.lResp, '', 7))}</div>
      <div class="g2">${lab('Material para entregar', txt('lMat', d.lMat, '', 3))}${lab('Outros (opcional)', txt('lEscola', d.lEscola, 'Ex.: preencher a ficha do aluno', 3))}</div>
      ${lab('Observações', txt('obs', d.obs, '', 3), 1)}<div class="g2">${lab('Data', inp('data', d.data, '', 'date'))}${lab('Secretário(a)', inp('secret', d.secret))}</div><div class="g2">${lab('Listas por folha', sel('copias', d.copias || '3', ['1', '2', '3']))}</div><p class="dica">Com 2 ou 3 por folha, a mesma lista sai repetida na folha, com a linha para cortar.</p>`,
    campos: ['ano', 'aluno', 'turma', 'lAluno', 'lResp', 'lMat', 'lEscola', 'obs', 'data', 'secret', 'copias'],
    doc: d => { const sec = (t, ic, l) => { const it = (l || '').split('\n').map(x => x.trim()).filter(Boolean); return it.length ? `<div class="dm-sec"><table class="dm-t" width="100%" cellspacing="0" cellpadding="0"><tr><td class="dm-h" colspan="2" style="background:#0b2a6b;color:#ffffff;font-weight:bold">${ic} ${t}</td></tr>${it.map(x => `<tr><td class="dm-ck" width="6%" align="center">☐</td><td width="94%">${esc(x)}</td></tr>`).join('')}</table></div>` : ''; };
      const p3 = d.copias === '3', F = n => (p3 ? n - 1.5 : n - 0.5) + 'pt', M = n => (p3 ? n * 0.12 : n * 0.45) + 'mm';
      const its = l => (l || '').split('\n').map(x => x.trim()).filter(Boolean);
      const H = 'background:#0b2a6b;color:#ffffff;font-weight:bold;font-size:' + F(10.5) + ';padding:' + M(1.2) + ' 2mm';
      const K = 'font-size:' + (p3 ? '9.5pt' : F(13)) + ';color:#0b2a6b;text-align:center;padding:' + M(1) + ' 0;border-bottom:1px solid #d5def0', I = 'font-size:' + F(11) + ';padding:' + M(1.3) + ' 1.5mm;border-bottom:1px solid #d5def0';
      const cel = x => x ? `<td width="5%" align="center" style="${K}">☐</td><td width="45%" style="${I}">${esc(x)}</td>` : `<td width="5%" style="${K}">&nbsp;</td><td width="45%" style="${I}">&nbsp;</td>`;
      const row1 = x => `<tr><td width="6%" align="center" style="${K}">☐</td><td width="94%" style="${I}">${esc(x)}</td></tr>`;
      const sec2 = (t, ic, l) => { const it = its(l); if (!it.length) return '';
        return `<table class="dm-t dm-c" width="100%" cellspacing="0" cellpadding="0"><tr><td colspan="2" style="${H}">${ic} ${t}</td></tr>${it.map(row1).join('')}</table><div style="height:${M(2)};font-size:2pt;line-height:2pt">&nbsp;</div>`; };
      const tudo = () => { const it = [].concat(its(d.lAluno), its(d.lResp), its(d.lMat), its(d.lEscola));
        return `<table class="dm-t dm-c" width="100%" cellspacing="0" cellpadding="0"><tr><td colspan="2" style="${H}">📋 Traga à secretaria da escola</td></tr>${it.map(row1).join('')}</table>`; };
      const meia = () => `<div class="doc-aviso">${cab('DOCUMENTOS PARA MATRÍCULA ' + (d.ano || ''))}
        <p style="font-size:${F(10.5)};margin:${p3 ? '0 0 1mm' : M(1) + ' 0 ' + M(2.5)}">Aluno(a): ${d.aluno ? `<b>${esc(d.aluno.toUpperCase())}</b>` : '_______________________________________________'}&nbsp;&nbsp;&nbsp;Turma: ${d.turma ? `<b>${esc(d.turma)}</b>` : '______________'}</p>
        ${p3 ? tudo() : sec2('Documentos do(a) aluno(a)', '🎒', d.lAluno) + sec2('Documentos do(a) responsável', '👤', d.lResp) + sec2('Material', '📦', d.lMat) + sec2('Outros', '✍️', d.lEscola)}
        ${p3 ? `<p class="dm-obs" style="font-size:8.5pt;margin:1mm 0 0;padding:0.8mm 2.5mm;border-left:1.2mm solid #ffb300;background:#fff7e0"><b>Importante:</b> tudo pode ser cópia, menos o histórico escolar (original).</p>` : d.obs ? `<p class="dm-obs" style="font-size:${F(10)};margin:${M(1.5)} 0;padding:${M(2)} 3mm;border-left:1.2mm solid #ffb300;background:#fff7e0"><b>Importante:</b> ${esc(d.obs)}</p>` : ''}
        ${p3 ? '' : `<p style="font-size:${F(10)};margin:${M(2)} 0 0;text-align:right">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p>`}</div>`;
      if (d.copias === '2') return `<div class="doc-2 dm-2">${meia()}<hr class="doc-corte">${meia()}</div>`;
      if (p3) return `<div class="doc-2 doc-3">${meia()}<hr class="doc-corte">${meia()}<hr class="doc-corte">${meia()}</div>`;
      return `${cab('DOCUMENTOS PARA MATRÍCULA')}
        <h2 class="cv-tit" style="margin:0 0 2mm">Matrícula ${esc(d.ano || '')}</h2>
        ${d.aluno || d.turma ? `<div class="doc-b"><div class="cfs">${campo('Aluno(a)', (d.aluno || '').toUpperCase(), 3)}${campo('Turma', d.turma, 1)}</div></div>` : ''}
        <p class="dm-int">Para fazer a matrícula, traga os documentos abaixo à secretaria da escola:</p>
        ${sec('Documentos do(a) aluno(a)', '🎒', d.lAluno)}${sec('Documentos do(a) responsável', '👤', d.lResp)}${sec('Material', '📦', d.lMat)}${sec('Outros', '✍️', d.lEscola)}
        ${d.obs ? `<p class="dm-obs"><b>Importante:</b> ${esc(d.obs)}</p>` : ''}
        <p class="doc-data" style="margin:3mm 0 1mm">${CIDADE.split(' —')[0]} — PA, ${extenso(d.data)}.</p>${d.aluno ? `<div class="doc-ass"><div><span></span>${esc(d.secret || 'Secretário(a)')}<br><small>Conferido por</small></div><div><span></span>Responsável<br><small>Entregou</small></div></div>` : ''}`; }
  };

  /* ---------- ficha do aluno (ficha de matrícula, modelo da secretaria) ---------- */
  const FA_MOV = 4;
  const FA_CAMPOS = ['ano', 'mat', 'turma', 'turno', 'idA', 'nis', 'nome', 'pai', 'telPai', 'mae', 'telMae', 'nasc', 'cor', 'nacion', 'natural', 'uf',
    'rcTermo', 'rcFolha', 'rcLivro', 'rcExp', 'rcCart', 'rcCid', 'rcUf', 'rg', 'rgOrg', 'rgUf', 'rgExp', 'cpf',
    'rua', 'num', 'compl', 'bairro', 'cidade', 'ufE', 'cep', 'telRes', 'cel', 'email',
    'transp', 'poder', 'zona', 'nee', 'neeTipo', 'proced', 'sitAnt', 'censo'].concat([...Array(FA_MOV)].flatMap((_, i) => ['mA' + i, 'mS' + i, 'mT' + i, 'mN' + i, 'mU' + i, 'mO' + i])).concat(['obs', 'data']);
  const faSeg = t => /Médio|Convênio/.test(t || '') ? 'ENSINO MÉDIO' : /º ano/.test(t || '') ? 'ENSINO FUNDAMENTAL' : t ? 'EDUCAÇÃO INFANTIL' : '';
  TIPOS.fichaaluno = {
    nome: 'Ficha do aluno', icone: '🗂️', desc: 'Ficha de matrícula: aluno, registro civil, endereço, dados do Censo e movimento escolar', setores: ['secretaria'],
    titulo: d => `Ficha de matrícula${d.nome ? ' — ' + d.nome : ''}`,
    novo: () => { const ano = String(new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0)); return { data: hoje(), ano, nacion: 'Brasileira', cidade: 'São Miguel do Guamá', ufE: 'PA', uf: 'PA', poder: 'Prefeitura', zona: 'Urbana', transp: 'Não', nee: 'Não', mA0: ano, mU0: 'Sistema de Ensino Incentivo' }; },
    form: d => { const g = (l, id, w) => lab(l, inp(id, d[id])), s2 = (l, id, ops) => lab(l, sel(id, d[id] || '', ops));
      return `<div class="rc-cad"><b>🎒 Preencher pela ficha do aluno</b><small>Escolha a turma e o aluno: nome, nascimento, naturalidade, pai, mãe, telefones e escola anterior entram sozinhos. Dá para mudar qualquer campo depois.</small><div class="g2">${lab('Turma', `<select id="faT"><option value="">— turma —</option>${TURMAS.map(t => `<option ${d.turma === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}${lab('Aluno(a)', '<select id="faA" disabled><option value="">— escolha a turma —</option></select>')}</div><p class="rc-cad-av" id="faAv" hidden></p></div>
      <h4 class="fa-f">Matrícula</h4><div class="g3">${g('Ano letivo', 'ano')}${g('Nº da matrícula', 'mat')}${lab('Turma', sel('turma', d.turma || '', [''].concat(TURMAS)))}${s2('Turno', 'turno', ['', 'Manhã', 'Tarde', 'Integral'])}</div>
      <h4 class="fa-f">Aluno(a)</h4><div class="g3">${g('ID (Censo / INEP)', 'idA')}${g('NIS', 'nis')}${g('Nome completo', 'nome')}${g('Pai', 'pai')}${g('Fone do pai', 'telPai')}${g('Mãe', 'mae')}${g('Fone da mãe', 'telMae')}${lab('Data de nascimento', inp('nasc', d.nasc, '', 'date'))}${s2('Cor / raça', 'cor', ['', 'Branca', 'Preta', 'Parda', 'Amarela', 'Indígena', 'Não declarada'])}${g('Nacionalidade', 'nacion')}${g('Cidade onde nasceu', 'natural')}${g('UF', 'uf')}</div>
      <h4 class="fa-f">Registro civil (certidão de nascimento)</h4><div class="g3">${g('Termo / matrícula', 'rcTermo')}${g('Folha', 'rcFolha')}${g('Livro', 'rcLivro')}${lab('Data de expedição', inp('rcExp', d.rcExp, '', 'date'))}${g('Cartório', 'rcCart')}${g('Cidade do cartório', 'rcCid')}${g('UF', 'rcUf')}</div>
      <h4 class="fa-f">Documentos</h4><div class="g3">${g('Identidade (RG)', 'rg')}${g('Órgão emissor', 'rgOrg')}${g('UF', 'rgUf')}${lab('Expedição', inp('rgExp', d.rgExp, '', 'date'))}${g('CPF', 'cpf')}</div>
      <h4 class="fa-f">Endereço</h4><div class="g3">${g('Local (rua / travessa)', 'rua')}${g('Nº', 'num')}${g('Complemento', 'compl')}${g('Bairro', 'bairro')}${g('Município', 'cidade')}${g('UF', 'ufE')}${g('CEP', 'cep')}${g('Fone residencial', 'telRes')}${g('Celular', 'cel')}${g('E-mail', 'email')}</div>
      <h4 class="fa-f">Dados variáveis (Censo)</h4><div class="g3">${s2('Usa transporte escolar?', 'transp', ['Não', 'Sim'])}${s2('Poder público responsável', 'poder', ['', 'Prefeitura', 'Estado'])}${s2('Zona de residência', 'zona', ['Urbana', 'Rural'])}${s2('Necessidades educacionais especiais?', 'nee', ['Não', 'Sim'])}${g('Tipo de necessidade', 'neeTipo')}</div>
      <h4 class="fa-f">Informações do ano anterior</h4><div class="g3">${g('Procedência (escola anterior)', 'proced')}${s2('Situação no ano anterior', 'sitAnt', ['', 'Aprovado', 'Reprovado', 'Desistente'])}${s2('Após a data de referência do Censo', 'censo', ['', 'Transferido', 'Desistente', 'Falecido'])}</div>
      <h4 class="fa-f">Movimento escolar</h4><p class="dica">Uma linha por ano. A primeira já vem com o ano letivo e a escola.</p>
      ${[...Array(FA_MOV)].map((_, i) => `<div class="g3 fa-mov">${lab(i ? '' : 'Ano', inp('mA' + i, d['mA' + i]))}${lab(i ? '' : 'Série', inp('mS' + i, d['mS' + i]))}${lab(i ? '' : 'Turma', inp('mT' + i, d['mT' + i]))}${lab(i ? '' : 'Turno', inp('mN' + i, d['mN' + i]))}${lab(i ? '' : 'Unidade escolar', inp('mU' + i, d['mU' + i]))}${lab(i ? '' : 'Observação', inp('mO' + i, d['mO' + i]))}</div>`).join('')}
      ${lab('Observações', txt('obs', d.obs, '', 3), 1)}${lab('Data', inp('data', d.data, '', 'date'))}`; },
    campos: FA_CAMPOS,
    depois: async () => { if (!$('#faT')) return;
      let alunos = []; try { alunos = window.seiDados ? await window.seiDados.listar('alunos') : []; } catch (e) {}
      const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      const fT = $('#faT'), fA = $('#faA'), av = $('#faAv');
      const muda = (id, val) => { const el = $('#' + id); if (!el || val == null || val === '') return; el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
      const ench = () => { const l = alunos.filter(a => a.turma === fT.value).sort((a, b) => a.nome.localeCompare(b.nome)); fA.disabled = !fT.value;
        fA.innerHTML = !fT.value ? '<option value="">— escolha a turma —</option>' : l.length ? '<option value="">— aluno(a) —</option>' + l.map(a => `<option value="${a.id}" ${norm(a.nome) === norm(v('nome')) ? 'selected' : ''}>${esc(a.nome)}</option>`).join('') : '<option value="">Nenhum aluno nesta turma</option>'; };
      fT.onchange = () => { ench(); muda('turma', fT.value); muda('mS0', fT.value); };
      fA.onchange = () => { const a = alunos.find(x => x.id === fA.value); if (!a) return; const rs = (a.responsaveis || []).filter(r => r.nome);
        const por = re => rs.find(r => re.test(norm(r.parentesco)));
        const pai = por(/^pai|padrasto/), mae = por(/^mae|madrasta/), r0 = rs[0] || {};
        muda('nome', a.nome); muda('turma', a.turma); muda('mS0', a.turma); muda('nasc', a.nasc); muda('natural', a.natural); muda('mat', a.matricula);
        if (pai) { muda('pai', pai.nome); muda('telPai', pai.whatsapp); } if (mae) { muda('mae', mae.nome); muda('telMae', mae.whatsapp); }
        muda('cel', r0.whatsapp); muda('email', r0.email); muda('nee', a.aee ? 'Sim' : 'Não');
        const o = a.origem || {}; muda('proced', [o.escola, o.cidade].filter(Boolean).join(' — '));
        if (o.escola) { muda('mA1', o.ano); muda('mS1', o.serie); muda('mU1', o.escola); } };
      if (!alunos.length) { av.hidden = false; av.innerHTML = 'ℹ️ Nenhum aluno no cadastro deste aparelho. Cadastre em <b>🎒 Matrícula do aluno</b> ou preencha à mão abaixo.'; }
      ench(); },
    doc: d => { const dt = x => x ? fmt(x) : '';
      const B = 'border:1px solid #9fb0cf;padding:0.5mm 1.6mm;vertical-align:middle;line-height:1.15';
      const c = (l, val, w) => `<td width="${w}%" class="fa-c" style="${B}"><small style="font-size:6.5pt;color:#4b5b7c">${l.toUpperCase()}:</small> <b style="font-size:9pt">${esc(val || '')}</b></td>`;
      const ck = (ops, val) => ops.map(o => `${o === val ? '☒' : '☐'} ${o}`).join('&nbsp;&nbsp;&nbsp;');
      const cx = (l, ops, val, w) => `<td width="${w}%" class="fa-c" style="${B}"><small style="font-size:6.5pt;color:#4b5b7c">${l.toUpperCase()}:</small> <span style="font-size:8.5pt">${ck(ops, val)}</span></td>`;
      const lin = (...cs) => `<table class="fa-t" width="100%" cellspacing="0" cellpadding="0"><tr>${cs.join('')}</tr></table>`;
      const sec = t => `<div class="fa-sp" style="height:1.5mm;font-size:2pt;line-height:2pt">&nbsp;</div><table class="fa-t" width="100%" cellspacing="0" cellpadding="0"><tr><td class="fa-h" style="background:#0b2a6b;color:#ffffff;font-weight:bold;font-size:9pt;padding:0.7mm 2mm">${t}</td></tr></table>`;
      const H = 'border:1px solid #9fb0cf;background:#e8f0ff;color:#0b2a6b;font-weight:bold;font-size:7.5pt;padding:0.6mm 1.6mm';
      const M = 'border:1px solid #9fb0cf;font-size:8.5pt;padding:0.5mm 1.6mm;height:4.6mm';
      const mov = `<table class="fa-t fa-m" width="100%" cellspacing="0" cellpadding="0"><tr>${[['ANO', 9], ['SÉRIE', 15], ['TURMA', 11], ['TURNO', 11], ['UNIDADE ESCOLAR', 34], ['OBSERVAÇÃO', 20]].map(([t, w]) => `<td width="${w}%" style="${H}">${t}</td>`).join('')}</tr>${[...Array(FA_MOV)].map((_, i) => `<tr>${['mA', 'mS', 'mT', 'mN', 'mU', 'mO'].map(k => `<td style="${M}">${esc(d[k + i] || '') || '&nbsp;'}</td>`).join('')}</tr>`).join('')}</table>`;
      const obsL = (d.obs || '').split('\n'); const obs = `<table class="fa-t fa-m" width="100%" cellspacing="0" cellpadding="0">${[0, 1].map(i => `<tr><td width="100%" style="${M}">${esc(obsL[i] || '') || '&nbsp;'}</td></tr>`).join('')}</table>`;
      return `${cab('FICHA DE MATRÍCULA')}
        ${lin(c('Ano letivo', d.ano, 18), c('Nº matrícula', d.mat, 22), c('Segmento', faSeg(d.turma), 26), c('Turma', (d.turma || '').replace(/ \(.*\)/, ''), 18), c('Turno', d.turno, 16))}
        ${sec('🎒 Aluno(a)')}
        <table class="fa-t" width="100%" cellspacing="0" cellpadding="0"><tr><td width="84%" style="vertical-align:top">
        ${lin(c('ID', d.idA, 50), c('NIS', d.nis, 50))}
        ${lin(c('Nome', (d.nome || '').toUpperCase(), 100))}
        ${lin(c('Pai', d.pai, 68), c('Fone', d.telPai, 32))}
        ${lin(c('Mãe', d.mae, 68), c('Fone', d.telMae, 32))}
        ${lin(c('Data de nascimento', dt(d.nasc), 50), c('Cor / raça', d.cor, 50))}
        </td><td width="16%" align="center" style="vertical-align:middle;border:1px solid #9fb0cf;font-size:8pt;color:#6b7280;text-align:center">FOTO 3x4</td></tr></table>
        ${lin(c('Nacionalidade', d.nacion, 34), c('Cidade', d.natural, 52), c('UF', d.uf, 14))}
        ${sec('📜 Registro civil')}
        ${lin(c('Termo', d.rcTermo, 30), c('Folha', d.rcFolha, 16), c('Livro', d.rcLivro, 16), c('Data de expedição', dt(d.rcExp), 38))}
        ${lin(c('Cartório', d.rcCart, 50), c('Cidade', d.rcCid, 36), c('UF', d.rcUf, 14))}
        ${lin(c('Identidade', d.rg, 24), c('Órgão emissor', d.rgOrg, 18), c('UF', d.rgUf, 9), c('Expedição', dt(d.rgExp), 21), c('CPF', d.cpf, 28))}
        ${sec('🏠 Endereço')}
        ${lin(c('Local', d.rua, 84), c('Nº', d.num, 16))}
        ${lin(c('Complemento', d.compl, 50), c('Bairro', d.bairro, 50))}
        ${lin(c('Município', d.cidade, 50), c('UF', d.ufE, 14), c('CEP', d.cep, 36))}
        ${lin(c('Fone residencial', d.telRes, 30), c('Celular', d.cel, 30), c('E-mail', d.email, 40))}
        ${sec('🚌 Dados variáveis')}
        ${lin(cx('Usa transporte escolar', ['Sim', 'Não'], d.transp, 42), c('Poder público responsável pelo transporte', d.transp === 'Sim' ? d.poder : '', 58))}
        ${lin(cx('Zona', ['Urbana', 'Rural'], d.zona, 30), cx('Nec. especiais', ['Sim', 'Não'], d.nee, 30), c('Tipo de necessidade', d.nee === 'Sim' ? d.neeTipo : '', 40))}
        ${sec('📋 Informações do ano anterior')}
        ${lin(c('Procedência', d.proced, 46), cx('Situação', ['Aprovado', 'Reprovado', 'Desistente'], d.sitAnt, 54))}
        ${lin(cx('Após a data de referência do Censo', ['Transferido', 'Desistente', 'Falecido'], d.censo, 100))}
        ${sec('🏫 Movimento escolar')}${mov}
        ${sec('📝 Observações')}${obs}
        <table class="fa-t fa-ass" width="100%" cellspacing="0" cellpadding="0" style="margin-top:6mm"><tr><td width="55%" style="vertical-align:bottom;font-size:9.5pt">${CIDADE.split(' —')[0]} — PA, ${d.data ? extenso(d.data) : '____/____/______'}.</td><td width="5%">&nbsp;</td><td width="40%" align="center" style="font-size:9pt;text-align:center">________________________________<br>Responsável</td></tr></table>`; }
  };

  /* ---------- ficha de matrícula do pré-vestibular (meia folha) ---------- */
  TIPOS.fichapv = {
    nome: 'Ficha do Pré-Vestibular', icone: '🎓', desc: 'Ficha de matrícula do Pré-Vestibular, com o quadro da secretaria. Duas por folha', setores: ['secretaria'],
    titulo: d => `Ficha Pré-Vestibular ${d.ano || ''}${d.aluno ? ' — ' + d.aluno : ''}`,
    novo: () => ({ ano: String(new Date().getFullYear() + (new Date().getMonth() >= 9 ? 1 : 0)), uf: 'PA', copias: '2' }),
    form: d => { const g = (l, id) => lab(l, inp(id, d[id]));
      return `<div class="g3">${g('Ano', 'ano')}${g('Aluno(a)', 'aluno')}${lab('Nascido(a) em', inp('nasc', d.nasc, '', 'date'))}${g('Na cidade de', 'natural')}${g('Estado', 'uf')}${g('Endereço', 'end')}${g('Bairro', 'bairro')}${g('CEP', 'cep')}${g('Fone(s)', 'fones')}${g('RG nº', 'rg')}${g('Órgão emissor', 'rgOrg')}${g('CPF', 'cpf')}${g('Filho(a) de (pai)', 'pai')}${g('e (mãe)', 'mae')}</div>
      <h4 class="fa-f">Para uso da secretaria</h4><div class="g3">${g('Matrícula', 'mat')}${g('Valor da parcela (R$)', 'parcela')}${g('Autorizado por', 'autor')}${lab('Pago em', inp('pago', d.pago, '', 'date'))}${lab('Fichas por folha', sel('copias', d.copias || '2', ['1', '2']))}</div>
      <p class="dica">Deixe os campos em branco para imprimir fichas para a família preencher à mão.</p>`; },
    campos: ['ano', 'aluno', 'nasc', 'natural', 'uf', 'end', 'bairro', 'cep', 'fones', 'rg', 'rgOrg', 'cpf', 'pai', 'mae', 'mat', 'parcela', 'autor', 'pago', 'copias'],
    doc: d => { const B = 'border:1px solid #9fb0cf;padding:0.4mm 1.8mm;vertical-align:middle;line-height:1.2';
      const c = (l, val, w) => `<td width="${w}%" class="fa-c" style="${B}"><small style="font-size:7pt;color:#4b5b7c">${l.toUpperCase()}</small><br><b style="font-size:10pt">${esc(val || '') || '&nbsp;'}</b></td>`;
      const lin = (...cs) => `<table class="fa-t" width="100%" cellspacing="0" cellpadding="0"><tr>${cs.join('')}</tr></table>`;
      const L = 'font-size:9pt;padding:0.8mm 0', U = (val, n) => val ? `<b style="font-size:9.5pt">${esc(val)}</b>` : '_'.repeat(n);
      const via = () => `<div class="doc-aviso">${cab('FICHA DE MATRÍCULA PRÉ-VESTIBULAR ' + (d.ano || ''))}
        ${lin(c('Aluno(a)', (d.aluno || '').toUpperCase(), 100))}
        ${lin(c('Nascido(a) em', d.nasc ? fmt(d.nasc) : '', 28), c('Na cidade de', d.natural, 52), c('Estado', d.uf, 20))}
        ${lin(c('Endereço', d.end, 100))}
        ${lin(c('Bairro', d.bairro, 40), c('CEP', d.cep, 24), c('Fone(s)', d.fones, 36))}
        ${lin(c('RG nº', d.rg, 34), c('Órgão emissor', d.rgOrg, 30), c('CPF', d.cpf, 36))}
        ${lin(c('Filho(a) de', d.pai, 50), c('e', d.mae, 50))}
        <div class="fa-sp" style="height:1.5mm;font-size:2pt;line-height:2pt">&nbsp;</div>
        <table class="fa-t" width="100%" cellspacing="0" cellpadding="0"><tr>
          <td width="50%" style="border:1.5px solid #0b2a6b;padding:1.5mm 2.5mm;vertical-align:top"><p style="margin:0 0 1.5mm;font-size:9.5pt;color:#0b2a6b"><b>PARA USO DA SECRETARIA</b></p><p style="${L};margin:0">Matrícula: ${U(d.mat, 22)}</p><p style="${L};margin:0">Valor da parcela: R$ ${U(d.parcela, 18)}</p><p style="font-size:8.5pt;margin:3mm 0 0;text-align:center">${d.autor ? `<b>${esc(d.autor)}</b><br>` : '___________________________________<br>'}Autorizado por</p></td>
          <td width="50%" style="border:1.5px dashed #0b2a6b;padding:1.5mm 2.5mm;vertical-align:top"><p style="margin:0 0 1.5mm;font-size:9.5pt;color:#0b2a6b;text-align:center"><b>FICHA DE MATRÍCULA PRÉ-VESTIBULAR ${esc(d.ano || '')}</b></p><p style="${L};margin:0">Aluno(a): ${U(d.aluno, 26)}</p><p style="${L};margin:0">Matrícula: ${U(d.mat, 26)}</p><p style="font-size:8.5pt;margin:3mm 0 0;text-align:center">${d.pago ? `<b>${fmt(d.pago)}</b><br>` : '___________________________________<br>'}Pago em</p></td>
        </tr></table></div>`;
      return d.copias === '2' ? `<div class="doc-2">${via()}<hr class="doc-corte">${via()}</div>` : via(); }
  };

  /* ---------- declarações e ressalva (modelos da secretaria da escola) ---------- */
  const INEP = '15590798';
  const inep = () => `<p class="doc-inep">${FOLHA ? '' : `COD. INEP: ${INEP} · `}Autorização: Resolução nº 614, de 14 de novembro de 2024 — CEE</p>`;
  const neg = s => rico(s) ? seiTexto.limpar(s).replace(/\*([^*<\n]+)\*/g, '<b>$1</b>') : esc(s).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').split(/\n\s*\n/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');
  const SIT_RES = ['Aprovado(a)', 'Reprovado(a)', 'Desistente', 'Cancelou', 'Cursando', 'Dependência'];
  const serieNome = t => { t = t || ''; if (/Médio|Convênio/.test(t)) return t.replace(/ \(.*\)/, '') + ' do Ensino Médio'; if (/º ano/.test(t)) return t + ' do Ensino Fundamental'; if (/Maternal|Pré I/.test(t)) return t + ' da Educação Infantil'; return t; };
  const MOD_DEC = {
    pagamento: { nome: 'Pagamento de mensalidades (para Imposto de Renda)', curto: 'Pagamento' },
    servico: { nome: 'Prestação de serviço (funcionário ou ex-funcionário)', curto: 'Serviço prestado' },
    liberacao: { nome: 'Liberação de funcionário (para outra escola ou órgão)', curto: 'Liberação' },
    matricula: { nome: 'Matrícula do aluno (está estudando na escola)', curto: 'Matrícula' },
    transferencia: { nome: 'Transferência do aluno (saiu da escola)', curto: 'Transferência' },
    livre: { nome: 'Texto livre', curto: 'Livre' }
  };
  // valor por extenso em reais
  function porExtenso(n) {
    const U = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
    const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
    const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
    const ate999 = x => { if (x === 100) return 'cem'; const c = Math.floor(x / 100), r = x % 100; const p = []; if (c) p.push(C[c]); if (r) p.push(r < 20 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : '')); return p.join(' e '); };
    if (!n) return 'zero';
    const mi = Math.floor(n / 1e6), mil = Math.floor(n / 1000) % 1000, r = n % 1000; const p = [];
    if (mi) p.push(mi === 1 ? 'um milhão' : ate999(mi) + ' milhões');
    if (mil) p.push(mil === 1 ? 'mil' : ate999(mil) + ' mil');
    if (r) p.push(ate999(r));
    const sep = (r && (r < 100 || r % 100 === 0)) || (!r && mil && (mil < 100 || mil % 100 === 0)) ? ' e ' : ' ';
    return p.length === 1 ? p[0] : p.slice(0, -1).join(' ') + sep + p[p.length - 1];
  }
  function reais(s) {
    const t = String(s || '').replace(/[R$\s]/g, ''); if (!t) return null;
    const n = parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); if (isNaN(n)) return null;
    const r = Math.floor(n + 1e-9), c = Math.round((n - r) * 100);
    const num = 'R$ ' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    let ext = r ? porExtenso(r) + (r === 1 ? ' real' : (r % 1e6 === 0 ? ' de reais' : ' reais')) : '';
    if (c) ext += (ext ? ' e ' : '') + porExtenso(c) + (c === 1 ? ' centavo' : ' centavos');
    return `${num} (${ext})`;
  }
  const doc2 = (rg, cpf) => [rg && 'RG nº ' + rg, cpf && 'CPF nº ' + cpf].filter(Boolean).join(' e ');
  // mensalidades em atraso de um aluno (fichas do Controle de mensalidades)
  const normNome = n => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  function pendenciaDe(nome, docs, ate) {
    const n = normNome(nome), lim = ate || hoje(), l = []; if (!n) return { qtd: 0, meses: '', fichas: 0 };
    const fichas = docs.filter(d => d.tipo === 'mensalidades' && normNome(d.aluno) === n);
    for (const d of fichas) { const y = +d.ano || new Date().getFullYear(), pg = d.pagos || {}; for (let i = 0; i < 12; i++) { const vk = `${y}-${String(i + 1).padStart(2, '0')}-${String(d.venc || '05').padStart(2, '0')}`; if (!(pg[i] || {}).d && vk < lim) l.push(`${MESES[i].slice(0, 3)}/${y}`); } }
    return { qtd: l.length, meses: l.join(', '), fichas: fichas.length };
  }
  window.seiPendencia = async (nome, ate) => pendenciaDe(nome, await todos(), ate);
  function textoDec(o) {
    const L = '______________________________';
    if (o.modelo === 'pagamento') return `Declaramos, para os devidos fins, que o(a) Sr.(a) *${(o.resp || L).toUpperCase()}*${doc2(o.rg, o.cpf) ? ', portador(a) do ' + doc2(o.rg, o.cpf) : ''}, efetuou pagamento na secretaria do Sistema de Ensino Incentivo no valor de *${reais(o.valor) || 'R$ ________'}*, referente às mensalidades de estudos do(a) aluno(a) *${(o.aluno || L).toUpperCase()}*.\n\nAluno(a) devidamente matriculado(a) neste Sistema de Ensino, onde cursou o(a) ${serieNome(o.turma)} no ano de ${o.anoRef || '____'}.`;
    if (o.modelo === 'servico') return `Declaramos, para os devidos fins, que *${(o.nome || L).toUpperCase()}*${doc2(o.rg2, o.cpf2) ? ', portador(a) do ' + doc2(o.rg2, o.cpf2) : ''}, ${o.ate ? 'prestou' : 'presta'} serviços neste Sistema de Ensino como *${(o.funcao || '__________').toUpperCase()}*${o.ativ ? ', atuando ' + o.ativ.replace(/^atuando\s+/i, '') : ''}, desde ${o.desde || '__________'}${o.ate ? ' até ' + o.ate : ' até a presente data'}.`;
    if (o.modelo === 'liberacao') return `Honrados em cumprimentá-lo(a), vimos por meio deste solicitar a liberação do(a) Sr.(a) *${(o.nome || L).toUpperCase()}*${doc2(o.rg2, o.cpf2) ? ', portador(a) do ' + doc2(o.rg2, o.cpf2) : ''}, em razão do(a) ${o.motivo || '__________'}, que ocorrerá ${/^\d|^nos?\b|^dias?\b/i.test(o.quando || '') ? (/^\d/.test(o.quando) ? 'no(s) dia(s) ' : '') + o.quando : 'no dia ' + (o.quando || '__________')}${o.turno ? ', no(s) turno(s) da ' + o.turno : ''}.\n\nSem mais para o momento, reiteramos votos de estima e consideração.\n\nAtenciosamente,`;
    if (o.modelo === 'matricula') return `Declaramos, para os devidos fins, que o(a) aluno(a) *${(o.alunoM || L).toUpperCase()}*${o.nasc ? ', nascido(a) em ' + fmt(o.nasc) : ''}, está regularmente matriculado(a) neste Sistema de Ensino, cursando o(a) *${serieNome(o.turma)}*${o.turnoM ? ', no turno da ' + o.turnoM.toLowerCase() : ''}, no ano letivo de ${o.anoM || new Date().getFullYear()}.`;
    if (o.modelo === 'transferencia') return `Declaramos, para os devidos fins, que o(a) aluno(a) *${(o.alunoM || L).toUpperCase()}*${o.nasc ? ', nascido(a) em ' + fmt(o.nasc) : ''}, esteve regularmente matriculado(a) neste Sistema de Ensino, cursando o(a) *${serieNome(o.turma)}* no ano letivo de ${o.anoM || new Date().getFullYear()}, e solicitou transferência nesta data${o.motivo ? ' (' + o.motivo + ')' : ''}.\n\nO histórico escolar será expedido no prazo de até 30 (trinta) dias.`;
    return o.texto || 'Declaramos, para os devidos fins, que ';
  }
  const COLS = [['a1', '1ª Aval.'], ['a2', '2ª Aval.'], ['r1', '1ª Rec.'], ['a3', '3ª Aval.'], ['a4', '4ª Aval.'], ['r2', '2ª Rec.']];
  const num = s => { const n = parseFloat(String(s || '').replace(',', '.')); return isNaN(n) ? null : n; };
  // Regra SEI: 1ª Rec. troca a menor nota entre a 1ª e a 2ª avaliação (se for maior);
  // 2ª Rec. troca a menor das 4 notas (se for maior). Média de aprovação: 7.
  function mediaSEI(a1, a2, r1, a3, a4, r2, rf) { const ok = x => typeof x === 'number' && !isNaN(x);
    let s1 = [a1, a2]; if (ok(r1) && ok(a1) && ok(a2)) { const i = a1 <= a2 ? 0 : 1; if (r1 > s1[i]) s1[i] = r1; }
    let v = [...s1, a3, a4]; const tem = v.filter(ok); if (!tem.length) return null;
    if (v.every(ok)) for (const r of [r2, rf]) if (ok(r)) { const i = v.indexOf(Math.min(...v)); if (r > v[i]) v[i] = r; }
    return Math.round(v.filter(ok).reduce((s, x) => s + x, 0) / v.filter(ok).length * 10) / 10; }
  function media(n) { if (!n) return ''; const m = mediaSEI(num(n.a1), num(n.a2), num(n.r1), num(n.a3), num(n.a4), num(n.r2));
    if (m === null || ['a1', 'a2', 'a3', 'a4'].some(k => num(n[k]) === null)) return ''; return m.toFixed(1).replace('.', ','); }
  const lerLinha = tr => Object.fromEntries([...tr.querySelectorAll('.nt')].map(i => [i.dataset.c, i.value.trim()]));
  const lerNotas = () => Object.fromEntries([...document.querySelectorAll('#notas tbody tr')].map(tr => [tr.dataset.d, lerLinha(tr)]));
  const DIAS = d => d === 'Segunda a sábado' ? ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] : ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
  const lerGrade = () => { const g = {}; document.querySelectorAll('#grade .gd').forEach(s => { const k = s.dataset.k; const p = document.querySelector(`#grade .gp[data-k="${k}"]`); if (s.value || (p && p.value.trim())) g[k] = { d: s.value, p: p ? p.value.trim() : '' }; }); return g; };
  const TIPOS_EV = ['Feriado', 'Ponto facultativo', 'Recesso / férias', 'Avaliação', 'Recuperação', 'Reunião', 'Evento', 'Letivo (sábado)', 'Planejamento'];
  const COR_EV = { 'Feriado': '#e53935', 'Ponto facultativo': '#f06292', 'Recesso / férias': '#fb8c00', 'Avaliação': '#1e88e5', 'Recuperação': '#8e24aa', 'Reunião': '#43a047', 'Evento': '#00acc1', 'Letivo (sábado)': '#3949ab', 'Planejamento': '#6d4c41' };
  const linhaEv = e => `<div class="ev"><input type="date" class="ev-de" value="${esc(e.de || '')}"><input type="date" class="ev-ate" value="${esc(e.ate || '')}" title="Até (opcional)"><select class="ev-tipo">${TIPOS_EV.map(t => `<option ${e.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}</select><input class="ev-desc" placeholder="Descrição" value="${esc(e.desc || '')}"><button type="button" class="b ghost ev-x" title="Tirar">✕</button></div>`;

  /* ---------- impressão ---------- */
  const NOME_SETOR = { secretaria: 'Secretaria Escolar', coordenacao: 'Coordenação Pedagógica', avisos: 'Secretaria Escolar', calendario: 'Secretaria Escolar', horarios: 'Coordenação Pedagógica', financeiro: 'Setor Financeiro' }[SETOR];
  // Cabeçalho: a arte aprovada do site (mascote, Nº 1 em aprovação e logo) com o título na faixa
  const tamTit = t => t.length <= 24 ? Math.min(22, Math.round(330 / Math.max(8, t.length) * 10) / 10) : Math.max(8.5, Math.min(11.5, Math.round(600 / t.length * 10) / 10));
  const cab0 = titulo => `<div class="sei-cab"><div class="sei-cab-tx"><strong class="${titulo.length > 24 ? 'duas' : ''}" style="font-size:${tamTit(titulo)}pt">${esc(titulo)}</strong></div></div><div class="sei-fita"><b>SISTEMA DE ENSINO INCENTIVO</b> · ${NOME_SETOR}${segDoc && SEGS[segDoc] ? ' — ' + SEGS[segDoc].nome : ''}</div>`;
  // Folha no estilo das folhas de aula (mascote, placa, título e barra). FOLHA é preenchido antes de imprimir/baixar.
  let FOLHA = null, titCap = null, nCab = 0;
  const cab = titulo => { if (!titCap) titCap = titulo; if (!FOLHA) return cab0(titulo); if (FOLHA.metades) return ''; return FOLHA.duas ? `<img class="folha-banda" src="${FOLHA.banda}" alt="">` : nCab++ ? '' : `<img class="folha-cab" src="${FOLHA.cab}" alt="">`; };
  const PEQ = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'em', 'para']);
  const tituloCaso = t => t.toLowerCase().split(' ').map((w, i) => i && PEQ.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  const PLACA = { secretaria: ['SECRETARIA', 'ESCOLAR'], coordenacao: ['COORDENAÇÃO', 'PEDAGÓGICA'], avisos: ['AVISOS', 'E COMUNICADOS'], calendario: ['CALENDÁRIO', 'ESCOLAR'], horarios: ['HORÁRIOS', 'DE AULA'], financeiro: ['FINANCEIRO', 'SEI'] };
  function faixa(d) {
    const t = TIPOS[d.tipo]; const ano = (d.data || '').slice(0, 4);
    const docN = t.nome.split(' /')[0] + (d.numero ? ` nº ${d.numero}/${ano}` : '') + (d.modelo && MOD_DEC[d.modelo] ? ' — ' + MOD_DEC[d.modelo].curto : '');
    const quem = d.aluno || d.alunoM ? ['Aluno(a)', d.aluno || d.alunoM] : d.nome ? ['Nome', d.nome] : d.resp ? ['Responsável', d.resp] : d.assunto || d.titulo ? ['Assunto', d.assunto || d.titulo] : d.tipoR ? ['Reunião', d.tipoR] : (d.publico || d.para) ? ['Para', d.publico || d.para] : ['Setor', NOME_SETOR];
    const tur = d.turma && !(d.tipo === 'declaracao' && ['servico', 'liberacao', 'livre'].includes(d.modelo)) ? ['Turma', [d.turma, d.classe].filter(Boolean).join(' ').replace(/ \((Médio|Convênio)\)/, '')] : d.grupo && GRUPOS[d.grupo] ? ['Área', nomeGrupo(d)] : ['Segmento', segDoc && SEGS[segDoc] ? SEGS[segDoc].nome : 'Todos'];
    return [['Documento', docN], quem, ['Data', (d.tipo === 'frequencia' || d.tipo === 'vales') && d.mes ? (MESES[+d.mes.slice(5, 7) - 1] || '') + ' de ' + d.mes.slice(0, 4) : fmt(d.data) || d.ano || ''], tur];
  }
  async function prepFolha(d) {
    segDoc = d.seg || null; FOLHA = null; titCap = null; nCab = 0; TIPOS[d.tipo].doc(d); const tit = tituloCaso(titCap || TIPOS[d.tipo].nome);
    const pl = PLACA[SETOR] || PLACA.secretaria; const sg = segDoc && SEGS[segDoc] ? SEGS[segDoc].nome : d.grupo && GRUPOS[d.grupo] ? (d.sub && GRUPOS.pag.subs[d.sub] ? GRUPOS.pag.subs[d.sub].nome : GRUPOS[d.grupo].nome) : '';
    const o = { titulo: tit, curto: tit, placa: { grande: pl[0], linhas: [pl[1], sg.toUpperCase()] }, campos: faixa(d), selo: ['COD. INEP', INEP], rodape: [NOME_SETOR, sg || 'Sistema de Ensino Incentivo'], num: 'SEI', estilo: new URLSearchParams(location.search).get('cab') || 'formal' };
    if ((d.copias === '2' || d.copias === '3')) { o.agua = 'duas'; o.campos = o.campos.filter(c => c[0] === 'Documento'); }
    if (d.tipo === 'carteirinha' && window.seiFolha.cartaoFundo) CART_BG = { f: await seiFolha.cartaoFundo(false), v: await seiFolha.cartaoFundo(true) };
    if (TIPOS[d.tipo].livre) { const c = document.createElement('canvas'); c.width = 124; c.height = 175; const cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 124, 175); FOLHA = { fundo: c.toDataURL('image/jpeg'), cab: '', banda: '', livre: true }; nCab = 0; document.body.style.setProperty('--fundo-doc', `url(${FOLHA.fundo})`); return; }
    if (TIPOS[d.tipo].arte) Object.assign(o, TIPOS[d.tipo].arte(d));
    FOLHA = Object.assign(await window.seiFolha.compor(o), { duas: (d.copias === '2' || d.copias === '3'), metades: !!o.metades }); nCab = 0;
    document.body.style.setProperty('--fundo-doc', `url(${FOLHA.fundo})`);
  }
  if (window.seiFolha) document.body.classList.add('folha');
  const rodape = () => `<div class="sei-rod"><span>📍 Tv. Padre Sátiro, 442 — São Miguel do Guamá/PA</span><span>📞 (91) 9 8124-8323</span><span>📷 @_sei01</span><span class="rod-qr"><img src="assets/docs/qr-whatsapp.png" width="62" alt="QR Code do WhatsApp da escola"><br>Fale com a escola</span></div>`;
  const bloco = (t, val, alto) => `<div class="doc-b"><h4>${t}</h4><div class="doc-t${alto ? ' alto' : ''}">${val ? br(val) : '&nbsp;'}</div></div>`;
  const assina = (n, c) => `<div class="doc-ass um"><div><span></span><b>${esc(n || '')}</b><br>${esc(c || '')}</div></div>`;
  function diasDe(e) { const out = []; if (!e.de) return out; const a = new Date(e.de + 'T12:00'), b = new Date((e.ate || e.de) + 'T12:00'); for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) out.push(d.toISOString().slice(0, 10)); return out; }
  const NAO_LETIVO = new Set(['Feriado', 'Ponto facultativo', 'Recesso / férias']);
  function letivos(d, meses, fx) {
    if (!d.inicio || !d.fim) return null; const fora = new Set(), sab = new Set();
    (d.eventos || []).forEach(e => diasDe(e).forEach(x => { if (NAO_LETIVO.has(e.tipo)) fora.add(x); if (e.tipo === 'Letivo (sábado)') sab.add(x); }));
    let n = 0; for (let x = new Date(d.inicio + 'T12:00'); x <= new Date(d.fim + 'T12:00'); x.setDate(x.getDate() + 1)) { const k = x.toISOString().slice(0, 10), w = x.getDay(); if (meses && !meses.includes(x.getMonth())) continue; if (fx && (k < fx[0] || k > fx[1])) continue; if ((w >= 1 && w <= 5 && !fora.has(k)) || sab.has(k)) n++; }
    return n;
  }
  const PER_CAL = ['1º bimestre', '2º bimestre', '3º bimestre', '4º bimestre', '1º trimestre', '2º trimestre', '3º trimestre', '1º semestre', '2º semestre', 'Ano inteiro (visão geral)', 'Todos os bimestres (4 páginas)', 'Todos os trimestres (3 páginas)', 'Completo (1º + 2º semestre + geral)'];
  const NDIV = { bim: 4, tri: 3, sem: 2 }, NOME_DIV = { bim: 'bimestre', tri: 'trimestre', sem: 'semestre' };
  const somaD = (k, n) => { const x = new Date(k + 'T12:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
  function diasLet(d) { const out = []; if (!d.inicio || !d.fim) return out; const fora = new Set(), sab = new Set();
    (d.eventos || []).forEach(e => diasDe(e).forEach(x => { if (NAO_LETIVO.has(e.tipo)) fora.add(x); if (e.tipo === 'Letivo (sábado)') sab.add(x); }));
    for (let x = new Date(d.inicio + 'T12:00'); x <= new Date(d.fim + 'T12:00'); x.setDate(x.getDate() + 1)) { const k = x.toISOString().slice(0, 10), w = x.getDay(); if ((w >= 1 && w <= 5 && !fora.has(k)) || sab.has(k)) out.push(k); } return out; }
  // divisão padrão: semestres por mês (jan–jun, jul–dez); bimestres e trimestres com o mesmo número de dias letivos
  function divPadrao(d, t) {
    if (!d.inicio || !d.fim) return []; const y = d.inicio.slice(0, 4);
    if (t === 'sem') { const meio = y + '-07-01'; return [[d.inicio, d.fim < meio ? d.fim : somaD(meio, -1)], [d.inicio > meio ? d.inicio : meio, d.fim]]; }
    const L = diasLet(d), n = NDIV[t]; if (!L.length) return []; const out = [];
    for (let i = 0; i < n; i++) out.push([i ? L[Math.round(i * L.length / n)] : d.inicio, null]);
    for (let i = 0; i < n; i++) out[i][1] = i < n - 1 ? somaD(out[i + 1][0], -1) : d.fim; return out;
  }
  const divs = (d, t) => { const g = (d.divisoes || {})[t]; return g && g.length === NDIV[t] && g.every(x => x[0] && x[1]) ? g : divPadrao(d, t); };
  function perDe(d) { const m = /^(\d)º (bimestre|trimestre|semestre)$/.exec(d.semestre || ''); if (!m) return null; const t = { bimestre: 'bim', trimestre: 'tri', semestre: 'sem' }[m[2]]; const f = divs(d, t)[+m[1] - 1]; return f ? { rot: d.semestre, faixa: f } : null; }
  const mesesFx = f => { const a = +f[0].slice(5, 7) - 1, b = +f[1].slice(5, 7) - 1; return Array.from({ length: Math.max(1, b - a + 1) }, (_, i) => a + i); };
  const linhaDiv = (t, i, f) => `<tr><th>${i + 1}º ${NOME_DIV[t]}</th><td><input type="date" class="dv" data-t="${t}" data-i="${i}" data-p="0" value="${esc((f || [])[0] || '')}"></td><td><input type="date" class="dv" data-t="${t}" data-i="${i}" data-p="1" value="${esc((f || [])[1] || '')}"></td></tr>`;
  const tabDivs = d => Object.keys(NDIV).map(t => { const g = divs(d, t); return `<table class="dv-t"><thead><tr><th>${NOME_DIV[t][0].toUpperCase() + NOME_DIV[t].slice(1)}s</th><th>Início</th><th>Fim</th></tr></thead><tbody>${Array.from({ length: NDIV[t] }, (_, i) => linhaDiv(t, i, g[i])).join('')}</tbody></table>`; }).join('');
  const mesesDe = d => d.semestre === '1º semestre' ? [0, 1, 2, 3, 4, 5] : d.semestre === '2º semestre' ? [6, 7, 8, 9, 10, 11] : [...Array(12).keys()];
  // feriados nacionais (e do Pará) do ano, com Carnaval, Páscoa e Corpus Christi calculados
  function feriadosDe(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, dd = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - dd - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1; const pascoa = new Date(y, mes - 1, dia, 12);
    const rel = n => { const x = new Date(pascoa); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }; const F = (md, desc, tipo) => ({ de: `${y}-${md}`, ate: '', tipo: tipo || 'Feriado', desc });
    return [F('01-01', 'Confraternização Universal'), { de: rel(-48), ate: '', tipo: 'Ponto facultativo', desc: 'Segunda-feira de Carnaval' }, { de: rel(-47), ate: '', tipo: 'Feriado', desc: 'Carnaval' }, { de: rel(-46), ate: '', tipo: 'Ponto facultativo', desc: 'Quarta-feira de Cinzas' },
      { de: rel(-3), ate: '', tipo: 'Ponto facultativo', desc: 'Quinta-feira Santa' }, { de: rel(-2), ate: '', tipo: 'Feriado', desc: 'Sexta-feira Santa' }, F('04-21', 'Tiradentes'), F('05-01', 'Dia do Trabalhador'), { de: rel(60), ate: '', tipo: 'Feriado', desc: 'Corpus Christi' },
      F('08-15', 'Adesão do Pará'), F('09-07', 'Independência do Brasil'), F('10-12', 'Nossa Senhora Aparecida / Dia das Crianças'), F('11-02', 'Finados'), F('11-15', 'Proclamação da República'), F('11-20', 'Dia da Consciência Negra'), F('12-25', 'Natal')];
  }
  const COR_MES = ['#1e6fe8', '#7b3fd6', '#0a9d74', '#f0671f', '#2f47c4', '#d6336c', '#0d8f8f', '#f29f05', '#5b3cc4', '#c62828', '#0b8ed1', '#2e8b3e'];
  const ICO_MES = [
    '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/>',
    '<path d="M3 9c0-2 2-3 4.5-3S12 7.5 12 7.5 14.5 6 16.5 6 21 7 21 9c0 4-3 7-5 7s-2.5-2-4-2-2 2-4 2-5-3-5-7z"/><circle cx="8" cy="10" r="1.3"/><circle cx="16" cy="10" r="1.3"/>',
    '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
    '<path d="M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13"/>',
    '<circle cx="12" cy="10" r="2.5"/><path d="M12 7.5c0-3 3-4 3-4s1 3-1.5 4.5M14.5 10c3 0 4 3 4 3s-3 1-4.5-1.5M12 12.5c0 3-3 4-3 4s-1-3 1.5-4.5M9.5 10c-3 0-4-3-4-3s3-1 4.5 1.5M12 13v8"/>',
    '<path d="M2 5h20M3 5l2.5 5L8 5l2.5 5L13 5l2.5 5L18 5l2.5 5L22 5M8 21l4-7 4 7M10 18h4"/>',
    '<path d="M12 2 19 9 12 16 5 9z"/><path d="M12 16c0 3 2 3 1 6M5 9h14M12 2v14"/>',
    '<path d="M4 20c4-1 6-6 6-11 3 2 5 5 5 9M15 18c2-3 2-7 0-11 3 1 5 4 5 8"/><path d="M3 20h18"/>',
    '<path d="M5 21V4M5 4h13l-3 4 3 4H5"/>',
    '<ellipse cx="12" cy="9" rx="5" ry="6"/><path d="M12 15l-1 2h2zM12 17c0 2-2 2-1 5"/>',
    '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M20 10v6"/>',
    '<path d="M12 2l2.4 5 5.6.8-4 3.9.9 5.6L12 14.6 7.1 17.3 8 11.7 4 7.8 9.6 7z"/><path d="M12 17v5M9 22h6"/>'];
  const escMes = h => '#' + [1, 3, 5].map(i => Math.round(parseInt(h.slice(i, i + 2), 16) * .45).toString(16).padStart(2, '0')).join('');
  const svgMes = m => `<img class="cm-ic" alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='48' height='48' fill='none' stroke='#ffffff' stroke-width='1.7' stroke-linecap='round' stroke-linejoin='round'>${ICO_MES[m]}</svg>`)}">`;
  const CURTO_EV = { 'Feriado': 'Feriado', 'Ponto facultativo': 'Facultativo', 'Recesso / férias': 'Recesso' };
  function docCalendario(d) {
    const y = +d.ano || new Date().getFullYear(); const marca = {};
    (d.eventos || []).forEach(e => diasDe(e).forEach(x => { if (!marca[x] || NAO_LETIVO.has(e.tipo)) marca[x] = e.tipo; }));
    const ini = d.inicio, fim = d.fim; const evs = [...(d.eventos || [])].sort((a, b) => a.de.localeCompare(b.de));
    const dd = k => k.slice(8, 10);
    const mes = (m, mini, fx) => {
      const c = COR_MES[m]; const p = new Date(y, m, 1).getDay(); const n = new Date(y, m + 1, 0).getDate(); const nl = letivos(d, [m], fx); const dentro = k => !fx || (k >= fx[0] && k <= fx[1]);
      let h = '<tr>' + '<td></td>'.repeat(p);
      for (let i = 1; i <= n; i++) { const k = `${y}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`; const t = marca[k]; const w = (p + i - 1) % 7; const cls = w === 0 ? 'dom' : w === 6 ? 'sab' : '';
        const n2 = String(i).padStart(2, '0'); const ehIni = k === ini || k === fim; const fo = dentro(k) ? '' : ' fora';
        h += t ? `<td class="${cls}${fo}" style="background:${COR_EV[t]};color:#fff"><b>${n2}</b></td>` : `<td class="${cls}${fo}${ehIni ? ' ini' : ''}"${ehIni ? ` style="background:#ffd34d;color:#0b2a5b"` : ''}>${n2}</td>`; if (w === 6 && i < n) h += '</tr><tr>'; }
      const me = evs.filter(e => (+e.de.slice(5, 7) - 1) === m && +e.de.slice(0, 4) === y);
      const extra = []; if (ini && +ini.slice(5, 7) - 1 === m && +ini.slice(0, 4) === y) extra.push({ de: ini, tipo: '_ini', desc: 'Início das aulas' }); if (fim && +fim.slice(5, 7) - 1 === m && +fim.slice(0, 4) === y) extra.push({ de: fim, tipo: '_fim', desc: 'Encerramento das aulas' });
      const lista = me.concat(extra).filter(e => !fx || (e.de <= fx[1] && (e.ate || e.de) >= fx[0])).sort((a, b) => a.de.localeCompare(b.de));
      return `<div class="cm${mini ? ' mini' : ''}" style="--c:${c};--pt:${tintaHex(c, .3)};--pt2:${tintaHex(c, .16)};--rt:${[-1.1, .8, -.5, 1, -.8, .5][m % 6]}deg"><div class="cm-h cm-art" style="background:${c} url(assets/calendario/mes-${String(m + 1).padStart(2, '0')}.jpg?v=1) right center/cover no-repeat;--cd:${escMes(c)}"><b>${MESES[m].toUpperCase()}</b><em>${String(m + 1).padStart(2, '0')}</em>${nl !== null ? `<span>${nl} dias letivos</span>` : ''}</div>
        <table class="cm-t"><tr>${['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map((x, i) => `<th class="${i === 0 ? 'dom' : ''}" style="color:${i === 0 ? '#e53935' : c}">${x}</th>`).join('')}</tr>${h}</tr></table>
        ${mini ? '' : `<div class="cm-ev">${lista.map(e => `<p style="border-left-color:${e.tipo === '_ini' || e.tipo === '_fim' ? '#e0a800' : COR_EV[e.tipo] || c}"><i style="background:${e.tipo === '_ini' || e.tipo === '_fim' ? '#e0a800' : COR_EV[e.tipo] || c}">${dd(e.de)}${e.ate && e.ate !== e.de ? '–' + dd(e.ate) : ''}</i><span>${esc(e.desc || e.tipo)}${CURTO_EV[e.tipo] ? ` <em>(${CURTO_EV[e.tipo]})</em>` : ''}</span></p>`).join('') || '<p class="vazio">—</p>'}</div>`}</div>`;
    };
    const TODOS = [...Array(12).keys()]; const sem = n => ({ rot: n + 'º semestre', faixa: divs(d, 'sem')[n - 1] });
    const lst = t => divs(d, t).map((f, i) => ({ rot: `${i + 1}º ${NOME_DIV[t]}`, faixa: f }));
    const per = perDe(d), sv = d.semestre || '';
    const blocos = (per ? [per] : /bimestres/.test(sv) ? lst('bim') : /trimestres/.test(sv) ? lst('tri') : /^Completo/.test(sv) ? [sem(1), sem(2), 'G'] : ['G']).filter(b => b === 'G' || b.faixa);
    const usados = new Set(evs.map(e => e.tipo));
    const leg = `<div class="cal-leg2">${Object.entries(COR_EV).filter(([t]) => usados.has(t)).map(([t, c]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}<span><i style="background:#ffd34d"></i>Início / fim das aulas</span><span><i class="dom"></i>Domingo</span></div>`;
    const resumo = (ms, rot, fx) => { const doPer = e => fx ? e.de <= fx[1] && (e.ate || e.de) >= fx[0] : ms.includes(+e.de.slice(5, 7) - 1) && +e.de.slice(0, 4) === y; const qtd = t => evs.filter(e => doPer(e) && t.includes(e.tipo)).length;
      return `<table class="cal-res2"><tr><td class="cr-a"><small>${rot.toUpperCase()}</small><b>${y}</b></td><td><small>${fx ? 'INÍCIO' : 'INÍCIO DAS AULAS'}</small><b>${fmt(fx ? fx[0] : ini) || '—'}</b></td><td><small>${fx ? 'TÉRMINO' : 'ENCERRAMENTO'}</small><b>${fmt(fx ? fx[1] : fim) || '—'}</b></td><td><small>DIAS LETIVOS</small><b style="color:#0a9d74">${letivos(d, fx ? null : ms, fx) ?? '—'}</b></td><td><small>AVALIAÇÕES</small><b style="color:#1e6fe8">${qtd(['Avaliação', 'Recuperação'])}</b></td><td><small>FERIADOS</small><b style="color:#e53935">${qtd(['Feriado', 'Ponto facultativo'])}</b></td></tr></table>`; };
    const PRINC = ['Feriado', 'Ponto facultativo', 'Recesso / férias', 'Avaliação', 'Recuperação'];
    const pagina = (b, i) => {
      const quebra = i ? ' style="page-break-before:always;break-before:page"' : '';
      if (b === 'G') { const princ = evs.filter(e => PRINC.includes(e.tipo) && +e.de.slice(0, 4) === y).concat(ini ? [{ de: ini, tipo: '_ini', desc: 'Início das aulas' }] : [], fim ? [{ de: fim, tipo: '_fim', desc: 'Encerramento das aulas' }] : []).sort((a, b2) => a.de.localeCompare(b2.de));
        const tl = t => divs(d, t).map((f, i2) => `<span>${i2 + 1}º <b>${letivos(d, null, f) ?? '—'}</b></span>`).join('');
        const s1 = letivos(d, null, divs(d, 'sem')[0]), s2 = letivos(d, null, divs(d, 'sem')[1]);
        return `<div class="calp-pag calg-pag"${quebra}>${i ? '' : ''}${resumo(TODOS, 'Ano letivo')}<h3 class="calp-sem">Visão geral do ano letivo ${y}</h3><div class="calg">${TODOS.map(m => mes(m, true)).join('')}</div>
          <table class="calg-div"><tr><th>Dias letivos por bimestre</th><td>${tl('bim')}</td><th>por trimestre</th><td>${tl('tri')}</td></tr></table>
          ${princ.length ? `<div class="calg-ev"><h4>Datas principais</h4><div>${princ.map(e => { const c = e.tipo === '_ini' || e.tipo === '_fim' ? '#e0a800' : COR_EV[e.tipo]; return `<p><i style="background:${c}">${fmt(e.de).slice(0, 5)}${e.ate && e.ate !== e.de ? '–' + fmt(e.ate).slice(0, 5) : ''}</i>${esc(e.desc || e.tipo)}</p>`; }).join('')}</div></div>` : ''}
          <div class="calp-rod">${leg}<div class="calg-tot"><span>1º sem. <b>${s1 ?? '—'}</b></span><span>2º sem. <b>${s2 ?? '—'}</b></span><span class="t">Ano <b>${letivos(d) ?? '—'}</b></span><small>dias letivos</small></div></div></div>`; }
      const ms = mesesFx(b.faixa), nl = letivos(d, null, b.faixa); const col = ms.length === 4 ? 4 : ms.length === 2 ? 2 : ms.length === 1 ? 1 : 3;
      return `<div class="calp-pag"${quebra}>${resumo(ms, b.rot, b.faixa)}<div class="calp${col !== 3 ? ' c' + col : ms.length === 3 ? ' c3' : ''}">${ms.map(m => mes(m, false, b.faixa)).join('')}</div>
        <div class="calp-rod">${leg}<div class="calp-tot"><span>Dias letivos no ${b.rot}</span><b>${nl === null ? '—' : nl}</b></div></div></div>`; };
    return `${cab('CALENDÁRIO PEDAGÓGICO')}${blocos.map(pagina).join('')}`;
  }
  // cor de cada disciplina (a mesma no boletim e no horário)
  const COR_DISC = { 'língua portuguesa': '#1e6fe8', 'português': '#1e6fe8', 'matemática': '#e53935', 'ciências': '#0a9d74', 'biologia': '#2e8b3e', 'física': '#5b3cc4', 'química': '#d6336c', 'história': '#b8860b', 'geografia': '#0d8f8f', 'inglês': '#3949ab', 'espanhol': '#f0671f', 'arte': '#8e24aa', 'artes': '#8e24aa', 'educação física': '#f29f05', 'ensino religioso': '#6d4c41', 'filosofia': '#546e7a', 'sociologia': '#00838f', 'redação': '#c62828', 'literatura': '#ad1457' };
  const PAL = ['#1e6fe8', '#e53935', '#0a9d74', '#5b3cc4', '#f0671f', '#0d8f8f', '#d6336c', '#b8860b', '#3949ab', '#2e8b3e', '#8e24aa', '#f29f05'];
  const COR_N = {}; const corDisc = n => { if (!COR_N._) { Object.entries(COR_DISC).forEach(([k, v]) => { COR_N[normal(k)] = v; }); COR_N._ = 1; } const k = normal(n); if (COR_N[k]) return COR_N[k]; let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0; return PAL[h % PAL.length]; };
  const tinta = (hex, a) => { const m = /^#(..)(..)(..)$/.exec(hex); return m ? `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${a})` : hex; };
  const tintaHex = (hex, a) => { const m = /^#(..)(..)(..)$/.exec(hex); if (!m) return hex; return '#' + [1, 2, 3].map(i => Math.round(255 - (255 - parseInt(m[i], 16)) * a).toString(16).padStart(2, '0')).join(''); };
  const iniciais = n => (n || '').trim().split(/\s+/).filter(w => w.length > 2 || /^[A-ZÁÉÍÓÚ]/.test(w)).map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || '?';
  function docBoletim(d) {
    const n = d.notas || {}; const ds = Object.keys(n); const min = num(d.minima) || 7;
    const medias = ds.map(x => num(media(n[x]))).filter(v => v !== null);
    const mg = medias.length ? medias.reduce((a, b) => a + b, 0) / medias.length : null;
    const faltas = ds.reduce((a, x) => a + (parseInt(n[x].faltas) || 0), 0);
    const abaixo = ds.filter(x => { const m = num(media(n[x])); return m !== null && m < min; });
    const sit = !medias.length ? ['Em andamento', '#7a869a'] : abaixo.length ? ['Em recuperação', '#f0671f'] : medias.length === ds.length ? ['Aprovado(a)', '#0a9d74'] : ['Em andamento', '#1e6fe8'];
    const nota = v => { const x = num(v); const c = x === null ? null : x >= min ? '#0a9d74' : x >= min - 1 ? '#f29f05' : '#e53935';
      return x === null ? '<td class="bn vazio">—</td>' : `<td class="bn" style="background:${tintaHex(c, .16)};color:${c}"><b>${esc(String(v).replace('.', ','))}</b></td>`; };
    const tur = [d.turma, d.classe].filter(Boolean).join(' ').replace(/ \((Médio|Convênio)\)/, '');
    return `${cab('BOLETIM ESCOLAR')}
      <table class="bol-aluno"><tr><td class="bol-av" rowspan="2">${fotoDe(d) ? `<img class="bol-foto" src="${fotoDe(d)}" alt="">` : `<span>${esc(iniciais(d.aluno))}</span>`}</td><td class="bol-nome"><small>ALUNO(A)</small><b>${esc(d.aluno || '')}</b></td>
        <td class="bol-st" rowspan="2"><small>MÉDIA GERAL</small><b style="color:${mg === null ? '#7a869a' : mg >= min ? '#0a9d74' : '#e53935'}">${mg === null ? '—' : mg.toFixed(1).replace('.', ',')}</b></td>
        <td class="bol-st" rowspan="2"><small>FALTAS</small><b>${faltas}</b></td>
        <td class="bol-st" rowspan="2"><small>SITUAÇÃO</small><em style="background:${sit[1]}">${sit[0]}</em></td></tr>
        <tr><td class="bol-tags"><i>${esc(tur || '—')}</i><i>Ano letivo ${esc(d.ano || '')}</i><i>Média mínima ${esc(d.minima || '7,0')}</i></td></tr></table>
      <table class="bol-t"><thead><tr><th class="bd">Disciplina</th>${COLS.map(c => `<th>${c[1].replace('Aval.', 'Av.')}</th>`).join('')}<th class="bm">Média</th><th>Faltas</th><th>Situação</th></tr></thead><tbody>
      ${ds.map(x => { const m = media(n[x]); const mn = num(m); const c = corDisc(x); const st = mn === null ? ['', ''] : mn >= min ? ['Aprovado', '#0a9d74'] : ['Recuperação', '#e53935'];
        return `<tr><td class="bd"><i style="background:${c}"></i>${esc(x)}</td>${COLS.map(cc => nota(n[x][cc[0]])).join('')}<td class="bm" ${mn === null ? '' : `style="background:${mn >= min ? '#0a9d74' : '#e53935'};color:#fff"`}><b>${esc(m || '—')}</b></td><td class="bf">${esc(n[x].faltas || '0')}</td><td class="bs">${st[0] ? `<em style="color:${st[1]};border-color:${st[1]}">${st[0]}</em>` : ''}</td></tr>`; }).join('')}</tbody></table>
      ${medias.length ? `<div class="bol-graf"><h4>Desempenho por disciplina</h4><div class="bg-cols">${ds.map(x => { const mn = num(media(n[x])); if (mn === null) return ''; const c = corDisc(x);
        return `<div class="bg-l"><span>${esc(x)}</span><div class="bg-b"><i style="width:${Math.min(100, mn * 10)}%;background:linear-gradient(90deg,${tinta(c, .55)},${c})"></i><u style="left:${min * 10}%"></u></div><b style="color:${c}">${mn.toFixed(1).replace('.', ',')}</b></div>`; }).join('')}</div><p class="bg-leg"><u></u> média mínima (${esc(d.minima || '6,0')})</p></div>` : ''}
      <p class="doc-rev bol-leg"><span style="background:#e6f6f1;color:#0a9d74">≥ média</span><span style="background:#fef3dc;color:#b37400">até 1 ponto abaixo</span><span style="background:#fdeaea;color:#e53935">abaixo da média</span> A nota da recuperação substitui a menor nota das avaliações quando for maior.</p>
      ${d.obs ? bloco('Observações', d.obs) : ''}
      <p class="doc-fim bol-fim">${CIDADE.split(' —')[0]}, ${extenso(d.data)}.</p><div class="doc-ass bol-ass"><div><span></span>Secretaria Escolar</div><div><span></span>Responsável</div></div>`;
  }
  // ícones de traço por disciplina (para o horário)
  const ICO_D = {
    mat: '<text x="3" y="17" font-size="15" font-family="Georgia" font-weight="700" stroke="none" fill="C">π</text><path d="M13 13l2 4 4-12h3"/>',
    port: '<path d="M12 6c-2.2-1.4-5.5-1.8-9-1.2v13c3.5-.6 6.8-.2 9 1.2 2.2-1.4 5.5-1.8 9-1.2v-13c-3.5-.6-6.8-.2-9 1.2zM12 6v13M5.5 9h3.5M5.5 12h3.5M15 9h3.5M15 12h3.5"/>',
    cien: '<path d="M9 3h6M10 3v6l-5 9.5c-.4.8.2 1.5 1 1.5h12c.8 0 1.4-.7 1-1.5L14 9V3M7.2 14h9.6"/><circle cx="10.5" cy="16.5" r=".9"/><circle cx="13.5" cy="17.2" r=".7"/>',
    bio: '<path d="M8 3c0 6 8 6 8 12s-8 6-8 6M16 3c0 6-8 6-8 12s8 6 8 6M9 6h6M8.5 10h7M8.5 14h7M9 18h6"/>',
    fis: '<ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-60 12 12)"/><circle cx="12" cy="12" r="1.4" fill="C"/>',
    quim: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="3.6"/>',
    hist: '<path d="M3 7h18l-2-3H5zM4 20h16M3 22h18M6 7v13M10 7v13M14 7v13M18 7v13"/>',
    geo: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M4.5 7.5h15M4.5 16.5h15"/>',
    ing: '<path d="M4 4h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><text x="12" y="13.5" font-size="7" text-anchor="middle" font-family="Arial" font-weight="700" stroke="none" fill="C">Hi!</text>',
    esp: '<path d="M4 4h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><text x="12" y="13.5" font-size="6" text-anchor="middle" font-family="Arial" font-weight="700" stroke="none" fill="C">¡Hola!</text>',
    arte: '<path d="M12 3C6.5 3 3 7 3 11.5S6.8 20 11 20c1.6 0 1.8-1.5 1-2.5s-.4-2.5 1.2-2.5H16c3 0 5-2 5-5 0-4-4-7-9-7z"/><circle cx="7.5" cy="11" r="1.3"/><circle cx="10" cy="7" r="1.3"/><circle cx="15" cy="7.5" r="1.3"/>',
    ef: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5l4 2.9-1.5 4.7h-5L8 10.4zM12 3v4.5M20.6 9.3l-4.6 1.1M17.3 19.3l-2.8-4.2M6.7 19.3l2.8-4.2M3.4 9.3l4.6 1.1"/>',
    rel: '<path d="M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10z"/>',
    fil: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
    soc: '<circle cx="8" cy="8" r="3"/><circle cx="16.5" cy="8.5" r="2.5"/><path d="M2.5 20c.5-4 3-6 5.5-6s5 2 5.5 6M13 15c1-1 2.2-1.5 3.5-1.5 2.3 0 4.2 2 4.6 6"/>',
    red: '<path d="M4 20l1-5L16 4l4 4L9 19zM14 6l4 4M4 20h16"/>',
    lit: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"/>',
    gen: '<path d="M4 5h7v14H4zM13 5h7v14h-7zM6 8h3M15 8h3"/>'
  };
  const icoDe = n => { const k = normal(n); return /matem/.test(k) ? 'mat' : /portug|lingua p/.test(k) ? 'port' : /ciencia/.test(k) ? 'cien' : /biolog/.test(k) ? 'bio' : /fisica/.test(k) && !/educa/.test(k) ? 'fis' : /quimic/.test(k) ? 'quim' : /histor/.test(k) ? 'hist' : /geograf/.test(k) ? 'geo' : /ingles/.test(k) ? 'ing' : /espanh/.test(k) ? 'esp' : /arte/.test(k) ? 'arte' : /educa.*fisica|ed\. fis/.test(k) ? 'ef' : /religi/.test(k) ? 'rel' : /filosof/.test(k) ? 'fil' : /sociolog/.test(k) ? 'soc' : /redac/.test(k) ? 'red' : /literat/.test(k) ? 'lit' : 'gen'; };
  const icoSrc = (n, cor, sw) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='64' height='64' fill='none' stroke='${cor}' stroke-width='${sw || 1.5}' stroke-linecap='round' stroke-linejoin='round'>${ICO_D[icoDe(n)].replace(/fill="C"/g, `fill="${cor}"`).replace(/"/g, "'")}</svg>`);
  // célula do horário no estilo do cabeçalho: escura com moldura dourada (A), cor da disciplina (B) ou cartão com aba (C)
  const ART_D = { mat: 'matematica', port: 'lingua-portuguesa', ing: 'ingles', hist: 'historia', geo: 'geografia', ef: 'educacao-fisica', arte: 'arte', rel: 'ensino-religioso', cien: 'ciencias', esp: 'espanhol', bio: 'biologia', fis: 'fisica', quim: 'quimica', fil: 'filosofia', soc: 'sociologia', lit: 'literatura', red: 'redacao' };
  // cores dos títulos nos cabeçalhos das folhas de cada disciplina
  const GRAD_HEAD = { mat: ['#118ce7', '#0f6fdc', '#1548ac'], port: ['#a41112', '#850f0f', '#6e0c0c'], ing: ['#cd1b22', '#a31215', '#961115'], hist: ['#a83622', '#7f1a0f', '#5e0d0b'], geo: ['#2a6334', '#194a29', '#113d22'], ef: ['#167016', '#0e4d0f', '#0a3e0c'], arte: ['#a40b98', '#71076e', '#540f51'], rel: ['#e0b54a', '#b8860b', '#8a6208'], cien: ['#1f7ae6', '#0e4cd8', '#0a3aa8'], esp: ['#da3d19', '#ad0f19', '#91171f'], bio: ['#268728', '#0d581f', '#0b3e1f'], fis: ['#0b81e1', '#0852c5', '#0e42aa'], quim: ['#8a14bd', '#6b089e', '#560f85'], fil: ['#ab4212', '#77210a', '#5e1810'], soc: ['#2f6a1e', '#1a4110', '#173b0e'], lit: ['#89370e', '#67240a', '#4e1c08'], red: ['#980d2b', '#780920', '#5a0a17'] };
  const COR_HEAD = Object.fromEntries(Object.entries(GRAD_HEAD).map(([k, g]) => [k, g[1]]));
  const corHead = n => COR_HEAD[icoDe(n || '')] || corDisc(n);
  const escurece = (hex, k) => { const m = /^#(..)(..)(..)$/.exec(hex); return m ? '#' + [1, 2, 3].map(i => Math.round(parseInt(m[i], 16) * k).toString(16).padStart(2, '0')).join('') : hex; };
  // cores vivas de post-it por disciplina (fundo claro + tom de baixo)
  const POSTIT_D = { mat: ['#9fd8ff', '#c9ebff'], port: ['#ffa9cf', '#ffd0e4'], cien: ['#a6f2c8', '#d1f9e2'], bio: ['#b6f28a', '#dbf9c4'], fis: ['#9fc4ff', '#cbdfff'], quim: ['#c8b0ff', '#e2d6ff'], hist: ['#ffc58f', '#ffe0c2'], geo: ['#c4f27a', '#e2fab9'], ing: ['#ff9e9e', '#ffcaca'], esp: ['#ffb27a', '#ffd5b5'], arte: ['#e3a8ff', '#f1d3ff'], ef: ['#86f0db', '#c0f8ed'], rel: ['#fff07a', '#fff8bd'], fil: ['#ffe08a', '#fff0c4'], soc: ['#a8e6ff', '#d3f3ff'], red: ['#ffb8e8', '#ffdbf3'], lit: ['#d6c2ff', '#ebe1ff'] };
  const POSTIT_X = [['#fff07a', '#fff8bd'], ['#a6f2c8', '#d1f9e2'], ['#9fd8ff', '#c9ebff'], ['#ffa9cf', '#ffd0e4'], ['#ffc58f', '#ffe0c2'], ['#e3a8ff', '#f1d3ff']];
  function celHor(c, est) {
    const cor = corDisc(c.d || c.p), nome = esc(c.d || ''), prof = c.p ? esc(c.p) : '';
    const art = ART_D[icoDe(c.d || '')];
    if (est === 'P') { const cc = corHead(c.d || c.p), pi = POSTIT_D[icoDe(c.d || c.p || '')] || POSTIT_X[[...normal(c.d || c.p || '')].reduce((h, x) => h + x.charCodeAt(0), 0) % POSTIT_X.length]; return `<td class="hc hcP" style="background:${pi[1]}"><div class="hcx" style="--c:${cc};--pt:${pi[0]};--pt2:${pi[1]};--rt:${[-1.4, 1, -.6, 1.3, -1, .7][(c._i || 0) % 6]}deg"><img class="hc-ic" src="${icoSrc(c.d || c.p, cc, 1.5)}" alt=""><b style="color:${escurece(cc, .62)}">${nome}</b>${prof ? `<small style="color:#33415f">${prof}</small>` : ''}</div></td>`; }
    if ((est || 'D') === 'D' && art) return `<td class="hc hcD"><div class="hcx"><img class="hcD-art" src="assets/horario/${art}.jpg?v=1" alt="${nome}"><small>${prof || '&nbsp;'}</small></div></td>`;
    if ((est || 'D') === 'D') est = 'A';
    if (est === 'B') return `<td class="hc hcB" style="background:linear-gradient(135deg,${cor},${tintaHex(cor, .7)})"><div class="hcx"><img class="hc-ic" src="${icoSrc(c.d || c.p, 'rgba(255,255,255,.55)', 1.6)}" alt=""><b>${nome}</b>${prof ? `<small>${prof}</small>` : ''}</div></td>`;
    if (est === 'C') return `<td class="hc hcC"><div class="hcx"><div class="hcC-h" style="background:${cor}"><img src="${icoSrc(c.d || c.p, '#ffffff', 1.8)}" alt=""><b>${nome}</b></div>${prof ? `<small>${prof}</small>` : '<small>&nbsp;</small>'}</div></td>`;
    const ch = corHead(c.d || c.p), arteK = icoDe(c.d || '') === 'arte', ingK = icoDe(c.d || '') === 'ing';
    const tira = arteK ? 'linear-gradient(180deg,#e53935,#fb8c00,#fdd835,#43a047,#1e88e5,#8e24aa)' : ingK ? 'linear-gradient(180deg,#0648d0 0 50%,#ffffff 50% 60%,#d90e12 60%)' : '#ffd34d';
    return `<td class="hc hcA"><div class="hcx" style="background:${ART_D[icoDe(c.d || '')] ? `url(assets/horario/post-${ART_D[icoDe(c.d || '')]}.jpg?v=1) center/cover,` : ''}${(g => g ? `linear-gradient(180deg,${g[0]} 0%,${g[1]} 55%,${g[2]} 100%)` : `linear-gradient(180deg,${tintaHex(ch, .78)},${ch})`)(GRAD_HEAD[icoDe(c.d || '')])}">${ART_D[icoDe(c.d || '')] ? '' : `<img class="hc-ic" src="${icoSrc(c.d || c.p, 'rgba(190,230,255,.5)', 1.5)}" alt="">`}<i style="background:${tira}"></i><b>${nome}</b>${prof ? `<small>${prof}</small>` : ''}</div></td>`;
  }
  function docHorario(d) {
    const dias = DIAS(d.dias); const g = d.grade || {};
    const usados = new Map(); Object.values(g).forEach(c => { if (c.d) { const k = c.d; if (!usados.has(k)) usados.set(k, new Set()); if (c.p) usados.get(k).add(c.p); } });
    const tur = [d.turma, d.classe].filter(Boolean).join(' ').replace(/ \((Médio|Convênio)\)/, '');
    let n = 0;
    return `${cab('HORÁRIO DE AULA')}
      <div class="hor-pag"><table class="hor-top"><tr><td class="ht-tur"><small>TURMA</small><b>${esc(tur || '—')}</b></td><td class="ht-i"><small>TURNO</small><b>${esc(d.turno || '—')}</b></td><td class="ht-i"><small>DIAS</small><b>${esc(d.dias || '')}</b></td><td class="ht-i"><small>VÁLIDO A PARTIR DE</small><b>${fmt(d.data) || '—'}</b></td><td class="ht-i"><small>AULAS POR SEMANA</small><b>${Object.values(g).filter(c => c.d).length}</b></td></tr></table>
      <table class="hor-t"><thead><tr><th class="hh">Horário</th>${dias.map((x, i) => `<th style="background:${['#1e6fe8', '#0a9d74', '#5b3cc4', '#f0671f', '#d6336c', '#0d8f8f'][i]}">${x}</th>`).join('')}</tr></thead><tbody>
      ${(d.aulas || []).map((a, i) => { if (/^interv/i.test(a[0])) return `<tr class="hiv"><td colspan="${dias.length + 1}">☕ INTERVALO${a[1] ? ' · ' + esc(a[1]) : ''}</td></tr>`; n++;
        return `<tr><td class="hh"><em>${n}º</em><b>${esc(a[0])}</b>${a[1] ? `<small>${esc(a[1])}</small>` : ''}</td>${dias.map(x => { const c = g[i + '|' + x] || {}; if (!c.d && !c.p) return '<td class="hc vazio"></td>'; return celHor(Object.assign({ _i: i + dias.indexOf(x) * 2 }, c), d.estiloCel || window.SEI_HCEL || 'P'); }).join('')}</tr>`; }).join('')}</tbody></table>
      ${usados.size ? `<div class="hor-leg"><h4>Professores da turma</h4><div>${[...usados].map(([dsc, ps]) => `<span style="border-color:${corHead(dsc)}"><i style="background:${corHead(dsc)}"></i><b>${esc(dsc)}</b>${ps.size ? ' — ' + esc([...ps].join(', ')) : ''}</span>`).join('')}</div></div>` : ''}</div>`;
  }

  /* ---------- Horários: professores, disponibilidade e conflitos ---------- */
  const DIAS6 = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], TURNOS = ['Manhã', 'Tarde', 'Noite'];
  const min = t => { const m = /(\d{1,2})[:h.](\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const turnoDe = (ini, padrao) => { const m = min(ini); if (m === null) return /tarde/i.test(padrao || '') ? 'Tarde' : /noite/i.test(padrao || '') ? 'Noite' : 'Manhã'; return m < 12 * 60 + 30 ? 'Manhã' : m < 18 * 60 ? 'Tarde' : 'Noite'; };
  const nomeT = h => [h.turma, h.classe].filter(Boolean).join(' ').replace(/ \((Médio|Convênio)\)/, '');
  const normal = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
  const achaProf = nome => profs.find(x => normal(x.nome) === normal(nome));
  let editProf = null;
  const chaveT = x => x.turma + '|' + (x.classe || '') + '|' + (x.turno || '');
  const rotT = k => { const [t, c, tu] = k.split('|'); return nomeT({ turma: t, classe: c }) + (tu ? ' (' + tu + ')' : ''); };
  function turmasConhecidas(ets) {
    const set = new Map(); for (const x of todosHor.concat(planosTodos)) if (!ets.length || ets.includes(etapaDe(x.turma))) set.set(chaveT(x), 1);
    return [...set.keys()].sort((a, b) => TURMAS.indexOf(a.split('|')[0]) - TURMAS.indexOf(b.split('|')[0]) || a.localeCompare(b));
  }
  // o professor dá aula nesta turma? (se ele não marcou turmas, vale para todas da etapa)
  const daTurma = (p, x) => !(p.turmas || []).length || p.turmas.includes(chaveT(x)) || p.turmas.includes(x.turma + '||');
  // todas as aulas de um horário: [{dia, ini, fim, turno, disc, prof, k}]
  function aulasDe(h) {
    const out = []; const g = h.grade || {};
    (h.aulas || []).forEach((a, i) => { if (/^interv/i.test(a[0] || '')) return; const ini = min(a[0]), fim = min(a[1]) ?? (ini !== null ? ini + 50 : null);
      DIAS(h.dias).forEach(dia => { const c = g[i + '|' + dia]; if (c && (c.p || c.d)) out.push({ dia, ini, fim, turno: turnoDe(a[0], h.turno), disc: c.d, prof: (c.p || '').trim(), k: i + '|' + dia, h }); }); });
    return out;
  }
  // horário de aula de uma pessoa (para a folha de ponto): por dia da semana, turno → início/fim e turmas
  const W2DIA = { 1: 'Segunda', 2: 'Terça', 3: 'Quarta', 4: 'Quinta', 5: 'Sexta', 6: 'Sábado' };
  const hhmm = m => m == null ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  function agendaDe(nome) { if (!nome || !todosHor.length) return null; const n = normal(nome); const aulas = todosHor.flatMap(aulasDe).filter(a => a.prof && normal(a.prof) === n); if (!aulas.length) return null;
    const ag = {}; aulas.forEach(a => { const t = a.turno.toUpperCase().replace('Ã', 'Ã'); const k = a.dia; ag[k] = ag[k] || {}; const x = ag[k][t] = ag[k][t] || { ini: null, fim: null, turmas: new Set(), n: 0 };
      if (a.ini != null && (x.ini == null || a.ini < x.ini)) x.ini = a.ini; if (a.fim != null && (x.fim == null || a.fim > x.fim)) x.fim = a.fim; x.turmas.add((a.h.turma || '').replace(' (Médio)', '').replace(' (Convênio)', '') + (a.h.classe ? ' ' + a.h.classe : '')); x.n++; });
    return { ag, total: aulas.length, turnos: ['MANHÃ', 'TARDE', 'NOITE'].filter(t => Object.values(ag).some(d => d[t])) }; }
  const choca = (a, b) => a.dia === b.dia && (a.ini === null || b.ini === null ? a.turno === b.turno && a.k.split('|')[0] === b.k.split('|')[0] : a.ini < b.fim && b.ini < a.fim);
  // problemas de uma aula (em relação aos outros horários salvos)
  function problemas(x, outros) {
    const r = []; if (!x.prof) return r; const p = achaProf(x.prof);
    if (!p) { r.push({ n: 1, t: 'Professor(a) não cadastrado(a) — cadastre para o site conferir a disponibilidade.' }); }
    else {
      if (p.disp && p.disp[x.dia + '|' + x.turno] === 0) r.push({ n: 3, t: `${p.nome} não pode na ${x.dia.toLowerCase()} de ${x.turno.toLowerCase()}.` });
      if (x.disc && (p.disciplinas || []).length && !p.disciplinas.includes(x.disc)) r.push({ n: 2, t: `${x.disc} não está entre as disciplinas de ${p.nome}.` });
      if (x.h && x.h.turma && !daTurma(p, x.h)) r.push({ n: 2, t: `${nomeT(x.h)} não está entre as turmas de ${p.nome} neste ano.` });
    }
    for (const o of outros) if (normal(o.prof) === normal(x.prof) && choca(x, o)) r.push({ n: 3, t: `${x.prof} já está no ${nomeT(o.h)} (${o.disc || 'aula'}) nesse horário.` });
    return r;
  }
  function cargaDe(nome, extra) { let n = 0; for (const h of todosHor) for (const a of aulasDe(h)) if (normal(a.prof) === normal(nome)) n++; return n + (extra || 0); }
  function conflitosGerais() {
    const todas = todosHor.flatMap(aulasDe); const out = [];
    const vistos = new Set();
    todas.forEach((x, i) => { const outros = todas.filter((o, j) => j !== i && o.h.id !== x.h.id);
      for (const p of problemas(x, outros)) { if (p.n !== 3) continue;
        const ch = /já está no/.test(p.t) ? 'c|' + normal(x.prof) + '|' + x.dia + '|' + x.ini : 'i|' + x.h.id + '|' + x.k;
        if (vistos.has(ch)) continue; vistos.add(ch);
        const outro = /já está no (.*?) \(/.exec(p.t);
        out.push({ ...p, t: outro ? `${x.prof} está em duas turmas ao mesmo tempo: ${nomeT(x.h)} e ${outro[1]}.` : p.t, onde: `${x.dia} ${x.h.aulas[+x.k.split('|')[0]][0]}` }); } });
    return out;
  }
  // checagem ao vivo no formulário do horário
  function horDoForm(d) { return Object.assign({}, d, { turma: v('turma'), classe: v('classe').trim(), turno: v('turno').trim(), dias: v('dias'), aulas: [...document.querySelectorAll('#grade tbody tr')].map(r => [r.querySelector('.hi').value.trim(), r.querySelector('.hf').value.trim()]), grade: lerGrade() }); }
  function checaForm(d) {
    const h = horDoForm(d); const outros = todosHor.filter(o => o.id !== d.id).flatMap(aulasDe); const mine = aulasDe(h);
    const lista2 = []; document.querySelectorAll('#grade td').forEach(td => td.classList.remove('conflito', 'aviso'));
    document.querySelectorAll('#grade .alerta-c').forEach(sp => { sp.textContent = ''; sp.title = ''; });
    mine.forEach(x => {
      const iguais = mine.filter(o => o !== x && o.prof && normal(o.prof) === normal(x.prof) && o.k !== x.k && choca(x, o)).map(o => ({ prof: o.prof, h: { turma: 'esta mesma turma' }, dia: o.dia, ini: o.ini, fim: o.fim, turno: o.turno, k: o.k, disc: o.disc }));
      const pr = problemas(x, outros.concat(iguais)); if (!pr.length) return;
      const pior = Math.max(...pr.map(z => z.n)); const sp = document.querySelector(`#grade .alerta-c[data-k="${x.k}"]`); const td = sp && sp.closest('td');
      if (td) { td.classList.add(pior === 3 ? 'conflito' : 'aviso'); sp.textContent = pior === 3 ? '⛔' : pior === 2 ? '⚠️' : 'ℹ️'; sp.title = pr.map(z => z.t).join('\n'); }
      pr.forEach(z => lista2.push({ ...z, onde: `${x.dia}, ${h.aulas[+x.k.split('|')[0]][0]}` }));
    });
    // carga semanal
    const porProf = {}; mine.forEach(x => { if (x.prof) porProf[normal(x.prof)] = (porProf[normal(x.prof)] || 0) + 1; });
    for (const [nn, q] of Object.entries(porProf)) { const p = profs.find(z => normal(z.nome) === nn); if (p && +p.max) { const tot = todosHor.filter(o => o.id !== d.id).flatMap(aulasDe).filter(a => normal(a.prof) === nn).length + q; if (tot > +p.max) lista2.push({ n: 2, t: `${p.nome} fica com ${tot} aulas na semana (máximo ${p.max}).`, onde: 'Carga semanal' }); } }
    const box = $('#alertas'); if (!box) return;
    const c = lista2.filter(z => z.n === 3).length, a = lista2.filter(z => z.n < 3).length;
    box.className = 'alertas ' + (c ? 'tem-c' : a ? 'tem-a' : 'ok');
    box.innerHTML = !lista2.length ? (mine.some(x => x.prof) ? '✅ Nenhum conflito: os professores estão disponíveis e não se repetem em outra turma no mesmo horário.' : '') :
      `<b>${c ? '⛔ ' + c + ' conflito' + (c > 1 ? 's' : '') : ''}${c && a ? ' · ' : ''}${a ? '⚠️ ' + a + ' aviso' + (a > 1 ? 's' : '') : ''}</b><ul>${lista2.slice(0, 12).map(z => `<li class="n${z.n}"><span>${esc(z.onde)}:</span> ${esc(z.t)}</li>`).join('')}</ul>`;
  }
  async function ligaChecagem(d) {
    const et = etapaDe(v('turma')); const ds = await disciplinas(v('turma'));
    const daEtapa = profs.filter(p => !(p.etapas || []).length || p.etapas.includes(et));
    $('#profsDL').innerHTML = daEtapa.map(p => `<option value="${esc(p.nome)}">${esc((p.disciplinas || []).filter(x => ds.includes(x)).join(', '))}</option>`).join('');
    checaForm(d);
  }
  // ao escolher a disciplina: se só um professor livre pode dar, já preenche
  function sugere(d, k) {
    const inp = document.querySelector(`#grade .gp[data-k="${k}"]`); const disc = document.querySelector(`#grade .gd[data-k="${k}"]`).value; if (!inp || inp.value.trim() || !disc) return;
    const h = horDoForm(d); const [i, dia] = k.split('|'); const a = h.aulas[+i]; const ini = min(a[0]); const x0 = { dia, ini, fim: min(a[1]) ?? (ini !== null ? ini + 50 : null), turno: turnoDe(a[0], h.turno), disc, k };
    const outros = todosHor.filter(o => o.id !== d.id).flatMap(aulasDe).concat(aulasDe(h).filter(o => o.k !== k));
    const et = etapaDe(h.turma); const livres = profs.filter(p => (p.disciplinas || []).includes(disc) && (!(p.etapas || []).length || p.etapas.includes(et)) && !problemas({ ...x0, prof: p.nome, h }, outros).some(z => z.n === 3));
    if (livres.length === 1) { inp.value = livres[0].nome; inp.classList.add('sugerido'); setTimeout(() => inp.classList.remove('sugerido'), 1500); }
  }
  // tela: lista de professores
  function telaProfs() {
    $('#docs').innerHTML = `<nav class="trilha"><button class="b ghost" data-modo="">‹ Horário de aula</button><span>›</span><b class="tr-atual">👩‍🏫 Professores</b></nav>
      <div class="acoes"><button class="b main" id="novoProf">➕ Cadastrar professor(a)</button></div>
      <p class="dica">A ordem conta: quem informou a disponibilidade primeiro é encaixado primeiro no horário ideal, e os seguintes se ajustam nos horários que sobram. Use ↑ e ↓ para mudar a ordem.</p>
      ${profs.length ? `<div class="cards">${profs.map(p => { const n = cargaDe(p.nome); const ind = Object.values(p.disp || {}).filter(x => x === 0).length; return `<article class="aula"><div class="topo"><b>${esc(p.nome)}</b><span class="tag">${n} aula${n === 1 ? '' : 's'}${+p.max ? ' / ' + p.max : ''}</span></div>
        <p class="cont">${esc((p.etapas || []).map(k => ETAPAS[k] ? ETAPAS[k].nome : k).join(', ') || 'Todas as etapas')}</p><p class="hab">${(p.disciplinas || []).map(x => `<span>${esc(x)}</span>`).join('')}</p>
        <p class="cont">${ind ? '🚫 Não pode em ' + ind + ' período' + (ind > 1 ? 's' : '') + ' da semana' : '✅ Disponível em todos os períodos'}</p>
        ${(p.turmas || []).length ? `<p class="cont">🏫 ${esc(p.turmas.map(rotT).join(', '))}</p>` : ''}
        <div class="acoes"><span class="ordem">${profs.indexOf(p) + 1}º</span><button class="b" data-sobe="${p.id}" title="Passar na frente">↑</button><button class="b" data-desce="${p.id}" title="Passar para trás">↓</button><button class="b" data-edprof="${p.id}">✏️ Editar</button><button class="b ghost" data-delprof="${p.id}">Excluir</button></div></article>`; }).join('')}</div>`
        : '<p class="dica">Cadastre os professores com as etapas, as disciplinas e a disponibilidade. Depois, ao montar os horários, o site avisa os conflitos.</p>'}`;
    $('#novoProf').onclick = () => { editProf = { tipo: 'professor', setor: 'horarios', nome: '', etapas: [], disciplinas: [], disp: {}, max: '' }; modo = 'prof'; tela(); };
  }
  async function discDasEtapas(ets) {
    const ts = (ets.length ? ets : Object.keys(ETAPAS)).flatMap(k => ETAPAS[k].turmas); const set = new Set();
    for (const t of ts) (await disciplinas(t)).forEach(x => set.add(x)); return [...set].sort((a, b) => a.localeCompare(b, 'pt'));
  }
  async function formProf() {
    const p = editProf; const ch = (nome, ops, marc, lab2) => `<div class="chips">${ops.map(o => `<label><input type="checkbox" name="${nome}" value="${esc(o[0])}" ${marc.includes(o[0]) ? 'checked' : ''}><span>${esc(o[1])}</span></label>`).join('')}</div>`;
    const grade = () => `<table class="disp"><thead><tr><th></th>${DIAS6.map(dd => `<th>${dd.slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${TURNOS.map(t => `<tr><th>${t}</th>${DIAS6.map(dd => { const k = dd + '|' + t; const val = p.disp[k] === undefined ? (dd === 'Sábado' || t === 'Noite' ? null : 1) : p.disp[k]; return `<td><button type="button" class="dp ${val === 1 ? 'sim' : val === 0 ? 'nao' : 'nd'}" data-dk="${k}">${val === 1 ? '✓' : val === 0 ? '✕' : '–'}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table>`;
    $('#docs').innerHTML = `<nav class="trilha"><button class="b ghost" data-modo="profs">‹ Professores</button></nav><form class="ficha" id="fProf"><h3>👩‍🏫 ${p.id ? 'Editar' : 'Cadastrar'} professor(a)</h3>
      <div class="g2">${lab('Nome', inp('pNome', p.nome, 'Nome do professor(a)'))}${lab('Máximo de aulas por semana (opcional)', inp('pMax', p.max, 'Ex.: 20', 'number'))}</div>
      <label class="full"><span>Etapas em que dá aula</span>${ch('et', Object.entries(ETAPAS).map(([k, e]) => [k, e.nome]), p.etapas || [])}</label>
      <label class="full"><span>Disciplinas</span><div id="discBox"></div></label>
      <label class="full"><span>Turmas em que vai dar aula neste ano <small>(sem marcar nenhuma, vale para todas as turmas das etapas)</small></span><div id="turBox"></div></label>
      <label class="full"><span>Disponibilidade — toque para marcar: <b class="ok">✓ pode</b> · <b class="no">✕ não pode</b> · – não se aplica</span><div class="tab" id="dispBox">${grade()}</div></label>
      <div class="acoes"><button class="b main" type="submit">💾 Salvar</button><button class="b ghost" type="button" data-modo="profs">Cancelar</button></div></form>`;
    const desenhaDisc = async () => { const ets = [...document.querySelectorAll('input[name=et]:checked')].map(i => i.value); const marc = [...document.querySelectorAll('input[name=di]:checked')].map(i => i.value).concat(p.disciplinas || []); const ds = await discDasEtapas(ets); $('#discBox').innerHTML = ch('di', ds.map(x => [x, x]), marc); };
    const desenhaTur = () => { const ets = [...document.querySelectorAll('input[name=et]:checked')].map(i => i.value); const marc = [...document.querySelectorAll('input[name=tu]:checked')].map(i => i.value).concat(p.turmas || []);
      const conh = turmasConhecidas(ets); const series = (ets.length ? ets : Object.keys(ETAPAS)).flatMap(k => ETAPAS[k].turmas).filter(t => !conh.some(c => c.startsWith(t + '|'))).map(t => t + '||');
      const ops = conh.concat(series).concat(marc.filter(m => !conh.includes(m) && !series.includes(m)));
      $('#turBox').innerHTML = ch('tu', [...new Set(ops)].map(k => [k, k.endsWith('||') ? nomeT({ turma: k.split('|')[0] }) + ' (todas as letras)' : rotT(k)]), marc); };
    await desenhaDisc(); desenhaTur(); document.querySelectorAll('input[name=et]').forEach(i => i.onchange = () => { desenhaDisc(); desenhaTur(); });
    $('#dispBox').onclick = e => { const b = e.target.closest('.dp'); if (!b) return; const k = b.dataset.dk; const cur = b.classList.contains('sim') ? 1 : b.classList.contains('nao') ? 0 : null; const nx = cur === 1 ? 0 : cur === 0 ? null : 1; p.disp[k] = nx; b.className = 'dp ' + (nx === 1 ? 'sim' : nx === 0 ? 'nao' : 'nd'); b.textContent = nx === 1 ? '✓' : nx === 0 ? '✕' : '–'; };
    $('#fProf').onsubmit = async e => {
      e.preventDefault(); const nome = v('pNome').trim().replace(/\s+/g, ' '); if (!nome) { alert('Escreva o nome do professor(a).'); return; }
      if (profs.some(x => x.id !== p.id && normal(x.nome) === normal(nome))) { alert('Já existe um professor com esse nome.'); return; }
      document.querySelectorAll('#dispBox .dp').forEach(b => { p.disp[b.dataset.dk] = b.classList.contains('sim') ? 1 : b.classList.contains('nao') ? 0 : null; });
      p.turmas = [...document.querySelectorAll('input[name=tu]:checked')].map(i => i.value);
      if (p.ordem === undefined) p.ordem = profs.length;
      Object.assign(p, { nome, max: v('pMax').trim(), etapas: [...document.querySelectorAll('input[name=et]:checked')].map(i => i.value), disciplinas: [...document.querySelectorAll('input[name=di]:checked')].map(i => i.value) });
      if (!p.id) { p.id = novoId(); p.criado = Date.now(); }
      await gravar(p); aviso('Professor(a) salvo(a).'); modo = 'profs'; editProf = null; await carregar();
    };
  }
  // quadro: semana de cada professor, em todas as turmas
  function quadroHTML(imp) {
    const todas = todosHor.flatMap(aulasDe).filter(a => a.prof);
    const nomes = [...new Set(profs.map(p => p.nome).concat(todas.map(a => a.prof)).map(n => n.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
    const uniq = []; nomes.forEach(n => { if (!uniq.some(u => normal(u) === normal(n))) uniq.push(n); });
    const conf = conflitosGerais();
    const bloco = nome => { const minhas = todas.filter(a => normal(a.prof) === normal(nome)); const p = achaProf(nome);
      const horas = [...new Set(minhas.map(a => a.ini).filter(x => x !== null))].sort((a, b) => a - b); const hh = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
      const dias = DIAS6.filter(dd => dd !== 'Sábado' || minhas.some(a => a.dia === 'Sábado'));
      const corpo = horas.length ? horas.map(hr => `<tr><th>${hh(hr)}</th>${dias.map(dd => { const aqui = minhas.filter(a => a.dia === dd && a.ini === hr); const ruim = aqui.length > 1 || aqui.some(a => p && p.disp && p.disp[a.dia + '|' + a.turno] === 0); return `<td class="${ruim ? 'conflito' : aqui.length ? 'tem' : ''}">${aqui.map(a => `<b>${esc(nomeT(a.h))}</b><small>${esc(a.disc || '')}</small>`).join('<hr>')}</td>`; }).join('')}</tr>`).join('') : `<tr><td colspan="${dias.length + 1}" class="vazio-q">Sem aulas nos horários salvos.</td></tr>`;
      return `<div class="q-prof"><h4>${esc(nome)} <small>${minhas.length} aula${minhas.length === 1 ? '' : 's'}${p && +p.max ? ' de ' + p.max : ''}${p ? '' : ' · não cadastrado'}</small></h4><div class="tab"><table class="q-tab"><thead><tr><th></th>${dias.map(dd => `<th>${dd}</th>`).join('')}</tr></thead><tbody>${corpo}</tbody></table></div></div>`; };
    return `${conf.length ? `<div class="alertas tem-c"><b>⛔ ${conf.length} conflito${conf.length > 1 ? 's' : ''} nos horários salvos</b><ul>${conf.map(z => `<li class="n3"><span>${esc(z.onde)}:</span> ${esc(z.t)}</li>`).join('')}</ul></div>` : `<div class="alertas ok">✅ Nenhum conflito entre os horários salvos.</div>`}
      ${uniq.length ? uniq.map(bloco).join('') : '<p class="dica">Ainda não há professores nos horários.</p>'}`;
  }
  function telaQuadro() {
    $('#docs').innerHTML = `<nav class="trilha"><button class="b ghost" data-modo="">‹ Horário de aula</button><span>›</span><b class="tr-atual">🧭 Quadro dos professores</b></nav><div class="acoes"><button class="b main" data-impquadro="1">🖨 Imprimir quadro</button></div>${quadroHTML()}`;
  }
  async function imprimirQuadro() { segDoc = null; $('#imprimir').innerHTML = cab('QUADRO DOS PROFESSORES') + quadroHTML(true); await Promise.all([...document.querySelectorAll('#imprimir img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }))); window.print(); }

  /* ---------- Horário ideal: aulas por semana + gerador automático ---------- */
  let ideal = null;
  const MODELOS = { 'Manhã': [['07:00', '07:50'], ['07:50', '08:40'], ['08:40', '09:30'], ['INTERVALO', ''], ['09:50', '10:40'], ['10:40', '11:30']],
    'Tarde': [['13:00', '13:50'], ['13:50', '14:40'], ['14:40', '15:30'], ['INTERVALO', ''], ['15:50', '16:40'], ['16:40', '17:30']],
    'Noite': [['18:30', '19:20'], ['19:20', '20:10'], ['INTERVALO', ''], ['20:25', '21:15'], ['21:15', '22:05']] };
  const PESO = { 'Língua Portuguesa': 5, 'Matemática': 5, 'Ciências': 3, 'História': 3, 'Geografia': 3, 'Física': 3, 'Química': 3, 'Biologia': 3, 'Inglês': 2, 'Educação Física': 2, 'Espanhol': 1, 'Arte': 1, 'Ensino Religioso': 1, 'Filosofia': 1, 'Sociologia': 1, 'Literatura': 2, 'Redação': 2 };
  const vagas = t => (t.aulas || []).filter(a => !/^interv/i.test(a[0] || '')).length * DIAS(t.dias).length;
  function cargaPadrao(ds, total) {
    // distribui as aulas da semana pelo peso de cada disciplina
    const w = ds.map(d => PESO[d] || 2); const soma = w.reduce((a, b) => a + b, 0) || 1;
    const c = Object.fromEntries(ds.map((d, i) => [d, Math.max(1, Math.floor(total * w[i] / soma))]));
    let falta = total - Object.values(c).reduce((a, b) => a + b, 0);
    const ord = ds.map((d, i) => [d, total * w[i] / soma - c[d] + w[i] / 100]).sort((a, b) => b[1] - a[1]);
    for (let i = 0; falta > 0 && ord.length; i++, falta--) c[ord[i % ord.length][0]]++;
    while (falta < 0) { const d = Object.keys(c).filter(x => c[x] > 1).sort((a, b) => (c[b] - total * (PESO[b] || 2) / soma) - (c[a] - total * (PESO[a] || 2) / soma))[0]; if (!d) break; c[d]--; falta++; }
    return c;
  }
  async function turmasIdeal(et) {
    // turmas da etapa: as que já têm horário + as já preparadas antes (planos salvos)
    const planos = (await todos()).filter(d => d.tipo === 'plano' && etapaDe(d.turma) === et);
    const hs = todosHor.filter(h => etapaDe(h.turma) === et);
    const out = planos.map(x => JSON.parse(JSON.stringify(x)));
    for (const h of hs) if (!out.some(x => x.turma === h.turma && (x.classe || '') === (h.classe || '') && (x.turno || '') === (h.turno || ''))) out.push({ tipo: 'plano', setor: 'horarios', turma: h.turma, classe: h.classe || '', turno: h.turno || 'Manhã', dias: h.dias || 'Segunda a sexta', aulas: JSON.parse(JSON.stringify(h.aulas || MODELOS.Manhã)), carga: null, prof: {} });
    for (const x of out) if (!x.carga) { const ds = await disciplinas(x.turma); x.carga = cargaPadrao(ds, vagas(x)); x.prof = x.prof || {}; }
    return out;
  }
  async function cartaoTurma(x, i) {
    const ds = await disciplinas(x.turma); const et = etapaDe(x.turma);
    const elig = d => profs.filter(p => (p.disciplinas || []).includes(d) && (!(p.etapas || []).length || p.etapas.includes(et)) && daTurma(p, x));
    const tot = ds.reduce((a, d) => a + (+x.carga[d] || 0), 0), vg = vagas(x);
    return `<article class="pl" data-i="${i}"><div class="pl-top"><b>${esc(nomeT(x))}</b> <small>${esc(x.turno || '')}</small><span class="pl-tot ${tot === vg ? 'ok' : 'ruim'}">${tot} de ${vg} aulas</span><button type="button" class="b ghost pl-x" data-plx="${i}" title="Tirar esta turma">✕</button></div>
      <div class="tab"><table class="pl-tab"><thead><tr><th>Disciplina</th><th>Aulas/semana</th><th>Professor(a)</th></tr></thead><tbody>${ds.map(d => { const e = elig(d); return `<tr><td>${esc(d)}</td><td><input class="pl-n" type="number" min="0" max="10" data-i="${i}" data-d="${esc(d)}" value="${+x.carga[d] || 0}"></td><td><select class="pl-p" data-i="${i}" data-d="${esc(d)}"><option value="">${e.length ? 'Automático' : '— sem professor cadastrado —'}</option>${e.map(p => `<option ${x.prof[d] === p.nome ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></td></tr>`; }).join('')}</tbody></table></div></article>`;
  }
  async function telaIdeal() {
    const P = $('#docs'); const trilha = `<nav class="trilha"><button class="b ghost" data-modo="">‹ Horário de aula</button><span>›</span><b class="tr-atual">✨ Horário ideal${ideal && ideal.etapa ? ' · ' + ETAPAS[ideal.etapa].nome : ''}</b></nav>`;
    if (!ideal || !ideal.etapa) {
      P.innerHTML = trilha + `<p class="dica">Escolha a etapa. O site monta uma prévia para todas as turmas dela ao mesmo tempo, sem repetir professor em duas turmas no mesmo horário.</p><div class="tiles-doc">${Object.entries(ETAPAS).map(([k, e]) => `<button class="tile-doc" data-idet="${k}"><span class="ti">${e.simples || '🏫'}</span><b>${e.nome}</b><small>${esc(e.turmas.join(', ').replace(/ \((Médio|Convênio)\)/g, ''))}</small><em>abrir</em></button>`).join('')}</div>`;
      return;
    }
    if (!ideal.turmas) ideal.turmas = await turmasIdeal(ideal.etapa);
    if (ideal.previa) return telaPrevia(trilha);
    const E = ETAPAS[ideal.etapa];
    P.innerHTML = trilha + `<div class="ficha"><h3>1. Turmas e aulas por semana</h3><p class="dica">Ajuste quantas aulas cada disciplina tem por semana e, se quiser, quem dá. Em “Automático”, o site escolhe entre os professores cadastrados para a disciplina. O total precisa bater com os horários da turma.</p>
      <div id="plCards">${(await Promise.all(ideal.turmas.map(cartaoTurma))).join('')}</div>
      <div class="pl-add"><b>➕ Adicionar turma:</b> ${lab('Série', sel('plT', E.turmas[0], E.turmas))}${lab('Letra', inp('plL', '', 'A, B…'))}${lab('Turno', sel('plTu', 'Manhã', ['Manhã', 'Tarde', 'Noite']))}<button type="button" class="b" id="plAdd">Adicionar</button></div>
      <div class="acoes"><button class="b main" id="gerar">✨ Gerar horário ideal</button><button class="b" id="plSalva">💾 Guardar as aulas por semana</button></div></div>`;
    $('#plCards').oninput = e => { const t = e.target; if (!t.dataset.d) return; const x = ideal.turmas[+t.dataset.i]; if (t.matches('.pl-n')) { x.carga[t.dataset.d] = Math.max(0, +t.value || 0); const c = t.closest('.pl'); const tot = Object.values(x.carga).reduce((a, b) => a + (+b || 0), 0), vg = vagas(x); const sp = c.querySelector('.pl-tot'); sp.textContent = tot + ' de ' + vg + ' aulas'; sp.className = 'pl-tot ' + (tot === vg ? 'ok' : 'ruim'); } };
    $('#plCards').onchange = e => { const t = e.target; if (t.matches('.pl-p')) ideal.turmas[+t.dataset.i].prof[t.dataset.d] = t.value; };
    $('#plCards').onclick = e => { const b = e.target.closest('[data-plx]'); if (b && confirm('Tirar esta turma da prévia?')) { const x = ideal.turmas.splice(+b.dataset.plx, 1)[0]; if (x.id) apagar(x.id); telaIdeal(); } };
    $('#plAdd').onclick = async () => { const tu = v('plTu'); const x = { tipo: 'plano', setor: 'horarios', turma: v('plT'), classe: v('plL').trim(), turno: tu, dias: 'Segunda a sexta', aulas: JSON.parse(JSON.stringify(MODELOS[tu])), prof: {} };
      if (ideal.turmas.some(z => z.turma === x.turma && z.classe === x.classe && z.turno === x.turno)) { alert('Essa turma já está na lista.'); return; }
      x.carga = cargaPadrao(await disciplinas(x.turma), vagas(x)); ideal.turmas.push(x); telaIdeal(); };
    const guardaPlanos = async () => { for (const x of ideal.turmas) { if (!x.id) { x.id = novoId(); x.criado = Date.now(); } await gravar(x); } };
    $('#plSalva').onclick = async () => { await guardaPlanos(); aviso('Aulas por semana guardadas.'); };
    $('#gerar').onclick = async () => {
      const ruins = ideal.turmas.filter(x => Object.values(x.carga).reduce((a, b) => a + (+b || 0), 0) !== vagas(x));
      if (ruins.length && !confirm(`O total de aulas não bate com os horários em: ${ruins.map(nomeT).join(', ')}. Gerar mesmo assim?`)) return;
      await guardaPlanos(); const b = $('#gerar'); b.disabled = true; b.textContent = '⏳ Montando…';
      await new Promise(r => setTimeout(r, 30)); ideal.previa = gerarIdeal(ideal.turmas); telaIdeal();
    };
  }
  // gerador: coloca cada aula num horário livre, respeitando disponibilidade e choques; tenta várias vezes e fica com o melhor
  function gerarIdeal(turmas) {
    const ids = turmas.map(x => x.turma + '|' + x.classe + '|' + x.turno);
    const fixos = todosHor.filter(h => !ids.includes(h.turma + '|' + (h.classe || '') + '|' + (h.turno || ''))).flatMap(aulasDe).filter(a => a.prof);
    const slotsDe = x => { const out = []; (x.aulas || []).forEach((a, i) => { if (/^interv/i.test(a[0] || '')) return; const ini = min(a[0]); DIAS(x.dias).forEach(dia => out.push({ i, dia, ini, fim: min(a[1]) ?? (ini !== null ? ini + 50 : null), turno: turnoDe(a[0], x.turno), k: i + '|' + dia })); }); return out; };
    const dispOk = (pn, s) => { const p = achaProf(pn); return !p || !p.disp || p.disp[s.dia + '|' + s.turno] !== 0; };
    const elig = (x, d) => profs.filter(p => (p.disciplinas || []).includes(d) && (!(p.etapas || []).length || p.etapas.includes(etapaDe(x.turma))) && daTurma(p, x));
    const prio = pn => { const i = profs.findIndex(q => normal(q.nome) === normal(pn)); return i < 0 ? 999 : i; };
    let melhor = null;
    for (let tent = 0; tent < 120; tent++) {
      const ocup = fixos.map(a => ({ prof: normal(a.prof), dia: a.dia, ini: a.ini, fim: a.fim, turno: a.turno, k: a.k }));
      const carga = {}; ocup.forEach(o => { carga[o.prof] = (carga[o.prof] || 0) + 1; });
      const res = turmas.map(x => ({ x, grade: {}, falta: [] }));
      // professor de cada disciplina em cada turma (fixo ou automático, pelo menos ocupado)
      const quem = res.map(r => Object.fromEntries(Object.keys(r.x.carga).map(d => { if (r.x.prof[d]) return [d, r.x.prof[d]]; const e = elig(r.x, d); if (!e.length) return [d, '']; e.sort((a, b) => (carga[normal(a.nome)] || 0) - (carga[normal(b.nome)] || 0) + (Math.random() - .5) * (tent ? 2 : 0)); const pn = e[0].nome; carga[normal(pn)] = (carga[normal(pn)] || 0) + (+r.x.carga[d] || 0); return [d, pn]; })));
      // lista de aulas a colocar, das mais difíceis para as mais fáceis
      const fila = [];
      res.forEach((r, ri) => Object.entries(r.x.carga).forEach(([d, n]) => { for (let j = 0; j < (+n || 0); j++) fila.push({ ri, d, p: quem[ri][d] }); }));
      const livres = it => { const p = achaProf(it.p); return p && p.disp ? Object.values(p.disp).filter(v2 => v2 !== 0).length : 99; };
      // quem cadastrou primeiro escolhe primeiro; nas outras tentativas, pequenas trocas só entre vizinhos de prioridade
      fila.sort((a, b) => prio(a.p) - prio(b.p) || livres(a) - livres(b) || (Math.random() - .5)); if (tent) fila.forEach((_, i) => { if (i && Math.random() < .15 && Math.abs(prio(fila[i].p) - prio(fila[i - 1].p)) <= 1) [fila[i], fila[i - 1]] = [fila[i - 1], fila[i]]; });
      let pena = 0;
      for (const it of fila) {
        const r = res[it.ri]; const cand = [];
        for (const sl of slotsDe(r.x)) {
          if (r.grade[sl.k]) continue;
          if (it.p && (!dispOk(it.p, sl) || ocup.some(o => o.prof === normal(it.p) && o.dia === sl.dia && (o.ini === null || sl.ini === null ? o.turno === sl.turno && o.k === sl.k : o.ini < sl.fim && sl.ini < o.fim)))) continue;
          const noDia = Object.entries(r.grade).filter(([k, c]) => k.endsWith('|' + sl.dia) && c.d === it.d).length;
          if (noDia >= 2) continue;
          const vizinha = r.grade[(sl.i - 1) + '|' + sl.dia] || r.grade[(sl.i + 1) + '|' + sl.dia];
          const sc = noDia * 6 - (noDia && vizinha && vizinha.d === it.d ? 3 : 0) + Math.random() * 2;
          cand.push([sc, sl]);
        }
        if (!cand.length) { r.falta.push(it); pena += 100; continue; }
        cand.sort((a, b) => a[0] - b[0]); const [sc, sl] = cand[0]; pena += sc;
        r.grade[sl.k] = { d: it.d, p: it.p };
        if (it.p) ocup.push({ prof: normal(it.p), dia: sl.dia, ini: sl.ini, fim: sl.fim, turno: sl.turno, k: sl.k });
      }
      if (!melhor || pena < melhor.pena) melhor = { pena, res };
      if (melhor.res.every(r => !r.falta.length) && tent > 20) break;
    }
    return melhor.res;
  }
  function telaPrevia(trilha) {
    const pv = ideal.previa; const faltas = pv.flatMap(r => r.falta.map(f => ({ r, f })));
    const grid = r => { const dias = DIAS(r.x.dias); return `<div class="tab"><table class="doc-hor pv-tab"><thead><tr><th>Horário</th>${dias.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${(r.x.aulas || []).map((a, i) => /^interv/i.test(a[0]) ? `<tr class="iv"><td colspan="${dias.length + 1}">INTERVALO</td></tr>` : `<tr><td class="hr">${esc(a[0])}<br>${esc(a[1])}</td>${dias.map(dd => { const c = r.grade[i + '|' + dd]; return `<td class="${c ? '' : 'vago'}">${c ? `<b>${esc(c.d)}</b><small>${esc(c.p || 'sem professor')}</small>` : '—'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`; };
    $('#docs').innerHTML = trilha + `<div class="alertas ${faltas.length ? 'tem-a' : 'ok'}">${faltas.length ? `<b>⚠️ ${faltas.length} aula${faltas.length > 1 ? 's' : ''} não coube${faltas.length > 1 ? 'ram' : ''}</b> — o professor não tem horário livre ou a disponibilidade não bate:<ul>${faltas.slice(0, 15).map(({ r, f }) => `<li class="n2"><span>${esc(nomeT(r.x))}:</span> ${esc(f.d)}${f.p ? ' (' + esc(f.p) + ')' : ''}</li>`).join('')}</ul>Os espaços vazios ficam marcados com “—” para você completar à mão.` : '✅ Horário ideal montado: todas as aulas couberam, respeitando a disponibilidade e a ordem dos professores (quem informou primeiro foi encaixado primeiro), sem ninguém em duas turmas ao mesmo tempo.'}</div>
      <div class="acoes"><button class="b main" id="usar">💾 Usar estes horários</button><button class="b" id="outra">🔄 Gerar outra opção</button><button class="b ghost" id="voltaPl">‹ Ajustar aulas por semana</button></div>
      ${pv.map(r => `<div class="q-prof"><h4>${esc(nomeT(r.x))} <small>${esc(r.x.turno || '')}</small></h4>${grid(r)}</div>`).join('')}`;
    $('#outra').onclick = async () => { ideal.previa = gerarIdeal(ideal.turmas); telaIdeal(); };
    $('#voltaPl').onclick = () => { ideal.previa = null; telaIdeal(); };
    $('#usar').onclick = async () => {
      const subst = pv.filter(r => todosHor.some(h => h.turma === r.x.turma && (h.classe || '') === r.x.classe && (h.turno || '') === r.x.turno));
      if (subst.length && !confirm(`Já existe horário para ${subst.map(r => nomeT(r.x)).join(', ')}. Substituir pela prévia?`)) return;
      for (const r of pv) { const h = todosHor.find(z => z.turma === r.x.turma && (z.classe || '') === r.x.classe && (z.turno || '') === r.x.turno) || { tipo: 'horario', setor: 'horarios', id: novoId(), criado: Date.now(), data: hoje() };
        Object.assign(h, { turma: r.x.turma, classe: r.x.classe, turno: r.x.turno, dias: r.x.dias, aulas: JSON.parse(JSON.stringify(r.x.aulas)), grade: JSON.parse(JSON.stringify(r.grade)) }); await gravar(h); }
      aviso('Horários salvos. Agora dá para ajustar cada um à mão.'); const et = ideal.etapa; ideal = null; modo = null; etapa = et; tipo = 'horario'; await carregar();
    };
  }

  /* ---------- telas ---------- */
  let lista = [], tipo = null, edit = null, canh = null;
  function telaCanhotos() {
    const p = $('#docs'); const rec = lista.filter(d => d.tipo === 'recibo' && doSeg(d) && d.branco !== 'sim');
    const pastas = {}; rec.forEach(x => { (pastas[grupoCanh(x)] = pastas[grupoCanh(x)] || []).push(x); });
    const ordem = Object.keys(pastas).sort((a, b) => ((TURMAS.indexOf(a) + 1) || 99) - ((TURMAS.indexOf(b) + 1) || 99) || a.localeCompare(b));
    const trilha = `<nav class="trilha"><button class="b ghost" data-volta="canh">‹ ${canh === '*' ? 'Recibos' : 'Canhotos'}</button><span>›</span><b class="tr-atual">📁 ${canh === '*' ? 'Canhotos' : esc(canh)}</b></nav>`;
    if (canh === '*') { p.innerHTML = trilha + `<p class="dica">Como no talão de papel: quando você envia o recibo em PDF, o <b>canhoto fica guardado aqui</b>, separado por turma.</p>${ordem.length ? `<div class="tiles-doc cn-pastas">${ordem.map(k => `<button class="tile-doc" data-canh="${esc(k)}"><span class="ti">📁</span><b>${esc(k)}</b><small>${pastas[k].length} canhoto(s)</small><em>abrir</em></button>`).join('')}</div>` : '<p class="dica">Nenhum recibo preenchido ainda.</p>'}`; return; }
    const l = (pastas[canh] || []).sort((a, b) => (b.data || '').localeCompare(a.data || '') || (b.criado || 0) - (a.criado || 0));
    p.innerHTML = trilha + `<div class="acoes"><button class="b main" id="cnImp">🖨 Imprimir / ⬇ PDF dos canhotos desta pasta</button></div><div class="cn-lista">${l.map(x => `<article class="cn-item">${canhCard(x)}<div class="acoes"><button class="b" data-verac="${x.id}">🧾 Ver o recibo</button><button class="b ghost" data-ed="${x.id}">✏️ Editar</button></div></article>`).join('')}</div>`;
    $('#cnImp').onclick = () => verPrevia({ tipo: 'recibo', canhotos: l, pasta: canh }, `Canhotos — ${canh} (${l.length})`, true);
  }
  // folhas do diretor: escondidas para todos; só aparecem para quem entrou com o login da Direção
  const OCULTOS = new Set(['avprof', 'avaluno', 'equipe']);
  const ehDiretor = () => { const D = window.seiDados; return !!(D && D.nuvem && D.nuvem.usuario && D.nuvem.usuario.perfil === 'direcao'); };
  document.addEventListener('sei-nuvem', () => { try { if (typeof tela === 'function' && document.getElementById('docs')) tela(); } catch (e) {} });
  const meus = () => Object.entries(TIPOS).filter(([k, t]) => (!OCULTOS.has(k) || ehDiretor()) && (SETOR !== 'secretaria' || !seg || (seg === 'rh') === SO_EQUIPE.includes(k)) && t.setores.includes(SETOR) && (SETOR !== 'financeiro' || (t.fin || []).includes(fg)));
  let todosHor = [], profs = [], modo = null, planosTodos = [];
  // Folha de ponto: uma folha pronta para cada pessoa cadastrada pela Secretaria
  let pontoSalvas = false, pontoMes = null, pontoTurnos = 'Manhã e tarde', pontoPessoas = [];
  const P_FN = { direcao: 'Direção', secretaria: 'Secretaria', coordenacao: 'Coordenação', professor: 'Professor(a)', aee: 'Professor(a) do AEE', financeiro: 'Financeiro', apoio: 'Apoio' };
  const P_ORD = ['direcao', 'coordenacao', 'secretaria', 'financeiro', 'professor', 'aee', 'apoio'];
  const P_GR = { direcao: '⭐ Direção', coordenacao: '🧩 Coordenação', secretaria: '🗂️ Secretaria', financeiro: '💰 Financeiro', professor: '👩‍🏫 Professores', aee: '🤝 AEE', apoio: '🧹 Apoio' };
  const pontoDoc = l => { const dir = pontoPessoas.find(x => x.perfil === 'direcao'); return { tipo: 'frequencia', setor: 'secretaria', seg: 'rh', mes: pontoMes, turnos: pontoTurnos, diretor: dir ? dir.nome : '', gerente: '', extras: '', data: hoje(), funcs: l.map(x => `${x.nome} — ${x.cargo || P_FN[x.perfil] || ''}`).join('\n') }; };
  async function telaPonto() {
    const p = $('#docs'); if (!pontoMes) { const x = new Date(); pontoMes = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; }
    try { pontoPessoas = window.seiDados ? (await window.seiDados.listar('pessoas')) : []; } catch (e) { pontoPessoas = []; }
    pontoPessoas = pontoPessoas.filter(x => x.ativo !== false && x.perfil !== 'familias' && x.nome).sort((a, b) => (P_ORD.indexOf(a.perfil) - P_ORD.indexOf(b.perfil)) || String(a.nome).localeCompare(String(b.nome), 'pt'));
    const salvas = lista.filter(d => d.tipo === 'frequencia' && d.seg === 'rh').length;
    const grupos = P_ORD.map(k => [k, pontoPessoas.filter(x => (P_ORD.includes(x.perfil) ? x.perfil : 'apoio') === k)]).filter(([, l]) => l.length);
    p.innerHTML = `<nav class="trilha"><button class="b ghost" data-volta="seg">‹ Secretaria</button><span>›</span><b class="tr-atual">🕘 Folha de ponto</b></nav>
      <p class="dica">Cada pessoa cadastrada na <b>Gestão Escolar › Cadastro</b> já tem a sua folha pronta, com nome e função. Escolha o mês e imprima ou baixe. Cadastrou alguém novo? A folha dele aparece aqui sozinha.</p>
      <div class="ficha" style="margin:8px 0 12px;padding:12px 14px"><div class="g3">${lab('Mês', `<input type="month" id="ptMes" value="${pontoMes}">`)}${lab('Turnos', `<select id="ptTur">${['Manhã e tarde', 'Manhã', 'Tarde', 'Noite', 'Tarde e noite'].map(t => `<option ${t === pontoTurnos ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}${lab('Já salvas', `<button class="b" data-ptsalvas="1">📁 Folhas salvas e editadas (${salvas})</button>`)}</div></div>
      ${pontoPessoas.length ? `<div class="acoes"><b style="align-self:center">Todos (${pontoPessoas.length}, uma página por pessoa):</b><button class="b main" data-pt="imp" data-pq="*">🖨 Imprimir</button><button class="b" data-pt="pdf" data-pq="*">⬇ PDF</button><button class="b" data-pt="word" data-pq="*">⬇ Word</button><button class="b" data-pt="ver" data-pq="prof">👩‍🏫 Só professores</button><button class="b" data-pt="ver" data-pq="adm">🗂️ Só equipe</button></div>
      ${grupos.map(([k, l]) => `<h3 style="margin:16px 0 8px;color:#fff">${P_GR[k]} <small>(${l.length})</small></h3><div class="pt-lista">${l.map(x => `<div class="pt-item" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:#fff;color:#0b2a5b;border-radius:12px;padding:10px 12px;margin-bottom:8px"><span style="flex:1 1 220px"><b>${esc(x.nome)}</b><br><small>${esc(x.cargo || P_FN[x.perfil] || '')}</small></span><button class="b" data-pt="ver" data-pq="${x.id}">👁 Ver</button><button class="b" data-pt="imp" data-pq="${x.id}">🖨</button><button class="b" data-pt="word" data-pq="${x.id}">Word</button><button class="b" data-pt="pdf" data-pq="${x.id}">PDF</button><button class="b" data-pt="ed" data-pq="${x.id}">✏️ Editar</button></div>`).join('')}</div>`).join('')}`
      : `<p class="dica">Ainda não há ninguém cadastrado. Cadastre os professores e funcionários em <a href="escola.html" style="color:#ffe27a">Gestão Escolar › Cadastro</a> e as folhas aparecem aqui.</p><div class="acoes"><button class="b main" data-pt="ed" data-pq="">➕ Folha em branco</button></div>`}`;
    $('#ptMes').onchange = e => { pontoMes = e.target.value || pontoMes; }; $('#ptTur').onchange = e => { pontoTurnos = e.target.value; };
    p.onclick = async e => { const b = e.target.closest('[data-pt],[data-ptsalvas]'); if (!b) return; e.stopPropagation();
      if (b.dataset.ptsalvas) { pontoSalvas = true; tipo = 'frequencia'; tela(); return; }
      const q = b.dataset.pq, l = q === '*' ? pontoPessoas : q === 'prof' ? pontoPessoas.filter(x => ['professor', 'aee'].includes(x.perfil)) : q === 'adm' ? pontoPessoas.filter(x => !['professor', 'aee'].includes(x.perfil)) : pontoPessoas.filter(x => x.id === q);
      const d = pontoDoc(l), v = b.dataset.pt; const quem = l.length === 1 ? l[0].nome : q === 'prof' ? 'Professores' : q === 'adm' ? 'Equipe' : 'Toda a equipe';
      if (v === 'ver') return verPrevia(d, `Folha de ponto — ${quem}`, true);
      if (v === 'imp') return imprimir(d);
      if (v === 'ed') { p.onclick = null; tipo = 'frequencia'; edit = d; tela(); scrollTo(0, 0); return; }
      return baixar2(v, d); };
  }
  async function carregar() { const t = await todos(); lista = t.filter(d => d.setor === SETOR || (TIPOS[d.tipo] && TIPOS[d.tipo].setores && !TIPOS[d.tipo].setores.includes(d.setor) && TIPOS[d.tipo].setores[0] === SETOR && ['secretaria', 'coordenacao'].includes(d.setor))).map(d => { if (d.setor !== SETOR) { d.setor = SETOR; if (SETOR === 'financeiro' && !d.grupo) d.grupo = 'rec'; } return d; }); todosHor = t.filter(d => d.tipo === 'horario'); profs = t.filter(d => d.tipo === 'professor').sort((a, b) => (a.ordem ?? a.criado ?? 0) - (b.ordem ?? b.criado ?? 0)); planosTodos = t.filter(d => d.tipo === 'plano'); tela(); }
  function tela() {
    const p = $('#docs');
    if (edit) return formulario();
    if (tipo !== 'recibo') canh = null;
    if (tipo === 'recibo' && canh) return telaCanhotos();
    if (SETOR === 'secretaria' && seg === 'rh' && !edit && !pontoSalvas) return telaPonto();
    $('#docs').onclick = null;
    const unico = meus().length === 1;
    if (unico) tipo = meus()[0][0];
    if (SETOR === 'horarios' && modo === 'profs') return telaProfs();
    if (SETOR === 'horarios' && modo === 'prof') return formProf();
    if (SETOR === 'horarios' && modo === 'quadro') return telaQuadro();
    if (SETOR === 'horarios' && modo === 'ideal') return telaIdeal();
    if (tipo === 'horario' && SETOR === 'horarios' && !etapa) {
      const nc = conflitosGerais().length;
      p.innerHTML = `<div class="tiles-doc ferr"><button class="tile-doc" data-modo="profs"><span class="ti">👩‍🏫</span><b>Professores e disponibilidade</b><small>Quem dá aula em cada etapa, as disciplinas e os dias e turnos em que pode</small><em>${profs.length ? profs.length + ' cadastrado' + (profs.length > 1 ? 's' : '') : 'cadastrar'}</em></button><button class="tile-doc${nc ? ' tem-conf' : ''}" data-modo="quadro"><span class="ti">🧭</span><b>Quadro dos professores</b><small>A semana de cada professor em todas as turmas, com os conflitos</small><em>${nc ? '⚠️ ' + nc + ' conflito' + (nc > 1 ? 's' : '') : 'sem conflitos'}</em></button><button class="tile-doc ideal" data-modo="ideal"><span class="ti">✨</span><b>Horário ideal</b><small>Defina as aulas por semana de cada disciplina e o site monta uma prévia sem conflitos, para ajustar depois</small><em>gerar prévia</em></button></div>`;
      const n = k => lista.filter(d => d.tipo === 'horario' && etapaDe(d.turma) === k).length;
      p.innerHTML += `<p class="dica">Escolha a etapa para montar os horários de cada turma.</p><div class="etapas">${Object.entries(ETAPAS).map(([k, e]) => e.simples ? `<button class="etapa simples" data-et="${k}" aria-label="${e.nome}"><span class="es-i">${e.simples}</span><b>${e.nome}</b><small>${e.desc}</small>${n(k) ? `<span class="et-n">${n(k)} horário${n(k) === 1 ? '' : 's'}</span>` : ''}</button>` : `<button class="etapa${e.largo ? ' larga' : ''}" data-et="${k}" style="background-position:${e.pos}" aria-label="${e.nome}">${n(k) ? `<span class="et-n">${n(k)} horário${n(k) === 1 ? '' : 's'}</span>` : ''}</button>`).join('')}</div>`;
      return;
    }
    if (SETOR === 'financeiro' && !fg) {
      p.innerHTML = `<p class="dica">Escolha a área. Cada uma tem os seus documentos.</p><div class="tiles-doc segs">${Object.entries(GRUPOS).map(([k, g]) => { const n = lista.filter(d => d.grupo === k).length; return `<button class="tile-doc seg fin-${k}" data-fg="${k}"><span class="ti">${g.icone}</span><b>${g.nome}</b><small>${g.desc}</small><em>${n ? n + ' documento' + (n > 1 ? 's' : '') : 'abrir'}</em></button>`; }).join('')}</div><div class="tiles-doc"><a class="tile-doc tile-mat" href="escola.html#matricula"><span class="ti">🎒</span><b>Matrícula do aluno</b><small>Ficha de cadastro: dados, responsáveis, escola de origem e o dossiê com os documentos (foto ou PDF)</small><em>abrir</em></a><a class="tile-doc" href="escola.html#cad"><span class="ti">👥</span><b>Alunos matriculados</b><small>Ver e completar as fichas e os dossiês</small><em>abrir</em></a></div>`;
      return;
    }
    if (SETOR === 'financeiro' && fg === 'pag' && !fs) {
      p.innerHTML = `<nav class="trilha"><button class="b ghost" data-volta="fg">‹ Financeiro</button><span>›</span><b class="tr-atual">💸 Pagamentos</b></nav><p class="dica">Escolha o grupo da equipe.</p><div class="tiles-doc segs">${Object.entries(GRUPOS.pag.subs).map(([k, g]) => { const n = lista.filter(d => d.grupo === 'pag' && d.sub === k).length; return `<button class="tile-doc seg" data-fs="${k}"><span class="ti">${g.icone}</span><b>${g.nome}</b><small>${g.desc}</small><em>${n ? n + ' documento' + (n > 1 ? 's' : '') : 'abrir'}</em></button>`; }).join('')}</div>`;
      return;
    }
    if (SETOR === 'coordenacao' && !seg) {
      p.innerHTML = `<p class="dica">Escolha o segmento. Cada um tem os seus documentos.</p><div class="tiles-doc segs">${Object.entries(SEGS).map(([k, g]) => { const n = lista.filter(d => d.seg === k || (!d.seg && g.turmas.includes(d.turma))).length; return `<button class="tile-doc seg" data-seg="${k}"><span class="ti">${g.icone}</span><b>${g.nome}</b><small>${g.desc}</small><em>${n ? n + ' documento' + (n > 1 ? 's' : '') : 'abrir'}</em></button>`; }).join('')}</div><div class="tiles-doc"><a class="tile-doc" href="aulas.html"><span class="ti">🗒️</span><b>Controle das avaliações</b><small>Em “Minhas aulas”, aba Avaliações: 4 avaliações e 2 recuperações por turma</small><em>abrir</em></a><a class="tile-doc" href="aee.html"><span class="ti">🤝</span><b>AEE</b><small>Alunos atendidos, fichas e PEI</small><em>abrir</em></a><a class="tile-doc" href="capas.html"><span class="ti">📒</span><b>Capas dos cadernos</b><small>Educação Infantil: com desenhos ou com a foto da turma</small><em>abrir</em></a><a class="tile-doc" href="folhas-ei.html"><span class="ti">📝</span><b>Folhas da Ed. Infantil</b><small>Atividade e tarefa de casa</small><em>abrir</em></a></div>`;
      return;
    }
    if (SETOR === 'secretaria' && !seg) {
      const ARTES = [
        { nome: 'Aluno Destaque', cor: '#ffd21c', previa: 'previa-aluno-destaque.jpg', post: 'aluno-destaque-post.jpg', painel: 'painel-aluno-destaque-20-folhas-A4.pdf', guia: 'guia-aluno-destaque.jpg' },
        { nome: 'Aluno Nota 10', cor: '#7fe3ff', previa: 'previa-aluno-nota-10.jpg', post: 'aluno-nota-10-post.jpg', painel: 'painel-aluno-nota-10-20-folhas-A4.pdf', guia: 'guia-aluno-nota-10.jpg' },
        { nome: 'Aluno Aprovado', cor: '#ff9a1f', previa: 'previa-aluno-aprovado.jpg', post: 'aluno-aprovado-post.jpg', painel: 'painel-aluno-aprovado-20-folhas-A4.pdf', guia: 'guia-aluno-aprovado.jpg' }];
      const A = f => 'assets/artes/' + f + '?v=1';
      const artes = `<section class="artes-sec"><h2>🎨 Artes, painéis e certificados</h2><a class="b main artes-cert" href="certificados.html">🏅 Gerar certificados com os nomes dos alunos (PDF e Word)</a> <a class="b main artes-cert" href="capas.html">📒 Capas dos cadernos da Educação Infantil</a><a class="b main artes-cert" href="folhas-ei.html">📝 Folhas de atividade e tarefa de casa da Educação Infantil</a><p class="dica">Post para o Instagram e painel para a parede. O painel sai em <b>20 folhas A4</b> (5 na largura × 4 na altura, cerca de 100 × 115 cm): imprima em <b>tamanho real (100%)</b>, corte a margem branca pelas marcas e cole na ordem do guia.</p>
        <div class="artes-grid">${ARTES.map(x => `<article class="arte-card" style="--ac:${x.cor}"><img src="${A(x.previa)}" alt="Arte ${x.nome}" loading="lazy"><h3>${x.nome}</h3>
          <div class="arte-bts"><a class="b main" href="${A(x.post)}" download>📱 Post (JPG)</a><a class="b" href="${A(x.painel)}" download>🧩 Painel 20 folhas A4 (PDF)</a><a class="b" href="${A(x.guia)}" download>🗺️ Guia de montagem</a></div></article>`).join('')}</div></section>`;
      p.innerHTML = `<p class="dica">Escolha o segmento. Cada um tem os seus documentos.</p><div class="tiles-doc segs">${Object.entries(SEGS).map(([k, g]) => { const n = lista.filter(d => d.seg === k).length; return `<button class="tile-doc seg" data-seg="${k}"><span class="ti">${g.icone}</span><b>${g.nome}</b><small>${g.desc}</small><em>${n ? n + ' documento' + (n > 1 ? 's' : '') : 'abrir'}</em></button>`; }).join('')}</div>` + artes;
      return;
    }
    if (!tipo) {
      p.innerHTML = `${seg ? `<nav class="trilha"><button class="b ghost" data-volta="seg">‹ ${SETOR === 'coordenacao' ? 'Coordenação' : 'Secretaria'}</button><span>›</span><b class="tr-atual">${SEGS[seg].icone} ${SEGS[seg].nome}</b></nav>` : ''}${fg ? `<nav class="trilha"><button class="b ghost" data-volta="fg">‹ ${fs ? 'Pagamentos' : 'Financeiro'}</button><span>›</span><b class="tr-atual">${fs ? GRUPOS.pag.subs[fs].icone + ' ' + GRUPOS.pag.subs[fs].nome : GRUPOS[fg].icone + ' ' + GRUPOS[fg].nome}</b></nav>` : ''}<div class="tiles-doc">${meus().map(([k, t]) => { const n = lista.filter(d => d.tipo === k && doSeg(d)).length; return `<button class="tile-doc" data-t="${k}"><span class="ti">${t.icone}</span><b>${t.nome}</b><small>${t.desc}</small><em>${n ? n + ' salvo' + (n > 1 ? 's' : '') : 'novo'}</em></button>`; }).join('')}${SETOR === 'financeiro' && fg === 'rec' ? `<a class="tile-doc tile-mat" href="escola.html#matricula"><span class="ti">🎒</span><b>Matrícula do aluno</b><small>Ficha de cadastro: dados, responsáveis, escola de origem e o dossiê com os documentos (foto ou PDF)</small><em>abrir</em></a><a class="tile-doc" href="escola.html#cad"><span class="ti">👥</span><b>Alunos matriculados</b><small>Ver e completar as fichas e os dossiês</small><em>abrir</em></a>` : ''}
        ${SETOR === 'coordenacao' && !seg ? `<a class="tile-doc" href="aulas.html"><span class="ti">🗒️</span><b>Controle das avaliações</b><small>Em “Minhas aulas”, aba Avaliações: 4 avaliações e 2 recuperações por turma</small><em>abrir</em></a><a class="tile-doc" href="aee.html"><span class="ti">🤝</span><b>AEE</b><small>Alunos atendidos, fichas e PEI</small><em>abrir</em></a><a class="tile-doc" href="capas.html"><span class="ti">📒</span><b>Capas dos cadernos</b><small>Educação Infantil: com desenhos ou com a foto da turma</small><em>abrir</em></a>` : ''}</div>`;
      return;
    }
    const t = TIPOS[tipo]; const ordT = d => TURMAS.indexOf(d.turma) * 100 + ((d.classe || ' ').charCodeAt(0) % 100); const l = lista.filter(d => d.tipo === tipo && doSeg(d) && (!etapa || etapaDe(d.turma) === etapa)).sort((a, b) => tipo === 'horario' ? ordT(a) - ordT(b) : (b.data || b.ano || '').localeCompare(a.data || a.ano || '') || (b.criado || 0) - (a.criado || 0));
    const voltaTxt = etapa ? 'Etapas' : unico ? '' : seg ? SEGS[seg].nome : fs ? GRUPOS.pag.subs[fs].nome : fg ? GRUPOS[fg].nome : { secretaria: 'Secretaria', coordenacao: 'Coordenação', avisos: 'Avisos', financeiro: 'Financeiro' }[SETOR];
    p.innerHTML = `${unico && seg && !etapa ? `<nav class="trilha"><button class="b ghost" data-volta="seg">‹ ${SETOR === 'coordenacao' ? 'Coordenação' : 'Secretaria'}</button><span>›</span><b class="tr-atual">${t.icone} ${t.nome}</b></nav>` : ''}${voltaTxt && (!unico || etapa) ? `<nav class="trilha"><button class="b ghost" data-volta="1">‹ ${esc(voltaTxt)}</button><span>›</span><b class="tr-atual">${t.icone} ${etapa ? ETAPAS[etapa].nome : t.nome}</b></nav>` : ''}
      <div class="acoes"><button class="b main" id="novoDoc">➕ ${t.rotulo || 'Novo ' + t.nome.toLowerCase().split(' /')[0]}</button><button class="b" id="verModelo">👁 Ver modelo</button>${tipo === 'recibo' ? '<button class="b main" id="emBranco">🖨 Recibos em branco · 3 por folha</button><button class="b main" id="emBranco5">🖨 Recibos em branco · 5 por folha</button>' : ''}</div>
      ${tipo === 'recibo' ? `<button class="b cn-pasta-bt" data-canh="*">📁 Canhotos guardados <span>${l.filter(x => x.branco !== 'sim').length}</span></button>` : ''}
      ${tipo === 'recibo' && l.length ? `<div class="rc-lote"><b>🧾 Em bloco:</b> marque os recibos (☑) e imprima ou baixe todos juntos num PDF só. <span class="rc-lote-ac"><button class="b ghost" id="loteTodos">☑ Marcar todos</button><select id="loteN"><option value="3">3 por folha</option><option value="5">5 por folha</option></select><button class="b main" id="loteVer" disabled>🖨 Imprimir / ⬇ PDF em bloco (<span id="loteQt">0</span>)</button></span><small>Para um só recibo, use o botão dele: 🖨 Imprimir / ⬇ PDF. Na prévia você escolhe colorido ou preto e branco.</small></div>` : ''}
      ${t.prontos ? `<h4 class="pr-h">📌 Prontos para usar</h4><div class="cards prontos">${t.prontos.map((x, i) => `<article class="aula pronto"><div class="topo"><b>Pronto</b><span class="tag">${t.icone}</span></div><h3>${esc(x.nome)}</h3><p class="dica">${esc(x.sub || '')}</p><div class="acoes"><button class="b" data-pver="${i}">👁 Ver</button><button class="b main" data-pusar="${i}">✏️ Usar este</button></div></article>`).join('')}</div>${l.length ? '<h4 class="pr-h">Meus documentos</h4>' : ''}` : ''}
      ${l.length ? `<div class="cards">${l.map(d => `<article class="aula"><div class="topo"><b>${fmt(d.data) || esc(d.ano || '')}</b><span class="tag">${t.icone}</span></div><h3>${tipo === 'recibo' ? `<label class="rc-marca"><input type="checkbox" data-lote="${d.id}"> ` : ''}${esc(t.titulo(d))}${tipo === 'recibo' ? '</label>' : ''}</h3>
        <div class="acoes">${tipo === 'recibo' ? `<button class="b main" data-verac="${d.id}">🖨 Imprimir / ⬇ PDF</button><button class="b" data-ed="${d.id}">✏️ Editar</button>` : `<button class="b main" data-ver="${d.id}">👁 Ver</button><button class="b" data-imp="${d.id}">🖨 Imprimir</button><button class="b" data-ed="${d.id}">✏️ Editar</button><button class="b" data-word="${d.id}">⬇ Word</button><button class="b" data-pdf="${d.id}">⬇ PDF</button>`}<button class="b" data-dup="${d.id}">Duplicar</button><button class="b ghost" data-del="${d.id}">Excluir</button></div></article>`).join('')}</div>`
        : `<p class="dica">${t.prontos ? 'Toque em “Usar este” para aproveitar um pronto, ou em “Novo” para criar o seu.' : 'Nenhum documento ainda. Toque em “Novo” para começar.'}</p>`}`;
    if (tipo === 'recibo' && $('#loteVer')) { const marc = () => [...p.querySelectorAll('[data-lote]:checked')].map(x => l.find(d => d.id === x.dataset.lote)).filter(Boolean);
      const conta = () => { const q = marc().length; $('#loteQt').textContent = q; $('#loteVer').disabled = !q; $('#loteTodos').textContent = q === l.length ? '☐ Desmarcar todos' : '☑ Marcar todos'; };
      p.querySelectorAll('[data-lote]').forEach(x => { x.onchange = conta; }); $('#loteTodos').onclick = () => { const tudo = marc().length !== l.length; p.querySelectorAll('[data-lote]').forEach(x => { x.checked = tudo; }); conta(); };
      $('#loteVer').onclick = () => { const sel2 = marc(); if (!sel2.length) return; const nv = $('#loteN').value; const o = Object.assign({ tipo, setor: SETOR }, seg ? { seg } : {}, fg ? { grupo: fg } : {}, { lote: sel2, vias: nv, branco: 'nao' }); verPrevia(o, `${sel2.length} recibo(s) em bloco — ${nv} por folha`, true); }; }
    [3, 5].forEach(nv => { const bt = $(nv === 3 ? '#emBranco' : '#emBranco5'); if (bt) bt.onclick = () => { const o = finPadrao(Object.assign({ tipo, setor: SETOR }, seg ? { seg } : {}, fg ? { grupo: fg } : {}, fs ? { sub: fs } : {}, t.novo(lista.filter(doSeg)), { branco: 'sim', vias: String(nv), numero: '' })); verPrevia(o, `Recibos em branco — ${nv} por folha, para preencher à mão`, true); }; });
    $('#verModelo').onclick = () => { const o = finPadrao(Object.assign({ tipo, setor: SETOR }, seg ? { seg } : {}, fg ? { grupo: fg } : {}, fs ? { sub: fs } : {}, t.novo(lista.filter(doSeg)))); if (seg && o.turma !== undefined) o.turma = SEGS[seg].turmas[0]; if (etapa && o.turma !== undefined) o.turma = ETAPAS[etapa].turmas[0]; verPrevia(o, 'Modelo em branco — toque em “Novo” para preencher'); };
    const doPronto = i => Object.assign({ tipo, setor: SETOR }, seg ? { seg } : {}, t.novo(lista.filter(doSeg)), t.prontos[i].dados);
    p.querySelectorAll('[data-pver]').forEach(b => { b.onclick = () => verPrevia(doPronto(+b.dataset.pver), 'Documento pronto — toque em “Usar este” para salvar, editar, baixar ou imprimir'); });
    p.querySelectorAll('[data-pusar]').forEach(b => { b.onclick = () => { edit = doPronto(+b.dataset.pusar); tela(); }; });
    $('#novoDoc').onclick = () => { edit = finPadrao(Object.assign({ tipo, setor: SETOR }, seg ? { seg } : {}, fg ? { grupo: fg } : {}, fs ? { sub: fs } : {}, t.novo(lista.filter(doSeg)))); if (seg && edit.turma !== undefined) edit.turma = SEGS[seg].turmas[0]; if (etapa && edit.turma !== undefined) edit.turma = ETAPAS[etapa].turmas[0]; tela(); };
  }
  async function formulario() {
    const t = TIPOS[edit.tipo];
    $('#docs').innerHTML = `<nav class="trilha"><button class="b ghost" data-volta="2">‹ ${t.nome}</button></nav><form class="ficha" id="fDoc"><h3>${t.icone} ${edit.id ? 'Editar' : 'Novo'}: ${t.nome}</h3>${t.form(edit)}
      <div class="acoes"><button class="b main" type="submit">💾 Salvar</button><button class="b" type="button" id="salvaImp">💾 Salvar e imprimir</button><button class="b" type="button" id="salvaWord">💾 Salvar e baixar Word</button><button class="b" type="button" id="salvaPdf">💾 Salvar e baixar PDF</button><button class="b ghost" type="button" data-volta="2">Cancelar</button></div></form>`;
    $('#fDoc').insertAdjacentHTML('beforebegin', '<div class="form-pv" id="formPv"></div>'); $('#formPv').append($('#fDoc'));
    $('#formPv').insertAdjacentHTML('beforeend', `<aside class="pv" id="pvAside"><div class="pv-bar"><b>👁 Prévia</b><small>atualiza enquanto você preenche</small><button type="button" class="b ghost pv-fecha" id="pvFecha">✕ Fechar</button></div><div class="pv-box" id="pvBox"><div class="pv-pag sei-pdf" id="pvPag"></div></div></aside><button type="button" class="b main pv-abre" id="pvAbre">👁 Ver prévia</button>`);
    if (t.depois) await t.depois(edit);
    if (window.seiEditor) seiEditor.ligarTodos($('#fDoc'));
    // prévia ao vivo
    let pvT = null, pvN = 0;
    const escalaPv = () => { const box = $('#pvBox'), pag = $('#pvPag'); if (!box || !pag) return; const k = box.clientWidth / pag.offsetWidth; pag.style.transform = `scale(${k})`; box.style.height = Math.ceil(pag.offsetHeight * k) + 'px'; };
    const atualizaPv = async () => { const meu = ++pvN; if (!edit) return; try { const d = JSON.parse(JSON.stringify(edit)); Object.assign(d, ler(t.campos)); if (t.extra) t.extra(d);
        if (window.seiFolha) await prepFolha(d); if (meu !== pvN || !$('#pvPag')) return; segDoc = d.seg || null; nCab = 0; const pag = $('#pvPag');
        pag.innerHTML = via1(t.doc(d)); pag.style.setProperty('--pvfundo', FOLHA && FOLHA.fundo ? `url(${FOLHA.fundo})` : 'none');
        await Promise.all([...pag.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; }))); escalaPv(); } catch (e) { console.warn('prévia', e); } };
    const agenda = () => { clearTimeout(pvT); pvT = setTimeout(atualizaPv, 450); };
    $('#fDoc').addEventListener('input', agenda); $('#fDoc').addEventListener('change', agenda); $('#fDoc').addEventListener('click', e => { if (e.target.closest('button,.dp,.chip,label')) agenda(); });
    addEventListener('resize', escalaPv);
    $('#pvAbre').onclick = () => { $('#formPv').classList.add('pv-on'); escalaPv(); atualizaPv(); }; $('#pvFecha').onclick = () => $('#formPv').classList.remove('pv-on');
    atualizaPv();
    const salvar = async () => {
      // documentos de saída do aluno: avisa se há mensalidade em atraso no Financeiro
      if (['historico', 'ressalva'].includes(edit.tipo) || (edit.tipo === 'declaracao' && v('modelo') === 'transferencia')) { const nome = v(edit.tipo === 'declaracao' ? 'alunoM' : 'aluno'); const pd = pendenciaDe(nome, await todos());
        if (pd.qtd && !confirm(`⚠️ PENDÊNCIA FINANCEIRA\n\n${nome} tem ${pd.qtd} mensalidade(s) em atraso (${pd.meses}).\nA documentação só deve ser entregue depois de regularizar no Financeiro.\n\nSalvar mesmo assim?`)) throw new Error('cancelado'); }
      if (edit.tipo === 'horario') { const n = document.querySelectorAll('#grade td.conflito').length; if (n && !confirm(`Este horário tem ${n} conflito(s) marcado(s) em vermelho. Salvar mesmo assim?`)) throw new Error('cancelado'); }
      Object.assign(edit, ler(t.campos)); if (t.extra) t.extra(edit); if (!edit.id) { edit.id = novoId(); edit.criado = Date.now(); } await gravar(edit); const d = edit; let ms = ''; if (t.aposSalvar) { try { ms = await t.aposSalvar(d); } catch (e) { console.warn('aposSalvar', e); } } aviso(ms ? 'Documento salvo. ' + ms : 'Documento salvo.'); edit = null; await carregar(); return d; };
    $('#fDoc').onsubmit = async e => { e.preventDefault(); try { await salvar(); } catch (x) { if (x.message !== 'cancelado') throw x; } };
    const tenta = f => async () => { try { f(await salvar()); } catch (x) { if (x.message !== 'cancelado') throw x; } };
    $('#salvaImp').onclick = tenta(imprimir);
    $('#salvaWord').onclick = tenta(d => baixar2('word', d));
    $('#salvaPdf').onclick = tenta(d => baixar2('pdf', d));
  }
  // prévia em janela (lista de documentos)
  async function verPrevia(d, sub, acoes) {
    let w = $('#pvJan'); if (!w) { document.body.insertAdjacentHTML('beforeend', '<div id="pvJan" class="pv-jan no-print"><div class="pv-jan-in"><div class="pv-bar"><b>👁 Prévia</b><small id="pvJanSub"></small><button type="button" class="b ghost" id="pvJanX">✕ Fechar</button></div><div class="pv-box" id="pvJanBox"><div class="pv-pag sei-pdf" id="pvJanPag"></div></div></div></div>'); w = $('#pvJan'); $('#pvJanX').onclick = () => { w.hidden = true; }; w.onclick = e => { if (e.target === w) w.hidden = true; }; }
    $('#pvJanSub').textContent = sub || TIPOS[d.tipo].titulo(d); w.hidden = false;
    let ac = $('#pvJanAc'); if (!ac) { $('#pvJanSub').insertAdjacentHTML('afterend', '<span id="pvJanAc"></span>'); ac = $('#pvJanAc'); }
    const cheio = d.tipo === 'recibo' && !d.canhotos && (d.lote || d.branco !== 'sim');
    ac.innerHTML = acoes ? (d.tipo === 'recibo' && d.canhotos ? '<button type="button" class="b main" data-pva="imp">🖨 Imprimir canhotos</button> <button type="button" class="b" data-pva="pdf">⬇ PDF dos canhotos</button>' : d.tipo === 'recibo' ? `<span class="pva-g"><button type="button" class="b main" data-pva="imp">🖨 Imprimir colorido</button><button type="button" class="b pva-pb" data-pva="imp" data-pb="1">🖨 Imprimir preto e branco</button></span><span class="pva-g"><button type="button" class="b" data-pva="pdf" ${cheio ? 'data-env="1"' : ''}>⬇ PDF colorido${cheio ? ' para enviar' : ''}</button><button type="button" class="b pva-pb" data-pva="pdf" data-pb="1" ${cheio ? 'data-env="1"' : ''}>⬇ PDF preto e branco${cheio ? ' para enviar' : ''}</button></span>${cheio ? '<small class="pva-dica">🖨 Imprimir: sai com canhoto, para destacar no papel. ⬇ PDF para enviar: sai <b>só o recibo</b> — o canhoto fica guardado em <b>📁 Canhotos</b>, na pasta da turma.</small>' : ''}` : '<button type="button" class="b main" data-pva="imp">🖨 Imprimir</button> <button type="button" class="b" data-pva="pdf">⬇ PDF</button> <button type="button" class="b" data-pva="word">⬇ Word</button>') : '';
    ac.onclick = async e => { const k = e.target.closest('[data-pva]'); if (!k) return; const v = k.dataset.pva; recPBagora = !!k.dataset.pb; recEnvio = !!k.dataset.env; try { if (v === 'imp') await imprimir(d); else await baixar2(v, d); } finally { recPBagora = false; recEnvio = false; }
      if (k.dataset.env) { const quando = new Date().toISOString(); for (const x of (d.lote || [d])) if (x.id) { x.enviado = quando; await gravar(x); } } }; const pag = $('#pvJanPag'); pag.innerHTML = '<p style="padding:20mm;text-align:center;font-size:14pt">Carregando…</p>';
    if (window.seiFolha) await prepFolha(d); segDoc = d.seg || null; nCab = 0; pag.innerHTML = via1(TIPOS[d.tipo].doc(d)); pag.style.setProperty('--pvfundo', FOLHA && FOLHA.fundo ? `url(${FOLHA.fundo})` : 'none');
    await Promise.all([...pag.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    const box = $('#pvJanBox'); const k = box.clientWidth / pag.offsetWidth; pag.style.transform = `scale(${k})`; box.style.height = Math.ceil(pag.offsetHeight * k) + 'px';
  }
  // Word / PDF: o mesmo documento da impressão
  const via1 = h => FOLHA && FOLHA.duas ? h.replace(/<img class="folha-banda"[^>]*>/, '') : h;
  const htmlDe = d => { segDoc = d.seg || null; nCab = 0; return via1(TIPOS[d.tipo].doc(d)) + ((d.copias === '2' || d.copias === '3') ? '' : rodape()); };
  const nomeDe = d => TIPOS[d.tipo].titulo(d).replace(/—\s*$/, '').trim() + (d.seg && SEGS[d.seg] ? ' - ' + SEGS[d.seg].nome : '');
  async function baixar2(fmt, d) { if (!window.seiBaixar) return alert('Atualize a página e tente de novo.'); if (window.seiFolha) await prepFolha(d); return fmt === 'pdf' ? seiBaixar.pdf(htmlDe(d), nomeDe(d), FOLHA) : seiBaixar.word(htmlDe(d), nomeDe(d), TIPOS[d.tipo].nome, FOLHA); }
  async function imprimir(d) {
    const t = TIPOS[d.tipo]; if (window.seiFolha) await prepFolha(d); segDoc = d.seg || null; nCab = 0; document.body.dataset.doc = d.tipo;
    $('#imprimir').innerHTML = via1(t.doc(d)) + ((d.copias === '2' || d.copias === '3') ? '' : rodape());
    await Promise.all([...document.querySelectorAll('#imprimir img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    window.print();
  }
  let avT = null;
  function aviso(x) { let a = $('#aeeAviso'); if (!a) { a = document.createElement('div'); a.id = 'aeeAviso'; a.className = 'no-print'; document.body.append(a); } a.textContent = '✅ ' + x; a.hidden = false; clearTimeout(avT); avT = setTimeout(() => { a.hidden = true; }, 2500); }
  document.addEventListener('click', async e => {
    const b = e.target.closest('button,a'); if (!b) return;
    if (b.dataset.volta === 'seg' && seg === 'rh' && pontoSalvas) { pontoSalvas = false; tipo = null; edit = null; tela(); return; }
    if (b.dataset.volta === 'seg') pontoSalvas = false;
    if (b.dataset.t) { tipo = b.dataset.t; edit = null; tela(); scrollTo(0, 0); }
    if (b.dataset.et) { etapa = b.dataset.et; tela(); scrollTo(0, 0); }
    if (b.dataset.modo !== undefined) { modo = b.dataset.modo || null; editProf = null; tela(); scrollTo(0, 0); }
    if (b.dataset.sobe || b.dataset.desce) { const id = b.dataset.sobe || b.dataset.desce; const i = profs.findIndex(x => x.id === id); const j = i + (b.dataset.sobe ? -1 : 1);
      if (j >= 0 && j < profs.length) { [profs[i], profs[j]] = [profs[j], profs[i]]; for (const [n, x] of profs.entries()) { x.ordem = n; await gravar(x); } await carregar(); } }
    if (b.dataset.edprof) { editProf = JSON.parse(JSON.stringify(profs.find(x => x.id === b.dataset.edprof))); modo = 'prof'; tela(); scrollTo(0, 0); }
    if (b.dataset.delprof && confirm('Excluir este professor? Os horários já montados não mudam.')) { await apagar(b.dataset.delprof); await carregar(); }
    if (b.dataset.impquadro) imprimirQuadro();
    if (b.dataset.idet) { ideal = { etapa: b.dataset.idet, turmas: null, previa: null }; tela(); scrollTo(0, 0); }
    if (b.dataset.seg) { seg = b.dataset.seg; tipo = null; tela(); scrollTo(0, 0); }
    if (b.dataset.fg) { fg = b.dataset.fg; fs = null; tipo = null; tela(); scrollTo(0, 0); }
    if (b.dataset.fs) { fs = b.dataset.fs; tipo = null; tela(); scrollTo(0, 0); }
    if (b.dataset.canh) { canh = b.dataset.canh; tela(); scrollTo(0, 0); return; }
    if (b.dataset.volta === 'canh') { canh = canh === '*' ? null : '*'; tela(); return; }
    if (b.dataset.volta) { if (b.dataset.volta === 'fg') { if (fs) fs = null; else fg = null; tipo = null; } else if (b.dataset.volta === 'seg') { seg = null; tipo = null; } else if (b.dataset.volta === '1') { if (etapa) etapa = null; else tipo = null; } edit = null; tela(); }
    if (b.dataset.ver) verPrevia(lista.find(d => d.id === b.dataset.ver));
    if (b.dataset.verac) verPrevia(lista.find(d => d.id === b.dataset.verac), null, true);
    if (b.dataset.imp) imprimir(lista.find(d => d.id === b.dataset.imp));
    if (b.dataset.word) baixar2('word', lista.find(d => d.id === b.dataset.word));
    if (b.dataset.pdf) baixar2('pdf', lista.find(d => d.id === b.dataset.pdf));
    if (b.dataset.ed) { edit = JSON.parse(JSON.stringify(lista.find(d => d.id === b.dataset.ed))); tela(); }
    if (b.dataset.dup) { const o = JSON.parse(JSON.stringify(lista.find(d => d.id === b.dataset.dup))); delete o.id; o.data = hoje(); if (o.numero) o.numero = proxNum(lista.filter(doSeg), o.tipo, hoje().slice(0, 4)); edit = o; tela(); }
    if (b.dataset.del && confirm('Excluir este documento?')) { await apagar(b.dataset.del); carregar(); }
  });
  const baixar = (x, nome) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([x], { type: 'application/json' })); a.download = nome; document.body.append(a); a.click(); a.remove(); };
  $('#exp').onclick = async () => baixar(JSON.stringify({ tipo: 'sei-docs', setor: SETOR, exportado: new Date().toISOString(), docs: lista }), `${SETOR}-sei-${hoje()}.json`);
  $('#imp').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const j = JSON.parse(await f.text()); if (j.tipo !== 'sei-docs') throw 0; for (const o of j.docs) await gravar(o); alert(j.docs.length + ' documento(s) importado(s).'); carregar(); } catch (err) { alert('Este arquivo não é uma cópia de documentos da Biblioteca SEI.'); } };
  carregar();
})();
