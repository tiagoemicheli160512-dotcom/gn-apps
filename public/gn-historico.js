/* 🕓 Painel de Gestão › Operação › Histórico: o que mudou ou foi apagado (28/12/2026).
   Pedido do dono: "não correr o risco de ficar apagando informação, pra o cara não achar que colocou e
   depois sumiu". O banco anota sozinho (migração 20261228220000, tabela gn_historico, 90 dias); aqui só
   se lê, com o crachá de MESTRE (gn_historico_listar). Nada é gravado nem devolvido por esta tela.
     Pode ser perda — apagado, virou zero ou caiu pela metade (quem decide é o banco: _gn_hist_perda);
     Tudo           — toda mudança.
   Gravações seguidas do mesmo aparelho, na mesma loja e assunto, em até 2 minutos viram um cartão só.
   Teste: tests/e2e/e2e_historico.js. */
(function () {
  'use strict';
  var ctx = null, S = novo(), PASSO = 100, MOSTRA = 4;
  function novo() { return { perda: true, loja: '', tab: '', dia: 'hoje', data: '', txt: '', linhas: null, fim: false, carregando: false, erro: '', senha: false, pedido: 0, abertos: {}, itens: null, chave: '' }; }
  var ASSUNTO = {
    contagem: ['Contagem', ['gn_contagens_pedido']], pedido: ['Pedido', ['gn_pedido_itens']], entrega: ['Entrega', ['gn_provisoes', 'gn_recebimentos', 'gn_horti_conferencia']],
    lojas: ['Notas e app Lojas', ['gn_lojas']], caixa: ['Caixa', ['gn_caixa_fechamento', 'gn_caixa_comprovante', 'gn_caixa_despesa', 'gn_caixa_suprimento', 'gn_caixa_cancelamento', 'gn_caixa_refeito', 'gn_caixa_transferencia', 'gn_caixa_gorjeta']],
    vendidos: ['Vendidos', ['gn_vendidos_diario']], carnes: ['Carnes', ['checklist_carnes']], chk: ['Check-list', ['checklist_diario']], gorjetas: ['Escala e gorjetas', ['gn_comissoes']]
  };
  var PECA = { gn_horti_conferencia: 'Conferência do hortifruti', gn_caixa_comprovante: 'Comprovante', gn_caixa_despesa: 'Despesa', gn_caixa_suprimento: 'Suprimento', gn_caixa_cancelamento: 'Cancelamento', gn_caixa_refeito: 'Prato refeito', gn_caixa_transferencia: 'Transferência', gn_caixa_gorjeta: 'Nota sem 10%', gn_recebimentos: 'Recebimento', gn_provisoes: 'Item da entrega' };
  var CAMPO = {
    atual: 'contado', atual_cx: 'caixas contadas', atual_und: 'unidades contadas', qtd_pedida: 'quantidade pedida', custo_unitario: 'preço', qtd_cx: 'caixas', qtd_und: 'unidades', qtd_recebida: 'recebido', valor_recebido: 'valor recebido',
    nota_numero: 'nº da nota', nota_valor: 'valor da nota', observacao: 'observação', qtd_prevista: 'previsto', valor_previsto: 'valor previsto', status: 'situação', data_entrega: 'data da entrega', chegou_em: 'dia em que chegou',
    repique: 'repique', total_real: 'valor encontrado', dif_caixa: 'sobra ou falta de dinheiro', dif_motivo: 'motivo da diferença', total_sistema: 'total do sistema', suprimento_inicial: 'fundo', venda_salao: 'venda do salão', venda_delivery: 'venda do delivery', valor: 'valor', bandeira: 'bandeira',
    entradasAll: 'Nota de entrada', pedidoAll: 'Contagem', avariasAll: 'Avaria', devolucoesAll: 'Devolução', transferAll: 'Empréstimo', estIniAll: 'Estoque', contAll: 'Contagem antiga', caixa_conferencias: 'Conferência do caixa', utensilios_saldo: 'Utensílio',
    qtd: 'quantidade', cx: 'caixas', und: 'unidades', pedidoCx: 'pedido em caixas', pedidoUnd: 'pedido em unidades', custoUnit: 'preço', nf: 'nº da nota', dataNF: 'data da nota', insumo: 'item', fornecedor: 'fornecedor', conferido: 'conferido',
    inicial: 'inicial', contagem_final: 'contagem final', carne_sol: 'Carne de sol', carne_seca: 'Carne seca', picanha: 'Picanha', camarao: 'Camarão', seg: 'segunda', ter: 'terça', qua: 'quarta', qui: 'quinta', sex: 'sexta', sab: 'sábado', dom: 'domingo',
    funcs: 'Funcionário', dias: 'dia', brutos: 'bruto', horario_dias: 'horário', entrada: 'entrada', saida: 'saída', q: 'vendido', qd: 'delivery', manutencao: 'Manutenção', faltas: 'Insumo em falta', despesas: 'Despesa', banda: 'Banda'
  };
  var APP = { 'gn-caixa': 'Caixa', 'gn-pedidos': 'Pedidos', 'gn-lojas': 'Lojas', 'gn-checklist': 'Check-list', 'gn-comissoes': 'Gorjetas', 'gn-comissoes-mestra': 'Gorjetas Mestra', 'gn-rh': 'RH', 'gn-home': 'Página Inicial', 'gn-manutencao': 'Manutenção', 'gn-avaliacoes': 'Avaliações', 'gn-inventario': 'Inventário', 'gn-usuarios': 'Usuários' };
  var DINHEIRO = /(valor|preço|repique|fundo|venda|total|bruto|conferido)/;
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function norm(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[_\s]+/g, ' ').trim().toUpperCase(); }
  function apelidos(l) { return [l.userKey, l.chkKey, l.comKey, l.lojaSlug].filter(function (x, i, a) { return x && a.indexOf(x) === i; }); }
  function nomeLoja(k) { var n = norm(k), l = ctx.lojas().find(function (x) { return apelidos(x).concat(x.display).some(function (a) { return norm(a) === n; }); }); return l ? l.display : (k || 'Rede'); }
  function dm(iso) { return String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7); }
  function mais(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function local(em) { return new Date(new Date(em).getTime() - 3 * 3600e3).toISOString(); }   // Brasília, sem depender do aparelho
  function hora(em) { return local(em).slice(11, 16).replace(':', 'h'); }
  function rotDia(iso) { var h = ctx.hoje(); return iso === h ? 'Hoje' : iso === mais(h, -1) ? 'Ontem' : dm(iso); }
  function periodo() {
    var h = ctx.hoje(), de = h, ate = h;
    if (S.dia === 'ontem') de = ate = mais(h, -1); else if (S.dia === '7') de = mais(h, -6); else if (S.dia === '30') de = mais(h, -29); else if (S.dia === 'data' && S.data) de = ate = S.data;
    return { p_de: de + 'T00:00:00-03:00', p_ate: mais(ate, 1) + 'T00:00:00-03:00' };
  }
  function args(antes) {
    var l = S.loja && ctx.lojas().find(function (x) { return x.userKey === S.loja; });
    return Object.assign(periodo(), { p_lojas: l ? apelidos(l) : null, p_tabelas: S.tab ? ASSUNTO[S.tab][1] : null, p_texto: S.txt.trim() || null, p_antes: antes || null, p_so_perda: S.perda });
  }

  async function buscar(pedirSenha, continuar) {
    var meu = ++S.pedido, dono = (ctx.quem() || {}).id, est = S;
    if (!continuar) { S.linhas = null; S.fim = false; S.abertos = {}; }
    S.carregando = true; S.erro = ''; S.senha = false;
    var antes = continuar && S.linhas && S.linhas.length ? S.linhas[S.linhas.length - 1].id : null, r;
    if (!S.itens && ctx.catalogo) { S.itens = {}; ctx.catalogo().then(function (rows) { (rows || []).forEach(function (x) { est.itens[x.item_id] = x.produto; }); if (est === S && est.linhas) ctx.redesenhar(); }).catch(function () { est.itens = null; }); }
    try { r = pedirSenha ? await window.gnRpcCracha('gn_historico_listar', args(antes), { usuarioId: dono, nome: (ctx.quem() || {}).nome, app: 'gn-home:historico' }) : await ctx.rpcSilencioso('gn_historico_listar', args(antes)); }
    catch (e) { r = { ok: false }; }
    if (est !== S || meu !== S.pedido || (ctx.quem() || {}).id !== dono) return;   // filtro trocado no meio: vale a última busca
    S.carregando = false;
    if (r && r.ok && Array.isArray(r.data)) { S.linhas = (continuar && S.linhas || []).concat(r.data); S.fim = r.data.length < PASSO; }
    else if (r && r.semCracha) S.senha = true;
    else S.erro = 'Não deu para carregar o histórico agora.';
    ctx.redesenhar();
  }

  // ── Leitura de cada mudança ────────────────────────────────────────────────
  function rot(k) { return CAMPO[k] || String(k).replace(/_/g, ' '); }
  function semLixo(p) { return !/(^| › )_[^›]*$/.test(p) && !/(autoEntEm|fotoBase64|fotoName)$/.test(p); }
  function titulo(h, m) {
    var ps = String(m.p || '').split(' › ').map(function (x) { return x.trim(); }).filter(Boolean), nome = [], campo = '';
    if (ps[0] === 'all_data' || ps[0] === 'carnes') ps.shift();
    if (h.tabela === 'gn_comissoes' && /^\d+$/.test(ps[0])) ps.shift();
    ps.forEach(function (p, i) {
      if (/\|\d{4}-\d\d-\d\d$/.test(p)) { nome.push('semana de ' + dm(p.slice(-10))); return; }
      if (ps[0] === 'pedidoAll' && i === 2 && /^\d+$/.test(p)) { nome.push((S.itens || {})[p] || 'item ' + p); return; }
      var lim = p.replace(/\s*#\S+$/, ''); if (/^[a-f0-9-]{30,}$/.test(lim)) return;
      if (/^\dº$/.test(lim) && /dias$/.test(ps[i - 1] || '')) { nome.push(['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'][+lim[0] - 1] || lim); return; }
      if (i === ps.length - 1 && i > 0 && CAMPO[lim] && !/^[A-Z]/.test(CAMPO[lim])) { campo = rot(lim); return; }
      if (lim) nome.push(rot(lim));
    });
    if (h.produto) nome.unshift(h.produto); if (PECA[h.tabela]) nome.unshift(PECA[h.tabela]);
    if (nome.length > 1 && !campo && !(m.a && typeof m.a === 'object')) campo = '';
    var t = nome.filter(Boolean).join(' · '); return t ? t + (campo ? ', ' + campo : '') : campo || 'Lançamento';
  }
  function num(v) { return typeof v === 'number' ? v : typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) && v.length < 13 ? +v : null; }
  function valor(v, t) {
    if (v == null || v === '') return 'vazio'; if (v === true) return 'sim'; if (v === false) return 'não';
    if (/nº da nota/.test(t)) return String(v).slice(0, 40);
    var n = num(v); if (n != null) return DINHEIRO.test(t.toLowerCase()) ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : n.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
    if (typeof v === 'object') return resumo(v);
    if (/^\d{4}-\d\d-\d\d$/.test(v)) return dm(v) + '/' + v.slice(0, 4);
    return v.length > 90 ? v.slice(0, 90) + '…' : v;
  }
  function resumo(o) {
    if (Array.isArray(o)) return o.length + (o.length === 1 ? ' item' : ' itens');
    var fora = /(^id$|_id$|^_|foto|criado_em|conferido_|^loja|updated|^data$|^turno$|_ts$|^ts$|semana)/i, ps = Object.keys(o).filter(function (k) { return !fora.test(k) && o[k] != null && o[k] !== '' && typeof o[k] !== 'object'; }).slice(0, 5);
    return ps.map(function (k) { return rot(k) + ' ' + valor(o[k], rot(k)); }).join(', ') || Object.keys(o).length + ' campos';
  }
  function tipo(m) {
    if (m.a != null && m.a !== '' && (m.d == null || m.d === '')) return ['z', 'apagado'];
    var a = num(m.a), d = num(m.d);
    if (a > 0 && d === 0) return ['z', 'virou zero'];
    if (a > 0 && d != null && d <= a / 2) return ['o', 'caiu ' + Math.round((1 - d / a) * 100) + '%'];
    return ['', m.a == null || m.a === '' ? 'novo' : 'virou'];
  }
  function assunto(t) { for (var k in ASSUNTO) if (ASSUNTO[k][1].indexOf(t) >= 0) return ASSUNTO[k][0]; return t; }
  function grupos() {
    var out = [];
    (S.linhas || []).forEach(function (h) {
      var g = out[out.length - 1], ms = (h.mudou || []).filter(function (m) { return semLixo(m.p || ''); }).map(function (m) { return { h: h, m: m, t: tipo(m) }; });
      if (S.perda) ms = ms.filter(function (x) { return x.t[0] || h.op === 'D'; });
      if (!ms.length) return;
      if (g && assunto(g.h.tabela) === assunto(h.tabela) && nomeLoja(g.h.loja) === nomeLoja(h.loja) && (g.h.aparelho || '') === (h.aparelho || '') && (g.h.quem || '') === (h.quem || '') && local(g.h.em).slice(0, 10) === local(h.em).slice(0, 10) && new Date(g.ult) - new Date(h.em) <= 120000) { g.ms = g.ms.concat(ms); g.ult = h.em; }
      else out.push({ h: h, ms: ms, ult: h.em });
    });
    return out;
  }

  // ── Tela ──────────────────────────────────────────────────────────────────
  function op(v, t, s) { return '<option value="' + esc(v) + '"' + (v === s ? ' selected' : '') + '>' + esc(t) + '</option>'; }
  function cartao(g) {
    var h = g.h, c = h.ctx || {}, pior = g.ms.some(function (x) { return x.t[0] === 'z'; }) ? 'r' : g.ms.some(function (x) { return x.t[0]; }) ? 'a' : '', todos = S.abertos[h.id], ver = todos ? g.ms : g.ms.slice(0, MOSTRA), dia = c.data || c.data_operacao;
    return '<div class="gh-c ' + pior + '"><div class="gh-t"><span>' + esc(assunto(h.tabela)) + ' · ' + esc(nomeLoja(h.loja)) + (dia ? ' · ' + (c.turno ? esc(String(c.turno).toLowerCase()) + ' de ' : 'dia ') + dm(dia) : c.semana_inicio ? ' · semana de ' + dm(c.semana_inicio) : '') + '</span><span>' + hora(h.em) + '</span></div>' +
      ver.map(function (x) {
        var t = titulo(x.h, x.m), obj = x.m.a && typeof x.m.a === 'object' && x.m.d == null;
        return '<div class="gh-m"><b>' + esc(t) + '</b>' + (obj ? '<p class="gh-ap"><em>Apagado</em> ' + esc(resumo(x.m.a)) + '</p>'
          : '<div class="gh-d"><span>' + esc(valor(x.m.a, t)) + '<small>era</small></span><i aria-hidden="true">→</i><span class="' + x.t[0] + '">' + esc(valor(x.m.d, t)) + '<small>' + x.t[1] + '</small></span></div>') + '</div>';
      }).join('') +
      (g.ms.length > MOSTRA ? '<button type="button" class="gh-b" data-gh="abre" data-v="' + h.id + '">' + (todos ? 'Mostrar menos' : 'Ver mais ' + (g.ms.length - MOSTRA)) + '</button>' : '') +
      '<div class="gh-q">' + esc([h.quem && 'por ' + h.quem, c.app && 'no app ' + (APP[c.app] || c.app), c.fornecedor && 'fornecedor ' + c.fornecedor, h.aparelho ? 'aparelho ' + h.aparelho : 'feito direto no banco'].filter(Boolean).join(' · ')) + '</div></div>';
  }
  function lista() {
    if (S.senha) return '<div class="gh-c"><b>Confirme a sua senha</b><p class="gh-s">É pedida uma vez neste aparelho.</p><button type="button" class="gh-b p" data-gh="senha">Confirmar senha</button></div>';
    var erro = S.erro ? '<div class="gh-c r"><b>' + S.erro + '</b><button type="button" class="gh-b" data-gh="denovo">Tentar de novo</button></div>' : '';
    if (!S.linhas) return erro || '<div class="gh-c gh-s">Carregando…</div>';
    var gs = grupos(), dia = '', h = gs.map(function (g) { var d = local(g.h.em).slice(0, 10), t = d !== dia ? '<h3>' + rotDia(d) + '</h3>' : ''; dia = d; return t + cartao(g); }).join('');
    if (!gs.length && S.fim) h = '<div class="gh-c gh-s">' + (S.perda ? 'Nada apagado, zerado ou que caiu muito neste filtro.' : 'Nenhuma mudança neste filtro.') + '</div>';
    return h + erro + (!S.fim ? '<button type="button" class="gh-b" data-gh="mais"' + (S.carregando ? ' disabled' : '') + '>' + (S.carregando ? 'Carregando…' : 'Buscar mais antigos') + '</button>' : '');
  }
  function html(c) {
    ctx = c; css();
    var id = (ctx.quem() || {}).id; if (S.dono !== id) { S = novo(); S.dono = id; }
    if (String((ctx.quem() || {}).cargo || '').toLowerCase() !== 'mestre') return '<div class="gh"><div class="gh-c gh-s">Só o mestre vê o histórico.</div></div>';
    if (!S.linhas && !S.carregando && !S.erro && !S.senha) { S.carregando = true; setTimeout(function () { buscar(false); }, 0); }
    return '<div class="gh"><p class="gh-s">O que mudou ou foi apagado nos últimos 90 dias, a partir de quando o histórico foi ligado (29/12/2026).</p>' +
      '<div class="gh-ch">' + [[true, 'Pode ser perda'], [false, 'Tudo']].map(function (o) { return '<button type="button" data-gh="modo" data-v="' + (o[0] ? 1 : 0) + '" aria-pressed="' + (S.perda === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
      '<div class="gh-f"><select data-ghs="loja" aria-label="Loja">' + op('', 'Todas as lojas', S.loja) + ctx.lojas().map(function (l) { return op(l.userKey, l.display, S.loja); }).join('') + '</select>' +
      '<select data-ghs="dia" aria-label="Dia">' + [['hoje', 'Hoje'], ['ontem', 'Ontem'], ['7', '7 dias'], ['30', '30 dias'], ['data', 'Escolher o dia']].map(function (o) { return op(o[0], o[1], S.dia); }).join('') + '</select></div>' +
      (S.dia === 'data' ? '<input type="date" data-ghs="data" aria-label="Escolher o dia" value="' + esc(S.data) + '" min="2026-12-28" max="' + ctx.hoje() + '">' : '') +
      '<div class="gh-f um"><select data-ghs="tab" aria-label="Assunto">' + op('', 'Todos os assuntos', S.tab) + Object.keys(ASSUNTO).map(function (k) { return op(k, ASSUNTO[k][0], S.tab); }).join('') + '</select></div>' +
      '<input type="search" id="gh-txt" data-ghs="txt" aria-label="Buscar" placeholder="Produto, nota ou nome" value="' + esc(S.txt) + '" autocomplete="off">' + lista() + '</div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-gh]'); if (!b || !ctx) return; var a = b.dataset.gh, v = b.dataset.v;
    if (a === 'modo') { if (S.perda === (v === '1')) return; S.perda = v === '1'; buscar(false); }
    else if (a === 'abre') S.abertos[v] = !S.abertos[v];
    else if (a === 'mais') buscar(false, true); else if (a === 'denovo') buscar(false, !!(S.linhas && S.linhas.length)); else if (a === 'senha') buscar(true);
    ctx.redesenhar();
  });
  document.addEventListener('change', function (e) {
    var k = e.target.dataset && e.target.dataset.ghs; if (!k || !ctx) return;
    S[k] = e.target.value; if (k === 'dia' && S.dia === 'data' && !S.data) S.data = ctx.hoje();
    e.target.blur(); buscar(false); ctx.redesenhar();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'gh-txt') e.target.blur(); });

  function css() {
    if (document.getElementById('gn-historico-css')) return;
    var st = document.createElement('style'); st.id = 'gn-historico-css';
    st.textContent = '\
.gh{color:var(--t1);font-size:14px;line-height:1.4}.gh *{box-sizing:border-box}.gh h3{font-size:14px;color:var(--t2);margin:16px 2px 8px}.gh-s{color:var(--t2);margin:0 0 10px}\
.gh-ch{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;border-radius:999px;padding:4px;background:var(--fill-sutil);border:1px solid var(--b1);margin-bottom:10px}\
.gh-ch button{min-height:44px;border:0;border-radius:999px;background:none;color:var(--t2);font-weight:800;font-size:14px;font-family:inherit;cursor:pointer}.gh-ch button[aria-pressed=true]{background:var(--cor);color:#1A1D23;box-shadow:0 2px 0 rgba(0,0,0,.18)}\
.gh-f{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:8px}.gh-f.um{grid-template-columns:1fr}\
.gh select,.gh input{width:100%;min-width:0;min-height:46px;border-radius:12px;border:1.5px solid var(--b2);background:var(--s1);color:var(--t1);padding:8px 12px;font-size:16px;font-family:inherit;font-weight:600;margin:0}.gh>input{margin-bottom:8px}\
.gh-c{background:var(--s2);border:1px solid var(--b2);border-left:5px solid var(--b2);border-radius:16px;padding:12px 14px;margin-top:8px}.gh-c.r{border-left-color:#dc2626}.gh-c.a{border-left-color:#d97706}\
.gh-t{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--t2)}.gh-t span:last-child{flex:none;font-variant-numeric:tabular-nums}.gh-m{margin-top:8px}.gh-m+.gh-m{border-top:1px solid var(--b1);padding-top:8px}.gh-m b{display:block;font-size:15px;overflow-wrap:anywhere}\
.gh-d{display:grid;grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr);align-items:center;gap:6px;text-align:center;margin-top:6px}.gh-d i{font-style:normal;color:var(--t2)}.gh-d span{background:var(--fill-sutil);border-radius:10px;padding:7px 6px;font-weight:800;font-size:16px;overflow-wrap:anywhere}.gh-d small{display:block;font-weight:600;font-size:12.5px;color:var(--t2)}\
.gh-d .z{background:color-mix(in srgb,#ef4444 18%,var(--s2))}.gh-d .o{background:color-mix(in srgb,#f59e0b 22%,var(--s2))}.gh-ap{margin:4px 0 0;overflow-wrap:anywhere}.gh-ap em{font-style:normal;font-weight:800;border-radius:8px;padding:2px 8px;background:color-mix(in srgb,#ef4444 18%,var(--s2))}\
.gh-q{font-size:13px;color:var(--t2);margin-top:9px;overflow-wrap:anywhere}.gh-b{display:block;width:100%;min-height:44px;margin-top:10px;border:1px solid var(--b2);border-radius:999px;background:var(--s1);color:var(--t1);font-weight:800;font-size:14px;font-family:inherit;cursor:pointer}.gh-b.p{background:var(--cor);color:#1A1D23}';
    document.head.appendChild(st);
  }
  window.gnHistorico = { html: html, titulo: titulo, tipo: tipo, resumo: resumo, _estado: function () { return S; }, _zerar: function () { S = novo(); } };
})();
