#!/usr/bin/env node
/* Gera public/gn-versao.json no build (roda sozinho como "prebuild" do `npm run build`,
   que é o que o Vercel executa a cada deploy).

   Pra quê: os apps ficam abertos o dia inteiro nas lojas e, sem isso, a versão nova só
   chegava quando alguém fechava e abria o app. O gn-versao-nova.js de cada página lê este
   arquivo de tempos em tempos e compara com o que leu ao abrir.

   Uma "impressão digital" por app: md5 do próprio .html + de cada .js local que ele
   carrega (<script src> e nomes de .js citados no código, como o fichas-seed.js carregado
   sob demanda). Assim um deploy que não mexe no Lojas não faz o Lojas recarregar.

   NUNCA derruba o deploy: qualquer erro aqui só deixa de gerar o arquivo — e sem ele o
   gn-versao-nova.js fica parado, exatamente como os apps eram antes. */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PUB = path.join(__dirname, '..', 'public');
const SAIDA = path.join(PUB, 'gn-versao.json');

function md5(buf) { return crypto.createHash('md5').update(buf).digest('hex'); }

function scriptsLocais(html, existentes) {
  const nomes = new Set();
  // <script src="x.js"> e '...x.js' / "...x.js" citados no código (carga sob demanda).
  const re = /["']([\w./-]+\.js)(?:\?[^"']*)?["']/g;
  let m;
  while ((m = re.exec(html))) {
    const nome = m[1].replace(/^\.?\//, '');
    if (/^https?:/i.test(nome) || nome.includes('..')) continue;
    if (existentes.has(nome)) nomes.add(nome);
  }
  return [...nomes].sort();
}

function gerar(dir) {
  dir = dir || PUB;
  const arquivos = fs.readdirSync(dir);
  const existentes = new Set(arquivos.filter(f => f.endsWith('.js')));
  const apps = {};
  arquivos.filter(f => f.endsWith('.html') && !/^_/.test(f)).sort().forEach(f => {
    const html = fs.readFileSync(path.join(dir, f));
    const partes = [f + ':' + md5(html)];
    scriptsLocais(html.toString('utf8'), existentes).forEach(js => {
      partes.push(js + ':' + md5(fs.readFileSync(path.join(dir, js))));
    });
    apps[f] = md5(partes.join('\n')).slice(0, 16);
  });
  return { gerado_em: new Date().toISOString(), apps };
}

if (require.main === module) {
  try {
    const v = gerar();
    fs.writeFileSync(SAIDA, JSON.stringify(v, null, 1) + '\n');
    console.log('gn-versao.json: ' + Object.keys(v.apps).length + ' apps');
  } catch (e) {
    try { fs.unlinkSync(SAIDA); } catch (_) {}
    console.log('gn-versao.json NÃO gerado (deploy segue sem atualização automática): ' + e.message);
  }
  process.exit(0);
}
module.exports = { gerar, scriptsLocais };
