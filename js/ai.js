'use strict';
// =====================================================================
//  엉뚱 한마당 - 간단한 연습용 AI
// =====================================================================
function aiValue(m) { return m.atk * 2 + m.hp + (m.taunt ? 2 : 0) + (m.shield ? 2 : 0) + (m.poison ? 3 : 0); }

function aiPickTarget(s, pi, spec, effects, isSpell, excludeUid) {
  const vt = validTargets(s, pi, spec, excludeUid);
  if (!vt.length) return null;
  const e = effects.find(x => x.to === 'target') || {};
  const chars = vt.map(r => ({ r, c: getChar(s, r) }));
  const enemy = chars.filter(x => x.c.pi !== pi);
  const friend = chars.filter(x => x.c.pi === pi);
  const best = list => {
    const ms = list.filter(x => !x.c.hero).sort((a, b) => aiValue(b.c.m) - aiValue(a.c.m));
    return ms.length ? ms[0].r : null;
  };
  switch (e.t) {
    case 'buff': return best(friend);
    case 'heal': {
      // 가장 많이 다친 아군에게 (안 다쳤으면 쓰지 않음)
      const hurt = friend.filter(x => !x.c.hero && x.c.m.maxHp - x.c.m.hp >= 2).sort((a, b) => (b.c.m.maxHp - b.c.m.hp) - (a.c.m.maxHp - a.c.m.hp));
      if (hurt.length) return hurt[0].r;
      return vt.includes('h' + pi) ? 'h' + pi : null;
    }
    case 'damage': {
      const amt = e.n + (isSpell ? spellDamage(s, pi) : 0);
      const kill = enemy.filter(x => !x.c.hero && x.c.m.hp <= amt && !x.c.m.shield)
        .sort((a, b) => aiValue(b.c.m) - aiValue(a.c.m));
      if (kill.length) return kill[0].r;
      const h = enemy.find(x => x.c.hero);
      if (h) return h.r;
      return best(enemy);
    }
    default: return best(enemy);
  }
}

function aiUseless(s, pi, c) {
  const me = s.players[pi], op = s.players[1 - pi];
  if (c.aiNeed === 'enemy' && !op.board.length) return true;
  if (c.aiNeed === 'friendly' && !me.board.some(isUnit)) return true;
  if (c.aiNeed === 'cave' && !me.cave.length) return true;
  if (c.aiNeed === 'growable' && !me.board.some(m => CARDS[m.id].grow)) return true;
  return false;
}

function aiAttackTarget(s, pi, m, ts) {
  const me = s.players[pi], op = s.players[1 - pi];
  const face = 'h' + op.idx;
  const total = me.board.filter(canAttack).reduce((a, x) => a + x.atk, 0);
  if (ts.includes(face) && total >= op.hp) return face;
  const ms = ts.filter(r => r !== face).map(r => getChar(s, r).m);
  const kills = t => !t.shield && (t.hp <= m.atk || m.poison);
  const dies = t => !m.shield && t.atk > 0 && (m.hp <= t.atk || t.poison);
  let best = null, bv = -1;
  for (const t of ms) if (kills(t) && !dies(t) && aiValue(t) > bv) { best = t; bv = aiValue(t); }
  if (best) return 'm' + best.uid;
  for (const t of ms) if (kills(t) && aiValue(t) >= aiValue(m) && aiValue(t) > bv) { best = t; bv = aiValue(t); }
  if (best) return 'm' + best.uid;
  if (ts.includes(face)) return face;
  ms.sort((a, b) => a.hp - b.hp);
  return ms.length ? 'm' + ms[0].uid : null;
}

// 아울: 깨어 있는(이번 턴 공격 가능한) 부엉이가 있으면 밤으로, 공격을 다 했으면 낮으로 (방어)
function aiOwlFlip(s, pi, phase) {
  const p = s.players[pi];
  if (p.race !== 'owl' || !canHeroPower(s, pi).ok) return false;
  const ready = p.board.filter(m => isUnit(m) && isOwl(m) && !isMineral(m) && m.attacksLeft > 0 && !m.frozen && (!m.sleeping || m.charge));
  if (phase === 'start') return p.time === 'day' && ready.length >= 1;
  return p.time === 'night' && !p.board.some(canAttack) && p.board.some(m => isUnit(m) && isOwl(m));
}

