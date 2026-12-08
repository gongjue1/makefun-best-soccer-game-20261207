// Match state and its rules: kickoff, possession, passing, shooting,
// stamina, goals, the clock and full time. DOM-free so the logic test can
// drive it headlessly. Movement targets come from input.js (the human) and
// ai.js (everyone else).
import { PITCH, TEAMS, FORMATION, PLAYER, BALL, MATCH_SECONDS, GOAL_CELEBRATION_SECONDS, mulberry32 } from './config.js';
import { stepBall, playerBallContact, separatePlayers, clampPlayerToPitch, clamp, dist, pitchCentreY, anchorToXY, teamPlayers, nearestToBall, goalScorer } from './physics.js';
import { aiMove, carrierDecision } from './ai.js';

const CAT_NAMES = ['Milo', 'Pip', 'Ash', 'Bramble', 'Captain Fig'];
const GULL_NAMES = ['Skye', 'Marina', 'Dune', 'Pebble', 'Captain Wren'];

export function createWorld(seed = 7) {
  const rng = mulberry32(seed);
  const players = [];
  for (const team of ['cats', 'gulls']) {
    const names = team === 'cats' ? CAT_NAMES : GULL_NAMES;
    FORMATION.forEach((slot, i) => {
      const p = anchorToXY(team, slot);
      players.push({
        id: `${team}-${i}`,
        team, role: slot.role, number: i + 1, name: names[i],
        x: p.x, y: p.y, vx: 0, vy: 0,
        stamina: PLAYER.staminaMax,
        anchorU: slot.u, anchorV: slot.v,
        // Small per-player jitter so the two lines never mirror perfectly.
        jitter: (rng() - 0.5) * 30,
      });
    });
  }
  return {
    seed,
    players,
    ball: { x: PITCH.x + PITCH.w / 2, y: pitchCentreY(), vx: 0, vy: 0, receiver: null, recvTimer: 0 },
    score: { cats: 0, gulls: 0 },
    clock: MATCH_SECONDS,
    phase: 'title', // title | play | goal | fulltime
    goalTimer: 0,
    lastGoal: null, // { team, name } for the banner
    lastTouch: 'cats',
    carrier: null, // id of the player glued to the ball, or null when loose
    pressTime: {}, // seconds each opponent has pressed the carrier
    controlledId: 'cats-3',
    excitement: 0.15, // crowd energy 0..1
    events: [], // sound cues for main.js: 'kick' | 'goal' | 'whistle' | 'save'
    time: 0,
    kickoffTeam: 'cats',
    message: '',
  };
}

export function playerById(w, id) { return w.players.find((p) => p.id === id); }

