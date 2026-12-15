/* 조선 난세록: 이몽학의 꿈 - 전투 규칙 (베타 0.1)
 * 화면과 분리된 순수 규칙 코드. 무작위를 쓰지 않아 같은 입력이면 같은 결과가 나온다.
 * 좌표: c = 열(세로줄 0~4), r = 행(0 선봉, 1 중군, 2 후위)
 */
(function (root) {
  'use strict';

  // ---------- 수치 표 (균형 조정은 여기서) ----------
  var WEAPONS = {
    sword: { name: '검', glyph: '검', hp: 900, trait: 'sword' },
    axe: { name: '도끼', glyph: '도', hp: 900, trait: 'axe' },
    spear: { name: '창', glyph: '창', hp: 1000, trait: 'spear' },
    bow: { name: '궁', glyph: '궁', hp: 600, trait: 'bow' },
    gun: { name: '조총', glyph: '총', hp: 600, trait: 'fire' },
    sj: { name: '승자총통', glyph: '승', hp: 600, trait: 'fire' },
    tiger: { name: '범', glyph: '범', hp: 1500, trait: 'beast' },
    club: { name: '방망이', glyph: '깨', hp: 1100, trait: 'goblin' }
  };
  var TRAITS = {
    sword: { name: '검', ult: '검무' },
    axe: { name: '도끼', ult: '강격' },
    spear: { name: '창', ult: '장창 돌파' },
    bow: { name: '궁', ult: '난사' },
    fire: { name: '화기', ult: '일제 사격' }
  };
  var DMG = {
    sword: 100, twin: 0.6, joint: 0.6,
    axeMain: 70, axeSide: 45,
    spearFront: 70, spearBehind: 50, spearFromSecond: 80,
    bow: 65,
    gunMain: 100, gunSplash: 20,
    sjRank1: 60, sjRank2: 110, sjSide: 25,
    tiger: 150, clubMain: 90, clubSide: 40,
    coverRanged: 0.7, coverLeader: 0.5, guard: 0.5, fear: 0.8,
    trait3: 1.1, leaderTrait: 1.2,
    comboStunSpear: 1.3, comboFearSword: 0.5
  };
  var DECK = {
    perAttack: 2.5, maxUses: 2, minAlive: 3, need: 5,
    sword: 180, axeMain: 120, axeSide: 30, spear: [80, 60, 40], bow: 45, fire: 65
  };
  // 작전 패: 매 턴 세 장이 주어지고 하나를 고른다
  var TACTICS = [
    { id: 'charge', name: '돌격', desc: '검·도끼·창 피해 1.5배, 대신 받는 피해 1.2배', need: 'melee' },
    { id: 'volley', name: '속사', desc: '궁과 화기 피해 1.7배', need: 'ranged' },
    { id: 'phalanx', name: '방진', desc: '받는 피해 40% 감소, 기세 +15', need: null },
    { id: 'lure', name: '유인', desc: '근접 전원이 맨 앞 적 한 명에게 몰림 (집중 표적 우선)', need: 'melee' },
    { id: 'raid', name: '기습', desc: '검잡이가 자기 열의 맨 뒤 적을 벰', need: 'sword' },
    { id: 'wall', name: '창벽', desc: '창이 맨 앞에 선 열은 적 근접 피해 70% 감소, 창 피해 1.2배', need: 'spear2' },
    { id: 'reload', name: '재장전', desc: '화기 전원 장전 완료, 바로 쏨', need: 'fire2' },
    { id: 'rally', name: '독려', desc: '아군의 공포와 기절 해제, 기세 +25', need: null }
  ];
  var TAC = { charge: 1.5, chargeTaken: 1.2, volley: 1.7, phalanx: 0.6, phalanxGauge: 15, wall: 0.3, wallSpear: 1.2, rallyGauge: 25 };
  var MELEE = { sword: 1, axe: 1, spear: 1, club: 1, tiger: 1 }, RANGED = { bow: 1, gun: 1, sj: 1 };
  var GAUGE = { perTurn: 7, perKill: 8, leaderHit: 3, comeback: 2 };
  var RULES = { maxTurn: 30, cmdPoints: 3, reviveHp: 0.5 };

  var LEADERS = {
    hong: { name: '홍길동', w: 'sword', weaponName: '쌍단도', twin: true, hp: 2400, ult: { name: '분신 난무', type: 'fronts', dmg: 200 },
      desc: '적 열마다 맨 앞 1명씩, 최대 5명에게 큰 피해. 평소에는 쌍단도로 두 번 벰' },
    lim: { name: '임꺽정', w: 'axe', weaponName: '도끼', hp: 2700, ult: { name: '태산 내려찍기', type: 'column', dmg: 230, stun: 1 },
      desc: '자기 앞 열의 적 전부에게 큰 피해, 살아남으면 기절' },
    lee: { name: '이몽학', w: 'sword', weaponName: '조선검', hp: 2500, ult: { name: '민심의 함성', type: 'fronts', dmg: 110, fear: 2, drain: 30 },
      desc: '적 맨 앞줄에 피해와 공포, 적 두목의 기세를 깎음' },
    jeong: { name: '정여립', w: 'bow', weaponName: '활', hp: 2000, ult: { name: '대동계 일제 사격', type: 'volley', dmg: 130 },
      desc: '아군 궁수 한 명마다 화살 한 발, 그때그때 체력이 가장 낮은 적을 맞힘' },
    // 적 두목
    wako: { name: '왜구 두목', w: 'sword', hp: 2200, ult: { name: '일섬', type: 'fronts', dmg: 150 } },
    podo: { name: '포도대장', w: 'spear', hp: 2300, ult: { name: '포박령', type: 'fronts', dmg: 70, stun: 1 } },
    tigerKing: { name: '대호', w: 'tiger', hp: 3600, ult: { name: '포효', type: 'rears', dmg: 110, fear: 2 } },
    goblin: { name: '도깨비 두령', w: 'club', hp: 3200, ult: { name: '도깨비불', type: 'all', dmg: 60, fear: 2 } },
    rival: { name: '산채 두령', w: 'axe', hp: 2600, ult: { name: '태산 내려찍기', type: 'column', dmg: 210, stun: 1 } }
  };
  var CHAR = { s: 'sword', a: 'axe', p: 'spear', b: 'bow', g: 'gun', j: 'sj', t: 'tiger', c: 'club' };

  // ---------- 상태 만들기 ----------
  var uid = 0;
  function makeSide(side, layout, leaderKey, hpScale, atkScale) {
    var S = { side: side, units: [], leaderId: null, gauge: 0, deck: {}, fallen: [], announce: false,
      privUsed: false, focus: null, tactic: null, cmd: RULES.cmdPoints, leaderKey: leaderKey };
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 5; c++) {
        var ch = layout[r].charAt(c);
        if (ch === '.' || ch === ' ') continue;
        var u;
        if (ch === 'L') {
          var L = LEADERS[leaderKey];
          u = mk(side, L.w, Math.round(L.hp * hpScale), atkScale, r, c);
          u.leader = true; u.name = L.name; S.leaderId = u.id;
        } else {
          var w = CHAR[ch];
          u = mk(side, w, Math.round(WEAPONS[w].hp * hpScale), atkScale, r, c);
        }
        S.units.push(u);
      }
    }
    var cnt = traitCounts(S, true);
    for (var k in TRAITS) if (cnt[k] >= DECK.need) S.deck[k] = { gauge: 0, uses: 0 };
    return S;
  }
  function mk(side, w, hp, atk, r, c) {
    return { id: 'u' + (++uid), side: side, w: w, name: WEAPONS[w].name, hp: hp, maxHp: hp, atk: atk,
      r: r, c: c, leader: false, reload: 0, stun: 0, fear: 0, guard: false, skip: false, clubN: 0 };
  }
  function newBattle(cfg) {
    uid = 0;
    var st = { turn: 1, maxTurn: RULES.maxTurn, rain: cfg.rain || [], over: null, name: cfg.name || '',
      sides: {
        A: makeSide('A', cfg.ally, cfg.allyLeader, 1, 1),
        E: makeSide('E', cfg.enemy, cfg.enemyLeader, cfg.hpScale || 1, cfg.atkScale || 1)
      } };
    return st;
  }

  // ---------- 조회 ----------
  function opp(s) { return s === 'A' ? 'E' : 'A'; }
  function alive(st, s) { return st.sides[s].units.filter(function (u) { return u.hp > 0; }); }
  function colUnits(st, s, c) {
    return alive(st, s).filter(function (u) { return u.c === c; }).sort(function (a, b) { return a.r - b.r; });
  }
  function front(st, s, c) { return colUnits(st, s, c)[0] || null; }
  function unitAt(st, s, r, c) {
    var us = st.sides[s].units;
    for (var i = 0; i < us.length; i++) if (us[i].hp > 0 && us[i].r === r && us[i].c === c) return us[i];
    return null;
  }
  function byId(st, id) {
    var all = st.sides.A.units.concat(st.sides.E.units);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function leaderOf(st, s) { return st.sides[s].leaderId ? byId(st, st.sides[s].leaderId) : null; }
  function colOrder(c) {
    var o = [c];
    for (var d = 1; d < 5; d++) { if (c - d >= 0) o.push(c - d); if (c + d <= 4) o.push(c + d); }
    return o;
  }
  function pickCol(st, es, c) {
    var o = colOrder(c);
    for (var i = 0; i < o.length; i++) if (front(st, es, o[i])) return { c: o[i], joint: o[i] !== c };
    return null;
  }
  function traitCounts(S, countAll) {
    var cnt = { sword: 0, axe: 0, spear: 0, bow: 0, fire: 0 };
    S.units.forEach(function (u) {
      if (!countAll && u.hp <= 0) return;
      var t = WEAPONS[u.w].trait; if (cnt[t] !== undefined) cnt[t]++;
    });
    return cnt;
  }
  function mult(st, u) {
    var S = st.sides[u.side];
    var t = WEAPONS[u.w].trait;
    var m = u.atk;
    if (u.fear > 0) m *= DMG.fear;
    if (S.traitFull === undefined) S.traitFull = traitCounts(S, true);
    if (S.traitFull[t] >= 3) m *= DMG.trait3;
    if (S.tactic === 'charge' && MELEE[u.w]) m *= TAC.charge;
    if (S.tactic === 'volley' && RANGED[u.w]) m *= TAC.volley;
    if (S.tactic === 'wall' && u.w === 'spear') m *= TAC.wallSpear;
    return m;
  }
  function aheadCount(st, u) { return colUnits(st, u.side, u.c).indexOf(u); }

  // ---------- 피해 ----------
  function hit(st, att, tgt, raw, ev, o) {
    if (!tgt || tgt.hp <= 0) return false;
    o = o || {};
    var d = raw;
    if (o.ranged && aheadCount(st, tgt) >= 1) d *= tgt.leader ? DMG.coverLeader : DMG.coverRanged;
    if (o.spear && tgt.stun > 0) d *= DMG.comboStunSpear;
    if (o.halfLeader && tgt.leader) d *= 0.5;
    var tac = st.sides[tgt.side].tactic;
    if (tac === 'charge') d *= TAC.chargeTaken;
    if (tac === 'phalanx') d *= TAC.phalanx;
    if (tac === 'wall' && att && MELEE[att.w] && !o.ultHit) {
      var cf = front(st, tgt.side, tgt.c);
      if (cf && cf.w === 'spear') d *= TAC.wall;
    }
    if (tgt.guard) d *= DMG.guard;
    d = Math.max(1, Math.round(d));
    tgt.hp = Math.max(0, tgt.hp - d);
    ev.push({ t: 'hit', id: tgt.id, dmg: d, hp: tgt.hp });
    var TS = st.sides[tgt.side], AS = st.sides[opp(tgt.side)];
    if (tgt.leader) TS.gauge = Math.min(100, TS.gauge + GAUGE.leaderHit);
    if (tgt.hp === 0) {
      TS.fallen.push(tgt.id);
      AS.gauge = Math.min(100, AS.gauge + GAUGE.perKill);
      return true;
    }
    return false;
  }
  function addDeck(st, u) {
    if (u.fear > 0) return;
    var d = st.sides[u.side].deck[WEAPONS[u.w].trait];
    if (d) d.gauge = Math.min(100, d.gauge + DECK.perAttack);
  }
  function sideNeighbors(st, es, t) {
    return [unitAt(st, es, t.r, t.c - 1), unitAt(st, es, t.r, t.c + 1)].filter(Boolean);
  }

  function lureTarget(st, s) {
    var S = st.sides[s], es = opp(s), f = S.focus ? byId(st, S.focus) : null, best = null;
    if (f && f.hp > 0 && front(st, es, f.c) === f) return f;
    for (var c = 0; c < 5; c++) { var x = front(st, es, c); if (x && (!best || x.hp < best.hp)) best = x; }
    return best;
  }
  // ---------- 단원 한 명의 행동 ----------
  function act(st, u, ev, rain) {
    if (u.hp <= 0 || st.over) return;
    if (u.stun > 0) { u.stun = 0; ev.push({ t: 'note', id: u.id, text: '기절' }); return; }
    if (u.guard || u.skip) return;
    var es = opp(u.side), S = st.sides[u.side], m = mult(st, u);
    var ahead = aheadCount(st, u);
    var focus = S.focus ? byId(st, S.focus) : null;
    if (focus && focus.hp <= 0) focus = null;
    var pc = pickCol(st, es, u.c);
    if (!pc) return;
    var t, j = pc.joint ? DMG.joint : 1, list;
    var lure = S.tactic === 'lure' && (u.w === 'sword' || u.w === 'axe' || u.w === 'spear') ? lureTarget(st, u.side) : null;
    if (lure) { pc = { c: lure.c, joint: false }; j = 1; }

    if (u.w === 'sword') {
      if (ahead > 0) return;
      t = front(st, es, pc.c);
      // 검은 표적을 고를 수 있다: 집중 지시한 적이 그 열의 맨 앞이면 어느 열이든 온전한 피해로 벤다
      if (focus && front(st, es, focus.c) === focus) { t = focus; j = 1; pc = { c: focus.c, joint: false }; }
      if (S.tactic === 'raid') { list = colUnits(st, es, pc.c); t = list[list.length - 1]; }
      ev.push({ t: 'act', id: u.id });
      var fear = t.fear > 0;
      if (u.leader && LEADERS[S.leaderKey].twin) {
        hit(st, u, t, DMG.sword * DMG.twin * m * j, ev);
        if (t.hp <= 0) t = front(st, es, pc.c);
        if (t) hit(st, u, t, DMG.sword * DMG.twin * m * j, ev);
      } else hit(st, u, t, DMG.sword * m * j, ev);
      if (fear && t && t.hp > 0) hit(st, u, t, DMG.sword * m * j * DMG.comboFearSword, ev);
    } else if (u.w === 'axe' || u.w === 'club') {
      if (ahead > 0) return;
      t = front(st, es, pc.c);
      var nb = sideNeighbors(st, es, t);
      ev.push({ t: 'act', id: u.id });
      var main = u.w === 'axe' ? DMG.axeMain : DMG.clubMain, sd = u.w === 'axe' ? DMG.axeSide : DMG.clubSide;
      hit(st, u, t, main * m * j, ev);
      nb.forEach(function (n) { hit(st, u, n, sd * m * j, ev); });
      if (u.w === 'club') { u.clubN++; if (u.clubN % 3 === 0 && t.hp > 0) { t.stun = 1; ev.push({ t: 'status', id: t.id }); } }
    } else if (u.w === 'spear') {
      if (ahead > 1) return;
      list = colUnits(st, es, pc.c);
      ev.push({ t: 'act', id: u.id });
      if (ahead === 0) {
        var second = pc.joint ? null : list[1];
        hit(st, u, list[0], DMG.spearFront * m * j, ev, { spear: true });
        if (second) hit(st, u, second, DMG.spearBehind * m, ev, { spear: true });
      } else {
        hit(st, u, list[0], DMG.spearFromSecond * m * j, ev, { spear: true });
      }
    } else if (u.w === 'bow') {
      t = focus || front(st, es, pc.c);
      ev.push({ t: 'act', id: u.id });
      hit(st, u, t, DMG.bow * m, ev, { ranged: true });
    } else if (u.w === 'gun') {
      if (u.reload > 0) { u.reload--; ev.push({ t: 'note', id: u.id, text: '장전' }); return; }
      if (rain) { ev.push({ t: 'note', id: u.id, text: '불발' }); return; }
      t = focus || front(st, es, pc.c);
      var cross = [unitAt(st, es, t.r - 1, t.c), unitAt(st, es, t.r + 1, t.c),
        unitAt(st, es, t.r, t.c - 1), unitAt(st, es, t.r, t.c + 1)].filter(Boolean);
      ev.push({ t: 'act', id: u.id });
      hit(st, u, t, DMG.gunMain * m, ev, { ranged: true });
      cross.forEach(function (n) { hit(st, u, n, DMG.gunSplash * m, ev); });
      u.reload = 1;
    } else if (u.w === 'sj') {
      if (u.reload > 0) { u.reload--; ev.push({ t: 'note', id: u.id, text: '장전' }); return; }
      if (rain) { ev.push({ t: 'note', id: u.id, text: '불발' }); return; }
      list = colUnits(st, es, pc.c);
      t = list[1] || list[0];
      if (focus) { var fi = colUnits(st, es, focus.c).indexOf(focus); if (fi === 0 || fi === 1) t = focus; }
      var rank = colUnits(st, es, t.c).indexOf(t);
      var nb2 = sideNeighbors(st, es, t);
      ev.push({ t: 'act', id: u.id });
      hit(st, u, t, (rank === 1 ? DMG.sjRank2 : DMG.sjRank1) * m, ev, { ranged: true });
      nb2.forEach(function (n) { hit(st, u, n, DMG.sjSide * m, ev); });
      u.reload = 1;
    } else if (u.w === 'tiger') {
      list = colUnits(st, es, pc.c);
      t = list[list.length - 1];
      ev.push({ t: 'act', id: u.id });
      hit(st, u, t, DMG.tiger * m, ev);
    }
    addDeck(st, u);
    checkOver(st);
  }

  // ---------- 덱 필살기 (자동 발동) ----------
  function deckReady(st, s, k, rain) {
    var S = st.sides[s], d = S.deck[k];
    if (!d || d.gauge < 100 || d.uses >= DECK.maxUses) return false;
    if (traitCounts(S, false)[k] < DECK.minAlive) return false;
    if (k === 'fire' && rain) return false;
    return true;
  }
  function fireDeck(st, s, k, ev) {
    var S = st.sides[s], es = opp(s), L = leaderOf(st, s);
    var mm = DMG.trait3 * (L && L.hp > 0 && WEAPONS[L.w].trait === k ? DMG.leaderTrait : 1);
    var mine = alive(st, s).filter(function (u) { return WEAPONS[u.w].trait === k; });
    var atk = mine.length ? mine[0].atk : 1;
    mm *= atk;
    ev.push({ t: 'banner', side: s, text: TRAITS[k].ult, sub: '덱 필살기' });
    var c, f;
    if (k === 'sword') {
      for (c = 0; c < 5; c++) {
        f = front(st, es, c); if (!f) continue;
        if (hit(st, null, f, DECK.sword * mm, ev)) { f = front(st, es, c); if (f) hit(st, null, f, DECK.sword * mm, ev); }
      }
    } else if (k === 'axe') {
      mine.forEach(function (u) {
        var pc = pickCol(st, es, u.c); if (!pc) return;
        var t = front(st, es, pc.c), nb = sideNeighbors(st, es, t);
        hit(st, u, t, DECK.axeMain * mm, ev);
        nb.forEach(function (n) { hit(st, u, n, DECK.axeSide * mm, ev); });
        if (t.hp > 0) { t.stun = 1; ev.push({ t: 'status', id: t.id }); }
      });
    } else if (k === 'spear') {
      mine.forEach(function (u) {
        var pc = pickCol(st, es, u.c); if (!pc) return;
        colUnits(st, es, pc.c).forEach(function (t, i) {
          hit(st, u, t, DECK.spear[Math.min(i, 2)] * mm, ev, { halfLeader: true, spear: true });
        });
      });
    } else if (k === 'bow') {
      alive(st, es).forEach(function (t) { hit(st, null, t, DECK.bow * mm, ev); });
    } else if (k === 'fire') {
      alive(st, es).forEach(function (t) {
        hit(st, null, t, DECK.fire * mm, ev);
        if (t.hp > 0) { t.fear = Math.max(t.fear, 1); ev.push({ t: 'status', id: t.id }); }
      });
      mine.forEach(function (u) { u.reload = 2; });
    }
    S.deck[k].gauge = 0; S.deck[k].uses++;
    checkOver(st);
  }

  // ---------- 단장 필살기 ----------
  function leaderUlt(st, s, ev) {
    var S = st.sides[s], es = opp(s), L = leaderOf(st, s);
    if (!L || L.hp <= 0) return false;
    var ult = LEADERS[S.leaderKey].ult, m = L.atk, c, f, pc;
    ev.push({ t: 'banner', side: s, text: ult.name, sub: L.name });
    function eff(t) {
      hit(st, L, t, ult.dmg * m, ev, { ultHit: true });
      if (t.hp > 0) {
        if (ult.stun) t.stun = 1;
        if (ult.fear) t.fear = Math.max(t.fear, ult.fear);
        if (ult.stun || ult.fear) ev.push({ t: 'status', id: t.id });
      }
    }
    if (ult.type === 'fronts') {
      for (c = 0; c < 5; c++) { f = front(st, es, c); if (f) eff(f); }
    } else if (ult.type === 'column') {
      pc = pickCol(st, es, L.c); if (pc) colUnits(st, es, pc.c).forEach(eff);
    } else if (ult.type === 'all') {
      alive(st, es).forEach(eff);
    } else if (ult.type === 'volley') {
      alive(st, s).filter(function (u) { return u.w === 'bow'; }).forEach(function () {
        var ts = alive(st, es).sort(function (a, b) { return a.hp - b.hp; });
        if (ts.length) hit(st, L, ts[0], ult.dmg * m, ev);
      });
    } else if (ult.type === 'rears') {
      for (c = 0; c < 5; c++) { var l = colUnits(st, es, c); if (l.length) eff(l[l.length - 1]); }
    }
    if (ult.drain) { var ES = st.sides[es]; if (ES.gauge < 100 && !ES.announce) ES.gauge = Math.max(0, ES.gauge - ult.drain); }
    S.gauge = 0;
    checkOver(st);
    return true;
  }

  // ---------- 지시 (통솔) ----------
  function cmdFocus(st, id) {
    var S = st.sides.A, t = byId(st, id);
    if (S.cmd < 1 || !t || t.side !== 'E' || t.hp <= 0) return false;
    if (S.focus === id) return false;
    S.focus = id; S.cmd--; return true;
  }
  function cmdGuard(st, id) {
    var S = st.sides.A, u = byId(st, id);
    if (S.cmd < 1 || !u || u.side !== 'A' || u.hp <= 0 || u.guard || u.skip) return false;
    u.guard = true; S.cmd--; return true;
  }
  function cmdSwap(st, r1, c1, r2, c2) {
    var S = st.sides.A;
    if (S.cmd < 1 || (r1 === r2 && c1 === c2)) return false;
    var a = unitAt(st, 'A', r1, c1), b = unitAt(st, 'A', r2, c2);
    if (!a && !b) return false;
    if ((a && (a.guard || a.skip)) || (b && (b.guard || b.skip))) return false;
    if (a) { a.r = r2; a.c = c2; a.skip = true; }
    if (b) { b.r = r1; b.c = c1; b.skip = true; }
    S.cmd--; return true;
  }
  function canRevive(st) {
    var S = st.sides.A;
    if (S.privUsed) return null;
    for (var i = S.fallen.length - 1; i >= 0; i--) {
      var u = byId(st, S.fallen[i]);
      if (u && !u.leader && u.hp <= 0 && !unitAt(st, 'A', u.r, u.c)) return u;
    }
    return null;
  }

  // ---------- 한 턴 진행 ----------
  function phase(st, s, ev, rain, o) {
    var S = st.sides[s];
    if (s === 'A') {
      S.tactic = o.tactic || null;
      if (S.tactic) {
        var T = tacticById(S.tactic);
        ev.push({ t: 'banner', side: 'A', text: T.name, sub: '작전' });
        if (S.tactic === 'phalanx') S.gauge = Math.min(100, S.gauge + TAC.phalanxGauge);
        if (S.tactic === 'rally') {
          S.gauge = Math.min(100, S.gauge + TAC.rallyGauge);
          alive(st, 'A').forEach(function (u) { u.fear = 0; u.stun = 0; });
        }
        if (S.tactic === 'reload') alive(st, 'A').forEach(function (u) { if (u.w === 'gun' || u.w === 'sj') u.reload = 0; });
      }
      if (o.priv) {
        var rv = canRevive(st);
        if (rv) {
          rv.hp = Math.round(rv.maxHp * RULES.reviveHp); rv.stun = 0; rv.fear = 0; rv.reload = 0;
          S.privUsed = true;
          ev.push({ t: 'banner', side: 'A', text: '사면령', sub: '특권' });
          ev.push({ t: 'hit', id: rv.id, dmg: 0, hp: rv.hp, heal: true });
        }
      }
      if (o.ult && S.gauge >= 100) leaderUlt(st, 'A', ev);
    } else if (S.announce) {
      S.announce = false;
      leaderUlt(st, 'E', ev);
    }
    if (st.over) return;
    for (var k in S.deck) { if (!st.over && deckReady(st, s, k, rain)) fireDeck(st, s, k, ev); }
    var order = alive(st, s).sort(function (a, b) { return a.r - b.r || a.c - b.c; });
    for (var i = 0; i < order.length && !st.over; i++) act(st, order[i], ev, rain);
  }
  function resolveTurn(st, o) {
    o = o || {};
    var ev = [], rain = st.rain.indexOf(st.turn) >= 0;
    if (st.over) return ev;
    phase(st, 'A', ev, rain, o);
    if (!st.over) phase(st, 'E', ev, rain, o);
    // 턴 마무리
    ['A', 'E'].forEach(function (s) {
      var S = st.sides[s];
      S.units.forEach(function (u) { if (u.fear > 0) u.fear--; u.guard = false; u.skip = false; });
      var diff = alive(st, opp(s)).length - alive(st, s).length;
      var g = GAUGE.perTurn + (diff > 0 ? GAUGE.comeback * Math.floor(diff / 3) : 0);
      S.gauge = Math.min(100, S.gauge + g);
      S.focus = null; S.cmd = RULES.cmdPoints; S.tactic = null;
    });
    var E = st.sides.E, EL = leaderOf(st, 'E');
    if (!st.over && E.gauge >= 100 && EL && EL.hp > 0 && !E.announce) {
      E.announce = true;
      ev.push({ t: 'warn', text: EL.name + '의 ' + LEADERS[E.leaderKey].ult.name + ' 예고' });
    }
    st.turn++;
    if (!st.over && st.turn > st.maxTurn) {
      var a = hpRatio(st, 'A'), e = hpRatio(st, 'E');
      st.over = { win: a > e, reason: '턴 제한: 남은 체력 ' + Math.round(a * 100) + '% 대 ' + Math.round(e * 100) + '%' };
    }
    ev.push({ t: 'end' });
    return ev;
  }
  function hpRatio(st, s) {
    var cur = 0, max = 0;
    st.sides[s].units.forEach(function (u) { cur += u.hp; max += u.maxHp; });
    return max ? cur / max : 0;
  }
  function checkOver(st) {
    if (st.over) return;
    var AL = leaderOf(st, 'A'), EL = leaderOf(st, 'E');
    if ((AL && AL.hp <= 0) || alive(st, 'A').length === 0) {
      st.over = { win: false, reason: AL && AL.hp <= 0 ? '단장이 쓰러졌습니다' : '아군 전멸' };
    } else if ((EL && EL.hp <= 0) || alive(st, 'E').length === 0) {
      st.over = { win: true, reason: EL && EL.hp <= 0 ? EL.name + ' 격파' : '적 전멸' };
    }
  }

  // ---------- 작전 패 ----------
  function tacticById(id) { for (var i = 0; i < TACTICS.length; i++) if (TACTICS[i].id === id) return TACTICS[i]; return null; }
  function offerTactics(st) {
    var us = alive(st, 'A'), n = { melee: 0, ranged: 0, sword: 0, spear: 0, fire: 0 };
    us.forEach(function (u) {
      if (u.w === 'sword' || u.w === 'axe' || u.w === 'spear') n.melee++;
      if (RANGED[u.w]) n.ranged++;
      if (u.w === 'sword') n.sword++; if (u.w === 'spear') n.spear++; if (u.w === 'gun' || u.w === 'sj') n.fire++;
    });
    var pool = TACTICS.filter(function (T) {
      return !T.need || (T.need === 'melee' && n.melee) || (T.need === 'ranged' && n.ranged) || (T.need === 'sword' && n.sword) ||
        (T.need === 'spear2' && n.spear >= 2) || (T.need === 'fire2' && n.fire >= 2);
    });
    var out = [], start = ((st.turn - 1) * 3) % pool.length;
    for (var k = 0; k < 3 && k < pool.length; k++) out.push(pool[(start + k) % pool.length]);
    return out;
  }
  // ---------- 자동 지휘 (자동 전투와 시험용) ----------
  function autoOrders(st) {
    var S = st.sides.A, L = leaderOf(st, 'A');
    if (st.sides.E.announce && L && L.hp > 0) cmdGuard(st, L.id);
    var es = alive(st, 'E');
    if (es.length) {
      var t = es.slice().sort(function (a, b) { return a.hp - b.hp; })[0];
      cmdFocus(st, t.id);
    }
    var offer = offerTactics(st), ids = offer.map(function (T) { return T.id; });
    var pref = st.sides.E.announce ? ['phalanx', 'wall', 'rally'] : [];
    pref = pref.concat(['charge', 'volley', 'lure', 'reload', 'raid', 'wall', 'rally', 'phalanx']);
    var pick = null;
    for (var i = 0; i < pref.length && !pick; i++) if (ids.indexOf(pref[i]) >= 0) pick = pref[i];
    return { ult: S.gauge >= 100, priv: !!canRevive(st) && st.turn >= 8, tactic: pick };
  }

  // ---------- 임무 ----------
  // 적 배치: 위에서부터 선봉, 중군, 후위. L=두목 s검 a도끼 p창 b궁 g조총 j승자총통 t범 c방망이 .빈칸
  var MISSIONS = [
    { id: 1, name: '동래 바닷가 왜구 소탕', where: '동래', desc: '바닷가에 내린 해적 떼. 검잡이가 많다.',
      enemy: ['sssss', 'sp.ps', '..L..'], leader: 'wako', hp: 0.9, atk: 0.8, rain: [] },
    { id: 2, name: '홍산 장터 포졸 소동', where: '홍산', desc: '창 든 포졸들이 길을 막았다.',
      enemy: ['ppspp', 'sbbbs', '..L..'], leader: 'podo', hp: 1.0, atk: 0.85, rain: [] },
    { id: 3, name: '만수산 고갯길 호랑이', where: '홍산 만수산', desc: '범은 격자를 뛰어넘어 후위를 덮친다.',
      enemy: ['t.t.t', '.....', '..L..'], leader: 'tigerKing', hp: 1.4, atk: 0.9, rain: [] },
    { id: 4, name: '임천 포구 왜구 조총대', where: '임천', desc: '조총대가 뒤에서 쏜다. 12턴과 13턴에 비.',
      enemy: ['sspss', 'pgggp', 'g.L.g'], leader: 'wako', hp: 1.15, atk: 0.9, rain: [12, 13] },
    { id: 5, name: '칠갑산 도깨비 소굴', where: '청양 칠갑산', desc: '도깨비 방망이는 세 번째 타격마다 기절시킨다.',
      enemy: ['c.c.c', '.c.c.', '..L..'], leader: 'goblin', hp: 1.4, atk: 0.9, rain: [] },
    { id: 6, name: '정산 관아 곡식 창고', where: '정산', desc: '창벽 뒤에 궁수가 줄지어 섰다.',
      enemy: ['ppppp', 'bbsbb', 'j.L.j'], leader: 'podo', hp: 1.25, atk: 0.95, rain: [] },
    { id: 7, name: '오서산 대호 사냥', where: '홍주 오서산', desc: '대호와 범 무리. 포효는 후위를 노린다.',
      enemy: ['tt.tt', '..t..', '..L..'], leader: 'tigerKing', hp: 1.25, atk: 0.85, rain: [] },
    { id: 8, name: '남포 앞바다 왜구 본대', where: '남포', desc: '승자총통과 조총이 섞인 본대. 8~10턴에 비.',
      enemy: ['saspa', 'pjgjp', 'gbLbg'], leader: 'wako', hp: 1.25, atk: 0.92, rain: [8, 9, 10] },
    { id: 9, name: '대흥 봉수산 산채 두령', where: '대흥 봉수산', desc: '경쟁 도적단. 도끼잡이가 앞줄을 쓸어 온다.',
      enemy: ['aasaa', 'spbps', 'b.L.b'], leader: 'rival', hp: 1.3, atk: 0.95, rain: [] },
    { id: 10, name: '홍주성 앞 결전', where: '홍주', desc: '관군 정예. 모든 병종이 섞여 있다.',
      enemy: ['pspsp', 'aagaa', 'bjLjb'], leader: 'podo', hp: 1.4, atk: 1.0, rain: [15, 16] }
  ];
  var PRESETS = {
    hong: { name: '검 중심 균형', grid: ['sssss', 'pbLbp', 'bggbg'] },
    lim: { name: '도끼 앞줄', grid: ['aaLaa', 'apspa', 'bbgbb'] },
    lee: { name: '검과 화기', grid: ['sspss', 'pbLbp', 'gjgjg'] },
    jeong: { name: '궁수대', grid: ['ppspp', 'sbbbs', 'bbLbb'] }
  };
  function missionCfg(m, allyGrid, allyLeader) {
    return { name: m.name, ally: allyGrid, allyLeader: allyLeader, enemy: m.enemy, enemyLeader: m.leader,
      hpScale: m.hp, atkScale: m.atk, rain: m.rain };
  }

  var API = { WEAPONS: WEAPONS, TRAITS: TRAITS, DMG: DMG, DECK: DECK, GAUGE: GAUGE, RULES: RULES, LEADERS: LEADERS,
    MISSIONS: MISSIONS, PRESETS: PRESETS, CHAR: CHAR,
    TACTICS: TACTICS, offerTactics: offerTactics, newBattle: newBattle, missionCfg: missionCfg, resolveTurn: resolveTurn, autoOrders: autoOrders,
    cmdFocus: cmdFocus, cmdGuard: cmdGuard, cmdSwap: cmdSwap, canRevive: canRevive,
    alive: alive, unitAt: unitAt, byId: byId, leaderOf: leaderOf, traitCounts: traitCounts,
    colUnits: colUnits, hpRatio: hpRatio };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Engine = API;
})(typeof window !== 'undefined' ? window : this);
