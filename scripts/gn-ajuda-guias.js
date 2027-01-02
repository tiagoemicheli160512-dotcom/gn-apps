#!/usr/bin/env node
/* Gera public/ajuda/guia-<app>.js no build (roda no "prebuild", junto do gn-versao.js).

   Pra quê: o guia escrito de cada app mora DENTRO do app (GUIA_SECOES no .html). A Ajuda (gn-ajuda.html)
   mostra o mesmo texto sem cópia à mão: quem corrigir o guia do app corrige a Ajuda junto.
   Tira só o que o próprio app não mostra mais (mesmos filtros do renderGuia de cada um) e o vídeo antigo.

   NUNCA derruba o deploy: app que falhar fica sem o arquivo, e a Ajuda só deixa de mostrar o guia dele. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const PUB = path.join(__dirname, '..', 'public'), FIM = '\n];';
const APPS = {
  inicio: { html: 'gn-home.html', fica: s => !s.roles.includes('gestao') || s.id === 'modos' },
  painel: { html: 'gn-home.html', fica: s => s.roles.includes('gestao') && s.id !== 'modos' },
  caixa: { html: 'gn-caixa.html' }, checklist: { html: 'gn-checklist.html' },
  lojas: { html: 'gn-lojas.html', fica: s => !['vendas', 'contagem', 'relatorio'].includes(s.id) },
  gorjetas: { html: 'gn-comissoes.html', fica: s => s.id !== 'auditoria' },
  pedidos: { html: 'gn-pedidos.html' }, rh: { html: 'gn-rh.html' },
  manutencao: { html: 'gn-manutencao.html', fica: s => s.id !== 'gastos' },
};
function secoes(html) {
  const a = html.indexOf('const GUIA_ROLES'), g = html.indexOf('const GUIA_SECOES = ['), f = html.indexOf(FIM, g);
  if (a < 0 || g < a || f < 0) throw new Error('GUIA_SECOES não encontrado');
  const ctx = {}; vm.createContext(ctx);
  return JSON.parse(vm.runInContext(html.slice(a, f + FIM.length) + '\nJSON.stringify(GUIA_SECOES)', ctx, { timeout: 2000 }));
}
function guia(app, dir) {
  const c = APPS[app], html = fs.readFileSync(path.join(dir || PUB, c.html), 'utf8');
  return secoes(html).filter(c.fica || (() => true)).map(s => ({
    id: s.id, titulo: s.titulo, resumo: s.resumo || '',
    corpo: String(s.corpo || '').replace(/<div class="guia-sub">🎬 Vídeo<\/div>/g, '').replace(/<video[\s\S]*?<\/video>/g, ''),
  }));
}
function gravar(dir) {
  const saida = path.join(dir || PUB, 'ajuda'), feitos = [];
  fs.mkdirSync(saida, { recursive: true });
  Object.keys(APPS).forEach(app => {
    try { fs.writeFileSync(path.join(saida, 'guia-' + app + '.js'), 'gnAjudaGuia(' + JSON.stringify(app) + ',' + JSON.stringify(guia(app, dir)) + ');\n'); feitos.push(app); }
    catch (e) { console.warn('[gn-ajuda-guias] ' + app + ': ' + e.message); }
  });
  return feitos;
}
module.exports = { APPS, guia, gravar };
if (require.main === module) {
  try { console.log('[gn-ajuda-guias] ' + gravar().join(', ')); } catch (e) { console.warn('[gn-ajuda-guias] não gerou:', e.message); }
}
