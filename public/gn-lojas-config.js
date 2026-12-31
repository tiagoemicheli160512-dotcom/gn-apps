// Fonte canônica de lojas — atualizar aqui reflete em todos os apps
// trioSlug: slug usado na tabela gn_trios_agenda (bandas/trios) — sempre igual a lojaSlug
// (Norte Shopping já usou 'norte' no passado, mas a tabela hoje só tem 'norte_shopping'
// gravado — confirmado direto no banco; manter os dois campos separados só por precaução
// caso surja outra exceção real no futuro).
// municipio: cidade onde a loja fica, usada pelos feriados locais (ver GN_MUNICIPIOS e
// gnFeriadosLocais abaixo). Pedreira fica em Nova Iguaçu, na Baixada — não no município
// do Rio, apesar de existir um bairro Pedreira na cidade do Rio (confirmado com o usuário).
window.GN_LOJAS = [
  { display:'Bangu',          userKey:'BANGU',         chkKey:'Bangu',          comKey:'BANGU',        lojaSlug:'bangu',          trioSlug:'bangu',        cor:'#b81a1a', regiao:'RJ', municipio:'RIO' },
  { display:'Caxias',         userKey:'CAXIAS',        chkKey:'Caxias',         comKey:'CAXIAS',       lojaSlug:'caxias',         trioSlug:'caxias',       cor:'#1a6bbd', regiao:'RJ', municipio:'DUQUE_DE_CAXIAS' },
  { display:'São Gonçalo',    userKey:'SÃO GONÇALO',   chkKey:'São Gonçalo',    comKey:'SAO_GONCALO',  lojaSlug:'sao_goncalo',    trioSlug:'sao_goncalo',  cor:'#8B1A8B', regiao:'RJ', municipio:'SAO_GONCALO' },
  { display:'Norte Shopping', userKey:'NORTE SHOPPING',chkKey:'Norte Shopping', comKey:'NORTE',        lojaSlug:'norte_shopping', trioSlug:'norte_shopping', cor:'#1a7a4a', regiao:'RJ', municipio:'RIO' },
  { display:'Boulevard',      userKey:'BOULEVARD',     chkKey:'Boulevard',      comKey:'BOULEVARD',    lojaSlug:'boulevard',      trioSlug:'boulevard',    cor:'#b85a00', regiao:'RJ', municipio:'RIO' },
  { display:'Nova Iguaçu',    userKey:'RANCHO',        chkKey:'Rancho',         comKey:'RANCHO',       lojaSlug:'nova_iguacu',    trioSlug:'nova_iguacu',  cor:'#0e7490', regiao:'RJ', municipio:'NOVA_IGUACU' },
  { display:'Pedreira',       userKey:'PEDREIRA',      chkKey:'Pedreira',       comKey:'PEDREIRA',     lojaSlug:'pedreira',       trioSlug:'pedreira',     cor:'#7c3aed', regiao:'RJ', municipio:'NOVA_IGUACU' },
  { display:'Nova América',   userKey:'NOVA AMERICA',  chkKey:'Nova América',   comKey:'NOVA_AMERICA', lojaSlug:'nova_america',   trioSlug:'nova_america', cor:'#b45309', regiao:'RJ', municipio:'RIO' },
  { display:'Campo Grande',   userKey:'CAMPO GRANDE',  chkKey:'Campo Grande',   comKey:'CAMPO_GRANDE', lojaSlug:'campo_grande',   trioSlug:'campo_grande', cor:'#065f46', regiao:'RJ', municipio:'RIO' },
  { display:'Itaquera',       userKey:'ITAQUERA',      chkKey:'Itaquera',       comKey:'ITAQUERA',     lojaSlug:'itaquera',       trioSlug:'itaquera',     cor:'#be123c', regiao:'SP', municipio:'SAO_PAULO' },
  { display:'Guarulhos',      userKey:'GUARULHOS',     chkKey:'Guarulhos',      comKey:'GUARULHOS',    lojaSlug:'guarulhos',      trioSlug:'guarulhos',    cor:'#1e40af', regiao:'SP', municipio:'GUARULHOS' },
  // Operação independente (cardápio e gorjetas próprios), gerida pelo grupo — mesmo
  // controle das demais lojas. Sem município: feriado local é assunto que ainda não foi
  // combinado pra ela (regra do CLAUDE.md — Maglia só entra quando for citada).
  { display:'Maglia',         userKey:'MAGLIA',        chkKey:'Maglia',         comKey:'MAGLIA',       lojaSlug:'maglia',         trioSlug:'maglia',       cor:'#059669', regiao:'RJ', municipio:null },
];

// ── Feriados locais (estaduais e municipais) ───────────────────────────────
// Feriado nacional e data comemorativa continuam na lista DATAS_ESPECIAIS_BASE de cada
// app — valem pra rede inteira. O que está aqui é o contrário: só vale pra quem é
// daquele estado/município, e mostrar pra todo mundo só atrapalhava (a loja de Itaquera
// não fecha no São Jorge, a de Bangu não fecha no aniversário de SP).
// Dia e mês fixos: o ano entra na hora, então não precisa de manutenção ano a ano.
window.GN_MUNICIPIOS = {
  RIO:             { nome: 'Rio de Janeiro',  uf: 'RJ' },
  DUQUE_DE_CAXIAS: { nome: 'Duque de Caxias', uf: 'RJ' },
  SAO_GONCALO:     { nome: 'São Gonçalo',     uf: 'RJ' },
  NOVA_IGUACU:     { nome: 'Nova Iguaçu',     uf: 'RJ' },
  SAO_PAULO:       { nome: 'São Paulo',       uf: 'SP' },
  GUARULHOS:       { nome: 'Guarulhos',       uf: 'SP' },
};

window.GN_FERIADOS_ESTADUAIS = {
  RJ: [{ dm: '04-23', nome: 'São Jorge' }],
  SP: [{ dm: '07-09', nome: 'Revolução Constitucionalista' }],
};

window.GN_FERIADOS_MUNICIPAIS = {
  // 08/12 (N. Sra. da Conceição) saiu do Rio em 18/12/2026: não é feriado na cidade do Rio
  // (calendários de 2027 do Diário do Rio e do DCI); o dono: "Se não tá no calendário, não
  // coloca." Em Guarulhos continua (padroeira).
  RIO:             [{ dm: '01-20', nome: 'São Sebastião' }],
  DUQUE_DE_CAXIAS: [{ dm: '12-31', nome: 'Aniversário de Duque de Caxias' }],
  SAO_GONCALO:     [{ dm: '09-22', nome: 'Aniversário de São Gonçalo' }],
  NOVA_IGUACU:     [{ dm: '01-15', nome: 'Aniversário de Nova Iguaçu' }],
  SAO_PAULO:       [{ dm: '01-25', nome: 'Aniversário de São Paulo' }],
  GUARULHOS:       [{ dm: '12-08', nome: 'N. Sra. da Conceição (padroeira)' }],
};

// ── Feriado TRABALHADO (exceção do dia) ────────────────────────────────────
// Data em que é feriado mas o estoque trabalha normalmente: o estoquista NÃO é barrado
// (gnEscalaAcesso._feriadoDoDia) e a terça seguinte não conta como "segunda foi feriado"
// no Estoque. O feriado continua aparecendo como data especial nos outros apps (vendas e
// provisão seguem sabendo que é feriado). lojas: null = todas; ou lista de userKey.
// 08/12/2026 (N. Sra. da Conceição — Rio e Guarulhos): "estarão trabalhando normalmente
// hoje. Hoje é uma exceção" (dono).
window.GN_FERIADOS_TRABALHADOS = {
  '2026-12-08': { lojas: null, motivo: 'Expediente normal no estoque (exceção pedida pelo dono)' },
};
// Desde 08/12/2026 o mestre marca pelo Painel (Trocar loja › 🎌 Feriado trabalhado), sem
// mexer no código: as linhas moram em gn_feriados_trabalhados (data, loja_slug; '*' = todas)
// e chegam aqui por gnFeriadosTrabalhadosCarregar — cópia local em gn_feriados_trab_v1, pra
// o estoquista já abrir liberado sem esperar a rede. A lista acima fica pro que já existia.
window.gnFeriadoTrabalhado = function (iso, chaveLoja) {
  var dia = String(iso || '').slice(0, 10);
  var l = window.gnLojaPorChave ? window.gnLojaPorChave(chaveLoja) : null;
  var e = (window.GN_FERIADOS_TRABALHADOS || {})[dia];
  if (e && (!e.lojas || (l && e.lojas.indexOf(l.userKey) >= 0))) return true;
  var rows = window.GN_FERIADOS_TRABALHADOS_BANCO || [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r && r.data === dia && (r.loja_slug === '*' || (l && r.loja_slug === l.lojaSlug))) return true;
  }
  return false;
};
(function () {
  var CACHE = 'gn_feriados_trab_v1';
  try { window.GN_FERIADOS_TRABALHADOS_BANCO = JSON.parse(localStorage.getItem(CACHE) || '[]'); } catch (e) { window.GN_FERIADOS_TRABALHADOS_BANCO = []; }
  function guardar(rows) {
    window.GN_FERIADOS_TRABALHADOS_BANCO = rows || [];
    try { localStorage.setItem(CACHE, JSON.stringify(rows || [])); } catch (e) {}
  }
  var H = function (json) { var h = { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY }; if (json) h['Content-Type'] = 'application/json'; return h; };
  // Só de 7 dias atrás pra frente: é o que muda alguma coisa (o Estoque olha a segunda da semana).
  window.gnFeriadosTrabalhadosCarregar = function () {
    if (!window.GN_SB_URL || typeof fetch !== 'function') return Promise.resolve(false);
    var d = new Date(); d.setDate(d.getDate() - 7);
    var desde = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return fetch(window.GN_SB_URL + '/rest/v1/gn_feriados_trabalhados?select=data,loja_slug,motivo,criado_por,criado_em&data=gte.' + desde + '&order=data', { headers: H() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) { if (!Array.isArray(rows)) return false; guardar(rows); return true; })
      .catch(function () { return false; });
  };
  // Marca (ou remove) — quem confere a senha mestra é o banco.
  window.gnFeriadoTrabalhadoDefinir = function (o) {
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_feriado_trabalhado_definir', {
      method: 'POST', headers: H(true),
      body: JSON.stringify({ p_nome: o.nome, p_senha: o.senha, p_data: o.data, p_lojas: o.lojas && o.lojas.length ? o.lojas : null,
                             p_motivo: o.motivo || null, p_remover: !!o.remover })
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (b) {
        if (!r.ok) throw new Error((b && (b.message || b.hint)) || ('HTTP ' + r.status));
        return window.gnFeriadosTrabalhadosCarregar().then(function () { return b; });
      });
    });
  };
  if (typeof window !== 'undefined' && typeof setTimeout === 'function') setTimeout(function () { window.gnFeriadosTrabalhadosCarregar(); }, 0);
})();

// ── LOJA FECHADA NO DIA (20/12/2026) ─────────────────────────────────────────
// "Nos dias 25/12/2026 e 01/01/2027 as lojas estarão fechadas… só o mestre faz a
// justificativa… tem que liberar todas as travas, pra não ficar nada travado no dia
// posterior" (dono). O mestre marca em Painel › Trocar loja › 🚫 Loja fechada no dia
// (data, lojas ou todas = '*', justificativa, senha mestra → gn_loja_fechada_definir,
// tabela gn_lojas_fechadas, auditoria LOJA_FECHADA / LOJA_FECHADA_REMOVER).
// Quem cobra alguma coisa DAQUELE DIA pergunta gnLojaFechada(iso, loja) e não cobra:
// caixa do dia (Caixa e Home), carne/banda/escala/check-list (Check-list), vendidos,
// desperdício e presença. '*' = as 11 lojas (a Maglia só entra se for marcada por nome).
// Cópia local em gn_lojas_fechadas_v1; antes de travar, a trava espera a leitura do banco
// (gnLojasFechadasPronto, no máximo 4 s — sem rede, vale a cópia local).
window.gnLojaFechadaEm = function (rows, iso, chaveLoja) {
  var dia = String(iso || '').slice(0, 10);
  if (!dia) return null;
  var l = window.gnLojaPorChave ? window.gnLojaPorChave(chaveLoja) : null;
  var slug = l ? l.lojaSlug : String(chaveLoja || '');
  var ehMaglia = !!(l && l.userKey === 'MAGLIA') || /^maglia$/i.test(String(chaveLoja || ''));
  for (var i = 0; i < (rows || []).length; i++) {
    var r = rows[i];
    if (!r || String(r.data).slice(0, 10) !== dia) continue;
    if (r.loja_slug === '*' ? !ehMaglia : (slug && r.loja_slug === slug)) return r;
  }
  return null;
};
window.gnLojaFechada = function (iso, chaveLoja) {
  return window.gnLojaFechadaEm(window.GN_LOJAS_FECHADAS_BANCO || [], iso, chaveLoja);
};
// Dias da semana (lista de ISO) em que a loja NÃO abriu e nada foi lançado (28/12/2026: a semana do
// Natal nunca fechava, porque o fechamento das carnes exigia 7 dias de vendidos). Quem fecha semana
// espera (dias − estes): o dia fechado vale venda zero já respondida. temLanc(iso) opcional: dia
// fechado com lançamento conta normalmente.
window.gnDiasFechadosNaSemana = function (diasISO, chaveLoja, temLanc) {
  return (diasISO || []).filter(function (d) { return !!window.gnLojaFechada(d, chaveLoja) && !(temLanc && temLanc(d)); });
};
// ── "ONTEM" É O ÚLTIMO DIA EM QUE A LOJA ABRIU (24/12/2026) ──────────────────────────
// "Se faltou alguma informação [do dia 24], tem que cobrar normalmente. O que não pode ser
// cobrado é o do dia 25 e do dia 1º" (dono). Quem cobra o dia anterior olhava só ontem: com
// ontem fechado, o último dia de trabalho ficava sem cobrança nenhuma. Sem dia fechado no
// caminho, os dois devolvem ontem e amanhã — dia comum não muda.
//   gnUltimoDiaAberto(iso, loja)  → o dia aberto mais recente ANTES de iso;
//   gnProximoDiaAberto(iso, loja) → o primeiro dia aberto DEPOIS de iso.
// Tudo fechado na janela (15 dias): devolve ontem/amanhã, e quem cobra vê que está fechado.
(function () {
  function anda(iso, chaveLoja, passo) {
    var d = new Date(String(iso || '').slice(0, 10) + 'T12:00:00'), vizinho = null;
    for (var i = 0; i < 15; i++) {
      d.setDate(d.getDate() + passo);
      var x = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (!vizinho) vizinho = x;
      if (!window.gnLojaFechada(x, chaveLoja)) return x;
    }
    return vizinho;
  }
  window.gnUltimoDiaAberto = function (iso, chaveLoja) { return anda(iso, chaveLoja, -1); };
  window.gnProximoDiaAberto = function (iso, chaveLoja) { return anda(iso, chaveLoja, 1); };
})();
(function () {
  var CACHE = 'gn_lojas_fechadas_v1';
  try { window.GN_LOJAS_FECHADAS_BANCO = JSON.parse(localStorage.getItem(CACHE) || '[]'); } catch (e) { window.GN_LOJAS_FECHADAS_BANCO = []; }
  if (!Array.isArray(window.GN_LOJAS_FECHADAS_BANCO)) window.GN_LOJAS_FECHADAS_BANCO = [];
  function guardar(rows) {
    window.GN_LOJAS_FECHADAS_BANCO = rows || [];
    try { localStorage.setItem(CACHE, JSON.stringify(rows || [])); } catch (e) {}
  }
  var H = function (json) { var h = { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY }; if (json) h['Content-Type'] = 'application/json'; return h; };
  var _carga = null, _cargaViva = false; // viva = em andamento ou terminou há menos de 3 s
  // 400 dias pra trás (a trava do caixa olha dias antigos e a semana do Natal se consulta meses depois) e tudo pra frente.
  window.gnLojasFechadasCarregar = function () {
    if (!window.GN_SB_URL || typeof fetch !== 'function') return Promise.resolve(false);
    var d = new Date(); d.setDate(d.getDate() - 400);
    var desde = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    _cargaViva = true;
    var fim = function (v) { setTimeout(function () { _cargaViva = false; }, 3000); return v; };
    _carga = fetch(window.GN_SB_URL + '/rest/v1/gn_lojas_fechadas?select=data,loja_slug,motivo,criado_por,criado_em&data=gte.' + desde + '&order=data', { headers: H() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) { if (!Array.isArray(rows)) return false; guardar(rows); return true; })
      .catch(function () { return false; })
      .then(fim);
    return _carga;
  };
  // Antes de travar: lê o banco de novo (o aparelho pode ter aberto antes de o mestre marcar)
  // — reaproveita a leitura dos últimos 3 s, pra várias travas juntas não repetirem a busca.
  // Espera no máximo `ms`; sem rede, vale a cópia local.
  window.gnLojasFechadasPronto = function (ms) {
    var p = (_carga && _cargaViva) ? _carga : window.gnLojasFechadasCarregar();
    return Promise.race([p, new Promise(function (res) { setTimeout(function () { res(false); }, ms || 4000); })]).catch(function () { return false; });
  };
  window.gnLojaFechadaDefinir = function (o) {
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_loja_fechada_definir', {
      method: 'POST', headers: H(true),
      body: JSON.stringify({ p_nome: o.nome, p_senha: o.senha, p_data: o.data, p_lojas: o.lojas && o.lojas.length ? o.lojas : null,
                             p_motivo: o.motivo || null, p_remover: !!o.remover })
    }).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (b) {
        if (!r.ok) throw new Error((b && (b.message || b.hint)) || ('HTTP ' + r.status));
        return window.gnLojasFechadasCarregar().then(function () { return b; });
      });
    });
  };
  if (typeof window !== 'undefined' && typeof setTimeout === 'function') setTimeout(function () { window.gnLojasFechadasCarregar(); }, 0);
})();

// Aceita qualquer chave de loja em uso nos apps (userKey do login, chkKey do Check-list,
// comKey das comissões ou o slug do pedido) — cada app guarda a loja de um jeito.
window.gnLojaPorChave = function (chave) {
  if (!chave) return null;
  const k = String(chave);
  return (window.GN_LOJAS || []).find(l =>
    l.userKey === k || l.chkKey === k || l.comKey === k || l.lojaSlug === k || l.display === k) || null;
};

// ── LOJA INATIVA (03/12/2026) ───────────────────────────────────────────────
// Duas unidades encerraram a operação. Inativar NÃO apaga nada: a loja continua aqui em
// GN_LOJAS (o histórico dela — vendas, estoque, check-lists, avaliações — segue legível),
// só ganha `inativa: true` e deixa de ser COBRADA: sai das listas de pendência, atraso,
// acompanhamento e comparação entre lojas (use gnLojasOperando() nesses lugares).
//
// O status mora em gn_lojas_status (sem linha = ativa) e só muda pela RPC
// gn_loja_status_definir, que exige nome + senha de um usuário com cargo mestre.
// Cópia local em gn_lojas_status_v1: a página já abre com o status certo, sem esperar a
// rede; a leitura do banco vem logo depois e, se algo mudou, avisa com o evento
// 'gn-lojas-status' (quem desenha lista de lojas escuta e redesenha).
(function () {
  var CACHE = 'gn_lojas_status_v1';
  function assinatura() {
    return (window.GN_LOJAS || []).filter(function (l) { return l.inativa; })
      .map(function (l) { return l.lojaSlug + '@' + l.inativaDesde; }).join(',');
  }
  function aplicar(rows) {
    var por = {};
    (rows || []).forEach(function (r) { if (r && r.loja_slug) por[r.loja_slug] = r; });
    (window.GN_LOJAS || []).forEach(function (l) {
      var r = por[l.lojaSlug];
      if (r && r.ativa === false) {
        l.inativa = true; l.inativaDesde = r.desde || null; l.inativaMotivo = r.motivo || '';
        l.inativaPor = r.alterado_por || '';
      } else {
        delete l.inativa; delete l.inativaDesde; delete l.inativaMotivo; delete l.inativaPor;
      }
    });
  }
  try { aplicar(JSON.parse(localStorage.getItem(CACHE) || '[]')); } catch (e) {}

  window.gnLojaInativa = function (chave) { var l = window.gnLojaPorChave(chave); return !!(l && l.inativa); };
  // As lojas que operam — é a lista de quem pode ser cobrado.
  window.gnLojasOperando = function () { return (window.GN_LOJAS || []).filter(function (l) { return !l.inativa; }); };
  window.gnLojasInativas = function () { return (window.GN_LOJAS || []).filter(function (l) { return l.inativa; }); };
  window.gnDataBR = window.gnDataBR || function (iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : ''; };
  window.gnLojaInativaTexto = function (chave) {
    var l = window.gnLojaPorChave(chave);
    if (!l || !l.inativa) return '';
    return 'INATIVA' + (l.inativaDesde ? ' desde ' + window.gnDataBR(l.inativaDesde) : '');
  };

  function novo(rows) {
    var antes = assinatura();
    aplicar(rows);
    try { localStorage.setItem(CACHE, JSON.stringify(rows || [])); } catch (e) {}
    if (assinatura() !== antes) {
      try { window.dispatchEvent(new CustomEvent('gn-lojas-status')); } catch (e) {}
    }
  }
  // Lê do banco. Falha de rede fica calada (vale a cópia local) — este arquivo é carregado
  // por todos os apps, e um erro no console aqui viraria ruído em todos eles.
  window.gnLojasStatusCarregar = function () {
    if (!window.GN_SB_URL || typeof fetch !== 'function') return Promise.resolve(false);
    var H = { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY };
    return fetch(window.GN_SB_URL + '/rest/v1/gn_lojas_status?select=loja_slug,ativa,desde,motivo,alterado_por,alterado_em', { headers: H })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) { if (!Array.isArray(rows)) return false; novo(rows); return true; })
      .catch(function () { return false; });
  };
  // Inativa (ativa=false) ou reativa (ativa=true). Quem confere a senha é o banco.
  window.gnLojaStatusDefinir = function (nome, senha, slug, ativa, motivo) {
    var H = { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' };
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_loja_status_definir', {
      method: 'POST', headers: H,
      body: JSON.stringify({ p_nome: nome, p_senha: senha, p_loja: slug, p_ativa: !!ativa, p_motivo: motivo || null })
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) {
        if (!r.ok) throw new Error((b && (b.message || b.hint)) || ('HTTP ' + r.status));
        return b;
      });
    }).then(function (row) {
      return window.gnLojasStatusCarregar().then(function () { return row; });
    });
  };

  // Quem é DA loja inativa (gerente, caixa, estoquista…) não lança mais nada: a tela avisa
  // e para por aí. Mestre e supervisão (loja GERAL) continuam entrando — é por eles que o
  // histórico da loja segue consultável.
  function sessaoDaLojaInativa() {
    try {
      var s = JSON.parse(localStorage.getItem('gn_session_v1') || 'null');
      if (!s || !s.loja || s.loja === 'GERAL' || (s.permissoes && s.permissoes.master)) return null;
      var l = window.gnLojaPorChave(s.loja);
      return l && l.inativa ? l : null;
    } catch (e) { return null; }
  }
  window.gnBloqueioLojaInativa = function () {
    if (typeof document === 'undefined' || !document.body) return;
    var l = sessaoDaLojaInativa(), velho = document.getElementById('gn-loja-inativa-bloqueio');
    if (!l) { if (velho) velho.remove(); return; }
    if (velho) return;
    var d = document.createElement('div');
    d.id = 'gn-loja-inativa-bloqueio';
    d.setAttribute('role', 'alertdialog');
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.92);display:flex;align-items:center;justify-content:center;padding:16px;font-family:system-ui,-apple-system,sans-serif';
    var esc = function (t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    d.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:14px;max-width:420px;width:100%;padding:22px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.4)">' +
      '<div style="font-size:34px">🔒</div>' +
      '<div style="font-size:18px;font-weight:800;margin:6px 0 2px">' + esc(l.display) + '</div>' +
      '<div style="display:inline-block;background:#fee2e2;color:#991b1b;font-weight:800;font-size:12px;letter-spacing:.5px;border-radius:999px;padding:3px 10px;margin:4px 0 10px">' + esc(window.gnLojaInativaTexto(l.userKey)) + '</div>' +
      '<div style="font-size:14px;line-height:1.45;color:#334155">Esta loja encerrou a operação no GN Gestão. Os lançamentos estão suspensos.<br>Todo o histórico foi mantido e continua disponível para a gestão.</div>' +
      '<button type="button" id="gn-loja-inativa-sair" style="margin-top:16px;background:#0f172a;color:#fff;border:0;border-radius:10px;padding:11px 18px;font-weight:700;font-size:14px;cursor:pointer;width:100%">Sair</button></div>';
    document.body.appendChild(d);
    var b = document.getElementById('gn-loja-inativa-sair');
    if (b) b.onclick = function () {
      try { localStorage.removeItem('gn_session_v1'); } catch (e) {}
      location.href = 'gn-home.html';
    };
  }
  // Só num navegador de verdade: algumas suítes carregam este arquivo no Node (window = {}),
  // sem eventos, sem tela e sem por que ir ao banco.
  if (typeof document !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('gn-lojas-status', function () { window.gnBloqueioLojaInativa(); });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { window.gnBloqueioLojaInativa(); });
    else setTimeout(function () { window.gnBloqueioLojaInativa(); }, 0);
    // GN_SB_URL é definido mais abaixo neste arquivo — a leitura sai no próximo ciclo.
    setTimeout(function () { window.gnLojasStatusCarregar(); }, 0);
  }
})();

// ── Entrada de carne que na verdade é contagem ─────────────────────────────
// Caso real (Norte Shopping, semana de 28/09): a loja contou o estoque na terça e lançou o
// mesmo número em três campos — estoque inicial, contagem do dia e ENTRADA do dia. As quatro
// carnes de uma vez. Resultado: 405 kg de entrada que nunca chegaram, e a venda estimada,
// que existe justamente pra apontar perda, apontando 533 kg onde o certo eram 320.
//
// O sinal é simples e forte: entrada idêntica à contagem daquele dia, ou ao estoque inicial.
// Entrega bate nesses números por coincidência quase nunca — ainda mais com casas decimais.
// Entregas de verdade quase sempre chegam pela automação, que grava autoEnt_<dia> junto;
// quando esse par existe e confere, o valor é da automação e não se questiona.
//
// Avisa, nunca bloqueia: quem está com a carne na mão sabe mais do que esta regra.
// Devolve null quando não há suspeita, ou o motivo em texto quando há.
window.gnEntradaCarneSuspeita = function (dadosCarne, dia) {
  if (!dadosCarne || !dia) return null;
  var num = function (v) {
    if (v === undefined || v === null || v === '') return null;
    var n = parseFloat(v);
    return isNaN(n) ? null : n;
  };
  var ent = num(dadosCarne['ent_' + dia]);
  if (ent === null || ent <= 0) return null;

  // Valor que a automação escreveu naquele dia: se a entrada ainda é ele, veio de entrega
  // conferida e não é digitação.
  var auto = num(dadosCarne['autoEnt_' + dia]);
  if (auto !== null && Math.abs(auto - ent) < 0.005) return null;

  var igual = function (a, b) { return a !== null && b !== null && Math.abs(a - b) < 0.005; };
  if (igual(ent, num(dadosCarne[dia])))      return 'igual à contagem deste dia';
  if (igual(ent, num(dadosCarne.inicial)))   return 'igual ao estoque inicial da semana';
  return null;
};

