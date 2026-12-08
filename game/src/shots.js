// Deterministic staged states for the screenshots. Each stage builds a
// fresh world and places players and the ball by hand, so every render of
// the same stage is byte-identical in state. The screenshots are real
// renders of the game's own code, staged the way a photographer stages a
// match photo.
import { PITCH, MATCH_SECONDS } from './config.js';
import { createWorld, resetKickoff } from './world.js';
import { pitchCentreY } from './physics.js';

function place(w, id, x, y) {
  const p = w.players.find((q) => q.id === id);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  return p;
}

const CX = PITCH.x + PITCH.w / 2;
const CY = pitchCentreY();

export function stageShot(name) {
  const w = createWorld(7);
  w.phase = 'play';
  w.clock = MATCH_SECONDS;
  if (name === 'start') {
    // Kickoff: Cats about to start, both lines in shape.
    resetKickoff(w, 'cats');
    w.clock = MATCH_SECONDS;
    w.message = 'Ember Cats kick off the Harbor Cup';
    return w;
  }
  if (name === 'play') {
    // Midfield battle: Pip carries up the left, Gulls pressing, 1-0.
    w.score = { cats: 1, gulls: 0 };
    w.clock = 72;
    w.lastTouch = 'cats';
    w.controlledId = 'cats-2';
    place(w, 'cats-0', PITCH.x + 60, CY);
    place(w, 'cats-1', PITCH.x + 300, PITCH.y + 150);
    place(w, 'cats-2', CX - 40, CY + 60);
    place(w, 'cats-3', CX + 130, PITCH.y + 130);
    place(w, 'cats-4', CX + 210, PITCH.y + 400);
    place(w, 'gulls-0', PITCH.x + PITCH.w - 60, CY);
    place(w, 'gulls-1', CX + 60, CY - 60);
    place(w, 'gulls-2', CX + 40, CY + 140);
    place(w, 'gulls-3', CX + 260, PITCH.y + 240);
    place(w, 'gulls-4', CX + 320, PITCH.y + 430);
    w.ball.x = CX - 30; w.ball.y = CY + 48;
    w.ball.vx = 40; w.ball.vy = 10;
    w.message = 'Pip carries it forward — Gulls pressing';
    return w;
  }
  if (name === 'shot') {
    // The shot: Ash has just struck it, the ball rising toward the Gulls'
    // goal, the keeper diving across, 1-0 with 41 seconds left.
    w.score = { cats: 1, gulls: 0 };
    w.clock = 41;
    w.lastTouch = 'cats';
    w.controlledId = 'cats-3';
    place(w, 'cats-0', PITCH.x + 60, CY);
    place(w, 'cats-1', PITCH.x + 330, PITCH.y + 170);
    place(w, 'cats-2', PITCH.x + 560, PITCH.y + 430);
    place(w, 'cats-3', PITCH.x + 700, CY - 40);
    place(w, 'cats-4', PITCH.x + 780, PITCH.y + 420);
    place(w, 'gulls-0', PITCH.x + PITCH.w - 70, CY + 60);
    place(w, 'gulls-1', PITCH.x + 640, PITCH.y + 190);
    place(w, 'gulls-2', PITCH.x + 620, PITCH.y + 420);
    place(w, 'gulls-3', PITCH.x + 830, PITCH.y + 250);
    place(w, 'gulls-4', PITCH.x + 860, PITCH.y + 450);
    const shooter = place(w, 'cats-3', PITCH.x + 700, CY - 40);
    shooter.vx = 120; shooter.vy = 30;
    const keeper = w.players.find((q) => q.id === 'gulls-0');
    keeper.vx = -160; keeper.vy = -140;
    w.ball.x = PITCH.x + 800; w.ball.y = CY - 70;
    w.ball.vx = 640; w.ball.vy = -60;
    w.message = 'Ash shoots!';
    return w;
  }
  if (name === 'goal') {
    // The goal: ball in the Gulls' net, GOAL banner up, crowd on its feet.
    w.score = { cats: 2, gulls: 0 };
    w.clock = 38;
    w.lastTouch = 'cats';
    w.phase = 'goal';
    w.goalTimer = 2.0;
    w.lastGoal = { team: 'cats', name: 'Ember Cats' };
    w.excitement = 1;
    w.controlledId = 'cats-3';
    place(w, 'cats-0', PITCH.x + 60, CY);
    place(w, 'cats-1', PITCH.x + 330, PITCH.y + 170);
    place(w, 'cats-2', PITCH.x + 560, PITCH.y + 430);
    place(w, 'cats-3', PITCH.x + 820, CY - 60);
    place(w, 'cats-4', PITCH.x + 780, PITCH.y + 420);
    place(w, 'gulls-0', PITCH.x + PITCH.w - 40, CY + 90);
    place(w, 'gulls-1', PITCH.x + 700, PITCH.y + 190);
    place(w, 'gulls-2', PITCH.x + 660, PITCH.y + 420);
    place(w, 'gulls-3', PITCH.x + 860, PITCH.y + 250);
    place(w, 'gulls-4', PITCH.x + 880, PITCH.y + 450);
    const scorer = w.players.find((q) => q.id === 'cats-3');
    scorer.vx = 90; scorer.vy = -40;
    w.ball.x = PITCH.x + PITCH.w - 6; w.ball.y = CY - 40;
    w.ball.vx = 0; w.ball.vy = 0;
    w.message = 'GOAL! Ember Cats score!';
    return w;
  }
  if (name === 'end') {
    // Full time: 2-1 to the Cats, the whistle gone, players walking off.
    w.score = { cats: 2, gulls: 1 };
    w.clock = 0;
    w.phase = 'fulltime';
    w.lastTouch = 'cats';
    place(w, 'cats-0', PITCH.x + 60, CY);
    place(w, 'cats-1', PITCH.x + 300, PITCH.y + 150);
    place(w, 'cats-2', CX - 40, CY + 60);
    place(w, 'cats-3', CX + 130, PITCH.y + 130);
    place(w, 'cats-4', CX + 210, PITCH.y + 400);
    place(w, 'gulls-0', PITCH.x + PITCH.w - 60, CY);
    place(w, 'gulls-1', CX + 60, CY - 60);
    place(w, 'gulls-2', CX + 40, CY + 140);
    place(w, 'gulls-3', CX + 260, PITCH.y + 240);
    place(w, 'gulls-4', CX + 320, PITCH.y + 430);
    w.ball.x = CX + 180; w.ball.y = CY + 90;
    w.ball.vx = 0; w.ball.vy = 0;
    w.message = 'Full time!';
    return w;
  }
  throw new Error(`unknown shot: ${name}`);
}
