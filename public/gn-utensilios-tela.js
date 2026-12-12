/* ── Aba Utensílios: a tela da quebra ──────────────────────────────────────────────────
   "Quando vai colocar que o item foi quebrado aparece essa informação de tipo de
    manutenção. Tinha que ser algo mais intuitivo, indicando o motivo da quebra. E o novo
    não indica se é nova entrada, se é uma quebra." (dono, 12/12/2026)

   Medido antes de mexer (30 dias, rede toda): 81 lançamentos de quebra, 143 peças, e 29
   deles (36%) nunca baixaram o saldo — a pergunta "quantas a loja tem em bom estado" vinha
   num prompt() que a pessoa cancelava. Contato e prioridade: 2 e 0 usos. "Faltando": 3.

   Opção escolhida pelo dono (A):
   • três portas com nome: 💥 Quebrou ou sumiu / 📦 Chegou peça / 📋 Contar;
   • a quebra pede peça, quantas e o MOTIVO (botões), e só registra com os três;
   • peça que ainda não está no controle pergunta as boas NO PRÓPRIO formulário, não num
     prompt() — então registrar já desconta, sem passo escondido;
   • na lista, a quebra é uma linha curta ("3 × Copo · Caiu no salão · saldo 37"), sem
     tipo de manutenção, prioridade, contato nem status.

   O registro continua o MESMO item de antes (state.manutencao, tipo 'Utensílio / Louça',
   situacao 'Quebrou'), então o app de Manutenção, o resumo de quebras e o Painel seguem
   contando igual. O que entra de novo é só `motivo` (e `motivo_obs` quando é "Outro").
   "Sumiu" também é situacao 'Quebrou': é perda, desconta do saldo e entra na conta das
   quebras — só o motivo diz que sumiu.

   Este arquivo só monta HTML e responde perguntas; quem grava é o Check-list (as funções
   _utensNovo*). Fica separado pra a prévia usar exatamente o mesmo desenho.            */
