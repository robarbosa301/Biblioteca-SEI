(function () {
  'use strict';
  const A = window.seiAulas, $ = s => document.querySelector(s), esc = A.esc;
  let todas = [], per = 'mes', ref = new Date(), aba = 'aulas', nav = { turma: null, disc: null };
  const fmt = d => d.split('-').reverse().join('/');
  const ymd = d => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

  function intervalo() {
    const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
    if (per === 'semana') { const ini = new Date(d); ini.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const fim = new Date(ini); fim.setDate(ini.getDate() + 6); return [ymd(ini), ymd(fim), `Semana de ${fmt(ymd(ini))} a ${fmt(ymd(fim))}`]; }
    if (per === 'mes') { const ini = new Date(d.getFullYear(), d.getMonth(), 1), fim = new Date(d.getFullYear(), d.getMonth() + 1, 0); return [ymd(ini), ymd(fim), MESES[d.getMonth()].replace(/^./, c => c.toUpperCase()) + ' de ' + d.getFullYear()]; }
    if (per === 'ano') return [d.getFullYear() + '-01-01', d.getFullYear() + '-12-31', 'Ano de ' + d.getFullYear()];
    return ['0000', '9999', 'Todas as aulas'];
  }
  function mover(n) { if (per === 'semana') ref.setDate(ref.getDate() + 7 * n); else if (per === 'mes') ref.setMonth(ref.getMonth() + n); else if (per === 'ano') ref.setFullYear(ref.getFullYear() + n); desenhar(); }
  const doProf = () => todas.filter(a => a.professor === $('#prof').value);
  function filtradas() {
    const [i, f] = intervalo(), t = $('#fTurma').value, d = $('#fDisc').value;
    return doProf().filter(a => (a.data || '') >= i && (a.data || '') <= f && (!t || a.etapa + ' · ' + A.pasta(a) === t) && (!d || a.disciplina === d));
  }
  async function carregar() {
    await A.sincronizar();
    todas = await A.todas();
    let ps = [...new Set([...A.professores(), ...todas.map(a => a.professor)].filter(Boolean))].sort();
    const atual = A.professorAtual();
    const dc = new Set(A.doCadastro());
    // com login na nuvem, o professor só vê o próprio diário e a própria caderneta
    const U = window.seiDados && window.seiDados.nuvem && window.seiDados.nuvem.usuario;
    if (U && (U.perfil === 'professor' || U.perfil === 'aee')) { const meu = A.professorAtual() || U.nome; ps.length = 0; ps.push(meu); if ($('#pfNovo')) $('#pfNovo').hidden = true; }
    $('#prof').innerHTML = ps.length ? ps.map(p => `<option value="${esc(p)}" ${p === atual ? 'selected' : ''}>${esc(p)}${dc.has(p) ? ' ✓' : ''}</option>`).join('') : '<option value="">(nenhum)</option>';
    opcoes(); desenhar();
  }
  function opcoes() {
    const l = doProf(); const tv = $('#fTurma').value, dv = $('#fDisc').value;
    $('#fTurma').innerHTML = '<option value="">Todas as turmas</option>' + [...new Set(l.map(a => a.etapa + ' · ' + A.pasta(a)))].sort().map(x => `<option ${x === tv ? 'selected' : ''}>${esc(x)}</option>`).join('');
    $('#fDisc').innerHTML = '<option value="">Todas as disciplinas</option>' + [...new Set(l.map(a => a.disciplina))].sort().map(x => `<option ${x === dv ? 'selected' : ''}>${esc(x)}</option>`).join('');
  }
  function desenhar() {
    $('#perTxt').textContent = intervalo()[2]; $('#ant').hidden = $('#prox').hidden = per === 'tudo';
    document.querySelectorAll('.periodo button').forEach(b => b.classList.toggle('on', b.dataset.p === per));
    document.querySelectorAll('.abas button').forEach(b => b.classList.toggle('on', b.dataset.aba === aba));
    ['aulas', 'avaliacoes', 'diario', 'caderneta', 'painel'].forEach(x => { $('#aba-' + x).hidden = x !== aba; });
    resumoPerfil(); document.querySelector('.filtros').style.display = aba === 'caderneta' ? 'none' : '';
    if (aba === 'caderneta') return abaCaderneta();
    // Aulas: navegação por pastas (todas as datas); período e filtros valem para Diário e Painel
    document.querySelector('.filtros').classList.toggle('pastas', aba === 'aulas' || aba === 'avaliacoes');
    const l = filtradas();
    if (aba === 'aulas' || aba === 'avaliacoes') abaAulas(); else if (aba === 'diario') abaDiario(l); else abaPainel(l);
  }
  const vazio = () => `<div class="vazio"><p>Nenhuma aula de <b>${esc($('#prof').value)}</b> ${aba === 'aulas' ? 'ainda' : 'neste período'}.</p><p>Monte uma folha em “Montar folha no site” e toque em <b>💾 Salvar aula</b>.</p><a class="b main" href="index.html">Ir para a Biblioteca</a></div>`;

  const ordemTurma = t => { const m = /^(\d+)/.exec(t); return (/ano/.test(t) ? 0 : /série/.test(t) ? 100 : 200) + (m ? +m[1] : 99); };
  const pastaCard = (attr, icone, nome, sub, n) => { const u = aba === 'avaliacoes' ? (n === 1 ? 'avaliação' : 'avaliações') : (n === 1 ? 'aula' : 'aulas'); return `<button class="pasta" ${attr}><span class="pi">${icone}</span><span class="pt"><b>${esc(nome)}</b><small>${esc(sub)}</small></span><span class="pn">${n} ${u}</span></button>`; };
  const TIPOS_AV = ['1ª Avaliação', '2ª Avaliação', '1ª Recuperação', '3ª Avaliação', '4ª Avaliação', '2ª Recuperação'];
  const vazioAval = () => `<div class="vazio"><p>Nenhuma avaliação de <b>${esc($('#prof').value)}</b> ainda.</p><p>No Montar folha, toque em <b>📝 Avaliação</b>, monte a prova e salve com <b>💾 Salvar aula</b>.</p><a class="b main" href="index.html">Ir para a Biblioteca</a></div>`;
  // controle: em cada turma/disciplina, quais das 4 avaliações e 2 recuperações já foram feitas
  function controle(l) {
    const g = {}; l.forEach(a => { const k = a.etapa + '|' + A.pasta(a) + '|' + a.disciplina; (g[k] = g[k] || {})[a.avaliacao] = (g[k] || {})[a.avaliacao] || a; });
    const ks = Object.keys(g).sort((x, y) => ordemTurma(x.split('|')[1]) - ordemTurma(y.split('|')[1]) || x.localeCompare(y));
    const ano = new Date().getFullYear();
    return `<div class="graf controle"><h3>Controle do ano: 4 avaliações e 2 recuperações</h3><div class="tab"><table><thead><tr><th>Turma</th><th>Disciplina</th>${TIPOS_AV.map(t => `<th>${t.replace('Avaliação', 'Aval.').replace('Recuperação', 'Rec.')}</th>`).join('')}<th>Feitas</th></tr></thead><tbody>${ks.map(k => { const [, t, d] = k.split('|'); const n = TIPOS_AV.filter(x => g[k][x]).length; return `<tr><td><b>${esc(t)}</b></td><td>${esc(d)}</td>${TIPOS_AV.map(x => g[k][x] ? `<td class="ok" title="${esc(x)} em ${fmt(g[k][x].data)}">✔<small>${fmt(g[k][x].data).slice(0, 5)}</small></td>` : '<td class="falta">—</td>').join('')}<td><b>${n}</b>/6</td></tr>`; }).join('')}</tbody></table></div></div>`;
  }
  const cartao = a => `<article class="aula">
      <div class="topo"><b>${fmt(a.data)}</b><span class="tag${a.avaliacao ? ' av' : ''}">${esc(a.avaliacao || a.tipo || 'Aula')}</span></div>
      <h3>${esc(a.conteudo || 'Sem conteúdo informado')}</h3>
      ${(a.habilidades || []).length ? `<p class="hab">${a.habilidades.map(h => `<span>${h}</span>`).join('')}</p>` : ''}
      ${a.diario ? `<p class="cont">${esc(a.diario)}</p>` : ''}
      <div class="acoes">${a.src ? `<a class="b main" href="montar.html#f=${encodeURIComponent(a.src)}&aula=${a.id}">Abrir</a>` : '<span class="tag">📝 registro do diário</span>'}<button class="b" data-dup="${a.id}">Duplicar</button><button class="b ghost" data-del="${a.id}">Excluir</button></div>
    </article>`;
  function abaAulas() {
    const prof = $('#prof').value, aval = aba === 'avaliacoes', alvo = $('#aba-' + aba), l = doProf().filter(a => !!a.avaliacao === aval);
    if (!prof) { alvo.innerHTML = `<div class="vazio"><p>Comece cadastrando o nome do professor.</p><button class="b main" onclick="document.getElementById('meuPerfil').click()">👤 Preencher meu perfil</button></div>`; return; }
    if (!l.length) { alvo.innerHTML = aval ? vazioAval() : vazio(); return; }
    const chaveT = a => a.etapa + '|' + A.pasta(a);
    if (nav.turma && !l.some(a => chaveT(a) === nav.turma)) nav = { turma: null, disc: null };
    if (nav.disc && !l.some(a => chaveT(a) === nav.turma && a.disciplina === nav.disc)) nav.disc = null;
    const trilha = [`<button class="b ghost" data-nav="">📁 ${esc(prof)}</button>`];
    let html = '';
    if (!nav.turma) {
      const g = {}; l.forEach(a => { (g[chaveT(a)] = g[chaveT(a)] || []).push(a); });
      const ks = Object.keys(g).sort((x, y) => ordemTurma(x.split('|')[1]) - ordemTurma(y.split('|')[1]) || x.localeCompare(y));
      html = `<p class="dica">Turmas de <b>${esc(prof)}</b>. Toque numa pasta para ver ${aval ? 'as avaliações' : 'as aulas'}.</p><div class="pastas">${ks.map(k => { const a = g[k][0]; const ds = [...new Set(g[k].map(x => x.disciplina))].sort(); return pastaCard(`data-turma="${esc(k)}"`, '📁', A.pasta(a), a.etapa + ' · ' + ds.join(', '), g[k].length); }).join('')}</div>`;
    } else {
      const lt = l.filter(a => chaveT(a) === nav.turma), a0 = lt[0];
      trilha.push(`<span>›</span><button class="b ghost" data-turma="${esc(nav.turma)}">${esc(A.pasta(a0))}</button>`);
      const ds = [...new Set(lt.map(a => a.disciplina))].sort();
      if (!nav.disc && ds.length === 1) nav.disc = ds[0];
      if (!nav.disc) {
        html = `<p class="dica">Disciplinas de <b>${esc(A.pasta(a0))}</b> (${esc(a0.etapa)}).</p><div class="pastas">${ds.map(d => pastaCard(`data-disc="${esc(d)}"`, '📂', d, A.pasta(a0), lt.filter(a => a.disciplina === d).length)).join('')}</div>`;
      } else {
        if (ds.length > 1) trilha.push(`<span>›</span><b class="tr-atual">${esc(nav.disc)}</b>`); else trilha[trilha.length - 1] += `<span>›</span><b class="tr-atual">${esc(nav.disc)}</b>`;
        const la = lt.filter(a => a.disciplina === nav.disc);
        if (aval) { const ord = t => TIPOS_AV.indexOf(t); la.sort((x, y) => ord(x.avaliacao) - ord(y.avaliacao) || (y.data || '').localeCompare(x.data || '')); html = `<div class="cards">${la.map(cartao).join('')}</div>`; } else { const meses = {}; la.forEach(a => { const k = (a.data || '').slice(0, 7); (meses[k] = meses[k] || []).push(a); });
        html = Object.keys(meses).sort().reverse().map(k => { const [y, m] = k.split('-'); return `<h4 class="mes">${MESES[+m - 1].replace(/^./, c => c.toUpperCase())} de ${y} <small>${meses[k].length} aula${meses[k].length === 1 ? '' : 's'}</small></h4><div class="cards">${meses[k].map(cartao).join('')}</div>`; }).join(''); }
      }
    }
    alvo.innerHTML = (aval && !nav.turma ? controle(l) : '') + `<nav class="trilha">${trilha.join('')}</nav>${html}`;
  }
  function formRegistro() {
    const prof = $('#prof').value; if (!prof) return '';
    const p = A.perfil(prof), ts = p.turmas.length ? p.turmas : A.TURMAS, ds = p.disciplinas.length ? p.disciplinas : A.DISCS;
    const ult = (() => { try { return JSON.parse(localStorage.getItem('sei-ultimo-reg') || '{}'); } catch (e) { return {}; } })();
    const opt = (l, v) => l.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
    return `<form class="reg no-print" id="fReg"><h3>➕ Registrar aula no diário <small style="font-weight:500;color:var(--tx2)">${p.turmas.length ? 'turmas e disciplinas do seu perfil' : 'dica: preencha 👤 Meu perfil para aparecerem só as suas turmas'}</small></h3>
      <div class="reg-g"><label>Data<input type="date" name="data" value="${A.hoje()}" required></label><label>Turma<select name="turma">${opt(ts, ult.turma)}</select></label><label>Classe (opcional)<input name="classe" value="${esc(ult.classe || '')}" placeholder="A, B, Manhã…"></label><label>Disciplina<select name="disc">${opt(ds, ult.disc)}</select></label>
      <label class="larga">Conteúdo da aula<input name="conteudo" required placeholder="Ex.: Frações equivalentes"></label><label class="larga">O que foi feito / observações<textarea name="diario" rows="2" placeholder="Atividades, tarefa de casa, ocorrências…"></textarea></label></div>
      <div class="pf-bts"><button class="b main">💾 Registrar</button></div></form>`;
  }
  function ligarRegistro() {
    const fm = $('#fReg'); if (!fm) return;
    fm.onsubmit = async e => { e.preventDefault(); const f = new FormData(fm), turma = f.get('turma');
      const a = { id: A.novoId(), criada: Date.now(), professor: $('#prof').value, data: f.get('data'), tipo: 'Aula', conteudo: f.get('conteudo').trim(), diario: f.get('diario').trim(), habilidades: [], livre: '',
        etapa: A.ETAPA_T(turma), turma: A.turmaCurta(turma), classe: f.get('classe').trim(), disciplina: f.get('disc'), src: '' };
      await A.gravar(a); try { localStorage.setItem('sei-ultimo-reg', JSON.stringify({ turma, disc: a.disciplina, classe: a.classe })); } catch (er) {}
      todas = await A.todas(); opcoes(); desenhar(); };
  }
  function abaDiario(l) {
    if (!l.length) { $('#aba-diario').innerHTML = formRegistro() + vazio(); ligarRegistro(); return; }
    const linhas = [...l].sort((a, b) => a.data.localeCompare(b.data));
    $('#aba-diario').innerHTML = formRegistro() + `<div class="dtopo no-print"><button class="b" onclick="print()">🖨 Imprimir diário</button><button class="b" id="csv">⬇ Planilha (CSV)</button></div>
    <h2 class="so-print">Diário de aula — ${esc($('#prof').value)} — ${esc(intervalo()[2])}</h2>
    <div class="tab"><table><thead><tr><th>Data</th><th>Turma</th><th>Disciplina</th><th>Conteúdo</th><th>BNCC</th><th>O que foi feito / observações</th></tr></thead><tbody>
    ${linhas.map(a => `<tr><td>${fmt(a.data)}</td><td>${esc(a.etapa)}<br>${esc(a.turma)}</td><td>${esc(a.disciplina)}</td><td>${esc(a.conteudo)}${a.livre ? `<br><small>${esc(a.livre)}</small>` : ''}</td><td>${(a.habilidades || []).join('<br>')}</td>
      <td><textarea data-diario="${a.id}" rows="2" aria-label="Observações da aula">${esc(a.diario || '')}</textarea></td></tr>`).join('')}
    </tbody></table></div>`;
    $('#csv').onclick = () => {
      const q = v => '"' + String(v || '').replace(/"/g, '""') + '"';
      const t = 'Data;Etapa;Turma;Disciplina;Tipo;Conteúdo;Habilidades BNCC;Outra habilidade;Diário\n' + linhas.map(a => [fmt(a.data), a.etapa, a.turma, a.disciplina, a.tipo, a.conteudo, (a.habilidades || []).join(' '), a.livre, a.diario].map(q).join(';')).join('\n');
      baixar('﻿' + t, `diario-${$('#prof').value}-${intervalo()[2]}.csv`, 'text/csv');
    };
    ligarRegistro();
  }
  /* ---------- CADERNETA DIGITAL: o Diário de aula alimenta; notas e faltas vêm da Gestão Escolar ---------- */
  let cad = { turma: '', disc: '', ano: String(new Date().getFullYear()) };
  // Regra SEI: 1ª Rec. troca a menor nota entre a 1ª e a 2ª avaliação (se for maior);
  // 2ª Rec. troca a menor das 4 notas (se for maior). Média de aprovação: 7.
  function mediaSEI(a1, a2, r1, a3, a4, r2, rf) { const ok = x => typeof x === 'number' && !isNaN(x);
    let s1 = [a1, a2]; if (ok(r1) && ok(a1) && ok(a2)) { const i = a1 <= a2 ? 0 : 1; if (r1 > s1[i]) s1[i] = r1; }
    let v = [...s1, a3, a4]; const tem = v.filter(ok); if (!tem.length) return null;
    if (v.every(ok)) for (const r of [r2, rf]) if (ok(r)) { const i = v.indexOf(Math.min(...v)); if (r > v[i]) v[i] = r; }
    return Math.round(v.filter(ok).reduce((s, x) => s + x, 0) / v.filter(ok).length * 10) / 10; }
  const AVS = ['1ª Avaliação', '2ª Avaliação', '1ª Recuperação', '3ª Avaliação', '4ª Avaliação', '2ª Recuperação'], AV4 = ['1ª Avaliação', '2ª Avaliação', '3ª Avaliação', '4ª Avaliação'];
  // mesmo nome de disciplina escrito de jeitos diferentes (Português = Língua Portuguesa)
  const nD = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/^lingua /, '').replace(/^(portugues|lp)$/, 'portuguesa').replace(/^ingles$/, 'inglesa').replace(/^artes$/, 'arte').trim();
  let chData = '';
  // chamada feita na caderneta: grava igual à Frequência da Gestão Escolar (vai para o boletim, o portal dos pais e a caderneta)
  async function salvarChamada(d) {
    const D = window.seiDados; if (!D || !d.alunos.length) return;
    const data = $('#chData').value; if (!data) return alert('Escolha o dia da aula.');
    let pe = null; try { pe = (await D.listar('pessoas')).find(x => x.nome === d.prof); } catch (e) {}
    const bruto = ((pe && pe.disciplinas) || []).find(x => nD(x) === nD(cad.disc)); // mesmo nome usado no lançamento da Gestão Escolar
    const turma = d.alunos[0].turma, disc = (d.freq[0] || d.notas[0] || {}).disciplina || bruto || cad.disc, ano = data.slice(0, 4);
    const faltas = d.alunos.filter(a => document.querySelector(`#chLista input[data-al="${CSS.escape(a.id)}"]`)?.checked).map(a => a.id);
    await D.salvar('frequencia', { id: `${turma}|${disc}|${data}`, ano, turma, disciplina: disc, data, faltas, alunos: d.alunos.map(a => a.id) });
    const docs = (await D.listar('frequencia')).filter(x => A.turmaCurta(x.turma) === A.turmaCurta(turma) && nD(x.disciplina) === nD(disc) && x.ano === ano);
    for (const a of d.alunos) { const n = docs.filter(x => (x.faltas || []).includes(a.id)).length; await D.mesclar('boletins', a.id, { nome: a.nome, turma: a.turma, anos: { [ano]: { turma: a.turma, faltas: { [disc]: n }, aulas: { [disc]: docs.length } } } }); }
    chData = data; alert(`Chamada de ${fmt(data)} salva: ${faltas.length} falta(s).`); abaCaderneta();
  }
  function htmlChamada(d) {
    if (!d.alunos.length) return `<details class="chamada no-print"><summary>✅ Fazer a chamada</summary><p class="dica">Nenhum aluno desta turma no cadastro da Gestão Escolar deste aparelho.</p></details>`;
    const data = chData || A.hoje(), doc = d.freq.find(x => x.data === data) || { faltas: [] };
    return `<details class="chamada no-print" open><summary>✅ Fazer a chamada <small>${d.freq.length} chamada${d.freq.length === 1 ? '' : 's'} em ${esc(cad.ano)}</small></summary>
      <div class="ch-topo"><label>Dia da aula <input type="date" id="chData" value="${data}"></label>${d.freq.some(x => x.data === data) ? '<span class="ch-ok">✓ chamada deste dia já salva — pode corrigir</span>' : ''}</div>
      <p class="dica">Todos começam <b>presentes</b>. Toque em quem <b>faltou</b>.</p>
      <ul class="ch-lista" id="chLista">${d.alunos.map((a, i) => `<li><label><span>${i + 1}. ${esc(a.nome)}</span><input type="checkbox" data-al="${esc(a.id)}" ${doc.faltas.includes(a.id) ? 'checked' : ''}><b>Faltou</b></label></li>`).join('')}</ul>
      <div class="ch-acoes"><button class="b main" id="chSalvar">💾 Salvar chamada</button><span class="dica">As faltas vão sozinhas para o boletim e para o portal dos pais.</span></div></details>`;
  }
  async function dadosCaderneta(prof) {
    const D = window.seiDados, ano = cad.ano, tc = A.turmaCurta(cad.turma);
    const aulas = doProf().filter(a => A.turmaCurta(a.turma) === tc && a.disciplina === cad.disc && (a.data || '').slice(0, 4) === ano).sort((a, b) => (a.data || '').localeCompare(b.data || ''));
    let alunos = [], notas = [], freq = [];
    if (D) { try { [alunos, notas, freq] = await Promise.all(['alunos', 'notas', 'frequencia'].map(c => D.listar(c))); } catch (e) {} }
    alunos = alunos.filter(x => A.turmaCurta(x.turma) === tc && !['Transferido', 'Desistente'].includes(x.situacao)).sort((a, b) => a.nome.localeCompare(b.nome));
    notas = notas.filter(n => n.ano === ano && A.turmaCurta(n.turma) === tc && nD(n.disciplina) === nD(cad.disc));
    freq = freq.filter(x => x.ano === ano && A.turmaCurta(x.turma) === tc && nD(x.disciplina) === nD(cad.disc));
    return { prof, aulas, alunos, notas, freq };
  }
  function htmlCaderneta(d, paraArquivo) {
    const nt = (al, av) => { const n = d.notas.find(x => x.av === av); const v = n && n.valores ? n.valores[al.id] : undefined; return v === undefined ? '' : String(v).replace('.', ','); };
    const nota = (al, av) => { const n = d.notas.find(x => x.av === av); const v = n && n.valores ? n.valores[al.id] : undefined; return typeof v === 'number' ? v : null; };
    const media = al => { const m = mediaSEI(...['1ª Avaliação', '2ª Avaliação', '1ª Recuperação', '3ª Avaliação', '4ª Avaliação', '2ª Recuperação'].map(av => nota(al, av))); return m === null ? '' : String(m).replace('.', ','); };
    const faltas = al => d.freq.filter(x => (x.faltas || []).includes(al.id)).length;
    const th = 'style="background:#0b2a6b;color:#ffffff;border:1px solid #c9d6ec;padding:4px 5px;font-size:9pt;text-align:left;word-wrap:break-word"', td = 'style="border:1px solid #c9d6ec;padding:4px 6px;font-size:9.5pt;vertical-align:top"', tdc = 'style="border:1px solid #c9d6ec;padding:4px 6px;font-size:9.5pt;text-align:center"';
    const h3 = t => `<h3 style="color:#0b2a6b;font-size:12pt;margin:14px 0 6px;border-bottom:3px solid #ffd21c;padding-bottom:2px">${t}</h3>`;
    return `<h2 style="color:#0b2a6b;font-size:16pt;margin:0 0 6px">Caderneta digital — ${esc(cad.ano)}</h2>
      <table class="cab" style="border-collapse:collapse;margin-bottom:6px;font-size:10.5pt"><tr><td style="padding:2px 14px 2px 0"><b>Professor(a):</b> ${esc(d.prof)}</td><td style="padding:2px 14px 2px 0"><b>Disciplina:</b> ${esc(cad.disc)}</td></tr><tr><td style="padding:2px 14px 2px 0"><b>Turma:</b> ${esc(A.turmaCurta(cad.turma))}${[...new Set(d.aulas.map(a => a.classe).filter(Boolean))].length ? ' (' + esc([...new Set(d.aulas.map(a => a.classe).filter(Boolean))].join(', ')) + ')' : ''}</td><td style="padding:2px 14px 2px 0"><b>Segmento:</b> ${esc(A.ETAPA_T(cad.turma))}</td></tr></table>
      ${paraArquivo ? '' : `<div class="cad-res"><span>📝 ${d.aulas.length} aula${d.aulas.length === 1 ? '' : 's'} registrada${d.aulas.length === 1 ? '' : 's'}</span><span>✅ ${d.freq.length} chamada${d.freq.length === 1 ? '' : 's'}</span><span>🎒 ${d.alunos.length} aluno${d.alunos.length === 1 ? '' : 's'}</span></div>`}
      ${h3('1. Registro das aulas (conteúdos)')}
      ${d.aulas.length ? `<table style="width:100%;border-collapse:collapse;table-layout:fixed"><colgroup><col width="6%"><col width="13%"><col width="30%"><col width="14%"><col width="37%"></colgroup><thead><tr><th ${th}>Nº</th><th ${th}>Data</th><th ${th}>Conteúdo</th><th ${th}>BNCC</th><th ${th}>O que foi feito</th></tr></thead><tbody>${d.aulas.map((a, i) => `<tr><td ${tdc}>${i + 1}</td><td ${tdc}>${fmt(a.data)}</td><td ${td}>${esc(a.conteudo || '')}${a.avaliacao ? ` <b>(${esc(a.avaliacao)})</b>` : ''}</td><td ${td}>${(a.habilidades || []).join(', ')}</td><td ${td}>${esc(a.diario || '')}</td></tr>`).join('')}</tbody></table>` : '<p style="font-size:10pt;color:#5a6f8e">Nenhuma aula registrada para esta turma e disciplina. Registre na aba 📝 Diário de aula.</p>'}
      ${h3('2. Alunos: frequência e notas')}
      ${d.alunos.length ? `<table style="width:100%;border-collapse:collapse;table-layout:fixed"><colgroup><col width="5%"><col width="28%"><col width="8%"><col width="8%"><col width="8%"><col width="8%"><col width="8%"><col width="8%"><col width="8%"><col width="11%"></colgroup><thead><tr><th ${th}>Nº</th><th ${th}>Aluno(a)</th><th ${th}>Faltas</th>${AVS.map(av => `<th ${th}>${av.replace('Avaliação', 'Av.').replace('Recuperação', 'Rec.')}</th>`).join('')}<th ${th}>Média</th></tr></thead><tbody>${d.alunos.map((al, i) => `<tr><td ${tdc}>${i + 1}</td><td ${td}>${esc(al.nome)}</td><td ${tdc}>${faltas(al)}</td>${AVS.map(av => `<td ${tdc}>${nt(al, av)}</td>`).join('')}<td ${tdc}><b>${media(al)}</b></td></tr>`).join('')}</tbody></table><p style="font-size:9pt;color:#5a6f8e">Faltas em ${d.freq.length} chamada(s) lançada(s). A chamada é feita aqui na caderneta (ou na Gestão Escolar); as notas são lançadas na Gestão Escolar › Diário.</p>` : '<p style="font-size:10pt;color:#5a6f8e">Nenhum aluno desta turma no cadastro da Gestão Escolar deste aparelho.</p>'}`;
  }
  async function abaCaderneta() {
    const el = $('#aba-caderneta'), prof = $('#prof').value;
    if (!prof) { el.innerHTML = `<div class="vazio"><p>Comece preenchendo o seu perfil.</p><button class="b main" onclick="document.getElementById('meuPerfil').click()">👤 Preencher meu perfil</button></div>`; return; }
    const p = A.perfil(prof), doP = doProf();
    const ts = [...new Set(p.turmas.concat(doP.map(a => A.turmaLonga(a.turma))))].sort((x, y) => A.TURMAS.indexOf(x) - A.TURMAS.indexOf(y));
    const ds = [...new Set(p.disciplinas.concat(doP.map(a => a.disciplina)))].filter(Boolean).sort();
    if (!ts.length || !ds.length) { el.innerHTML = `<div class="vazio"><p>Para abrir a caderneta, informe no seu perfil as turmas e as disciplinas (ou registre uma aula no Diário).</p><button class="b main" onclick="document.getElementById('meuPerfil').click()">👤 Meu perfil</button></div>`; return; }
    if (!cad.turma && !cad.disc) { try { const u = JSON.parse(localStorage.getItem('sei-ultimo-reg') || '{}'); cad.turma = u.turma || ''; cad.disc = u.disc || ''; } catch (e) {} }
    if (!ts.includes(cad.turma)) cad.turma = ts[0]; if (!ds.includes(cad.disc)) cad.disc = ds[0];
    const anos = [...new Set([String(new Date().getFullYear())].concat(doP.map(a => (a.data || '').slice(0, 4)).filter(Boolean)))].sort().reverse();
    const d = await dadosCaderneta(prof);
    el.innerHTML = `<div class="cad-sel no-print"><select id="cadT" aria-label="Turma">${ts.map(t => `<option ${t === cad.turma ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select id="cadD" aria-label="Disciplina">${ds.map(t => `<option ${t === cad.disc ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><select id="cadA" aria-label="Ano">${anos.map(t => `<option ${t === cad.ano ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="dtopo no-print"><button class="b" onclick="print()">🖨 Imprimir</button><button class="b" id="cadPdf">⬇ PDF</button><button class="b" id="cadWord">⬇ Word</button><a class="b" href="escola.html#diario">📊 Lançar notas</a></div>
      ${htmlChamada(d)}
      <div class="cad-folha">${htmlCaderneta(d, false)}</div>`;
    $('#cadT').onchange = e => { cad.turma = e.target.value; abaCaderneta(); }; $('#cadD').onchange = e => { cad.disc = e.target.value; abaCaderneta(); }; $('#cadA').onchange = e => { cad.ano = e.target.value; abaCaderneta(); };
    if ($('#chData')) { $('#chData').onchange = e => { chData = e.target.value; abaCaderneta(); }; $('#chSalvar').onclick = () => salvarChamada(d); }
    const nome = `Caderneta ${cad.disc} - ${A.turmaCurta(cad.turma)} - ${cad.ano}`;
    const folha = () => window.seiFolha ? window.seiFolha.compor({ estilo: 'folha', titulo: 'Caderneta digital', curto: nome, placa: { grande: cad.ano, linhas: ['CADERNETA', 'DIGITAL'] },
      campos: [['Professor(a)', prof], ['Disciplina', cad.disc], ['Turma', A.turmaCurta(cad.turma)], ['Ano letivo', cad.ano]], selo: ['COD. INEP', '15590798'], rodape: ['Coordenação Pedagógica', 'Sistema de Ensino Incentivo'], num: 'SEI' }) : Promise.resolve(null);
    const gerar = async tipo => { const F = await folha(), h = (F && F.cab ? `<img class="folha-cab" src="${F.cab}" alt="">` : '') + htmlCaderneta(d, true); if (tipo === 'pdf') await window.seiBaixar.pdf(h, nome, F || undefined); else await window.seiBaixar.word(h, nome, '', F || undefined); };
    $('#cadPdf').onclick = () => gerar('pdf'); $('#cadWord').onclick = () => gerar('word');
  }
  async function abaPainel(l) {
    const el = $('#aba-painel');
    if (!l.length) { el.innerHTML = vazio(); return; }
    const conta = (arr, f) => { const m = new Map(); arr.forEach(x => [].concat(f(x)).forEach(k => k && m.set(k, (m.get(k) || 0) + 1))); return [...m].sort((a, b) => b[1] - a[1]); };
    const habs = new Set(l.flatMap(a => a.habilidades || []));
    const porDisc = conta(l, a => a.disciplina), porTurma = conta(l, a => a.etapa + ' · ' + a.turma), porCont = conta(l, a => (a.conteudo || '').trim()).slice(0, 8);
    // aulas ao longo do tempo
    let serie;
    if (per === 'ano' || per === 'tudo') { const m = conta(l, a => a.data.slice(0, 7)); serie = (per === 'ano' ? MESES.map((n, i) => [ref.getFullYear() + '-' + String(i + 1).padStart(2, '0'), n.slice(0, 3)]) : [...new Set(l.map(a => a.data.slice(0, 7)))].sort().map(k => [k, MESES[+k.slice(5) - 1].slice(0, 3) + '/' + k.slice(2, 4)])).map(([k, n]) => [n, (m.find(x => x[0] === k) || [0, 0])[1]]); }
    else { const [i, f] = intervalo(); serie = []; for (let d = new Date(i + 'T12:00'); ymd(d) <= f; d.setDate(d.getDate() + 1)) { const k = ymd(d); serie.push([per === 'semana' ? ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()] : String(d.getDate()), l.filter(a => a.data === k).length]); } }
    el.innerHTML = `<div class="tiles"><div><b>${l.length}</b><span>aulas</span></div><div><b>${porDisc.length}</b><span>disciplinas</span></div><div><b>${porTurma.length}</b><span>turmas</span></div><div><b>${habs.size}</b><span>habilidades BNCC</span></div></div>
      <div class="graf"><h3>Aulas no período</h3>${colunas(serie)}</div>
      <div class="g2"><div class="graf"><h3>Por disciplina</h3>${barras(porDisc)}</div><div class="graf"><h3>Por turma</h3>${barras(porTurma)}</div></div>
      <div class="graf"><h3>Conteúdos mais trabalhados</h3>${barras(porCont)}</div>
      <div class="graf" id="cobertura"><h3>Cobertura da BNCC — onde focar</h3><p class="dica">Escolha a turma e a disciplina para ver as habilidades já trabalhadas e as que ainda faltam.</p>
        <div class="cob-sel"><select id="cobSel">${conta(doProf().filter(a => a.src), a => a.src + '|' + a.etapa + ' · ' + a.turma + ' · ' + a.disciplina).map(([k]) => `<option value="${esc(k.split('|')[0])}">${esc(k.split('|')[1])}</option>`).join('')}</select></div><div id="cobOut"></div></div>`;
    const cob = async () => {
      const src = $('#cobSel').value; const todasH = await A.habilidades(src);
      const feitas = new Map(); doProf().filter(a => a.src === src).forEach(a => (a.habilidades || []).forEach(h => feitas.set(h, (feitas.get(h) || 0) + 1)));
      if (!todasH.length) { $('#cobOut').innerHTML = '<p class="dica">A BNCC não traz habilidades específicas para esta disciplina/turma.</p>'; return; }
      const ok = todasH.filter(h => feitas.has(h.codigo)), falta = todasH.filter(h => !feitas.has(h.codigo)), pct = Math.round(ok.length / todasH.length * 100);
      const grupos = new Map(); falta.forEach(h => { const g = h.tema || 'Outras'; grupos.set(g, (grupos.get(g) || []).concat(h)); });
      $('#cobOut').innerHTML = `<div class="prog" role="img" aria-label="${pct}% das habilidades trabalhadas"><div style="width:${pct}%"></div></div>
        <p class="prog-t"><b>${ok.length}</b> de <b>${todasH.length}</b> habilidades trabalhadas (${pct}%) em todas as aulas salvas desta turma e disciplina.</p>
        <details ${falta.length ? 'open' : ''}><summary>⚠️ Ainda não trabalhadas (${falta.length}) — onde focar</summary>${[...grupos].map(([g, hs]) => `<h4>${esc(g)}</h4><ul>${hs.map(h => `<li><b>${h.codigo}</b> ${esc(h.texto)}</li>`).join('')}</ul>`).join('')}</details>
        <details><summary>✅ Já trabalhadas (${ok.length})</summary><ul>${ok.map(h => `<li><b>${h.codigo}</b> <span class="vezes">${feitas.get(h.codigo)}×</span> ${esc(h.texto)}</li>`).join('')}</ul></details>`;
    };
    $('#cobSel').onchange = cob; cob();
  }
  function barras(d) {
    if (!d.length) return '<p class="dica">Sem dados.</p>';
    const mx = Math.max(...d.map(x => x[1]));
    return `<div class="barras">${d.map(([n, v]) => `<div class="br" title="${esc(n)}: ${v} aula${v > 1 ? 's' : ''}"><span class="n">${esc(n)}</span><span class="t"><i style="width:${v / mx * 100}%"></i></span><b>${v}</b></div>`).join('')}</div>`;
  }
  function colunas(d) {
    const mx = Math.max(1, ...d.map(x => x[1]));
    return `<div class="cols" style="grid-template-columns:repeat(${d.length},1fr)">${d.map(([n, v]) => `<div class="cl" title="${esc(n)}: ${v} aula${v === 1 ? '' : 's'}"><span class="v">${v || ''}</span><i style="height:${v / mx * 100}%"></i><span class="n">${esc(n)}</span></div>`).join('')}</div>`;
  }
  function baixar(txt, nome, tipo) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: tipo })); a.download = nome.replace(/[\\/:*?"<>|]/g, '-'); document.body.append(a); a.click(); a.remove(); }

  document.addEventListener('click', async e => {
    const t = e.target;
    if (t.matches('.abas button')) { aba = t.dataset.aba; nav = { turma: null, disc: null }; desenhar(); }
    const pz = t.closest('[data-turma],[data-disc],[data-nav]');
    if (pz && !pz.matches('.abas button')) { if (pz.dataset.nav !== undefined) nav = { turma: null, disc: null }; else if (pz.dataset.turma !== undefined) nav = { turma: pz.dataset.turma, disc: null }; else nav.disc = pz.dataset.disc; abaAulas(); scrollTo(0, 0); }
    if (t.matches('.periodo button')) { per = t.dataset.p; ref = new Date(); desenhar(); }
    if (t.dataset.del && confirm('Excluir esta aula? Isso não pode ser desfeito.')) { await A.apagar(t.dataset.del); carregar(); }
    if (t.dataset.dup) { const a = await A.pegar(t.dataset.dup); const c = Object.assign(JSON.parse(JSON.stringify(a)), { id: A.novoId(), criada: Date.now(), data: A.hoje() }); await A.gravar(c); carregar(); }
  });
  document.addEventListener('change', async e => {
    if (e.target.dataset.diario) { const a = await A.pegar(e.target.dataset.diario); a.diario = e.target.value; await A.gravar(a); const x = todas.find(y => y.id === a.id); if (x) x.diario = a.diario; }
  });
  function resumoPerfil() {
    const n = $('#prof').value, p = n ? A.perfil(n) : null, el = $('#perfilRes'); if (!el) return;
    el.innerHTML = !n ? '' : (p.disciplinas.length || p.turmas.length ? `📚 <b>${esc(p.disciplinas.join(', ') || '—')}</b> · 🎒 <b>${esc(p.turmas.map(A.turmaCurta).join(', ') || '—')}</b>` : '⚠️ Complete o seu perfil com as disciplinas e as turmas (👤 Meu perfil).') + (p.doCadastro ? ' <small style="color:#2e7d32;font-weight:700">✓ do cadastro da escola</small>' : '');
  }
  function abrirPerfil(novo) {
    const n = novo ? '' : $('#prof').value, p = n ? A.perfil(n) : { disciplinas: [], turmas: [] };
    const extra = p.disciplinas.filter(x => !A.DISCS.includes(x));
    $('#pfNome').value = n; $('#pfOutra').value = extra.join(', ');
    $('#pfDiscs').innerHTML = A.DISCS.map(x => `<label><input type="checkbox" value="${esc(x)}" ${p.disciplinas.includes(x) ? 'checked' : ''}>${esc(x)}</label>`).join('');
    $('#pfTurmas').innerHTML = A.TURMAS.map(x => `<label><input type="checkbox" value="${esc(x)}" ${p.turmas.includes(x) ? 'checked' : ''}>${esc(A.turmaCurta(x))}</label>`).join('');
    $('#pfNome').dataset.antes = n; $('#dlgPerfil').showModal(); if (novo || !n) $('#pfNome').focus();
  }
  $('#meuPerfil').onclick = () => abrirPerfil(false);
  $('#pfNovo').onclick = () => abrirPerfil(true);
  $('#dlgPerfil').addEventListener('close', () => {
    if ($('#dlgPerfil').returnValue !== 'ok') return;
    const n = $('#pfNome').value.trim().replace(/\s+/g, ' '); if (!n) return;
    const marc = sel => [...document.querySelectorAll(sel + ' input:checked')].map(i => i.value);
    const discs = marc('#pfDiscs').concat($('#pfOutra').value.split(',').map(x => x.trim()).filter(Boolean));
    A.salvarPerfil(n, { disciplinas: [...new Set(discs)], turmas: marc('#pfTurmas') }); nav = { turma: null, disc: null }; carregar();
  });
  $('#ant').onclick = () => mover(-1); $('#prox').onclick = () => mover(1);
  $('#prof').onchange = () => { A.definirProfessor($('#prof').value); nav = { turma: null, disc: null }; opcoes(); desenhar(); };
  $('#fTurma').onchange = $('#fDisc').onchange = desenhar;
  $('#exp').onclick = async () => baixar(JSON.stringify({ tipo: 'sei-aulas', versao: 1, exportado: new Date().toISOString(), aulas: await A.todas() }), `aulas-sei-${A.hoje()}.json`, 'application/json');
  $('#imp').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (j.tipo !== 'sei-aulas') throw 0; for (const a of j.aulas) { await A.gravar(a); A.definirProfessor(a.professor); } alert(j.aulas.length + ' aulas importadas.'); carregar(); }
    catch (err) { alert('Este arquivo não é uma cópia de aulas da Biblioteca SEI.'); }
  };
  try { window.seiDados && window.seiDados.ouvir(ev => { if (ev && (ev.col === 'pessoas' || ev.tipo === 'usuario')) carregar(); }); } catch (e) {}
  document.addEventListener('sei-nuvem', () => carregar());
  carregar();
})();
