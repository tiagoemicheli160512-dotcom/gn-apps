/* ── Check-list › Equipe: "já trabalhou aqui?" ──────────────────────────────────────────
   Pedido do Tiago (28/12/2026). João Lucas (Boulevard) foi excluído e cadastrado de novo: virou
   funcionário novo no RH e perdeu admissão, férias e histórico. Ao cadastrar um nome parecido com
   o de alguém que saiu da escala da loja, pergunta se é a mesma pessoa.
   É só uma pergunta: não trava, e sem resposta, sem rede ou sem este arquivo o cadastro segue como
   sempre. Aqui mora a comparação (pura) e a janela; quem grava é o gn-checklist.html
   (_antigoVerificar / _antigoDevolver). Teste: tests/e2e/e2e_chk_antigo.js. */
(function () {
  'use strict';
  var SEMANAS = 26;        // até onde procura pra trás
  var DIAS_UM_NOME = 60;   // só o primeiro nome igual: vale se a exclusão for recente
  var MAX = 3;
  var LIGA = /^(D[AEO]S?|E|DI|DEL?)$/;
  var CARGO = /^(ESTOQUISTAS?|ESTOQUE|GAR[CO]+[NM]S?|GARCONETES?|CUMI[NM]S?|COZINHEIR[AO]|COZINHA|AJUDANTE|AUX|AUXILIAR|CAIXA|BAR|BARMAN|COPA|COPEIR[AO]|GERENTE|SUB|SUBGERENTE|ASG|LIMPEZA|DELIVERY|CHEFE|CHEF|HORISTA|SALAO|TRAINEE|RECEPCIONISTA|HOSTESS|CHURRASQUEIRO|FREELA|EXTRA|NOITE|DIA|APRENDIZ|JOVEM)$/;
  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  }
  function partes(n) {
    return norm(n).split(/[^A-Z]+/).filter(function (p) { return p && !LIGA.test(p) && !CARGO.test(p); });
  }
  // Uma letra de diferença (Emanuel × Emanoel), só em palavra de 5 letras ou mais.
  function igual(a, b) {
    if (a === b) return true;
    if (a.length < 5 || b.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0, fa = a.length, fb = b.length;
    while (i < fa && i < fb && a[i] === b[i]) i++;
    while (fa > i && fb > i && a[fa - 1] === b[fb - 1]) { fa--; fb--; }
    return fa - i <= 1 && fb - i <= 1;
  }
  // 2 = o nome mais curto cabe inteiro no mais comprido, com duas palavras ou mais; 1 = só o primeiro nome bate.
  function parecido(a, b) {
    var x = partes(a), y = partes(b);
    if (!x.length || !y.length || !igual(x[0], y[0])) return 0;
    var c = x.length <= y.length ? x : y, l = (c === x ? y : x).slice();
    for (var i = 0; i < c.length; i++) {
      var j = l.findIndex(function (p) { return igual(p, c[i]); });
      if (j < 0) return 0;
      l.splice(j, 1);
    }
    return c.length >= 2 ? 2 : 1;
  }
  var tem = function (f) { return !!(f && f.nome && String(f.nome).trim()); };
  /* Quem já esteve na escala da loja e hoje não está. `semana` = a semana aberta na tela (vale mais
     que a da nuvem); `vaga` = o cadastro que acabou de ser feito. Do mais recente pro mais antigo. */
  function procurar(allData, idx, semana, vaga, nome, agora) {
    var aqui = (semana && semana.funcs) || [], fora = {}, achados = [], saidas = {};
    aqui.forEach(function (f, i) {
      if (!tem(f)) return;
      // Os nomes que ESTE cadastro já teve também não são outra pessoa.
      (i === vaga ? [] : [f.nome]).concat(f._nomesAnteriores || []).forEach(function (n) { fora[norm(n)] = 1; });
    });
    var de = Math.max(0, idx - SEMANAS), k, wd;
    for (k = idx; k >= de; k--) {
      wd = k === idx ? semana : allData[String(k)];
      ((wd && wd.funcs) || []).forEach(function (f) {
        if (!f || !f._removidoNome) return;   // com nome também: a vaga de quem saiu é reaproveitada
        var n = norm(f._removidoNome);
        if (!saidas[n] || saidas[n].em < f._removidoEm) saidas[n] = { em: f._removidoEm, motivo: f._removidoMotivo || (saidas[n] || {}).motivo || '' };
      });
    }
    for (k = idx - 1; k >= de; k--) {
      wd = allData[String(k)];
      ((wd && wd.funcs) || []).forEach(function (f) {
        if (!tem(f)) return;
        var n = norm(f.nome), nomes = [n].concat((f._nomesAnteriores || []).map(norm));
        if (nomes.some(function (x) { return fora[x]; })) { nomes.forEach(function (x) { fora[x] = 1; }); return; }
        nomes.forEach(function (x) { fora[x] = 1; });   // vale a última vez que a pessoa apareceu
        if (f.arquivado) return;                          // contrato encerrado: voltar é admissão nova
        var g = parecido(nome, f.nome), s = saidas[n] || null;
        if (!g || (g === 1 && !(s && s.em && (agora - s.em) <= DIAS_UM_NOME * 864e5))) return;
        achados.push({ func: f, semana: k, saida: s, forca: g });
      });
    }
    return achados.sort(function (a, b) { return b.forca - a.forca || b.semana - a.semana; }).slice(0, MAX);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function br(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; }
  /* A janela. Devolve o achado escolhido, ou null = cadastro novo (também no Esc e no voltar do celular). */
  function perguntar(nome, achados, ultimoDia) {
    return new Promise(function (resolve) {
      if (document.getElementById('gn-antigo')) { resolve(null); return; }
      // Quem já passou pro próximo campo: o blur grava o que digitou antes de a janela cobrir.
      try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
      var mot = {}; (window.GN_EXCLUSAO_MOTIVOS || []).forEach(function (m) { mot[m.id] = m.rotulo; });
      var ov = document.createElement('div');
      ov.id = 'gn-antigo'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'gn-antigo-t');
      ov.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
      var bd = 'var(--b3,#C7CCD4)', mut = 'var(--t2,#3D4451)';
      ov.innerHTML = '<div style="background:var(--s2,#fff);color:var(--t1,#1A1D23);border-radius:14px;max-width:420px;width:100%;max-height:calc(100dvh - 32px);overflow:auto;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.35)">' +
        '<div id="gn-antigo-t" style="font-size:17px;font-weight:800;margin-bottom:6px">Já trabalhou nesta loja?</div>' +
        '<div style="font-size:14px;line-height:1.45;color:' + mut + '">Você cadastrou <b style="overflow-wrap:anywhere">' + esc(nome) + '</b>. ' + (achados.length > 1 ? 'Estes nomes são parecidos' : 'Este nome é parecido') + ' e já ' + (achados.length > 1 ? 'estiveram' : 'esteve') + ' na escala:</div>' +
        achados.map(function (a, i) {
          var f = a.func, s = a.saida;
          var l = [f.inicio_contrato ? 'Admissão: ' + br(f.inicio_contrato) : 'Sem data de admissão', f.setor || '', 'Na escala até ' + ultimoDia(a.semana)].filter(Boolean);
          return '<div data-antigo style="border:1px solid ' + bd + ';border-radius:12px;padding:12px;margin-top:12px">' +
            '<div style="font-size:15px;font-weight:800;overflow-wrap:anywhere">' + esc(f.nome) + '</div>' +
            '<div style="font-size:13px;line-height:1.5;color:' + mut + ';margin:3px 0 10px">' + l.map(esc).join('<br>') +
            (s ? '<br>Excluído da escala em ' + esc(new Date(s.em).toLocaleDateString('pt-BR')) + (s.motivo ? ' (' + esc(mot[s.motivo] || s.motivo) + ')' : '') : '') + '</div>' +
            '<button type="button" data-mesma="' + i + '" style="width:100%;padding:13px;border-radius:10px;border:0;background:#15803D;color:#fff;font-weight:800;font-size:15px;cursor:pointer">É a mesma pessoa</button></div>';
        }).join('') +
        '<div style="font-size:13px;line-height:1.45;color:' + mut + ';margin:12px 0">Se for a mesma, ela volta com a admissão, as férias e a folga que já tinha e não vira funcionário novo no RH.</div>' +
        '<button type="button" data-novo style="width:100%;padding:13px;border-radius:10px;border:1px solid ' + bd + ';background:transparent;color:inherit;font-weight:700;font-size:15px;cursor:pointer">Não, é cadastro novo</button>' +
        '<div style="font-size:12.5px;text-align:center;color:' + mut + ';margin-top:6px">Outra pessoa, ou alguém que saiu e foi contratado de novo</div></div>';
      document.body.appendChild(ov);
      var fim = false;
      var fechar = function (v) { if (fim) return; fim = true; ov.remove(); document.removeEventListener('keydown', tecla); resolve(v); };
      var tecla = function (e) { if (e.key === 'Escape') fechar(null); };
      document.addEventListener('keydown', tecla);
      ov.querySelectorAll('[data-mesma]').forEach(function (b) { b.addEventListener('click', function () { fechar(achados[+b.getAttribute('data-mesma')]); }); });
      ov.querySelector('[data-novo]').addEventListener('click', function () { fechar(null); });
    });
  }
  // Nome que fica: o mais completo; empate = o antigo, que é o do histórico.
  function nomeQueFica(novo, antigo) { return partes(novo).length > partes(antigo).length ? novo : antigo; }
  var api = { procurar: procurar, parecido: parecido, perguntar: perguntar, nomeQueFica: nomeQueFica, norm: norm };
  if (typeof window !== 'undefined') window.gnChkAntigo = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
