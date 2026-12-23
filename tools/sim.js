// 밸런스·오류 검사: node tools/sim.js [판수]   — AI끼리 모든 종족 짝으로 붙여 승률과 오류를 센다
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ctx = { console, Math, JSON, Object, Array, Set, Map, Number, String, Date };
vm.createContext(ctx);
for (const f of ['cards.js', 'engine.js', 'ai.js']) {
  let src = fs.readFileSync(path.join(root, 'js', f), 'utf8');
  src = src.replace(/^const /gm, 'var ').replace(/^let /gm, 'var ');
  vm.runInContext(src, ctx, { filename: f });
}
const N = +process.argv[2] || 40;
const LV = [process.argv[3] || 'normal', process.argv[4] || 'normal']; // 왼쪽·오른쪽 난이도 (easy|normal|hard)
let leftWins = 0, total = 0;
const races = Object.keys(ctx.RACES);
const wins = {}, games = {}, errs = [], turns = [];
let stalls = 0, draws = 0;
races.forEach(r => { wins[r] = 0; games[r] = 0; });
const table = {};
for (const a of races) for (const b of races) {
  let aw = 0;
  for (let g = 0; g < N; g++) {
    let s;
    try {
      s = ctx.createGame({ name: 'A', race: a }, { name: 'B', race: b });
      let steps = 0;
      while (s.winner == null && steps < 4000) {
        const pi = s.current;
        let act = ctx.aiChoose(s, pi, LV[pi]);
        if (!ctx.applyAction(s, pi, act)) ctx.applyAction(s, pi, { type: 'end' });
        steps++;
      }
      if (s.winner == null) { stalls++; continue; }
      turns.push(s.turn || 0);
      games[a]++; games[b]++;
      if (s.winner === 'draw') { draws++; continue; }
      wins[s.winner === 0 ? a : b]++;
      if (s.winner === 0) aw++;
      total++; if (s.winner === 0) leftWins++;
    } catch (e) {
      const k = a + ' vs ' + b + ': ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ');
      if (errs.length < 12) errs.push(k);
      else errs.count = (errs.count || 12) + 1;
    }
  }
  table[a + '>' + b] = Math.round(aw / N * 100);
}
console.log('종족별 승률(%)');
races.forEach(r => console.log('  ' + r.padEnd(8), games[r] ? (wins[r] / games[r] * 100).toFixed(1) : '-'));
console.log('짝별 (왼쪽이 이긴 %)');
console.log('         ' + races.map(r => r.slice(0, 6).padStart(7)).join(''));
races.forEach(a => console.log('  ' + a.padEnd(7) + races.map(b => String(table[a + '>' + b]).padStart(7)).join('')));
console.log('무승부', draws, '· 안 끝난 판', stalls, '· 평균 턴', (turns.reduce((x, y) => x + y, 0) / (turns.length || 1)).toFixed(1));
console.log('난이도', LV.join(' 대 '), '→ 왼쪽 승률', (leftWins / (total || 1) * 100).toFixed(1) + '%');
console.log('오류', errs.length + (errs.count ? '+' : ''));
errs.forEach(e => console.log('  ' + e));
