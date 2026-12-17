/* ⭐ Avaliações no Google — atalho na Home da loja (17/12/2026).
   Pedido do dono: "buscar as avaliações do Google por loja e colocar no home das lojas".
   Para buscar a nota dentro do app, o Google exige um pagamento único de R$ 170 para ativar a
   conta; o dono escolheu (17/12) "Só o link do Google Maps". Então o quadradinho "Google" em
   "📈 Como a loja está" só ABRE a loja no Google Maps, onde o gerente vê a nota, lê as
   avaliações e responde. Nada é buscado nem guardado; não usa chave nem custa nada.
   O link é o formato público do Google Maps (https://www.google.com/maps/search/?api=1&query=).
   A busca leva o nome e o bairro/shopping de cada loja. Se uma loja abrir a página errada,
   corrija o texto em GN_GOOGLE_BUSCA abaixo. Campo Grande (inativa) não entra.            */
(function () {
  'use strict';
  // userKey da loja → texto da busca no Google Maps.
  var GN_GOOGLE_BUSCA = {
    'BANGU':          'Gigante Nordestino Bangu',
    'CAXIAS':         'Gigante Nordestino Caxias Shopping Duque de Caxias',
    'SÃO GONÇALO':    'Gigante Nordestino São Gonçalo',
    'NORTE SHOPPING': 'Gigante Nordestino Norte Shopping',
    'BOULEVARD':      'Gigante Nordestino Boulevard Vila Isabel',
    'RANCHO':         'Gigante Nordestino Rancho Novo Nova Iguaçu',
    'PEDREIRA':       'Gigante Nordestino Pedreira Nova Iguaçu',
    'NOVA AMERICA':   'Gigante Nordestino Nova América',
    'ITAQUERA':       'Gigante Nordestino Itaquera',
    'GUARULHOS':      'Gigante Nordestino Guarulhos',
    'MAGLIA':         'Maglia Nova Iguaçu',
  };
  function link(loja) {
    var q = GN_GOOGLE_BUSCA[String(loja || '').toUpperCase()];
    return q ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) : '';
  }
  function tileInfo(loja) {
    if (!link(loja)) return null;
    return { k: 'google', rotulo: 'Google', valor: 'Avaliações', detalhe: 'abrir no Google Maps' };
  }
  // Abre fora do app (no celular, o Android oferece o app do Google Maps).
  function abrir(loja) {
    var u = link(loja);
    if (!u) return false;
    // Sem 'noopener' na chamada: com ele o window.open devolve null e não dá para saber se
    // abriu. Corta o vínculo depois. Só se o navegador bloquear a aba nova, abre nesta mesma.
    var w = null;
    try { w = window.open(u, '_blank'); } catch (e) { w = null; }
    if (w) { try { w.opener = null; } catch (e) {} }
    else { try { window.location.href = u; } catch (e) {} }
    return true;
  }
  window.gnGoogleNota = { link: link, tileInfo: tileInfo, abrir: abrir, _busca: GN_GOOGLE_BUSCA };
})();
