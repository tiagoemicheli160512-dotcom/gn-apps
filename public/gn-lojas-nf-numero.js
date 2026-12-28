/* ── Lojas › Entradas: corrigir o NÚMERO de uma nota já lançada ──────────────────────────
   Pedido do Tiago (28/12/2026): "Não seria melhor já criar o botão". Caso real: Caxias lançou o
   aipim da nota 480 como "SEM NOTA" (100 kg + 170 kg) e a trava de 31/12 cobraria a 480. O app só
   corrigia o nome do item; pra trocar o número era preciso apagar (×) e lançar tudo de novo.

   Muda SÓ o campo `nf` das entradas marcadas. Quantidade, custo, data, vencimento, semana (o
   bucket de entradasAll) e estoque (estIniAll) não são tocados.
     • Lançamentos diferentes no mesmo grupo (é comum em "SEM NOTA"): a pessoa marca quais são da
       nota; nada vem marcado. Um lançamento só: já vem marcado.
     • Número vazio, sem algarismo ("SEM NOTA") ou comprido como a chave de acesso: não salva.
     • Número que a loja já lançou: pergunta. Se o mesmo item com a mesma quantidade já está nessa
       nota, só com a senha do mestre — a mesma regra de lançar nota repetida.
     • Pede nome e senha da gestão, como o × e o ✏️ do nome.
     • Quem mudou, de qual pra qual e quando: `nfHist` no próprio lançamento + gn_chk_auditoria
       (CORRIGIR_NUMERO_NF).
   Dois aparelhos: a junção por id dava sempre a versão local, e um celular desatualizado
   devolveria o número velho. Vale a correção mais nova: _mergeEntradasPorId (gn-lojas.html).
   Maglia fica de fora (não citada). Teste: tests/e2e/e2e_lojas_corrigir_numero_nf.js. */
