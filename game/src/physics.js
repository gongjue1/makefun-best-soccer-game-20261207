// Ball and player physics. Pure functions over plain state, no DOM: the
// logic test drives these directly. Street-cup rules: the boards keep the
// ball in play, so there are no throw-ins; only a ball crossing a goal line
// inside the mouth counts as a goal.
import { PITCH, BALL, PLAYER, TEAMS } from './config.js';

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

// A formation anchor (u along the team's attack, v across the pitch) in
// absolute pitch coordinates.
export function anchorToXY(team, anchor) {
  const dir = TEAMS[team].attack;
  const u = dir === 1 ? anchor.u : 1 - anchor.u;
  return {
    x: PITCH.x + u * PITCH.w,
    y: PITCH.y + anchor.v * PITCH.h,
  };
}

export function goalMouthTop() { return PITCH.y + (PITCH.h - PITCH.goalMouth) / 2; }
export function goalMouthBottom() { return PITCH.y + (PITCH.h + PITCH.goalMouth) / 2; }
export function pitchCentreY() { return PITCH.y + PITCH.h / 2; }

// Pure position check: has the ball crossed a goal line inside the mouth?
// Returns 'cats' | 'gulls' when a goal is scored, else null. The left goal
// belongs to the Cats, so a ball through it scores for the Gulls.
export function goalScorer(ball) {
  const r = BALL.radius;
  if (ball.x - r < PITCH.x && ball.y > goalMouthTop() && ball.y < goalMouthBottom()) return 'gulls';
  if (ball.x + r > PITCH.x + PITCH.w && ball.y > goalMouthTop() && ball.y < goalMouthBottom()) return 'cats';
  return null;
}

// One physics step for the ball: friction, wall bounces, goal detection.
// Returns 'cats' | 'gulls' when a goal is scored, else null.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.recvTimer > 0) ball.recvTimer -= dt;
  const damp = Math.pow(BALL.friction, dt);
  ball.vx *= damp;
  ball.vy *= damp;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL.stopSpeed) { ball.vx = 0; ball.vy = 0; }
  if (speed > BALL.maxSpeed) {
    const k = BALL.maxSpeed / speed;
    ball.vx *= k; ball.vy *= k;
  }
  const r = BALL.radius;
  const scorer = goalScorer(ball);
  if (scorer) return scorer;
  // Boards: bounce everywhere else.
  if (ball.x - r < PITCH.x) { ball.x = PITCH.x + r; ball.vx = Math.abs(ball.vx) * 0.82; }
  if (ball.x + r > PITCH.x + PITCH.w) { ball.x = PITCH.x + PITCH.w - r; ball.vx = -Math.abs(ball.vx) * 0.82; }
  if (ball.y - r < PITCH.y) { ball.y = PITCH.y + r; ball.vy = Math.abs(ball.vy) * 0.82; }
  if (ball.y + r > PITCH.y + PITCH.h) { ball.y = PITCH.y + PITCH.h - r; ball.vy = -Math.abs(ball.vy) * 0.82; }
  return null;
}

// A player body-checks the ball: a slow ball is trapped and rides with the
// player (dribbling) at the player's own speed, so the ball never outruns
// its carrier; a fast ball is deflected, never swallowed. A pass's named
// receiver traps it even at pass speed, so a pass can be received.
// Returns true when the player actually touched the ball.
// A player body-checks a loose ball: a slow ball is trapped; a fast ball
// is deflected, never swallowed. A pass's named receiver traps it even at
// pass speed, so a well-aimed pass connects. Returns 'trap' | 'deflect' |
// null (no contact).
export function playerBallContact(player, ball) {
  const d = dist(player.x, player.y, ball.x, ball.y);
  // The named receiver reaches for the pass: a wider touch while it is
  // incoming, so a well-aimed pass connects instead of flying past.
  const isReceiver = ball.receiver === player.id && ball.recvTimer > 0;
  const touch = isReceiver
    ? PLAYER.radius + BALL.radius + 26
    : PLAYER.radius + BALL.radius + 2;
  if (d >= touch || d === 0) return null;
  const nx = (ball.x - player.x) / d;
  const ny = (ball.y - player.y) / d;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (ballSpeed < 150 || isReceiver) {
    // Trap: the ball stops at the player's feet; the world glues it to its
    // carrier from here, so it never outruns its owner.
    ball.vx = player.vx;
    ball.vy = player.vy;
    ball.x = player.x + nx * touch;
    ball.y = player.y + ny * touch;
    ball.receiver = null;
    ball.recvTimer = 0;
    return 'trap';
  }
  // Deflect: push the ball out of the body and kill the into-body part.
  ball.x = player.x + nx * touch;
  ball.y = player.y + ny * touch;
  const into = ball.vx * nx + ball.vy * ny;
  if (into < 0) {
    ball.vx -= into * nx * 1.4;
    ball.vy -= into * ny * 1.4;
  }
  return 'deflect';
}

// Soft body separation so players never stack on one spot.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

export function clampPlayerToPitch(player) {
  player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.w - PLAYER.radius);
  player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.h - PLAYER.radius);
}

// World queries shared by world.js and ai.js (kept here so neither imports
// the other: ai.js only needs these, world.js owns the state).
export function teamPlayers(w, team) { return w.players.filter((p) => p.team === team); }
export function nearestToBall(w, team) {
  let best = null;
  let bestD = Infinity;
  for (const p of teamPlayers(w, team)) {
    const d = dist(p.x, p.y, w.ball.x, w.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}