(function () {
  'use strict';

  var MOTIVOS = ['Caiu no salão', 'Quebrou na lavagem', 'Cliente quebrou', 'Trincado ou lascado', 'Sumiu', 'Outro'];
  var MOTIVO_OUTRO = 'Outro';
  var SETORES = ['Salão', 'Cozinha', 'Copa/Bar', 'Estoque', 'Externo'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function num(v) { var n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : NaN; }
  function qtdOk(v) { var n = num(v); return n > 0 && Math.floor(n) === n; }
  function motivoValido(m) { return MOTIVOS.indexOf(m) >= 0; }

  // O que falta pra registrar. `pecaNova` = a peça ainda não está no controle desta loja
  // (aí as boas que sobraram são obrigatórias: é o que faz o desconto acontecer na hora).
  function falta(r, pecaNova) {
    if (!r) return '';
    var f = [];
    if (!String(r.nome || '').trim()) f.push('qual é a peça');
    if (!qtdOk(r.qtd)) f.push('quantas');
    if (!motivoValido(r.motivo)) f.push('o motivo');
    else if (r.motivo === MOTIVO_OUTRO && !String(r.motivo_obs || '').trim()) f.push('o que aconteceu');
    if (pecaNova && String(r.nome || '').trim()) {
      var b = num(r.inicial);
      if (!(b >= 0) || Math.floor(b) !== b) f.push('quantas boas a loja tem');
    }
    return f.length ? 'Falta dizer ' + f.join(', ').replace(/, ([^,]*)$/, ' e $1') + '.' : '';
  }

  // Texto do motivo pra listas e pro app de Manutenção: "Outro: caiu da prateleira".
  function motivoTexto(m) {
    if (!m || !m.motivo) return '';
    if (m.motivo === MOTIVO_OUTRO && String(m.motivo_obs || '').trim()) return 'Outro: ' + String(m.motivo_obs).trim();
    return m.motivo;
  }

  // ── As três portas ──────────────────────────────────────────────────────────────────
  // o.ativo: 'quebra' | 'entrada' | 'contar' — o botão do formulário que está aberto fica
  // MARCADO (cheio na cor dele, borda forte, ✓ no fim) até salvar ou cancelar. "Cliquei, fui
  // pra quebra, mas o botão não fica marcado" (12/12/2026): sem isso não dá pra saber, olhando
  // os três, em qual se está. aria-pressed diz o mesmo pra leitor de tela.
  function botoesHtml(o) {
    o = o || {};
    var chegou = o.entradaLiberada !== false;
    var ativo = o.ativo || '';
    var marca = function (k) { return ativo === k ? ' ✓' : ''; };
    var pres = function (k) { return ' aria-pressed="' + (ativo === k ? 'true' : 'false') + '"'; };
    var qAtivo = ativo === 'quebra';
    var estQuebra = qAtivo
      ? 'border:2.5px solid #B91C1C;background:#DC2626;color:#fff;box-shadow:0 2px 8px rgba(220,38,38,.35)'
      : 'border:1.5px solid #DC2626;background:rgba(220,38,38,.12);color:var(--txt-red,#B91C1C)';
    var estSec = function (k, cor) {
      return ativo === k
        ? 'border:2.5px solid ' + cor + ';background:' + cor + ';color:#fff;box-shadow:0 2px 8px rgba(0,0,0,.18)'
        : (ativo ? 'opacity:.75' : '');
    };
    return '<div class="utens-portas" style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">' +
      '<button type="button" id="utens-btn-quebra" class="utens-porta-quebra' + (qAtivo ? ' utens-porta-ativa' : '') + '"' + pres('quebra') + ' onclick="addUtensilio()" ' +
        'style="width:100%;padding:13px 12px;border-radius:12px;' + estQuebra + ';' + (ativo && !qAtivo ? 'opacity:.75;' : '') + 'font:inherit;font-size:15px;font-weight:800;cursor:pointer">' +
        '💥 Quebrou ou sumiu' + marca('quebra') + '</button>' +
      '<div style="display:grid;grid-template-columns:' + (chegou ? '1fr 1fr' : '1fr') + ';gap:8px">' +
        '<button type="button" id="utens-btn-entrada" class="btn-secondary' + (ativo === 'entrada' ? ' utens-porta-ativa' : '') + '"' + pres('entrada') + ' onclick="abrirEntradaUtensilio()" style="padding:11px 8px;font-size:13px;font-weight:700;' + estSec('entrada', '#1D4ED8') + ';' + (chegou ? '' : 'display:none') + '">📦 Chegou peça' + marca('entrada') + '</button>' +
        '<button type="button" id="utens-btn-contar" class="btn-secondary' + (ativo === 'contar' ? ' utens-porta-ativa' : '') + '"' + pres('contar') + ' onclick="abrirContagemUtensilio()" style="padding:11px 8px;font-size:13px;font-weight:700;' + estSec('contar', '#047857') + '">📋 Contar' + marca('contar') + '</button>' +
      '</div>' +
    '</div>';
  }

  // ── Formulário da quebra ──────────────────────────────────────────────────────────────
  // info: { nomes:[], catDica:'', pecaNova:bool, saldoAtual:number|null, bloqueio:'' }
  // Digitar não redesenha (o teclado do celular fecharia): os pedaços que mudam têm id e
  // o Check-list atualiza só eles (atualizarForm).
  function chipHtml(m, sel) {
    var on = m === sel;
    return '<button type="button" class="utens-motivo' + (on ? ' sel' : '') + '" data-motivo="' + esc(m) + '" aria-pressed="' + on + '" ' +
      'onclick="_utensNovoSet(\'motivo\',this.dataset.motivo)" ' +
      'style="font:inherit;font-size:13px;font-weight:700;padding:9px 12px;border-radius:999px;cursor:pointer;' + chipEstilo(on) + '">' + esc(m) + '</button>';
  }
  function chipEstilo(on) {
    return on ? 'border:1.5px solid #DC2626;background:#DC2626;color:#fff;'
              : 'border:1px solid var(--b2,rgba(0,0,0,.15));background:var(--s2,#fff);color:var(--t1,#1A1D23);';
  }
  function formHtml(r, info) {
    if (!r) return '';
    info = info || {};
    var nomes = info.nomes || [];
    var q = qtdOk(r.qtd) ? num(r.qtd) : 0;
    var f = falta(r, info.pecaNova);
    var outro = r.motivo === MOTIVO_OUTRO;
    return '<div class="card p-3" id="utens-form-quebra" style="border:1.5px solid #DC2626;background:rgba(220,38,38,.05);margin-bottom:8px;">' +
      '<div style="font-size:14px;font-weight:800;color:var(--txt-red,#B91C1C);margin-bottom:2px;">💥 Registrar quebra ou perda</div>' +
      '<div style="font-size:11px;color:var(--t2);line-height:1.45;margin-bottom:10px;">Desconta do saldo da peça e avisa a manutenção pra repor.</div>' +
      '<div style="display:flex;flex-direction:column;gap:10px;">' +
        '<div><label class="field-label">Qual a peça *</label>' +
          '<input type="text" id="utens-novo-nome" autocomplete="off" style="font-size:14px;"' + (nomes.length ? ' list="utens-nomes"' : '') +
            ' placeholder="Copo de chopp, prato fundo, garfo" value="' + esc(r.nome || '') + '" oninput="_utensNovoSet(\'nome\',this.value)">' +
          '<div id="utens-novo-cat" style="font-size:10.5px;color:var(--txt-amber);margin-top:3px;line-height:1.35;">' + esc(info.catDica || '') + '</div>' +
          (nomes.length ? '<datalist id="utens-nomes">' + nomes.map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('') + '</datalist>' : '') +
        '</div>' +
        '<div><label class="field-label">Quantas *</label>' +
          '<div style="display:flex;align-items:center;gap:8px;">' +
            '<button type="button" class="btn-secondary" aria-label="Menos uma" onclick="_utensNovoPasso(-1)" style="width:48px;height:44px;font-size:20px;padding:0">−</button>' +
            '<input type="number" id="utens-novo-qtd" min="1" step="1" inputmode="numeric" style="font-size:18px;font-weight:800;text-align:center;width:80px" placeholder="1"' +
              ' value="' + esc(r.qtd || '') + '" oninput="_utensNovoSet(\'qtd\',this.value)">' +
            '<button type="button" class="btn-secondary" aria-label="Mais uma" onclick="_utensNovoPasso(1)" style="width:48px;height:44px;font-size:20px;padding:0">+</button>' +
          '</div></div>' +
        '<div><label class="field-label">Por quê *</label>' +
          '<div id="utens-novo-motivos" style="display:flex;flex-wrap:wrap;gap:6px;">' + MOTIVOS.map(function (m) { return chipHtml(m, r.motivo); }).join('') + '</div>' +
          '<input type="text" id="utens-novo-obs" maxlength="120" autocomplete="off" style="font-size:13px;margin-top:6px;' + (outro ? '' : 'display:none') + '"' +
            ' placeholder="Conte em poucas palavras o que aconteceu" value="' + esc(r.motivo_obs || '') + '" oninput="_utensNovoSet(\'motivo_obs\',this.value)">' +
        '</div>' +
        '<div id="utens-novo-boas" style="' + (info.pecaNova ? '' : 'display:none') + '">' +
          '<label class="field-label">Quantas boas a loja tem agora *</label>' +
          '<input type="number" id="utens-novo-inicial" min="0" step="1" inputmode="numeric" style="font-size:14px;" placeholder="Sem contar as quebradas"' +
            ' value="' + esc(r.inicial == null ? '' : r.inicial) + '" oninput="_utensNovoSet(\'inicial\',this.value)">' +
          '<div style="font-size:10.5px;color:var(--t3);margin-top:3px;line-height:1.35;">Primeira vez dessa peça aqui: conte as que estão boas, sem as quebradas. É isso que começa o controle.</div>' +
        '</div>' +
        '<div><label class="field-label">Onde</label>' +
          '<select id="utens-novo-setor" onchange="_utensNovoSet(\'setor\',this.value)">' +
            SETORES.map(function (s) { return '<option value="' + s + '"' + (r.setor === s ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
          '</select></div>' +
        '<div id="utens-novo-dica" style="font-size:11.5px;color:var(--txt-amber);font-weight:700;min-height:14px;line-height:1.35;">' + esc(f) + '</div>' +
        '<div style="display:flex;gap:7px;">' +
          '<button class="btn-primary" id="utens-novo-ok" style="flex:1;font-size:14px;padding:11px;' + (f ? 'opacity:.45' : '') + '"' + (f ? ' disabled' : '') +
            ' onclick="_utensNovoRegistrar()">' + esc(textoBotao(q)) + '</button>' +
          '<button class="btn-secondary" style="font-size:13px;padding:11px 14px;" onclick="_utensNovoCancelar()">Cancelar</button>' +
        '</div>' +
        '<div style="font-size:10.5px;color:var(--t3);line-height:1.4">Foto, se quiser: depois de registrar, no cartão da quebra.</div>' +
      '</div>' +
    '</div>';
  }
  function textoBotao(q) { return q > 0 ? 'Registrar quebra de ' + q : 'Registrar quebra'; }

  // Atualiza só o que muda com a digitação/toque, sem redesenhar o formulário.
  function atualizarForm(doc, r, info) {
    if (!doc || !r) return;
    info = info || {};
    var f = falta(r, info.pecaNova);
    var b = doc.getElementById('utens-novo-ok');
    if (b) { b.disabled = !!f; b.style.opacity = f ? '.45' : '1'; b.textContent = textoBotao(qtdOk(r.qtd) ? num(r.qtd) : 0); }
    var d = doc.getElementById('utens-novo-dica'); if (d) d.textContent = f;
    var boas = doc.getElementById('utens-novo-boas'); if (boas) boas.style.display = info.pecaNova ? '' : 'none';
    var obs = doc.getElementById('utens-novo-obs'); if (obs) obs.style.display = r.motivo === MOTIVO_OUTRO ? '' : 'none';
    var cat = doc.getElementById('utens-novo-cat'); if (cat && info.catDica != null) cat.textContent = info.catDica;
    var box = doc.getElementById('utens-novo-motivos');
    if (box) Array.prototype.forEach.call(box.querySelectorAll('.utens-motivo'), function (el) {
      var on = el.getAttribute('data-motivo') === r.motivo;
      el.classList.toggle('sel', on); el.setAttribute('aria-pressed', String(on));
      el.style.cssText = 'font:inherit;font-size:13px;font-weight:700;padding:9px 12px;border-radius:999px;cursor:pointer;' + chipEstilo(on);
    });
  }

  // ── Cartão curto da quebra na lista ───────────────────────────────────────────────────
  // info: { saldo: {nome,qtd}|null, quando:'12/12 17:31' }
  function cartaoHtml(m, info) {
    info = info || {};
    var q = num(m.qtd) > 0 ? num(m.qtd) : 0;
    var falt = m.situacao === 'Faltando';
    var icone = falt ? '📦' : (m.motivo === 'Sumiu' ? '🔍' : '💥');
    var mot = falt ? 'Faltando' : (motivoTexto(m) || 'Quebrou');
    var partes = [mot, m.setor || ''];
    if (info.quando) partes.push(info.quando);
    var status = m.status === 'Em andamento'
      ? '<span style="font-size:10.5px;padding:3px 9px;border-radius:99px;font-weight:700;background:var(--yellow-dim);color:var(--t1);white-space:nowrap">🔄 Repondo</span>'
      : '<span style="font-size:10.5px;padding:3px 9px;border-radius:99px;font-weight:700;background:var(--red-dim);color:var(--t1);white-space:nowrap">⏳ Aguarda reposição</span>';
    var saldoLinha;
    if (m.saldo_aplicado) {
      saldoLinha = '<div style="font-size:11px;color:var(--txt-green,#047857);font-weight:700">✅ Descontado do saldo' + (info.saldo ? ' · agora tem <b>' + esc(info.saldo.qtd) + '</b>' : '') + '</div>';
    } else if (falt) {
      saldoLinha = '<div style="font-size:11px;color:var(--t3)">Falta não mexe no saldo.</div>';
    } else {
      saldoLinha = '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:11px;color:var(--txt-amber);font-weight:700">⚠️ Ainda não descontado do saldo' +
        '<button class="btn-secondary" style="font-size:11px;padding:6px 10px" onclick="lancarUtensilioNoControle(' + m.id + ')">📦 Descontar agora</button></div>';
    }
    return '<div class="card p-3 utens-cartao" data-id="' + esc(m.id) + '" style="display:flex;flex-direction:column;gap:6px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
        '<div style="min-width:0">' +
          '<div style="font-size:14.5px;font-weight:800;color:var(--t1);line-height:1.3">' + icone + ' ' + (q ? q + ' × ' : '') + esc(m.descricao || '') + '</div>' +
          '<div style="font-size:11.5px;color:var(--t2);margin-top:2px;line-height:1.35">' + esc(partes.filter(Boolean).join(' · ')) + '</div>' +
        '</div>' + status +
      '</div>' +
      saldoLinha +
      '<div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap;">' +
        (m.fotoBase64 ? '<img src="' + esc(m.fotoBase64) + '" class="foto-thumb" style="width:44px;height:44px;object-fit:cover;border-radius:8px">' : '') +
        '<label class="btn-secondary" style="font-size:11.5px;padding:7px 10px;cursor:pointer;margin:0">📷 ' + (m.fotoBase64 ? 'Trocar foto' : 'Pôr foto') +
          '<input type="file" accept="image/*" capture="environment" style="display:none" onchange="handleFotoManut(' + m.id + ',this)"></label>' +
        '<button class="btn-ok" style="font-size:11.5px;padding:7px 10px;margin-left:auto" onclick="marcarResolvidoLoja(' + m.id + ')">✅ Resolver</button>' +
      '</div>' +
    '</div>';
  }

  window.gnUtensTela = {
    MOTIVOS: MOTIVOS, MOTIVO_OUTRO: MOTIVO_OUTRO, SETORES: SETORES,
    falta: falta, motivoValido: motivoValido, motivoTexto: motivoTexto,
    botoesHtml: botoesHtml, formHtml: formHtml, atualizarForm: atualizarForm, cartaoHtml: cartaoHtml
  };
})();