(function () {
  'use strict';
  if (window.gnNfNumero) return;
  var MODAL = 'modalNfNumero';
  var atual = null;   // { ids, de: {id: nf} } do que a janela está mostrando

  function rs(v) { return 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(v) { return (parseFloat(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 }); }
  function valor(e) { return (parseFloat(e.qtd) || 0) * (parseFloat(e.custoUnit) || 0); }
  function temNumero(nf) { return /\d/.test(String(nf || '')); }
  function nfDe(e) { return String((e && e.nf) || 'S/N'); }
  function el(i) { return document.getElementById(i); }

  // Acha os lançamentos desta loja pelo id, em qualquer semana.
  function achar(ids) {
    var quero = {}, out = [];
    ids.forEach(function (i) { quero[String(i)] = true; });
    Object.keys(entradasAll).forEach(function (k) {
      if (k.split('|')[0] !== loja) return;
      (entradasAll[k] || []).forEach(function (e) { if (e && quero[String(e.id)]) out.push({ k: k, e: e }); });
    });
    return out;
  }

  // '' = pode salvar; senão, o que dizer pra pessoa.
  function problema(novo) {
    var t = String(novo || '').trim();
    if (!t) return 'Digite o número da nota.';
    if (!temNumero(t)) return 'Digite o número que está impresso na nota.';
    var maior = Math.max.apply(null, t.split(/[^0-9]+/).map(function (x) { return x.length; }));
    if (maior > 12 || t.replace(/\D/g, '').length > 30) return 'Esse número é comprido demais. Use o número da nota, não a chave de acesso.';
    return '';
  }

  // Onde este número já está lançado nesta loja, sem contar o que está sendo corrigido.
  function jaLancado(novo, ids) {
    return _lancamentosDaNota(novo, '').map(function (l) {
      var itens = l.itens.filter(function (e) { return ids.indexOf(String(e.id)) < 0; });
      return Object.assign({}, l, { itens: itens, valor: itens.reduce(function (s, e) { return s + valor(e); }, 0) });
    }).filter(function (l) { return l.itens.length; });
  }

  function botao(itens) {
    if (!itens || !itens.length || loja === 'MAGLIA') return '';
    var sem = !temNumero(itens[0].nf);
    return '<button type="button" class="nf-num-btn" onclick="gnNfNumero.abrir(\'' + itens.map(function (e) { return e.id; }).join(',') + '\')" ' +
      'style="margin-top:6px;background:' + (sem ? '#E8580A' : 'none') + ';border:1px solid ' + (sem ? '#E8580A' : 'var(--t4)') + ';border-radius:9px;color:' + (sem ? '#fff' : 'var(--t2)') +
      ';font-size:12px;font-weight:800;padding:8px 12px;min-height:36px;cursor:pointer;font-family:inherit">✏️ ' + (sem ? 'Colocar o número da nota' : 'Corrigir número') + '</button>';
  }
  // "Número corrigido: SEM NOTA → 480 · Renata, 28/12" — a última correção do grupo.
  function historico(itens) {
    var h = (itens || []).map(function (e) { return e.nfHist && e.nfHist[e.nfHist.length - 1]; }).filter(Boolean)
      .sort(function (a, b) { return String(b.em).localeCompare(String(a.em)); })[0];
    if (!h) return '';
    var d = new Date(h.em), dia = isNaN(d) ? '' : ', ' + _ddmm(wkKey(d));
    return '<div class="nf-num-hist" style="font-size:10.5px;color:var(--t3);margin-top:2px">✏️ Número corrigido: ' + escapeHtml(h.de) + ' → ' + escapeHtml(h.para) + ' · ' + escapeHtml(h.por || '—') + dia + '</div>';
  }

  function fechar() { var m = el(MODAL); if (m) m.remove(); atual = null; }
  function marcados() { return [].map.call(document.querySelectorAll('#' + MODAL + ' .nfn-item:checked'), function (c) { return c.value; }); }
  function erro(t) { var x = el('nfnErro'); if (x) x.textContent = t ? '⚠️ ' + t : ''; }
  function somar() {
    var ids = marcados(), t = achar(ids).reduce(function (s, x) { return s + valor(x.e); }, 0), x = el('nfnTotal');
    if (x) x.textContent = ids.length ? 'Marcado: ' + ids.length + (ids.length > 1 ? ' itens' : ' item') + ' · ' + rs(t) : 'Nenhum item marcado';
  }

  function abrir(lista) {
    var achados = achar(String(lista).split(','));
    if (!achados.length) { showToast('⚠️ Lançamento não encontrado. Recarregue e tente de novo.'); return; }
    fechar();
    atual = { de: {} };
    achados.forEach(function (x) { atual.de[x.e.id] = nfDe(x.e); });
    var lotes = {};
    achados.forEach(function (x) { var s = _lancamentoSeg(x.e); lotes[s == null ? x.e.id : s] = true; });
    var varios = Object.keys(lotes).length > 1, e0 = achados[0].e;
    var m = document.createElement('div');
    m.id = MODAL;
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:10001;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box';
    m.innerHTML = '<div role="dialog" aria-label="Número da nota" style="background:var(--s1);border-radius:18px;padding:18px 16px;max-width:400px;width:100%;max-height:92vh;overflow-y:auto;box-sizing:border-box;box-shadow:0 10px 30px rgba(0,0,0,.35)">' +
      '<div style="font-size:16px;font-weight:800;color:var(--t1)">✏️ Número da nota</div>' +
      '<div style="font-size:12.5px;color:var(--t2);margin:4px 0 12px;line-height:1.45">' + escapeHtml((e0.fornecedor || 'SEM FORNECEDOR').trim().toUpperCase()) + ' · hoje está <b>' + escapeHtml(nfDe(e0)) + '</b></div>' +
      '<div style="font-size:12px;font-weight:800;color:var(--t1);margin-bottom:6px">' + (varios ? 'Marque os itens que são desta nota' : 'Itens desta nota') + '</div>' +
      achados.map(function (x) {
        return '<label style="display:flex;align-items:center;gap:10px;background:var(--s2);border:1px solid var(--b2);border-radius:12px;padding:10px 12px;margin-bottom:6px;cursor:pointer">' +
          '<input type="checkbox" class="nfn-item" value="' + escapeHtml(String(x.e.id)) + '"' + (varios ? '' : ' checked') + ' style="width:22px;height:22px;flex-shrink:0;accent-color:#E8580A">' +
          '<span style="flex:1;min-width:0"><b style="display:block;font-size:13px;color:var(--t1)">' + escapeHtml(x.e.insumo) + '</b>' +
          '<span style="font-size:12px;color:var(--t2)">' + num(x.e.qtd) + ' × ' + rs(x.e.custoUnit) + (x.e.dataNF ? ' · data ' + _ddmm(x.e.dataNF) : '') + '</span></span>' +
          '<b style="font-size:12.5px;color:var(--txt-green);flex-shrink:0">' + rs(valor(x.e)) + '</b></label>';
      }).join('') +
      '<div id="nfnTotal" style="font-size:13px;font-weight:800;color:var(--t1);margin:8px 2px 12px"></div>' +
      '<label for="nfnNumero" style="font-size:12px;font-weight:800;color:var(--t1);display:block;margin-bottom:5px">Número certo, como está na nota</label>' +
      '<input id="nfnNumero" class="inp-full" type="text" inputmode="numeric" autocomplete="off" maxlength="40" placeholder="ex: 1234" value="' + (temNumero(e0.nf) ? escapeHtml(nfDe(e0)) : '') + '" style="font-size:18px;box-sizing:border-box">' +
      '<div id="nfnErro" role="alert" style="font-size:12px;font-weight:700;color:var(--txt-red);min-height:18px;margin:6px 2px"></div>' +
      '<div style="font-size:12px;color:var(--t2);line-height:1.45;margin-bottom:12px">Muda só o número. Quantidade, valor, data e estoque ficam iguais.</div>' +
      '<button type="button" id="nfnSalvar" style="width:100%;background:#047857;border:none;border-radius:12px;color:#fff;padding:13px;font-size:14px;font-weight:800;font-family:inherit;cursor:pointer">✅ Salvar número</button>' +
      '<button type="button" id="nfnCancelar" style="width:100%;background:none;border:1px solid var(--b2);border-radius:12px;color:var(--t2);padding:11px;font-size:13px;font-weight:700;font-family:inherit;cursor:pointer;margin-top:8px">Cancelar</button></div>';
    document.body.appendChild(m);
    m.addEventListener('change', function () { erro(''); somar(); });
    el('nfnNumero').addEventListener('input', function () { erro(''); });
    el('nfnSalvar').addEventListener('click', salvar);
    el('nfnCancelar').addEventListener('click', fechar);
    somar();
  }

  function salvar() {
    if (!atual) return;
    var ids = marcados(), novo = String(el('nfnNumero').value || '').trim(), de = atual.de;
    if (!ids.length) { erro('Marque pelo menos um item.'); return; }
    var p = problema(novo);
    if (p) { erro(p); return; }
    if (ids.every(function (i) { return String(de[i]).trim() === novo; })) { erro('A nota já está com esse número.'); return; }
    var lotes = jaLancado(novo, ids);
    var rep = achar(ids).filter(function (x) { return _nfItemJaNaNota(lotes, x.e.insumo, parseFloat(x.e.qtd) || 0); }).length;
    if (rep) {
      if (!confirm('⚠️ ' + rep + ' item(ns) já estão lançados na NF ' + novo + ':\n\n' + _textoLancamentosNF(lotes) +
        '\n\nSe for a mesma mercadoria, ela entrou duas vezes: apague a repetida no ×, em vez de trocar o número.\n\nSó dá pra continuar com a senha do MESTRE. Pedir a senha agora?')) return;
    } else if (lotes.length && !confirm('⚠️ A NF ' + novo + ' já está lançada nesta loja:\n\n' + _textoLancamentosNF(lotes) +
        '\n\nOK = estes itens são da mesma nota · Cancelar = voltar e conferir o número')) return;
    pedirSenhaMestre(function (u) { aplicar(ids, novo, de, u); },
      rep ? { soMestre: true, texto: 'Estes itens já estão lançados nessa nota. Só o mestre libera.' } : { texto: 'Número novo: ' + novo + '. Use o seu nome e a sua senha de gerente ou sub-gerente.' });
  }

  function aplicar(ids, novo, de, u) {
    var achados = achar(ids), por = (u && u.nome) || (usuarioAtual && usuarioAtual.nome) || '—';
    // Enquanto a senha era digitada a tela pode ter recebido a mudança de outro aparelho.
    if (achados.length !== ids.length || achados.some(function (x) { return nfDe(x.e) !== de[x.e.id]; })) {
      fechar(); render();
      showToast('⚠️ Esta nota mudou em outro aparelho. Nada foi alterado: confira e abra de novo.', 'err', 6000);
      return;
    }
    var em = new Date().toISOString(), mud = achados.filter(function (x) { return nfDe(x.e).trim() !== novo; });
    mud.forEach(function (x) {
      x.e.nfHist = (Array.isArray(x.e.nfHist) ? x.e.nfHist : []).concat({ de: nfDe(x.e), para: novo, por: por, em: em });
      x.e.nf = novo;
    });
    fechar();
    autoSave();
    render();
    showToast('✅ Número da nota agora é ' + novo + '.', undefined, 4000);
    _atualizarTravaNotaFiscal();
    sbRequest('gn_chk_auditoria', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ loja: loja, usuario: por, acao: 'CORRIGIR_NUMERO_NF',
      detalhes: { para: novo, fornecedor: mud[0].e.fornecedor || '', valor: Math.round(mud.reduce(function (s, x) { return s + valor(x.e); }, 0) * 100) / 100,
        itens: mud.map(function (x) { return { id: x.e.id, de: de[x.e.id], insumo: x.e.insumo, qtd: x.e.qtd, semana: x.k.split('|')[1] }; }),
        logado: usuarioAtual ? usuarioAtual.nome : null } }) }).catch(function () {});
    // O número antigo pode voltar a faltar: relê a lista depois que a correção chegar na nuvem.
    if (sbSyncTimer) { clearTimeout(sbSyncTimer); sbSyncTimer = null; }
    Promise.resolve(sbPush()).then(function () { return _carregarNfFaltando(true); }).then(function () { _atualizarTravaNotaFiscal(); }).catch(function () {});
  }

  window.gnNfNumero = { botao: botao, historico: historico, abrir: abrir, fechar: fechar, problema: problema };
})();
