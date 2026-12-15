// 자동 지휘로 모든 임무를 돌려 전투 길이와 승패를 확인한다.  실행: node tests/sim.js
var E = require('../src/engine.js');
var bad = 0;
Object.keys(E.PRESETS).forEach(function (lk) {
  var row = [];
  E.MISSIONS.forEach(function (m) {
    var st = E.newBattle(E.missionCfg(m, E.PRESETS[lk].grid, lk));
    var guard = 0;
    while (!st.over && guard++ < 100) { var o = E.autoOrders(st); E.resolveTurn(st, o); }
    if (!st.over) { bad++; row.push('m' + m.id + ':끝나지않음'); return; }
    row.push('m' + m.id + ':' + (st.over.win ? '승' : '패') + (st.turn - 1) + '턴');
  });
  console.log(E.LEADERS[lk].name + ' | ' + row.join(' '));
});
// 같은 입력이면 같은 결과인지 확인
function run() {
  var st = E.newBattle(E.missionCfg(E.MISSIONS[7], E.PRESETS.hong.grid, 'hong'));
  while (!st.over) E.resolveTurn(st, E.autoOrders(st));
  return st.turn + ':' + st.over.win + ':' + Math.round(E.hpRatio(st, 'A') * 1000);
}
if (run() !== run()) { bad++; console.log('결정성 실패'); } else console.log('결정성 확인: 같은 입력이면 같은 결과');
process.exit(bad ? 1 : 0);
