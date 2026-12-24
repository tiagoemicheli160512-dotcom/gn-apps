/* ── Cartões especiais (Natal, Ano Novo, Mães, Pais, Crianças…) — 24/12/2026 ──────────────────
   Pedido do Tiago: "um cartão igual ao nosso alerta que fica a tela toda vermelha, com a mesma
   funcionalidade, só que de cartões especiais […] quando eu clicar no botão vai aparecer na tela de
   todo mundo quando abrir". Quem monta e envia é o mestre (gn-cartao-painel.js, só na Home).

   Este arquivo é carregado nos 13 apps: o alerta vermelho só existe na Home, e caixa, estoquista e
   garçom não passam por ela.
   - Abre uma vez POR DIA para cada pessoa (véspera e dia), ao abrir o app, ao entrar com a senha ou ao voltar para ele. Nunca no
     meio do uso nem com alguém digitando.
   - Não bloqueia nada: um toque em "Obrigado" fecha. Nunca pede senha: "quem viu" só vai para o
     banco com o crachá que o aparelho já tem; sem ele, fica marcado só neste aparelho.
   - A lista do que está no ar é lida no máximo a cada 5 min (cópia no aparelho). Falhou = sem cartão.
   - Interativo: neve no Natal, fogos no Ano Novo, pétalas e papel picado nas outras; tocar na tela
     solta mais no ponto do toque. Aparelho com "reduzir movimento": só no toque.
   Desenho próprio (sem foto nem imagem de fora): o sertão com o mandacaru, um cenário por data.
   Teste: tests/e2e/e2e_cartao_especial.js. */
