// ─── BLOQUEIO DE ACESSO NA FOLGA E NAS FÉRIAS ────────────────────────────────
// Combinado com o dono: quem está de férias ou de folga não entra no app. A fonte é a
// mesma escala que a loja já preenche no Check-list (aba Escala e aba Dados) — nada de
// cadastro paralelo, pra não existir duas verdades sobre quem está trabalhando hoje.
//
// Este arquivo é carregado por todos os apps e se vira sozinho: lê a sessão salva no
// localStorage (a mesma `gn_session_v1` que todos usam) e, se a pessoa não deveria estar
// entrando hoje, cobre a tela. Não precisa de chamada nenhuma dentro do app — foi de
// propósito: encaixar isso em 13 telas de login diferentes era 26 pontos de falha.
//
// ── A REGRA QUE NÃO SE QUEBRA: ISTO FALHA ABERTO ─────────────────────────────
// Qualquer dúvida libera. Sem internet, sem escala cadastrada, sem vínculo, erro de
// qualquer natureza: passa. Um gerente trancado na porta da loja por causa de um blip de
// rede é um estrago muito maior do que alguém abrir o app na folga. Só bloqueia quando a
// resposta é inequívoca: a pessoa está vinculada a uma linha da escala, e aquela linha diz
// folga ou férias hoje.
//
// ── POR QUE PRECISA DE VÍNCULO ───────────────────────────────────────────────
// O nome do login e o nome da escala não são a mesma coisa, e não dá pra adivinhar. Em
// Caxias o login é `Renata` e a escala diz `Renata SANTOS - gerente`; o login `Marquinhos`
// é o `Marcos VINICIUS - gerente`; e existe um `Kelven SOUZA- garçom` que não é o
// `Kelvin` sub-gerente. Casar por primeiro nome acertaria a maioria e erraria algumas — e
// errar aqui é trancar a pessoa errada. Então o vínculo é explícito, gravado em
// `permissoes.escala_nome` pelo app Usuários (que sugere o nome quando bate, mas só vale
// depois de salvo). Sem vínculo, não bloqueia.
(function () {
  'use strict';

  var SB_URL = 'https://ncxttwvpafajnilpjbol.supabase.co';
  var SB_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5jeHR0d3ZwYWZham5pbHBqYm9sIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE4NDcyMDEsImV4cCI6MjA5NzQyMzIwMX0.MGDZNGY8GfSzBKAgdR7OhvOeR71i4fj9YseJRhoh5sE';

  // ── Quem passa mesmo de folga ou de férias ─────────────────────────────────
  // Por ID, nunca por nome: existem três Renatas no cadastro (Renata de Caxias, Renata
  // Soares de Nova América e Renata rh do administrativo). Casar por nome trancaria ou
  // liberaria a pessoa errada.
  var EXCECOES_FIXAS = [
    { id: 1, ref: 'Renata — gerente de Caxias' }
  ];

  // Cargos que podem liberar o acesso de outra pessoa na hora, com senha.
  var CARGOS_LIBERAM = ['supervisor', 'mestre'];

  // Status da escala que fecham a porta. AFASTAMENTO ficou de fora de propósito: o pedido
  // foi férias e folga. (O período da aba Dados é outra história — ver _periodoDados.)
  var DIA_BLOQUEIA = { 'FOLGA': 'folga', 'FÉRIAS': 'ferias' };

  // ── Escala sem nenhuma folga na semana (18/11/2026) ────────────────────────
  // "Tem uns que, pra driblar a obrigatoriedade, não estão marcando nenhuma folga. Tem que
  // ter ao menos um dia de folga marcado. Quem tiver sem, bloquear desde já."
  // Vale pra gerência e sub-gerência (quem o pedido citou), só nas 11 lojas (Maglia fora,
  // regra do projeto). Semana com férias/afastamento/atestado não conta: ali a pessoa pode
  // legitimamente não ter folga marcada. Só FOLGA conta como folga — "banco de horas" é
  // compensação, e aceitar daria o mesmo drible com outro nome.
  var SEM_FOLGA_CARGOS = ['gerente', 'sub_gerente'];
  var SEM_FOLGA_LOJAS_FORA = ['MAGLIA'];
  var SEM_FOLGA_SEMANA_ATIPICA = ['FÉRIAS', 'FERIAS', 'AFASTAMENTO', 'ATESTADO', 'SUSPENSÃO', 'SUSPENSAO'];
  function _semFolga(func, sess, comKey) {
    if (SEM_FOLGA_CARGOS.indexOf(String(sess.cargo || '').toLowerCase()) < 0) return false;
    if (SEM_FOLGA_LOJAS_FORA.indexOf(comKey) >= 0) return false;
    var dias = Array.isArray(func.dias) ? func.dias : null;
    if (!dias || dias.length !== 7) return false;                  // escala incompleta: na dúvida, libera
    var st = dias.map(function (x) { return String(x || 'PRESENTE').trim().toUpperCase(); });
    if (st.some(function (x) { return x === 'FOLGA'; })) return false;
    if (st.some(function (x) { return SEM_FOLGA_SEMANA_ATIPICA.indexOf(x) >= 0; })) return false;
    return true;
  }

  // ── Duas folgas por semana pra equipe toda (18/12/2026) ───────────────────
  // "Tem que ter duas folgas por semana agora pra todos." Decisão do dono: cobra a ESCALA DA
  // LOJA INTEIRA — se alguém da semana tem menos de 2 FOLGA, gerente e sub ficam travados até
  // corrigir no Check-list › Escala (vale com ou sem vínculo). Começa na semana de 21/12/2026;
  // antes disso vale a regra antiga (só a própria escala, 1 folga). Fica fora da conta quem
  // não tem como ter as 2 folgas na semana: horista e jovem aprendiz (gnForaDo5x2), quem tem dia de férias, afastamento,
  // atestado, suspensão ou "não trabalhado" (entrou/saiu no meio da semana), período de
  // férias da aba Dados dentro da semana, encerramento, desligado e escala incompleta. Só
  // FOLGA conta como folga (banco de horas não, pelo mesmo motivo da regra de 1 folga).
  var DUAS_FOLGAS_DESDE = '2026-12-21';
  var DUAS_FOLGAS_SEMANAS = 6;   // herança: a semana mais nova com escala, até 6 pra trás
  var DUAS_FOLGAS_FORA_DA_CONTA = ['FÉRIAS', 'FERIAS', 'AFASTAMENTO', 'ATESTADO', 'SUSPENSÃO', 'SUSPENSAO',
                                   'NÃO TRABALHADO', 'NAO TRABALHADO', 'HORISTA', 'JOVEM APRENDIZ'];
  // Horista e jovem aprendiz trabalham menos dias por contrato (28/12/2026): a regra é uma só,
  // gnForaDo5x2 no gn-lojas-config.js; sem ele, o tipo do cadastro.
  function _foraDo5x2(f) {
    if (typeof window.gnForaDo5x2 === 'function') return window.gnForaDo5x2(f);
    return ['HORISTA', 'JOVEM APRENDIZ'].indexOf(_norm(f.tipo)) >= 0;
  }
  function _segundaISO(dt) {
    var d = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() - ((dt.getDay() + 6) % 7), 12);
    return _hojeISO(d);
  }
  function _cobraDuasFolgas(sess, comKey, agora) {
    if (SEM_FOLGA_CARGOS.indexOf(String(sess.cargo || '').toLowerCase()) < 0) return false;
    if (!comKey || SEM_FOLGA_LOJAS_FORA.indexOf(comKey) >= 0) return false;
    try { var lj = window.gnLojaPorChave && window.gnLojaPorChave(sess.loja); if (lj && lj.inativa) return false; } catch (_) {}
    return _segundaISO(agora) >= DUAS_FOLGAS_DESDE;
  }
  // Devolve [{nome, folgas}] de quem conta e tem menos de 2 FOLGA na semana.
  function _equipeSemDuasFolgas(semana, segISO) {
    if (!semana || !Array.isArray(semana.funcs)) return [];
    var domISO = null;
    if (segISO) { var d = new Date(segISO + 'T12:00:00'); d.setDate(d.getDate() + 6); domISO = _hojeISO(d); }
    var out = [];
    semana.funcs.forEach(function (f) {
      if (!f || !f.nome || !String(f.nome).trim() || f.arquivado) return;
      if (f.encerramento_solicitado || f.encerramento_data) return;
      if (_foraDo5x2(f)) return;
      var dias = Array.isArray(f.dias) ? f.dias : null;
      if (!dias || dias.length !== 7) return;
      var st = dias.map(function (x) { return _norm(x || 'PRESENTE'); });
      if (st.some(function (x) { return DUAS_FOLGAS_FORA_DA_CONTA.map(_norm).indexOf(x) >= 0; })) return;
      var ini = String(f.ferias_ini || '').slice(0, 10), fim = String(f.ferias_fim || '').slice(0, 10);
      if (ini && fim && segISO && domISO && ini <= domISO && fim >= segISO) return;
      var n = st.filter(function (x) { return x === 'FOLGA'; }).length;
      if (n < 2) out.push({ nome: String(f.nome).trim(), folgas: n });
    });
    return out;
  }

  // ── Horário do estoque (18/11/2026) ────────────────────────────────────────
  // "Estoquista: acesso só de 08h às 17h na semana, sábado de 08h às 12h; domingo e feriado
  // são folga automática — podendo acrescentar folga normalmente em qualquer dia."
  // Vale pelo CARGO, sem depender de vínculo com a escala (a folga da escala continua
  // valendo por cima, pra quem tem vínculo). 11 lojas; Maglia fora (regra do projeto).
  // Usa o relógio real — a tolerância de 2h da virada é pra quem fecha a loja, não pro estoque.
  // 18/12/2026 (dono): "agora eles folgam sábado e domingo ... e o horário de seg a sex é até
  // 17h24". Sábado deixou de ter janela (era 08h–12h) e a saída passou de 17h00 pra 17h24.
  var ESTOQUE_CARGOS = ['estoquista'];
  var ESTOQUE_LOJAS_FORA = ['MAGLIA'];
  var ESTOQUE_FIM = 17 + 24 / 60;   // 17h24
  var ESTOQUE_JANELA = { 1: [8, ESTOQUE_FIM], 2: [8, ESTOQUE_FIM], 3: [8, ESTOQUE_FIM], 4: [8, ESTOQUE_FIM], 5: [8, ESTOQUE_FIM] };   // getDay(): Seg=1 … Sex=5; Sáb e Dom fora
  function _pascoa(ano) {
    var a = ano % 19, b = Math.floor(ano / 100), c = ano % 100, d = Math.floor(b / 4), e = b % 4,
        f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
        i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
        mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(ano, mes - 1, dia, 12);
  }
  // Nacionais (inclui 20/11, Consciência Negra — nacional desde a Lei 14.759/2023) +
  // estaduais/municipais da loja (gn-lojas-config.js, mesma fonte do Check-list).
  // cru=true: o feriado do calendário, mesmo que o mestre tenha marcado "feriado trabalhado"
  // (é o que o Painel mostra ao marcar).
  function _feriadoDoDia(dt, lojaDoLogin, cru) {
    var ano = dt.getFullYear(), iso = _hojeISO(dt);
    // Exceção do dia: feriado em que o estoque trabalha (GN_FERIADOS_TRABALHADOS).
    try { if (!cru && window.gnFeriadoTrabalhado && window.gnFeriadoTrabalhado(iso, lojaDoLogin)) return null; } catch (_) {}
    var p = _pascoa(ano), mais = function (n) { var x = new Date(p); x.setDate(x.getDate() + n); return _hojeISO(x); };
    var nac = {};
    nac[ano + '-01-01'] = 'Confraternização Universal'; nac[mais(-48)] = 'Carnaval'; nac[mais(-47)] = 'Carnaval';
    nac[mais(-2)] = 'Sexta-feira Santa'; nac[ano + '-04-21'] = 'Tiradentes'; nac[ano + '-05-01'] = 'Dia do Trabalho';
    nac[mais(60)] = 'Corpus Christi'; nac[ano + '-09-07'] = 'Independência'; nac[ano + '-10-12'] = 'N. Sra. Aparecida';
    nac[ano + '-11-02'] = 'Finados'; nac[ano + '-11-15'] = 'Proclamação da República';
    nac[ano + '-11-20'] = 'Consciência Negra'; nac[ano + '-12-25'] = 'Natal';
    if (nac[iso]) return nac[iso];
    try {
      var loc = window.gnFeriadosLocais ? window.gnFeriadosLocais(lojaDoLogin, ano) : [];
      for (var j = 0; j < loc.length; j++) if (loc[j].data === iso) return loc[j].nome;
    } catch (_) {}
    return null;
  }
  function _horarioEstoque(sess, comKey, agora) {
    if (ESTOQUE_CARGOS.indexOf(String(sess.cargo || '').toLowerCase()) < 0) return null;
    if (!comKey || ESTOQUE_LOJAS_FORA.indexOf(comKey) >= 0) return null;
    var dow = agora.getDay();
    if (dow === 0 || dow === 6) return { bloqueado: true, motivo: 'estoque_fim_de_semana', origem: 'horario' };
    var fer = _feriadoDoDia(agora, sess.loja);
    if (fer) return { bloqueado: true, motivo: 'estoque_feriado', feriado: fer, origem: 'horario' };
    var jan = ESTOQUE_JANELA[dow], h = agora.getHours() + agora.getMinutes() / 60;
    if (!jan || h < jan[0] || h >= jan[1]) {
      return { bloqueado: true, motivo: 'estoque_horario', origem: 'horario',
               hora: String(agora.getHours()).padStart(2, '0') + ':' + String(agora.getMinutes()).padStart(2, '0') };
    }
    return null;
  }

  var CACHE_MS = 5 * 60 * 1000;   // só o resultado LIBERADO é cacheado (ver _cacheLer)
  var LIB_KEY = 'gn_escala_liberacao';
  var CACHE_KEY = 'gn_escala_cache';

  // ── Semana do calendário ───────────────────────────────────────────────────
  // O índice da semana é a chave de gn_comissoes.all_data e não guarda ano (ver CLAUDE.md).
  // Quando o app carregou gn-comissoes-calendario.js, usamos ele — é a fonte canônica.
  // Quando não carregou (a maioria dos apps não carrega, e o arquivo tem 74 KB), caímos na
  // mesma âncora que o _buildCAL() do app de Comissões usa: 05/01/2026 é o índice 0 e cada
  // semana anda 7 dias. As duas contas TÊM que dar o mesmo número; quando o calendário está
  // presente e discorda, a conta por âncora é descartada e fica o registro do erro.
  var ANCORA = Date.UTC(2026, 0, 5);  // segunda-feira do índice 0

  function _semIdxAncora(dt) {
    var seg = Date.UTC(dt.getFullYear(), dt.getMonth(), dt.getDate() - ((dt.getDay() + 6) % 7));
    var idx = Math.round((seg - ANCORA) / 604800000);
    return idx >= 0 ? idx : null;
  }
  function _semIdxCalendario(dt) {
    if (typeof COMISSOES_CAL === 'undefined' || !Array.isArray(COMISSOES_CAL)) return undefined;
    var d = dt.getDate(), m = dt.getMonth() + 1, y = dt.getFullYear();
    var i = COMISSOES_CAL.findIndex(function (w) {
      return w.days.some(function (x) { return x.d === d && x.m === m && x.y === y; });
    });
    return i >= 0 ? i : null;
  }
  function _semIdx(dt) {
    var doCal = _semIdxCalendario(dt);
    if (doCal === undefined) return _semIdxAncora(dt);   // app sem calendário carregado
    var daAncora = _semIdxAncora(dt);
    if (doCal !== null && daAncora !== null && doCal !== daAncora) {
      _log('escalaAcesso:semana', new Error(
        'Calendário e âncora discordam da semana (' + doCal + ' vs ' + daAncora + '). ' +
        'Alguém mexeu na ordem de gn-comissoes-calendario.js?'));
    }
    return doCal;
  }
  function _diaIdx(dt) { return (dt.getDay() + 6) % 7; }   // Seg=0 … Dom=6

  // ── Utilidades ─────────────────────────────────────────────────────────────
  function _log(tag, e) { try { window.gnLogError && window.gnLogError(tag, e); } catch (_) {} }
  // ── Virada da meia-noite (15/11/2026) ──────────────────────────────────────
  // "Tem lojas que fecham um pouco mais tarde, e acaba passando de 00h e acaba que trava,
  // caso esteja de folga no outro dia. Tem como ter uma tolerância de 2h após 00h?"
  // Até as 2h da manhã o dia que vale ainda é o ANTERIOR: quem está fechando a loja de
  // sábado não pode ser barrado pela folga de domingo no meio do fechamento. A mesma regra
  // está em gn-presenca.js (_presHojeISO). Só vale pra hora do relógio — opts.hoje continua
  // sendo a data exata pedida.
  var VIRADA_TOLERANCIA_H = 2;
  function _agoraOperacional() {
    var d = new Date();
    if (d.getHours() < VIRADA_TOLERANCIA_H) return new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, 12, 0, 0);
    return d;
  }
  function _hojeISO(dt) {
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' +
           String(dt.getDate()).padStart(2, '0');
  }
  function _brData(iso) {
    if (!iso || iso.length < 10) return '';
    return iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
  }
  function _esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function _norm(s) {
    return String(s || '').trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }
  // Primeiro nome, ignorando o que vem depois do hífen (a escala escreve
  // "Renata SANTOS - gerente", com o setor colado no nome).
  function _primeiroNome(s) {
    var limpo = String(s || '').split('-')[0];
    return _norm(limpo).split(/\s+/).filter(Boolean)[0] || '';
  }

  // gnLojaPorChave (gn-lojas-config.js) é a fonte única: aceita a chave em qualquer formato
  // e devolve a loja. É ela que sabe que NORTE SHOPPING vira NORTE em gn_comissoes.
  function _comKey(lojaDoLogin) {
    try {
      var l = window.gnLojaPorChave && window.gnLojaPorChave(lojaDoLogin);
      if (l && l.comKey) return l.comKey;
    } catch (_) {}
    return null;
  }

  function _fetchJson(url) {
    return fetch(url, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  // ── Cache ──────────────────────────────────────────────────────────────────
  // Só guarda o LIBERADO, e por pouco tempo. O bloqueado nunca é cacheado de propósito:
  // quem está olhando pra parede quer que ela caia no instante em que a escala for
  // corrigida, não daqui a cinco minutos.
  function _cacheLer(chave) {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!c || c.chave !== chave || Date.now() - c.ts > CACHE_MS) return null;
      return c.res;
    } catch (_) { return null; }
  }
  function _cacheGravar(chave, res) {
    if (res && res.bloqueado) return;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ chave: chave, ts: Date.now(), res: res })); } catch (_) {}
  }

  // ── Liberação por senha de supervisão ──────────────────────────────────────
  // Vale pro dia, pra aquela pessoa, e atravessa os apps (mesmo domínio, mesmo
  // localStorage) — quem foi chamado às pressas não vai digitar senha em cada tela.
  function _liberacaoAtiva(sess, hojeISO) {
    try {
      var l = JSON.parse(localStorage.getItem(LIB_KEY) || 'null');
      if (!l || l.dia !== hojeISO) return null;
      if (String(l.uid) !== String(sess.id)) return null;
      return l;
    } catch (_) { return null; }
  }

  // ── A verificação ──────────────────────────────────────────────────────────
  // Resolve com {bloqueado:false} em QUALQUER dúvida. Ver o cabeçalho do arquivo.
  function verificar(sess, opts) {
    opts = opts || {};
    var vazio = { bloqueado: false };
    try {
      if (!sess || !sess.id) return Promise.resolve(vazio);

      // Quem não tem loja não tem escala: supervisor, mestre, RH, compras, administrador e
      // manutenção são cadastrados como GERAL e nunca entram nessa conta.
      if (!sess.loja || sess.loja === 'GERAL') return Promise.resolve(vazio);

      for (var i = 0; i < EXCECOES_FIXAS.length; i++) {
        if (String(EXCECOES_FIXAS[i].id) === String(sess.id)) return Promise.resolve(vazio);
      }

      var agora = opts.hoje ? new Date(opts.hoje + 'T12:00:00') : _agoraOperacional();
      var hojeISO = _hojeISO(agora);

      var lib = _liberacaoAtiva(sess, hojeISO);
      if (lib) return Promise.resolve(vazio);

      var comKey = _comKey(sess.loja);

      // Horário do estoque: pelo relógio de verdade (ou o pedido no teste), antes de tudo
      // que depende de vínculo e de rede — é uma regra fixa, não precisa do banco.
      var relogio = opts.agora ? new Date(opts.agora) : new Date();
      var hEst = _horarioEstoque(sess, comKey, relogio);
      // Feriado: antes de barrar, confere no banco se o mestre marcou "feriado trabalhado"
      // (aparelho sem a cópia local, ou marcado depois que o app abriu).
      if (hEst && hEst.motivo === 'estoque_feriado' && window.gnFeriadosTrabalhadosCarregar && !opts.semRede) {
        return window.gnFeriadosTrabalhadosCarregar().then(function () {
          var de2 = _horarioEstoque(sess, comKey, relogio);
          if (de2) return de2;
          return verificar(sess, Object.assign({}, opts, { semRede: true }));
        }, function () { return hEst; });
      }
      if (hEst) return Promise.resolve(hEst);

      var vinculo = (sess.permissoes || {}).escala_nome;
      var temVinculo = !!(vinculo && String(vinculo).trim());
      if (!comKey) return Promise.resolve(vazio);
      // Desde 21/12/2026 a gerência é cobrada pela escala da LOJA (2 folgas pra todos), com ou
      // sem vínculo. Sem vínculo e fora dessa regra, nada a olhar.
      var cobraEquipe = _cobraDuasFolgas(sess, comKey, agora);
      if (!temVinculo && !cobraEquipe) return Promise.resolve(vazio);

      var idx = _semIdx(agora);
      if (idx === null || idx === undefined) return Promise.resolve(vazio);
      var dia = _diaIdx(agora);

      var chave = [sess.id, comKey, hojeISO, temVinculo ? _norm(vinculo) : ''].join('|');
      if (!opts.semCache) {
        var doCache = _cacheLer(chave);
        if (doCache) return Promise.resolve(doCache);
      }

      // Três semanas numa tacada: a escala vale por herança quando a semana atual ainda não
      // tem registro próprio (a loja só gera o registro ao abrir e salvar a aba Escala), e
      // é assim que o Check-list e a Home já leem. Puxar all_data inteiro seria meio mega
      // em São Gonçalo; por chave dá ~30 KB por semana.
      // Com a regra das 2 folgas, até 6 semanas: loja que parou de salvar a Escala (Itaquera
      // tinha a última na semana 48) continua valendo pela herança, como no Check-list.
      var nSem = cobraEquipe ? DUAS_FOLGAS_SEMANAS : 3;
      var ks = [];
      for (var q = 0; q < nSem; q++) if (idx - q >= 0) ks.push('"' + (idx - q) + '"');
      var sel = ks.map(function (k) { return 'all_data->' + k; }).join(',');
      var url = SB_URL + '/rest/v1/gn_comissoes?loja=eq.' + encodeURIComponent(comKey) +
                '&select=' + encodeURIComponent(sel);

      return _fetchJson(url).then(function (rows) {
        if (!rows || !rows.length) return vazio;
        var linha = rows[0] || {};
        // A semana mais nova que TEM escala é a que vale (herança só quando a semana atual
        // ainda não tem registro). Antes procurava a pessoa semana a semana: se o nome mudou
        // na semana atual ("Kelven SOUZA- garçom" → "Kelven SOUZA", Caxias, sem. 49), caía
        // na semana passada e usava a folga velha — o Kelvin ia ser trancado no domingo
        // 20/12 com a escala dizendo PRESENTE. Não achou na semana que vale: libera.
        var func = null, semVale = null, kVale = -1;
        for (var k = 0; k < nSem; k++) {
          var sem = linha[String(idx - k)];
          if (!_temEscala(sem)) continue;
          semVale = sem; kVale = k;
          break;
        }
        // A folga/férias do dia continua olhando só as 3 semanas de sempre.
        if (temVinculo && semVale && kVale < 3) func = _acharFunc(semVale, vinculo);

        var res = { bloqueado: false };
        if (func) {
          res = _avaliar(func, dia, hojeISO, vinculo);
          if (!res.bloqueado && !cobraEquipe && _semFolga(func, sess, comKey)) {
            res = { bloqueado: true, motivo: 'sem_folga', vinculo: vinculo, origem: 'escala' };
          }
        }
        if (!res.bloqueado && cobraEquipe && semVale) {
          var falta = _equipeSemDuasFolgas(semVale, _segundaISO(agora));
          if (falta.length) {
            res = { bloqueado: true, motivo: 'sem_folga', equipe: falta, vinculo: vinculo || '',
                    herdada: kVale > 0, origem: 'escala' };
          }
        }
        _cacheGravar(chave, res);
        return res;
      }).catch(function (e) { _log('escalaAcesso:verificar', e); return vazio; });
    } catch (e) {
      _log('escalaAcesso:verificar', e);
      return Promise.resolve(vazio);
    }
  }

  function _temEscala(semana) {
    return !!(semana && Array.isArray(semana.funcs) && semana.funcs.some(function (f) { return f && f.nome; }));
  }
  // Chave folgada do nome: sem acento, pontuação e espaços ("A.CAROLINA OLIVEIRA" =
  // "ACAROLINA OLIVEIRA"). `semCargo` corta o que vem depois do hífen — a escala cola o
  // setor no nome ("Kelven SOUZA- garçom") e a loja às vezes tira ou troca esse pedaço.
  function _chaveNome(s, semCargo) {
    var t = String(s || '');
    if (semCargo) t = t.split('-')[0];
    return _norm(t).replace(/[^A-Z0-9]/g, '');
  }
  // Nome exato primeiro, depois os nomes anteriores. Não achando, a chave folgada — e só se casar com UMA pessoa da
  // semana (duas Patrícias continuam duas): na dúvida, ninguém, e a trava libera.
  // O id da vaga não serve aqui: ele não é estável entre semanas (ver gnSim5x2Casar).
  function _acharFunc(semana, vinculo) {
    if (!semana || !Array.isArray(semana.funcs)) return null;
    var vivos = semana.funcs.filter(function (f) { return f && f.nome && !f.arquivado; });   // arquivado = desligado
    var alvo = _norm(vinculo);
    for (var i = 0; i < vivos.length; i++) if (_norm(vivos[i].nome) === alvo) return vivos[i];
    // Depois, o histórico de nomes que o próprio Check-list grava ao renomear
    // (_nomesAnteriores — o mesmo que gnEscalaCasaNome usa na presença).
    var pelaHistoria = vivos.filter(function (f) {
      return (f._nomesAnteriores || []).some(function (n) { return _norm(n) === alvo; });
    });
    if (pelaHistoria.length === 1) return pelaHistoria[0];
    if (pelaHistoria.length > 1) return null;
    var passos = [false, true];
    for (var p = 0; p < passos.length; p++) {
      var chave = _chaveNome(vinculo, passos[p]);
      if (!chave) continue;
      var achados = vivos.filter(function (f) { return _chaveNome(f.nome, passos[p]) === chave; });
      if (achados.length === 1) return achados[0];
      if (achados.length > 1) return null;
    }
    return null;
  }

  // O período da aba Dados é um par só, e o rótulo dele na tela é "Início/Fim férias ou
  // afastamento" — o campo não separa os dois. Quem está dentro desse período não deveria
  // estar no app de qualquer forma, então vale pros dois casos, e o texto da tela fala em
  // "férias ou afastamento" pra não afirmar o que o dado não diz.
  function _periodoDados(func, hojeISO) {
    var ini = (func.ferias_ini || '').slice(0, 10);
    var fim = (func.ferias_fim || '').slice(0, 10);
    if (!ini || !fim) return null;
    if (hojeISO >= ini && hojeISO <= fim) return { ini: ini, fim: fim };
    return null;
  }

  function _avaliar(func, dia, hojeISO, vinculo) {
    var periodo = _periodoDados(func, hojeISO);
    if (periodo) {
      return { bloqueado: true, motivo: 'ferias', vinculo: vinculo,
               ate: periodo.fim, desde: periodo.ini, origem: 'cadastro' };
    }
    var st = (Array.isArray(func.dias) ? func.dias[dia] : '') || '';
    var motivo = DIA_BLOQUEIA[String(st).trim().toUpperCase()];
    if (motivo) {
      return { bloqueado: true, motivo: motivo, vinculo: vinculo, origem: 'escala' };
    }
    return { bloqueado: false };
  }

  // ── Liberar com senha de supervisão ────────────────────────────────────────
  function liberar(sess, nome, senha) {
    return fetch(SB_URL + '/rest/v1/rpc/verificar_login', {
      method: 'POST',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_nome: nome, p_senha: senha, p_app: 'escala:liberar' })
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
      if (!rows || !rows.length) return { ok: false, erro: 'Nome ou senha incorretos.' };
      var u = rows[0];
      // verificar_login é genérico e não filtra cargo — a trava de cargo é aqui, explícita.
      var cargo = String(u.cargo || '').toLowerCase();
      if (CARGOS_LIBERAM.indexOf(cargo) < 0) {
        return { ok: false, erro: 'Só supervisor ou mestre pode liberar. ' +
                 _esc(u.nome) + ' está como ' + _esc(u.cargo || 'sem cargo') + '.' };
      }
      var hojeISO = _hojeISO(_agoraOperacional());   // a liberação vale pro mesmo dia que a trava olha
      var reg = { uid: sess.id, dia: hojeISO, por: u.nome, porCargo: cargo, ts: Date.now() };
      try { localStorage.setItem(LIB_KEY, JSON.stringify(reg)); } catch (_) {}
      _registrarLiberacao(sess, u, hojeISO);
      return { ok: true, por: u.nome };
    }).catch(function (e) {
      _log('escalaAcesso:liberar', e);
      return { ok: false, erro: 'Erro de conexão. Tente de novo.' };
    });
  }

  // Deixa rastro de quem liberou quem, e quando. Vai pra linha de configuração
  // ESCALA_LIBERACOES de gn_lojas (mesmo padrão de URGENCIA_CONFIG e DRE_CONFIG): não há
  // coluna livre em gn_acessos e criar tabela depende de migration. Lê, acrescenta e grava
  // — guardando só os últimos 300 pra linha não crescer pra sempre.
  function _registrarLiberacao(sess, lib, hojeISO) {
    var LINHA = 'ESCALA_LIBERACOES';
    var base = SB_URL + '/rest/v1/gn_lojas';
    var H = { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' };
    _fetchJson(base + '?loja=eq.' + LINHA + '&select=all_data').then(function (rows) {
      var atual = (rows && rows[0] && rows[0].all_data) || {};
      var lista = Array.isArray(atual.liberacoes) ? atual.liberacoes : [];
      lista.push({
        dia: hojeISO, quando: new Date().toISOString(),
        quem: sess.nome, quemId: sess.id, loja: sess.loja,
        por: lib.nome, porCargo: lib.cargo
      });
      atual.liberacoes = lista.slice(-300);
      var temLinha = rows && rows.length;
      // Lê-altera-grava sem trava: duas liberações no mesmo segundo podem fazer uma
      // sobrescrever a outra no histórico. É um registro, não um controle — o acesso em si
      // já foi concedido no localStorage —, então não vale uma trava pra isso.
      var corpo = { all_data: atual, updated_by: lib.nome };
      if (!temLinha) corpo.loja = LINHA;
      return fetch(temLinha ? base + '?loja=eq.' + LINHA : base, {
        method: temLinha ? 'PATCH' : 'POST',
        headers: Object.assign({ Prefer: 'return=minimal' }, H),
        body: JSON.stringify(corpo)
      });
    }).catch(function (e) { _log('escalaAcesso:registrar', e); });
  }

  // ── A tela ─────────────────────────────────────────────────────────────────
  var _overlay = null;

  function _texto(res) {
    var regraEstoque = 'O acesso do estoque é de <b>segunda a sexta, das 08h às 17h24</b>. ' +
      '<b>Sábado, domingo e feriado</b> são folga.';
    if (res.motivo === 'estoque_fim_de_semana' || res.motivo === 'estoque_domingo') {
      return { icone: '🌴', titulo: 'Fim de semana é folga do estoque', corpo: regraEstoque };
    }
    if (res.motivo === 'estoque_feriado') {
      return { icone: '🎉', titulo: 'Feriado — folga do estoque',
               corpo: 'Hoje é feriado (<b>' + _esc(res.feriado || '') + '</b>). ' + regraEstoque };
    }
    if (res.motivo === 'estoque_horario') {
      return { icone: '🕗', titulo: 'Fora do horário do estoque',
               corpo: 'Agora são <b>' + _esc(res.hora || '') + '</b>. ' + regraEstoque +
                      ' Precisa entrar agora? Peça a liberação a um supervisor.' };
    }
    if (res.motivo === 'sem_folga' && Array.isArray(res.equipe) && res.equipe.length) {
      var MAX = 12, lista = res.equipe.slice(0, MAX).map(function (p) {
        return '<li><b>' + _esc(p.nome) + '</b> — ' + (p.folgas === 0 ? 'nenhuma folga' : p.folgas + ' folga') + '</li>';
      }).join('');
      var resto = res.equipe.length > MAX ? '<li>… e mais ' + (res.equipe.length - MAX) + '</li>' : '';
      return {
        icone: '📅', titulo: 'Escala da semana sem as 2 folgas',
        corpo: 'Desde 21/12, <b>todo funcionário</b> precisa de <b>2 folgas na semana</b> na escala. ' +
               (res.equipe.length === 1 ? 'Falta pra esta pessoa:' : 'Faltam pra ' + res.equipe.length + ' pessoas:') +
               '<ul style="margin:8px 0 8px 18px;padding:0">' + lista + resto + '</ul>' +
               (res.herdada ? 'A semana atual ainda não foi salva, então vale a última escala salva. ' : '') +
               'O acesso ao app fica fechado pra gerente e sub até corrigir no Check-list, aba <b>Dados › 👥 Equipe</b>: ' +
               'abra o cartão de cada um e troque um dia pra <b>FG</b>. Horista, jovem aprendiz, férias, afastamento, atestado e ' +
               '"não trabalhado" ficam fora da conta. Corrigiu? Toque em verificar de novo.'
      };
    }
    if (res.motivo === 'sem_folga') {
      return {
        icone: '📅', titulo: 'Sua escala está sem folga nesta semana',
        corpo: 'A escala desta semana não tem <b>nenhum dia de folga</b> marcado pra você — e toda ' +
               'escala precisa de <b>pelo menos 1 folga</b> na semana. O acesso ao app fica fechado ' +
               'até a folga ser marcada no Check-list, aba <b>Dados › 👥 Equipe</b>: abra o seu cartão e troque um dia pra <b>FG</b>. Marcou? Toque em verificar de novo.'
      };
    }
    if (res.motivo === 'folga') {
      return {
        icone: '🌴', titulo: 'Hoje é seu dia de folga',
        corpo: 'A escala da sua loja marca <b>folga</b> pra você hoje, então o acesso ao app ' +
               'fica fechado até amanhã. Se a escala estiver errada, quem resolve é a sua ' +
               'gerência — é só corrigir no Check-list, aba Dados, que a tela libera sozinha.'
      };
    }
    if (res.origem === 'cadastro') {
      return {
        icone: '🏖', titulo: 'Você está de férias',
        corpo: 'O cadastro da sua loja marca férias ou afastamento de <b>' + _esc(_brData(res.desde)) +
               '</b> até <b>' + _esc(_brData(res.ate)) + '</b>. O acesso ao app fica fechado nesse ' +
               'período. Se a data estiver errada, a gerência corrige no Check-list, aba Dados.'
      };
    }
    return {
      icone: '🏖', titulo: 'Você está de férias',
      corpo: 'A escala da sua loja marca <b>férias</b> pra você hoje, então o acesso ao app ' +
             'fica fechado. Se estiver errado, a gerência corrige no Check-list, aba Dados.'
    };
  }

  function _montarTela(sess, res) {
    var t = _texto(res);
    var el = document.createElement('div');
    el.id = 'gn-escala-bloqueio';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:#0f1115;' +
      'display:flex;align-items:center;justify-content:center;padding:20px;' +
      'font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;overflow:auto';
    el.innerHTML =
      '<div style="max-width:420px;width:100%;background:#171a21;border:1px solid rgba(255,255,255,.09);' +
            'border-radius:20px;padding:26px 22px;color:#e8eaed;box-shadow:0 20px 60px rgba(0,0,0,.5)">' +
        '<div style="font-size:42px;line-height:1;margin-bottom:12px">' + t.icone + '</div>' +
        '<div style="font-size:19px;font-weight:800;letter-spacing:-.3px;margin-bottom:4px">' + t.titulo + '</div>' +
        '<div style="font-size:12px;color:rgba(232,234,237,.55);margin-bottom:14px">' +
          _esc(sess.nome || '') + ' · ' + _esc(sess.loja || '') + '</div>' +
        '<div style="font-size:13px;line-height:1.6;color:rgba(232,234,237,.82)">' + t.corpo + '</div>' +

        '<div id="gn-eb-acoes" style="margin-top:20px;display:flex;flex-direction:column;gap:8px">' +
          (res.motivo === 'sem_folga'
            ? '<button id="gn-eb-marcar" style="width:100%;background:#22c55e;border:none;border-radius:11px;' +
                'padding:12px;font-size:13px;font-weight:800;color:#06240f;cursor:pointer;font-family:inherit">' +
                (res.equipe ? '📅 Corrigir a escala agora (aba Dados)' : '📅 Marcar a folga agora (aba Dados)') + '</button>'
            : '') +
          (res.motivo === 'sem_folga' && window.gnTravaVideoHtml ? window.gnTravaVideoHtml('escala', 'margin-top:0') : '') +
          '<button id="gn-eb-abrir" style="width:100%;background:#facc15;border:none;border-radius:11px;' +
            'padding:12px;font-size:13px;font-weight:800;color:#1a1d23;cursor:pointer;font-family:inherit">' +
            '🔑 Liberar com senha de supervisão</button>' +
          '<button id="gn-eb-retry" style="' + (res.origem === 'horario' ? 'display:none;' : '') + 'width:100%;background:rgba(255,255,255,.07);' +
            'border:1px solid rgba(255,255,255,.12);border-radius:11px;padding:11px;font-size:12px;' +
            'font-weight:700;color:#e8eaed;cursor:pointer;font-family:inherit">' +
            '↻ Já corrigiram a escala — verificar de novo</button>' +
          '<button id="gn-eb-sair" style="width:100%;background:none;border:none;padding:8px;' +
            'font-size:12px;font-weight:700;color:rgba(232,234,237,.45);cursor:pointer;font-family:inherit">' +
            'Sair da conta</button>' +
        '</div>' +

        '<div id="gn-eb-form" style="display:none;margin-top:18px;border-top:1px solid rgba(255,255,255,.09);padding-top:16px">' +
          '<div style="font-size:11px;font-weight:800;color:rgba(232,234,237,.6);margin-bottom:9px">' +
            'SUPERVISOR OU MESTRE</div>' +
          '<input id="gn-eb-nome" type="text" autocomplete="off" placeholder="Nome" ' +
            'style="width:100%;box-sizing:border-box;background:#0f1115;border:1px solid rgba(255,255,255,.14);' +
            'border-radius:10px;padding:11px;color:#e8eaed;font-size:13px;margin-bottom:8px;font-family:inherit">' +
          '<input id="gn-eb-senha" type="password" autocomplete="off" placeholder="Senha" ' +
            'style="width:100%;box-sizing:border-box;background:#0f1115;border:1px solid rgba(255,255,255,.14);' +
            'border-radius:10px;padding:11px;color:#e8eaed;font-size:13px;font-family:inherit">' +
          '<div id="gn-eb-err" style="font-size:11.5px;color:#f87171;margin-top:8px;min-height:14px"></div>' +
          '<button id="gn-eb-ok" style="width:100%;margin-top:6px;background:#facc15;border:none;' +
            'border-radius:11px;padding:12px;font-size:13px;font-weight:800;color:#1a1d23;cursor:pointer;' +
            'font-family:inherit">Liberar acesso de hoje</button>' +
          '<div style="font-size:10.5px;color:rgba(232,234,237,.4);margin-top:9px;line-height:1.5">' +
            'A liberação vale só pra hoje e fica registrada com o nome de quem liberou.</div>' +
        '</div>' +
      '</div>';
    return el;
  }

  function _ligarBotoes(el, sess, res) {
    var form = el.querySelector('#gn-eb-form');
    var err = el.querySelector('#gn-eb-err');
    var btnOk = el.querySelector('#gn-eb-ok');

    el.querySelector('#gn-eb-abrir').onclick = function () {
      form.style.display = 'block';
      el.querySelector('#gn-eb-abrir').style.display = 'none';
      el.querySelector('#gn-eb-nome').focus();
    };

    el.querySelector('#gn-eb-sair').onclick = function () {
      try {
        localStorage.removeItem('gn_session_v1');
        localStorage.removeItem('gn_comandas_session_v1');
        localStorage.removeItem(CACHE_KEY);
      } catch (_) {}
      location.reload();
    };

    var btnMarcar = el.querySelector('#gn-eb-marcar');
    if (btnMarcar) btnMarcar.onclick = function () { _irMarcarFolga(sess); };

    el.querySelector('#gn-eb-retry').onclick = function () {
      var b = el.querySelector('#gn-eb-retry');
      b.textContent = 'Verificando...'; b.disabled = true;
      verificar(sess, { semCache: true }).then(function (r) {
        if (!r.bloqueado) { fechar(); return; }
        b.textContent = 'Continua marcado. Verificar de novo'; b.disabled = false;
      });
    };

    btnOk.onclick = function () {
      var nome = el.querySelector('#gn-eb-nome').value.trim();
      var senha = el.querySelector('#gn-eb-senha').value;
      err.textContent = '';
      if (!nome || !senha) { err.textContent = 'Preencha nome e senha.'; return; }
      btnOk.textContent = 'Verificando...'; btnOk.disabled = true;
      liberar(sess, nome, senha).then(function (r) {
        btnOk.textContent = 'Liberar acesso de hoje'; btnOk.disabled = false;
        if (!r.ok) { err.textContent = r.erro; return; }
        fechar();
      });
    };

    el.querySelector('#gn-eb-senha').onkeydown = function (ev) {
      if (ev.key === 'Enter') btnOk.click();
    };
  }

  // ── Marcar a folga sem ficar trancado fora da própria escala ───────────────
  // Quem conserta a escala é a própria gerência, no Check-list. Trancar o Check-list
  // inteiro seria um beco sem saída. Então: no Check-list, o botão abre a aba Dados (onde se marca) e
  // só ela — sair dela sem marcar a folga traz a tela de volta (checagem a cada 4s). Nos
  // outros apps, o botão leva pro Check-list já pedindo a aba Dados.
  var _modoMarcar = null;
  // 18/12/2026: a folga se MARCA na aba Dados (cartão do funcionário, seletor do dia); a aba
  // Escala só mostra. Antes o botão abria a Escala e quem ia pra Dados via a trava voltar em
  // 4 s — não dava pra corrigir. Dados, Escala e Simular 5x2 (Efetivar) ficam abertas.
  var ABAS_FOLGA = ['dados', 'escala', 'sim5x2'];
  function _ehChecklist() {
    return typeof switchTab === 'function' && !!document.getElementById('tab-btn-escala');
  }
  function _abaAtual() {
    try { return typeof _activeTab !== 'undefined' ? _activeTab : null; } catch (_) { return null; }
  }
  function _irMarcarFolga(sess) {
    if (!_ehChecklist()) {
      var base = location.href.replace(/[^\/]*([?#].*)?$/, '');
      location.href = base + 'gn-checklist.html#marcar-folga';
      return;
    }
    fechar();
    // O modo liga ANTES de trocar de aba: o Check-list pergunta marcandoFolga() na troca
    // pra deixar a Escala passar na frente das pendências (carnes, salário...). Decisão do
    // Tiago em 17/12/2026: "Folga primeiro".
    if (!_modoMarcar) {
      _modoMarcar = setInterval(function () {
        if (_overlay) return;
        if (ABAS_FOLGA.indexOf(_abaAtual()) >= 0) return;
        verificar(sess, { semCache: true }).then(function (r) {
          if (r.bloqueado) mostrar(sess, r);
          else { clearInterval(_modoMarcar); _modoMarcar = null; }
        });
      }, 4000);
    }
    try { switchTab('dados', document.querySelector('[onclick*="switchTab(\'dados\'"]')); } catch (e) { _log('escalaAcesso:marcar', e); }
    // A lista de funcionários mora no grupo recolhido "👥 Equipe" da aba Dados: já abre ele.
    setTimeout(function () {
      try {
        var g = document.getElementById('dados-grupo-equipe');
        if (g) { g.open = true; g.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      } catch (e) { _log('escalaAcesso:marcar', e); }
    }, 300);
  }

  // Confere agora se ainda falta a folga (chamado pelo Check-list quando a loja tenta sair
  // da Escala). Faltando, a tela volta na hora; marcada, encerra o modo e devolve false.
  function conferirFolga() {
    var sess = _lerSessao();
    var parar = function () { if (_modoMarcar) { clearInterval(_modoMarcar); _modoMarcar = null; } };
    if (!sess) { parar(); return Promise.resolve(false); }
    return verificar(sess, { semCache: true }).then(function (r) {
      if (r && r.bloqueado) { mostrar(sess, r); return true; }
      parar(); return false;
    }, function () { return false; });
  }

  function mostrar(sess, res) {
    if (window.gnCaixaLivreDeTravas && window.gnCaixaLivreDeTravas(sess)) { fechar(); return; }   // Caixa não trava gerente/sub (gn-travas-registro.js)
    if (_overlay) return;
    _overlay = _montarTela(sess, res);
    _ligarBotoes(_overlay, sess, res);
    document.body.appendChild(_overlay);
    document.body.style.overflow = 'hidden';
  }

  function fechar() {
    if (!_overlay) return;
    _overlay.remove();
    _overlay = null;
    document.body.style.overflow = '';
  }

  // ── Vínculo: ajuda pro cadastro (app Usuários) ─────────────────────────────
  // Lista os nomes da escala de uma loja, pra montar o seletor do cadastro.
  function funcionariosDaLoja(lojaDoLogin) {
    var comKey = _comKey(lojaDoLogin);
    if (!comKey) return Promise.resolve([]);
    var idx = _semIdx(new Date());
    if (idx === null || idx === undefined) return Promise.resolve([]);
    var sel = [];
    for (var k = 0; k < 4; k++) sel.push('all_data->"' + (idx - k) + '"');
    var url = SB_URL + '/rest/v1/gn_comissoes?loja=eq.' + encodeURIComponent(comKey) +
              '&select=' + encodeURIComponent(sel.join(','));
    return _fetchJson(url).then(function (rows) {
      if (!rows || !rows.length) return [];
      var linha = rows[0] || {}, vistos = {}, out = [];
      for (var k = 0; k < 4; k++) {
        var sem = linha[String(idx - k)];
        if (!sem || !Array.isArray(sem.funcs)) continue;
        sem.funcs.forEach(function (f) {
          if (!f || !f.nome || !String(f.nome).trim() || f.arquivado) return;
          var nome = String(f.nome).trim();
          var chave = _norm(nome);
          if (vistos[chave]) return;
          vistos[chave] = true;
          out.push({ nome: nome, setor: (f.setor || '').trim() });
        });
      }
      out.sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
      return out;
    }).catch(function (e) { _log('escalaAcesso:funcionarios', e); return []; });
  }

  // Sugere a linha da escala pro login. Só devolve quando existe UMA candidata com o mesmo
  // primeiro nome — duas Patrícias na mesma loja não viram chute. A sugestão é só pra
  // preencher o campo do cadastro; nada bloqueia enquanto ninguém salvar.
  function sugerirVinculo(lista, nomeDoLogin) {
    var alvo = _primeiroNome(nomeDoLogin);
    if (!alvo) return null;
    var cand = (lista || []).filter(function (f) { return _primeiroNome(f.nome) === alvo; });
    return cand.length === 1 ? cand[0].nome : null;
  }

  // ── O guardião ─────────────────────────────────────────────────────────────
  // Lê a sessão sozinho e fica de olho: a sessão aparece depois do login, e o app não avisa
  // ninguém quando isso acontece. Comparar a string crua a cada 3s é barato e não depende
  // de encaixar código em 13 telas de login diferentes.
  function _chaveSessao() {
    var s = document.currentScript && document.currentScript.getAttribute('data-sessao');
    return s || 'gn_session_v1';
  }
  var SESS_KEY = _chaveSessao();
  var TTL = 43200000;   // 12h, igual ao resto dos apps

  // Doze apps gravam a sessão achatada ({id, nome, loja, cargo, permissoes, ts}); o
  // Comandas grava {user:{...}, loja, ts}. Sem normalizar, lá o `sess.id` vinha undefined
  // e a verificação liberava todo mundo sem dizer nada — o pior tipo de falha pra isto.
  // A loja usada é SEMPRE a do usuário, não a do topo: no Comandas quem é GERAL escolhe
  // uma loja ao entrar, e essa escolha não quer dizer que ele esteja na escala dela.
  function _normalizarSessao(s) {
    if (!s) return null;
    if (s.id) return s;
    if (s.user && s.user.id) {
      return { id: s.user.id, nome: s.user.nome, loja: s.user.loja,
               cargo: s.user.cargo, permissoes: s.user.permissoes || {}, ts: s.ts };
    }
    return null;
  }

  function _lerSessao() {
    try {
      var s = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
      if (!s || !s.ts || Date.now() - s.ts > TTL) return null;
      return _normalizarSessao(s);
    } catch (_) { return null; }
  }

  // ── PORTAS DE SAÍDA ENTRE TRAVAS (11/12/2026) ──────────────────────────────
  // Cada trava deixa aberto o app onde ela se resolve (a "porta"): validade e utensílios →
  // Check-list; nota fiscal e entrega → Lojas; validação da semana → Página Inicial. Com DUAS
  // travas ativas uma cobria a porta da outra e a loja ficava presa num laço (Itaquera,
  // 11/12: validade vencida mandava pro Check-list, a NF fechava o Check-list e mandava pro
  // Lojas, a validade fechava o Lojas e mandava de volta). Regra: uma trava NÃO cobre o app
  // que é a porta de outra trava ATIVA agora. Os outros apps continuam fechados. Cada trava
  // se registra em window.gnTravasPortas[nome](app, sess) → Promise<bool> ("este app é a
  // minha porta e eu estou travando"); gnPortaDeOutraTrava pergunta a todas menos a própria.
  // Falha aberto: erro de uma porta conta como "não é porta" (a trava cobre, como antes).
  window.gnTravasPortas = window.gnTravasPortas || {};
  if (!window.gnPortaDeOutraTrava) window.gnPortaDeOutraTrava = function (nome, sess, app) {
    var P = window.gnTravasPortas || {};
    var ks = Object.keys(P).filter(function (k) { return k !== nome; });
    return Promise.all(ks.map(function (k) {
      try { return Promise.resolve(P[k](String(app || ''), sess)).then(function (v) { return !!v; }, function () { return false; }); }
      catch (_) { return false; }
    })).then(function (a) { return a.some(Boolean); });
  };
  // "Sair da conta" em toda tela de trava (11/12/2026): o mestre entrou com o login do gerente
  // da Itaquera pra ver a trava e ficou preso — só a tela da escala tinha o botão. Qualquer
  // botão com data-gn-sair apaga a sessão e recarrega (o app volta pra tela de entrar).
  if (!window.gnTravaSairHtml) {
    window.gnTravaSairHtml = function (cor) {
      return '<button data-gn-sair="1" onclick="window.gnTravaSair&&window.gnTravaSair()" style="width:100%;margin-top:8px;background:none;border:none;padding:8px;' +
        'font-size:12px;font-weight:700;color:' + (cor || 'rgba(255,255,255,.7)') + ';cursor:pointer;font-family:inherit;text-decoration:underline">' +
        'Sair da conta (entrar com outro usuário)</button>';
    };
    // Ligado no próprio botão (onclick): a tela da trava pode ser redesenhada no meio do toque e um
    // botão já fora da página não leva o clique até o document.
    window.gnTravaSair = function () {
      try { ['gn_session_v1', 'gn_comandas_session_v1'].forEach(function (k) { localStorage.removeItem(k); }); } catch (_) {}
      location.reload();
    };
  }
  // Porta da escala sem folga: o Check-list (marcar a folga). A escala não cede a porta de
  // ninguém (a porta dela já fica aberta); só se registra pra NF/entrega/etc. não cobrirem o
  // Check-list enquanto falta a folga.
  window.gnTravasPortas.escala = function (app, sess) {
    if (app.indexOf('gn-checklist') < 0) return Promise.resolve(false);
    return verificar(sess).then(function (r) { return !!(r && r.bloqueado && r.motivo === 'sem_folga'); });
  };

  var _ultimaBruta = null;
  function _rodada() {
    var bruta = null;
    try { bruta = localStorage.getItem(SESS_KEY); } catch (_) {}
    if (bruta === _ultimaBruta) return;
    _ultimaBruta = bruta;
    var sess = _lerSessao();
    if (!sess) { fechar(); return; }
    verificar(sess).then(function (res) {
      if (res.bloqueado && res.motivo === 'sem_folga' && _ehChecklist() && /marcar-folga/.test(location.hash)) {
        _irMarcarFolga(sess); return;
      }
      if (res.bloqueado) { if (!_modoMarcar || ABAS_FOLGA.indexOf(_abaAtual()) < 0) mostrar(sess, res); }
      else fechar();
    });
  }

  function _iniciar() {
    _rodada();
    setInterval(_rodada, 3000);
    // O horário do estoque muda sem a sessão mudar (17h fecha, 08h abre): reavalia a cada
    // minuto quem é do estoque.
    setInterval(function () {
      var s = _lerSessao();
      if (s && ESTOQUE_CARGOS.indexOf(String(s.cargo || '').toLowerCase()) >= 0) { _ultimaBruta = null; _rodada(); }
    }, 60000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { _ultimaBruta = null; _rodada(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _iniciar);
  else _iniciar();

  window.gnEscalaAcesso = {
    // true enquanto a loja está no caminho "Marcar a folga agora" (só no Check-list).
    marcandoFolga: function () { return !!_modoMarcar; },
    ABAS_FOLGA: ABAS_FOLGA,
    conferirFolga: conferirFolga,
    verificar: verificar,
    liberar: liberar,
    mostrar: mostrar,
    fechar: fechar,
    funcionariosDaLoja: funcionariosDaLoja,
    sugerirVinculo: sugerirVinculo,
    EXCECOES_FIXAS: EXCECOES_FIXAS,
    CARGOS_LIBERAM: CARGOS_LIBERAM,
    _semIdx: _semIdx,
    _acharFunc: _acharFunc,
    _diaIdx: _diaIdx,
    _avaliar: _avaliar,
    _semFolga: _semFolga,
    _equipeSemDuasFolgas: _equipeSemDuasFolgas,
    DUAS_FOLGAS_DESDE: DUAS_FOLGAS_DESDE,
    _horarioEstoque: _horarioEstoque,
    _feriadoDoDia: _feriadoDoDia,
    _primeiroNome: _primeiroNome
  };
})();
