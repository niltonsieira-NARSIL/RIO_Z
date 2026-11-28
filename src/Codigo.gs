/** RIO Z – 2023 | Backend (Google Apps Script) */
const P = PropertiesService.getScriptProperties();
const TZ = 'America/Sao_Paulo';
const SHEETS = {
  Usuarios: ['Usuario', 'Hash', 'Salt', 'Papel', 'Criado', 'UltimoAcesso'],
  LogLogin: ['DataHora', 'Usuario', 'Evento', 'Detalhe'],
  LogMovimentacao: ['ID', 'DataHora', 'Usuario', 'Personagem', 'Tipo', 'Texto', 'Detalhe'],
  Fichas: ['FichaId', 'Dono', 'Tipo', 'Nome', 'Dados', 'Bloqueada', 'Atualizada'],
  Mapa: ['Chave', 'Valor']
};

function doGet(e) {
  const tela = e && e.parameter && String(e.parameter.tela || '').replace(/[^\w-]/g, '').slice(0, 40);
  if (tela) { // Tela de Transmissão (PainelMestre.gs): visão dos jogadores, para compartilhar no Discord
    const t = HtmlService.createTemplateFromFile('Transmissao'); t.tela = tela;
    return t.evaluate().setTitle('RIO Z - Transmissão').addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
  return HtmlService.createTemplateFromFile('Index').evaluate().setTitle('RIO Z - 2023')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function incluir_(n) { return HtmlService.createHtmlOutputFromFile(n).getContent(); }

/* ---------- Banco: a planilha é uma propriedade do script (LOG_SS_ID) ---------- */
function verificarPlanilha() { // rode no editor para criar/validar manualmente
  const ss = db_(true);
  return ss.getUrl();
}
function db_(force) {
  const cache = CacheService.getScriptCache();
  let ss = null;
  const id = P.getProperty('LOG_SS_ID');
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    ss = SpreadsheetApp.create('RIO Z 2023 - Banco de Dados');
    P.setProperty('LOG_SS_ID', ss.getId());
    cache.remove('dbok2');
  }
  if (force || !cache.get('dbok2')) {
    Object.keys(SHEETS).forEach(n => {
      let s = ss.getSheetByName(n);
      if (!s) {
        s = ss.insertSheet(n);
        s.getRange(1, 1, 1, SHEETS[n].length).setValues([SHEETS[n]]).setFontWeight('bold').setBackground('#5a0000').setFontColor('#fff');
        s.setFrozenRows(1);
      }
    });
    const d = ss.getSheetByName('Página1') || ss.getSheetByName('Sheet1') || ss.getSheetByName('Planilha1');
    if (d && ss.getSheets().length > 1) ss.deleteSheet(d);
    cache.put('dbok2', '1', 600);
  }
  return ss;
}
function sh_(n) { return db_().getSheetByName(n); }
function agora_() { return Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm:ss'); }
function lock_(fn) { const l = LockService.getScriptLock(); l.waitLock(15000); try { return fn(); } finally { l.releaseLock(); } }

/* ---------- Segurança ---------- */
function hash_(p, salt) {
  let h = salt + p;
  for (let i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt));
  return h;
}
function usuarios_() {
  return sh_('Usuarios').getDataRange().getValues().slice(1).map((r, i) => ({ row: i + 2, u: String(r[0]), h: r[1], s: r[2], r: r[3] }));
}
function criar_(u, p, papel) {
  u = String(u || '').trim();
  if (!/^[\w.\-]{3,20}$/.test(u)) throw new Error('Usuário: 3-20 caracteres (letras, números, . _ -)');
  if (String(p || '').length < 6) throw new Error('Senha com no mínimo 6 caracteres');
  if (usuarios_().some(x => x.u.toLowerCase() === u.toLowerCase())) throw new Error('Usuário já existe');
  const salt = Utilities.getUuid();
  sh_('Usuarios').appendRow([u, hash_(p, salt), salt, papel, agora_(), '']);
}
function logLogin_(u, ev, det) { sh_('LogLogin').appendRow([agora_(), u, ev, det || '']); }
function login_(a) {
  const u = String(a.u || '').trim(), cache = CacheService.getScriptCache(), k = 'f_' + u.toLowerCase();
  if (Number(cache.get(k) || 0) >= 5) throw new Error('Muitas tentativas. Aguarde 5 minutos.');
  const x = usuarios_().find(z => z.u.toLowerCase() === u.toLowerCase());
  if (!x || hash_(String(a.p || ''), x.s) !== x.h) {
    cache.put(k, String(Number(cache.get(k) || 0) + 1), 300);
    logLogin_(u, 'FALHA', '');
    throw new Error('Usuário ou senha inválidos');
  }
  cache.remove(k);
  const t = Utilities.getUuid();
  cache.put('s_' + t, JSON.stringify({ u: x.u, r: x.r }), 21600);
  sh_('Usuarios').getRange(x.row, 6).setValue(agora_());
  logLogin_(x.u, 'LOGIN', x.r);
  return { ok: true, t: t, u: x.u, r: x.r };
}
function auth_(t) {
  const v = t && CacheService.getScriptCache().get('s_' + t);
  if (!v) throw new Error('Sessão expirada. Entre novamente.');
  return JSON.parse(v);
}

/* ---------- Fichas ---------- */
function fichas_() {
  return sh_('Fichas').getDataRange().getValues().slice(1).map((r, i) => ({
    row: i + 2, id: r[0], dono: r[1], tipo: r[2], nome: r[3], dados: r[4], bloq: r[5] === true || r[5] === 'TRUE'
  }));
}
function resumo_(f) { return { id: f.id, dono: f.dono, tipo: f.tipo, nome: f.nome, bloq: f.bloq }; }

/* ---------- Log / chat ---------- */
function logMov_(u, pers, tipo, texto, det) {
  const id = lock_(() => {
    const s = sh_('LogMovimentacao'), id = s.getLastRow();
    s.appendRow([id, agora_(), u, pers || '', tipo, texto, det ? JSON.stringify(det) : '']);
    return id;
  });
  try { discord_(tipo, u, pers, texto, det); } catch (e) { } // Discord.gs: nunca atrapalha o jogo
  return id;
}
function chatDesde_(since, M) {
  const sheet = sh_('LogMovimentacao'), lr = sheet.getLastRow();
  since = Number(since || 0);
  if (lr < 2 || lr - 1 <= since) return [];
  const ini = since ? since + 2 : Math.max(2, lr - 99);
  const v = sheet.getRange(ini, 1, lr - ini + 1, 7).getValues();
  return v.filter(r => M || r[4] !== 'secreta').map(r => ({
    id: r[0], hora: String(r[1]).slice(11, 19), u: r[2], p: r[3], tipo: r[4], txt: r[5],
    det: r[6] ? JSON.parse(r[6]) : null
  }));
}
function ping_(u) {
  const c = CacheService.getScriptCache();
  let o = {}; try { o = JSON.parse(c.get('online') || '{}'); } catch (e) { }
  const n = Date.now(); o[u] = n;
  Object.keys(o).forEach(k => { if (n - o[k] > 30000) delete o[k]; });
  c.put('online', JSON.stringify(o), 120);
  return Object.keys(o);
}

/* ---------- API única ---------- */
function api(act, t, a) {
  a = a || {};
  try {
    if (act === 'status') return { ok: true, vazio: usuarios_().length === 0 };
    if (act === 'login') return login_(a);
    if (act === 'tela') return tela_(t, a);
    if (act === 'setup') {
      if (usuarios_().length) throw new Error('Já configurado');
      criar_(a.u, a.p, 'mestre');
      return login_(a);
    }
    const s = auth_(t), M = s.r === 'mestre';
    const soMestre = () => { if (!M) throw new Error('Apenas o mestre'); };
    switch (act) {
      case 'logout':
        CacheService.getScriptCache().remove('s_' + t); logLogin_(s.u, 'LOGOUT'); return { ok: true };
      case 'senha': {
        const x = usuarios_().find(z => z.u === s.u);
        if (hash_(String(a.atual || ''), x.s) !== x.h) throw new Error('Senha atual incorreta');
        if (String(a.nova || '').length < 6) throw new Error('Nova senha com no mínimo 6 caracteres');
        const salt = Utilities.getUuid();
        sh_('Usuarios').getRange(x.row, 2, 1, 2).setValues([[hash_(a.nova, salt), salt]]);
        logLogin_(s.u, 'SENHA_ALTERADA'); return { ok: true };
      }
      case 'ping': return { ok: true, online: ping_(s.u), aberta: P.getProperty('ROLL_OPEN') === '1', tela: M ? telaOn_() : undefined };
      case 'chat': return { ok: true, msgs: chatDesde_(a.since, M) };
      case 'msg':
        logMov_(s.u, a.pers, (M && a.narra ? 'narra' : 'msg'), String(a.txt || '').slice(0, 500), { fid: String(a.fid || '').slice(0, 12) }); return { ok: true };
      case 'liberar':
        soMestre(); P.setProperty('ROLL_OPEN', a.v ? '1' : '0');
        logMov_(s.u, '', 'sistema', a.v ? 'O mestre liberou as rolagens.' : 'Rolagens travadas pelo mestre.'); return { ok: true };
      case 'rolar': {
        if (!M && !a.dep && P.getProperty('ROLL_OPEN') !== '1') throw new Error('O mestre ainda não liberou rolagens.');
        const pool = Math.max(1, Math.min(20, Number(a.pool) | 0)), dif = Math.max(2, Math.min(10, Number(a.dif) | 0));
        const d = []; for (let i = 0; i < pool; i++) d.push(1 + Math.floor(Math.random() * 10));
        const suc = d.filter(x => x >= dif).length, uns = d.filter(x => x === 1).length, liq = suc - uns;
        const res = (suc === 0 && uns > 0) ? 'FALHA CRÍTICA' : (liq <= 0 ? 'FALHA' : liq + (liq > 1 ? ' SUCESSOS' : ' SUCESSO'));
        const desc = String(a.desc || 'Rolagem').slice(0, 80);
        const det = { d: d, dif: dif, res: res, ok: liq > 0, crit: suc === 0 && uns > 0, fid: String(a.fid || '').slice(0, 12) };
        const txt = desc + ' – ' + pool + 'd10 dif ' + dif + ' → ' + res;
        logMov_(s.u, a.pers, (M && a.sec ? 'secreta' : (a.dep ? 'depressao' : 'rolagem')), txt, det);
        if ((+a.bar > 0 || a.gt || +a.drv > 0) && !a.dep) {
          let vmsg = null;
          try {
            lock_(() => {
              const x = mapa_();
              if (+a.drv > 0 && x.vh && (det.crit || (+a.drv === 2 && !det.ok))) { x.vh.d = Math.min(6, (x.vh.d || 0) + 1); vmsg = 'O veículo sofreu dano (' + x.vh.d + '/6)'; }
              if (+a.bar > 0) x.c.bar = Math.min(5, (x.c.bar || 0) + Math.min(2, +a.bar));
              if (a.gt && x.gt) x.gt.res[s.u] = { n: String(a.pers || s.u).slice(0, 30), l: Math.max(0, liq), r: res };
              mapaSalva_(x);
            });
          } catch (e2) { }
          if (vmsg) logMov_(s.u, '', 'sistema', vmsg, null);
        }
        return { ok: true, txt: txt, det: det };
      }
      case 'fichas':
        return { ok: true, fichas: fichas_().filter(f => M || f.dono === s.u).map(f => M ? resumo_(f) : Object.assign(resumo_(f), { dados: semInf_(f).dados })) };
      case 'ficha': {
        const f = fichas_().find(z => z.id === a.id);
        if (!f || (!M && f.dono !== s.u)) throw new Error('Ficha não encontrada');
        return { ok: true, f: Object.assign(resumo_(f), { dados: M ? f.dados : semInf_(f).dados }) };
      }
      case 'salvar': return lock_(() => {
        const all = fichas_(), f = all.find(z => z.id === a.id), nome = String((a.dados && a.dados.nome) || 'Sem nome');
        if (!M && a.dados) { let o = {}; try { o = JSON.parse(f.dados); } catch (e) { } a.dados.fer = o.fer || []; if (o.inf) a.dados.inf = o.inf; else delete a.dados.inf; a.dados.xp = Math.min(Math.max(0, +a.dados.xp || 0), +o.xp || 0); }
        if (a.dados) { if (typeof a.dados.av === 'string' && a.dados.av.length > 20000) a.dados.av = ''; if (Array.isArray(a.dados.img)) a.dados.img = a.dados.img.slice(0, 1).filter(x => /^[\w-]{10,60}$/.test(x)); }
        const json = JSON.stringify(a.dados);
        if (!f) {
          if (!M && all.some(z => z.dono === s.u)) throw new Error('Você já possui uma ficha');
          const id = Utilities.getUuid().slice(0, 8);
          sh_('Fichas').appendRow([id, M && a.npc ? 'NPC' : s.u, M && a.npc ? 'NPC' : 'PJ', nome, json, false, agora_()]);
          logMov_(s.u, nome, 'ficha', 'Ficha criada', null);
          return { ok: true, id: id };
        }
        if (!M && (f.dono !== s.u)) throw new Error('Sem permissão');
        if (!M && f.bloq) throw new Error('Ficha bloqueada pelo mestre');
        sh_('Fichas').getRange(f.row, 4, 1, 4).setValues([[nome, json, f.bloq, agora_()]]);
        if (a.log) logMov_(s.u, nome, 'ficha', 'Ficha salva', null);
        return { ok: true, id: f.id };
      });
      case 'bloquear': return lock_(() => {
        soMestre();
        const sheet = sh_('Fichas');
        fichas_().filter(f => a.id === 'ALL' || f.id === a.id).forEach(f => sheet.getRange(f.row, 6).setValue(!!a.v));
        logMov_(s.u, '', 'sistema', (a.v ? 'Bloqueio' : 'Liberação') + ' de edição: ' + (a.id === 'ALL' ? 'todas as fichas' : a.id));
        return { ok: true };
      });
      case 'avatares': {
        const m = {}, ids = (a.ids || []).slice(0, 40);
        fichas_().forEach(f => { if (ids.indexOf(f.id) >= 0) { try { m[f.id] = JSON.parse(f.dados).av || ''; } catch (e) { m[f.id] = ''; } } });
        return { ok: true, av: m };
      }
      case 'imgUp': {
        const f = fichas_().find(z => z.id === a.fid);
        if (!f || (!M && f.dono !== s.u)) throw new Error('Ficha não encontrada');
        if (!M && f.bloq) throw new Error('Ficha bloqueada pelo mestre');
        const m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(String(a.data || ''));
        if (!m) throw new Error('Imagem inválida');
        if (m[2].length > 2800000) throw new Error('Imagem acima de 2 MB');
        const file = pastaImg_().createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], 'rioz_' + f.id + '_' + Date.now()));
        return { ok: true, id: file.getId() };
      }
      case 'imgGet': case 'imgDel': {
        if (!/^[\w-]{10,60}$/.test(String(a.id || ''))) throw new Error('Imagem inválida');
        const f = fichas_().find(z => String(z.dados).indexOf(a.id) >= 0 && (M || z.dono === s.u));
        if (!f) throw new Error('Imagem não encontrada');
        const file = DriveApp.getFileById(a.id);
        if (act === 'imgDel') { if (!M && f.bloq) throw new Error('Ficha bloqueada'); file.setTrashed(true); return { ok: true }; }
        const b = file.getBlob();
        return { ok: true, data: 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes()) };
      }
      case 'mapa': {
        let e = mapa_();
        if (!M) {
          const t = e.o.find(o => o.t === 'pj' && o.u === s.u);
          if (!t || !t.f) {
            const fi = fichas_().find(z => z.dono === s.u);
            e = lock_(() => {
              const x = mapa_(), t2 = x.o.find(o => o.t === 'pj' && o.u === s.u);
              if (!t2) x.o.push({ id: 'pj_' + s.u, t: 'pj', u: s.u, n: fi ? fi.nome : s.u, f: fi ? fi.id : '', ll: x.c.ll });
              else if (fi) { t2.f = fi.id; t2.n = fi.nome || t2.n; }
              mapaSalva_(x); return x;
            });
          }
        }
        if (a.v === e.v) return { ok: true, same: true };
        return { ok: true, e: M ? e : mapaVis_(e) };
      }
      case 'mapaOp': {
        const e = lock_(() => { const x = mapa_(), d0 = x.c.dia || 1; (a.ops || []).slice(0, 40).forEach(op => mapaOp_(x, op, s)); mapaSalva_(x); x._dd = (x.c.dia || 1) - d0; return x; });
        if (e._dd > 0) infTick_(24 * e._dd);
        delete e._dd; flushLog_();
        return { ok: true, e: M ? e : mapaVis_(e) };
      }
      case 'grupo':
        soMestre();
        return { ok: true, g: fichas_().filter(f => f.tipo === 'PJ').map(f => {
          let d = {}; try { d = JSON.parse(f.dados); } catch (e) { }
          return { id: f.id, dono: f.dono, nome: f.nome, medo: d.medo || 0, dep: d.dep || 0, fer: Math.min(7, (d.fer || []).reduce((t, w) => t + (w.n || 0), 0)), fome: d.fome || 0, sede: d.sede || 0, sono: d.sono || 0, inf: d.inf ? d.inf.h : null, xp: d.xp || 0 };
        }) };
      case 'ajuste': {
        soMestre();
        const msg = lock_(() => {
          const f = fichas_().find(z => z.id === a.id); if (!f) throw new Error('Ficha não encontrada');
          if (['medo', 'dep'].indexOf(a.k) < 0) throw new Error('Campo inválido');
          const d = JSON.parse(f.dados), mx = a.k === 'medo' ? 10 : 5, up = +a.d > 0;
          d[a.k] = Math.max(0, Math.min(mx, (d[a.k] || 0) + (up ? 1 : -1)));
          sh_('Fichas').getRange(f.row, 5).setValue(JSON.stringify(d));
          return (f.nome || f.dono) + ': ' + (a.k === 'medo' ? 'Medo' : 'Depressão') + ' ' + (up ? '+1' : '−1') + ' (agora ' + d[a.k] + ')';
        });
        logMov_(s.u, '', 'sistema', msg, null); return { ok: true };
      }
      case 'xp': {
        soMestre();
        const n = Math.max(-50, Math.min(50, +a.n || 1));
        lock_(() => {
          const sheet = sh_('Fichas');
          fichas_().filter(f => f.tipo === 'PJ' && (a.id === 'ALL' || f.id === a.id)).forEach(f => {
            const d = JSON.parse(f.dados); d.xp = Math.max(0, Math.min(999, (d.xp || 0) + n)); sheet.getRange(f.row, 5).setValue(JSON.stringify(d));
          });
        });
        logMov_(s.u, '', 'sistema', 'XP ' + (n > 0 ? '+' : '') + n + ' para ' + (a.id === 'ALL' ? 'todos os jogadores' : 'um jogador'), null); return { ok: true };
      }
      case 'fichaDel': {
        soMestre();
        const nome = lock_(() => {
          const f = fichas_().find(z => z.id === a.id); if (!f) throw new Error('Ficha não encontrada');
          try { (JSON.parse(f.dados).img || []).forEach(id => { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { } }); } catch (e) { }
          sh_('Fichas').deleteRow(f.row);
          const x = mapa_(); x.o = x.o.filter(o => !(o.t === 'pj' && o.f === f.id)); mapaSalva_(x);
          return f.nome || f.dono;
        });
        logMov_(s.u, '', 'sistema', 'Ficha excluída: ' + nome, null); return { ok: true };
      }
      case 'sessao': soMestre(); logMov_(s.u, '', 'sessao', 'Fim da sessão', null); try { discordResumo_(resumoSessao_(true)); } catch (e) { } return { ok: true };
      case 'resumo': soMestre(); return { ok: true, txt: resumoSessao_() };
      case 'usuarios':
        soMestre(); return { ok: true, us: usuarios_().map(x => ({ u: x.u, r: x.r })) };
      case 'novoUsuario':
        soMestre(); criar_(a.u, a.p, a.r === 'mestre' ? 'mestre' : 'jogador'); logLogin_(s.u, 'USUARIO_CRIADO', a.u); return { ok: true };
      case 'resetSenha': {
        soMestre();
        const x = usuarios_().find(z => z.u === a.u); if (!x) throw new Error('Usuário não existe');
        if (String(a.p || '').length < 6) throw new Error('Senha com no mínimo 6 caracteres');
        const salt = Utilities.getUuid();
        sh_('Usuarios').getRange(x.row, 2, 1, 2).setValues([[hash_(a.p, salt), salt]]);
        logLogin_(s.u, 'SENHA_RESETADA', a.u); return { ok: true };
      }
    }
    const extra = apiPainel_(act, s, a); // PainelMestre.gs
    if (extra) return extra;
    throw new Error('Ação desconhecida');
  } catch (e) { return { ok: false, erro: e.message }; }
}

