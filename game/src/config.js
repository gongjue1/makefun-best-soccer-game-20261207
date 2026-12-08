// Harbor Cup: tuning and layout constants. One job: every number the game
// balances on lives here, so the world, AI and renderer all agree on it.
export const PITCH = {
  // Logical pitch units; the canvas draws this rect with stands around it.
  x: 80, y: 112, w: 960, h: 556,
  goalMouth: 168, // height of each goal mouth, centred on the pitch
  goalDepth: 26,
};

export const CANVAS = { w: 1120, h: 780 };

export const MATCH_SECONDS = 120; // a full match lasts two minutes
export const GOAL_CELEBRATION_SECONDS = 2.6;

export const PLAYER = {
  radius: 13,
  walkSpeed: 168,
  sprintSpeed: 238,
  accel: 1500, // how fast a player reaches top speed
  staminaMax: 100,
  sprintDrain: 30, // stamina per second while sprinting
  staminaRegen: 16, // per second while not sprinting
  lowStaminaSpeed: 0.72, // speed factor when stamina is under 20
};

export const BALL = {
  radius: 7,
  friction: 0.9, // velocity kept per second (exponential damping)
  stopSpeed: 6,
  passSpeed: 380,
  shootSpeed: 640,
  dribblePush: 200, // speed the ball is nudged at while dribbled
  maxSpeed: 900,
};

export const TEAMS = {
  cats: {
    id: 'cats',
    name: 'Ember Cats',
    short: 'CATS',
    kit: '#f59e0b', // amber shirts
    trim: '#7c2d12',
    shorts: '#292524',
    attack: 1, // attacks the right-hand goal
    home: true,
  },
  gulls: {
    id: 'gulls',
    name: 'Harbor Gulls',
    short: 'GULLS',
    kit: '#14b8a6', // teal shirts
    trim: '#134e4a',
    shorts: '#f8fafc',
    attack: -1, // attacks the left-hand goal
    home: false,
  },
};

// Formation anchors in normalised pitch space: u runs along a team's attack
// direction (0 = own goal line, 1 = opponent goal line), v across the pitch
// (0 = top touchline, 1 = bottom). Five-a-side: keeper + two defenders +
// two attackers.
export const FORMATION = [
  { role: 'GK', u: 0.04, v: 0.5 },
  { role: 'DF', u: 0.30, v: 0.28 },
  { role: 'DF', u: 0.30, v: 0.72 },
  { role: 'FW', u: 0.58, v: 0.30 },
  { role: 'FW', u: 0.58, v: 0.70 },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