(function () {
  'use strict';
  var _ss = document.currentScript && document.currentScript.getAttribute('data-sessao');
  var SESS_KEY = _ss || 'gn_session_v1', TTL = 43200000;
  var CACHE = 'gn_cartoes_v1', VISTOS = 'gn_cartoes_vistos_v1', VALE_MS = 5 * 60000;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // ── Temas. ceu = cores do céu (cima → horizonte); txt/tit = cores do texto; mes/dia = a data.
  var TEMAS = {
    natal: { ef: 'neve', nome: 'Natal', ico: '🎄', ceu: ['#081a33', '#14375a', '#b4512b'], chao: ['#3b1c17', '#20100f'], cacto: '#1f6b4a', tit: '#ffd98a', txt: '#fff6e6',
      titulo: 'Feliz Natal!', msg: 'Obrigado por toda a dedicação de vocês ao longo deste ano. Cada prato servido e cada cliente bem recebido teve a mão de alguém desta equipe.\n\nQue o Natal de vocês e das suas famílias seja de muita paz e muito amor.' },
    anonovo: { ef: 'fogos', nome: 'Ano Novo', ico: '🎆', ceu: ['#0a0d2b', '#231b52', '#7a2f63'], chao: ['#1b1230', '#0d0a1c'], cacto: '#2b5a5c', tit: '#ffe08a', txt: '#fdf5ff',
      titulo: 'Feliz Ano Novo!', msg: 'Obrigado pelo ano que construímos juntos. Nada disso existiria sem o esforço de cada um de vocês.\n\nQue o novo ano traga saúde, paz e muitas conquistas para vocês e suas famílias.' },
    maes: { ef: 'petalas', nome: 'Dia das Mães', ico: '💐', ceu: ['#f7b7a6', '#fbd3bd', '#ffeed6'], chao: ['#b9573a', '#8c3b2b'], cacto: '#2f7d57', tit: '#9b1f45', txt: '#4b1f22',
      titulo: 'Feliz Dia das Mães!', msg: 'Para todas as mães da nossa equipe: obrigado pela força, pelo carinho e pela dedicação, em casa e aqui com a gente.\n\nQue o dia de vocês seja cheio de amor.' },
    pais: { ef: 'confete', nome: 'Dia dos Pais', ico: '👨‍👧', ceu: ['#1f4e5f', '#d98a3d', '#f7cd77'], chao: ['#7a3a1c', '#4a2212'], cacto: '#24583f', tit: '#fff3cf', txt: '#ffffff',
      titulo: 'Feliz Dia dos Pais!', msg: 'Para todos os pais da nossa equipe: obrigado pelo exemplo, pelo trabalho e pelo cuidado de todos os dias.\n\nQue o dia de vocês seja de muita alegria ao lado de quem amam.' },
    criancas: { ef: 'confete', nome: 'Dia das Crianças', ico: '🪁', ceu: ['#2f9fd8', '#7fcdea', '#e6f7f3'], chao: ['#e0a04a', '#b9732d'], cacto: '#2f8f55', tit: '#ffffff', txt: '#07324a',
      titulo: 'Feliz Dia das Crianças!', msg: 'Para os filhos, netos e sobrinhos da nossa equipe, e para a criança que mora em cada um de nós.\n\nQue hoje sobre tempo para brincar e dar muita risada juntos.' },
    pascoa: { ef: 'petalas', nome: 'Páscoa', ico: '🐣', ceu: ['#8fb8e8', '#f6cfd8', '#fff1c9'], chao: ['#7fa552', '#567a36'], cacto: '#2c7a55', tit: '#6b2a6e', txt: '#3a2145',
      titulo: 'Feliz Páscoa!', msg: 'Que a Páscoa renove a esperança e a união de cada um de vocês.\n\nObrigado pela dedicação de sempre. Muita paz para vocês e suas famílias.' },
    mulher: { ef: 'petalas', nome: 'Dia da Mulher', ico: '🌺', ceu: ['#5b2a86', '#c2527f', '#ffc7a8'], chao: ['#6b2740', '#42162a'], cacto: '#2a6b55', tit: '#ffe9c7', txt: '#fff7f4',
      titulo: 'Feliz Dia da Mulher!', msg: 'Para as mulheres que fazem esta casa acontecer todos os dias: obrigado pela força, pela competência e pelo exemplo.\n\nNosso respeito e nossa admiração, hoje e sempre.' },
    trabalhador: { ef: 'confete', nome: 'Dia do Trabalhador', ico: '👏', ceu: ['#0f3d4c', '#e8580a', '#ffc46b'], chao: ['#5a2712', '#33150a'], cacto: '#1f5b43', tit: '#fff0c9', txt: '#ffffff',
      titulo: 'Feliz Dia do Trabalhador!', msg: 'Da cozinha ao salão, do estoque ao caixa: é o trabalho de cada um de vocês que faz esta casa ser grande.\n\nMuito obrigado por tudo.' },
    livre: { ef: 'confete', nome: 'Outra data', ico: '🎉', ceu: ['#0b4f5c', '#1f8a86', '#ffd07a'], chao: ['#8a3f1d', '#5a2611'], cacto: '#1d5e45', tit: '#ffe9ad', txt: '#ffffff',
      titulo: 'Parabéns, equipe!', msg: 'Obrigado pela dedicação de cada um de vocês.' }
  };
  var ASSINATURA = 'Com carinho, Gigante Nordestino';
  function tema(k) { return TEMAS[k] || TEMAS.livre; }

  // ── Desenho (1080 × 1920; o texto fica em cima, a cena embaixo) ─────────────────────────
  function rnd(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }   // sempre o mesmo desenho
  function claro(cor, f) { var n = parseInt(cor.slice(1), 16), c = (cor.charAt(0) === '#' ? [n >> 16, n >> 8 & 255, n & 255] : cor.match(/\d+/g).map(Number)).map(function (v) { return Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)); }); return 'rgb(' + c.join(',') + ')'; }

  // Mandacaru: x,y = pé da planta; e = escala.
  function mandacaru(x, y, e, cor) {
    var d = 'M0 0V-430 M0 -150H-70Q-110 -150 -110 -190V-300 M0 -215H75Q115 -215 115 -255V-385';
    var linhas = 'M-14 -8V-424 M14 -8V-424 M-110 -196V-296 M115 -262V-380 M-22 -150H-68 M22 -215H72';
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + e + ')" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="' + d + '" stroke="' + claro(cor, -.35) + '" stroke-width="78"/><path d="' + d + '" stroke="' + cor + '" stroke-width="64"/>' +
      '<path d="' + linhas + '" stroke="' + claro(cor, .3) + '" stroke-width="5" stroke-dasharray="16 15" opacity=".8"/></g>';
  }
  function flor(x, y, r, cor, miolo) {
    var p = ''; for (var i = 0; i < 8; i++) p += '<ellipse cx="0" cy="' + (-r * .62) + '" rx="' + r * .27 + '" ry="' + r * .55 + '" transform="rotate(' + i * 45 + ')" fill="' + (i % 2 ? cor : claro(cor, .25)) + '"/>';
    return '<g transform="translate(' + x + ' ' + y + ')">' + p + '<circle r="' + r * .26 + '" fill="' + (miolo || '#f6b73c') + '"/></g>';
  }
  function estrelas(n, seed, yMax) {
    var r = rnd(seed), s = '';
    for (var i = 0; i < n; i++) {
      var y = r() * yMax, atras = y > 60 && y < 860;   // atrás do texto: bem apagada
      s += '<circle cx="' + Math.round(r() * 1080) + '" cy="' + Math.round(y) + '" r="' + (1.5 + r() * 3).toFixed(1) + '" fill="#fff" opacity="' + (atras ? .16 : .35 + r() * .6).toFixed(2) + '"/>';
    }
    return s;
  }
  function estrela(x, y, r, cor, pontas) {
    var p = [], n = (pontas || 5) * 2;
    for (var i = 0; i < n; i++) { var a = -Math.PI / 2 + i * 2 * Math.PI / n, q = i % 2 ? r * .42 : r; p.push((x + Math.cos(a) * q).toFixed(1) + ',' + (y + Math.sin(a) * q).toFixed(1)); }
    return '<polygon points="' + p.join(' ') + '" fill="' + cor + '"/>';
  }
  function fogo(x, y, r, cor) {
    var s = '';
    for (var i = 0; i < 16; i++) { var a = i * Math.PI / 8, c = Math.cos(a), n = Math.sin(a);
      s += '<path d="M' + (x + c * r * .3) + ' ' + (y + n * r * .3) + 'L' + (x + c * r * .82) + ' ' + (y + n * r * .82) + '" stroke="' + cor + '" stroke-width="6" stroke-linecap="round"/><circle cx="' + (x + c * r) + '" cy="' + (y + n * r) + '" r="8" fill="' + claro(cor, .4) + '"/>'; }
    return s;
  }
  function sol(x, y, r, cor) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r * 1.5 + '" fill="' + cor + '" opacity=".18"/><circle cx="' + x + '" cy="' + y + '" r="' + r * 1.22 + '" fill="' + cor + '" opacity=".28"/><circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + cor + '"/>'; }
  function casa(x, y, luz) {   // casinha de taipa
    return '<g transform="translate(' + x + ' ' + y + ')"><rect x="-95" y="-110" width="190" height="112" fill="#e9c9a0"/><path d="M-125 -104L-58 -186H58L125 -104Z" fill="#a8452a"/><path d="M-108 -124H108M-92 -145H92M-75 -166H75" stroke="#7d2f1c" stroke-width="5"/>' +
      '<rect x="-22" y="-76" width="44" height="78" fill="#2f6f8f"/><rect x="-78" y="-80" width="36" height="36" fill="' + luz + '"/><rect x="42" y="-80" width="36" height="36" fill="' + luz + '"/></g>';
  }
  function chapeu(x, y, e) {   // chapéu de couro
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + e + ')"><path d="M-135 10Q-120 -78 0 -84Q120 -78 135 10Q70 -20 0 -20Q-70 -20 -135 10Z" fill="#8a4a1f" stroke="#54290f" stroke-width="7" stroke-linejoin="round"/><path d="M-66 -24Q-62 -128 0 -128Q62 -128 66 -24Q0 -44 -66 -24Z" fill="#a65d2a" stroke="#54290f" stroke-width="7" stroke-linejoin="round"/>' +
      estrela(0, -56, 24, '#f4c95d', 5) + '<circle cx="-92" cy="-36" r="9" fill="#f4c95d"/><circle cx="92" cy="-36" r="9" fill="#f4c95d"/></g>';
  }
  function pipa(x, y, e, a, c1, c2) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ') scale(' + e + ')"><path d="M0 130Q50 210 -10 280T10 430" fill="none" stroke="#ffffff" stroke-width="5"/><path d="M0 -130L95 0L0 130L-95 0Z" fill="' + c1 + '"/><path d="M0 -130L95 0H-95Z" fill="' + c2 + '"/><path d="M0 -130V130M-95 0H95" stroke="#fff" stroke-width="5"/>' +
      '<path d="M2 215l-34 -18v36zM2 215l34 -18v36z" fill="' + c1 + '"/><path d="M-4 320l-34 -18v36zM-4 320l34 -18v36z" fill="' + c2 + '"/></g>';
  }
  function bandeirinhas(y, cores) {
    var s = '', q = 14;
    for (var i = 0; i <= q; i++) { var t = i / q, x = t * 1080, yy = y + Math.sin(t * Math.PI) * 70, c = cores[i % cores.length];
      if (i < q) s += '<path d="M' + (x + 10) + ' ' + yy + 'h58v74l-29 -24l-29 24z" fill="' + c + '"/>'; }
    return '<path d="M0 ' + y + 'Q540 ' + (y + 140) + ' 1080 ' + y + '" fill="none" stroke="#fff" stroke-width="4" opacity=".7"/>' + s;
  }
  function presente(x, y, w, h, cor, fita) { return '<g transform="translate(' + x + ' ' + y + ')"><rect x="' + -w / 2 + '" y="' + -h + '" width="' + w + '" height="' + h + '" fill="' + cor + '"/><rect x="-9" y="' + -h + '" width="18" height="' + h + '" fill="' + fita + '"/><path d="M0 ' + -h + 'q-46 -44 -50 -8q4 20 50 8q46 -44 50 -8q-4 20 -50 8" fill="none" stroke="' + fita + '" stroke-width="11"/></g>'; }
  function coracao(x, y, e, cor) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + e + ')" d="M0 38C-62 -6 -44 -52 -14 -44Q-2 -40 0 -26Q2 -40 14 -44C44 -52 62 -6 0 38Z" fill="' + cor + '"/>'; }
  function ovo(x, y, e, cor, f) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + e + ')"><path d="M0 -120C52 -120 74 -46 74 -8C74 36 42 58 0 58S-74 36 -74 -8C-74 -46 -52 -120 0 -120Z" fill="' + cor + '"/><path d="M-70 -34l28 -22l28 22l28 -22l28 22l28 -17" fill="none" stroke="' + f + '" stroke-width="11"/><path d="M-70 14Q-35 34 0 14T70 14" fill="none" stroke="' + f + '" stroke-width="11"/></g>'; }

  function cenaDe(k, ano) {
    var t = tema(k), c = t.cacto, f = '', m = '', y = 1650;
    if (k === 'natal') {
      f = estrelas(90, 7, 1150) + '<g opacity=".9"><path d="M540 1010L556 1090L620 1106L556 1122L540 1240L524 1122L460 1106L524 1090Z" fill="#fff3c4"/></g><circle cx="540" cy="1106" r="105" fill="#ffe08a" opacity=".16"/>' + casa(215, 1600, '#ffd45c');
      var luz = [[-34, -390, '#ff5b4a'], [30, -345, '#ffd45c'], [-30, -300, '#59c3ff'], [32, -250, '#ff5b4a'], [-28, -110, '#ffd45c'], [30, -70, '#59c3ff'], [-110, -300, '#ffd45c'], [-104, -205, '#ff5b4a'], [115, -380, '#59c3ff'], [112, -275, '#ffd45c'], [62, -215, '#ff5b4a'], [-62, -152, '#59c3ff']];
      m = mandacaru(560, y + 20, 1.02, c) + '<g transform="translate(560 ' + (y + 20) + ') scale(1.02)"><path d="M-36 -404Q0 -350 36 -346M-36 -306Q0 -262 36 -250M-34 -120Q0 -74 34 -66" fill="none" stroke="#0c2c22" stroke-width="5"/>' +
        luz.map(function (l) { return '<circle cx="' + l[0] + '" cy="' + l[1] + '" r="24" fill="' + l[2] + '" opacity=".3"/><circle class="gnc-luz" cx="' + l[0] + '" cy="' + l[1] + '" r="13" fill="' + l[2] + '"/>'; }).join('') + '</g>' + estrela(560, 1212, 62, '#ffd45c', 5) +
        presente(410, y + 46, 100, 78, '#c23b2e', '#ffd98a') + presente(725, y + 52, 120, 100, '#e8a33a', '#8c1f1f') + presente(835, y + 60, 76, 60, '#2f7d9b', '#fff3cf') + mandacaru(930, 1580, .45, claro(c, -.2));
    } else if (k === 'anonovo') {
      f = estrelas(80, 11, 1200) + '<g class="gnc-fogo">' + fogo(250, 1010, 130, '#ffcf5c') + '</g><g class="gnc-fogo gnc-f2">' + fogo(820, 960, 160, '#ff7a9c') + '</g><g class="gnc-fogo gnc-f3">' + fogo(530, 1090, 95, '#6fe0e0') + '</g>' +
        '<text x="540" y="1425" text-anchor="middle" font-family="Georgia,\'Times New Roman\',serif" font-weight="bold" font-size="215" fill="#ffe08a" stroke="#7a2f63" stroke-width="10" paint-order="stroke">' + esc(ano) + '</text>';
      m = mandacaru(250, y, .66, c) + mandacaru(850, y + 10, .74, c) + casa(540, 1660, '#ffd45c');
    } else if (k === 'maes') {
      f = sol(540, 1230, 190, '#fff6dc') + '<g opacity=".8">' + coracao(300, 1040, .8, '#e2688a') + coracao(800, 1090, 1.1, '#e2688a') + coracao(660, 1000, .5, '#d1456f') + '</g>';
      m = mandacaru(470, y + 20, 1.05, c) + mandacaru(735, y + 40, .52, claro(c, .12)) + flor(470, 1196, 88, '#ff9fb8') + flor(355, 1328, 66, '#ffffff') + flor(592, 1240, 72, '#ffd1dc') + flor(735, 1440, 52, '#ff9fb8') +
        coracao(655, 1420, .9, '#c9274f') + flor(200, y + 10, 60, '#ffffff') + flor(890, y + 14, 72, '#ffd1dc') + flor(985, y + 40, 48, '#ff9fb8') + flor(105, y + 50, 48, '#ff9fb8');
    } else if (k === 'pais') {
      f = sol(540, 1280, 230, '#ffe9a8');
      m = mandacaru(460, y + 20, 1.05, c) + chapeu(460, 1200, 1.15) + mandacaru(740, y + 40, .55, claro(c, .12)) + chapeu(740, 1452, .62) + casa(150, 1610, '#ffd45c') + mandacaru(985, 1620, .4, claro(c, -.2));
    } else if (k === 'criancas') {
      f = '<g fill="#fff" opacity=".9"><path d="M90 1130q10 -60 70 -50q30 -60 95 -20q70 -10 60 70z"/><path d="M760 1240q10 -50 60 -42q26 -50 80 -16q58 -8 50 58z"/></g><g class="gnc-pipa">' + pipa(270, 1240, .95, -14, '#e23b3b', '#ffd23f') + '</g><g class="gnc-pipa gnc-f2">' + pipa(845, 1050, 1.05, 16, '#7b3fb5', '#ff8a3d') + '</g>';
      m = mandacaru(560, y + 20, .9, c) + '<g transform="translate(560 1285)"><path d="M-62 0L0 -170L62 0Z" fill="#ff8a3d"/><path d="M-44 -48L44 -48M-26 -98L26 -98" stroke="#ffd23f" stroke-width="16"/><circle cy="-174" r="24" fill="#e23b3b"/></g><g fill="#0c3b26"><circle cx="544" cy="1345" r="8"/><circle cx="578" cy="1345" r="8"/></g><path d="M540 1368q21 22 42 0" fill="none" stroke="#0c3b26" stroke-width="7" stroke-linecap="round"/>' +
        '<circle cx="800" cy="' + (y + 20) + '" r="58" fill="#e23b3b"/><path d="M742 ' + (y + 20) + 'q58 -46 116 0q-58 46 -116 0" fill="#fff"/>' + mandacaru(120, 1640, .4, claro(c, -.15));
    } else if (k === 'pascoa') {
      f = sol(540, 1240, 180, '#fff8dd') + '<g fill="#fff" opacity=".8"><path d="M80 1120q10 -60 70 -50q30 -60 95 -20q70 -10 60 70z"/><path d="M780 1060q10 -50 60 -42q26 -50 80 -16q58 -8 50 58z"/></g>';
      m = mandacaru(540, y + 10, .95, c) + flor(540, 1236, 66, '#ffd1dc') + flor(650, 1286, 50, '#ffffff') + ovo(250, y, 1.05, '#e46aa0', '#ffe08a') + ovo(395, y + 34, .78, '#5aa9e6', '#ffffff') + ovo(745, y + 28, .92, '#f2a93b', '#7d3fa0') + ovo(880, y + 10, 1.1, '#7d5bd0', '#ffd1dc');
    } else if (k === 'mulher') {
      f = sol(540, 1250, 200, '#ffe3c2') + estrelas(26, 5, 800);
      m = mandacaru(540, y + 20, 1.05, c) + flor(540, 1192, 96, '#ff6f91') + flor(425, 1330, 72, '#ffd6a5') + flor(662, 1238, 78, '#ffffff') + flor(210, y - 10, 92, '#ff6f91') + flor(330, y + 34, 62, '#ffffff') + flor(780, y + 26, 70, '#ffd6a5') + flor(900, y - 14, 96, '#e05aa8') + flor(90, y + 30, 58, '#ffd6a5');
    } else if (k === 'trabalhador') {
      f = sol(540, 1270, 230, '#ffe6a0');
      m = mandacaru(230, y + 10, .85, c) + mandacaru(880, y, .72, c) + '<g transform="translate(550 1440)"><path d="M-150 170V20Q-240 0 -215 -90Q-190 -165 -105 -140Q-70 -230 0 -230T105 -140Q190 -165 215 -90Q240 0 150 20V170Z" fill="#fff" stroke="#c9b79a" stroke-width="8" stroke-linejoin="round"/><path d="M-150 100H150" stroke="#e8580a" stroke-width="34"/><path d="M-70 10V60M0 -10V60M70 10V60" stroke="#d9cbb3" stroke-width="10" stroke-linecap="round"/></g>';
    } else {
      f = bandeirinhas(1010, ['#e23b3b', '#ffd23f', '#ffffff', '#e8580a', '#7b3fb5']) + sol(540, 1330, 190, '#ffe6a0');
      m = mandacaru(330, y + 10, .95, c) + mandacaru(800, y + 20, .7, c) + casa(570, 1650, '#ffd45c');
    }
    var fundo = '<path d="M0 1560Q200 1470 420 1540T860 1510T1080 1550V1920H0Z" fill="' + claro(t.chao[0], .16) + '"/>';
    var frente = '<path d="M0 1640Q270 1585 560 1640T1080 1625V1920H0Z" fill="url(#gncChao)"/>';
    // Traço de xilogravura no chão, como nas capas de cordel.
    var r = rnd(3), g = ''; for (var i = 0; i < 46; i++) { var x = r() * 1040, yy = 1712 + r() * 195; g += '<path d="M' + x.toFixed(0) + ' ' + yy.toFixed(0) + 'q' + (22 + r() * 24).toFixed(0) + ' -9 ' + (50 + r() * 60).toFixed(0) + ' 0" />'; }
    return '<defs><linearGradient id="gncCeu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + t.ceu[0] + '"/><stop offset=".48" stop-color="' + t.ceu[1] + '"/><stop offset=".86" stop-color="' + t.ceu[2] + '"/></linearGradient><linearGradient id="gncChao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + t.chao[0] + '"/><stop offset="1" stop-color="' + t.chao[1] + '"/></linearGradient></defs>' +
      '<rect width="1080" height="1920" fill="url(#gncCeu)"/>' + f + fundo + frente + '<g fill="none" stroke="' + claro(t.chao[0], .25) + '" stroke-width="6" stroke-linecap="round" opacity=".5">' + g + '</g>' + m;
  }
  function svg(k, ano) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920" width="1080" height="1920" preserveAspectRatio="xMidYMax slice" aria-hidden="true">' + cenaDe(k, ano) + '</svg>'; }

  // ── Cartão na tela ─────────────────────────────────────────────────────────────────────
  var css = '#gn-cartao{position:fixed;inset:0;z-index:2147483200;display:flex;align-items:center;justify-content:center;background:#0b0b14;overscroll-behavior:contain}' +
    '#gn-cartao *{box-sizing:border-box}' +
    '#gn-cartao .gnc-folha{position:relative;width:100%;height:100%;max-width:560px;overflow:hidden;animation:gncEntra .5s ease-out}' +
    '@media(min-width:620px){#gn-cartao .gnc-folha{height:min(100%,980px);border-radius:22px}}' +
    '#gn-cartao svg{position:absolute;inset:0;width:100%;height:100%;display:block}' +
    '#gn-cartao .gnc-txt{position:absolute;left:0;right:0;top:0;bottom:calc(104px + env(safe-area-inset-bottom));padding:calc(5vh + env(safe-area-inset-top)) 26px 0;text-align:center;overflow-y:auto;font-family:Georgia,"Times New Roman",serif}' +
    '#gn-cartao h2{margin:0 0 14px;font-size:clamp(30px,9.4vw,46px);line-height:1.08;font-weight:700;letter-spacing:0;overflow-wrap:anywhere}' +
    '#gn-cartao p{margin:0;font-size:clamp(16px,4.5vw,20px);line-height:1.42;white-space:pre-line;overflow-wrap:anywhere}' +
    '#gn-cartao .gnc-ass{margin-top:14px;font-style:italic;font-weight:700;font-size:clamp(15px,4.2vw,18px)}' +
    '#gn-cartao canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#gn-cartao .gnc-dica{position:absolute;left:0;right:0;bottom:calc(82px + env(safe-area-inset-bottom));text-align:center;color:#fff;font:700 13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;text-shadow:0 1px 4px rgba(0,0,0,.8);pointer-events:none;transition:opacity .4s}' +
    '#gn-cartao .gnc-ok{position:absolute;left:24px;right:24px;bottom:calc(18px + env(safe-area-inset-bottom));min-height:54px;border:none;border-radius:999px;background:#fff;color:#3b1c17;font:800 17px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 5px 0 rgba(0,0,0,.35)}' +
    '#gn-cartao .gnc-ok:active{transform:translateY(4px);box-shadow:0 1px 0 rgba(0,0,0,.35)}' +
    '@keyframes gncEntra{from{opacity:0;transform:scale(.96)}to{opacity:1;transform:none}}' +
    '@keyframes gncPisca{50%{opacity:.35}}@keyframes gncVoa{50%{transform:translate(12px,-22px) rotate(3deg)}}' +
    '@media(prefers-reduced-motion:no-preference){#gn-cartao .gnc-luz{animation:gncPisca 1.6s infinite}#gn-cartao .gnc-luz:nth-of-type(3n){animation-delay:.5s}#gn-cartao .gnc-fogo{display:none}#gn-cartao .gnc-pipa{transform-box:fill-box;transform-origin:center;animation:gncVoa 4s ease-in-out infinite}#gn-cartao .gnc-f2{animation-delay:.7s}}' +
    '@media(prefers-reduced-motion:reduce){#gn-cartao .gnc-folha{animation:none}}';
  function anoDe(c) { var d = String((c && c.ate) || new Date().getFullYear()), a = +d.slice(0, 4); return String(c && c.tema === 'anonovo' && d.slice(5, 7) === '12' ? a + 1 : a); }

  // ── Movimento: um canvas por cima da cena, só enquanto o cartão está aberto ─────────────
  var CORES = ['#ffcf5c', '#ff7a9c', '#6fe0e0', '#ffffff', '#ff8a3d', '#b79bff'];
  function mexer(folha, ef) {
    var cv = document.createElement('canvas'), x = cv.getContext && cv.getContext('2d'); if (!x) return;
    folha.insertBefore(cv, folha.querySelector('.gnc-txt'));
    var calmo = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var P = [], W = 0, H = 0, texto = 0, ult = 0, prox = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), R = Math.random;
    function medir() { var r = folha.getBoundingClientRect(); if (r.width === W && r.height === H) return; W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr;
      var ult1 = folha.querySelector('.gnc-txt').lastElementChild; texto = ult1 ? ult1.getBoundingClientRect().bottom - r.top + 6 : 0; }
    function cor(l) { return l[Math.floor(R() * l.length)]; }
    function solta(px, py, vx, vy) {   // floco, pétala ou papel
      if (P.length > 420) return;
      P.push({ t: ef, x: px, y: py, vx: vx, vy: vy, r: ef === 'neve' ? 1.6 + R() * 3.4 : 4 + R() * 4, a: R() * 6.3, g: (R() - .5) * 4, c: ef === 'neve' ? '#fff' : ef === 'petalas' ? cor(['#ff9fb8', '#ffd1dc', '#ffffff', '#ff6f91']) : cor(CORES), v: 99 });
    }
    function estouro(px, py) {
      if (P.length > 420) return;
      var c = cor(CORES), c2 = cor(CORES), n = 46, f = 95 + R() * 75;
      for (var i = 0; i < n; i++) { var a = i * 6.283 / n, q = f * (i % 3 ? 1 : .55) * (.9 + R() * .2); P.push({ t: 'brasa', x: px, y: py, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: 2.7, c: i % 3 ? c : c2, v: 1.5 + R() * .5, m: 2 }); }
    }
    function toque(px, py) {
      if (ef === 'fogos') { estouro(px, py); return; }
      for (var i = 0; i < 26; i++) { var a = R() * 6.283, q = 40 + R() * 130; solta(px, py, Math.cos(a) * q, Math.sin(a) * q - 40); }
    }
    function quadro(ts) {
      if (!cv.isConnected) return;
      var dt = Math.min((ts - (ult || ts)) / 1000, .05); ult = ts; medir();
      if (!calmo && ts > prox) {
        if (ef === 'fogos') { P.push({ t: 'foguete', x: W * (.12 + R() * .76), y: H * .8, vx: (R() - .5) * 30, vy: -H * .5, alvo: H * (.14 + R() * .42), r: 2.6, c: '#ffe9b0', v: 3 }); prox = ts + 650 + R() * 750; }
        else { solta(R() * W, -10, (R() - .5) * 22, 34 + R() * 46); prox = ts + (ef === 'neve' ? 75 : 190); }
      }
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, H);
      P = P.filter(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.v -= dt;
        if (p.t === 'foguete') { if (p.y <= p.alvo || p.v <= 0) { estouro(p.x, p.y); return false; } }
        else if (p.t === 'brasa') { p.vx *= 1 - 1.3 * dt; p.vy = p.vy * (1 - 1.3 * dt) + 42 * dt; if (p.v <= 0) return false; }
        else { p.a += p.g * dt; p.vx += (Math.sin(ts / 900 + p.r * 9) * 14 - p.vx) * dt; p.vy += (38 + p.r * 9 - p.vy) * dt * .9; if (p.y > H + 12) return false; }
        x.fillStyle = p.c; x.globalAlpha = p.t === 'brasa' ? Math.max(0, Math.min(1, p.v / 1.1)) : p.t === 'foguete' ? .95 : .92;
        if (p.y < texto) x.globalAlpha *= p.t === 'brasa' ? .45 : .22;   // por cima do texto, quase some: tem que dar para ler
        if (p.t === 'petalas' || p.t === 'confete') { x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.beginPath(); if (p.t === 'petalas') x.ellipse(0, 0, p.r, p.r * .55, 0, 0, 6.3); else x.rect(-p.r * .7, -p.r * .4, p.r * 1.4, p.r * .8); x.fill(); x.restore(); }
        else { x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.3); x.fill(); if (p.t === 'brasa' || p.t === 'foguete') { x.strokeStyle = p.c; x.lineWidth = 2; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x - p.vx * .17, p.y - p.vy * .17); x.stroke(); } }
        return true;
      });
      x.globalAlpha = 1; folha._gncPecas = P.length;
      requestAnimationFrame(quadro);
    }
    folha.addEventListener('pointerdown', function (e) {
      if (e.target.closest && e.target.closest('.gnc-ok')) return;
      var r = folha.getBoundingClientRect(); toque(e.clientX - r.left, e.clientY - r.top);
      var d = folha.querySelector('.gnc-dica'); if (d) d.style.opacity = '0';
    });
    medir(); if (!calmo && ef !== 'fogos') for (var i = 0; i < (ef === 'neve' ? 70 : 24); i++) solta(R() * W, R() * H, 0, 34 + R() * 46);
    requestAnimationFrame(quadro);
  }
  var DICA = { neve: 'Toque na tela e faça nevar ❄️', fogos: 'Toque na tela e solte fogos 🎆', petalas: 'Toque na tela 🌸', confete: 'Toque na tela 🎉' };

  // c: {tema,titulo,mensagem,assinatura,ate}. aoFechar roda uma vez.
  function mostrar(c, aoFechar, rotulo) {
    if (!document.getElementById('gn-cartao-css')) { var st = document.createElement('style'); st.id = 'gn-cartao-css'; st.textContent = css; (document.head || document.documentElement).appendChild(st); }
    fechar();
    var t = tema(c.tema), el = document.createElement('div');
    el.id = 'gn-cartao'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', c.titulo || t.nome);
    el.innerHTML = '<div class="gnc-folha">' + svg(c.tema, anoDe(c)) + '<div class="gnc-txt" style="color:' + t.txt + '"><h2 style="color:' + t.tit + '">' + esc(c.titulo) + '</h2><p>' + esc(c.mensagem) + '</p>' +
      (c.assinatura ? '<p class="gnc-ass" style="color:' + t.tit + '">' + esc(c.assinatura) + '</p>' : '') + '</div><div class="gnc-dica">' + DICA[t.ef] + '</div><button type="button" class="gnc-ok">' + esc(rotulo || 'Obrigado! 🧡') + '</button></div>';
    document.body.appendChild(el);
    try { mexer(el.querySelector('.gnc-folha'), t.ef); } catch (e) {}
    el.querySelector('.gnc-ok').onclick = function () { el.remove(); if (aoFechar) aoFechar(); };
  }
  function fechar() { var e = document.getElementById('gn-cartao'); if (e) e.remove(); }

  // ── Quem vê o quê ───────────────────────────────────────────────────────────────────────
  function sessao() {
    try {
      var s = JSON.parse(localStorage.getItem(SESS_KEY) || 'null');
      if (!s || !s.ts || Date.now() - s.ts > TTL) return null;
      var u = s.id ? s : s.user;
      return u && u.id ? { id: u.id, nome: u.nome, loja: u.loja, cargo: u.cargo } : null;
    } catch (e) { return null; }
  }
  function chaveLoja(l) { var i = window.gnLojaPorChave ? window.gnLojaPorChave(l) : null; return String((i && i.userKey) || l || '').toUpperCase(); }
  function ehPraMim(c, s) { var k = chaveLoja(s && s.loja); return !!k && (c.lojas || []).some(function (l) { return chaveLoja(l) === k; }); }
  function hojeBR() { return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); }   // o dia vale em Brasília, como no banco
  function chaveVisto(id) { return id + '@' + hojeBR(); }
  function lerVistos(id) { try { return (JSON.parse(localStorage.getItem(VISTOS) || '{}')[id]) || []; } catch (e) { return []; } }
  function marcarVisto(uid, id) {
    try { var o = JSON.parse(localStorage.getItem(VISTOS) || '{}'); o[uid] = (o[uid] || []).filter(function (x) { return x !== chaveVisto(id); }).concat(chaveVisto(id)).slice(-40); localStorage.setItem(VISTOS, JSON.stringify(o)); } catch (e) {}
  }
  function rpc(fn, corpo) {
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo || {}) })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function noAr() {
    try { var c = JSON.parse(localStorage.getItem(CACHE) || 'null'); if (c && Array.isArray(c.l) && Date.now() - c.ts < VALE_MS && c.ts <= Date.now()) return Promise.resolve(c.l); } catch (e) {}
    return fetch(window.GN_SB_URL + '/rest/v1/rpc/gn_cartoes_ativos', { headers: { apikey: window.GN_SB_KEY, Authorization: 'Bearer ' + window.GN_SB_KEY } })   // GET: só leitura
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (l) { l = Array.isArray(l) ? l : []; try { localStorage.setItem(CACHE, JSON.stringify({ ts: Date.now(), l: l })); } catch (e) {} return l; });
  }
  function ocupado() {   // digitando, ou com a tela de senha / outro cartão aberta
    var a = document.activeElement;
    return document.hidden || !!document.getElementById('gn-cartao') || !!document.getElementById('gn-cracha-senha') || !!(a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable));
  }
  var emCurso = false;
  // Devolve true quando não há mais nada a tentar agora (mostrou, ou não tem cartão).
  async function checar() {
    var s = sessao();
    if (!s || emCurso || ocupado()) return false;
    emCurso = true;
    try {
      var l = (await noAr()).filter(function (c) { return ehPraMim(c, s) && lerVistos(s.id).indexOf(chaveVisto(c.id)) < 0; });
      if (!l.length) return true;
      var tk = window.gnCrachaDe ? window.gnCrachaDe(s.id) : null;
      if (tk) {   // já viu em outro aparelho?
        try { var ja = await rpc('gn_cartoes_meus_vistos', { p_token: tk }); (ja || []).forEach(function (id) { marcarVisto(s.id, id); }); l = l.filter(function (c) { return (ja || []).indexOf(c.id) < 0; }); } catch (e) {}
      }
      if (!l.length) return true;
      if (ocupado()) return false;
      var proximo = function () {
        var c = l.shift(); if (!c) return;
        mostrar(c, function () {
          marcarVisto(s.id, c.id);
          if (tk) rpc('gn_cartao_visto', { p_token: tk, p_id: c.id }).catch(function () {});
          proximo();
        });
      };
      proximo();
      return true;
    } catch (e) { return true; } finally { emCurso = false; }
  }
  // Ao abrir, ao entrar (a sessão aparece depois) e ao voltar para o app. Tenta de novo enquanto a
  // pessoa está digitando a senha; depois que olhou uma vez, para.
  var feitoPara = null;
  function passo() { var s = sessao(); if (!s) { feitoPara = null; return; } if (feitoPara === String(s.id)) return; checar().then(function (f) { if (f) feitoPara = String(s.id); }); }
  function iniciar() {
    setTimeout(passo, 1200); setInterval(passo, 4000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { feitoPara = null; setTimeout(passo, 600); } });
  }
  window.gnCartao = { TEMAS: TEMAS, ASSINATURA: ASSINATURA, tema: tema, svg: svg, mostrar: mostrar, fechar: fechar, ehPraMim: ehPraMim, checar: checar, anoDe: anoDe, limparCopia: function () { try { localStorage.removeItem(CACHE); } catch (e) {} } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
