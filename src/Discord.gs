/** RIO Z – 2023 | Integração com o Discord (webhooks)
 *
 * Tudo que passa por logMov_ é enviado para um canal do Discord, conforme o tipo:
 *   rolagem, depressao -> DISCORD_ROLAGENS  (#rolagens)
 *   narra              -> DISCORD_NARRACAO  (#narração, como "A Voz no Rádio")
 *   secreta            -> DISCORD_SECRETAS  (#rolagens-secretas, só o mestre vê o canal)
 *   sistema, sessao    -> DISCORD_LOG       (#log-do-sistema)
 *   msg, ficha         -> não são enviados
 *
 * As URLs dos webhooks ficam nas Propriedades do script (nunca no código nem no GitHub).
 * O mestre configura pelo Painel do mestre, ou no editor em
 * Configurações do projeto > Propriedades do script.
 * Se um canal não tiver URL, nada é enviado para ele. Erros do Discord nunca travam o jogo.
 */

const DISCORD_ROTAS = { rolagem: 'DISCORD_ROLAGENS', depressao: 'DISCORD_ROLAGENS', narra: 'DISCORD_NARRACAO', secreta: 'DISCORD_SECRETAS', sistema: 'DISCORD_LOG', sessao: 'DISCORD_LOG' };
const DISCORD_COR = { ok: 0x2e8b3e, falha: 0x8a6d3b, crit: 0x8b0000, narra: 0x5a0000, secreta: 0x6a1b9a };

function md_(t) { return String(t == null ? '' : t).replace(/([\\*_~`|>])/g, '\\$1'); }

function discordPost_(prop, body) {
  const url = P.getProperty(prop);
  if (!url) return null;
  body.allowed_mentions = { parse: [] }; // ninguém consegue usar @everyone pelo jogo
  const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true });
  return r.getResponseCode();
}

function discordDados_(det) {
  return (det.d || []).map(x => x >= det.dif ? '**`' + x + '`**' : (x === 1 ? '~~`1`~~' : '`' + x + '`')).join(' ');
}

function discord_(tipo, u, pers, texto, det) {
  const prop = DISCORD_ROTAS[tipo];
  if (!prop || !P.getProperty(prop)) return;
  const quem = md_(pers || u);
  if (tipo === 'narra') return discordPost_(prop, { username: 'A Voz no Rádio', embeds: [{ description: '*' + md_(texto) + '*', color: DISCORD_COR.narra }] });
  if ((tipo === 'rolagem' || tipo === 'depressao' || tipo === 'secreta') && det && det.d) {
    const cor = tipo === 'secreta' ? DISCORD_COR.secreta : (det.crit ? DISCORD_COR.crit : (det.ok ? DISCORD_COR.ok : DISCORD_COR.falha));
    const desc = String(texto).split(' – ')[0];
    return discordPost_(prop, {
      username: 'RIO Z · Dados',
      embeds: [{
        title: (tipo === 'secreta' ? '🤫 ' : '🎲 ') + quem + ': ' + md_(desc),
        description: discordDados_(det) + '\n**' + md_(det.res) + '** · ' + det.d.length + 'd10 dif ' + det.dif,
        color: cor,
        footer: tipo === 'secreta' ? { text: 'Rolagem secreta do mestre' } : undefined,
        timestamp: new Date().toISOString()
      }]
    });
  }
  return discordPost_(prop, { username: 'RIO Z · Sistema', content: (tipo === 'sessao' ? '🌑 **' + md_(texto) + '**' : md_(texto)).slice(0, 1900) });
}

function discordResumo_(txt) {
  if (!P.getProperty('DISCORD_LOG')) return;
  discordPost_('DISCORD_LOG', { username: 'RIO Z · Sistema', embeds: [{ title: '📓 Resumo da sessão', description: '```\n' + String(txt).replace(/```/g, "'''").slice(0, 3900) + '\n```', color: DISCORD_COR.narra }] });
}

/* Envia uma mensagem de teste para cada canal configurado. Retorna o código HTTP de cada um. */
function discordTeste_() {
  const r = {};
  Object.keys(DISCORD_PROPS).forEach(k => {
    const prop = DISCORD_PROPS[k];
    if (!P.getProperty(prop)) return;
    try { r[k] = discordPost_(prop, { username: 'RIO Z · Sistema', content: '📻 Teste do RIO Z: este canal está conectado (' + prop + ').' }); }
    catch (e) { r[k] = String(e.message || e).slice(0, 80); }
  });
  return r;
}
