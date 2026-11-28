/** RIO Z – 2023 | Painel do mestre e Tela de Transmissão (backend)
 *
 * Tela de Transmissão: uma página separada (Transmissao.html) que o mestre abre numa
 * segunda janela e compartilha no Discord. Ela recebe um link próprio, somente leitura,
 * que mostra apenas o que os jogadores podem ver (mesma filtragem de mapaVis_).
 * Mesmo que o link vaze, ele não permite rolar, mover nada nem ver segredos.
 */

const TELA_TTL = 21600; // 6 horas, o máximo do CacheService

function telaOn_() {
  const t = Number(CacheService.getScriptCache().get('tela_seen') || 0);
  return Date.now() - t < 15000;
}

/* Chamado por api('tela', token, a) sem login: o token é o do link da tela. */
function tela_(t, a) {
  const c = CacheService.getScriptCache();
  if (!t || !/^[\w-]{10,40}$/.test(t) || !c.get('tv_' + t)) throw new Error('O link da Tela de Transmissão expirou. Gere um novo no Painel do mestre.');
  c.put('tela_seen', String(Date.now()), 120);
  const e = mapa_(), r = { ok: true, aberta: P.getProperty('ROLL_OPEN') === '1' };
  if (Number(a.v) !== e.v) r.e = mapaVis_(e);
  r.msgs = chatDesde_(a.since, false).filter(m => m.tipo !== 'ficha');
  if (a.g) {
    const ids = (a.av || []).slice(0, 20), av = {};
    r.g = fichas_().filter(f => f.tipo === 'PJ').map(f => {
      let d = {}; try { d = JSON.parse(f.dados); } catch (x) { }
      if (ids.indexOf(f.id) >= 0) av[f.id] = d.av || '';
      // sem infecção (d.inf): os jogadores não sabem quem foi mordido
      return { id: f.id, dono: f.dono, nome: f.nome, medo: d.medo || 0, dep: d.dep || 0, fer: Math.min(7, (d.fer || []).reduce((s, w) => s + (w.n || 0), 0)) };
    });
    r.av = av;
    let o = {}; try { o = JSON.parse(c.get('online') || '{}'); } catch (x) { }
    r.online = Object.keys(o);
  }
  return r;
}

const DISCORD_PROPS = { ROL: 'DISCORD_ROLAGENS', NAR: 'DISCORD_NARRACAO', SEC: 'DISCORD_SECRETAS', LOG: 'DISCORD_LOG' };
function discordFlags_() {
  const f = {}; Object.keys(DISCORD_PROPS).forEach(k => f[k] = !!P.getProperty(DISCORD_PROPS[k])); return f;
}

/* Ações extras do painel. Retorna null quando a ação não é daqui. */
function apiPainel_(act, s, a) {
  const M = s.r === 'mestre';
  const soMestre = () => { if (!M) throw new Error('Apenas o mestre'); };
  switch (act) {
    case 'telaLink': {
      soMestre();
      const t = Utilities.getUuid().replace(/-/g, '');
      CacheService.getScriptCache().put('tv_' + t, '1', TELA_TTL);
      return { ok: true, url: ScriptApp.getService().getUrl() + '?tela=' + t };
    }
    case 'painel': {
      soMestre();
      let o = {}; try { o = JSON.parse(CacheService.getScriptCache().get('online') || '{}'); } catch (x) { }
      return {
        ok: true, aberta: P.getProperty('ROLL_OPEN') === '1', tela: telaOn_(), discord: discordFlags_(), online: Object.keys(o),
        fichas: fichas_().map(f => {
          let d = {}; try { d = JSON.parse(f.dados); } catch (x) { }
          delete d.av; delete d.img; delete d.bg; // pesados e desnecessários aqui
          return { id: f.id, dono: f.dono, tipo: f.tipo, nome: f.nome, bloq: f.bloq, d: d };
        })
      };
    }
    case 'discordCfg': {
      soMestre();
      const prop = DISCORD_PROPS[a.k]; if (!prop) throw new Error('Canal inválido');
      const url = String(a.url || '').trim();
      if (!url) P.deleteProperty(prop);
      else if (/^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(url)) P.setProperty(prop, url);
      else throw new Error('Isso não parece uma URL de webhook do Discord');
      return { ok: true, discord: discordFlags_() };
    }
    case 'discordTeste': {
      soMestre();
      const r = discordTeste_();
      return { ok: true, r: r, discord: discordFlags_() };
    }
  }
  return null;
}
