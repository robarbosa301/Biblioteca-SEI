/* Nomes para pastas anuais: edição na plataforma, PDF (html2pdf) e Word editável (docx montado aqui). */
(function () {
  const $ = id => document.getElementById(id);
  const CHAVE = 'sei-pastas-anuais';
  const PADRAO = {
    ano: String(new Date().getMonth() >= 9 ? new Date().getFullYear() + 1 : new Date().getFullYear()),
    ver: 'c', cop: 1, lab: 'MATRÍCULA',
    tur: ['MATERNAL | EDUCAÇÃO INFANTIL', 'PRÉ I | EDUCAÇÃO INFANTIL', 'PRÉ II | EDUCAÇÃO INFANTIL',
      '1º ANO | ENSINO FUNDAMENTAL I', '2º ANO | ENSINO FUNDAMENTAL I', '3º ANO | ENSINO FUNDAMENTAL I', '4º ANO | ENSINO FUNDAMENTAL I', '5º ANO | ENSINO FUNDAMENTAL I',
      '6º ANO | ENSINO FUNDAMENTAL II', '7º ANO | ENSINO FUNDAMENTAL II', '8º ANO | ENSINO FUNDAMENTAL II', '9º ANO | ENSINO FUNDAMENTAL II',
      '1ª SÉRIE | ENSINO MÉDIO', '2ª SÉRIE | ENSINO MÉDIO', '3ª SÉRIE | ENSINO MÉDIO', 'PRÉ-VESTIBULAR | CURSO PREPARATÓRIO'].join('\n')
  };
  let E;
  try { E = Object.assign({}, PADRAO, JSON.parse(localStorage.getItem(CHAVE) || '{}')); } catch (e) { E = Object.assign({}, PADRAO); }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const msg = t => { $('paMsg').textContent = t || ''; };

  function lista() {
    const L = [];
    E.tur.split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
      const [n, s] = l.split('|').map(x => (x || '').trim());
      for (let i = 0; i < Math.max(1, Math.min(20, +E.cop || 1)); i++) L.push([n.toUpperCase(), (s || '').toUpperCase()]);
    });
    return L;
  }
  const tamNome = n => n.length > 16 ? 10.5 : n.length > 12 ? 12.5 : n.length > 9 ? 14 : 16; // mm

  function folhas() {
    const L = lista(); let h = '';
    for (let p = 0; p < L.length; p += 6) {
      h += '<div class="pg">';
      L.slice(p, p + 6).forEach(([n, s]) => {
        h += `<div class="fx"><div class="lab">${esc(E.lab.toUpperCase())}<i></i></div><div class="nm" style="font-size:${tamNome(n)}mm">${esc(n)}</div><div class="sg">${esc(s)}</div><div class="ano"><small>ANO LETIVO</small><b>${esc(E.ano)}</b></div></div>`;
      });
      h += '</div>';
    }
    return h || '<p style="padding:20px">Escreva pelo menos uma turma.</p>';
  }

  function desenhar() {
    const esc2 = $('paEsc');
    esc2.className = 'pa-escala' + (E.ver === 'pb' ? ' pb' : '');
    esc2.innerHTML = folhas();
    const larg = $('paPrev').clientWidth - 24, px = 297 * 96 / 25.4;
    const k = Math.min(1, larg / px);
    esc2.style.transform = `scale(${k})`;
    esc2.style.height = (esc2.scrollHeight * k) + 'px';
    esc2.style.width = px + 'px';
  }
  function salvar() { localStorage.setItem(CHAVE, JSON.stringify(E)); }

  function preencher() { $('paAno').value = E.ano; $('paVer').value = E.ver; $('paCop').value = E.cop; $('paLab').value = E.lab; $('paTur').value = E.tur; }
  [['paAno', 'ano'], ['paVer', 'ver'], ['paCop', 'cop'], ['paLab', 'lab'], ['paTur', 'tur']].forEach(([id, k]) => {
    $(id).addEventListener('input', () => { E[k] = $(id).value; salvar(); desenhar(); });
  });
  $('paPad').onclick = () => { if (!confirm('Voltar o texto e as turmas ao padrão?')) return; E = Object.assign({}, PADRAO); salvar(); preencher(); desenhar(); };
  $('paImp').onclick = () => window.print();
  window.addEventListener('resize', desenhar);
  const nomeArq = ext => `Nomes-pastas-anuais-${E.ano}${E.ver === 'pb' ? '-preto-e-branco' : ''}.${ext}`;
  function baixar(blob, arq) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = arq; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }
  const carregar = src => new Promise((ok, erro) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = erro; document.head.append(s); });

  /* ---------- PDF ---------- */
  $('paPdf').onclick = async () => {
    try {
      msg('Gerando o PDF…');
      if (!window.html2pdf) await carregar('assets/vendor/html2pdf.bundle.min.js');
      if (!window.html2canvas) await carregar('assets/vendor/html2canvas-1.4.1.min.js');
      await document.fonts.ready;
      const caixa = document.createElement('div');
      caixa.className = 'pa-pdf' + (E.ver === 'pb' ? ' pb' : '');
      caixa.style.cssText = 'position:fixed;left:-9999px;top:0;width:297mm;background:#fff';
      caixa.innerHTML = folhas(); document.body.append(caixa);
      await new Promise(r => setTimeout(r, 400));
      const pgs = [...caixa.querySelectorAll('.pg')];
      const doc = await html2pdf().set({ margin: 0, jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' } }).from('<div></div>').toPdf().get('pdf');
      for (let i = 0; i < pgs.length; i++) {
        const cv = await html2canvas(pgs[i], { scale: 3, useCORS: true, backgroundColor: '#ffffff' });
        const img = cv.toDataURL('image/jpeg', .93);
        if (i) doc.addPage('a4', 'landscape');
        doc.addImage(img, 'JPEG', 0, 0, 297, 210);
      }
      caixa.remove();
      baixar(doc.output('blob'), nomeArq('pdf'));
      msg('PDF pronto. Imprima em A4 deitado, tamanho real (100%).');
    } catch (e) { console.error(e); msg('Não foi possível gerar o PDF. Use o botão Imprimir e escolha "Salvar como PDF".'); }
  };

  /* ---------- Word (docx editável) ---------- */
  const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function run(t, o) {
    return `<w:r><w:rPr><w:rFonts w:ascii="${o.f}" w:hAnsi="${o.f}" w:cs="${o.f}"/>${o.b ? '<w:b/>' : ''}<w:color w:val="${o.c}"/>${o.sp ? `<w:spacing w:val="${o.sp}"/>` : ''}<w:sz w:val="${o.s}"/><w:szCs w:val="${o.s}"/></w:rPr><w:t xml:space="preserve">${xe(t)}</w:t></w:r>`;
  }
  const par = (runs, al, antes, depois) => `<w:p><w:pPr><w:spacing w:before="${antes || 0}" w:after="${depois || 0}" w:line="240" w:lineRule="auto"/>${al ? `<w:jc w:val="${al}"/>` : ''}</w:pPr>${runs}</w:p>`;
  function imgInline(rid, cx, cy, id) {
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Arte ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="arte.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }
  $('paDoc').onclick = async () => {
    try {
      msg('Gerando o Word…');
      const PB = E.ver === 'pb';
      const azul = PB ? '000000' : '0D2A7A', azul2 = PB ? '333333' : '1A56D6', cinza = PB ? '333333' : '5A6B8F';
      const fundoMeio = PB ? 'FFFFFF' : 'EEF4FF', fundoAno = PB ? 'FFFFFF' : 'F7C948', linha = PB ? '000000' : '0D2A7A';
      const W1 = 4876, W3 = 3175, W2 = 16838 - W1 - W3, ALT = 1925; // twips: 86 mm | resto | 56 mm ; 34,9 mm
      const bordaBase = `<w:bottom w:val="single" w:sz="18" w:space="0" w:color="${linha}"/>`;
      let linhas = '', id = 1;
      lista().forEach(([n, s]) => {
        const tn = Math.round(tamNome(n) / 16 * 40) * 2; // meia-pontos
        linhas += `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${ALT}" w:hRule="exact"/></w:trPr>
<w:tc><w:tcPr><w:tcW w:w="${W1}" w:type="dxa"/><w:tcBorders>${bordaBase}</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="${fundoMeio}"/><w:tcMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tcMar><w:vAlign w:val="top"/></w:tcPr>${par(imgInline('rIdArte', 3010000, 1221000, id++))}</w:tc>
<w:tc><w:tcPr><w:tcW w:w="${W2}" w:type="dxa"/><w:tcBorders>${bordaBase}</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="${fundoMeio}"/><w:tcMar><w:left w:w="230" w:type="dxa"/></w:tcMar><w:vAlign w:val="center"/></w:tcPr>
${par(run(E.lab.toUpperCase(), { f: 'Arial', b: 1, c: azul2, s: 18, sp: 60 }))}${par(run(n, { f: 'Arial Black', b: 1, c: azul, s: tn }))}${par(run(s, { f: 'Arial', b: 1, c: cinza, s: 15, sp: 36 }))}</w:tc>
<w:tc><w:tcPr><w:tcW w:w="${W3}" w:type="dxa"/><w:tcBorders>${bordaBase}</w:tcBorders><w:shd w:val="clear" w:color="auto" w:fill="${fundoAno}"/><w:vAlign w:val="center"/></w:tcPr>
${par(run('ANO LETIVO', { f: 'Arial', b: 1, c: azul, s: 16, sp: 40 }), 'center')}${par(run(E.ano, { f: 'Arial Black', b: 1, c: azul, s: 60 }), 'center')}</w:tc></w:tr>`;
      });
      const corpo = `<w:tbl><w:tblPr><w:tblW w:w="16838" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="${W1}"/><w:gridCol w:w="${W2}"/><w:gridCol w:w="${W3}"/></w:tblGrid>${linhas}</w:tbl>`;
      const docXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${corpo}<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr></w:p><w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
      const arte = await (await fetch(PB ? 'assets/secretaria/pasta-esq-pb.jpg' : 'assets/secretaria/pasta-esq.jpg')).arrayBuffer();
      const z = new JSZip();
      z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
      z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
      z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdArte" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/arte.jpg"/></Relationships>');
      z.file('word/document.xml', docXml);
      z.file('word/media/arte.jpg', arte);
      baixar(await z.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), nomeArq('docx'));
      msg('Word pronto. Os textos (turma, segmento e ano) podem ser editados direto no Word.');
    } catch (e) { console.error(e); msg('Não foi possível gerar o Word.'); }
  };

  preencher(); desenhar();
  document.fonts && document.fonts.ready.then(desenhar);
})();