// ── Em que dia a carne chegou (24/12/2026) ─────────────────────────────────
// São Gonçalo: 100 kg confirmados em 24/12, de um pedido marcado pra 18/12, entraram na sexta da
// semana passada. A aba Carnes usava a data MARCADA no pedido e ignorava a resposta da loja em
// "chegou antes da contagem de segunda?". Regra única (Check-list, Lojas › Entrega, Painel e
// acompanhamento), a mesma do estoque: `chegou_em` (respondeu "antes") ou o dia da confirmação.
// Confirmações de antes de GN_CARNE_CHEGADA_DESDE seguem a regra velha: a pergunta não existia,
// e mudar reescreveria semanas fechadas.
window.GN_CARNE_CHEGADA_DESDE = '2026-12-08';
window.gnSegundaDe = function (iso) {
  const d = new Date(iso + 'T12:00:00');
  if (isNaN(d)) return null;
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
window.gnCarneChegada = function (dataEntrega, receb) {
  const plan = String(dataEntrega || '').slice(0, 10) || null;
  const t = receb && receb.validado_em ? new Date(receb.validado_em) : null;
  if (!t || isNaN(t)) return (receb && receb.chegou_em && String(receb.chegou_em).slice(0, 10)) || plan;
  const dia = new Date(t.getTime() - 3 * 3600e3).toISOString().slice(0, 10);   // dia de Brasília
  if (dia < window.GN_CARNE_CHEGADA_DESDE) {
    const velho = String(receb.validado_em).slice(0, 10);
    return !plan || window.gnSegundaDe(velho) === window.gnSegundaDe(plan) ? velho : plan;
  }
  return receb.chegou_em ? String(receb.chegou_em).slice(0, 10) : dia;
};
// Que insumo da aba Entradas é cada carne.
window.GN_CARNE_ENTRADA_MATCH = {
  carne_sol:  { inc:[/CARNE\s*DE\s*SOL/], exc:[] },
  carne_seca: { inc:[/CARNE\s*SECA/],     exc:[] },
  picanha:    { inc:[/PICANHA/],          exc:[/SU[IÍ]NA/] },
  camarao:    { inc:[/CAMAR[AÃ]O/],       exc:[/XIQUE/] },
};
// Janela da consulta de gn_provisoes: a semana da chegada pode não ser a da data marcada.
window.gnCarneJanela = function (semanaIni) {
  const mais = n => { const d = new Date(semanaIni + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  return { de: mais(-42), ate: mais(27), fim: mais(6) };
};
// Entrada de UMA carne em cada dia da semana (kg). entregas: gn_provisoes com gn_recebimentos;
// notas: [{nf (só dígitos), dataNF, qtd}] da aba Entradas, já desta carne e desta semana.
// O dia é o da nota de mesmo número, se ela é desta semana; senão o da chegada. As notas só
// contam sozinhas quando nenhuma entrega chegou na semana — e nunca a nota cuja entrega já
// contou em OUTRA semana (senão a mesma carne entra duas vezes).
window.gnCarneEntradasSemana = function (semanaIni, entregas, notas) {
  const DIA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  const diaDe = iso => DIA[new Date(iso + 'T12:00:00').getDay()];
  const zero = () => ({ seg: 0, ter: 0, qua: 0, qui: 0, sex: 0, sab: 0, dom: 0 });
  const dig = v => String(v == null ? '' : v).replace(/\D/g, '');
  const porEntrega = zero(), porNota = zero(), jaContadas = new Set();
  const daSemana = (notas || []).filter(n => n.dataNF && window.gnSegundaDe(String(n.dataNF).slice(0, 10)) === semanaIni);
  let tem = false;
  // Mesma nota com o mesmo peso QUEBRADO em dois pedidos é a mesma carne confirmada duas vezes
  // (Bangu, 22/12: 199,301 kg em dois pedidos, 13 s de diferença; a contagem subiu uma vez só).
  // Peso redondo repetido não prova nada: conta os dois.
  const vistos = new Set(), linhas = [];
  (entregas || []).forEach(p => [].concat(p.gn_recebimentos || []).forEach(r => {
    const qtd = parseFloat(r && r.qtd_recebida) || 0, chegou = qtd > 0 && window.gnCarneChegada(p.data_entrega, r);
    if (chegou) linhas.push({ r, qtd, chegou });
  }));
  linhas.sort((a, b) => a.chegou < b.chegou ? -1 : a.chegou > b.chegou ? 1 : String(a.r.validado_em || '').localeCompare(String(b.r.validado_em || '')));
  linhas.forEach(({ r, qtd, chegou }) => {
    if (dig(r.nota_numero).length >= 3 && qtd % 1 !== 0 && chegou >= window.GN_CARNE_CHEGADA_DESDE) {
      const chave = dig(r.nota_numero) + '|' + qtd;
      if (vistos.has(chave)) return;
      vistos.add(chave);
    }
    if (window.gnSegundaDe(chegou) !== semanaIni) {
      if (r.validado_em && new Date(r.validado_em) >= new Date(window.GN_CARNE_CHEGADA_DESDE + 'T00:00:00-03:00'))
        [dig(r.nota_numero)].concat(String(r.nota_numero || '').split(/[,;/\-\s]+/).map(dig)).forEach(x => { if (x.length >= 3) jaContadas.add(x); });
      return;
    }
    const nf = dig(r.nota_numero), casada = nf && daSemana.find(n => n.nf === nf);
    porEntrega[diaDe(casada ? String(casada.dataNF).slice(0, 10) : chegou)] += qtd;
    tem = true;
  });
  if (!tem) daSemana.forEach(n => { if (!jaContadas.has(n.nf)) porNota[diaDe(String(n.dataNF).slice(0, 10))] += parseFloat(n.qtd) || 0; });
  const out = tem ? porEntrega : porNota;
  Object.keys(out).forEach(d => { out[d] = Math.round(out[d] * 1000) / 1000; });
  return out;
};
// Põe os dias em checklist_carnes.carnes[corte]. autoEnt_<dia> é o último valor da automação: só
// mexe no dia que ainda está nele (ou vazio); número digitado pela loja fica. forcar = 🔄.
// marcar(campo, limpou) avisa quem guarda o que foi apagado. Devolve se mudou.
window.gnCarneAplicarEntradas = function (cd, totais, forcar, marcar) {
  const m = marcar || function () {};
  let mudou = false;
  Object.keys(totais).forEach(d => {
    const e = 'ent_' + d, a = 'autoEnt_' + d, atual = cd[e], tot = totais[d];
    const vazio = atual === undefined || atual === null || atual === '';
    const daAuto = !vazio && cd[a] !== undefined && Number(atual) === Number(cd[a]);
    if (tot <= 0) {
      if (!forcar && !daAuto) return;
      if (!vazio && Number(atual) !== 0) { cd[e] = ''; m(e, true); mudou = true; }
      if (cd[a] !== undefined) { delete cd[a]; m(a, true); mudou = true; }
      return;
    }
    if (forcar || vazio || daAuto) {
      if (Number(atual) !== tot) mudou = true;
      cd[e] = tot; m(e, false);
    }
    if (cd[a] !== tot) { cd[a] = tot; m(a, false); mudou = true; }
  });
  return mudou;
};

// ── Região de compra (RJ / SP) ─────────────────────────────────────────────
// Itaquera e Guarulhos compram em São Paulo: preço e fornecedor do mesmo item são outros.
// Por isso o catálogo do app Estoque e Pedido é separado por região (gn_catalogo.regiao),
// e o pedido de cada região é um pedido próprio (gn_pedidos.regiao) — assim o de SP nunca
// gera provisão com preço do RJ, nem aparece junto no confirmar.
// Espelha gn_lojas_pedido.regiao, que já marca essas duas como SP. Tudo que não for uma
// dessas duas é RJ, inclusive o Mandacaru (destino interno, nem está em GN_LOJAS) e a
// Maglia — quem não está no mapa cai no padrão em vez de ficar sem região.
window.GN_REGIOES = ['RJ', 'SP'];
window.GN_REGIAO_PADRAO = 'RJ';
window.gnRegiaoLoja = function (chave) {
  const loja = window.gnLojaPorChave(chave);
  return (loja && loja.regiao) || window.GN_REGIAO_PADRAO;
};
window.gnRegiaoLabel = function (r) { return r === 'SP' ? 'São Paulo' : 'Rio de Janeiro'; };

// gn_pedidos.regiao guarda duas coisas ao mesmo tempo: a região de compra E o tipo de
// pedido. O semanal usa 'RJ'/'SP'; o hortifruti tem lote próprio por dia de envio e usa
// 'HORTIFRUTI' (Rio) / 'HORTIFRUTI_SP'. Parece estranho, mas é o que mantém os quatro
// lotes separados sem coluna nova — e o RJ fica com a chave que sempre teve, então nenhum
// pedido de hortifruti já enviado muda de lugar. Desde 10/12/2026 o 🚨 Pedido urgente do
// Compras (aba Urgente do app Pedidos, um por dia) usa 'URGENTE' / 'URGENTE_SP' pelo mesmo
// motivo — quem lê o semanal filtra 'RJ'/'SP' e não o enxerga.
window.gnPedidoRegiaoHortifruti = function (regiao) {
  return regiao === 'SP' ? 'HORTIFRUTI_SP' : 'HORTIFRUTI';
};

// Feriados locais de UMA loja no ano — é o que a loja (e só ela) precisa ver.
window.gnFeriadosLocais = function (chaveLoja, ano) {
  const loja = window.gnLojaPorChave(chaveLoja);
  const mun = loja && loja.municipio;
  if (!mun) return [];
  const info = window.GN_MUNICIPIOS[mun] || {};
  const out = [];
  ((window.GN_FERIADOS_ESTADUAIS || {})[info.uf] || []).forEach(f =>
    out.push({ data: ano + '-' + f.dm, nome: f.nome, tipo: 'estadual', escopo: info.uf, lojas: [] }));
  ((window.GN_FERIADOS_MUNICIPAIS || {})[mun] || []).forEach(f =>
    out.push({ data: ano + '-' + f.dm, nome: f.nome, tipo: 'municipal', escopo: info.nome, lojas: [] }));
  return out;
};

// Linha de contexto do feriado local, usada igual nos três apps que mostram as datas
// especiais (Check-list, Home e Estoque e Pedido).
window.gnFeriadoLocalDetalhe = function (f) {
  if (!f || (f.tipo !== 'municipal' && f.tipo !== 'estadual')) return '';
  if (f.lojas && f.lojas.length) {
    return f.lojas.length <= 3 ? 'só ' + f.lojas.join(', ') : f.escopo + ' · ' + f.lojas.length + ' lojas';
  }
  return f.tipo === 'estadual' ? 'feriado estadual ' + f.escopo : 'feriado municipal · ' + f.escopo;
};

// Mesma coisa pra quem enxerga a rede inteira (Compras e Painel de Gestão): uma linha por
// data, dizendo quais lojas param — sem isso o Compras perderia a data ao montar o pedido
// das outras lojas.
window.gnFeriadosLocaisRede = function (ano) {
  const porChave = {};
  (window.GN_LOJAS || []).filter(l => l.municipio).forEach(loja => {
    window.gnFeriadosLocais(loja.userKey, ano).forEach(f => {
      const k = f.data + '|' + f.nome;
      if (!porChave[k]) porChave[k] = { ...f, lojas: [] };
      porChave[k].lojas.push(loja.display);
    });
  });
  return Object.values(porChave).sort((a, b) => a.data.localeCompare(b.data));
};

// ── Buffet de feijoada e rodízio ───────────────────────────────────────────
// Fonte única dos preços e das regras de dia, usada pelo app Caixa (lançamento da
// quantidade vendida no fechamento) e pelo Painel de Gestão do Home (valor no card da
// loja). Mudar um preço aqui reflete nos dois — nenhum dos apps repete esses números.
window.GN_BUFFET_PRECOS = {
  feijoada: { inteira: 69.90, meia: 34.95 },                 // só sexta e sábado
  rodizio: {
    semana:      { inteira: 79.90, meia: 39.95 },            // segunda a sexta
    fimDeSemana: { inteira: 89.90, meia: 44.95 },            // sábado e domingo
  },
};

// RODÍZIO: lojas onde a quantidade é OBRIGATÓRIA pra fechar o caixa. Nas demais o campo
// aparece igual, mas não trava o fechamento.
window.GN_BUFFET_OBRIGATORIO = ['BOULEVARD', 'BANGU', 'SÃO GONÇALO', 'PEDREIRA', 'CAMPO GRANDE']; // userKey

// A Maglia é operação independente e não trabalha com buffet/rodízio: nem vê o campo.
// Alerta urgente nos apps Lojas e Caixa (gn-alerta-lojas.js): estoquista e caixa confirmam lá os mandados a partir daqui.
window.GN_ALERTA_LOJAS_DESDE = '2026-12-25T03:00:00Z';
window.GN_BUFFET_FORA = ['MAGLIA']; // userKey

// RODÍZIO: lojas que SERVEM rodízio (07/11/2026, definido pelo dono). Nas demais o campo
// de rodízio nem aparece no fechamento do caixa — a Nova América lançou 10 "meias de
// rodízio" em 06/11 e o Rancho 43 em 02/11, sem servirem rodízio; os dois foram zerados.
// A feijoada continua pra toda loja de buffet. GN_BUFFET_OBRIGATORIO é subconjunto daqui.
window.GN_BUFFET_RODIZIO = ['BANGU', 'BOULEVARD', 'ITAQUERA', 'SÃO GONÇALO', 'PEDREIRA', 'CAMPO GRANDE']; // userKey
window.gnBuffetTemRodizio = function(userKey) { return window.GN_BUFFET_RODIZIO.includes(userKey); };

// Quais quantidades travam o fechamento do caixa naquele dia, por loja.
// A FEIJOADA é obrigatória em TODA loja que trabalha com buffet (não depende da lista
// acima), nos dias em que ela é servida; o RODÍZIO só nas lojas de GN_BUFFET_OBRIGATORIO.
// Em ambos os casos, zero é resposta válida — o que trava é o campo em branco, pra
// diferenciar "não vendeu nenhum" de "esqueceu de lançar".
window.gnBuffetCamposObrigatorios = function(userKey, dow) {
  if (window.GN_BUFFET_FORA.includes(userKey)) return [];
  const campos = [];
  if (window.gnBuffetTemFeijoada(dow)) campos.push('feijoada_inteira', 'feijoada_meia');
  if (window.GN_BUFFET_OBRIGATORIO.includes(userKey)) campos.push('rodizio_inteira', 'rodizio_meia');
  return campos;
};

// dow: 0=Dom .. 6=Sáb (use new Date(iso + 'T12:00').getDay(), nunca o UTC).
window.gnBuffetTemFeijoada = function(dow) { return dow === 5 || dow === 6; };
window.gnBuffetPrecoRodizio = function(dow) {
  return (dow === 0 || dow === 6)
    ? window.GN_BUFFET_PRECOS.rodizio.fimDeSemana
    : window.GN_BUFFET_PRECOS.rodizio.semana;
};
window.gnBuffetDow = function(dataISO) { return new Date(dataISO + 'T12:00').getDay(); };

// Converte as quantidades de um fechamento no valor em R$, já usando o preço do dia.
// `qtds` aceita as colunas cruas de gn_caixa_fechamento (feijoada_inteira, feijoada_meia,
// rodizio_inteira, rodizio_meia); null/undefined contam como 0.
window.gnBuffetValores = function(qtds, dow) {
  const n = v => Math.max(0, parseInt(v, 10) || 0);
  const F = window.GN_BUFFET_PRECOS.feijoada, R = window.gnBuffetPrecoRodizio(dow);
  const fI = n(qtds && qtds.feijoada_inteira), fM = n(qtds && qtds.feijoada_meia);
  const rI = n(qtds && qtds.rodizio_inteira),  rM = n(qtds && qtds.rodizio_meia);
  const feijoada = fI * F.inteira + fM * F.meia;
  const rodizio  = rI * R.inteira + rM * R.meia;
  return { feijoadaQtd: fI + fM, rodizioQtd: rI + rM, feijoada, rodizio, total: feijoada + rodizio };
};

// Slug usado em gn_trios_agenda a partir do comKey — helper compartilhado
// entre gn-checklist.html, gn-rh.html e demais apps que consultam bandas/trios.
window.trioLojaSlugByComKey = function(comKey) {
  const l = window.GN_LOJAS.find(x => x.comKey === comKey);
  return l ? l.trioSlug : null;
};

// ── Grupos de cargo compartilhados entre apps ──────────────────────────────
// Fonte única de quem tem quais autorizações. Antes, cada cargo elevado (ex.:
// "administrador") precisava ser adicionado manualmente em ~15 lugares
// espalhados por 7 arquivos — bastava esquecer um pra deixar um app com
// permissão inconsistente. Daqui pra frente, mudar o acesso de um cargo é
// editar só aqui.
// Cargo é texto livre em gn_usuarios, e comparar por igualdade literal já custou caro:
// esta lista de reabertura nasceu com 'sub-gerente', 'subgerente' e 'sub gerente' — três
// grafias que não existem em registro nenhum — enquanto o banco guarda 'sub_gerente'.
// Os 18 sub-gerentes da rede ficaram sem reabrir caixa, sem excluir caixa aberto e sem
// assinar cancelamento, cada um lendo na tela que o cargo deles não tinha permissão.
// Ninguém reporta como bug o que parece regra da empresa.
//
// Daqui pra frente a comparação passa por aqui: hífen, underline, espaço e acento não
// decidem permissão. A lista continua sendo a fonte de QUEM pode; o normalizador só
// impede que a GRAFIA decida.
window.gnCargoNorm = function (c) {
  return String(c || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
};
window.gnCargoEm = function (cargo, lista) {
  const n = window.gnCargoNorm(cargo);
  return !!n && (lista || []).some(c => window.gnCargoNorm(c) === n);
};

window.CARGOS_SUPERVISAO       = ['supervisor','administrador'];          // autorizações idênticas às do supervisor
window.CARGOS_GESTAO           = ['gerente','sub_gerente','supervisor','administrador','compras','mestre']; // acesso amplo de gestão (app Lojas)
window.CARGOS_MASTER_EQUIV     = ['mestre','supervisor','administrador','compras']; // bypass de restrição de horário/acesso (RH, Manutenção)
window.CARGOS_INVENTARIO       = ['mestre','supervisor','administrador','admin','gerente']; // acesso ao GN Inventário
window.CARGOS_REABRIR          = ['admin','administrador','gerente','sub_gerente','supervisor','mestre']; // reabrir caixa fechado
// Quem pode assinar um cancelamento (autorizar) e a declaração de "dia sem cancelamento".
// Aponta pra CARGOS_REABRIR de propósito, em vez de repetir a lista: hoje é a mesma faixa
// — quem responde pela loja — e duplicar o rol é como as duas versões divergem meses
// depois. É decisão de negócio separada; se um dia diferir, muda aqui.
window.CARGOS_CANCELAMENTO     = window.CARGOS_REABRIR;
// Quem assina uma transferência de mesa e a declaração de "dia sem transferência". Mesma
// faixa do cancelamento hoje — aponta pra lá, em vez de repetir a lista, pela mesma razão.
window.CARGOS_TRANSFERENCIA    = window.CARGOS_CANCELAMENTO;

// ── MOTIVO DO CANCELAMENTO: CATEGORIA + DETALHE ───────────────────────────
// Os 28 primeiros cancelamentos registrados deram 28 textos diferentes — agrupar pelo
// motivo escrito não dizia nada. Pior: o campo aceitava qualquer coisa, e a própria dica
// da tela ("Ex: pedido trocado") ensinava a resposta vaga. Campo Grande escreveu
// "Troca de pedido" e "Falta"; a segunda tem cinco letras e não explica cancelamento
// nenhum. Do outro lado, Itaquera escreveu "Cancelou porque não tinha sorvete e pegou
// somente pudim" — a diferença não era a pessoa, era o que o campo pedia.
//
// Agora são dois campos: a CATEGORIA, que é o eixo do relatório, e o DETALHE, que conta o
// caso. As categorias saíram dos motivos reais, não de um palpite — a maior delas (troca
// de pedido/produto) cobre 12 dos 28.
window.GN_CANCEL_CATEGORIAS = [
  'Troca de pedido ou produto',
  'Erro de lançamento',
  'Produto em falta',
  'Cliente desistiu',
  'Problema no produto',
  'Cortesia / acerto com o cliente',
  'Outro',
];

// Mínimo do detalhe. Não é rigor por rigor: corta a resposta de uma palavra ("Falta",
// "Troca", "erro") sem barrar quem escreve curto e direto — "troca de prato" tem 14 e
// "Garçom registrou errado" tem 23, os dois passam.
window.GN_CANCEL_DETALHE_MIN = 10;

// O que vai na tela e no relatório. Linha antiga (sem categoria) mostra só o motivo, que
// é o que ela tem — some a categoria, não some a informação.
window.gnCancelMotivoTexto = function (c) {
  if (!c) return '';
  const cat = String(c.motivo_categoria || c.categoria || '').trim();
  const det = String(c.motivo || '').trim();
  if (cat && det) return cat + ' — ' + det;
  return cat || det || '';
};

// Valida o par categoria+detalhe. Devolve '' quando está bom, ou a frase pronta pra tela.
// Recusa o detalhe que só repete a categoria ("Troca de pedido" dentro de "Troca de
// pedido ou produto"): escolher a categoria não é explicar o caso.
window.gnCancelMotivoFalta = function (categoria, detalhe) {
  const cat = String(categoria || '').trim();
  const det = String(detalhe || '').trim();
  if (!cat) return 'Escolha a categoria do cancelamento.';
  if (!det) return 'Falta dizer o que aconteceu.';
  const norm = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  const nd = norm(det), nc = norm(cat);
  // "Repetir a categoria" é o detalhe que não acrescenta NADA: ou é a categoria dita de
  // outro jeito ("Troca de pedido" dentro de "Troca de pedido ou produto"), ou é a
  // categoria mais duas palavras de enfeite.
  //
  // Conter as palavras da categoria, por si só, não é repetir — "Cliente desistiu porque
  // demorou 40 minutos" começa pela categoria e é exatamente a explicação que se quer.
  // Barrar isso travaria o fechamento de quem está escrevendo certo, que é um estrago
  // maior do que o motivo vago que se quer evitar.
  if (nd && nc) {
    const sobra = nc.indexOf(nd) >= 0 ? '' : nd.split(nc).join('');
    if (sobra.length < 6) return 'O detalhe está repetindo a categoria — conte o que aconteceu no caso.';
  }
  if (det.length < window.GN_CANCEL_DETALHE_MIN)
    return 'Conte o que aconteceu, com um pouco mais de detalhe.';
  return '';
};

// ── DESPESA DE CAIXA: QUANDO "OUTROS" É NA VERDADE FUNCIONÁRIO EXTRA ──────
// Mora aqui porque DOIS apps precisam da mesma resposta e não podem divergir: o Caixa, na
// hora de lançar, pra avisar que a categoria está errada; e o Painel de Gestão, na hora de
// ler, pra não deixar o gasto de fora da aba 👷 Extra. Regra em dois lugares vira duas
// regras — foi o que já aconteceu com o medidor de contraste antes de virar arquivo.
//
// MEDIDO desde 01/10: a Guarulhos lança quase todo extra em "outros", com a descrição
// "EXTRA" ou "dobra fulano" — 31 lançamentos, R$ 4.300. Lendo só a categoria, ela era a
// ÚLTIMA da rede em extra (R$ 500) quando é a PRIMEIRA (R$ 4.800). Campo Grande tem 2
// lançamentos assim e a Pedreira 1.
//
// Conferida nos dois sentidos: o que pega dentro de "outros" é só extra ("EXTRA",
// "extra jonatan", "dobra daniella", "Dobra gerência", "dobra folga gerente" — 34 linhas,
// nenhum falso positivo); o que deixa passar não é extra (mercado, consumação de músicos,
// limpeza de vidros, segurança, filmagem de marketing, premiação, conserto).
//
// Borda de palavra em volta de `extra`/`dobra` pra "extrato", "extração" e "dobradiça"
// nunca entrarem: não existem na base hoje, mas o campo é livre e amanhã existem.
//
// FORA DE PROPÓSITO: "dias trabalhados" (3 linhas, R$ 852). Pagamento de dias tanto pode
// ser extra quanto acerto de quem saiu — chutar mudaria o número de uma loja sem ninguém
// ter decidido.
window.GN_DESPESA_EXTRA_RX = /(^|[^0-9a-zà-ú])(extras?|dobra[sr]?)([^0-9a-zà-ú]|$)/i;

// O texto do lançamento descreve um extra? Olha descrição e justificativa juntas: quando a
// descrição vem vazia (244 de 1.297 desde 01/10), é a justificativa que diz o que foi.
window.gnDespesaTextoDeExtra = function (nome, justificativa) {
  return window.GN_DESPESA_EXTRA_RX.test(String(nome || '') + ' ' + String(justificativa || ''));
};

// Esta despesa conta como funcionário extra? Vale pra quem LÊ (Painel de Gestão).
window.gnDespesaEhExtra = function (d) {
  if (!d) return false;
  if (d.categoria === 'funcionario_extra') return true;
  if (d.categoria !== 'outros') return false;
  return window.gnDespesaTextoDeExtra(d.nome, d.justificativa);
};

// A categoria escolhida está errada pro que foi escrito? Vale pra quem ESCREVE (Caixa).
// Devolve a categoria certa, ou '' quando não há o que corrigir. Só opina sobre "Outros":
// quem escolheu uma categoria específica escolheu de propósito, e ficar palpitando em cima
// disso treina a pessoa a ignorar o aviso — que é como um aviso morre.
window.gnDespesaCategoriaSugerida = function (categoria, nome, justificativa) {
  if (categoria !== 'outros') return '';
  return window.gnDespesaTextoDeExtra(nome, justificativa) ? 'funcionario_extra' : '';
};

// ── TRANSFERÊNCIA DE MESA ─────────────────────────────────────────────────
// A regra da casa: transferência só vale entre mesas com consumo de verdade — cliente que
// mudou de lugar, mesas que se juntaram. Usar transferência pra "guardar" um item lançado
// errado e tentar vender depois é proibido: quando não vende, vira cancelamento tardio e
// desperdício, e aí já passou do ponto de alguém responder por aquilo.
//
// Sem categoria fixa aqui, ao contrário do cancelamento: lá as sete categorias saíram de
// 28 registros reais, e inventar uma lista antes de existir um único registro seria
// chutar o eixo do relatório. O mínimo do texto fica, que é o que barra o "erro" de uma
// palavra; a categoria entra depois, com os motivos que a rede escrever de verdade.
window.GN_TRANSF_MOTIVO_MIN = 10;

window.gnTransfMotivoFalta = function (motivo) {
  const det = String(motivo || '').trim();
  if (!det) return 'Falta o motivo da transferência.';
  if (det.length < window.GN_TRANSF_MOTIVO_MIN)
    return 'Diga o motivo da transferência com um pouco mais de detalhe.';
  return '';
};

// Mesa de origem e destino não podem ser a mesma: "transferir a mesa 12 pra mesa 12" é
// registro que não descreve transferência nenhuma.
window.gnTransfMesasFalta = function (origem, destino) {
  const o = String(origem || '').trim(), d = String(destino || '').trim();
  if (!o && !d) return 'Falta a mesa de origem e a de destino.';
  if (!o) return 'Falta a mesa de origem.';
  if (!d) return 'Falta a mesa de destino.';
  if (o.toUpperCase() === d.toUpperCase()) return 'Origem e destino são a mesma mesa.';
  return '';
};
window.CARGOS_RH_LIVRE         = ['mestre','supervisor','administrador','compras','admin','gerente']; // sem restrição de horário no GN RH
window.CARGOS_CAIXA_BYPASS     = ['gerente','mestre','admin'];            // bypass de permissão no módulo Caixa (Home)
window.CARGOS_PUSH_TODAS_LOJAS = ['compras','supervisor','administrador','mestre']; // push notification sem filtro de loja
window.CARGOS_ALTERNAR_LOJA    = ['compras','supervisor','administrador']; // pode alternar loja ativa no app Lojas

// ── Log de erro compartilhado para sincronizações entre apps ──────────────
// Antes, falhas nesses pontos (fetch que retorna HTTP não-ok, ex.: tabela
// renomeada/removida, ou exceção de rede) eram engolidas em silêncio por
// `.catch(()=>[])`/`.catch(()=>({}))`, sem deixar rastro nenhum — foi assim
// que o card de manutenções do Painel de Gestão ficou incorreto por tempo
// indeterminado até alguém comparar manualmente com o app Manutenção.
// gnFetchJson loga no console (contexto + causa) sempre que a resposta não
// for ok ou a requisição falhar, mas mantém o mesmo fallback de antes —
// nenhum comportamento visível muda, só passa a ficar rastreável.
window.gnLogError = function(context, err) {
  console.error('[GN:' + context + ']', (err && err.message) ? err.message : err);
};
// ── ENDEREÇO DO SUPABASE, FONTE ÚNICA ──────────────────────────────────────────────
// Os 13 apps declaram isto cada um do seu jeito (SB_KEY, SUPA_KEY, SB_ANON) dentro do
// próprio <script>. Quem é carregado de fora — como a trava de presença — dependia de
// adivinhar o nome E de o script do app ter executado até o fim: app que quebra antes
// deixava a trava sumir calada, que é pior que trava nenhuma, porque parece que está
// valendo. Aqui o endereço existe antes de qualquer app, e não depende de nenhum deles.
// A chave é a anon, pública por desenho deste projeto — ela já está nos 13 arquivos.
window.GN_SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
window.GN_SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

// Pede só os pedaços do all_data que a tela usa (25/12/2026: o Pedidos e o Painel baixavam os 16 MB de todas
// as lojas pra ler 88 KB). gnCampos monta o select; gnComAllData devolve a linha no formato de sempre
// ({ loja, all_data: {…} }) e campo que a loja não tem continua ausente. Só pra MOSTRAR: quem grava o
// all_data precisa da linha inteira (gnAllDataMudar).
window.gnCampos = function(...campos) { return campos.map(c => c + ':all_data->' + c).join(','); };
window.gnComAllData = function(dado) {
  const um = r => {
    if (!r || typeof r !== 'object' || r.all_data !== undefined) return r;
    const out = { all_data: {} };
    Object.keys(r).forEach(k => { if (k === 'loja') out.loja = r.loja; else if (r[k] !== null) out.all_data[k] = r[k]; });
    return out;
  };
  return Array.isArray(dado) ? dado.map(um) : um(dado);
};
// Mesma leitura pedida por vários cartões na abertura = UM download (25/12/2026: a Página Inicial baixava
// a escala da loja 6 vezes e a linha do Lojas 8 vezes, quase no mesmo instante). Só junta pedidos IGUAIS
// que ainda estão no ar e começaram há menos de 5 s; terminou, o próximo lê o banco de novo. Não é cache.
// Cada chamada recebe a própria Response, então ninguém mexe no objeto do outro. Só para leitura que
// MOSTRA: quem lê para gravar (rev, gnLinhaMudar) continua com fetch direto.
const _gnJunto = new Map();
window.gnFetchJunto = function(url, opts) {
  const h = (opts && opts.headers) || {}, k = url + '|' + JSON.stringify(h), ja = _gnJunto.get(k);
  let p = ja && Date.now() - ja.t < 5000 ? ja.p : null;
  if (!p) {
    p = fetch(url, { headers: h }).then(async r => {
      if (!r || typeof r.arrayBuffer !== 'function' || typeof Response !== 'function') return () => r;
      const corpo = await r.arrayBuffer(), vazio = r.status === 204 || r.status === 304;
      return () => new Response(vazio ? null : corpo, { status: r.status, statusText: r.statusText, headers: r.headers });
    });
    const eu = { p, t: Date.now() }, sai = () => { if (_gnJunto.get(k) === eu) _gnJunto.delete(k); };
    _gnJunto.set(k, eu); p.then(sai, sai);
  }
  return p.then(copia => copia());
};
// Releitura barata de linha grande (26/12/2026). `gn_lojas` e `gn_comissoes` têm `rev`, que sobe a cada gravação:
// na 1ª vez baixa a linha e guarda o texto na memória da página; nas seguintes pergunta só `loja,rev` e baixa de novo
// apenas a loja cujo número mudou. O dado é sempre o do banco agora — não é cache por tempo. Cada chamada recebe a
// própria cópia (JSON.parse), então quem mexe no objeto não atinge o outro. Linha sem `rev` na resposta = nada guardado.
const _gnLinhas = new Map(), _gnLinhasIndo = new Map();
window.gnLinhasLer = function(url, headers, junto, buscar) {
  const ja = junto && _gnLinhasIndo.get(url);
  if (ja && Date.now() - ja.t < 5000) return ja.p.then(f => f());
  const p = _gnLinhasBuscar(url, headers, buscar || fetch);
  if (junto) {
    const eu = { p, t: Date.now() }, sai = () => { if (_gnLinhasIndo.get(url) === eu) _gnLinhasIndo.delete(url); };
    _gnLinhasIndo.set(url, eu); p.then(sai, sai);
  }
  return p.then(f => f());
};
async function _gnLinhasBuscar(url, headers, buscar) {
  const m = /([?&])select=([^&]*)/.exec(url), sel = m[2].split(',');
  const pedir = async u => {
    const r = await buscar(u, { headers });
    if (!r.ok) throw new Error('HTTP ' + r.status + ' — ' + u);
    return r.json();
  };
  const com = s => url.replace(m[0], m[1] + 'select=' + s);
  const cheia = com([...sel, ...['loja', 'rev'].filter(c => !sel.includes(c))].join(','));
  const limpa = txt => { const r = JSON.parse(txt); if (!sel.includes('rev')) delete r.rev; return r; };
  const tem = _gnLinhas.get(url);
  if (tem) {
    const revs = await pedir(com('loja,rev'));
    if (Array.isArray(revs) && revs.every(r => r && r.rev != null)) {
      const mudou = revs.filter(r => !tem.has(r.loja) || tem.get(r.loja).rev !== r.rev).map(r => r.loja);
      if (mudou.length <= revs.length / 2) {
        const novas = mudou.length ? await pedir(cheia + '&loja=in.(' + mudou.map(l => encodeURIComponent('"' + l + '"')).join(',') + ')') : [];
        const por = new Map(novas.map(r => [r.loja, { rev: r.rev, txt: JSON.stringify(r) }]));
        const agora = new Map();
        revs.forEach(r => { const x = por.get(r.loja) || (mudou.includes(r.loja) ? null : tem.get(r.loja)); if (x) agora.set(r.loja, x); });
        if (agora.size === revs.length) { _gnLinhas.set(url, agora); return () => [...agora.values()].map(x => limpa(x.txt)); }
      }
    }
  }
  const rows = await pedir(cheia);
  if (Array.isArray(rows) && rows.length && rows.every(r => r && r.loja && r.rev != null)) {
    const novo = new Map(rows.map(r => [r.loja, { rev: r.rev, txt: JSON.stringify(r) }]));
    if (novo.size === rows.length) { _gnLinhas.set(url, novo); return () => [...novo.values()].map(x => limpa(x.txt)); }
  }
  const txt = JSON.stringify(rows);
  return () => JSON.parse(txt);
}
// fetchOpts.gnJunto: usa a leitura junta acima. fetchOpts.gnRev: linha de gn_lojas/gn_comissoes, só baixa se mudou.
window.gnFetchJson = async function(url, headers, context, fallback, fetchOpts) {
  try {
    if (fetchOpts && fetchOpts.gnRev) return await window.gnLinhasLer(url, headers, fetchOpts.gnJunto, fetchOpts.gnBuscar);
    const r = fetchOpts && fetchOpts.gnJunto ? await window.gnFetchJunto(url, { headers })
      : await fetch(url, Object.assign({ headers }, fetchOpts));
    if (!r.ok) { window.gnLogError(context, 'HTTP ' + r.status + ' — ' + url); return fallback; }
    return await r.json();
  } catch (e) {
    window.gnLogError(context, e);
    return fallback;
  }
};

// Sobe uma foto (data URI base64, já comprimida no cliente) pro bucket gn-fotos do
// Storage e devolve a URL pública — padrão compartilhado pra ir substituindo, app por
// app, o armazenamento de foto como base64 direto em coluna/JSON. `pasta` organiza por
// funcionalidade (ex.: 'manut-gastos', 'caixa-fechamento'). Lança erro se falhar —
// quem chama decide se aborta o salvamento ou segue sem foto.
window.gnUploadFotoStorage = async function(supaUrl, supaKey, pasta, dataUri) {
  const m = /^data:([^;]+);base64,(.*)$/.exec(dataUri || '');
  if (!m) throw new Error('Formato de foto inválido');
  const mime = m[1];
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const ext = mime.split('/')[1] || 'jpg';
  const nome = pasta + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 9) + '.' + ext;
  const r = await fetch(supaUrl + '/storage/v1/object/gn-fotos/' + nome, {
    method: 'POST',
    headers: { apikey: supaKey, Authorization: 'Bearer ' + supaKey, 'Content-Type': mime },
    body: bytes,
  });
  if (!r.ok) throw new Error('Falha ao subir foto (HTTP ' + r.status + ')');
  return supaUrl + '/storage/v1/object/public/gn-fotos/' + nome;
};

// Remove uma foto do Storage a partir da URL pública salva (best-effort — chamado ao
// excluir o registro dono da foto; falha aqui não deve travar a exclusão do registro).
window.gnDeleteFotoStorage = async function(supaUrl, supaKey, url) {
  const prefixo = supaUrl + '/storage/v1/object/public/gn-fotos/';
  if (!url || !url.startsWith(prefixo)) return;
  const caminho = url.slice(prefixo.length);
  try {
    await fetch(supaUrl + '/storage/v1/object/gn-fotos/' + caminho, {
      method: 'DELETE',
      headers: { apikey: supaKey, Authorization: 'Bearer ' + supaKey },
    });
  } catch (e) {
    window.gnLogError('storage:delete', e);
  }
};

// Escapa texto livre antes de inserir em innerHTML (nomes, observações, motivos etc.)
// — evita que caracteres como <, >, & quebrem o layout ou injetem HTML.
// Redesenho automático sem atropelar quem está usando (28/11/2026).
// Vários apps redesenham a tela inteira sozinhos (sincronização a cada 20–25 s, alerta a cada
// 15 s, carga do Painel terminando): o que estava sendo DIGITADO sumia (pool do rateio, Campo
// Grande) e a leitura voltava pro topo. gnPreservarUI(container, redesenhar) guarda o campo em
// que a pessoa está — valor, cursor, foco — e a rolagem da página; redesenha; e devolve. Só o
// campo FOCADO é preservado: depois de um clique em "Salvar"/"Criar" o foco já saiu do campo, e
// o redesenho que limpa o formulário de propósito continua limpando.
window.gnPreservarUI = function (container, redesenhar, opts) {
  opts = opts || {};
  var chave = function (el) {
    if (el.id) return '#' + el.id;
    var dono = el.closest && el.closest('[data-id],[data-loja],[data-k]');
    var base = dono ? (dono.getAttribute('data-id') || dono.getAttribute('data-loja') || dono.getAttribute('data-k')) : '';
    var attrs = Array.prototype.filter.call(el.attributes, function (a) { return a.name.indexOf('data-') === 0; })
      .map(function (a) { return a.name + '=' + a.value; }).join(',');
    return [base, el.tagName, el.className, attrs, el.name || '', el.placeholder || ''].join('|');
  };
  var achar = function (raiz, k, n) {
    var achados = Array.prototype.filter.call(raiz.querySelectorAll('input,textarea,select'), function (x) { return chave(x) === k; });
    return achados[n] || null;
  };
  var foco = null, ae = document.activeElement;
  try {
    // Só campo de DIGITAR (ver gnDigitandoEm): seletor, data e caixa de marcar mudam com um toque e
    // o redesenho tem que mostrar o valor novo — devolver o antigo desfazia a escolha (mês do Painel).
    if (container && ae && ae !== document.body && container.contains(ae) && window.gnDigitandoEm && window.gnDigitandoEm(container)) {
      var k = chave(ae);
      var irmaos = Array.prototype.filter.call(container.querySelectorAll('input,textarea,select'), function (x) { return chave(x) === k; });
      foco = { k: k, n: irmaos.indexOf(ae), v: ae.value, c: ae.checked, s: null, e: null };
      try { foco.s = ae.selectionStart; foco.e = ae.selectionEnd; } catch (e) {}
    }
  } catch (e) { foco = null; }
  var sx = window.scrollX, sy = window.scrollY;
  redesenhar();
  try {
    if (foco && container) {
      var el = achar(container, foco.k, Math.max(0, foco.n));
      if (el) {
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = foco.c;
        else if (el.value !== foco.v) el.value = foco.v;
        el.focus({ preventScroll: true });
        try { if (foco.s != null) el.setSelectionRange(foco.s, foco.e); } catch (e) {}
      }
    }
    if (opts.rolagem !== false && Math.abs(window.scrollY - sy) > 1) window.scrollTo(sx, sy);
  } catch (e) {}
};

// Adiar o redesenho automático enquanto a pessoa DIGITA (28/11/2026). Redesenhar tira o campo
// da tela — e o navegador trata isso como "saiu do campo": o app gravava o valor pela metade
// (pool do rateio: 1500 em vez de 15000). Se há um campo de digitação focado dentro do
// container, não redesenha agora: marca e refaz logo depois que a pessoa sair do campo.
// Seletor, caixa de marcar e data não contam — mudam com um toque e têm que refletir na hora.
window.gnDigitandoEm = function (container) {
  var a = document.activeElement;
  if (!container || !a || a === document.body || !container.contains(a)) return false;
  if (a.tagName === 'TEXTAREA') return true;
  if (a.tagName !== 'INPUT') return false;
  return ['text', 'search', 'number', 'tel', 'email', 'url', 'password', ''].indexOf(String(a.type || '').toLowerCase()) >= 0;
};
window.gnAdiarSeDigitando = function (container, refazer) {
  if (!window.gnDigitandoEm(container)) return false;
  if (!container.__gnAdiado) {
    container.__gnAdiado = true;
    container.addEventListener('focusout', function aoSair() {
      setTimeout(function () {
        if (window.gnDigitandoEm(container)) return;            // pulou pra outro campo: espera mais
        container.removeEventListener('focusout', aoSair);
        container.__gnAdiado = false;
        try { refazer(); } catch (e) {}
      }, 0);
    });
  }
  return true;
};

window.escapeHtml = function(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

// ── Compartilhado entre gn-comissoes e gn-comissoes-mestra ────────────────
const ADM = 50;

function fmtBRL(v) {
  if (isNaN(v) || v == null) v = 0;
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
}
function fmtBRLShort(v) {
  if (isNaN(v) || v == null) v = 0;
  return 'R$ ' + new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
}
function fmtBRLDia(v) {
  if (isNaN(v) || v == null || v === 0) return '—';
  return new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
}
function parseBRL(v) {
  if (!v) return 0;
  v = String(v).trim().replace(/R\$\s*/g, '').trim();
  // "1.500" é mil e quinhentos, não um real e cinquenta (25/12/2026). "1500.5" segue sendo centavos.
  if (/^\d{1,3}(\.\d{3})+$/.test(v)) v = v.replace(/\./g, '');
  if (v.includes(',') && v.includes('.')) {
    if (v.lastIndexOf(',') > v.lastIndexOf('.')) v = v.replace(/\./g, '').replace(',', '.');
    else v = v.replace(/,/g, '');
  } else if (v.includes(',')) {
    const parts = v.split(',');
    if (parts[parts.length - 1].length <= 2) v = v.replace(',', '.');
    else v = v.replace(/,/g, '');
  }
  return parseFloat(v) || 0;
}

// Quanto da cota do dia cada tipo de contrato leva. O Jovem Aprendiz leva METADE do dia
// trabalhado; a outra metade não some nem fica com ele — cai no pool e vai pra
// distribuição dos demais (ele nunca entra nesse rateio, ver `elegivel` em calcSemana).
// Como poolRateio = baseTotal - sumAF, reduzir a cota dele já joga a metade liberada no
// pool sozinha, sem precisar de nenhuma transferência à parte.
window.GN_GORJETA_FATOR_DIA = { 'JOVEM APRENDIZ': 0.5 };
// A regra da meia cota vale da semana 38 (14/09 a 20/09/2026) EM DIANTE. Semanas
// anteriores continuam calculando como sempre calcularam, senão abrir uma semana já paga
// mostraria um valor diferente do que a loja efetivamente pagou na época — o app não
// guarda foto do que foi pago, recalcula tudo na hora a partir dos dados crus.
// O número aqui é o ÍNDICE interno da semana (a chave usada em all_data), que é o número
// mostrado na tela menos 2: semana 38 na tela = índice 36.
window.GN_GORJETA_JA_METADE_DESDE_SEM = 36;
// `semIdx` ausente = semana não identificada; nesse caso vale a regra NOVA, que é a regra
// corrente do negócio — o corte acima é uma cortesia com o histórico, não o padrão.
window.gnGorjetaFatorDia = function(tipo, semIdx) {
  const f = window.GN_GORJETA_FATOR_DIA[tipo];
  if (typeof f !== 'number') return 1;
  // null/undefined/'' são "semana não identificada" — não podem virar Number(null)===0 e
  // cair no lado ANTIGO do corte, que é o oposto do padrão que queremos.
  if (semIdx === null || semIdx === undefined || semIdx === '') return f;
  const idx = Number(semIdx);
  if (Number.isFinite(idx) && idx < window.GN_GORJETA_JA_METADE_DESDE_SEM) return 1;
  return f;
};

// ── MEIO TURNO ────────────────────────────────────────────────────────────────────────
// Um dia de meio turno paga uma FRAÇÃO da cota daquele dia: 70% no turno dia, 30% no
// turno noite. O que não foi pago não some nem fica com a pessoa — cai no pool e vai pro
// rateio de quem tem direito, pelo mesmo caminho do Jovem Aprendiz acima: como
// poolRateio = baseTotal - sumAF, reduzir a cota já joga a diferença no pool sozinha, sem
// nenhuma transferência à parte.
//
// Quem fez meio turno continua contando como UMA PESSOA INTEIRA no divisor do dia (ela
// trabalhou), continua elegível ao rateio, e aquele dia pesa 0,7/0,3 também no rateio, em
// vez de 1 — proporcional ao que foi trabalhado dos dois lados.
//
// Não tem corte por semana como o do Jovem Aprendiz: o meio turno é opção nova, nenhuma
// semana antiga tem dia marcado assim, então não há histórico pra reinterpretar.
window.GN_MEIO_TURNO_FATOR = { DIA: 0.7, NOITE: 0.3 };
window.gnMeioTurnoFator = function (turno) {
  return window.GN_MEIO_TURNO_FATOR[turno === 'NOITE' ? 'NOITE' : 'DIA'];
};
// Turno é gravado por dia, em f.turnos[d]. Func gravado antes desse campo existir, ou dia
// sem turno escolhido, vale DIA — que é o que a tela já mostra marcado.
window.gnTurnoDoDia = function (f, d) {
  return (f && f.turnos && f.turnos[d]) === 'NOITE' ? 'NOITE' : 'DIA';
};
// Quanto aquele DIA vale pra essa pessoa, juntando o fator do contrato (Jovem Aprendiz) e
// o do meio turno. Um Jovem Aprendiz em meio turno dia leva 0,5 × 0,7.
window.gnFatorDoDia = function (f, d, fatorContrato) {
  if (!f || !f.dias || f.dias[d] !== 'MEIO TURNO') return fatorContrato;
  return fatorContrato * window.gnMeioTurnoFator(window.gnTurnoDoDia(f, d));
};
// Status que PAGAM cota do dia, e status que contam como dia trabalhado pro rateio. Eram
// duas listas escritas à mão em seis arquivos; aqui elas têm nome, e o meio turno entra
// nas duas de uma vez.
// Regra combinada no CLAUDE.md: mudança pedida sem citar a Maglia pelo nome vale só pras
// 11 lojas originais. O pedido do meio turno não citou, então a opção não aparece pra ela
// — basta tirar daqui pra liberar, em qualquer um dos apps de uma vez.
window.GN_MEIO_TURNO_FORA = ['MAGLIA'];
// Mesma regra pro registro de cancelamentos no fechamento de caixa: o pedido não citou a
// Maglia, então a seção não aparece pra ela.
window.GN_CANCELAMENTO_FORA = ['MAGLIA'];
// Transferência de mesa segue a mesma faixa de lojas do cancelamento. A Maglia fica de
// fora pelo mesmo motivo de lá — e porque a regra foi pedida pras lojas da rede, sem citar
// ela (ver CLAUDE.md).
window.GN_TRANSFERENCIA_FORA = ['MAGLIA'];
// Declaração de "dia sem nota sem 10%" no fechamento de caixa: mesma faixa de lojas das
// duas de cima. A Maglia fica de fora pelo mesmo motivo — o pedido foi pelas lojas da
// rede, sem citar ela (ver CLAUDE.md) — e, na prática, ela não fecha caixa neste app:
// zero fechamentos na base.
window.GN_SEM10_FORA = ['MAGLIA'];
// Uma comparação só pras duas listas (e pras próximas): a chave da loja chega com caixa e
// espaços variando conforme o app, e cada cópia dessa comparação é uma chance de divergir.
window.gnLojaForaDe = function (lista, loja) {
  if (!loja) return false;   // sem loja definida, não escondo nada
  const alvo = String(loja).trim().toUpperCase();
  return (lista || []).some(k => String(k).trim().toUpperCase() === alvo);
};
window.gnMeioTurnoLiberado = function (loja) {
  return !window.gnLojaForaDe(window.GN_MEIO_TURNO_FORA, loja);
};
window.gnCancelamentoLiberado = function (loja) {
  return !window.gnLojaForaDe(window.GN_CANCELAMENTO_FORA, loja);
};
window.gnTransferenciaLiberada = function (loja) {
  return !window.gnLojaForaDe(window.GN_TRANSFERENCIA_FORA, loja);
};
// Garçom da nota sem 10% escolhido da escala (gn-caixa.html, _carregarGarconsEscala). A
// Maglia fica de fora porque o pedido não citou ela (ver CLAUDE.md): continua digitando.
window.GN_GARCOM_LISTA_FORA = ['MAGLIA'];
window.gnSem10Liberado = function (loja) {
  return !window.gnLojaForaDe(window.GN_SEM10_FORA, loja);
};
// "Dia sem delivery" no fechamento de caixa (13/12/2026). O Norte Shopping fechou três
// noites seguidas (10 a 12/12) sem lançar o "Pagamento online" do sistema — R$ 219,81 e
// R$ 999,14 — e o relatório saiu com delivery zerado sem ninguém perceber: zero lançado e
// "não teve" eram a mesma linha em branco. Maglia fora pelo mesmo motivo das de cima.
window.GN_SEM_DELIVERY_FORA = ['MAGLIA'];
// Lojas que lançam o delivery do dia inteiro no caixa da NOITE: no caixa do DIA a pergunta
// não é feita (no Norte, 25 caixas do DIA desde 01/11 e nenhum com delivery — tudo vai na
// noite). Nas outras lojas o caixa do dia é o único do dia e pergunta normal.
window.GN_DELIVERY_SO_NOITE = ['NORTE SHOPPING'];
// Só cobra caixa a partir desta data: fechamento antigo reimpresso não ganha a linha de
// "sem declaração", porque a declaração não existia quando ele fechou.
window.GN_SEM_DELIVERY_DESDE = '2026-12-13';
window.gnSemDeliveryExigido = function (loja, turno, data) {
  if (data && String(data).slice(0, 10) < window.GN_SEM_DELIVERY_DESDE) return false;
  if (window.gnLojaForaDe(window.GN_SEM_DELIVERY_FORA, loja)) return false;
  if (String(turno || '').trim().toUpperCase() === 'DIA'
      && window.gnLojaForaDe(window.GN_DELIVERY_SO_NOITE, loja)) return false;
  return true;
};

// ── GRAVAR SEM APAGAR O QUE OUTRO APARELHO ACABOU DE GRAVAR (23/12/2026) ─────────────
// gn_lojas e gn_comissoes guardam tudo da loja numa linha só. Ler → mudar → gravar a linha
// inteira apagava o que outro app gravasse entre a leitura e a gravação (com internet lenta,
// segundos). A coluna `rev` sobe 1 a cada gravação (trigger gn_rev): só grava se a linha ainda
// for a que foi lida; senão relê e refaz a mudança em cima da nova.
//   mudar(linha) devolve o corpo do PATCH, ou null pra desistir. Roda de novo a cada tentativa,
//   sempre com a linha recém-lida: não pode ter efeito fora dela.
window.gnLinhaMudar = async function (o) {
  const H = { apikey: o.key, Authorization: 'Bearer ' + o.key, 'Content-Type': 'application/json' };
  const pedir = async (rota, opts) => {
    const ctl = new AbortController(), rel = setTimeout(() => ctl.abort(), 30000);
    try {
      const r = await fetch(o.url + '/rest/v1/' + rota, Object.assign({ signal: ctl.signal }, opts));
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const t = await r.text();
      return t ? JSON.parse(t) : null;
    } finally { clearTimeout(rel); }
  };
  for (let i = 0; i < 8; i++) {
    const rows = await pedir(o.tabela + '?' + o.filtro + '&select=' + o.colunas + ',rev', { headers: H });
    const linha = rows && rows[0];
    if (!linha) {
      const novo = o.criar && o.criar();
      if (!novo) return null;
      await pedir(o.tabela, { method: 'POST', headers: Object.assign({ Prefer: 'return=minimal' }, H), body: JSON.stringify(novo) });
      return novo;
    }
    const rev = linha.rev, lido = o.tabela === 'gn_comissoes' && rev != null ? JSON.stringify(linha.all_data || {}) : null;
    const corpo = await o.mudar(linha);
    if (!corpo) return null;
    if (lido && corpo.all_data && o.loja) {      // Escala: só a semana que mudou
      const ctl = new AbortController(), rel = setTimeout(() => ctl.abort(), 30000);
      let g; try { g = await window.gnComissoesGravar({ url: o.url, key: o.key, loja: o.loja, rev: rev, antes: lido, depois: corpo.all_data, por: corpo.updated_by, signal: ctl.signal }); } finally { clearTimeout(rel); }
      if (g && g.ok) return corpo;
      if (g) { await new Promise(z => setTimeout(z, 60 + Math.random() * 240 * (i + 1))); continue; }
    }
    const cond = rev != null;
    const res = await pedir(o.tabela + '?' + o.filtro + (cond ? '&rev=eq.' + rev + '&select=rev' : ''),
      { method: 'PATCH', headers: Object.assign({ Prefer: cond ? 'return=representation' : 'return=minimal' }, H), body: JSON.stringify(corpo) });
    if (!cond || !Array.isArray(res) || res.length) return corpo;
    await new Promise(z => setTimeout(z, 60 + Math.random() * 240 * (i + 1)));
  }
  throw new Error('outro aparelho está gravando ao mesmo tempo — tente de novo');
};
// ── ESCALA: SÓ A SEMANA QUE MUDOU (31/12/2026) ──────────────────────────────────────
// Cada toque reenviava as semanas todas (Bangu: 2,9 MB). Agora vão só as chaves de cima do all_data
// que mudaram, por rpc gn_comissoes_gravar, com a mesma trava do `rev`.
//   antes = o que foi LIDO do banco (texto ou objeto que ninguém mexeu depois); depois = como tem que ficar.
// Devolve { ok:true, rev } (gravou, ou não havia o que gravar), { ok:false } (alguém gravou antes: reler)
// ou null (função fora do ar: quem chamou grava a linha inteira, como sempre). Erro de rede é exceção.
window.gnMudouDeCima = function (antes, depois) {
  const a = (typeof antes === 'string' ? JSON.parse(antes) : antes) || {}, d = JSON.parse(JSON.stringify(depois || {}));
  const igual = (x, y) => {
    if (x === y) return true;
    if (!x || !y || typeof x !== 'object' || typeof y !== 'object' || Array.isArray(x) !== Array.isArray(y)) return false;
    if (Array.isArray(x)) return x.length === y.length && x.every((v, i) => igual(v, y[i]));
    const k = Object.keys(x);
    return k.length === Object.keys(y).length && k.every(c => c in y && igual(x[c], y[c]));
  };
  const mudou = {};
  Object.keys(d).forEach(k => { if (!(k in a) || !igual(a[k], d[k])) mudou[k] = d[k]; });
  return { mudou: mudou, tirar: Object.keys(a).filter(k => !(k in d)) };
};
window.gnComissoesGravar = async function (o) {
  const m = window.gnMudouDeCima(o.antes, o.depois);
  if (!Object.keys(m.mudou).length && !m.tirar.length) return { ok: true, rev: o.rev, nada: true };
  const r = await fetch(o.url + '/rest/v1/rpc/gn_comissoes_gravar', Object.assign({
    method: 'POST', headers: { apikey: o.key, Authorization: 'Bearer ' + o.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_loja: o.loja, p_rev: o.rev, p_mudou: m.mudou, p_tirar: m.tirar, p_por: o.por || null }),
  }, o.signal ? { signal: o.signal } : {}));
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json().catch(() => null);
  return j && typeof j.ok === 'boolean' ? j : null;
};
// O mesmo, pra all_data de uma loja. mudar(allData) devolve o all_data novo (ou null).
window.gnAllDataMudar = function (o) {
  return window.gnLinhaMudar({
    url: o.url, key: o.key, loja: o.loja, tabela: o.tabela || 'gn_lojas', filtro: 'loja=eq.' + encodeURIComponent(o.loja), colunas: 'all_data',
    mudar: async linha => { const n = await o.mudar(linha.all_data || {}); return n ? Object.assign({ all_data: n }, o.extra || {}) : null; },
    criar: o.criar ? () => ({ loja: o.loja, all_data: o.mudar({}) }) : null,
  });
};
// Junta duas edições da mesma origem: o que só eu mudei vale o meu, o que só o outro mudou vale
// o dele, os dois mudaram o mesmo campo vale o meu. `vazioIgual`: '' e ausente são a mesma coisa.
window.gnMesclar3 = function (base, meu, deles, vazioIgual) {
  const v = x => (x === undefined || (vazioIgual && (x === '' || x === null))) ? undefined : x;
  const ehObj = o => o && typeof o === 'object' && !Array.isArray(o);
  const igual = (a, b) => {
    a = v(a); b = v(b);
    if (a === b) return true;
    if (a == null || b == null || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => igual(x, b[i]));
    return Object.keys(Object.assign({}, a, b)).every(k => igual(a[k], b[k]));
  };
  const comId = a => Array.isArray(a) && a.every(x => ehObj(x) && x.id != null) && new Set(a.map(x => String(x.id))).size === a.length;
  const junta = (b, m, d) => {
    if (igual(b, m)) return d;
    if (igual(b, d) || igual(m, d)) return m;
    if (ehObj(m) && ehObj(d)) {
      const bb = ehObj(b) ? b : {}, out = {};
      Object.keys(Object.assign({}, d, m)).forEach(k => { const r = junta(bb[k], m[k], d[k]); if (r !== undefined) out[k] = r; });
      return out;
    }
    if (Array.isArray(m) && Array.isArray(d)) {
      const bb = Array.isArray(b) ? b : [];
      const mesmos = m.length === d.length && m.length === bb.length;
      if (mesmos && m.every((x, i) => !comId(m) || !comId(d) || String(x.id) === String(d[i].id))) return m.map((x, i) => junta(bb[i], x, d[i]));
      if (comId(m) && comId(d) && (!bb.length || comId(bb))) {
        const mp = a => new Map(a.map(x => [String(x.id), x])), B = mp(bb), M = mp(m), D = mp(d), out = [];
        d.forEach(x => { const id = String(x.id); if (M.has(id)) out.push(junta(B.get(id), M.get(id), x)); else if (!B.has(id) || !igual(x, B.get(id))) out.push(x); });
        m.forEach(x => { const id = String(x.id); if (!D.has(id) && (!B.has(id) || !igual(x, B.get(id)))) out.push(x); });
        return out;
      }
    }
    return m;
  };
  return junta(base, meu, deles);
};

// Valor do SISTEMA por bandeira obrigatório pra fechar o caixa (pedido do dono, 23/12/2026: em
// dezembro só 38 de 233 caixas tinham todas). Vale pra caixa com data a partir daqui — depois
// do Natal, pra não mudar o fechamento no movimento da véspera. Maglia fora (não foi citada).
window.GN_CONF_BANDEIRA_DESDE = '2026-12-26';
// Preço do cover por pessoa (Caixa e Check-list).
window.GN_COVER_VALOR = 7;
window.gnConfBandeiraExigida = function (loja, data) {
  if (!data || String(data).slice(0, 10) < window.GN_CONF_BANDEIRA_DESDE) return false;
  return String(loja || '').trim().toUpperCase() !== 'MAGLIA';
};

// ── PRESENÇA NA LOJA ────────────────────────────────────────────────────────────────
// Quem confirma, ao entrar no app, que está na loja. Até aqui o plantão da Home apenas
// DEDUZIA quem estava lá a partir da escala — ninguém confirmava nada, e escala não é
// presença.
// Mesma faixa de lojas das outras regras do fechamento: a Maglia fica de fora porque o
// pedido não citou ela (ver CLAUDE.md).
window.GN_PRESENCA_FORA = ['MAGLIA'];
window.gnPresencaLiberada = function (loja) {
  return !window.gnLojaForaDe(window.GN_PRESENCA_FORA, loja);
};
// Só gerente e sub-gerente: é a mesma dupla que o card de plantão já mostra, e um defeito
// na regra trava no máximo duas pessoas por loja em vez da operação inteira.
window.CARGOS_PRESENCA = ['gerente', 'sub_gerente'];
// Quanto antes da entrada e depois da saída ainda conta como "no horário". Sem folga
// nenhuma, quem chega pra abrir a loja às 14h50 de um turno 15h–23h seria barrado por dez
// minutos — e quem fica fechando o caixa depois das 23h também. Uma hora de cada lado
// cobre a abertura e o fechamento sem transformar a trava em formalidade.
window.GN_PRESENCA_TOLERANCIA_MIN = 60;

// Nome normalizado pra comparação: maiúsculo, sem acento, sem espaço dobrado, e sem o
// sufixo de função que algumas lojas colam no nome da escala (Boulevard cadastrou
// "LEANDRO JULIO ELIAS DA COSTA - gerente"). Mesma normalização do _comissoesNormNome do
// Check-list, mais o sufixo — duas cópias divergindo aqui significa o app não reconhecer
// a pessoa que ele mesmo gravou.
window.gnNomeEscalaNorm = function (s) {
  return String(s == null ? '' : s)
    .replace(/\s*-\s*(sub[\s-]*gerente|sub|gerente)\s*$/i, '')
    .trim().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
};
// A pessoa escolheu uma linha da escala pelo nome; semanas depois a loja pode ter
// renomeado ela. O app já guarda o histórico em _nomesAnteriores quando isso acontece,
// então o vínculo é conferido contra o nome atual E contra os anteriores. Quando não
// resolve mais, quem chama pergunta de novo — nunca trava por não reconhecer.
window.gnEscalaCasaNome = function (func, escalaNome) {
  if (!func || !escalaNome) return false;
  const alvo = window.gnNomeEscalaNorm(escalaNome);
  if (!alvo) return false;
  if (window.gnNomeEscalaNorm(func.nome) === alvo) return true;
  return (func._nomesAnteriores || []).some(n => window.gnNomeEscalaNorm(n) === alvo);
};
// A linha da escala desta pessoa, ou null. Devolve o índice junto porque quem corrige o
// horário precisa saber QUAL posição do array mexer.
window.gnEscalaAchaFunc = function (funcs, escalaNome) {
  const lista = funcs || [];
  for (let i = 0; i < lista.length; i++) {
    if (window.gnEscalaCasaNome(lista[i], escalaNome)) return { func: lista[i], idx: i };
  }
  return null;
};
// A lista de status que a tela oferece, já sem o que não vale pra aquela loja.
window.gnStatusDaLoja = function (lista, loja) {
  return window.gnMeioTurnoLiberado(loja) ? lista : lista.filter(s => s !== 'MEIO TURNO');
};
window.GN_DIA_PAGA    = ['PRESENTE', 'HORISTA', 'JOVEM APRENDIZ', 'FOLGA', 'BANCO DE HORAS', 'FÉRIAS', 'MEIO TURNO'];
window.GN_DIA_RATEIO  = ['PRESENTE', 'HORISTA', 'FOLGA', 'BANCO DE HORAS', 'FÉRIAS', 'MEIO TURNO'];

function calcSemana(wd, saldoAnt = 0) {
  const ativos = wd.funcs.filter(f => f.nome.trim());
  const nAtivos = ativos.length;
  const dias = Array.from({ length: 7 }, (_, d) => {
    const e90 = (parseFloat(wd.brutos[d]) || 0) * 0.9;
    const I = ativos.filter(f => f.dias[d] !== 'NÃO TRABALHADO' && f.dias[d] !== 'AFASTAMENTO').length;
    return { e90, cotaUnit: I > 0 ? e90 / I : 0, I };
  });
  const funcCalc = ativos.map(f => {
    // O Jovem Aprendiz continua contando como uma pessoa inteira no divisor do dia
    // (`I` acima) — o que muda é só quanto ele leva da própria cota. `wd.semIdx` é gravado
    // por quem monta a semana (getWD/getWDLoja) e decide se a semana já está sob a regra
    // nova; as telas leem o `fatorDia` daqui em vez de recalcular, pra tela e conta nunca
    // divergirem.
    const fatorDia = gnGorjetaFatorDia(f.tipo, wd.semIdx);
    let bruta = 0;
    dias.forEach((dia, d) => { if (GN_DIA_PAGA.includes(f.dias[d])) bruta += dia.cotaUnit * gnFatorDoDia(f, d, fatorDia); });
    const nFS = f.dias.filter(s => ['FALTA', 'SUSPENSÃO'].includes(s)).length;
    const mult = nFS >= 2 ? 0 : nFS === 1 ? 0.5 : 1;
    const AF = bruta * mult;
    const elegivel = f.tipo !== 'JOVEM APRENDIZ' && nFS === 0 && f.dias.filter(s => s === 'ATESTADO' || s === 'JUSTIFICATIVA').length === 0 && f.dias.filter(s => GN_DIA_RATEIO.includes(s)).length > 0;
    // Dia de meio turno pesa 0,7/0,3 aqui também — o rateio acompanha o que foi
    // trabalhado, em vez de dar peso de dia cheio a quem fez metade. Vira fracionário, e
    // tudo bem: diasEleg só existe como peso dentro desta função, nunca vai pra tela.
    const diasEleg = elegivel ? f.dias.reduce((soma, st, d) => GN_DIA_RATEIO.includes(st)
      ? soma + (st === 'MEIO TURNO' ? gnMeioTurnoFator(gnTurnoDoDia(f, d)) : 1) : soma, 0) : 0;
    return { ...f, bruta, mult, AF, elegivel, diasEleg, nFS, fatorDia };
  });
  const baseTotal = dias.reduce((s, d) => s + d.e90, 0);
  const sumAF = funcCalc.reduce((s, f) => s + f.AF, 0);
  const poolRateio = Math.max(0, baseTotal - sumAF);
  const saldoTotal = poolRateio + saldoAnt;
  const vD = parseFloat(wd.vDist) || 0;
  const efetivo = wd.dist === 'SIM' ? (vD > 0 ? Math.min(vD, saldoTotal) : saldoTotal) : 0;
  const retido = saldoTotal - efetivo;
  const totalDE = funcCalc.reduce((s, f) => s + f.diasEleg, 0);
  const nPagantes = funcCalc.filter(f => f.AF > 0).length;
  const ff = funcCalc.map(f => {
    const rateio = f.elegivel && totalDE > 0 ? efetivo * f.diasEleg / totalDE : 0;
    const cota = f.AF + rateio;
    const adm = nPagantes > 0 && f.AF > 0 ? ADM / nPagantes : 0;
    return { ...f, rateio, cota, adm, liquido: cota - adm };
  });
  return { dias, funcCalc: ff, baseTotal, poolRateio, saldoAnt, saldoTotal, efetivo, retido, nAtivos, pct: saldoTotal > 0 ? efetivo / saldoTotal : 0 };
}

// ── BANCO DE HORAS — valor da hora ───────────────────────────────────────────────────
//
// Estava só em gn-checklist.html, onde o banco de horas é lançado. Quando o Painel de
// Gestão passou a mostrar o saldo de horas das lojas, a escolha era duplicar a constante
// ou trazer a conta pra cá. Duplicar número de folha de pagamento em dois arquivos é
// como o 0,5 vira 0,6 num lado só, meses depois, sem ninguém perceber.
//
// A regra: salário do SETOR dividido por 220 dá a hora. Hora positiva (extra) é paga com
// o adicional; hora negativa é descontada pelo valor cheio, sem adicional — quem deve
// hora não deve hora extra.
window.GN_BH_ADICIONAL_EXTRA = 0.5;
window.GN_BH_HORAS_MES = 220;

window.gnBhValorHora = function (salarioSetor) {
  const s = parseFloat(salarioSetor) || 0;
  return s > 0 ? s / window.GN_BH_HORAS_MES : 0;
};

window.gnBhValorHoras = function (horas, valorHora) {
  const h = parseFloat(horas) || 0;
  const v = parseFloat(valorHora) || 0;
  if (v <= 0 || !h) return 0;
  return h > 0 ? h * v * (1 + window.GN_BH_ADICIONAL_EXTRA) : Math.abs(h) * v;
};

// ── RELATÓRIO EM PDF — padrão único de todos os apps ─────────────────────────────────
//
// Antes cada app tinha a sua cópia de gerarPDF, e as cópias já tinham divergido em três
// variantes: texto cru num <pre> monoespaçado, com um título simples em cima. Só o
// relatório do Painel de Gestão tinha cabeçalho, KPIs e tabela — e foi esse que o dono
// aprovou ("limpo e intuitivo, com a marca do GN"). Aqui esse desenho vira o padrão, e os
// nove apps passam a apontar pra cá: um lugar só pra mexer quando a marca mudar.
//
// A marca é o wordmark GN + tagline da tela de login, em TEXTO. Imagem em impressão é o
// que o navegador descarta primeiro — e um relatório que vai pra direção sem marca é
// exatamente o que não pode acontecer.
//
// Cores explícitas, não tokens: a janela de impressão é um documento novo, sem o :root do
// app. O PDF antigo usava var(--t1)/var(--s2) e só funcionava por acidente — a
// declaração caía por ser inválida e sobrava o preto no branco do navegador.
window.GN_PDF_OURO = '#CA8A04';

window.gnPdfEsc = function (s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
};

// Texto corrido vira estrutura legível, sem inventar dado nenhum:
//   linha que TERMINA em ':'        → título de seção
//   linha que começa com 2+ espaços → detalhe, recuado e menor
//   o resto                         → linha normal
// Tudo com pre-wrap, pra não perder alinhamento nem espaço de quem montou o texto.
window.gnPdfCorpoDeTexto = function (texto) {
  const linhas = String(texto == null ? '' : texto).split('\n');
  return linhas.map(l => {
    if (!l.trim()) return '<div class="gap"></div>';
    const esc = window.gnPdfEsc(l);
    if (/^\s{2,}/.test(l)) return `<div class="det">${esc}</div>`;
    if (/:\s*$/.test(l.trim())) return `<div class="sec">${esc}</div>`;
    return `<div class="lin">${esc}</div>`;
  }).join('');
};

// Os 25 relatórios já escrevem o próprio título na primeira linha e o "GN Operações" na
// última — eles nasceram num gerador que só tinha um <h1> simples. Com o cabeçalho e o
// rodapé do padrão novo, isso aparecia DUAS vezes, e relatório com título repetido é o
// oposto de limpo.
//
// A remoção é conservadora de propósito: a primeira linha só sai quando, normalizada,
// é IGUAL ao título — nada de parecido ou começa-com. E o rodapé do texto não é
// descartado: ele vira o rodapé do documento, no lugar do genérico.
function _gnPdfNorm(s) {
  return String(s == null ? '' : s).toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim();
}
window.gnPdfSemDuplicata = function (texto, titulo) {
  const linhas = String(texto == null ? '' : texto).split('\n');
  let i = 0;
  while (i < linhas.length && !linhas[i].trim()) i++;
  if (i < linhas.length && _gnPdfNorm(linhas[i]) === _gnPdfNorm(titulo)) {
    linhas.splice(0, i + 1);
    while (linhas.length && !linhas[0].trim()) linhas.shift();
  }
  let rodape = null;
  while (linhas.length) {
    const ult = linhas[linhas.length - 1];
    if (!ult.trim()) { linhas.pop(); continue; }
    if (/^\s*GN Opera/i.test(ult)) { if (!rodape) rodape = ult.trim(); linhas.pop(); continue; }
    break;
  }
  return { texto: linhas.join('\n'), rodape: rodape };
};

window.gnPdfAgora = function () {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

// opts: { titulo, subtitulo, kpis:[{label,valor,sub}], visual, texto | html, rodape }
// `visual` (21/11/2026): os quadros da tela — "por categoria", ranking com barras — já com as
// cores trocadas pras do papel; entram logo abaixo dos KPIs, antes do texto.
// `html` é pra quem já monta tabela própria (o relatório do Painel); `texto` é o caminho
// dos outros, que mandam texto corrido.
window.GN_PDF_CEL_LARGURA = 620;
window.gnRelatorioHtml = function (opts, imprimir) {
  const o = opts || {};
  const esc = window.gnPdfEsc;
  const titulo = esc(o.titulo || 'Relatório GN');
  // O <title> vira o NOME DO ARQUIVO quando se salva como PDF, então ele carrega o
  // período junto — "GN Gestão — Mensal Outubro/2026". O h1 fica sem, porque o período
  // já está logo abaixo, na linha do subtítulo.
  const tituloDoc = esc(o.tituloDoc || o.titulo || 'Relatório GN');
  const sub = esc(o.subtitulo || ('gerado em ' + window.gnPdfAgora()));
  const kpis = Array.isArray(o.kpis) ? o.kpis.filter(Boolean) : [];
  const kpiHtml = !kpis.length ? '' :
    `<div class="kpi-row" style="grid-template-columns:repeat(${Math.min(kpis.length, 3)},1fr)">
      ${kpis.map(k => `<div class="kpi">
        <div class="kpi-label">${esc(k.label)}</div>
        <div class="kpi-val">${esc(k.valor)}</div>
        ${k.sub ? `<div class="kpi-sub">${esc(k.sub)}</div>` : ''}
      </div>`).join('')}
    </div>`;
  const limpo = o.html != null ? null : window.gnPdfSemDuplicata(o.texto, o.titulo);
  const corpo = o.html != null ? o.html : window.gnPdfCorpoDeTexto(limpo.texto);
  const rodape = esc(o.rodape || (limpo && limpo.rodape) || ('GN Operações · ' + (o.titulo || '')));

  // Celular (11/12/2026, dono: "a letra fica pequena… pode valer pra todos os relatórios"):
  // sem <meta viewport> o navegador do celular monta a página com 980px e encolhe tudo — letra
  // miúda no print que vai pros grupos. Todo relatório agora é montado a GN_PDF_CEL_LARGURA
  // (620px → letra ~1,6× maior). Tabela que não cabe nisso não é cortada: o script do fim da
  // página alarga a largura até o conteúdo caber (+ a margem da direita). Computador, impressão e o arquivo PDF
  // (iframe de 794px) ignoram o viewport — não mudam. `o.viewport` troca a largura.
  const vpW = Number(o.viewport) > 0 ? Math.round(Number(o.viewport)) : window.GN_PDF_CEL_LARGURA;
  const vp = `<meta name="viewport" content="width=${vpW}">`;
  const vpAjuste = `<script>(function(){try{var m=document.querySelector('meta[name=viewport]');` +
    `var f=function(n){var w=Math.ceil(document.documentElement.scrollWidth),a=window.innerWidth;` +
    `if(m&&w>a+2){m.setAttribute('content','width='+(w+32));if((n||0)<3)setTimeout(function(){f((n||0)+1)},30)}};` +
    `f();window.addEventListener('load',function(){f()})}catch(e){}})()<\/script>`;
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">${vp}
<title>${tituloDoc}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:11pt;color:#1A1D23;background:#FFFFFF;padding:28px}
  .marca{display:flex;align-items:baseline;gap:7px;margin-bottom:14px}
  .marca-gn{font-size:15pt;font-weight:900;color:${window.GN_PDF_OURO};letter-spacing:-1px;line-height:1}
  .marca-tag{font-size:6.5pt;color:#9aa0a6;letter-spacing:2.5px;text-transform:uppercase}
  h1{font-size:17pt;font-weight:800;color:${window.GN_PDF_OURO};margin-bottom:2px}
  .sub{font-size:9pt;color:#888;margin-bottom:20px}
  .kpi-row{display:grid;gap:10px;margin-bottom:20px}
  .kpi{border:1px solid #e5e7eb;border-radius:8px;padding:12px;text-align:center}
  .kpi-label{font-size:7.5pt;color:#888;text-transform:uppercase;letter-spacing:.5px;margin-bottom:4px}
  .kpi-val{font-size:14pt;font-weight:700;color:${window.GN_PDF_OURO};font-family:monospace}
  .kpi-sub{font-size:7.5pt;color:#9aa0a6;margin-top:3px;line-height:1.3}
  table{width:100%;border-collapse:collapse;margin-bottom:16px}
  thead th{padding:8px;text-align:left;font-size:7.5pt;font-weight:700;text-transform:uppercase;letter-spacing:.3px;border-bottom:2px solid ${window.GN_PDF_OURO}}
  thead th:not(:first-child){text-align:right}
  tfoot td{border-top:2px solid ${window.GN_PDF_OURO};font-weight:800}
  h2.sec{font-size:11pt;font-weight:800;margin:4px 0 8px}
  .sec{font-size:10.5pt;font-weight:800;margin:14px 0 4px;white-space:pre-wrap;word-break:break-word}
  .lin{font-size:10pt;line-height:1.5;white-space:pre-wrap;word-break:break-word}
  .det{font-size:9pt;line-height:1.45;color:#555;white-space:pre-wrap;word-break:break-word;padding-left:2px}
  .gap{height:7px}
  .pdf-vis>div{page-break-inside:avoid;break-inside:avoid;margin-bottom:12px!important}
  .footer{font-size:7.5pt;color:#aaa;border-top:1px solid #eee;padding-top:8px;margin-top:18px}
  @media print{body{padding:0}@page{margin:1.5cm}}
</style></head><body>
  <div class="marca"><span class="marca-gn">GN</span><span class="marca-tag">Sistema de Gestão</span></div>
  <h1>${titulo}</h1>
  <div class="sub">${sub}</div>
  ${kpiHtml}
  ${o.visual || ''}
  ${corpo}
  <div class="footer">${rodape}</div>
  ${vpAjuste}
  ${imprimir ? '<script>window.onload=function(){window.print()}<\/script>' : ''}
</body></html>`;
  return html;
};
// ── Cartões por loja, 2 por linha (11/12/2026) ──────────────────────────────────────────
// O formato que cabe numa tela do celular (o relatório vira print e vai pros grupos):
// Bloqueios, Trios, Cancelamento, Sem 10%, Extra, Banco de horas. Cada cartão:
//   { titulo, valor, cor (do valor), sub, linhas: [[rótulo, número, extra] | [rótulo, valor] | 'texto'] }
// Tudo é HTML: quem chama escapa o que veio do usuário (gnPdfEsc). Um .bq-row por par de
// lojas: o arquivo PDF só corta página entre pares (ver `cortes` abaixo).
// opts: { leg (legenda em cima), fim (HTML depois dos cartões), vazio (sem cartão) }
window.gnPdfCartoes = function (cards, o) {
  o = o || {};
  const cor = c => c === 'verm' ? '#c0392b' : c === 'verde' ? '#15803d' : window.GN_PDF_OURO;
  const linha = l => Array.isArray(l)
    ? `<div class="bq-l bq-l${l.length}">${l.map((c, i) => i === 0 ? `<span>${c}</span>` : i === 1 && l.length === 3 ? `<b>${c}</b>` : `<span class="bq-m">${c}</span>`).join('')}</div>`
    : `<div class="bq-x">${l}</div>`;
  const card = c => `<div class="bq">
    <div class="bq-h"><b>${c.titulo}</b>${c.valor != null ? `<span class="bq-n" style="color:${cor(c.cor)}">${c.valor}</span>` : ''}</div>
    ${c.sub ? `<div class="bq-s">${c.sub}</div>` : ''}
    ${(c.linhas || []).map(linha).join('')}
  </div>`;
  let pares = '';
  for (let i = 0; i < cards.length; i += 2)
    pares += `<div class="bq-row">${card(cards[i])}${cards[i + 1] ? card(cards[i + 1]) : '<div></div>'}</div>`;
  return `<style>
    .bq-leg{font-size:8.5pt;color:#777;margin:-10px 0 10px}
    .bq-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;break-inside:avoid;page-break-inside:avoid}
    .bq{border:1px solid #e5e7eb;border-radius:8px;padding:7px 8px;min-width:0}
    .bq-h{display:flex;justify-content:space-between;align-items:baseline;gap:6px;font-size:11pt}
    .bq-n{font-weight:800;white-space:nowrap}
    .bq-s{font-size:8pt;color:#777;margin:1px 0 4px}
    .bq-l{display:grid;gap:6px;font-size:8.5pt;line-height:1.45}
    .bq-l3{grid-template-columns:1fr auto 5.3em}
    .bq-l2{grid-template-columns:1fr auto}
    .bq-l b{text-align:right}
    .bq-m{text-align:right;white-space:nowrap;color:#555}
    .bq-x{font-size:8.5pt;line-height:1.45;color:#555}
    .bq-p{font-size:9pt;color:#555;margin-top:6px}
    .bq-fim{margin-top:14px}
  </style>
  ${o.leg ? `<div class="bq-leg">${o.leg}</div>` : ''}
  ${pares || `<div class="bq-p">${o.vazio || 'Nada no período.'}</div>`}
  ${o.fim || ''}`;
};

window.gnRelatorioPDF = function (opts) {
  const w = window.open('', '_blank');
  if (w) { w.document.write(window.gnRelatorioHtml(opts, true)); w.document.close(); }
};

// ── O MESMO relatório, como ARQUIVO PDF (13/11/2026) ─────────────────────────────────────
// O gnRelatorioPDF abre a página e quem vira PDF é a impressão do celular — não sai um
// arquivo, então não dá pra anexar no WhatsApp. Aqui a mesma página (mesmo HTML, mesmo
// CSS) é montada num iframe escondido do tamanho de uma A4, fotografada (html2canvas) e
// fatiada em páginas. O corte cai ENTRE blocos (linha de tabela, foto, título), nunca no
// meio de uma linha. Sai idêntico ao que a impressão mostra.
const _GN_PDF_LIBS = {
  jspdf: ['https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js', () => window.jspdf],
  html2canvas: ['https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js', () => window.html2canvas],
};
function _gnPdfLib(nome) {
  const [src, pronta] = _GN_PDF_LIBS[nome];
  if (pronta()) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = () => res(); s.onerror = () => rej(new Error('não deu pra carregar ' + nome));
    document.head.appendChild(s);
  });
}
window.gnRelatorioPDFArquivo = async function (opts) {
  await Promise.all([_gnPdfLib('jspdf'), _gnPdfLib('html2canvas')]);
  const LARG = 794;                                  // A4 a 96 dpi
  const ifr = document.createElement('iframe');
  ifr.setAttribute('aria-hidden', 'true');
  ifr.style.cssText = `position:fixed;left:-10000px;top:0;width:${LARG}px;height:1123px;border:0;opacity:0;pointer-events:none`;
  document.body.appendChild(ifr);
  try {
    const d = ifr.contentDocument;
    d.open(); d.write(window.gnRelatorioHtml(opts, false)); d.close();
    // Fotos: espera carregar (com teto, pra uma foto quebrada não travar o PDF).
    await Promise.all([...d.images].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; setTimeout(r, 8000); })));
    await new Promise(r => setTimeout(r, 60));
    const corpo = d.body;
    const alturaTotal = Math.ceil(corpo.scrollHeight);
    ifr.style.height = alturaTotal + 'px';
    // Onde dá pra cortar: o fim de cada bloco "inteiro".
    const cortes = [...d.querySelectorAll('tr, .foto, h1, h2, .sec, .lin, .det, .gap, .kpi-row, .marca, .sub, .footer, table, .vb, p, li, .bq-row')]
      .map(el => Math.round(el.getBoundingClientRect().bottom + (d.defaultView.scrollY || 0)))
      .filter(y => y > 0).sort((a, b) => a - b);
    const escala = 1.6;          // nítido no celular sem passar de uns poucos MB num mês inteiro
    const canvas = await window.html2canvas(corpo, { scale: escala, useCORS: true, backgroundColor: '#FFFFFF', width: LARG, windowWidth: LARG, height: alturaTotal, windowHeight: alturaTotal, logging: false });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'pt', format: 'a4' });
    const Wpt = pdf.internal.pageSize.getWidth(), Hpt = pdf.internal.pageSize.getHeight();
    const margem = 22;                               // pt, em cima e embaixo de cada página
    const pxPorPt = LARG / Wpt;
    const pagPx = Math.floor((Hpt - margem * 2) * pxPorPt);
    let ini = 0, primeira = true;
    while (ini < alturaTotal - 2) {
      let fim = Math.min(ini + pagPx, alturaTotal);
      if (fim < alturaTotal) {
        const bom = cortes.filter(c => c > ini + pagPx * 0.35 && c <= fim).pop();
        if (bom) fim = bom;
      }
      const alt = fim - ini;
      const fatia = document.createElement('canvas');
      fatia.width = canvas.width; fatia.height = Math.ceil(alt * escala);
      const ctx = fatia.getContext('2d');
      ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, fatia.width, fatia.height);
      ctx.drawImage(canvas, 0, Math.floor(ini * escala), canvas.width, fatia.height, 0, 0, canvas.width, fatia.height);
      if (!primeira) pdf.addPage();
      pdf.addImage(fatia.toDataURL('image/jpeg', 0.8), 'JPEG', 0, margem, Wpt, alt / pxPorPt);
      primeira = false; ini = fim;
    }
    const nome = String((opts && (opts.tituloDoc || opts.titulo)) || 'Relatorio GN')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
    return new File([pdf.output('blob')], nome + '.pdf', { type: 'application/pdf' });
  } finally {
    ifr.remove();
  }
};
// Gera o arquivo e abre o compartilhamento (WhatsApp). Sem suporte a compartilhar arquivo
// (computador), baixa o PDF e abre o WhatsApp pra anexar.
window.gnRelatorioPDFCompartilhar = async function (opts) {
  try {
    const f = await window.gnRelatorioPDFArquivo(opts);
    const titulo = (opts && opts.titulo) || 'Relatório GN';
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: titulo, text: titulo }); return f; }
    const url = URL.createObjectURL(f), a = document.createElement('a');
    a.href = url; a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    alert('📄 PDF baixado — anexe no WhatsApp.');
    window.open('https://wa.me/?text=' + encodeURIComponent(titulo), '_blank');
    return f;
  } catch (e) {
    if (e && e.name === 'AbortError') return null;
    alert('⚠️ Não deu pra gerar o PDF agora: ' + (e.message || e));
    return null;
  }
};

// O que os nove apps chamam. Mantém a assinatura antiga (texto, titulo) pros 25 pontos
// de chamada que já existem; `opts` é pra quem quiser acrescentar KPIs depois.
window.gnRelatorioPDFTexto = function (texto, titulo, opts) {
  window.gnRelatorioPDF(Object.assign({ titulo: titulo, texto: texto }, opts || {}));
};

// ══════════════════════════════════════════════════════════════════════════
// SIMULAÇÃO DE ESCALA 5x2 (aba Simular 5x2 do app Check-list)
// ══════════════════════════════════════════════════════════════════════════
//
// A rede vai migrar pra 5x2 e precisa ver o estrago antes de aplicar. Esta é a parte que
// pensa; a tela só desenha o que sai daqui. Nada aqui escreve escala — a simulação mora em
// gn_escala_simulacao, tabela própria, longe de gn_comissoes.
//
// ── POR QUE UMA RÉGUA TIRADA DO HISTÓRICO, E NÃO UM TETO FIXO ──
// Um teto do tipo "no máximo R$ X por pessoa" seria chute. O que o histórico mostra é que
// cada loja JÁ opera cada dia da semana num patamar próprio, e bem diferente entre si:
//
//   Bangu, média dos últimos 90 dias
//     terça   R$  6.938 com ~20,3 pessoas  →  R$   342 por pessoa
//     domingo R$ 28.392 com ~18,4 pessoas  →  R$ 1.543 por pessoa
//
// Ou seja: a venda varia de 4 a 6 vezes na semana enquanto o número de pessoas é quase
// plano — em Bangu e na Nova América o DOMINGO, o dia mais forte, hoje tem MENOS gente
// que o sábado. A régua, então, é o que a própria loja sustenta naquele dia da semana.
// Simulação que pede mais que isso é aperto de verdade, não opinião.
//
// Os dias são índice 0..6 = segunda a domingo, a mesma ordem de COMISSOES_CAL e do campo
// `dias` de cada funcionário em gn_comissoes.
window.GN_SIM5X2_DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
// Abreviação de TRÊS letras, não a inicial: com uma letra só, segunda e sexta viram ambas
// "S" e quarta e quinta ambas "Q". Nos botões de folga, no celular, isso é a diferença
// entre folgar na segunda e folgar na sexta — e não há hover pra desempatar.
window.GN_SIM5X2_DIAS_ABREV = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
window.GN_SIM5X2_FOLGAS = 2;          // 5x2: cinco dias de trabalho, dois de folga

// ── QUEM NÃO ENTRA NO 5x2: HORISTA E JOVEM APRENDIZ (28/12/2026) ───────────────────────
// Dono: "eles não podem entrar na escala 5x2". O aprendiz não trabalha sábado e domingo e tem o
// dia do curso (3 dias fora); o horista normalmente trabalha 3 dias. Pedreira: o simulador dizia
// "3 folgas na semana, o 5x2 pede exatamente 2" e não deixava efetivar.
// Regra única: trava das 2 folgas (gn-escala-acesso.js), conferência de domingo
// (gn-folgas-domingo.js, pela mesma função) e Simulador 5x2. Vale o TIPO do cadastro e também o
// setor "Horista", porque o cadastro tem os dois campos e cada loja usa um.
window.gnForaDo5x2 = function (f) {
  const n = s => String(s || '').trim().toUpperCase();
  return !!f && (n(f.tipo) === 'HORISTA' || n(f.tipo) === 'JOVEM APRENDIZ' || n(f.setor) === 'HORISTA');
};
// Os dias em que a pessoa não trabalha pela Escala (folga, "não trabalhado", férias…). Falta e
// atestado são daquele dia, não da escala dela: contam como dia de trabalho.
window.gnSim5x2DiasFora = function (dias) {
  const TRAB = [...window.GN_SIM5X2_PRESENCA, 'FALTA', 'ATESTADO', 'JUSTIFICATIVA', 'SUSPENSÃO'];
  return [0, 1, 2, 3, 4, 5, 6].filter(d => !TRAB.includes(((dias || [])[d]) || 'PRESENTE'));
};
// Quanto a simulação pode passar do patamar histórico do dia antes de virar alerta. 15% é
// a folga que absorve variação normal de movimento; acima disso o dia está pedindo mais de
// cada pessoa do que a loja já conseguiu entregar naquele dia da semana.
window.GN_SIM5X2_APERTO = 1.15;
window.GN_SIM5X2_APERTO_GRAVE = 1.40;
// Abaixo disso é gente parada num dia fraco — não quebra nada, mas é onde a folga cabe.
window.GN_SIM5X2_SOBRA = 0.70;
// Com menos amostras que isto o patamar do dia é palpite, e o alerta se cala em vez de
// afirmar. "Não sei" é resposta; número inventado não é.
window.GN_SIM5X2_MIN_AMOSTRAS = 3;

function _gnSimMediana(arr) {
  const v = (arr || []).filter(x => typeof x === 'number' && isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Perfil da loja por dia da semana: o que ela vende e com quanta gente, de verdade.
//
// `vendas`  : linhas de checklist_diario [{data_operacao, venda_salao, venda_delivery}]
// `semanas` : [[presentesDia0..presentesDia6], ...] — uma entrada por semana já escalada
//
// Mediana, não média: uma segunda de feriado ou um domingo de reinauguração puxam a média
// e mandariam o alerta inteiro pro lado errado.
window.gnSim5x2Perfil = function (vendas, semanas) {
  const porDia = Array.from({ length: 7 }, () => ({ vendas: [], pessoas: [] }));
  (vendas || []).forEach(r => {
    const iso = String(r.data_operacao || r.data || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return;
    // Date com 'T12:00' evita o pulo de fuso que jogaria o dia pra véspera.
    const d = new Date(iso + 'T12:00:00');
    if (isNaN(d)) return;
    const dow = (d.getDay() + 6) % 7;                   // 0 = segunda
    const tot = (parseFloat(r.venda_salao) || 0) + (parseFloat(r.venda_delivery) || 0);
    if (tot > 0) porDia[dow].vendas.push(tot);          // dia sem venda é dia sem dado
  });
  (semanas || []).forEach(sem => {
    (sem || []).forEach((n, i) => { if (i < 7 && typeof n === 'number' && n > 0) porDia[i].pessoas.push(n); });
  });
  return porDia.map((p, i) => {
    const venda = _gnSimMediana(p.vendas);
    const pessoas = _gnSimMediana(p.pessoas);
    const amostras = Math.min(p.vendas.length, p.pessoas.length);
    return {
      dia: i, nome: window.GN_SIM5X2_DIAS[i],
      venda, pessoas,
      // A régua do dia: quanto cada pessoa carrega quando a loja roda como roda hoje.
      porPessoa: (venda && pessoas) ? venda / pessoas : null,
      amostras,
      confiavel: amostras >= window.GN_SIM5X2_MIN_AMOSTRAS,
    };
  });
};

// Distribui as folgas 5x2. Determinística de propósito: a mesma equipe e o mesmo perfil têm
// que sair sempre na mesma proposta, senão não dá pra discutir "a sugestão" com ninguém.
//
// A ideia: cada dia recebe uma COTA de folgas inversamente proporcional ao que ele vende.
// Terça folga muita gente, domingo quase ninguém. Dentro disso, as folgas de um setor são
// espalhadas entre dias diferentes — tirar o Salão inteiro na mesma terça é ruptura, por
// mais que a terça seja fraca.
window.gnSim5x2Sugerir = function (funcs, perfil) {
  const pessoas = (funcs || []).filter(f => f && f.nome);
  if (!pessoas.length) return {};
  // Horista e aprendiz não gastam a cota de folgas: os dias deles vêm da Escala.
  const N = pessoas.filter(f => !window.gnForaDo5x2(f)).length;
  const totalFolgas = N * window.GN_SIM5X2_FOLGAS;

  // Peso do dia = quão dispensável ele é. Dia sem venda conhecida entra com peso médio,
  // em vez de virar o depósito de folgas por falta de dado.
  const vendas = perfil.map(p => p.venda);
  const vistas = vendas.filter(v => v > 0);
  const vMedia = vistas.length ? vistas.reduce((a, b) => a + b, 0) / vistas.length : 1;
  const peso = vendas.map(v => 1 / Math.max(v > 0 ? v : vMedia, 1));
  const somaPeso = peso.reduce((a, b) => a + b, 0);
  const cota = peso.map(p => (p / somaPeso) * totalFolgas);

  // Sobra da cota por dia, consumida conforme as folgas são dadas.
  const resta = cota.slice();
  const porSetorDia = {};   // quantas folgas cada setor já deu em cada dia
  const folgas = {};

  // Ordem estável: setor, depois nome. Sem isso a proposta muda a cada carregamento.
  const ordem = pessoas.map((f, i) => ({ f, i }))
    .sort((a, b2) => String(a.f.setor || '').localeCompare(String(b2.f.setor || ''), 'pt-BR')
                  || String(a.f.nome || '').localeCompare(String(b2.f.nome || ''), 'pt-BR'));

  ordem.forEach(({ f, i }) => {
    if (window.gnForaDo5x2(f)) { folgas[i] = (f.foraDias || []).slice(); return; }
    const setor = String(f.setor || '—');
    porSetorDia[setor] = porSetorDia[setor] || Array(7).fill(0);
    const escolhidos = [];
    for (let k = 0; k < window.GN_SIM5X2_FOLGAS; k++) {
      let melhor = -1, melhorNota = -Infinity;
      for (let d = 0; d < 7; d++) {
        if (escolhidos.includes(d)) continue;           // duas folgas em dias diferentes
        // Nota: o que ainda cabe de folga no dia, penalizado pelo que o setor já tirou ali.
        const nota = resta[d] - porSetorDia[setor][d] * 1.5;
        if (nota > melhorNota) { melhorNota = nota; melhor = d; }
      }
      if (melhor < 0) break;
      escolhidos.push(melhor);
      resta[melhor] -= 1;
      porSetorDia[setor][melhor] += 1;
    }
    folgas[i] = escolhidos.sort((a, b2) => a - b2);
  });
  return folgas;
};

// O que a simulação produz por dia, e onde ela aperta.
//
// `folgas` é {indiceDoFunc: [dia, dia]}. Quem não aparece no mapa trabalha os 7 dias — o
// que é um cenário válido de comparação (é a escala de hoje), não um erro.
window.gnSim5x2Avaliar = function (funcs, folgas, perfil) {
  const pessoas = (funcs || []).map((f, i) => ({ f, i })).filter(x => x.f && x.f.nome);
  const setores = [...new Set(pessoas.map(x => String(x.f.setor || '—')))].sort();
  const dias = [];
  for (let d = 0; d < 7; d++) {
    const trabalham = pessoas.filter(x => !((folgas || {})[x.i] || []).includes(d));
    const porSetor = {};
    setores.forEach(s => { porSetor[s] = trabalham.filter(x => String(x.f.setor || '—') === s).length; });
    const p = perfil[d] || {};
    const porPessoa = (p.venda && trabalham.length) ? p.venda / trabalham.length : null;
    // Razão entre o que a simulação pede de cada pessoa e o que a loja já sustenta nesse
    // dia. 1,0 = igual a hoje. 1,5 = cada pessoa carregando 50% a mais.
    const razao = (porPessoa && p.porPessoa) ? porPessoa / p.porPessoa : null;
    dias.push({
      dia: d, nome: window.GN_SIM5X2_DIAS[d],
      pessoas: trabalham.length, porSetor,
      vendaEsperada: p.venda || null, porPessoa, razao,
      pessoasHoje: p.pessoas || null, porPessoaHoje: p.porPessoa || null,
      confiavel: !!p.confiavel,
    });
  }
  return { dias, setores, alertas: window.gnSim5x2Alertas(dias, setores, perfil) };
};

// Os alertas. Cada um diz o DIA, o QUÊ e o QUANTO — alerta sem número não se discute.
window.gnSim5x2Alertas = function (dias, setores, perfil) {
  const out = [];
  const brl = n => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
  dias.forEach(d => {
    if (!d.pessoas) {
      out.push({ dia: d.dia, nivel: 'grave', tipo: 'sem_ninguem',
        msg: `${d.nome}: ninguém escalado.` });
      return;
    }
    // Setor que a loja sempre teve e a simulação zera: isso não é aperto, é ruptura.
    setores.forEach(s => {
      if (d.porSetor[s] === 0) {
        out.push({ dia: d.dia, nivel: 'grave', tipo: 'ruptura_setor', setor: s,
          msg: `${d.nome}: ${s} fica sem ninguém.` });
      }
    });
    if (!d.confiavel) {
      out.push({ dia: d.dia, nivel: 'info', tipo: 'sem_historico',
        msg: `${d.nome}: histórico curto demais pra comparar — não dá pra dizer se aperta.` });
      return;
    }
    if (d.razao >= window.GN_SIM5X2_APERTO) {
      const pct = Math.round((d.razao - 1) * 100);
      out.push({
        dia: d.dia,
        nivel: d.razao >= window.GN_SIM5X2_APERTO_GRAVE ? 'grave' : 'atencao',
        tipo: 'apertada',
        msg: `${d.nome}: ${d.pessoas} pessoas pra ${brl(d.vendaEsperada)} — ${brl(d.porPessoa)} por pessoa, ${pct}% acima do que a loja costuma segurar nesse dia (${brl(d.porPessoaHoje)}, com ${d.pessoasHoje}).`,
      });
    } else if (d.razao <= window.GN_SIM5X2_SOBRA) {
      const pct = Math.round((1 - d.razao) * 100);
      out.push({ dia: d.dia, nivel: 'sobra', tipo: 'folgada',
        msg: `${d.nome}: ${d.pessoas} pessoas pra ${brl(d.vendaEsperada)} — ${pct}% mais folgado que o normal da loja. É aqui que cabe folga.` });
    }
  });
  const ordem = { grave: 0, atencao: 1, sobra: 2, info: 3 };
  return out.sort((a, b) => ordem[a.nivel] - ordem[b.nivel] || a.dia - b.dia);
};

// O número que decide a conversa: 5x2 com o quadro de hoje dá conta?
//
// Cada pessoa num 5x2 entrega 5 dias por semana. A loja precisa, por semana, da soma das
// pessoas que ela usa em cada dia (pessoa-dias). Dividir um pelo outro dá o quadro mínimo
// pra manter o patamar ATUAL de cada dia — e a diferença pro quadro de hoje é o buraco.
//
// Em Bangu isso dá 139 pessoa-dias por semana (17+20+20+20+22+23+17) ÷ 5 = 28 pessoas,
// contra as 22 de hoje. Sem esse número, a simulação mostra sete dias apertados sem dizer
// que o aperto é aritmético: 22 pessoas em 5x2 não cobrem a semana que a loja opera hoje.
window.gnSim5x2Resumo = function (funcs, folgas, perfil) {
  const pessoas = (funcs || []).filter(f => f && f.nome).length;
  const comBase = (perfil || []).filter(p => p.confiavel && p.pessoas);
  const pessoaDiasHoje = comBase.reduce((a, p) => a + p.pessoas, 0);
  const diasSemBase = 7 - comBase.length;
  // Pessoa-dias que a simulação entrega: cada um trabalha 7 menos as folgas dele.
  const entregues = (funcs || []).reduce((a, f, i) => {
    if (!f || !f.nome) return a;
    return a + (7 - (((folgas || {})[i] || []).length));
  }, 0);
  const quadroNecessario = pessoaDiasHoje ? Math.ceil(pessoaDiasHoje / (7 - window.GN_SIM5X2_FOLGAS)) : null;
  return {
    pessoas,
    pessoaDiasHoje: pessoaDiasHoje || null,
    pessoaDiasSimulados: entregues,
    quadroNecessario,
    // Positivo = faltam pessoas pra manter o patamar de hoje com 5x2.
    faltam: quadroNecessario == null ? null : Math.max(0, quadroNecessario - pessoas),
    sobram: quadroNecessario == null ? null : Math.max(0, pessoas - quadroNecessario),
    // Quantos dias ficaram de fora da conta por falta de histórico — sem isso o "faltam N"
    // pareceria exato quando é parcial.
    diasSemBase,
  };
};

// ── O DOMINGO É OUTRO BICHO ────────────────────────────────────────────────
//
// O domingo não é só o dia que mais vende: é o dia em que a lei tira gente da loja.
// O descanso dominical não é igual pra todo mundo —
//   mulher: folga num domingo a cada 15 dias (trabalha um sim, outro não);
//   homem:  um domingo de folga por mês.
// Então duas lojas com o mesmo número de pessoas têm domingos diferentes conforme quantas
// mulheres cada uma tem. É a conta que ninguém fazia na hora de montar a escala, e o
// motivo de o domingo "furar" sempre.
//
// Este cálculo é de um DOMINGO MÉDIO: qual domingo do mês cai na semana simulada muda o
// número exato. A tela diz isso — número redondo sem a ressalva vira promessa.
window.GN_SIM5X2_DOM_FOLGAS_MULHER = 2;   // domingos de folga por mês
window.GN_SIM5X2_DOM_FOLGAS_HOMEM  = 1;
window.GN_SIM5X2_DOMINGOS_MES      = 52 / 12;   // ≈ 4,33 domingos por mês
window.GN_SIM5X2_DOM_IDX           = 6;         // domingo é o índice 6 (segunda = 0)

// `folgas` é o mapa da simulação: parte da obrigação de domingo pode já estar coberta por
// quem a simulação mandou folgar nesse dia. O que interessa pra operação é o que AINDA
// vai faltar — é esse o número que vira extra.
window.gnSim5x2Domingo = function (funcs, folgas) {
  const pessoas = (funcs || []).map((f, i) => ({ f, i })).filter(x => x.f && x.f.nome && !window.gnForaDo5x2(x.f));
  const sexo = x => String(x.f.sexo || '').toUpperCase();
  const mulheres = pessoas.filter(x => sexo(x) === 'F');
  const homens   = pessoas.filter(x => sexo(x) === 'M');
  const semInfo  = pessoas.filter(x => sexo(x) !== 'F' && sexo(x) !== 'M');

  const D = window.GN_SIM5X2_DOMINGOS_MES;
  const porDireitoF = mulheres.length * (window.GN_SIM5X2_DOM_FOLGAS_MULHER / D);
  const porDireitoM = homens.length   * (window.GN_SIM5X2_DOM_FOLGAS_HOMEM  / D);
  const porDireito  = porDireitoF + porDireitoM;

  const jaFolgam = pessoas.filter(x =>
    ((folgas || {})[x.i] || []).includes(window.GN_SIM5X2_DOM_IDX)).length;

  return {
    pessoas: pessoas.length,
    mulheres: mulheres.length,
    homens: homens.length,
    semInfo: semInfo.length,
    // Quantos a loja perde no domingo por direito de folga, num domingo médio.
    porDireito: Math.round(porDireito * 10) / 10,
    porDireitoMulheres: Math.round(porDireitoF * 10) / 10,
    porDireitoHomens: Math.round(porDireitoM * 10) / 10,
    jaFolgam,
    // O que a simulação ainda NÃO previu — é daqui que sai o pedido de extra.
    aMais: Math.max(0, Math.ceil(porDireito - jaFolgam)),
    // Sem o sexo de todo mundo, o número é piso e não total: quem falta só pode somar.
    completo: semInfo.length === 0,
  };
};

// A frase que vai pra tela e pro relatório. Separada do cálculo porque é ela que o dono lê.
window.gnSim5x2DomingoTexto = function (dom) {
  if (!dom || !dom.pessoas) return '';
  if (dom.mulheres === 0 && dom.homens === 0) {
    return `Domingo: ninguém com sexo informado ainda — sem isso não dá pra calcular as folgas de domingo (${dom.semInfo} pessoa${dom.semInfo === 1 ? '' : 's'} a preencher na Escala).`;
  }
  const n = x => String(x).replace('.', ',');
  let t = `Domingo: ${dom.mulheres} ${dom.mulheres === 1 ? 'mulher' : 'mulheres'} e ${dom.homens} ${dom.homens === 1 ? 'homem' : 'homens'} — por direito de folga dominical saem ~${n(dom.porDireito)} pessoas num domingo médio (${n(dom.porDireitoMulheres)} delas + ${n(dom.porDireitoHomens)} deles).`;
  t += dom.aMais > 0
    ? ` A simulação já folga ${dom.jaFolgam} nesse dia, então ainda faltariam ~${dom.aMais} — é o tamanho do extra.`
    : ` A simulação já folga ${dom.jaFolgam} nesse dia, o que cobre a obrigação.`;
  if (dom.semInfo > 0) t += ` ${dom.semInfo} pessoa${dom.semInfo === 1 ? '' : 's'} ainda sem sexo informado: o número tende a subir.`;
  return t;
};

// O domingo da tabela conta quem a SIMULAÇÃO escalou. Mas parte dessa gente vai estar de
// folga por direito, e o número real é menor. Sem este alerta a tabela mostrava domingo
// confortável ao lado de um aviso dizendo que faltariam 5 pessoas — duas afirmações
// opostas na mesma tela, e a verde é a que o olho acredita.
window.gnSim5x2AlertaDomingo = function (dias, dom, perfil) {
  if (!dom || !dom.aMais) return null;
  const d = (dias || []).find(x => x.dia === window.GN_SIM5X2_DOM_IDX);
  const p = (perfil || [])[window.GN_SIM5X2_DOM_IDX];
  if (!d || !p || !p.confiavel || !d.vendaEsperada) return null;
  const real = Math.max(0, d.pessoas - dom.aMais);
  const brl = n => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
  if (!real) {
    return { dia: window.GN_SIM5X2_DOM_IDX, nivel: 'grave', tipo: 'domingo_direito',
      msg: `Domingo: com as folgas de direito, a loja ficaria sem ninguém.` };
  }
  const porPessoa = d.vendaEsperada / real;
  const razao = p.porPessoa ? porPessoa / p.porPessoa : null;
  const pct = razao ? Math.round((razao - 1) * 100) : null;
  return {
    dia: window.GN_SIM5X2_DOM_IDX,
    nivel: razao >= window.GN_SIM5X2_APERTO_GRAVE ? 'grave'
         : razao >= window.GN_SIM5X2_APERTO ? 'atencao' : 'sobra',
    tipo: 'domingo_direito',
    msg: `Domingo de verdade: a tabela mostra ${d.pessoas}, mas com as folgas de direito sobram ~${real} — ${brl(porPessoa)} por pessoa${pct == null ? '' : `, ${pct >= 0 ? pct + '% acima' : (-pct) + '% abaixo'} do normal da loja`}. Cobrir com ~${dom.aMais} extra${dom.aMais === 1 ? '' : 's'} devolve o domingo ao patamar da tabela.`,
  };
};

// ── JORNADA, 42 HORAS E O BANCO QUE TEM QUE ZERAR ──────────────────────────
//
// O banco de horas só funciona se ele FECHA. A regra da casa: 42 horas semanais
// trabalhadas; o que passar disso é hora extra que entra no banco e precisa ser
// compensada com folga até o fim do ciclo de 6 meses — todo mundo 0 a 0.
//
// Daí vem a pergunta que a simulação tem que responder antes de a escala valer: a 5x2
// desta loja cabe em 42h por pessoa? Se não couber, o banco não "aperta um pouco" — ele
// cresce toda semana e, no fim do ciclo, vira uma dívida que só se paga com folga (o que
// reabre o buraco) ou com hora extra em dinheiro.
//
// Em números reais: Guarulhos precisa de 48,4h por pessoa/semana. São +6,4h por semana,
// 167h em seis meses, 20 dias de folga por pessoa só pra zerar. Não é disciplina, é
// aritmética — e é melhor descobrir no rascunho.
window.GN_SIM5X2_META_SEMANAL = 42;     // horas trabalhadas por semana, por pessoa
window.GN_SIM5X2_TETO_DIA     = 10;     // limite legal por dia (8h + 2h extras)
window.GN_SIM5X2_BANCO_MESES  = 6;      // ciclo do banco de horas
window.GN_SIM5X2_BANCO_SEMANAS = 26;

// `horasDia` é a jornada diária simulada. Vem preenchida com a que a loja já pratica e é
// editável — é o botão que o dono quis: "e se todo mundo fizer 8h30?".
window.gnSim5x2Horas = function (funcs, folgas, perfil, horasDia) {
  const h = Number(horasDia) || 0;
  const pessoas = (funcs || []).map((f, i) => ({ f, i })).filter(x => x.f && x.f.nome);
  const META = window.GN_SIM5X2_META_SEMANAL;

  const porPessoa = pessoas.map(x => {
    const dias = 7 - (((folgas || {})[x.i] || []).length);
    const semana = dias * h;
    return {
      i: x.i, nome: x.f.nome, setor: x.f.setor || '—',
      dias, semana,
      excedente: semana - META,
      acimaDoTeto: h > window.GN_SIM5X2_TETO_DIA,
    };
  });

  // O que a LOJA precisa entregar por semana, pelo histórico: pessoa-dias × jornada.
  const comBase = (perfil || []).filter(p => p.confiavel && p.pessoas);
  const pessoaDias = comBase.reduce((a, p) => a + p.pessoas, 0);
  const horasNecessarias = pessoaDias * h;
  // Dividido pela equipe, é o que cada um teria que fazer pra loja rodar como roda hoje.
  //
  // Sem pessoa-dias no histórico isto DEVE ser null, não zero: zero fazia a conta dar
  // "0h por semana, dentro das 42h — o banco fecha 0 a 0", que é a tranquilização mais
  // perigosa que esta tela podia dar. Loja sem histórico não tem veredito.
  const porPessoaNecessaria = (pessoas.length && pessoaDias)
    ? horasNecessarias / pessoas.length : null;

  const excedenteSemanal = porPessoaNecessaria == null ? null : porPessoaNecessaria - META;
  const bancoCiclo = excedenteSemanal == null ? null : excedenteSemanal * window.GN_SIM5X2_BANCO_SEMANAS;
  // Pra zerar, a folga vale um dia de meta (42h ÷ 5 dias).
  const diasPraZerar = (bancoCiclo == null || bancoCiclo <= 0) ? 0 : bancoCiclo / (META / 5);

  return {
    horasDia: h,
    meta: META,
    // Jornada que faria 42h exatas em 5 dias — a âncora da conversa (8h24).
    jornadaDaMeta: META / 5,
    porPessoa,
    entregueSemana: porPessoa.reduce((a, p) => a + p.semana, 0),
    horasNecessarias: horasNecessarias || null,
    porPessoaNecessaria,
    excedenteSemanal,
    bancoCiclo,
    diasPraZerar,
    fecha: excedenteSemanal == null ? null : excedenteSemanal <= 0,
    acimaDoTeto: h > window.GN_SIM5X2_TETO_DIA,
    semBase: comBase.length < 7,
  };
};

window.gnSim5x2HorasTexto = function (hr) {
  if (!hr || hr.porPessoaNecessaria == null) {
    return 'Sem histórico suficiente pra dizer quantas horas por pessoa a semana exige.';
  }
  const f1 = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
  let t = `Pra loja rodar como roda hoje, cada pessoa precisaria de ${f1(hr.porPessoaNecessaria)}h por semana`;
  if (hr.fecha) {
    t += ` — dentro das ${hr.meta}h. O banco fecha 0 a 0 no ciclo.`;
  } else {
    t += `, ${f1(hr.excedenteSemanal)}h acima das ${hr.meta}h. Isso vira ${f1(hr.bancoCiclo)}h de banco por pessoa em ${window.GN_SIM5X2_BANCO_MESES} meses — ${f1(hr.diasPraZerar)} dias de folga só pra zerar.`;
  }
  if (hr.acimaDoTeto) t += ` ⚠ A jornada simulada (${f1(hr.horasDia)}h/dia) passa do teto legal de ${window.GN_SIM5X2_TETO_DIA}h por dia.`;
  return t;
};

// ── EFETIVAR A 5x2: HORÁRIO, PONTOS DE ATENÇÃO E A GRAVAÇÃO NA ESCALA ──────────────────
//
// Pedido de 07/12/2026, às vésperas do 5x2 começar: o simulador deixa de ser só rascunho e
// ganha a finalização — horário de cada um ("pra saber se bate"), os pontos de atenção da
// regra nova e um botão que, com a senha do GERENTE da loja ou de um MESTRE, faz a escala
// planejada passar a valer na Escala de Funcionários.
//
// As funções daqui são puras (sem banco, sem tela) pra o teste poder cobrar cada regra.
window.GN_SIM5X2_INTERJORNADA_MIN = 11;   // CLT art. 66: 11h entre o fim de um dia e o início do outro
window.GN_SIM5X2_CARGOS_EFETIVAR  = ['gerente', 'mestre'];   // sub-gerente NÃO valida
// O que a efetivação pode trocar. Qualquer outro status do dia (férias, afastamento,
// atestado, falta, suspensão, banco de horas, NT…) é fato daquela semana, não planejamento,
// e fica como está — a 5x2 não apaga férias de ninguém.
window.GN_SIM5X2_PRESENCA = ['PRESENTE', 'HORISTA', 'JOVEM APRENDIZ', 'MEIO TURNO'];

const _gnHHMM = t => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim());
  if (!m) return null;
  const h = +m[1], mi = +m[2];
  return (h > 23 || mi > 59) ? null : h * 60 + mi;
};
// Minutos LÍQUIDOS do dia (1h de almoço descontada), igual ao _calcHorasSemanais da Escala
// e ao _sim5x2HorasDoDia — senão o simulador e a escala dariam totais diferentes pro mesmo
// horário. Saída menor que a entrada = virou a meia-noite. Saída IGUAL à entrada não é
// turno de 24h: é campo preenchido errado ("00:00–00:00" na escala real de Pedreira,
// Rancho e Boulevard) — conta como sem horário, em vez de acusar 23h de trabalho.
window.gnSim5x2MinutosDia = function (entrada, saida) {
  const e = _gnHHMM(entrada), s = _gnHHMM(saida);
  if (e == null || s == null || e === s) return null;
  let m = s - e; if (m < 0) m += 1440;
  return Math.max(0, m - 60);
};
// Horário do dia d de uma pessoa no plano: o ajuste daquele dia, ou o horário geral dela.
window.gnSim5x2HorarioDia = function (hor, d) {
  const aj = hor && hor.dias && hor.dias[d];
  if (aj && aj.entrada && aj.saida) return { entrada: aj.entrada, saida: aj.saida, ajuste: true };
  if (hor && hor.entrada && hor.saida) return { entrada: hor.entrada, saida: hor.saida, ajuste: false };
  return null;
};

// Os pontos da regra nova, pessoa a pessoa.
//   graves  → bloqueiam a validação (a escala estaria errada ou ilegal)
//   atencao → avisam; o gerente valida ciente
// `foraDaSimulacao` são nomes que estão na Escala e não na simulação: a efetivação não teria
// o que gravar pra eles, e eles seguiriam no 6x1 sem ninguém perceber.
window.gnSim5x2Pontos = function (funcs, folgas, horarios, opts) {
  opts = opts || {};
  const META = window.GN_SIM5X2_META_SEMANAL, TETO = window.GN_SIM5X2_TETO_DIA;
  const INTER = window.GN_SIM5X2_INTERJORNADA_MIN * 60;
  const DOM = window.GN_SIM5X2_DOM_IDX, DIAS = window.GN_SIM5X2_DIAS;
  const f1 = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
  const graves = [], atencao = [], porPessoa = [];
  const domSemFolga = { F: [], M: [] };

  (funcs || []).forEach((f, i) => {
    if (!f || !f.nome) return;
    if (window.gnForaDo5x2(f)) return;   // dias e horário dele são os da Escala; o plano não mexe
    const nome = f.nome;
    const fol = ((folgas || {})[i] || []);
    const hor = (horarios || {})[i] || null;
    const trab = [0, 1, 2, 3, 4, 5, 6].filter(d => !fol.includes(d));
    if (fol.length !== window.GN_SIM5X2_FOLGAS) {
      graves.push({ i, tipo: 'folgas', msg: `${nome}: ${fol.length} folga${fol.length === 1 ? '' : 's'} na semana — o 5x2 pede exatamente 2.` });
    }
    let min = 0; const semHor = [];
    trab.forEach(d => {
      const h = window.gnSim5x2HorarioDia(hor, d);
      const m = h ? window.gnSim5x2MinutosDia(h.entrada, h.saida) : null;
      if (m == null) { semHor.push(DIAS[d]); return; }
      min += m;
      if (m > TETO * 60) graves.push({ i, tipo: 'teto', msg: `${nome}: ${DIAS[d].toLowerCase()} com ${f1(m / 60)}h de trabalho — passa do teto legal de ${TETO}h por dia.` });
    });
    if (semHor.length) {
      graves.push({ i, tipo: 'sem_horario', msg: `${nome}: sem horário ${semHor.length === trab.length ? 'nos dias de trabalho' : 'em ' + semHor.join(', ').toLowerCase()}.` });
    }
    // Descanso entre um dia e o seguinte. A semana se repete, então domingo → segunda conta.
    trab.forEach(d => {
      const prox = (d + 1) % 7;
      if (fol.includes(prox)) return;
      const a = window.gnSim5x2HorarioDia(hor, d), b = window.gnSim5x2HorarioDia(hor, prox);
      if (!a || !b) return;
      const ea = _gnHHMM(a.entrada), sa = _gnHHMM(a.saida), eb = _gnHHMM(b.entrada);
      if (ea == null || sa == null || eb == null) return;
      const fim = sa <= ea ? sa + 1440 : sa;      // saída depois da meia-noite
      const descanso = 1440 + eb - fim;
      if (descanso < INTER) graves.push({ i, tipo: 'interjornada',
        msg: `${nome}: de ${DIAS[d].toLowerCase()} pra ${DIAS[prox].toLowerCase()} são só ${f1(descanso / 60)}h de descanso (sai ${a.saida}, volta ${b.entrada}) — a lei pede ${window.GN_SIM5X2_INTERJORNADA_MIN}h.` });
    });
    const semanaH = semHor.length ? null : min / 60;
    porPessoa.push({ i, nome, semanaH, dias: trab.length });
    if (semanaH != null && fol.length === window.GN_SIM5X2_FOLGAS) {
      if (semanaH > META + 0.05) atencao.push({ i, tipo: 'acima_42', msg: `${nome}: ${f1(semanaH)}h na semana — ${f1(semanaH - META)}h acima das ${META}h, vai pro banco toda semana.` });
      else if (semanaH < META - 0.05) atencao.push({ i, tipo: 'abaixo_42', msg: `${nome}: ${f1(semanaH)}h na semana — ${f1(META - semanaH)}h abaixo das ${META}h, fica devendo ao banco.` });
    }
    const sx = String(f.sexo || '').toUpperCase();
    if (!fol.includes(DOM) && (sx === 'F' || sx === 'M')) domSemFolga[sx].push(nome);
  });

  // No começo quase a loja inteira cai aqui: o horário vem do 6x1 de hoje (7h20 × 5 dias ≈
  // 36h40). Trinta linhas iguais escondem o resto da lista, então acima de 3 vira uma só.
  ['abaixo_42', 'acima_42'].forEach(tipo => {
    const its = atencao.filter(a => a.tipo === tipo);
    if (its.length <= 3) return;
    const ph = its.map(a => porPessoa.find(p => p.i === a.i)).filter(Boolean);
    const md = ph.reduce((a, p) => a + p.semanaH, 0) / ph.length;
    const resumo = { tipo, pessoas: its.map(a => a.i), msg: tipo === 'abaixo_42'
      ? `${its.length} pessoas abaixo das ${META}h na semana (média ${f1(md)}h) — ficam devendo ao banco. Em 5x2 cada dia precisa de ${f1(META / 5)}h líquidas (ex.: 08:00 às 17:24 com 1h de almoço).`
      : `${its.length} pessoas acima das ${META}h na semana (média ${f1(md)}h) — vai pro banco toda semana.` };
    for (let k = atencao.length - 1; k >= 0; k--) if (atencao[k].tipo === tipo) atencao.splice(k, 1);
    atencao.push(resumo);
  });

  // A escala efetivada se REPETE toda semana (a Escala herda a folga pra semana seguinte).
  // Quem não folga domingo aqui nunca folgaria — e a folga dominical é direito: mulher a cada
  // 15 dias, homem uma por mês. O revezamento é troca semana a semana na Escala, não algo que
  // uma semana-modelo resolva; o aviso existe pra isso não ser descoberto na fiscalização.
  const nF = domSemFolga.F.length, nM = domSemFolga.M.length;
  if (nF || nM) {
    const partes = [];
    if (nF) partes.push(`${nF} ${nF === 1 ? 'mulher' : 'mulheres'} (direito: um domingo sim, outro não)`);
    if (nM) partes.push(`${nM} ${nM === 1 ? 'homem' : 'homens'} (direito: um domingo por mês)`);
    atencao.push({ tipo: 'domingo', msg: `Domingo: ${partes.join(' e ')} não folgam domingo nesta escala. Ela se repete toda semana — a folga de domingo de cada um tem que ser trocada na Escala, semana a semana.` });
  }
  // Sem o sexo a conta do domingo não sai — e o aviso acima se cala justamente onde mais falta.
  const semSexo = (funcs || []).filter(f => f && f.nome && !window.gnForaDo5x2(f) && !['F', 'M'].includes(String(f.sexo || '').toUpperCase())).length;
  if (semSexo) atencao.push({ tipo: 'sem_sexo', msg: `${semSexo} pessoa${semSexo === 1 ? '' : 's'} sem sexo informado — sem isso não dá pra conferir a folga de domingo de direito. Preencha na aba Escala, no cadastro do funcionário.` });
  (opts.foraDaSimulacao || []).forEach(nome => graves.push({ tipo: 'fora', msg: `${nome} está na Escala e não está na simulação — sem isso ficaria no horário antigo.` }));
  (opts.saiuDaEscala || []).forEach(nome => atencao.push({ tipo: 'saiu', msg: `${nome} está na simulação mas não está mais na Escala — vai ser ignorado.` }));
  return { graves, atencao, porPessoa };
};

// ── PLANEJAMENTO DO MÊS: AS SEMANAS NÃO SÃO IGUAIS ─────────────────────────────────────
//
// "Cria a semana, porém temos 4, e tem os domingos que são intercalados" (07/12/2026).
// Uma semana-modelo repetida não cumpre a folga dominical: a mulher folga um domingo sim,
// outro não; o homem, um domingo por mês. Então o simulador passa a planejar 4 ou 5 semanas
// — `semanas` é uma lista de mapas de folgas {i:[d,d]}, um por semana, na ordem.
window.GN_SIM5X2_SEMANAS_MES = [4, 5];

// A conferência do domingo no mês, pessoa a pessoa.
//   mulher: nunca dois domingos SEGUIDOS de trabalho dentro do plano (um sim, outro não);
//   homem : pelo menos um domingo de folga no plano.
window.gnSim5x2DomingoMes = function (funcs, semanas) {
  const DOM = window.GN_SIM5X2_DOM_IDX;
  const out = [];
  (funcs || []).forEach((f, i) => {
    if (!f || !f.nome || window.gnForaDo5x2(f)) return;
    const sx = String(f.sexo || '').toUpperCase();
    const folgaDom = (semanas || []).map(s => ((s || {})[i] || []).includes(DOM));
    const n = folgaDom.filter(Boolean).length;
    let ok = null, msg = '';
    if (sx === 'F') {
      const seguidos = folgaDom.findIndex((x, k) => k > 0 && !x && !folgaDom[k - 1]);
      ok = seguidos < 0;
      if (!ok) msg = `${f.nome}: trabalha os domingos das semanas ${seguidos} e ${seguidos + 1} seguidos — mulher folga um domingo sim, outro não.`;
    } else if (sx === 'M') {
      ok = n >= 1;
      if (!ok) msg = `${f.nome}: nenhum domingo de folga no mês — homem tem direito a um por mês.`;
    }
    out.push({ i, nome: f.nome, sexo: sx, folgaDom, domingos: n, ok, msg });
  });
  return out;
};

// Maior sequência de dias de trabalho de uma pessoa no mês, atravessando a virada das
// semanas. Com as folgas mudando de semana pra semana, a folga de segunda numa semana e a de
// sábado na seguinte deixam 11 dias seguidos — coisa que nenhuma semana sozinha mostra. A
// lei pede o descanso semanal dentro de 7 dias: mais de 6 seguidos é irregular.
window.GN_SIM5X2_MAX_SEGUIDOS = 6;
// `desde` (opcional): só conta a sequência que chega até essa posição ou passa dela — serve
// pra pôr a semana da Escala de ANTES do plano na frente (ela não se mexe aqui) e cobrar só
// o que o plano encosta.
window.gnSim5x2DiasSeguidos = function (semanas, i, desde) {
  desde = desde | 0;
  let max = 0, maxIni = 0, cur = 0, ini = 0, pos = 0;
  const fecha = () => { if (cur && pos - 1 >= desde && cur > max) { max = cur; maxIni = ini; } };
  (semanas || []).forEach(s => {
    for (let d = 0; d < 7; d++, pos++) {
      if (((s || {})[i] || []).includes(d)) { fecha(); cur = 0; continue; }
      if (!cur) ini = pos;
      cur++;
    }
  });
  fecha();
  return { max, ini: maxIni, fim: maxIni + max - 1 };
};

// O dia de trabalho de cada posição: 0 na folga, 1, 2, 3… seguidos. É o que a tela pinta: a
// gerente vê uma semana por vez e não enxerga que a semana chegou com 5 dias nas costas.
window.gnSim5x2ContagemDias = function (semanas, i) {
  const out = []; let cur = 0;
  (semanas || []).forEach(s => {
    for (let d = 0; d < 7; d++) {
      cur = ((s || {})[i] || []).includes(d) ? 0 : cur + 1;
      out.push(cur);
    }
  });
  return out;
};

// A sequência completa que a conta dos dias seguidos olha: a semana da Escala antes do plano
// (se veio), as semanas do plano e a continuação automática (3× o plano).
window.gnSim5x2SequenciaCompleta = function (semanas, antes) {
  const ext = window.gnSim5x2Continuar(semanas, (semanas || []).length * 3);
  return antes ? [antes].concat(ext) : ext;
};

// Uma troca de folga que tira a pessoa de mais de 6 dias seguidos: move UMA folga de UMA
// semana do plano pra outro dia da mesma semana (continua com 2 folgas). Não mexe na folga
// de domingo nem joga folga pro domingo — o revezamento do domingo é direito e já foi
// conferido. Prefere a troca que resolve, depois a menor mudança (dia mais perto), depois o
// dia mais fraco de venda. Devolve null se nenhuma troca única melhora.
//
// Com `funcs` (11/12/2026), olha também o SETOR da pessoa no dia em que a folga cai: evita
// deixar o setor sem ninguém (`vazio`) e evita criar um dia com menos gente do setor que o dia
// mais fraco que a semana já tinha (`fraco`). Quando não há troca sem isso, aplica a melhor e
// devolve o aviso — cobertura é atenção, não bloqueia (decisão do dono).
// Setor que fica sem ninguém num dia do plano porque TODOS do setor folgam juntos — vale pra
// folga posta à mão também, não só pra troca do 🔧. Setor de 1 pessoa (toda folga dela esvazia)
// e gente sem setor ("—") ficam fora. Só aviso: em 11/12 apareceu em 4 de 17 cenários reais
// (ASG, Copa/Bar, Sub Gerente com 2 pessoas folgando no mesmo dia).
window.gnSim5x2SetoresVazios = function (funcs, semanas) {
  const porSetor = {};
  (funcs || []).forEach((f, i) => {
    if (!f || !f.nome) return;
    const s = String(f.setor || '').trim();
    if (!s || s === '—') return;
    (porSetor[s] = porSetor[s] || []).push(i);
  });
  const out = [];
  (semanas || []).forEach((sem, k) => {
    Object.keys(porSetor).sort().forEach(setor => {
      const is = porSetor[setor]; if (is.length < 2) return;
      for (let d = 0; d < 7; d++) {
        if (is.every(i => (((sem || {})[i]) || []).includes(d)))
          out.push({ k, dia: d, setor, nomes: is.map(i => funcs[i].nome) });
      }
    });
  });
  return out;
};
window.gnSim5x2Cobertura = function (funcs, semana, i, dia) {
  const f = (funcs || [])[i]; if (!f) return null;
  const setor = String(f.setor || '—');
  const doSetor = (funcs || []).map((g, j) => ({ g, j })).filter(x => x.g && x.g.nome && String(x.g.setor || '—') === setor);
  const conta = (sem, d) => doSetor.filter(x => !(((sem || {})[x.j]) || []).includes(d)).length;
  return { setor, conta, total: doSetor.length };
};
window.gnSim5x2QuebrarSeguidos = function (semanas, i, antes, perfil, funcs) {
  const DOM = window.GN_SIM5X2_DOM_IDX, LIM = window.GN_SIM5X2_MAX_SEGUIDOS;
  const desde = antes ? 7 : 0;
  const medir = sem => window.gnSim5x2DiasSeguidos(window.gnSim5x2SequenciaCompleta(sem, antes), i, desde).max;
  const atual = medir(semanas);
  if (atual <= LIM) return null;
  const venda = d => { const p = (perfil || [])[d]; return p && p.venda > 0 ? p.venda : Infinity; };
  let melhor = null;
  (semanas || []).forEach((s, k) => {
    const fol = ((s || {})[i] || []);
    fol.forEach(de => {
      if (de === DOM) return;
      for (let para = 0; para < 7; para++) {
        if (para === DOM || fol.includes(para)) continue;
        const sem = semanas.map(x => Object.assign({}, x));
        sem[k][i] = fol.filter(x => x !== de).concat(para).sort((a, b) => a - b);
        const max = medir(sem);
        if (max >= atual) continue;
        const c = { k, de, para, max, ok: max <= LIM, dist: Math.abs(de - para), v: venda(para), vazio: false, fraco: false };
        const cob = funcs && window.gnSim5x2Cobertura(funcs, s, i, para);
        if (cob && cob.total > 1) {
          // Com 1 pessoa só no setor, ele já fica vazio em toda folga dela: não é a troca que causa.
          const depois = cob.conta(sem[k], para);
          let menor = Infinity; for (let d = 0; d < 7; d++) menor = Math.min(menor, cob.conta(s, d));
          c.setor = cob.setor; c.ficam = depois;
          c.vazio = depois === 0; c.fraco = !c.vazio && depois < menor;
        }
        const melhorQue = !melhor || (c.ok !== melhor.ok ? c.ok
          : !c.ok && c.max !== melhor.max ? c.max < melhor.max
          : c.vazio !== melhor.vazio ? !c.vazio
          : c.fraco !== melhor.fraco ? !c.fraco
          : c.dist !== melhor.dist ? c.dist < melhor.dist
          : c.v !== melhor.v ? c.v < melhor.v : false);
        if (melhorQue) melhor = c;
      }
    });
  });
  return melhor ? { k: melhor.k, de: melhor.de, para: melhor.para, max: melhor.max, ok: melhor.ok, antes: atual,
    setor: melhor.setor, ficam: melhor.ficam, vazio: melhor.vazio, fraco: melhor.fraco } : null;
};

// Setores que contam pra cobertura: 2+ pessoas, com setor preenchido (mesma regra do
// gnSim5x2SetoresVazios). {setor: [índices]}.
window.gnSim5x2Setores = function (funcs) {
  const m = {};
  (funcs || []).forEach((f, i) => {
    if (!f || !f.nome) return;
    const s = String(f.setor || '').trim();
    if (!s || s === '—') return;
    (m[s] = m[s] || []).push(i);
  });
  Object.keys(m).forEach(k => { if (m[k].length < 2) delete m[k]; });
  return m;
};
// Escolhe a turma/semana de domingo de cada pessoa sem juntar o setor (11/12/2026: o Revezar
// juntava as duas pessoas da ASG/Copa no mesmo domingo). Entre as opções, prefere a que tem
// MENOS gente do setor já folgando ali e, no empate, a que tem menos gente da loja — assim o
// domingo da loja continua equilibrado como antes.
window._gnSim5x2EscolherTurma = function (opcoes, setor, ocupSetor, ocupLoja) {
  let melhor = opcoes[0];
  opcoes.forEach(t => {
    const a = (ocupSetor[setor + '|' + t] || 0), b = (ocupSetor[setor + '|' + melhor] || 0);
    if (a < b || (a === b && (ocupLoja[t] || 0) < (ocupLoja[melhor] || 0))) melhor = t;
  });
  return melhor;
};
// Passe final do Revezar/Acompanhar: dia de semana em que o setor inteiro folga ganha uma
// troca — a folga de alguém do setor vai pro dia mais fraco de venda em que o setor não fica
// vazio. Nunca mexe no domingo, nunca mexe na semana 1 do Acompanhar (é da gerente), não
// "corrige" o dia que a gerente já deixou vazio na semana 1, mantém as 2 folgas e só aceita a
// troca que não piora os dias seguidos da pessoa.
window.gnSim5x2EspalharSetor = function (funcs, semanas, desdeK, base, perfil) {
  const DOM = window.GN_SIM5X2_DOM_IDX, LIM = window.GN_SIM5X2_MAX_SEGUIDOS;
  const venda = d => { const p = (perfil || [])[d]; return p && p.venda > 0 ? p.venda : Infinity; };
  const fracos = [0, 1, 2, 3, 4, 5].sort((a, b) => venda(a) - venda(b) || a - b);
  const setores = window.gnSim5x2Setores(funcs);
  const doBase = (is, d) => is.every(i => (((base || {})[i]) || []).includes(d));
  const vazio = (sem, is, d) => is.every(i => ((sem[i]) || []).includes(d));
  const seg = (sems, i) => window.gnSim5x2DiasSeguidos(sems, i).max;
  for (let k = desdeK; k < semanas.length; k++) {
    Object.keys(setores).sort().forEach(setor => {
      const is = setores[setor];
      for (let d = 0; d < 7; d++) {
        if (d === DOM || !vazio(semanas[k], is, d) || doBase(is, d)) continue;
        let feito = false;
        for (const i of is) {
          if (feito) break;
          if (window.gnForaDo5x2(funcs[i])) continue;
          const fol = semanas[k][i] || [];
          for (const para of fracos) {
            if (fol.includes(para)) continue;
            const nova = fol.filter(x => x !== d).concat(para).sort((a, b) => a - b);
            const teste = semanas.map(x => Object.assign({}, x)); teste[k][i] = nova;
            if (vazio(teste[k], is, para)) continue;
            if (seg(teste, i) > Math.max(seg(semanas, i), LIM)) continue;
            semanas[k][i] = nova; feito = true; break;
          }
        }
      }
    });
  }
  return semanas;
};

// Monta o revezamento dos domingos a partir das folgas da 1ª semana. Mantém as 2 folgas de
// cada um: na semana em que a pessoa folga domingo, o domingo entra no lugar de uma folga de
// semana; na semana em que trabalha, o domingo sai e entra o dia mais fraco de venda que ela
// ainda não folga. As mulheres são divididas em duas turmas (metade folga num domingo, metade
// no outro) e os homens espalhados pelas semanas — senão o domingo esvaziava de uma vez.
// Quem está sem sexo informado fica como na 1ª semana: sem saber o direito, não inventa.
window.gnSim5x2RevezarDomingos = function (funcs, base, nSemanas, perfil) {
  const DOM = window.GN_SIM5X2_DOM_IDX;
  const N = Math.max(1, nSemanas | 0);
  const venda = d => { const p = (perfil || [])[d]; return p && p.venda > 0 ? p.venda : Infinity; };
  // Dias de semana, do mais fraco pro mais forte (sem domingo); sem venda conhecida vai pro fim.
  const fracos = [0, 1, 2, 3, 4, 5].sort((a, b) => venda(a) - venda(b) || a - b);
  const semanas = Array.from({ length: N }, () => ({}));
  // Turma/semana de domingo sem juntar o setor (setor de 1 pessoa ou sem setor: só equilíbrio
  // da loja). Ocupação por setor conta mulheres e homens juntos.
  const setorDe = i => { const f = funcs[i]; const s = String((f && f.setor) || '').trim(); return s && s !== '—' ? s : '#' + i; };
  const ocupSetor = {}, ocupF = {}, ocupM = {};
  const marcar = (i, ks) => ks.forEach(k => { const c = setorDe(i) + '|' + k; ocupSetor[c] = (ocupSetor[c] || 0) + 1; });
  const semDomF = t => Array.from({ length: N }, (_, k) => k).filter(k => k % 2 === t);
  (funcs || []).forEach((f, i) => {
    if (!f || !f.nome) return;
    const b = ((base || {})[i] || []).slice();
    const sx = window.gnForaDo5x2(f) ? '' : String(f.sexo || '').toUpperCase();   // horista/aprendiz: fica como está
    let folgaNaSemana;
    if (sx === 'F') {
      // Turma 0/1 vira "a semana 0 ou a 1"; a ocupação do setor é medida nessas semanas.
      const sc = t => semDomF(t).reduce((a, k) => a + (ocupSetor[setorDe(i) + '|' + k] || 0), 0);
      const t = [0, 1].reduce((m, x) => sc(x) < sc(m) || (sc(x) === sc(m) && (ocupF[x] || 0) < (ocupF[m] || 0)) ? x : m, 0);
      ocupF[t] = (ocupF[t] || 0) + 1; marcar(i, semDomF(t));
      folgaNaSemana = k => k % 2 === t;
    } else if (sx === 'M') {
      const t = window._gnSim5x2EscolherTurma(Array.from({ length: N }, (_, k) => k), setorDe(i), ocupSetor, ocupM);
      ocupM[t] = (ocupM[t] || 0) + 1; marcar(i, [t]);
      folgaNaSemana = k => k === t;
    }
    else { for (let k = 0; k < N; k++) semanas[k][i] = b.slice(); return; }
    const uteis = b.filter(d => d !== DOM);
    for (let k = 0; k < N; k++) {
      let fs;
      if (folgaNaSemana(k)) {
        fs = [uteis[0] != null ? uteis[0] : fracos[0], DOM];
      } else {
        fs = uteis.slice(0, 2);
        for (const d of fracos) { if (fs.length >= 2) break; if (!fs.includes(d)) fs.push(d); }
      }
      semanas[k][i] = [...new Set(fs)].sort((a, c) => a - c);
    }
  });
  return window.gnSim5x2EspalharSetor(funcs, semanas, 0, base, perfil);
};

// As semanas 2 em diante ACOMPANHANDO a 1ª (11/12/2026). A gerente monta a semana 1 e espera
// que o resto siga — antes as outras abas ficavam com a sugestão antiga e a virada dava 7 a
// 10 dias seguidos (Nova América). Igual ao Revezar, mas a semana 1 fica EXATAMENTE como a
// gerente deixou e o domingo de cada um parte dela: mulher que folga domingo na 1ª folga nas
// semanas ímpares (1, 3, 5), a que trabalha folga nas pares; homem que folga domingo na 1ª já
// teve o do mês, os outros são espalhados pelas semanas 2 em diante. Sem sexo: repete a 1ª.
window.gnSim5x2SeguirSem1 = function (funcs, base, nSemanas, perfil) {
  const DOM = window.GN_SIM5X2_DOM_IDX;
  const N = Math.max(1, nSemanas | 0);
  const venda = d => { const p = (perfil || [])[d]; return p && p.venda > 0 ? p.venda : Infinity; };
  const fracos = [0, 1, 2, 3, 4, 5].sort((a, b) => venda(a) - venda(b) || a - b);
  const semanas = Array.from({ length: N }, () => ({}));
  // Domingo do homem: a semana (2 em diante) com menos gente do setor folgando domingo nela —
  // conta as mulheres (que já vêm da Sem 1) e os homens já distribuídos.
  const setorDe = i => { const f = funcs[i]; const s = String((f && f.setor) || '').trim(); return s && s !== '—' ? s : '#' + i; };
  const ocupSetor = {}, ocupM = {};
  (funcs || []).forEach((f, i) => {
    if (!f || !f.nome || window.gnForaDo5x2(f) || String(f.sexo || '').toUpperCase() !== 'F') return;
    const domNa1 = (((base || {})[i]) || []).includes(DOM);
    for (let k = 1; k < N; k++) if ((k % 2 === 0) === domNa1) { const c = setorDe(i) + '|' + k; ocupSetor[c] = (ocupSetor[c] || 0) + 1; }
  });
  (funcs || []).forEach((f, i) => {
    const b = ((base || {})[i] || []).slice().sort((x, y) => x - y);
    semanas[0][i] = b.slice();
    if (!f || !f.nome) { for (let k = 1; k < N; k++) semanas[k][i] = b.slice(); return; }
    const sx = window.gnForaDo5x2(f) ? '' : String(f.sexo || '').toUpperCase();
    const domNa1 = b.includes(DOM);
    let folgaNaSemana;
    if (sx === 'F') folgaNaSemana = k => (k % 2 === 0) === domNa1;
    else if (sx === 'M') {
      if (domNa1 || N < 2) folgaNaSemana = () => false;
      else {
        const t = window._gnSim5x2EscolherTurma(Array.from({ length: N - 1 }, (_, k) => k + 1), setorDe(i), ocupSetor, ocupM);
        ocupM[t] = (ocupM[t] || 0) + 1; const c = setorDe(i) + '|' + t; ocupSetor[c] = (ocupSetor[c] || 0) + 1;
        folgaNaSemana = k => k === t;
      }
    } else { for (let k = 1; k < N; k++) semanas[k][i] = b.slice(); return; }
    const uteis = b.filter(d => d !== DOM);
    for (let k = 1; k < N; k++) {
      let fs;
      if (folgaNaSemana(k)) fs = [uteis[0] != null ? uteis[0] : fracos[0], DOM];
      else {
        fs = uteis.slice(0, 2);
        for (const d of fracos) { if (fs.length >= 2) break; if (!fs.includes(d)) fs.push(d); }
      }
      semanas[k][i] = [...new Set(fs)].sort((x, y) => x - y);
    }
  });
  return window.gnSim5x2EspalharSetor(funcs, semanas, 1, base, perfil);
};
// Quais abas (2 em diante) NÃO estão como a 1ª as deixaria — mexidas à mão. Serve pra cenário
// salvo antes de existir o "acompanhar": o que bate segue acompanhando, o resto fica.
window.gnSim5x2Editadas = function (funcs, semanas, perfil) {
  const sem = semanas || [], seg = window.gnSim5x2SeguirSem1(funcs, sem[0], sem.length, perfil);
  const chave = o => JSON.stringify(Object.keys(o || {}).filter(i => ((o[i] || []).length || (funcs || [])[i]) && !window.gnForaDo5x2((funcs || [])[i]))
    .sort((a, b) => a - b).map(i => [i, (o[i] || []).slice().sort((x, y) => x - y)]));
  const out = [];
  for (let k = 1; k < sem.length; k++) if (chave(sem[k]) !== chave(seg[k])) out.push(k);
  return out;
};

// ── REVEZAMENTO QUE CONTINUA SOZINHO (10/12/2026) ─────────────────────────────────────
// Antes, depois das semanas do plano a Escala repetia a ÚLTIMA aba pra sempre (e a semana
// nova herdava a FOLGA da anterior): o domingo congelava — a mulher que trabalhou o último
// domingo do plano trabalhava todos dali pra frente. Agora cada pessoa leva na Escala o seu
// ciclo (`rev5x2`) e as semanas depois do plano seguem o revezamento sozinhas.
//
// Qual aba do plano vale pra pessoa na semana k (0 = 1ª semana do plano). Dentro do plano, a
// própria. Depois:
//  - quem folga domingo sim, domingo não (mulher): continua alternando — num plano de 5
//    semanas, repetir as 5 juntaria dois domingos iguais na virada;
//  - quem folga 1 domingo no plano (homem): um a cada 4 semanas, contando do dele — garante
//    ao menos um por mês mesmo depois de um plano de 5 semanas;
//  - o resto (sem sexo, ajuste à mão): repete o plano em ciclo.
// Escolhe a aba de mesma situação de domingo mais perto da posição no ciclo.
window.GN_SIM5X2_CICLO_HOMEM = 4;
window.gnSim5x2CicloSemana = function (seq, k) {
  const N = (seq || []).length;
  if (!N) return -1;
  if (k < N) return Math.max(0, k);
  const DOM = window.GN_SIM5X2_DOM_IDX;
  const D = seq.map(s => (s || []).includes(DOM));
  const qtd = D.filter(Boolean).length;
  const alterna = N >= 2 && D.every((x, i) => i === 0 || x !== D[i - 1]);
  let alvo;
  if (alterna) alvo = D[k % 2];
  else if (qtd === 1) { const t = D.indexOf(true), P = window.GN_SIM5X2_CICLO_HOMEM; alvo = ((k - t) % P + P) % P === 0; }
  else return k % N;
  const j0 = k % N;
  if (D[j0] === alvo) return j0;
  for (let d = 1; d < N; d++) {
    const a = (j0 - d + N) % N, b = (j0 + d) % N;
    if (D[a] === alvo) return a;
    if (D[b] === alvo) return b;
  }
  return j0;
};
// O plano estendido: `total` semanas a partir da 1ª, com o que cada pessoa folgaria. Serve
// pra conferir a virada do plano pro revezamento automático (dias seguidos) antes de gravar.
window.gnSim5x2Continuar = function (semanas, total) {
  const sem = semanas || [], out = [];
  const pessoas = new Set();
  sem.forEach(s => Object.keys(s || {}).forEach(i => pessoas.add(i)));
  for (let k = 0; k < total; k++) {
    const o = {};
    pessoas.forEach(i => {
      const seq = sem.map(s => ((s || {})[i] || []).slice());
      const j = window.gnSim5x2CicloSemana(seq, k);
      o[i] = j < 0 ? [] : seq[j].slice();
    });
    out.push(o);
  }
  return out;
};
// O ciclo que vai junto da pessoa na Escala: semana de início (índice do calendário), as
// folgas de cada aba e o horário de cada dia da semana (pra refazer o horario_dias quando
// a folga troca de dia).
window.gnSim5x2RevDaPessoa = function (ini, seq, horario) {
  const hd = [];
  for (let d = 0; d < 7; d++) {
    const h = window.gnSim5x2HorarioDia(horario, d);
    hd.push(h ? { entrada: h.entrada, saida: h.saida } : { entrada: '', saida: '' });
  }
  return { ini, seq: (seq || []).map(s => (s || []).slice()), hd };
};
// A pessoa herdada pra semana `idx`: se ela tem ciclo, as folgas e o horário do dia saem
// dele. Só troca PRESENTE/FOLGA, igual ao Efetivar — férias, afastamento etc. ficam.
window.gnSim5x2HerdarRevezamento = function (f, idx) {
  const r = f && f.rev5x2;
  if (!r || !Array.isArray(r.seq) || !r.seq.length || idx == null || idx < r.ini) return f;
  const j = window.gnSim5x2CicloSemana(r.seq, idx - r.ini);
  if (j < 0) return f;
  const folgas = r.seq[j] || [];
  const PRES = new Set(window.GN_SIM5X2_PRESENCA);
  const dias = (f.dias || []).slice(); while (dias.length < 7) dias.push('PRESENTE');
  const presenca = dias.find(s => PRES.has(s) && s !== 'MEIO TURNO') || 'PRESENTE';
  const hd = [];
  for (let d = 0; d < 7; d++) {
    const st = dias[d] || 'PRESENTE', folga = folgas.includes(d);
    if (folga && (PRES.has(st) || st === 'FOLGA')) dias[d] = 'FOLGA';
    else if (!folga && st === 'FOLGA') dias[d] = presenca;
    const h = (r.hd || [])[d];
    hd.push(folga || !h ? { entrada: '', saida: '' } : { entrada: h.entrada || '', saida: h.saida || '' });
  }
  return Object.assign({}, f, { dias, horario_dias: r.hd ? hd : f.horario_dias });
};

// Aplica o plano numa semana da Escala (gn_comissoes.all_data[idx]). Pura: devolve a semana
// nova e o que mudou, sem tocar na original.
//
// `plano`: [{ id, nome, folgas:[d,d], horario:{entrada,saida,dias:{d:{entrada,saida}}} }]
// Casa pela id da vaga (a identidade da pessoa na Escala) e, sem id, pelo nome.
// Quem do plano é esta pessoa da semana. O `id` da vaga NÃO é estável entre semanas: semana
// gravada vazia é completada pela herança e as vagas são renumeradas (Boulevard, 07/12: o
// Jonatan era 25 na semana 48 e 26 da 51 em diante — casar só por id daria a folga de outra
// pessoa pra ele). Por isso: id + nome; depois só nome; e só id quando o nome do plano não
// existe na semana (nome corrigido entre a simulação e a validação).
window.gnSim5x2Casar = function (funcs, plano, ok) {
  const norm = s => String(s || '').trim().toLowerCase();
  const mesmoId = (a, b) => a.id != null && b.id != null && String(a.id) === String(b.id);
  const lista = plano || [], usados = new Set(), par = new Map();
  const vivos = (funcs || []).map((f, k) => ({ f, k })).filter(x => x.f && (!ok || ok(x.f)));
  const nomesSemana = new Set(vivos.map(x => norm(x.f.nome)));
  const passo = teste => vivos.forEach(({ f, k }) => {
    if (par.has(k)) return;
    const p = lista.find(x => !usados.has(x) && teste(x, f));
    if (p) { usados.add(p); par.set(k, p); }
  });
  passo((x, f) => mesmoId(x, f) && norm(x.nome) === norm(f.nome));
  passo((x, f) => norm(x.nome) === norm(f.nome));
  passo((x, f) => mesmoId(x, f) && !nomesSemana.has(norm(x.nome)));
  return { par, usados };
};

window.gnSim5x2AplicarSemana = function (wd, plano) {
  const PRES = new Set(window.GN_SIM5X2_PRESENCA);
  const novo = Object.assign({}, wd, { funcs: (wd && wd.funcs || []).slice() });
  const aplicados = [], mantidos = [], semPlano = [];
  // Horista e aprendiz não vão no plano e a linha deles não é tocada. Ficam fora do casamento também,
  // pra ninguém do plano cair neles pelo id da vaga (o id não é estável entre semanas).
  const nomeDe = x => String((x && x.nome) || '').trim().toLowerCase();
  const nomesPlano = new Set((plano || []).map(nomeDe));
  const fora = f => window.gnForaDo5x2(f) && !nomesPlano.has(nomeDe(f));
  const { par, usados } = window.gnSim5x2Casar(novo.funcs, plano, f => f.nome && String(f.nome).trim() && !f.arquivado && !fora(f));
  novo.funcs.forEach((f, k) => {
    if (!f || !f.nome || !String(f.nome).trim() || f.arquivado || fora(f)) return;
    const p = par.get(k);
    if (!p) { semPlano.push(f.nome); return; }
    const dias = (f.dias || []).slice(); while (dias.length < 7) dias.push('PRESENTE');
    // A presença "de sempre" da pessoa (horista continua horista), pra devolver ao dia que
    // era folga e passa a ser de trabalho. Meio turno é do dia, não da pessoa.
    const presenca = dias.find(s => PRES.has(s) && s !== 'MEIO TURNO') || 'PRESENTE';
    const hd = [];
    for (let d = 0; d < 7; d++) {
      const st = dias[d] || 'PRESENTE';
      const folga = (p.folgas || []).includes(d);
      if (folga) {
        if (PRES.has(st) || st === 'FOLGA') dias[d] = 'FOLGA';
        else mantidos.push({ nome: f.nome, dia: d, status: st });
      } else if (st === 'FOLGA') {
        dias[d] = presenca;
      } else if (!PRES.has(st)) {
        mantidos.push({ nome: f.nome, dia: d, status: st });
      }
      const h = folga ? null : window.gnSim5x2HorarioDia(p.horario, d);
      hd.push(h ? { entrada: h.entrada, saida: h.saida } : { entrada: '', saida: '' });
    }
    const base = p.horario && p.horario.entrada && p.horario.saida
      ? p.horario.entrada + '-' + p.horario.saida : (f.horario || '');
    novo.funcs[k] = Object.assign({}, f, { dias, horario_dias: hd, horario: base }, p.rev ? { rev5x2: p.rev } : {});
    aplicados.push(f.nome);
  });
  return { wd: novo, aplicados, mantidos, semPlano,
           naoEncontrados: (plano || []).filter(x => !usados.has(x)).map(x => x.nome) };
};

// ── DESFAZER A EFETIVAÇÃO ─────────────────────────────────────────────────────────────
// A efetivação guarda, por semana, só o que ELA mudou: dia a dia o status de antes e o que
// gravou, e o horário (base e por dia) de antes e o gravado. Desfazer devolve o "antes" só
// onde a Escala ainda está com o que a efetivação gravou — a falta lançada na quarta depois
// de efetivar é dado real e fica (vira "conflito", contado, não sobrescrito).
// A chave da pessoa é o `id` da vaga (o nome vai junto só pra mensagem e como reserva).
window.gnSim5x2Mudancas = function (antes, depois) {
  const out = [];
  const lista = (antes && antes.funcs) || [];
  ((depois && depois.funcs) || []).forEach((f, k) => {
    if (!f || !f.nome) return;
    // Antes e depois são a MESMA semana (a efetivação não mexe na ordem das vagas): a posição é
    // a identidade aqui.
    const a = lista[k];
    if (!a) return;
    const d = [];
    for (let i = 0; i < 7; i++) {
      const va = (a.dias || [])[i] == null ? null : a.dias[i], vd = (f.dias || [])[i] == null ? null : f.dias[i];
      if (va !== vd) d.push([i, va, vd]);
    }
    const h = (a.horario || '') !== (f.horario || '') ? [a.horario || '', f.horario || ''] : null;
    const ja = JSON.stringify(a.horario_dias || null), jd = JSON.stringify(f.horario_dias || null);
    const hd = ja !== jd ? [a.horario_dias || null, f.horario_dias || null] : null;
    // O ciclo do revezamento também volta no desfazer — senão as semanas criadas depois
    // continuariam revezando um plano desfeito.
    const ra = JSON.stringify(a.rev5x2 || null), rd = JSON.stringify(f.rev5x2 || null);
    const r = ra !== rd ? [a.rev5x2 || null, f.rev5x2 || null] : null;
    if (d.length || h || hd || r) out.push(Object.assign({ id: f.id == null ? null : f.id, nome: f.nome, d }, h ? { h } : {}, hd ? { hd } : {}, r ? { r } : {}));
  });
  return out;
};

// Guarda as mudanças de todas as semanas sem repetir. Na Bangu (semanas criadas até 2027) a
// mesma pessoa tem a mesma mudança semana após semana: cada mudança de pessoa entra UMA vez
// em `pessoas`, e a semana guarda só os índices dela — 517 KB viraram poucos KB.
window.gnSim5x2PacoteDesfazer = function (porSemana) {
  const pessoas = [], chaves = {}, semanas = {};
  Object.keys(porSemana || {}).forEach(idx => {
    const s = porSemana[idx];
    semanas[idx] = { criada: !!s.criada, p: (s.mud || []).map(m => {
      const j = JSON.stringify(m);
      if (!(j in chaves)) { chaves[j] = pessoas.length; pessoas.push(m); }
      return chaves[j];
    }) };
  });
  return { v: 2, pessoas, semanas };
};
// As mudanças de UMA semana do pacote (v1, do primeiro dia no ar, guardava listas inteiras).
window.gnSim5x2MudancasDaSemana = function (pac, idx) {
  const s = pac && pac.semanas && pac.semanas[idx];
  if (!s) return [];
  if (Array.isArray(s.p)) return s.p.map(k => pac.pessoas[k]).filter(Boolean);
  return (pac.unicos || [])[s.u] || [];
};

window.gnSim5x2Desfazer = function (wd, mud) {
  const novo = Object.assign({}, wd, { funcs: (wd && wd.funcs || []).slice() });
  let revertidos = 0;
  const conflitos = [], sumiram = [];
  const { par } = window.gnSim5x2Casar(novo.funcs, mud, f => f.nome);
  const deQuem = new Map([...par].map(([k, m]) => [m, k]));
  (mud || []).forEach(m => {
    const k = deQuem.has(m) ? deQuem.get(m) : -1;
    if (k < 0) { sumiram.push(m.nome); return; }
    const f = Object.assign({}, novo.funcs[k]);
    const dias = (f.dias || []).slice();
    (m.d || []).forEach(([i, antes, gravado]) => {
      const cur = dias[i] == null ? null : dias[i];
      if (cur === gravado) { dias[i] = antes; revertidos++; }
      else if (cur !== antes) conflitos.push({ nome: f.nome, dia: i, agora: cur });
    });
    f.dias = dias;
    if (m.h) {
      if ((f.horario || '') === m.h[1]) f.horario = m.h[0];
      else if ((f.horario || '') !== m.h[0]) conflitos.push({ nome: f.nome, campo: 'horario', agora: f.horario || '' });
    }
    if (m.hd) {
      const cur = JSON.stringify(f.horario_dias || null);
      if (cur === JSON.stringify(m.hd[1])) f.horario_dias = m.hd[0];
      else if (cur !== JSON.stringify(m.hd[0])) conflitos.push({ nome: f.nome, campo: 'horario_dias' });
    }
    if (m.r) {
      const cur = JSON.stringify(f.rev5x2 || null);
      if (cur === JSON.stringify(m.r[1])) { if (m.r[0]) f.rev5x2 = m.r[0]; else delete f.rev5x2; }
    }
    novo.funcs[k] = f;
  });
  return { wd: novo, revertidos, conflitos, sumiram };
};

// Horário igual pra um setor inteiro (cozinha costuma ter um turno só). Devolve os índices
// que mudaram; os ajustes por dia de cada um saem, porque o horário do setor é um recomeço.
window.gnSim5x2HorarioSetor = function (funcs, horarios, setor, entrada, saida) {
  const mudou = [];
  let ajustesLimpos = 0;
  (funcs || []).forEach((f, i) => {
    if (!f || !f.nome || window.gnForaDo5x2(f) || String(f.setor || '—') !== String(setor || '—')) return;
    const h = horarios[i] || { entrada: '', saida: '', dias: {} };
    ajustesLimpos += Object.keys(h.dias || {}).length;
    horarios[i] = { entrada, saida, dias: {} };
    mudou.push(i);
  });
  return { mudou, ajustesLimpos };
};

// ── ORDEM ALFABÉTICA DE PESSOAS ────────────────────────────────────────────────────────
// "Os funcionários em ordem alfabética, fica mais fácil pra conferir."
//
// Uma função só pros três apps (Check-list aba Dados, Gorjetas e Gorjetas Mestra) porque
// a lista é a MESMA pessoa nos três — ordens diferentes entre telas custariam exatamente a
// conferência que isto existe pra facilitar.
//
// `sensitivity:'base'` é o que faz "Cícero" cair entre "Caio" e "Daniele", e não depois de
// "Z": sem isso o acento vira outro caractere e o nome some do lugar onde o olho procura.
// Caixa alta também não conta — o cadastro tem "ANTÔNIO Lima" ao lado de "Gabriel Santos".
//
// IMPORTANTE: isto ordena o que é MOSTRADO, nunca o array de funcionários. Em gn_comissoes
// o índice do array É a identidade da pessoa (dias da semana, faltas, férias, rateio e o
// `atvIdx` que casa com funcCalc saem todos dele) — ordenar o array de verdade embaralharia
// escala e pagamento de uma vez, sem erro nenhum aparecendo na tela.
window.gnCmpNome = function (a, b) {
  const na = String(a == null ? '' : a).trim();
  const nb = String(b == null ? '' : b).trim();
  // Vaga sem nome vai pro fim: é slot vazio, não pessoa — no topo empurraria a lista
  // inteira pra baixo e esconderia justamente quem se quer conferir.
  if (!na && !nb) return 0;
  if (!na) return 1;
  if (!nb) return -1;
  return na.localeCompare(nb, 'pt-BR', { sensitivity: 'base', numeric: true });
};

// ── Horas de visita de um supervisor ───────────────────────────────────────────────────
/* "A quantidade de horas está sendo somada de forma errada. Quando existe a visita remota
   simultaneamente não é pra somar as horas de cada loja, e sim unificar. Iniciei remoto às
   8h, entrei presencial às 11h, saí do remoto às 12h e finalizei a presencial às 16h: vale
   de 8h às 16h."

   Uma sessão remota é gravada como UM REGISTRO POR LOJA, todos com o mesmo horário. Somando
   duração registro por registro, um acompanhamento de 8h45 em 11 lojas virava 96h. Medido
   em 19/10/2026: onze remotos 07:20→16:05 mais uma presencial 11:06→18:49 davam ~104 horas
   num único dia, quando o certo é 07:20→18:49 = 11h29.

   A regra, decidida com o dono: por pessoa e por DIA, do PRIMEIRO acesso ao ÚLTIMO —
   presencial, remoto, rotina, auditoria, o que for. O deslocamento entre lojas e o intervalo
   do almoço entram, porque o dia de supervisão é contínuo. Depois soma dia a dia.

   Não é problema só do remoto: supervisor sem nenhuma visita remota também tinha a soma
   inflada (Anderson, 205,8h → 187,7h), porque uma `auditoria`/`checklist` e a `rotina`
   cobrem o mesmo horário na mesma loja.

   Fica aqui, no arquivo compartilhado, porque o mesmo número é mostrado em cinco lugares —
   dois no Home (tela do relatório e texto de WhatsApp/PDF) e três no Check-list — e eles já
   divergiam entre si: a tela do Home somava só presencial, o relatório somava tudo. */
window.gnVisitasMinutosPorDia = function (visitas) {
  const paraMin = (hhmm) => {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm == null ? '' : hhmm).trim());
    if (!m) return null;            // 'PLAN', ausência (FOLGA/FÉRIAS/VIAGEM_SP) e vazio
    const h = +m[1], mi = +m[2];
    return (h > 23 || mi > 59) ? null : h * 60 + mi;
  };
  const dias = {};
  (visitas || []).forEach(v => {
    if (!v || !v.data) return;
    const ini = paraMin(v.hora_chegada);
    const fimLido = paraMin(v.hora_saida);
    // Visita ainda em andamento (sem hora de saída) não entra: mesmo critério de antes, pra
    // o número não crescer sozinho enquanto a tela está aberta.
    if (ini == null || fimLido == null) return;
    const fim = fimLido < ini ? fimLido + 1440 : fimLido;   // atravessou a meia-noite
    const d = dias[v.data] || (dias[v.data] = { ini: ini, fim: fim });
    if (ini < d.ini) d.ini = ini;
    if (fim > d.fim) d.fim = fim;
  });
  const r = {};
  Object.keys(dias).forEach(dia => { r[dia] = Math.max(0, dias[dia].fim - dias[dia].ini); });
  return r;
};
window.gnVisitasMinutos = function (visitas) {
  const porDia = window.gnVisitasMinutosPorDia(visitas);
  return Object.keys(porDia).reduce((t, d) => t + porDia[d], 0);
};

// ═══ Trios: cachê por banda ═════════════════════════════════════════════════════════
// Mora aqui desde 06/11/2026 porque dois apps cadastram e editam apresentação: o Estoque e
// Pedidos (aba Trios) e o Painel de Gestão (aba Trios → Agenda). Uma lista só, senão a mesma
// banda acaba com um valor em cada app.
// Cachê por banda — UMA grafia por banda, a que aparece na agenda. A busca normaliza acento,
// caixa e espaço (ver gnTriosCacheFor), então não é mais preciso cadastrar "Forro" além de
// "Forró", nem a versão em CAIXA ALTA: a lista tinha 53 chaves pra 24 bandas por causa disso, e
// mesmo assim uma grafia nova caía em cachê R$ 0 sem avisar.
window.GN_TRIOS_CACHES = {
  'Daniel Guerra': 800,
  'Elcinho e Trio Forró Moderno': 800,
  'Fátima Santos': 800,
  'Íris Pontal In Trio': 800,
  'Saulo Andrade': 800,
  'Trio 100% Pé Serra': 700,
  'Trio Alma Brasileira': 800,
  'Trio Amigos do Forró': 700,
  'Trio D Forró': 800,
  'Trio Jacaña': 800,
  'Trio Luiz e os Sorrisos': 800,
  'Trio LUZIAH': 800,
  'Trio O Xamego Bom': 800,
  'Trio Peneirado': 800,
  'Trio Pimenta Reino': 800,
  'Trio Raça do Pajeu': 800,
  'Trio Remelexo': 800,
  'Trio Rony do Forró': 600,
  'Trio Sabiá dos Três Forrozeiros': 600,
  'Trio Silvas do Forró': 600,
  'Trio SP Baião': 800,
  'Trio Táxi Lunar': 800,
  'Trio Trilha do Forró': 600,
  'Trio ZABELÊ': 800,
};

// Grafias que a agenda usa e que a normalização NÃO alcança, porque mudam letra ou palavra —
// apontam pra banda canônica acima. Não entram no seletor do modal, só na busca de cachê.
// Acrescentar aqui quando aparecer uma grafia nova: é mais barato que descobrir depois que uma
// apresentação do mês inteiro entrou com cachê zero.
window.GN_TRIOS_APELIDOS = {
  'Trio ZABELLE': 'Trio ZABELÊ',            // dois L — agenda de outubro
  'ZABELÊ': 'Trio ZABELÊ',
  'ZABELLE': 'Trio ZABELÊ',
  'Elcinho Trio Forró Moderno': 'Elcinho e Trio Forró Moderno',   // sem o "e"
  'Trio Silvas do Farro': 'Trio Silvas do Forró',                 // "Farro" por "Forró"
  'Trio Amigos Forró': 'Trio Amigos do Forró',                    // sem o "do"
  'Luiz e os Sorrisos': 'Trio Luiz e os Sorrisos',                // sem o "Trio"
  'Sabiá dos Três Forrozeiros': 'Trio Sabiá dos Três Forrozeiros',
  'Íris Pontal': 'Íris Pontal In Trio',
  'Fátima Santos In Trio': 'Fátima Santos',
  'Íris Pontal Trio': 'Íris Pontal In Trio',                      // sem o "In" — Caxias, 15/11/2026
};

// Normaliza o nome do trio pra comparar: minúscula, sem acento e com espaço colapsado. A agenda
// vem digitada à mão todo mês, então a mesma banda aparece como "Trio Silvas do Forró",
// "Trio Silvas do Forro" e "Trio Silvas  do Forro" (espaço duplo) — e o nome que não casava
// exato caía em cachê R$ 0 silenciosamente, que é como 4 apresentações de outubro entraram
// zeradas. Por isso a lista abaixo tinha ~15 entradas que eram só variação de acento: agora uma
// grafia por banda basta, e variação de acento/espaço nova já nasce funcionando.
//
// 06/11/2026: em novembro, 6 apresentações entraram com cachê R$ 0 por três grafias que a
// normalização ainda não alcançava — o horário entre parênteses no nome ("Trio Rony do Forro
// (18 às 22 horas)"), o espaço antes do % ("Trio 100 % Pé Serra") e o "Trio" repetido ("Trio
// Trio 100% Pé Serra"). O que está entre parênteses é anotação da agenda, não nome da banda.
window.gnTriosNomeNorm = function (s) {
  return String(s || '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')   // tira acento
    .replace(/\([^)]*\)/g, ' ')                         // anotação entre parênteses
    .replace(/(\d)\s+%/g, '$1%')                        // "100 %" → "100%"
    .replace(/\s+/g, ' ')                               // colapsa espaço
    .trim().toLowerCase()
    .replace(/^(trio\s+)+/, 'trio ');                    // "Trio Trio …" → "Trio …"
};

// Resolve a grafia da agenda pro nome canônico: primeiro a lista principal, depois os apelidos.
window.gnTriosCanonico = function (artista) {
  if (!artista) return null;
  const N = window.gnTriosNomeNorm, C = window.GN_TRIOS_CACHES, A = window.GN_TRIOS_APELIDOS;
  const alvo = N(artista);
  const direto = Object.keys(C).find(k => N(k) === alvo);
  if (direto) return direto;
  const apelido = Object.keys(A).find(k => N(k) === alvo);
  return apelido ? A[apelido] : null;
};

window.gnTriosCacheFor = function (artista) {
  const canon = window.gnTriosCanonico(artista);
  return canon ? (window.GN_TRIOS_CACHES[canon] || 0) : 0;
};

// Nomes pro seletor do modal: as bandas da lista principal, em ordem. Os apelidos ficam fora de
// propósito — são a mesma banda escrita de outro jeito, e listá-los era o que fazia a mesma
// banda aparecer 3 ou 4 vezes no seletor.
window.gnTriosNomesUnicos = function () {
  return Object.keys(window.GN_TRIOS_CACHES).sort((a, b) => a.localeCompare(b, 'pt-BR'));
};

// ── EXCLUSÃO DE FUNCIONÁRIO — motivo obrigatório + últimos dias trabalhados ─────────────
//
// Caso real (Nova América, S40): um garçom foi excluído da escala por engano e continuou
// trabalhando quatro semanas — as notas sem 10% em nome dele seguiam entrando no Caixa,
// mas ele não entrava no rateio. A confirmação era só "toque de novo", e nada na tela
// mostrava que aquela pessoa tinha trabalhado ontem. Agora, antes de excluir, a tela diz
// os últimos dias com presença na escala e as últimas notas sem 10% lançadas em nome dele
// no Caixa (a nota diz quem atendeu a mesa — prova de que a pessoa trabalhou), e pede o motivo
// — que fica gravado na auditoria e na própria vaga (_removidoMotivo).
//
// As duas telas que excluem (Gorjetas e Check-list) usam esta mesma função, pra regra e o
// texto nunca divergirem entre elas.
window.GN_EXCLUSAO_MOTIVOS = [
  { id: 'DEMISSAO',      rotulo: 'Demissão' },
  { id: 'TRANSFERENCIA', rotulo: 'Transferência de loja' },
  { id: 'ERRO_CADASTRO', rotulo: 'Erro de cadastro' },
];
window.gnExclusaoMotivoRotulo = function (id) {
  const m = window.GN_EXCLUSAO_MOTIVOS.find(x => x.id === id);
  return m ? m.rotulo : (id || '');
};
// Status que querem dizer "a pessoa estava na loja trabalhando". FOLGA, FÉRIAS e banco de
// horas também pagam, mas não provam presença — e é presença que interessa a quem exclui.
window.GN_DIA_TRABALHADO = ['PRESENTE', 'HORISTA', 'JOVEM APRENDIZ', 'MEIO TURNO'];
// Data de um dia da semana da escala. Usa o calendário compartilhado quando carregado (o dia
// traz o próprio ano); sem ele, a mesma âncora do _buildCAL do app Gorjetas: índice 0 =
// segunda 05/01/2026, de 7 em 7 — que é o que o calendário dá, índice por índice.
window.gnSemanaDiaISO = function (semIdx, d) {
  const sem = typeof COMISSOES_CAL !== 'undefined' ? COMISSOES_CAL[Number(semIdx)] : null;
  const dia = sem && sem.days && sem.days[Number(d)];
  if (dia && dia.y) return `${dia.y}-${String(dia.m).padStart(2, '0')}-${String(dia.d).padStart(2, '0')}`;
  const dt = new Date(Date.UTC(2026, 0, 5 + Number(semIdx) * 7 + Number(d)));
  return dt.toISOString().slice(0, 10);
};
// Últimos dias com presença na escala, do mais recente pro mais antigo. Só conta dia que
// já passou (até hojeISO): a escala nasce toda PRESENTE, e o resto da semana corrente
// ainda não aconteceu.
window.gnUltimosDiasEscala = function (allData, nome, ateIdx, hojeISO, max) {
  const alvo = window.gnNomeEscalaNorm(nome);
  const out = [];
  if (!alvo || !allData) return out;
  const lim = max || 5;
  for (let w = Number(ateIdx); w >= 0 && w > Number(ateIdx) - 10 && out.length < lim; w--) {
    const wd = allData[String(w)];
    if (!wd || !Array.isArray(wd.funcs)) continue;
    const f = wd.funcs.find(x => x && x.nome && window.gnNomeEscalaNorm(x.nome) === alvo);
    if (!f || !Array.isArray(f.dias)) continue;
    for (let d = 6; d >= 0 && out.length < lim; d--) {
      const iso = window.gnSemanaDiaISO(w, d);
      if (hojeISO && iso > hojeISO) continue;
      if (window.GN_DIA_TRABALHADO.includes(f.dias[d])) out.push(iso);
    }
  }
  return out;
};
// Últimos dias com nota sem 10% (gn_caixa_gorjeta) lançada em nome da pessoa. Até nov/2026 o
// Caixa gravava o nome digitado ("ESMAEL"); depois passa a gravar o nome da escala. A
// comparação é pelo primeiro nome pra cobrir os dois — pode trazer um homônimo, por isso a
// tela diz "nota em nome de", e não "trabalhou".
window.gnUltimasGorjetasCaixa = async function (lojaUserKey, nome, hojeISO, max) {
  const primeiro = window.gnNomeEscalaNorm(nome).split(' ')[0];
  if (!lojaUserKey || !primeiro) return [];
  const hoje = hojeISO || new Date().toISOString().slice(0, 10);
  const ini = new Date(Date.parse(hoje + 'T12:00:00Z') - 45 * 864e5).toISOString().slice(0, 10);
  const H = { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY };
  const url = `${window.GN_SB_URL}/rest/v1/gn_caixa_fechamento?loja=eq.${encodeURIComponent(lojaUserKey)}`
    + `&data=gte.${ini}&data=lte.${hoje}&select=data,gn_caixa_gorjeta(garcom)&order=data.desc`;
  const rows = await window.gnFetchJson(url, H, 'exclusao:gorjetas', []);
  const dias = [];
  (rows || []).forEach(r => {
    const tem = (r.gn_caixa_gorjeta || []).some(n => window.gnNomeEscalaNorm(n && n.garcom).split(' ')[0] === primeiro);
    if (tem && !dias.includes(r.data)) dias.push(r.data);
  });
  return dias.slice(0, max || 5);
};
window.gnFmtDiaCurto = function (iso) {
  const [y, m, d] = String(iso).split('-');
  const sem = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][new Date(Date.UTC(+y, +m - 1, +d)).getUTCDay()];
  return `${sem} ${d}/${m}`;
};
window.gnHojeLocalISO = function () {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
// Abre o diálogo e devolve uma Promise: {motivo} quando confirmado, null quando cancelado.
// diasEscala e gorjetas podem ser lista ou Promise de lista.
window.gnConfirmarExclusaoFunc = function (opts) {
  const o = opts || {};
  const esc = window.gnPdfEsc;
  return new Promise(resolve => {
    // Um diálogo por vez: dois abertos e o segundo confirmado excluiria quem o primeiro mostrou.
    if (document.getElementById('gn-exclusao-func')) { resolve(null); return; }
    const ov = document.createElement('div');
    ov.id = 'gn-exclusao-func';
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    ov.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
    const txt = 'var(--t1,var(--txt,#1A1D23))', mut = 'var(--t2,var(--txt2,#3D4451))';
    const bg = 'var(--s2,var(--bg2,#FFFFFF))', bd = 'var(--b3,var(--bd3,#C7CCD4))';
    const lista = (dias, vazio) => dias && dias.length
      ? dias.map(window.gnFmtDiaCurto).join(' · ')
      : `<span style="color:${mut}">${vazio}</span>`;
    const motivos = window.GN_EXCLUSAO_MOTIVOS.map(m => `
      <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid ${bd};border-radius:10px;cursor:pointer;font-size:14px;color:${txt}">
        <input type="radio" name="gn-exc-motivo" value="${m.id}" style="width:18px;height:18px;margin:0"> ${esc(m.rotulo)}
      </label>`).join('');
    ov.innerHTML = `
      <div style="background:${bg};color:${txt};border-radius:14px;max-width:420px;width:100%;max-height:calc(100vh - 32px);overflow:auto;padding:18px;box-shadow:0 10px 40px rgba(0,0,0,.35);font-family:inherit">
        <div style="font-size:16px;font-weight:800;margin-bottom:4px">Excluir ${esc(o.nome)}?</div>
        <div style="font-size:12px;color:${mut};margin-bottom:12px">Sai desta semana e das próximas. As semanas passadas não mudam.</div>
        <div style="font-size:12px;font-weight:700;margin-bottom:4px">Últimos dias com presença na escala</div>
        <div data-exc="escala" style="font-size:13px;margin-bottom:10px;color:${mut}">consultando…</div>
        <div style="font-size:12px;font-weight:700;margin-bottom:4px">Últimas notas sem 10% em nome dele no Caixa</div>
        <div data-exc="caixa" style="font-size:13px;margin-bottom:6px;color:${mut}">${o.gorjetas ? 'consultando…' : 'não consultado'}</div>
        <div data-exc="alerta" style="display:none;font-size:12px;font-weight:700;color:#B91C1C;margin-bottom:6px"></div>
        <div style="font-size:12px;font-weight:700;margin:12px 0 6px">Motivo da exclusão</div>
        <div style="display:flex;flex-direction:column;gap:6px">${motivos}</div>
        <div style="display:flex;gap:8px;margin-top:16px">
          <button type="button" data-exc="cancelar" style="flex:1;padding:12px;border-radius:10px;border:1px solid ${bd};background:transparent;color:${txt};font-weight:700;font-size:14px;cursor:pointer">Cancelar</button>
          <button type="button" data-exc="confirmar" disabled style="flex:1;padding:12px;border-radius:10px;border:0;background:#B91C1C;color:#fff;font-weight:800;font-size:14px;cursor:pointer;opacity:.45">Excluir</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const $ = s => ov.querySelector(`[data-exc="${s}"]`);
    const btnOk = $('confirmar');
    let fim = false;
    const fechar = v => { if (fim) return; fim = true; ov.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') fechar(null); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('click', e => { if (e.target === ov) fechar(null); });
    ov.querySelectorAll('input[name="gn-exc-motivo"]').forEach(r => r.addEventListener('change', () => {
      btnOk.disabled = false; btnOk.style.opacity = '1';
    }));
    $('cancelar').addEventListener('click', () => fechar(null));
    btnOk.addEventListener('click', () => {
      const sel = ov.querySelector('input[name="gn-exc-motivo"]:checked');
      if (!sel) return;
      fechar({ motivo: sel.value });
    });
    // Escala e Caixa podem chegar depois (o Check-list só tem a semana aberta em memória);
    // o diálogo já abre e cada lista se preenche quando chegar.
    const pEsc = Promise.resolve(o.diasEscala).catch(() => null);
    const pCx = o.gorjetas ? Promise.resolve(o.gorjetas).catch(() => null) : Promise.resolve(undefined);
    pEsc.then(dias => {
      if (fim) return;
      const el = $('escala');
      if (dias == null) { el.textContent = 'não foi possível consultar'; return; }
      el.style.color = '';
      el.innerHTML = lista(dias, 'nenhum nas últimas semanas');
    });
    pCx.then(dias => {
      if (fim || dias === undefined) return;
      const el = $('caixa');
      if (dias == null) { el.textContent = 'não foi possível consultar'; return; }
      el.style.color = '';
      el.innerHTML = lista(dias, 'nenhuma nos últimos 45 dias');
    });
    // Nota em nome dele depois do último dia de escala é exatamente o caso que esta tela existe
    // pra pegar: a pessoa está trabalhando e a escala não sabe.
    Promise.all([pEsc, pCx]).then(([esc, cx]) => {
      if (fim || !cx || !cx[0]) return;
      const ultEsc = (esc || [])[0] || '';
      if (cx[0] > ultEsc) {
        const al = $('alerta');
        al.style.display = '';
        al.textContent = `Há nota sem 10% em nome dele em ${window.gnFmtDiaCurto(cx[0])}, depois do último dia de escala — confira se a pessoa ainda está trabalhando antes de excluir.`;
      }
    });
  });
};

/* ── Cargo como aparece nos RELATÓRIOS de visita, e saudação pela hora ────────────────
   "Quando tiro a foto e envio, aparece mestre, e no relatório aparece Tiago mestre. Queria
    mudar nos relatórios essa nomenclatura, dar um ar de superioridade, e também acrescentar
    bom dia, boa tarde e boa noite de acordo com o horário." (17/11/2026)

   O cargo gravado continua "mestre"/"supervisor" (é chave de permissão em vários apps);
   muda só o RÓTULO impresso. Um lugar só pra trocar o título, se o dono quiser outro.
   Saudação: 05h–11h59 bom dia, 12h–17h59 boa tarde, 18h–04h59 boa noite (madrugada é noite). */
// 21/11/2026: "Diretoria ainda fora de contexto, pode ser Master? Acho melhor."
window.GN_CARGO_TITULO = { mestre: 'Master', supervisor: 'Supervisão' };
window.gnCargoTitulo = function (cargo) {
  var c = String(cargo == null ? '' : cargo).trim();
  if (!c) return '';
  var t = window.GN_CARGO_TITULO[c.toLowerCase()];
  return t || (c.charAt(0).toUpperCase() + c.slice(1));
};
window.gnSaudacao = function (quando) {
  var h = (quando instanceof Date ? quando : new Date()).getHours();
  return h >= 5 && h < 12 ? 'Bom dia' : h >= 12 && h < 18 ? 'Boa tarde' : 'Boa noite';
};

// ── CRACHÁ DE SESSÃO (11/12/2026) ───────────────────────────────────────────────────
// Permissões do banco, parte 2 de 3. Gravar em gn_usuarios passa a ser feito por funções
// do banco que conferem QUEM pede (gn_usuario_salvar, gn_usuario_minha_conta,
// gn_usuario_escala_vincular, gn_usuario_mover_loja — parte 1, migração
// 20261211180000). Elas recebem um crachá: um código aleatório que gn_sessao_abrir dá
// em troca de nome + senha, válido por 30 dias, guardado neste aparelho.
//   • Os logins da Home, do Lojas e do app Usuários já pegam o crachá na hora.
//   • Quem está com sessão antiga (de antes disto) não tem crachá: na primeira gravação
//     de usuário o app pede a senha uma vez (gnCrachaPedirSenha) e guarda o crachá.
//   • Crachá de OUTRA pessoa neste aparelho não vale: confere o usuario_id.
//   • Crachá vencido/bloqueado (erro 28000 do banco) é jogado fora e a senha é pedida de novo.
// A chave pública não muda. A parte 3 tira da chave pública a gravação direta em gn_usuarios.
window.GN_CRACHA_KEY = 'gn_cracha_v1';
window.gnCrachaDe = function (usuarioId) {
  try {
    var c = JSON.parse(localStorage.getItem(window.GN_CRACHA_KEY) || 'null');
    if (c && c.token && String(c.usuario_id) === String(usuarioId)) return c.token;
  } catch (e) {}
  return null;
};
window.gnCrachaLimpar = function () { try { localStorage.removeItem(window.GN_CRACHA_KEY); } catch (e) {} };
// Abre o crachá com nome + senha. Nunca lança: devolve o token ou null.
window.gnCrachaAbrir = async function (nome, senha, app) {
  try {
    var r = await fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_sessao_abrir', {
      method: 'POST',
      headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_nome: nome, p_senha: senha, p_app: app || null })
    });
    if (!r.ok) { if (window.gnLogError) window.gnLogError('cracha:abrir', 'HTTP ' + r.status); return null; }
    var rows = await r.json();
    var u = Array.isArray(rows) && rows[0];
    if (!u || !u.token) return null;
    try { localStorage.setItem(window.GN_CRACHA_KEY, JSON.stringify({ token: u.token, usuario_id: u.id, ts: Date.now() })); } catch (e) {}
    return u.token;
  } catch (e) { if (window.gnLogError) window.gnLogError('cracha:abrir', e); return null; }
};
// Pede a senha num quadro próprio (confirm/prompt são bloqueados em alguns celulares e o
// prompt mostraria a senha). Devolve a senha digitada ou null se cancelar.
window.gnCrachaPedirSenha = function (nome, aviso) {
  return new Promise(function (resolve) {
    var ov = document.createElement('div');
    ov.id = 'gn-cracha-senha';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px';
    ov.innerHTML =
      '<div style="background:#0D0D1A;color:#fff;border:1px solid #E8580A;border-radius:16px;padding:18px;width:100%;max-width:340px;font-family:inherit">' +
      '<div style="font-size:15px;font-weight:800;margin-bottom:6px">🔒 Confirme sua senha</div>' +
      '<div style="font-size:13px;line-height:1.4;color:#ddd;margin-bottom:12px">Para salvar, confirme a senha de <b>' + window.escapeHtml(nome || '') + '</b>. É pedida uma vez neste aparelho.</div>' +
      '<div id="gn-cracha-aviso" style="font-size:12px;color:#fca5a5;min-height:16px;margin-bottom:6px">' + window.escapeHtml(aviso || '') + '</div>' +
      '<input id="gn-cracha-input" type="password" autocomplete="current-password" style="width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #555;background:#1a1a2e;color:#fff;font-size:16px;margin-bottom:12px">' +
      '<div style="display:flex;gap:8px">' +
      '<button id="gn-cracha-cancelar" type="button" style="flex:1;padding:12px;border-radius:10px;border:none;background:#333;color:#ddd;font-weight:700">Cancelar</button>' +
      '<button id="gn-cracha-ok" type="button" style="flex:1;padding:12px;border-radius:10px;border:none;background:#E8580A;color:#fff;font-weight:800">Confirmar</button>' +
      '</div></div>';
    document.body.appendChild(ov);
    var inp = ov.querySelector('#gn-cracha-input');
    var fim = function (v) { if (ov.parentNode) ov.parentNode.removeChild(ov); resolve(v); };
    ov.querySelector('#gn-cracha-cancelar').onclick = function () { fim(null); };
    ov.querySelector('#gn-cracha-ok').onclick = function () { fim(inp.value || null); };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') fim(inp.value || null); });
    try { inp.focus(); } catch (e) {}
  });
};
// Garante o crachá de quem está logado: usa o guardado ou pede a senha (até 3 tentativas).
// Devolve o token ou null (cancelou / senha errada 3 vezes).
window.gnCrachaGarantir = async function (opts) {
  opts = opts || {};
  var t = window.gnCrachaDe(opts.usuarioId);
  if (t) return t;
  var aviso = '';
  for (var i = 0; i < 3; i++) {
    var senha = await window.gnCrachaPedirSenha(opts.nome, aviso);
    if (senha == null) return null;
    t = await window.gnCrachaAbrir(opts.nome, senha, opts.app || 'cracha');
    if (t && window.gnCrachaDe(opts.usuarioId)) return t;
    if (t) { window.gnCrachaLimpar(); return null; }   // senha de outra pessoa com o mesmo nome: não vale
    aviso = 'Senha incorreta. Tente de novo.';
  }
  return null;
};
// Chama uma função do banco com o crachá. Devolve { ok, data } ou { ok:false, erro, cancelado }.
// opts: { usuarioId, nome, app } de quem está logado.
window.gnRpcCracha = async function (fn, args, opts) {
  opts = opts || {};
  for (var tentativa = 0; tentativa < 2; tentativa++) {
    var token = await window.gnCrachaGarantir(opts);
    if (!token) return { ok: false, cancelado: true, erro: 'Senha não confirmada — nada foi salvo.' };
    var corpo = null, r;
    try {
      r = await fetch(window.GN_SB_URL + '/rest/v1/rpc/' + fn, {
        method: 'POST',
        headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ p_token: token }, args || {}))
      });
      try { corpo = await r.json(); } catch (e) { corpo = null; }
    } catch (e) {
      if (window.gnLogError) window.gnLogError('cracha:' + fn, e);
      return { ok: false, erro: 'Sem conexão — nada foi salvo.' };
    }
    if (r.ok) return { ok: true, data: corpo };
    if (corpo && corpo.code === '28000') { window.gnCrachaLimpar(); continue; }   // crachá vencido: pede de novo
    var msg = (corpo && corpo.message) || ('HTTP ' + r.status);
    if (window.gnLogError) window.gnLogError('cracha:' + fn, msg);
    return { ok: false, erro: msg };
  }
  return { ok: false, erro: 'Sessão expirada — entre de novo no app.' };
};


// ── MUITAS SENHAS ERRADAS (25/12/2026) ──────────────────────────────────────────────────
// 10 erros do mesmo nome em 15 minutos: o banco recusa (código GN429). Cada app diria "erro de
// conexão"; aqui, num lugar só, a pessoa lê o motivo e quanto falta. Nunca muda a resposta.
(function () {
  if (typeof window === 'undefined' || !window.fetch || window._gnLimiteLogin) return;
  window._gnLimiteLogin = true;
  var original = window.fetch;
  window.fetch = function (alvo) {
    var url = String((alvo && alvo.url) || alvo || '');
    var p = original.apply(this, comQuem(url, arguments));
    if (url.indexOf('/rest/v1/rpc/') < 0) return p;
    return p.then(function (r) {
      if (r && r.ok === false && r.clone) {
        try { r.clone().json().then(function (c) { if (c && c.code === 'GN429') mostrar(c.message); }).catch(function () {}); } catch (e) {}
      }
      return r;
    });
  };
  // QUEM SALVOU (28/12/2026, pedido do Tiago): toda gravação no banco leva junto o nome de quem está
  // logado e o app, num cabeçalho que só o 🕓 Histórico lê (_gn_hist_trg). O que é gravado não muda, e
  // qualquer erro aqui manda o pedido como veio. Leitura, foto e outros endereços vão sem nome.
  function comQuem(url, args) {
    try {
      var o = args[1], m = String((o && o.method) || 'GET').toUpperCase();
      if (m === 'GET' || m === 'HEAD' || !window.GN_SB_URL || url.indexOf(window.GN_SB_URL + '/rest/v1/') !== 0) return args;
      var app = String(location.pathname).split('/').pop().replace(/\.html$/, ''), ls = function (k) { return JSON.parse(localStorage.getItem(k) || 'null') || {}; };
      var nome = String((app === 'gn-manutencao' && ls('gn_manut_v1').nome) || ls('gn_session_v1').nome || '').trim().slice(0, 60);
      if (!nome) return args;
      var v = btoa(unescape(encodeURIComponent(nome + '|' + app))), h = o.headers, n;
      if (typeof Headers !== 'undefined' && h instanceof Headers) { n = new Headers(h); n.set('x-gn-quem', v); }
      else if (Array.isArray(h)) n = h.concat([['x-gn-quem', v]]);
      else n = Object.assign({}, h, { 'x-gn-quem': v });
      return [args[0], Object.assign({}, o, { headers: n })];
    } catch (e) { return args; }
  }
  window.fetch.gnOriginal = original;   // quem confere se mais alguém embrulhou o fetch olha aqui
  function mostrar(msg) {
    var velho = document.getElementById('gn-limite-login'); if (velho) velho.remove();
    var ov = document.createElement('div');
    ov.id = 'gn-limite-login';
    ov.setAttribute('role', 'alertdialog');
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.72);z-index:2147483001;display:flex;align-items:center;justify-content:center;padding:20px;font-family:inherit';
    ov.innerHTML = '<div style="background:#0D0D1A;color:#fff;border:1px solid #E8580A;border-radius:16px;padding:18px;width:100%;max-width:340px">' +
      '<div style="font-size:17px;font-weight:800;margin-bottom:8px">🔒 Senha errada muitas vezes</div>' +
      '<div id="gn-limite-msg" style="font-size:15px;line-height:1.45;color:#ddd;margin-bottom:14px"></div>' +
      '<button type="button" style="width:100%;min-height:46px;border-radius:10px;border:none;background:#E8580A;color:#fff;font-size:15px;font-weight:800">Entendi</button></div>';
    ov.querySelector('#gn-limite-msg').textContent = msg || 'Espere 15 minutos e tente de novo.';
    ov.querySelector('button').onclick = function () { ov.remove(); };
    document.body.appendChild(ov);
  }
})();

// ── SENHA COM PELO MENOS 6 CARACTERES (17/12/2026) ─────────────────────────────────────
// Pedido do Tiago: senha nova (criada ou trocada) precisa ter 6 ou mais caracteres. As
// telas avisam antes, e o banco recusa a curta (gn_usuario_salvar, gn_usuario_minha_conta).
// Quem já tem senha curta continua entrando, e vê um aviso para trocar até o prazo.
// Depois do prazo (18/12/2026, decisão do Tiago: "obrigar fazer a senha com 6 dígitos"):
// quem ainda tem senha curta não pula mais o aviso. A Home e o Lojas mostram um quadro
// com a senha nova, que só some quando a troca grava, ou "Sair". Ninguém fica sem entrar
// para sempre: troca na hora e segue. Todos que entram nos outros apps também entram pela
// Home ou pelo Lojas (gn_login_acessos, 30 dias até 17/12/2026), então os dois bastam.
window.GN_SENHA_MIN = 6;
window.GN_SENHA_PRAZO = '2027-01-18';          // dia final para trocar (inclusive)
window.GN_SENHA_PRAZO_TXT = '18/01/2027';
window.gnSenhaCurtaMsg = 'A senha precisa ter pelo menos 6 caracteres.';
// Dia de hoje no aparelho, AAAA-MM-DD (hora local).
window.gnSenhaHoje = function () {
  var d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};
// true a partir do dia seguinte ao prazo (19/01/2027).
window.gnSenhaPrazoVenceu = function () { return window.gnSenhaHoje() > window.GN_SENHA_PRAZO; };
// Pergunta ao banco, com o crachá que já está no aparelho (nunca pede a senha por isto),
// se a senha de quem está logado é curta. No máximo uma vez por dia e por pessoa. Mostra o
// aviso e resolve quando a pessoa fecha. opts: { usuarioId, nome, aoTrocar, app }. Sem
// aoTrocar, o aviso só explica onde trocar. Depois do prazo, em vez do aviso, mostra a
// troca obrigatória (gnTrocaSenhaObrigatoria), toda vez, sem o limite de uma por dia.
// Devolve false (nada a fazer), true (aviso visto), 'trocou' ou 'sair'. Nunca lança.
window.gnAvisoSenhaCurta = async function (opts) {
  try {
    opts = opts || {};
    if (typeof document === 'undefined' || !opts.usuarioId) return false;
    var token = window.gnCrachaDe ? window.gnCrachaDe(opts.usuarioId) : null;
    if (!token) return false;
    var dia = window.gnSenhaHoje();
    var venceu = dia > window.GN_SENHA_PRAZO;
    var chave = 'gn_senha_curta_aviso_' + opts.usuarioId;
    if (!venceu) { try { if (localStorage.getItem(chave) === dia) return false; } catch (e) {} }
    var r = await fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_minha_senha_curta', {
      method: 'POST',
      headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_token: token })
    });
    if (!r.ok) return false;
    var curta = await r.json().catch(function () { return null; });
    if (curta !== true) return false;
    if (venceu) return await window.gnTrocaSenhaObrigatoria(opts);
    try { localStorage.setItem(chave, dia); } catch (e) {}
    var esc = window.escapeHtml || function (x) { return String(x == null ? '' : x); };
    return await new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.id = 'gn-senha-curta-aviso';
      ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:9990;display:flex;align-items:center;justify-content:center;padding:20px';
      ov.innerHTML =
        '<div style="background:#0D0D1A;color:#fff;border:1px solid #E8580A;border-radius:16px;padding:18px;width:100%;max-width:340px;font-family:inherit">' +
        '<div style="font-size:15px;font-weight:800;margin-bottom:8px">🔒 Troque sua senha</div>' +
        '<div style="font-size:13px;line-height:1.45;color:#ddd;margin-bottom:14px">' +
        (opts.nome ? '<b>' + esc(opts.nome) + '</b>, a' : 'A') + ' sua senha tem menos de 6 caracteres. ' +
        (venceu ? 'O prazo para trocar terminou em ' + window.GN_SENHA_PRAZO_TXT + '.'
                : 'Troque até <b>' + window.GN_SENHA_PRAZO_TXT + '</b> por uma com 6 ou mais.') +
        (opts.aoTrocar ? '' : ' Troque em Home › Trocar login e senha, ou peça uma nova ao mestre.') +
        '</div>' +
        '<div style="display:flex;gap:8px">' +
        '<button id="gn-senha-curta-depois" type="button" style="flex:1;padding:12px;border-radius:10px;border:none;background:#333;color:#ddd;font-weight:700">' + (opts.aoTrocar ? 'Depois' : 'Entendi') + '</button>' +
        (opts.aoTrocar ? '<button id="gn-senha-curta-trocar" type="button" style="flex:1;padding:12px;border-radius:10px;border:none;background:#E8580A;color:#fff;font-weight:800">Trocar agora</button>' : '') +
        '</div></div>';
    document.body.appendChild(ov);
      var fim = function (trocar) {
        if (ov.parentNode) ov.parentNode.removeChild(ov);
        if (trocar && opts.aoTrocar) { try { opts.aoTrocar(); } catch (e) {} }
        resolve(true);
      };
      ov.querySelector('#gn-senha-curta-depois').onclick = function () { fim(false); };
      var bt = ov.querySelector('#gn-senha-curta-trocar');
      if (bt) bt.onclick = function () { fim(true); };
    });
  } catch (e) { if (window.gnLogError) window.gnLogError('senha:aviso', e); return false; }
};
// Troca obrigatória da senha curta, depois do prazo. Quadro por cima de tudo, com a senha
// nova duas vezes. Grava por gn_usuario_minha_conta com o crachá (mesmo caminho da Home ›
// Trocar login e senha), mantendo o nome. Só fecha quando grava ('trocou') ou com "Sair"
// ('sair': quem chamou faz o logout). opts: { usuarioId, nome, app }. Nunca lança.
window.gnTrocaSenhaObrigatoria = function (opts) {
  opts = opts || {};
  var esc = window.escapeHtml || function (x) { return String(x == null ? '' : x); };
  return new Promise(function (resolve) {
    try {
      var velho = document.getElementById('gn-senha-obrigatoria');
      if (velho && velho.parentNode) velho.parentNode.removeChild(velho);
      var ov = document.createElement('div');
      ov.id = 'gn-senha-obrigatoria';
      // Acima das travas da tela (a troca vem primeiro) e abaixo do pedido de senha do crachá.
      ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:20px';
      var campo = 'width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #555;background:#1a1a2e;color:#fff;font-size:16px;margin-bottom:10px';
      ov.innerHTML =
        '<div style="background:#0D0D1A;color:#fff;border:1px solid #E8580A;border-radius:16px;padding:18px;width:100%;max-width:340px;font-family:inherit">' +
        '<div style="font-size:15px;font-weight:800;margin-bottom:8px">🔒 Crie uma senha nova</div>' +
        '<div style="font-size:13px;line-height:1.45;color:#ddd;margin-bottom:12px">' +
        (opts.nome ? '<b>' + esc(opts.nome) + '</b>, a' : 'A') + ' sua senha tem menos de 6 caracteres e o prazo para trocar terminou em ' +
        window.GN_SENHA_PRAZO_TXT + '. Crie uma senha com 6 ou mais para continuar.</div>' +
        '<input id="gn-senha-obrig-nova" type="password" autocomplete="new-password" placeholder="Senha nova (mínimo 6)" style="' + campo + '">' +
        '<input id="gn-senha-obrig-conf" type="password" autocomplete="new-password" placeholder="Repita a senha nova" style="' + campo + '">' +
        '<div id="gn-senha-obrig-err" style="font-size:12px;color:#fca5a5;min-height:16px;margin-bottom:8px"></div>' +
        '<div style="display:flex;gap:8px">' +
        '<button id="gn-senha-obrig-sair" type="button" style="flex:1;padding:12px;border-radius:10px;border:none;background:#333;color:#ddd;font-weight:700">Sair</button>' +
        '<button id="gn-senha-obrig-salvar" type="button" style="flex:2;padding:12px;border-radius:10px;border:none;background:#E8580A;color:#fff;font-weight:800">Salvar senha</button>' +
        '</div></div>';
      document.body.appendChild(ov);
      var $ = function (id) { return ov.querySelector('#' + id); };
      var fim = function (v) { if (ov.parentNode) ov.parentNode.removeChild(ov); resolve(v); };
      $('gn-senha-obrig-sair').onclick = function () { fim('sair'); };
      var salvando = false;
      $('gn-senha-obrig-salvar').onclick = async function () {
        if (salvando) return;
        var nova = $('gn-senha-obrig-nova').value || '', conf = $('gn-senha-obrig-conf').value || '';
        var err = $('gn-senha-obrig-err'), bt = $('gn-senha-obrig-salvar');
        err.textContent = '';
        if (nova.length < (window.GN_SENHA_MIN || 6)) { err.textContent = window.gnSenhaCurtaMsg; return; }
        if (nova !== conf) { err.textContent = 'As duas senhas não conferem.'; return; }
        salvando = true; bt.disabled = true; bt.textContent = 'Salvando...';
        var res = await window.gnRpcCracha('gn_usuario_minha_conta', { p_nome: opts.nome, p_senha: nova },
          { usuarioId: opts.usuarioId, nome: opts.nome, app: opts.app || 'senha-obrigatoria' });
        if (res && res.ok && Array.isArray(res.data) && res.data.length) {
          try { localStorage.removeItem('gn_senha_curta_aviso_' + opts.usuarioId); } catch (e) {}
          fim('trocou');
          return;
        }
        salvando = false; bt.disabled = false; bt.textContent = 'Salvar senha';
        err.textContent = '⚠️ ' + ((res && res.erro) || 'Não foi possível salvar. Tente de novo.');
      };
      try { $('gn-senha-obrig-nova').focus(); } catch (e) {}
    } catch (e) { if (window.gnLogError) window.gnLogError('senha:obrigatoria', e); resolve(false); }
  });
};

// ── Visita: chegada longe da loja escolhida (desde 18/12/2026) ─────────────────────────
// Anderson abriu a visita em BANGU estando na Nova América (GPS em Del Castilho, 25 km
// de Bangu) e a foto da chegada ficou na loja errada — corrigido à mão no banco. Não havia
// coordenada de loja no sistema: o ponto de cada uma é a MEDIANA das chegadas presenciais
// já registradas nela (gn_chk_visitas, 197 até 18/12; 186 a menos de 1 km do ponto).
// Pedreira e Maglia ficam no mesmo endereço. Chave = chkKey (o que a visita grava em `loja`).
window.GN_LOJAS_GPS = {
  'Bangu':          [-22.87754, -43.46862],
  'Caxias':         [-22.78777, -43.28593],
  'São Gonçalo':    [-22.81437, -43.07036],
  'Norte Shopping': [-22.88725, -43.28353],
  'Boulevard':      [-22.91982, -43.25012],
  'Rancho':         [-22.74811, -43.43998],
  'Pedreira':       [-22.76443, -43.46549],
  'Nova América':   [-22.87837, -43.27199],
  'Campo Grande':   [-22.91220, -43.56090],
  'Itaquera':       [-23.53985, -46.46991],
  'Guarulhos':      [-23.48739, -46.54879],
  'Maglia':         [-22.76454, -43.46551],
};
window.GN_VISITA_LONGE_M = 1000;      // mais que isso da loja escolhida = pergunta
window.GN_VISITA_GPS_PRECISAO_M = 1000; // GPS pior que isso não prova nada — não pergunta

window.gnDistMetros = function (lat1, lon1, lat2, lon2) {
  var R = 6371000, r = function (d) { return d * Math.PI / 180; };
  var dLat = r(lat2 - lat1), dLon = r(lon2 - lon1);
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(r(lat1)) * Math.cos(r(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

// null = está na loja (ou não dá pra saber: sem GPS, GPS impreciso, loja sem ponto, Viagem SP).
// Senão { loja, distM, perto: [chkKey das lojas que operam a até GN_VISITA_LONGE_M daqui,
// da mais perto pra mais longe] }.
window.gnVisitaLocalConferir = function (loja, lat, lon, precisao) {
  if (lat == null || lon == null || isNaN(+lat) || isNaN(+lon)) return null;
  if (precisao != null && +precisao > window.GN_VISITA_GPS_PRECISAO_M) return null;
  var ref = window.GN_LOJAS_GPS[loja];
  if (!ref) return null;
  var distM = window.gnDistMetros(+lat, +lon, ref[0], ref[1]);
  if (distM <= window.GN_VISITA_LONGE_M) return null;
  var ativas = {};
  (window.GN_LOJAS || []).forEach(function (l) { if (!l.inativa) ativas[l.chkKey] = true; });
  var perto = Object.keys(window.GN_LOJAS_GPS)
    .filter(function (k) { return k !== loja && ativas[k]; })
    .map(function (k) { var p = window.GN_LOJAS_GPS[k]; return { k: k, d: window.gnDistMetros(+lat, +lon, p[0], p[1]) }; })
    .filter(function (x) { return x.d <= window.GN_VISITA_LONGE_M; })
    .sort(function (a, b) { return a.d - b.d; })
    .map(function (x) { return x.k; });
  return { loja: loja, distM: distM, perto: perto };
};

window.gnVisitaDistTexto = function (m) {
  return m >= 1000 ? (Math.round(m / 100) / 10).toString().replace('.', ',') + ' km' : Math.round(m) + ' m';
};

// Manutenções pendentes de UMA loja — regra explicada em gn-home.html (_manutPendentesDaLoja) e igual à do app
// Manutenção (_manutItensAtuais). Usada pela Home, pelo Painel e pela Gorjeta Mestra.
(function () {
  function _manutChaveExcl(setor, descricao) { return `${setor || ''}|${String(descricao || '').trim().toLowerCase()}`; }
  function _manutIsoLocal(t) { const d = new Date(t); return isNaN(d) ? '' : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function _manutPendentesDaLoja(chkRows, lojaAllData, hojeISO, excluidos) {
    const oldest = new Map();
    let ult = null;
    (chkRows || []).forEach(row => {
      if (!Array.isArray(row.manutencao)) return;
      if (row.manutencao.some(Boolean) && (!ult || row.data_operacao > ult.data_operacao)) ult = row;
      row.manutencao.forEach(m => {
        if (!m) return;
        const k = `${m.setor}|${m.tipo}|${(m.descricao || '').trim().toLowerCase()}`;
        if (!oldest.has(k) || row.data_operacao < oldest.get(k)) oldest.set(k, row.data_operacao);
      });
    });
    const excl = {};
    (excluidos || []).forEach(x => { if (!x || !x.em) return; const k = _manutChaveExcl(x.setor, x.descricao); if (!excl[k] || x.em > excl[k]) excl[k] = x.em; });
    const chk = !ult ? [] : ult.manutencao.filter(m => {
      if (!m) return false;
      const em = excl[_manutChaveExcl(m.setor, m.descricao)];
      if (!em || _manutIsoLocal(em) <= ult.data_operacao) return true;
      return !!(m.criado_em && new Date(m.criado_em) > new Date(em));
    }).map(m => ({ ...m, _data: oldest.get(`${m.setor}|${m.tipo}|${(m.descricao || '').trim().toLowerCase()}`), _dataUltima: ult.data_operacao }));
    const oficiais = (Array.isArray((lojaAllData || {}).manut_oficial_items) ? lojaAllData.manut_oficial_items : [])
      .map(m => ({ ...m, _data: m.created_at ? m.created_at.split('T')[0] : hojeISO }));
    return [...chk, ...oficiais].filter(m => m.status !== 'Resolvido');
  }
  window.gnManutIsoLocal = _manutIsoLocal;
  window.gnManutPendentes = _manutPendentesDaLoja;
})();