function aiChooseBase(s, pi) {
  const p = s.players[pi];
  if (aiOwlFlip(s, pi, 'start')) return { type: 'hero' };
  // 1) 카드 내기 (비싼 카드부터)
  const hand = [...p.hand].sort((a, b) => CARDS[b.id].cost - CARDS[a.id].cost);
  for (const h of hand) {
    const c = CARDS[h.id];
    if (!canPlayCard(s, pi, h.uid).ok) continue;
    if (h.id === 'coin') {
      if (p.hand.some(o => o.uid !== h.uid && CARDS[o.id].cost === p.mana + 1)) return { type: 'play', uid: h.uid };
      continue;
    }
    if (aiUseless(s, pi, c)) continue;
    if (c.target) {
      const vt = validTargets(s, pi, c.target);
      if (vt.length) {
        let t = aiPickTarget(s, pi, c.target, c.effects || c.battlecry || [], c.type === 'spell');
        if (!t) { if (c.type === 'spell') continue; t = vt[0]; }
        return { type: 'play', uid: h.uid, target: t };
      }
      if (c.type === 'spell') continue;
    }
    return { type: 'play', uid: h.uid };
  }
  // 2) 영웅 능력
  if (canHeroPower(s, pi).ok) {
    const hp = RACES[p.race].heroPower;
    if (hp.target2) {
      const mins = p.board.filter(m => isUnit(m) && CARDS[m.id].mineral).sort((a, b) => CARDS[b.id].mineral - CARDS[a.id].mineral);
      if (mins.length >= 2) return { type: 'hero', target: 'm' + mins[0].uid, target2: 'm' + mins[1].uid };
    } else if (hp.target) {
      const t = aiPickTarget(s, pi, hp.target, hp.effects, false);
      if (t) return { type: 'hero', target: t };
    } else if (p.race !== 'owl') return { type: 'hero' };
  }
  // 3) 공격
  for (const m of p.board) {
    if (!canAttack(m)) continue;
    const t = aiAttackTarget(s, pi, m, attackTargets(s, pi));
    if (t) return { type: 'attack', uid: m.uid, target: t };
  }
  if (aiOwlFlip(s, pi, 'end')) return { type: 'hero' };
  return { type: 'end' };
}

// ───────────── 난이도 ─────────────
// 쉬움: 가끔 딴짓(일찍 턴을 넘김) · 보통: 기본 판단 · 어려움: 공격과 대상을 미리 해 보고 가장 좋은 수를 고름
function aiScore(s, pi) {
  if (s.winner != null) return s.winner === pi ? 1e6 : s.winner === 'draw' ? -1e5 : -1e6;
  const me = s.players[pi], op = s.players[1 - pi];
  const side = p => p.board.reduce((a, m) => a + (isUnit(m) ? aiValue(m) + (m.frozen ? -1 : 0) : 0), 0);
  const hpv = h => h <= 0 ? -50 : h <= 10 ? h * 1.5 - 5 : 10 + (h - 10) * 0.7;
  return side(me) * 1.0 - side(op) * 1.15 + hpv(me.hp) - hpv(op.hp) * 1.1 + me.hand.length * 1.0 - op.hand.length * 0.8;
}
function aiTry(s, pi, a) {
  const c = JSON.parse(JSON.stringify(s));
  if (!applyAction(c, pi, a)) return null;
  return aiScore(c, pi);
}
function aiChooseHard(s, pi) {
  const a = aiChooseBase(s, pi);
  if (a.type === 'end' || (a.type === 'hero' && !a.target) || a.target2) return a;
  const p = s.players[pi];
  // 할 수 있는 수를 전부 늘어놓는다: 카드(대상별) · 공격(누가 누구를) · 대상 있는 영웅 능력
  const opts = [];
  for (const h of p.hand) {
    const c = CARDS[h.id];
    if (h.id === 'coin' || !canPlayCard(s, pi, h.uid).ok || aiUseless(s, pi, c)) continue;
    const vt = c.target ? validTargets(s, pi, c.target) : [];
    if (vt.length) vt.forEach(t => opts.push({ type: 'play', uid: h.uid, target: t }));
    else if (!(c.target && c.type === 'spell')) opts.push({ type: 'play', uid: h.uid });
  }
  const ts = attackTargets(s, pi);
  for (const m of p.board) if (canAttack(m)) for (const t of ts) opts.push({ type: 'attack', uid: m.uid, target: t });
  const hp = RACES[p.race].heroPower;
  if (hp.target && !hp.target2 && canHeroPower(s, pi).ok) validTargets(s, pi, hp.target).forEach(t => opts.push({ type: 'hero', target: t }));
  if (opts.length < 2 || opts.length > 90) return a;
  const same = (x, y) => x.type === y.type && x.uid === y.uid && x.target === y.target;
  const base = aiScore(s, pi);
  let best = null, bv = -Infinity;
  for (const o of opts) {
    // 무작위 효과가 섞일 수 있어 두 번씩 해 보고 평균
    const v1 = aiTry(s, pi, o);
    if (v1 == null) continue;
    const v2 = aiTry(s, pi, o);
    let v = (v1 + (v2 == null ? v1 : v2)) / 2 + (same(o, a) ? 0.6 : 0);
    if (o.type === 'play') v += 1.0 + CARDS[p.hand.find(h => h.uid === o.uid).id].cost * 0.3; // 손패 한 장 줄어든 만큼 보정 + 비싼 카드 먼저
    if (v > bv) { bv = v; best = o; }
  }
  // 점수가 오르는 수가 없으면 기본 판단을 따른다 (점수로 못 재는 종족 고유 카드 등)
  return best && bv > base + 0.01 ? best : a;
}
function aiChoose(s, pi, level) {
  if (level === 'hard') return aiChooseHard(s, pi);
  if (level === 'easy') {
    const p = s.players[pi];
    const a = aiChooseBase(s, pi);
    // 쉬움: 낼 것·칠 것이 남아도 네 번에 한 번은 그냥 턴을 넘긴다 (첫 행동은 꼭 함)
    if (a.type !== 'end' && p._easyActed === s.turn && Math.random() < 0.15) return { type: 'end' };
    p._easyActed = s.turn;
    return a;
  }
  return aiChooseBase(s, pi);
}