/* ---------- Imagens (Drive) ---------- */
function pastaImg_() {
  const id = P.getProperty('IMG_FOLDER');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  const f = DriveApp.createFolder('RIO Z - Imagens');
  P.setProperty('IMG_FOLDER', f.getId());
  return f;
}

/* ---------- Mapa ---------- */
const MAPA_PADRAO = { v: 1, c: { ll: [-22.9111, -43.1759], z: 17, luz: 50, trilha: true, trava: false, nome: 'Centro', vk: 0, dia: 1, per: 'dia', cli: 'claro', bar: 0 }, o: [], r: [] };
function mapa_() {
  const s = sh_('Mapa');
  if (s.getLastRow() < 2) s.appendRow(['estado', JSON.stringify(MAPA_PADRAO)]);
  try { return JSON.parse(s.getRange(2, 2).getValue()); } catch (e) { return JSON.parse(JSON.stringify(MAPA_PADRAO)); }
}
function mapaSalva_(e) {
  e.v = (e.v || 0) + 1;
  const j = JSON.stringify(e);
  if (j.length > 45000) throw new Error('Mapa cheio: remova objetos ou escureça áreas reveladas.');
  sh_('Mapa').getRange(2, 1, 1, 2).setValues([['estado', j]]);
}
function dist_(a, b) {
  const R = 6371000, t = Math.PI / 180, dl = (b[0] - a[0]) * t, dg = (b[1] - a[1]) * t;
  const x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * t) * Math.cos(b[0] * t) * Math.sin(dg / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const PER = { dia: 1, entardecer: 0.8, noite: 0.55, madrugada: 0.5 }, CLI = { claro: 1, chuva: 0.85, neblina: 0.6 };
const LOGQ = [];
function luzE_(e) { return Math.max(12, Math.round((e.c.luz || 50) * (PER[e.c.per] || 1) * (CLI[e.c.cli] || 1))); }
function flushLog_() { LOGQ.splice(0).forEach(x => logMov_(x[0], x[1], x[2], x[3], null)); }
function semInf_(f) { try { const d = JSON.parse(f.dados); if (d.inf) { delete d.inf; return Object.assign({}, f, { dados: JSON.stringify(d) }); } } catch (e) { } return f; }
function infTick_(h) {
  lock_(() => {
    const sheet = sh_('Fichas');
    fichas_().filter(f => f.tipo === 'PJ').forEach(f => {
      try { const d = JSON.parse(f.dados); if (d.inf && d.inf.h > 0) { d.inf.h = Math.max(0, d.inf.h - h); sheet.getRange(f.row, 5).setValue(JSON.stringify(d)); } } catch (e) { }
    });
  });
}
function mapaVis_(e) { // visão do jogador: só o que está iluminado e não oculto
  const luz = luzE_(e), toks = e.o.filter(o => o.t === 'pj');
  const lit = ll => e.r.some(c => dist_(ll, c) <= c[2]) || toks.some(t => dist_(ll, t.ll) <= luz);
  return { v: e.v, c: Object.assign({}, e.c, { pre: undefined }), r: e.r, i: e.i, gt: e.gt, vh: e.vh, o: e.o.filter(o => o.t === 'pj' || o.t === 'plano' || (!o.hid && (o.t === 'faccao' ? o.known : lit(o.ll)))) };
}
function mapaOp_(e, op, s) {
  const M = s.r === 'mestre', need = () => { if (!M) throw new Error('Apenas o mestre'); };
  const ll = x => Array.isArray(x) && x.length >= 2 && isFinite(x[0]) && isFinite(x[1]) ? [+(+x[0]).toFixed(6), +(+x[1]).toFixed(6)] : null;
  const rev = c => {
    const p = ll(c); if (!p) return;
    const r = Math.max(10, Math.min(300, +c[2] || 40));
    if (e.r.some(q => dist_(p, q) < 5 && q[2] >= r)) return;
    e.r.push([p[0], p[1], Math.round(r)]); if (e.r.length > 600) e.r.shift();
  };
  switch (op.k) {
    case 'move': {
      const o = e.o.find(x => x.id === op.id), p = ll(op.ll);
      if (!o || !p) throw new Error('Objeto inválido');
      if (!M) { if (!((o.t === 'pj' || o.t === 'plano') && o.u === s.u)) throw new Error('Sem permissão'); if (e.c.trava) throw new Error('O mestre travou o mapa.'); }
      const old = o.ll; o.ll = p;
      if (o.t === 'pj' && e.c.trilha !== false) { // deixa a trilha percorrida (explorado)
        const luz = luzE_(e), n = Math.min(25, Math.max(1, Math.ceil(dist_(old, p) / Math.max(10, luz * 0.6))));
        for (let i = 1; i <= n; i++) rev([old[0] + (p[0] - old[0]) * i / n, old[1] + (p[1] - old[1]) * i / n, luz * 0.8]);
      }
      break;
    }
    case 'add': {
      const o = op.o || {}, p = ll(o.ll); if (!p) throw new Error('Posição inválida');
      if (!M) { if (o.t !== 'plano') throw new Error('Sem permissão'); if (e.o.filter(x => x.t === 'plano' && x.u === s.u).length >= 8) throw new Error('Limite de 8 marcadores de plano'); }
      const n = { id: Utilities.getUuid().slice(0, 6), t: String(o.t || '').slice(0, 10), s: String(o.s || '').slice(0, 14), n: String(o.n || '').slice(0, 40), ll: p };
      if (!M) n.u = s.u; else { ['b', 'rc', 'ob', 'rad'].forEach(k => { if (o[k] != null) n[k] = Math.max(0, Math.min(999, +o[k] || 0)); }); n.hid = !!o.hid; n.known = !!o.known; }
      e.o.push(n); break;
    }
    case 'upd': { need(); const o = e.o.find(x => x.id === op.id); if (o) ['n', 'hid', 'known', 'b', 'rc', 'ob', 'rad'].forEach(k => { if (op.p && k in op.p) o[k] = k === 'n' ? String(op.p[k]).slice(0, 40) : op.p[k]; }); break; }
    case 'del': {
      const i = e.o.findIndex(x => x.id === op.id); if (i < 0) break;
      const o = e.o[i]; if (!M && !(o.t === 'plano' && o.u === s.u)) throw new Error('Sem permissão');
      e.o.splice(i, 1); break;
    }
    case 'rev': need(); rev(op.c); break;
    case 'hide': { need(); const p = ll(op.c); if (p) { const r = +op.c[2] || 40; e.r = e.r.filter(q => dist_(p, q) > r); } break; }
    case 'fog': need(); e.r = []; break;
    case 'ini': {
      e.i = e.i || { l: [], a: 0, rd: 1 };
      const id = M ? Utilities.getUuid().slice(0, 6) : 'u_' + s.u;
      const v = 1 + Math.floor(Math.random() * 10) + Math.max(0, Math.min(12, +op.b || 0));
      e.i.l = e.i.l.filter(x => x.id !== id); e.i.l.push({ id: id, n: String(op.n || '?').slice(0, 30), v: v });
      e.i.l.sort((x, y) => y.v - x.v); e.i.l = e.i.l.slice(0, 20); e.i.a = 0; break;
    }
    case 'inext': need(); if (e.i && e.i.l.length) { e.i.a++; if (e.i.a >= e.i.l.length) { e.i.a = 0; e.i.rd++; e.c.bar = Math.max(0, (e.c.bar || 0) - 1); } } break;
    case 'iclr': need(); e.i = { l: [], a: 0, rd: 1 }; break;
    case 'idel': need(); if (e.i) { e.i.l = e.i.l.filter(x => x.id !== op.id); if (e.i.a >= e.i.l.length) e.i.a = 0; } break;
    case 'mus': {
      need();
      const m = op.id ? (/^(playlist|album|track|show|episode|artist)$/.test(op.t) && /^[A-Za-z0-9]{10,30}$/.test(op.id) ? [op.t, op.id] : null) : spot_(op.u);
      if ((op.u || op.id) && !m) throw new Error('Link do Spotify inválido');
      e.c.mu = m ? { n: String(op.n || '').slice(0, 40), t: m[0], id: m[1] } : null; break;
    }
    case 'pre': {
      need(); const m = spot_(op.u); if (!m) throw new Error('Link do Spotify inválido');
      e.c.pre = (e.c.pre || []).concat([{ n: String(op.n || 'Faixa').slice(0, 30), t: m[0], id: m[1] }]).slice(-10); break;
    }
    case 'prd': need(); e.c.pre = (e.c.pre || []).filter((x, i) => i !== +op.i); break;
    case 'bar': need(); e.c.bar = Math.max(0, Math.min(5, +op.v || 0)); break;
    case 'gt': {
      need(); const ok = k => /^\w{0,20}$/.test(String(k || ''));
      e.gt = { n: String(op.n || 'Teste em grupo').slice(0, 50), a: ok(op.a) ? String(op.a || '') : '', h: ok(op.h) ? String(op.h || '') : '', dif: Math.max(2, Math.min(10, +op.dif || 6)), need: Math.max(1, Math.min(30, +op.need || 3)), res: {} };
      LOGQ.push([s.u, '', 'sistema', 'Teste em grupo: ' + e.gt.n + ' (dif ' + e.gt.dif + ', precisam de ' + e.gt.need + ' sucessos). Todos rolam o seu!']); break;
    }
    case 'gtend': {
      need();
      if (e.gt) {
        const r = Object.keys(e.gt.res).map(k => e.gt.res[k]), tot = r.reduce((t, x) => t + x.l, 0);
        LOGQ.push([s.u, '', 'sistema', 'Teste em grupo "' + e.gt.n + '": ' + tot + '/' + e.gt.need + ' sucessos → ' + (tot >= e.gt.need ? 'O GRUPO CONSEGUIU!' : 'o grupo falhou.')]);
        e.gt = null;
      }
      break;
    }
    case 'vh': {
      need(); const p = op.p || {}, v = e.vh = e.vh || { n: 'Carro', t: 'carro', l: 45, c: 45, k: 12, d: 0, v: 5, m: 250 };
      if (p.n != null) v.n = String(p.n).slice(0, 30);
      if (p.t != null) v.t = String(p.t).slice(0, 12);
      [['l', 5, 400], ['k', 1, 60], ['d', 0, 6], ['v', 1, 60], ['m', 0, 5000]].forEach(r => { if (p[r[0]] != null) v[r[0]] = Math.max(r[1], Math.min(r[2], +p[r[0]] || 0)); });
      if (p.c != null) v.c = +p.c || 0;
      v.c = Math.max(0, Math.min(v.l, +(+v.c).toFixed(1))); break;
    }
    case 'vhkm': {
      need(); const v = e.vh; if (!v) break;
      const km = Math.max(0, Math.min(500, +op.km || 0)), c0 = v.c;
      v.c = Math.max(0, +(v.c - km / v.k).toFixed(1));
      LOGQ.push([s.u, '', 'sistema', 'O veículo rodou ' + km + ' km: combustível ' + c0 + ' → ' + v.c + ' L']); break;
    }
    case 'vhab': { need(); const v = e.vh; if (v) v.c = Math.min(v.l, +(v.c + Math.max(0, Math.min(400, +op.l || 0))).toFixed(1)); break; }
    case 'vhdel': need(); e.vh = null; break;
    case 'clr': { need(); const p = ll(op.c), r = +op.c[2] || 60; if (p) e.o = e.o.filter(o => o.t === 'pj' || dist_(p, o.ll) > r); break; }
    case 'cena': {
      need(); const c = op.p || {};
      if (ll(c.ll)) e.c.ll = ll(c.ll);
      if (c.z) e.c.z = Math.max(5, Math.min(19, +c.z));
      if (c.ll || c.z) e.c.vk = (e.c.vk || 0) + 1;
      if (c.luz) e.c.luz = Math.max(15, Math.min(200, +c.luz));
      if ('trilha' in c) e.c.trilha = !!c.trilha;
      if (PER[c.per]) e.c.per = c.per;
      if (CLI[c.cli]) e.c.cli = c.cli;
      if (c.dia) e.c.dia = Math.max(1, Math.min(999, +c.dia));
      if ('trava' in c) e.c.trava = !!c.trava;
      if (c.nome != null) e.c.nome = String(c.nome).slice(0, 40);
      break;
    }
  }
}

function spot_(u) {
  u = String(u || '');
  const m = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|track|show|episode|artist)\/([A-Za-z0-9]{10,30})/.exec(u) || /^spotify:(playlist|album|track|show|episode|artist):([A-Za-z0-9]{10,30})$/.exec(u);
  return m ? [m[1], m[2]] : null;
}

