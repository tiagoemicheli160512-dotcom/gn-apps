/* ── Banco de horas: lançamento não some sem internet nem apaga o do outro aparelho (31/12/2026) ──
   Pedido do Tiago. Antes o app regravava o mês inteiro com a cópia da tela e, sem internet, dizia "Salvo localmente"
   mas guardava só na memória: fechou o app, perdeu. Agora:
     • cada lançamento vai sozinho por rpc gn_banco_lancar (troca só a linha da pessoa, com o mês travado no banco);
     • antes de enviar, fica em localStorage gn_bh_pend_<loja> e só sai de lá quando o banco responde;
     • sem internet, vai sozinho quando ela volta, também depois de fechar o app. A idade vai junto: lançamento
       guardado não cobre outro mais novo da mesma pessoa e mês, feito em outro aparelho;
     • recusa do banco pelo valor não fica tentando para sempre: a janela continua aberta para corrigir.
   Vale no celular e no computador. Teste: tests/e2e/e2e_banco_fila.js e tests/sql/banco_horas_lancar_teste.sql. */
(function () {
  'use strict';
  var PRE = 'gn_bh_pend_', LIMITE = 20000, vez = Promise.resolve(), ultimo = 0;
  function ler(loja) { try { var o = JSON.parse(localStorage.getItem(PRE + loja) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }
  function gravar(loja, o) { try { if (Object.keys(o).length) localStorage.setItem(PRE + loja, JSON.stringify(o)); else localStorage.removeItem(PRE + loja); return true; } catch (e) { return false; } }
  function lojas() { var l = []; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf(PRE) === 0) l.push(k.slice(PRE.length)); } } catch (e) {} return l; }
  function chave(mes, nome) { return mes + '|' + _bhNormNome(nome); }
  function agora() { ultimo = Math.max(Date.now(), ultimo + 1); return ultimo; }

  function pedir(loja, p) {
    var rel, t = new Promise(function (_, nao) { rel = setTimeout(function () { nao(new Error('sem resposta')); }, LIMITE); });
    var reg = { nome: p.nome, horas: p.horas, obs: p.obs || '' }; if (p.semBanco) reg.semBanco = p.semBanco;
    return Promise.race([sb.rpc('gn_banco_lancar', { p_loja: loja, p_mes: p.mes, p_reg: reg, p_idade_ms: Math.max(0, Date.now() - p.em) }), t]).finally(function () { clearTimeout(rel); });
  }
  // 'ok' = o banco confirmou · 'antigo' = outro aparelho lançou depois, valeu o de lá · 'fila' = fica guardado · 'recusado'
  async function enviarUm(loja, k) {
    var p = ler(loja)[k]; if (!p) return { r: 'ok' };
    var res; try { res = await pedir(loja, p); } catch (e) { return { r: 'fila' }; }
    var recusa = res.error && /^2[23]/.test(String(res.error.code || '')), d = res.data;
    if (res.error && !recusa) return { r: 'fila' };
    if (!recusa && d === null) { if (loja === LOJA) sobrepor(loja, _bhRegistros); d = { ok: true }; }   // Testar travas: gravação segurada
    if (!recusa && !(d && d.ok)) return { r: 'fila' };
    var o = ler(loja); if (o[k] && o[k].em === p.em) { delete o[k]; gravar(loja, o); }   // digitou de novo no meio: esse fica
    if (recusa) return { r: 'recusado', erro: res.error.message, p: p };
    if (loja === LOJA && Array.isArray(d.registros)) { _bhRegistros[p.mes] = d.registros; sobrepor(loja, _bhRegistros); }
    return { r: d.aplicou === false ? 'antigo' : 'ok', p: p };
  }
  function naVez(f) { var x = vez.then(f, f); vez = x.catch(function () {}); return x; }

  function sobrepor(loja, porMes) {
    var o = ler(loja);
    Object.keys(o).forEach(function (k) {
      var p = o[k], l = porMes[p.mes] = Array.isArray(porMes[p.mes]) ? porMes[p.mes].slice() : [], reg = { nome: p.nome, horas: p.horas, obs: p.obs || '' };
      if (p.semBanco) reg.semBanco = p.semBanco;
      var i = l.findIndex(function (x) { return _bhNormNome(x.nome) === _bhNormNome(p.nome); });
      if (i >= 0) l[i] = reg; else l.push(reg);
    });
    return porMes;
  }
  async function salvar(loja, nome, mes, horas, obs, semBanco) {
    var o = ler(loja), k = chave(mes, nome); o[k] = { mes: mes, nome: nome, horas: horas, obs: obs || '', semBanco: semBanco || '', em: agora() };
    var guardou = gravar(loja, o);
    if (!guardou) {   // aparelho sem espaço: só vale se o banco confirmar agora
      try { var res = await pedir(loja, o[k]); if (!res.error && res.data && res.data.ok) { if (loja === LOJA) _bhRegistros[mes] = res.data.registros; return res.data.aplicou === false ? 'antigo' : 'ok'; } } catch (e) {}
      return 'falhou';
    }
    var r = await naVez(function () { return enviarUm(loja, k); });
    if (r.r === 'fila' && loja === LOJA) sobrepor(loja, _bhRegistros);
    aviso(); return r.r;
  }
  function esvaziar() {
    return naVez(async function () {
      var foi = 0, velhos = [], recusas = [];
      var todos = []; lojas().forEach(function (l) { Object.keys(ler(l)).forEach(function (k) { todos.push([l, k]); }); });
      for (var i = 0; i < todos.length; i++) {
        if (!ler(todos[i][0])[todos[i][1]]) continue;
        var x = await enviarUm(todos[i][0], todos[i][1]); if (x.r === 'fila') break;   // sem internet: não insiste nos outros
        if (x.r === 'ok') foi++; else if (x.r === 'antigo') velhos.push(x.p); else recusas.push(x.p);
      }
      if (foi || velhos.length || recusas.length) {
        if (foi) showToast('✓ ' + foi + (foi === 1 ? ' lançamento guardado do banco de horas foi salvo' : ' lançamentos guardados do banco de horas foram salvos'), 'success');
        if (velhos.length) showToast('Banco de horas: ' + velhos.map(function (p) { return p.nome + ' em ' + _bhMesLabel(p.mes); }).join(', ') + ' já tinha um lançamento mais novo, feito em outro aparelho. Valeu o mais novo.', 'error');
        if (recusas.length) showToast('Banco de horas não aceito: ' + recusas.map(function (p) { return p.nome + ' em ' + _bhMesLabel(p.mes); }).join(', ') + '. Lance de novo.', 'error');
        if (_bhLoaded && _activeTab === 'banco') renderBancoHoras();
        try { _bhAtualizarBadge(); } catch (e) {}
      }
      aviso();
    });
  }
  function aviso() {
    var e = document.getElementById('bh-pend'); if (!e) return;
    var o = ler(LOJA), l = Object.keys(o).map(function (k) { return o[k]; });
    e.style.display = l.length ? 'block' : 'none';
    e.textContent = !l.length ? '' : '⏳ ' + (l.length === 1 ? '1 lançamento guardado' : l.length + ' lançamentos guardados') + ' neste aparelho, esperando a internet: ' +
      l.map(function (p) { return p.nome + ' (' + _bhMesLabel(p.mes) + ')'; }).join(', ') + '. Vai sozinho quando ela voltar.';
  }
  window.gnBhFila = { salvar: salvar, sobrepor: sobrepor, esvaziar: esvaziar, aviso: aviso, pendentes: function (l) { return Object.keys(ler(l)).length; } };
  function tentar() { if (lojas().length && navigator.onLine !== false && typeof sb !== 'undefined' && sb) esvaziar(); }
  window.addEventListener('online', tentar); setInterval(tentar, 30000); setTimeout(tentar, 4000);
})();