// The human controls the Cat nearest the ball (never the keeper).
export function pickControlled(w) {
  const outfield = teamPlayers(w, 'cats').filter((p) => p.role !== 'GK');
  let best = outfield[0];
  let bestD = Infinity;
  for (const p of outfield) {
    const d = dist(p.x, p.y, w.ball.x, w.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  w.controlledId = best.id;
}

export function resetKickoff(w, team) {
  w.kickoffTeam = team;
  for (const p of w.players) {
    const a = anchorToXY(p.team, { u: p.anchorU, v: p.anchorV });
    p.x = a.x; p.y = a.y; p.vx = 0; p.vy = 0;
  }
  // The kicking team's forward takes the ball at the centre spot.
  const kicker = nearestToBall(w, team);
  const cx = PITCH.x + PITCH.w / 2;
  const cy = pitchCentreY();
  kicker.x = cx - TEAMS[team].attack * 26;
  kicker.y = cy;
  w.ball.x = cx; w.ball.y = cy; w.ball.vx = 0; w.ball.vy = 0;
  w.ball.receiver = null; w.ball.recvTimer = 0;
  w.carrier = kicker.id;
  w.pressTime = {};
  w.lastTouch = team;
  pickControlled(w);
}

function movePlayer(p, mx, my, sprint, dt) {
  const len = Math.hypot(mx, my);
  const nx = len > 0 ? mx / len : 0;
  const ny = len > 0 ? my / len : 0;
  const wantSprint = sprint && p.stamina > 1;
  let top = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (p.stamina < 20) top *= PLAYER.lowStaminaSpeed;
  const tx = nx * top;
  const ty = ny * top;
  const k = Math.min(1, (PLAYER.accel / Math.max(top, 1)) * dt * 2.2);
  p.vx += (tx - p.vx) * k;
  p.vy += (ty - p.vy) * k;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (wantSprint && len > 0) p.stamina = Math.max(0, p.stamina - PLAYER.sprintDrain * dt);
  else p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  clampPlayerToPitch(p);
}

function bestPassTarget(w, passer) {
  const mates = teamPlayers(w, passer.team).filter((p) => p.id !== passer.id);
  const facing = { x: TEAMS[passer.team].attack, y: 0 };
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const dx = m.x - passer.x;
    const dy = m.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * facing.x + dy * facing.y) / d; // -1..1 forwardness
    const forward = (m.x - passer.x) * TEAMS[passer.team].attack; // yards gained
    const score = align * 0.7 + Math.min(forward, 400) / 400 + (d > 90 ? 0.25 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function doPass(w, passer) {
  if (!passer) return;
  const target = bestPassTarget(w, passer);
  if (!target) return;
  const lead = 0.25; // lead the receiver: the ball arrives where they will be
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const tdx = tx - w.ball.x;
  const tdy = ty - w.ball.y;
  const td = Math.hypot(tdx, tdy) || 1;
  w.ball.vx = (tdx / td) * BALL.passSpeed;
  w.ball.vy = (tdy / td) * BALL.passSpeed;
  w.ball.receiver = target.id;
  w.ball.recvTimer = 1.5;
  w.carrier = null;
  w.lastTouch = passer.team;
  w.events.push('kick');
  w.message = `${passer.name} → ${target.name}`;
}

function doShoot(w, shooter, aimY) {
  if (!shooter) return;
  const dir = TEAMS[shooter.team].attack;
  const goalX = dir === 1 ? PITCH.x + PITCH.w : PITCH.x;
  const mouthTop = PITCH.y + (PITCH.h - 168) / 2;
  const mouthBottom = PITCH.y + (PITCH.h + 168) / 2;
  const ty = aimY == null ? pitchCentreY() : clamp(aimY, mouthTop + 12, mouthBottom - 12);
  const dx = goalX - w.ball.x;
  const dy = ty - w.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  w.ball.vx = (dx / d) * BALL.shootSpeed;
  w.ball.vy = (dy / d) * BALL.shootSpeed;
  w.carrier = null;
  w.lastTouch = shooter.team;
  w.events.push('kick');
  w.message = `${shooter.name} shoots!`;
}

function onGoal(w, scorer) {
  w.score[scorer] += 1;
  w.lastGoal = { team: scorer, name: scorer === 'cats' ? 'Ember Cats' : 'Harbor Gulls' };
  w.phase = 'goal';
  w.goalTimer = GOAL_CELEBRATION_SECONDS;
  w.excitement = 1;
  w.carrier = null;
  w.events.push('goal');
  w.message = `GOAL! ${w.lastGoal.name} score!`;
}

// Glue the ball to its carrier's feet, in the direction they are moving
// (or toward the goal they attack when standing still).
function glueBallToCarrier(w, carrier) {
  const speed = Math.hypot(carrier.vx, carrier.vy);
  let dx;
  let dy;
  if (speed > 20) {
    dx = carrier.vx / speed;
    dy = carrier.vy / speed;
  } else {
    dx = TEAMS[carrier.team].attack;
    dy = 0;
  }
  w.ball.x = carrier.x + dx * 20;
  w.ball.y = carrier.y + dy * 20;
  w.ball.vx = carrier.vx;
  w.ball.vy = carrier.vy;
}

function stepPlay(w, input, dt) {
  w.time += dt;
  w.clock = Math.max(0, w.clock - dt);
  w.excitement = Math.max(0.12, w.excitement - dt * 0.06);

  const controlled = playerById(w, w.controlledId);
  for (const p of w.players) {
    if (p.id === w.controlledId) {
      // An incoming pass steers its receiver onto the ball when the human
      // gives no direction: the pass should connect without a perfect
      // reaction from the player.
      const incomingPass = w.ball.receiver === p.id && w.ball.recvTimer > 0;
      if (incomingPass && input.mx === 0 && input.my === 0) {
        const mv = aiMove(w, p, dt);
        movePlayer(p, mv.mx, mv.my, mv.sprint, dt);
      } else {
        movePlayer(p, input.mx, input.my, input.sprint, dt);
      }
    } else if (p.id === w.carrier) {
      // An AI carrier attacks: dribbles at the goal. Only the Gulls shoot
      // or pass on their own: a Cat carrier is about to be human-controlled,
      // so they hold the ball and wait for their person.
      const dec = carrierDecision(w, p);
      movePlayer(p, dec.mx, dec.my, dec.sprint, dt);
      if (p.team === 'gulls') {
        if (dec.action === 'pass') doPass(w, p);
        else if (dec.action === 'shoot') doShoot(w, p, dec.aimY);
      }
    } else {
      const mv = aiMove(w, p, dt);
      movePlayer(p, mv.mx, mv.my, mv.sprint, dt);
    }
  }
  separatePlayers(w.players);

  const carrier = w.carrier ? playerById(w, w.carrier) : null;
  if (carrier) {
    glueBallToCarrier(w, carrier);
    // Pressing: an opponent glued to the carrier for a beat wins the ball.
    // Nearly a second of contact, so the carrier can pass, shoot or sprint
    // away first: pressing is pressure, not an instant strip.
    const foes = teamPlayers(w, carrier.team === 'cats' ? 'gulls' : 'cats');
    for (const foe of foes) {
      if (dist(foe.x, foe.y, carrier.x, carrier.y) < 26) {
        w.pressTime[foe.id] = (w.pressTime[foe.id] || 0) + dt;
        if (w.pressTime[foe.id] >= 0.9) {
          w.carrier = foe.id;
          w.lastTouch = foe.team;
          w.pressTime = {};
          w.events.push('kick');
          w.message = `${foe.name} wins it back!`;
          break;
        }
      } else {
        w.pressTime[foe.id] = 0;
      }
    }
    // A carrier can walk the ball over the line for a tap-in.
    const scorer = goalScorer(w.ball);
    if (scorer) onGoal(w, scorer);
  } else {
    // Loose ball: traps make a carrier, fast balls deflect off bodies.
    for (const p of w.players) {
      if (playerBallContact(p, w.ball) === 'trap') {
        w.carrier = p.id;
        w.lastTouch = p.team;
      }
    }
    const scorer = stepBall(w.ball, dt);
    if (scorer) onGoal(w, scorer);
  }

  // The human's actions only count when they carry the ball.
  if (w.carrier === w.controlledId && w.phase === 'play') {
    if (input.passPressed) doPass(w, controlled);
    if (input.shootPressed) doShoot(w, controlled, input.aimY);
  }

  // Switch control to the Cat nearest the ball when play moves on.
  if (w.time % 0.5 < dt) pickControlled(w);

  if (w.clock <= 0) {
    w.phase = 'fulltime';
    w.events.push('whistle');
    w.message = 'Full time!';
  }
}

export function stepWorld(w, input, dt) {
  dt = Math.min(dt, 0.05);
  if (w.phase === 'title') {
    if (input.startPressed) {
      w.phase = 'play';
      resetKickoff(w, 'cats');
      w.events.push('whistle');
    }
    return;
  }
  if (w.phase === 'fulltime') {
    if (input.restartPressed) {
      w.score = { cats: 0, gulls: 0 };
      w.clock = MATCH_SECONDS;
      w.time = 0;
      w.lastGoal = null;
      w.phase = 'play';
      resetKickoff(w, 'cats');
      w.events.push('whistle');
    }
    return;
  }
  if (w.phase === 'goal') {
    w.goalTimer -= dt;
    w.excitement = Math.max(0.6, w.excitement - dt * 0.1);
    // Players drift back to their spots during the celebration.
    for (const p of w.players) {
      const a = anchorToXY(p.team, { u: p.anchorU, v: p.anchorV });
      p.vx += ((a.x - p.x) * 0.6 - p.vx) * Math.min(1, dt * 2);
      p.vy += ((a.y - p.y) * 0.6 - p.vy) * Math.min(1, dt * 2);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampPlayerToPitch(p);
    }
    if (w.goalTimer <= 0) {
      w.phase = 'play';
      resetKickoff(w, w.lastGoal.team === 'cats' ? 'gulls' : 'cats');
    }
    return;
  }
  stepPlay(w, input, dt);
}
