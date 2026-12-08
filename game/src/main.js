// Entry point: the game loop, input wiring and sound cues. With ?shot=
// in the URL it renders one staged screenshot state instead of playing,
// which is how the screenshots are taken.
import { CANVAS } from './config.js';
import { createWorld, stepWorld } from './world.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS.w;
canvas.height = CANVAS.h;

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const audio = createAudio();
const input = createInput(canvas);

let world;
let staged = false;
if (shotName) {
  world = stageShot(shotName);
  staged = true;
} else {
  world = createWorld(7);
}

// Exposed for the screenshot script, so it can read back the staged state.
window.__harborcup = {
  world() { return world; },
  staged: () => staged,
};

const statusEl = document.getElementById('status');
let last = performance.now();
// Staged renders freeze the clock: the crowd bob and the goal pulse sit at
// one fixed phase, so the same stage always renders the same pixels.
let time = staged ? 1.234 : 0;

function frame(now) {
  const dt = (now - last) / 1000;
  last = now;
  if (!staged) time += dt;
  if (!staged) {
    const inputState = input.poll();
    stepWorld(world, inputState, dt);
    for (const event of world.events) audio.play(event);
    world.events.length = 0;
    const controlled = world.players.find((p) => p.id === world.controlledId);
    statusEl.textContent = world.phase === 'title'
      ? 'Harbor Cup: Ember Cats versus Harbor Gulls. Press Enter to kick off.'
      : `Harbor Cup, ${world.score.cats} to ${world.score.gulls}, ${Math.ceil(world.clock)} seconds left. You control ${controlled ? controlled.name : 'a Cat'}.`;
  }
  render(ctx, world, time);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
