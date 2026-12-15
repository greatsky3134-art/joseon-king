/* 조선 난세록 베타 화면. 규칙은 engine.js에 있고, 여기서는 보여 주고 입력만 받는다. */
(function () {
  'use strict';
  var E = window.Engine, $ = function (id) { return document.getElementById(id); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 불가 시 무시 */ } }
  };
  var app = { leader: store.get('jn_leader', 'hong'), cleared: store.get('jn_cleared', {}), st: null, mission: null,
    mode: null, swapFrom: null, queued: { ult: false, priv: false, tactic: null }, busy: false, auto: false, speed: 1,
    disp: {}, formSel: null, decks: store.get('jn_decks', {}) };
  var ROWS = ['선봉', '중군', '후위'];
  var PAL = [['s', '검'], ['a', '도끼'], ['p', '창'], ['b', '궁'], ['g', '조총'], ['j', '승자총통'], ['L', '단장'], ['.', '비우기']];

  function deck(lk) {
    var d = app.decks[lk];
    if (!d || d.join('').indexOf('L') < 0) d = E.PRESETS[lk].grid.slice();
    return d;
  }
  function show(id) {
    ['home', 'form', 'battle'].forEach(function (s) { $(s).hidden = s !== id; });
    window.scrollTo(0, 0);
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }

  // ---------- 첫 화면 ----------
  function renderHome() {
    var box = $('leaders'); box.innerHTML = '';
    ['hong', 'lim', 'lee', 'jeong'].forEach(function (k) {
      var L = E.LEADERS[k], b = el('button', 'lead' + (app.leader === k ? ' on' : ''));
      b.type = 'button';
      b.appendChild(el('strong', null, L.name));
      b.appendChild(el('span', 'tag', L.weaponName + ' · ' + E.TRAITS[E.WEAPONS[L.w].trait].name + ' 계열'));
      b.appendChild(el('span', 'small', L.ult.name + ': ' + L.desc));
      b.onclick = function () { app.leader = k; store.set('jn_leader', k); renderHome(); };
      box.appendChild(b);
    });
    var ml = $('missions'); ml.innerHTML = '';
    E.MISSIONS.forEach(function (m) {
      var b = el('button', 'mission'); b.type = 'button';
      var top = el('span', 'mtop');
      top.appendChild(el('strong', null, m.id + '. ' + m.name));
      if (app.cleared[m.id]) top.appendChild(el('span', 'done', '완수'));
      b.appendChild(top);
      b.appendChild(el('span', 'small', m.desc + ' · 적 두목 ' + E.LEADERS[m.leader].name));
      b.onclick = function () { startBattle(m); };
      ml.appendChild(b);
    });
    $('deckName').textContent = E.LEADERS[app.leader].name + '의 편성: ' + traitText(deck(app.leader));
  }
  function countGrid(g) {
    var c = { sword: 0, axe: 0, spear: 0, bow: 0, fire: 0 }, lw = E.WEAPONS[E.LEADERS[app.leader].w].trait;
    g.join('').split('').forEach(function (ch) {
      if (ch === 'L') c[lw]++; else if (E.CHAR[ch]) c[E.WEAPONS[E.CHAR[ch]].trait]++;
    });
    return c;
  }
  function traitText(g) {
    var c = countGrid(g), out = [];
    Object.keys(E.TRAITS).forEach(function (k) {
      if (c[k]) out.push(E.TRAITS[k].name + ' ' + c[k] + (c[k] >= 5 ? '(' + E.TRAITS[k].ult + ')' : ''));
    });
    return out.join(', ');
  }

  // ---------- 편성 화면 ----------
  function renderForm() {
    var g = deck(app.leader), grid = $('formGrid'); grid.innerHTML = '';
    for (var r = 0; r < 3; r++) {
      grid.appendChild(el('div', 'rowlab', ROWS[r]));
      for (var c = 0; c < 5; c++) {
        (function (r, c) {
          var ch = g[r].charAt(c), b = el('button', 'cell ally'); b.type = 'button';
          if (ch === 'L') { b.classList.add('leader', 'w-' + E.LEADERS[app.leader].w); b.appendChild(el('span', 'glyph', '장')); b.appendChild(el('span', 'nm', E.LEADERS[app.leader].name)); }
          else if (ch !== '.') { var w = E.CHAR[ch]; b.classList.add('w-' + w); b.appendChild(el('span', 'glyph', E.WEAPONS[w].glyph)); b.appendChild(el('span', 'nm', E.WEAPONS[w].name)); }
          else b.classList.add('empty');
          if (app.formSel && app.formSel[0] === r && app.formSel[1] === c) b.classList.add('sel');
          b.setAttribute('aria-label', ROWS[r] + ' ' + (c + 1) + '번 칸');
          b.onclick = function () { app.formSel = [r, c]; renderForm(); };
          grid.appendChild(b);
        })(r, c);
      }
    }
    var pal = $('palette'); pal.innerHTML = '';
    PAL.forEach(function (p) {
      var b = el('button', 'pbtn', p[1]); b.type = 'button'; b.disabled = !app.formSel;
      b.onclick = function () { setCell(p[0]); };
      pal.appendChild(b);
    });
    var c2 = countGrid(g), tr = $('formTraits'); tr.innerHTML = '';
    Object.keys(E.TRAITS).forEach(function (k) {
      var chip = el('span', 'chip' + (c2[k] >= 5 ? ' gold' : c2[k] >= 3 ? ' jade' : ''),
        E.TRAITS[k].name + ' ' + c2[k] + (c2[k] >= 5 ? ' · ' + E.TRAITS[k].ult : c2[k] >= 3 ? ' · 강화' : ''));
      tr.appendChild(chip);
    });
    $('formTitle').textContent = E.LEADERS[app.leader].name + ' 편성';
    $('formHint').textContent = app.formSel ? '아래에서 넣을 병종을 고르세요.' : '바꿀 칸을 누르세요. 같은 무기 3명은 강화, 5명은 덱 필살기가 열립니다.';
  }
  function setCell(ch) {
    var g = deck(app.leader).map(function (s) { return s.split(''); }), r = app.formSel[0], c = app.formSel[1];
    if (g[r][c] === 'L' && ch !== 'L') { $('formHint').textContent = '단장은 비울 수 없습니다. 다른 칸에 단장을 놓으면 옮겨집니다.'; return; }
    if (ch === 'L') {
      for (var i = 0; i < 3; i++) for (var j = 0; j < 5; j++) if (g[i][j] === 'L') g[i][j] = g[r][c] === 'L' ? 'L' : g[r][c];
      g[r][c] = 'L';
    } else g[r][c] = ch;
    app.decks[app.leader] = g.map(function (a) { return a.join(''); });
    store.set('jn_decks', app.decks);
    renderForm();
  }

  // ---------- 전투 화면 ----------
  function startBattle(m) {
    app.mission = m;
    app.st = E.newBattle(E.missionCfg(m, deck(app.leader), app.leader));
    app.mode = null; app.swapFrom = null; app.queued = { ult: false, priv: false, tactic: null }; app.busy = false; app.auto = false;
    $('result').hidden = true; $('log').textContent = m.desc;
    syncDisp(); show('battle'); renderBattle();
  }
  function syncDisp() {
    app.disp = {};
    ['A', 'E'].forEach(function (s) { app.st.sides[s].units.forEach(function (u) { app.disp[u.id] = u.hp; }); });
  }
  function cellFor(u, s) {
    var b = el('button', 'cell ' + (s === 'A' ? 'ally' : 'enemy') + ' w-' + u.w); b.type = 'button'; b.dataset.id = u.id;
    if (u.leader) b.classList.add('leader');
    b.appendChild(el('span', 'glyph', u.leader ? '장' : E.WEAPONS[u.w].glyph));
    b.appendChild(el('span', 'nm', u.leader ? u.name : E.WEAPONS[u.w].name));
    var bar = el('span', 'hpbar'), fill = el('span', 'hpfill'); fill.style.width = Math.round(100 * app.disp[u.id] / u.maxHp) + '%';
    bar.appendChild(fill); b.appendChild(bar);
    var tags = [];
    if (u.reload > 0) tags.push('장전'); if (u.stun > 0) tags.push('기절'); if (u.fear > 0) tags.push('공포');
    if (u.guard) tags.push('방어'); if (u.skip) tags.push('교대');
    if (tags.length) b.appendChild(el('span', 'tags', tags.join(' ')));
    if (app.st.sides.A.focus === u.id) b.classList.add('focus');
    b.setAttribute('aria-label', (s === 'A' ? '아군 ' : '적 ') + u.name + ' 체력 ' + app.disp[u.id]);
    return b;
  }
  function drawGrid(id, s, order) {
    var g = $(id); g.innerHTML = '';
    order.forEach(function (r) {
      g.appendChild(el('div', 'rowlab', ROWS[r]));
      for (var c = 0; c < 5; c++) {
        (function (r, c) {
          var us = app.st.sides[s].units, u = null;
          for (var i = 0; i < us.length; i++) if (us[i].r === r && us[i].c === c && app.disp[us[i].id] > 0) u = us[i];
          var b;
          if (u) b = cellFor(u, s); else { b = el('button', 'cell empty ' + (s === 'A' ? 'ally' : 'enemy')); b.type = 'button'; b.setAttribute('aria-label', '빈칸'); }
          if (s === 'A' && app.swapFrom && app.swapFrom[0] === r && app.swapFrom[1] === c) b.classList.add('sel');
          b.onclick = function () { tapCell(s, r, c, u); };
          g.appendChild(b);
        })(r, c);
      }
    });
  }
  function renderBattle() {
    var st = app.st, A = st.sides.A, En = st.sides.E, EL = E.leaderOf(st, 'E');
    $('bName').textContent = app.mission.name;
    $('bTurn').textContent = Math.min(st.turn, st.maxTurn) + ' / ' + st.maxTurn + '턴';
    var rainNow = st.rain.indexOf(st.turn) >= 0, next = st.rain.filter(function (t) { return t > st.turn; })[0];
    $('bWeather').textContent = rainNow ? '비 · 화기 불발' : next ? '맑음 · ' + next + '턴에 비' : '맑음';
    $('eName').textContent = EL ? EL.name + ' · ' + E.LEADERS[En.leaderKey].ult.name : '적';
    $('eGauge').style.width = En.gauge + '%';
    $('eWarn').hidden = !En.announce;
    $('eWarn').textContent = En.announce ? '다음 턴에 ' + E.LEADERS[En.leaderKey].ult.name + '! 방어나 교대로 대비하세요.' : '';
    drawGrid('eGrid', 'E', [2, 1, 0]); drawGrid('aGrid', 'A', [0, 1, 2]);
    $('aName').textContent = E.LEADERS[app.leader].name;
    $('aGauge').style.width = A.gauge + '%';
    var ub = $('btnUlt'); ub.textContent = E.LEADERS[app.leader].ult.name + (app.queued.ult ? ' · 준비됨' : '');
    ub.disabled = app.busy || A.gauge < 100; ub.classList.toggle('armed', app.queued.ult);
    var pb = $('btnPriv'); pb.textContent = A.privUsed ? '사면령 · 사용함' : '사면령' + (app.queued.priv ? ' · 준비됨' : '');
    pb.disabled = app.busy || !E.canRevive(st); pb.classList.toggle('armed', app.queued.priv);
    var dk = $('deckChips'); dk.innerHTML = '';
    Object.keys(A.deck).forEach(function (k) {
      var d = A.deck[k];
      dk.appendChild(el('span', 'chip gold', E.TRAITS[k].ult + ' ' + Math.floor(d.gauge) + '% · ' + (E.DECK.maxUses - d.uses) + '회 남음'));
    });
    if (!Object.keys(A.deck).length) dk.appendChild(el('span', 'chip', '덱 필살기 없음 (같은 무기 5명 필요)'));
    var dots = $('cmdDots'); dots.innerHTML = '';
    for (var i = 0; i < E.RULES.cmdPoints; i++) dots.appendChild(el('span', 'dot' + (i < A.cmd ? ' on' : '')));
    ['focus', 'guard', 'swap'].forEach(function (m) {
      var b = $('m_' + m); b.classList.toggle('on', app.mode === m); b.disabled = app.busy || A.cmd < 1;
    });
    $('cmdHint').textContent = app.mode === 'focus' ? '노릴 적을 누르세요. 궁과 화기가 그 적을 쏘고, 맨 앞에 선 적이면 검잡이 전원이 달려들어 벱니다.'
      : app.mode === 'guard' ? '방어할 아군을 누르세요. 이번 턴 피해가 절반, 공격은 쉽니다.'
      : app.mode === 'swap' ? (app.swapFrom ? '바꿀 상대 칸을 누르세요. 빈칸도 됩니다.' : '옮길 아군 칸을 누르세요. 옮긴 단원은 이번 턴 공격을 쉽니다.')
      : '지시 없이 진행하면 전원이 자기 앞 열의 적을 공격합니다.';
    var tb = $('tactics'); tb.innerHTML = '';
    E.offerTactics(st).forEach(function (T) {
      var b = el('button', 'tbtn' + (app.queued.tactic === T.id ? ' on' : '')); b.type = 'button'; b.disabled = app.busy || !!st.over;
      b.appendChild(el('strong', null, T.name)); b.appendChild(el('span', null, T.desc));
      b.onclick = function () { app.queued.tactic = app.queued.tactic === T.id ? null : T.id; renderBattle(); };
      tb.appendChild(b);
    });
    $('btnGo').textContent = app.queued.tactic ? '턴 진행' : '작전을 고르세요';
    $('btnGo').disabled = app.busy || !!st.over || !app.queued.tactic; $('btnAuto').textContent = app.auto ? '자동 멈춤' : '끝까지 자동';
    $('btnAuto').disabled = !!st.over; $('btnSpeed').textContent = '속도 ×' + app.speed;
  }
  function tapCell(s, r, c, u) {
    if (app.busy || app.st.over) return;
    var ok = false;
    if (app.mode === 'focus' && s === 'E' && u) ok = E.cmdFocus(app.st, u.id);
    else if (app.mode === 'guard' && s === 'A' && u) ok = E.cmdGuard(app.st, u.id);
    else if (app.mode === 'swap' && s === 'A') {
      if (!app.swapFrom) { if (u) app.swapFrom = [r, c]; renderBattle(); return; }
      ok = E.cmdSwap(app.st, app.swapFrom[0], app.swapFrom[1], r, c); app.swapFrom = null;
    } else if (u) { $('log').textContent = describe(u); return; }
    if (ok) app.mode = null;
    renderBattle();
  }
  function describe(u) {
    var t = { sword: '자기 앞 열의 맨 앞 적 1명. 집중 지시를 하면 어느 열이든 맨 앞에 선 적을 골라 벰', axe: '맨 앞 적과 그 양옆',
      spear: '맨 앞 적과 그 뒤 1명. 중군에서는 맨 앞만', bow: '아무 적이나. 지시가 없으면 앞 열',
      gun: '아무 적과 주변. 쏘고 한 턴 장전, 비 오면 불발', sj: '적의 둘째 줄에 최대 피해, 셋째 줄은 못 맞힘',
      tiger: '열의 맨 뒤를 덮침', club: '맨 앞과 양옆, 세 번째마다 기절' }[u.w];
    return u.name + ' (' + app.disp[u.id] + '/' + u.maxHp + '): ' + t;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms / app.speed); }); }
  function cellEl(id) { return document.querySelector('#battle .cell[data-id="' + id + '"]'); }
  function floatText(c, txt, cls) {
    if (!c) return; var f = el('span', 'float ' + (cls || ''), txt); c.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 900);
  }
  async function play(ev) {
    var fast = app.speed >= 4;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i], c;
      if (e.t === 'act') { c = cellEl(e.id); if (c) { c.classList.add('acting'); await sleep(fast ? 40 : 170); c.classList.remove('acting'); } }
      else if (e.t === 'hit') {
        var u = E.byId(app.st, e.id); app.disp[e.id] = e.hp; c = cellEl(e.id);
        if (e.heal) { renderBattle(); await sleep(300); continue; }
        if (c) {
          var f = c.querySelector('.hpfill'); if (f) f.style.width = Math.round(100 * e.hp / u.maxHp) + '%';
          c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit'); floatText(c, '-' + e.dmg);
          if (e.hp <= 0) c.classList.add('dead');
        }
        await sleep(fast ? 15 : 60);
      } else if (e.t === 'note') { floatText(cellEl(e.id), e.text, 'note'); await sleep(fast ? 20 : 120); }
      else if (e.t === 'banner') {
        var b = $('banner'); b.className = 'banner ' + (e.side === 'A' ? 'a' : 'e'); b.textContent = '';
        b.appendChild(el('small', null, e.sub)); b.appendChild(el('strong', null, e.text)); b.hidden = false;
        $('log').textContent = (e.side === 'A' ? '아군 ' : '적 ') + e.sub + ' ' + e.text;
        await sleep(fast ? 250 : 800); b.hidden = true;
      } else if (e.t === 'warn') { $('log').textContent = e.text; }
    }
  }
  async function go(orders) {
    if (app.busy || app.st.over) return;
    app.busy = true; app.mode = null; app.swapFrom = null; renderBattle();
    var ev = E.resolveTurn(app.st, orders);
    await play(ev);
    syncDisp(); app.queued = { ult: false, priv: false, tactic: null }; app.busy = false; renderBattle();
    if (app.st.over) return finish();
    if (app.auto) setTimeout(function () { if (app.auto) go(E.autoOrders(app.st)); }, 150 / app.speed);
  }
  function finish() {
    app.auto = false; var o = app.st.over;
    if (o.win) { app.cleared[app.mission.id] = true; store.set('jn_cleared', app.cleared); }
    $('resTitle').textContent = o.win ? '승리' : '패배';
    $('resTitle').className = o.win ? 'win' : 'lose';
    $('resText').textContent = o.reason + ' · ' + (app.st.turn - 1) + '턴 · 아군 남은 체력 ' + Math.round(E.hpRatio(app.st, 'A') * 100) + '%';
    $('result').hidden = false; renderBattle();
  }

  // ---------- 버튼 연결 ----------
  $('btnForm').onclick = function () { app.formSel = null; renderForm(); show('form'); };
  $('btnFormBack').onclick = function () { renderHome(); show('home'); };
  $('btnPreset').onclick = function () { app.decks[app.leader] = E.PRESETS[app.leader].grid.slice(); store.set('jn_decks', app.decks); app.formSel = null; renderForm(); };
  ['focus', 'guard', 'swap'].forEach(function (m) {
    $('m_' + m).onclick = function () { app.mode = app.mode === m ? null : m; app.swapFrom = null; renderBattle(); };
  });
  $('btnUlt').onclick = function () { app.queued.ult = !app.queued.ult; renderBattle(); };
  $('btnPriv').onclick = function () { app.queued.priv = !app.queued.priv; renderBattle(); };
  $('btnGo').onclick = function () { go({ ult: app.queued.ult, priv: app.queued.priv, tactic: app.queued.tactic }); };
  $('btnAuto').onclick = function () { app.auto = !app.auto; renderBattle(); if (app.auto && !app.busy) go(E.autoOrders(app.st)); };
  $('btnSpeed').onclick = function () { app.speed = app.speed === 1 ? 2 : app.speed === 2 ? 4 : 1; renderBattle(); };
  $('btnQuit').onclick = function () { app.auto = false; renderHome(); show('home'); };
  $('btnRetry').onclick = function () { startBattle(app.mission); };
  $('btnList').onclick = function () { renderHome(); show('home'); };
  renderHome(); show('home');
})();
