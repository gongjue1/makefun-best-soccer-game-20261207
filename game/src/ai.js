// Off-ball intelligence: where every player who is not the human runs.
// Teammates hold a formation that slides toward the ball; opponents press
// the carrier and mark goal-side; keepers guard their line and rush a
// slow ball that comes close.
import { PITCH, TEAMS } from './config.js';
import { dist, clamp, anchorToXY, teamPlayers, nearestToBall } from './physics.js';

function towards(fromX, fromY, toX, toY) {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const d = Math.hypot(dx, dy);
  if (d < 4) return { mx: 0, my: 0 };
  return { mx: dx / d, my: dy / d };
}

function anchorTarget(w, p, pull) {
  const a = anchorToXY(p.team, { u: p.anchorU, v: p.anchorV });
  const dir = TEAMS[p.team].attack;
  // The shape slides toward the ball: defenders stay goal-side, attackers
  // push up when their team has it.
  const ballU = ((w.ball.x - PITCH.x) / PITCH.w) * dir + (dir === 1 ? 0 : 1);
  const shift = (ballU - 0.5) * pull * PITCH.w;
  return {
    x: a.x + shift + p.jitter * 0.4,
    y: a.y + (w.ball.y - (PITCH.y + PITCH.h / 2)) * 0.22,
  };
}

function keeperMove(w, p) {
  const ownGoalX = TEAMS[p.team].attack === 1 ? PITCH.x : PITCH.x + PITCH.w;
  const lineX = ownGoalX + (TEAMS[p.team].attack === 1 ? 16 : -16);
  const ballD = dist(p.x, p.y, w.ball.x, w.ball.y);
  const ballSpeed = Math.hypot(w.ball.vx, w.ball.vy);
  // Rush a slow ball that wanders into the box.
  if (ballD < 170 && ballSpeed < 260 && w.lastTouch !== p.team) {
    const t = towards(p.x, p.y, w.ball.x, w.ball.y);
    return { ...t, sprint: true };
  }
  // Otherwise shuffle along the line, tracking the ball's height.
  const targetY = clamp(
    w.ball.y * 0.72 + (PITCH.y + PITCH.h / 2) * 0.28,
    PITCH.y + (PITCH.h - 168) / 2 + 24,
    PITCH.y + (PITCH.h + 168) / 2 - 24,
  );
  const t = towards(p.x, p.y, lineX, targetY);
  // Keepers never stray far from their line.
  if (Math.abs(p.x - lineX) > 60) return { mx: (lineX - p.x) / 60, my: t.my, sprint: false };
  return { ...t, sprint: false };
}

export function aiMove(w, p, dt) {
  if (p.role === 'GK') return keeperMove(w, p);
  const ballD = dist(p.x, p.y, w.ball.x, w.ball.y);
  const ourBall = w.lastTouch === p.team;
  // The named receiver runs onto the pass.
  if (w.ball.receiver === p.id && w.ball.recvTimer > 0) {
    const t = towards(p.x, p.y, w.ball.x + w.ball.vx * 0.15, w.ball.y + w.ball.vy * 0.15);
    return { ...t, sprint: true };
  }
  const nearest = nearestToBall(w, p.team);
  const isNearest = nearest && nearest.id === p.id;

  if (!ourBall && isNearest && ballD < 420) {
    // Press the carrier: chase the ball, sprint only once close, so the
    // carrier has time to pass, shoot or sprint away first.
    const t = towards(p.x, p.y, w.ball.x + w.ball.vx * 0.08, w.ball.y + w.ball.vy * 0.08);
    return { ...t, sprint: ballD < 120 };
  }
  if (ourBall && isNearest && ballD < 90) {
    // Our nearest player supports the carrier: offer a lane ahead.
    const t = anchorTarget(w, p, 0.35);
    const mv = towards(p.x, p.y, t.x, t.y);
    return { ...mv, sprint: false };
  }
  if (p.team === 'cats' && p.id === w.controlledId) {
    return { mx: 0, my: 0, sprint: false }; // the human drives this one
  }
  // Hold the shape, sliding with the ball.
  const pull = p.role === 'FW' ? 0.5 : 0.28;
  const t = anchorTarget(w, p, pull);
  const mv = towards(p.x, p.y, t.x, t.y);
  // Attackers make a run in behind when their team has the ball.
  if (ourBall && p.role === 'FW' && ballD > 200) {
    const dir = TEAMS[p.team].attack;
    const ahead = { x: t.x + dir * 90, y: t.y + (p.jitter > 0 ? 60 : -60) };
    const run = towards(p.x, p.y, ahead.x, ahead.y);
    return { ...run, sprint: true };
  }
  return { ...mv, sprint: false };
}

// What a computer-controlled carrier does with the ball: dribble at the
// goal with a weave, pass when an opponent is about to strip them, shoot
// when they are close and roughly in line. The human's carrier is driven
// by input instead, never by this.
export function carrierDecision(w, p) {
  const dir = TEAMS[p.team].attack;
  const goalX = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const goalD = dist(p.x, p.y, goalX, goalY);
  const foes = teamPlayers(w, p.team === 'cats' ? 'gulls' : 'cats');
  let nearestFoe = Infinity;
  for (const f of foes) nearestFoe = Math.min(nearestFoe, dist(p.x, p.y, f.x, f.y));

  if (goalD < 300) {
    // In range: shoot at the far corner from the keeper's position.
    const keeper = teamPlayers(w, p.team === 'cats' ? 'gulls' : 'cats').find((q) => q.role === 'GK');
    const aimY = keeper && keeper.y > goalY
      ? goalY - 55
      : goalY + 55;
    return { mx: dir, my: 0, sprint: false, action: 'shoot', aimY };
  }
  if (nearestFoe < 48) {
    // About to be stripped: lay it off to the best-placed mate.
    const mates = teamPlayers(w, p.team).filter((m) => m.id !== p.id);
    let best = null;
    let bestScore = -Infinity;
    for (const m of mates) {
      const forward = (m.x - p.x) * dir;
      const d = dist(p.x, p.y, m.x, m.y);
      const score = Math.min(forward, 400) / 400 + (d > 90 ? 0.25 : 0);
      if (score > bestScore) { bestScore = score; best = m; }
    }
    if (best) return { mx: dir, my: 0, sprint: false, action: 'pass', aimY: null };
  }
  // Dribble at the goal, weaving across the pitch so the run is not a
  // straight line the defence can read.
  const weave = Math.sin(w.time * 1.7 + p.jitter) * 0.55;
  const tx = goalX - dir * 40;
  const ty = goalY + weave * 130;
  const mv = towards(p.x, p.y, tx, ty);
  return { ...mv, sprint: nearestFoe > 130, action: null, aimY: null };
}