function resumoSessao_(pub) { // pub = true: versão pública (sem rolagens secretas), usada no Discord
  const sh = sh_('LogMovimentacao'), lr = sh.getLastRow();
  if (lr < 2) return 'Sem registros ainda.';
  const v = sh.getRange(2, 1, lr - 1, 7).getValues(), mk = [];
  v.forEach((r, i) => { if (r[4] === 'sessao') mk.push(i); });
  let ini = 0, fim = v.length;
  if (mk.length && mk[mk.length - 1] === v.length - 1) { fim = mk[mk.length - 1]; ini = mk.length > 1 ? mk[mk.length - 2] + 1 : 0; }
  else if (mk.length) ini = mk[mk.length - 1] + 1;
  const rows = v.slice(ini, fim); if (!rows.length) return 'Nenhum registro nesta sessão.';
  const pj = {}, narr = [], crits = [], notas = []; let tot = 0, ok = 0, crit = 0, best = null;
  rows.forEach(r => {
    const tipo = r[4], nome = r[3] || r[2];
    if (pub && tipo === 'secreta') return;
    if (tipo === 'rolagem' || tipo === 'depressao' || tipo === 'secreta') {
      let d = {}; try { d = JSON.parse(r[6]); } catch (e) { }
      const p = pj[nome] = pj[nome] || { n: 0, s: 0, f: 0, c: 0 }; p.n++; tot++;
      if (d.crit) { p.c++; crit++; crits.push(nome + ': ' + String(r[5]).split('–')[0].trim()); }
      else if (d.ok) { p.s++; ok++; const m = /^(\d+)/.exec(d.res || ''), q = m ? +m[1] : 1; if (!best || q > best.q) best = { q: q, t: nome + ' – ' + r[5] }; }
      else p.f++;
    } else if (tipo === 'narra') narr.push(r[5]);
    else if (tipo === 'sistema' && /Medo|Depressão|XP|Teste em grupo/.test(r[5])) notas.push(r[5]);
  });
  let t = 'RESUMO DA SESSÃO (dia ' + (mapa_().c.dia || 1) + ' da campanha)\nPeríodo: ' + rows[0][1] + ' a ' + rows[rows.length - 1][1] + '\n\nRolagens: ' + tot + ' (' + ok + ' sucessos, ' + (tot - ok - crit) + ' falhas, ' + crit + ' falhas críticas)\n';
  Object.keys(pj).forEach(k => { const p = pj[k]; t += '  - ' + k + ': ' + p.n + ' rolagens, ' + p.s + ' sucessos, ' + p.f + ' falhas, ' + p.c + ' críticas\n'; });
  if (best) t += '\nMelhor rolagem: ' + best.t + '\n';
  if (crits.length) t += '\nFalhas críticas:\n' + crits.slice(0, 8).map(x => '  - ' + x).join('\n') + '\n';
  if (narr.length) t += '\nNarrações:\n' + narr.slice(-8).map(x => '  - ' + x).join('\n') + '\n';
  if (notas.length) t += '\nEventos:\n' + notas.slice(-12).map(x => '  - ' + x).join('\n') + '\n';
  return t;
}
