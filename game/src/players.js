// Players: two teams of five (one goalkeeper, two defenders, one midfielder, one
// forward), each with a home spot in formation. One home outfielder is controlled by
// the player; everyone else runs simple AI: chase a loose ball, press the carrier,
// hold a shifted formation spot, and shoot or pass when the move is on. Sprinting
// drains stamina; a tired player runs slower, so sprinting is a choice, not a default.
import {
  CATCH_RADIUS, CHASER_SPRINT_MIN, DRIBBLE_AHEAD, PITCH, PLAYER_RADIUS, SPRINT_DRAIN, SPRINT_MULT,
  STAMINA_REGEN, TACKLE_COOLDOWN, TACKLE_RADIUS, TEAM_AWAY, TEAM_HOME,
  TIRED_BELOW, TIRED_MULT, WALK_SPEED,
} from './config.js';
import { passBall, shootBall } from './ball.js';

// Formation spots as fractions of the pitch (x from the team's own goal, y across).
const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.68, y: 0.5 },
];

export function createPlayer(team, index, number) {
  const spot = FORMATION[index];
  return {
    team,
    index,
    number,
    role: spot.role,
    homeX: spot.x,
    homeY: spot.y,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    stamina: 100,
    tackleTimer: 0,
    faceX: team.key === 'home' ? 1 : -1,
    faceY: 0,
    flash: 0, // brief highlight after a tackle or a catch
  };
}

export function createTeams() {
  const players = [];
  for (let i = 0; i < 5; i++) {
    players.push(createPlayer(TEAM_HOME, i, i + 1));
    players.push(createPlayer(TEAM_AWAY, i, i + 1));
  }
  return players;
}

// Put every player on their formation spot, mirrored for the away team.
export function resetPositions(players) {
  for (const p of players) {
    const fx = p.team.key === 'home' ? p.homeX : 1 - p.homeX;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + p.homeY * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.stamina = 100;
    p.tackleTimer = 0;
    p.faceX = p.team.key === 'home' ? 1 : -1;
    p.faceY = 0;
  }
}

function clampToPitch(p) {
  p.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.w - PLAYER_RADIUS, p.x));
  p.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.h - PLAYER_RADIUS, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) {
    p.vx = 0;
    p.vy = 0;
    return;
  }
  p.vx = (dx / len) * speed;
  p.vy = (dy / len) * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.faceX = dx / len;
  p.faceY = dy / len;
  clampToPitch(p);
}

function speedOf(p, sprinting) {
  let s = WALK_SPEED;
  if (sprinting && p.stamina > 10) s *= SPRINT_MULT;
  if (p.stamina < TIRED_BELOW) s *= TIRED_MULT;
  return s;
}

function spendStamina(p, sprinting, dt) {
  if (sprinting && p.stamina > 0) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
}

function goalX(team) {
  return team.key === 'home' ? PITCH.x + PITCH.w : PITCH.x;
}
function ownGoalX(team) {
  return team.key === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}
function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// The closest outfield player of a team to a point.
function nearestOutfielder(players, team, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

// Pick the best pass target: a teammate ahead in the aim direction, not too far.
export function bestPassTarget(players, from, aimX, aimY) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of players) {
    if (p.team !== from.team || p === from) continue;
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d < 30) continue;
    const align = (dx * aimX + dy * aimY) / (d || 1);
    const score = align * 2 - d / 400 + (p.role === 'FW' ? 0.3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

// A carrier shoots when close enough to the goal, or passes when a teammate is open.
function carrierDecision(state, carrier, rng) {
  const ball = state.ball;
  const gx = goalX(carrier.team);
  const gy = PITCH.y + PITCH.h / 2;
  const dGoal = Math.hypot(gx - carrier.x, gy - carrier.y);
  if (dGoal < 240 && rng.next() < 0.45) {
    // Aim at the mouth with a spread: some shots miss, and the keeper saves most.
    const aimY = gy + rng.range(-70, 70);
    shootBall(ball, carrier, gx, aimY);
    state.audio.kick();
    return;
  }
  const target = bestPassTarget(state.players, carrier, carrier.faceX, carrier.faceY);
  if (target && rng.next() < 0.6) {
    passBall(ball, carrier, target.x, target.y);
    state.audio.kick();
  }
}

// One AI step for a single player. `chaser` is the one teammate told to hunt the ball.
function aiStep(state, p, chaser, dt, rng) {
  const ball = state.ball;
  const gx = goalX(p.team);
  const gy = PITCH.y + PITCH.h / 2;
  const myGoalX = ownGoalX(p.team);
  const cy = PITCH.y + PITCH.h / 2;

  if (p.role === 'GK') {
    // The keeper holds the goal line, tracks the ball, and dives at a close fast ball.
    const ballComing = ball.owner !== p && Math.abs(ball.vx) > 200 &&
      ((p.team.key === 'home' && ball.vx < 0) || (p.team.key === 'away' && ball.vx > 0));
    const tx = myGoalX + (p.team.key === 'home' ? 14 : -14);
    let ty = cy + (ball.y - cy) * 0.45;
    if (ballComing && Math.abs(ball.x - myGoalX) < 260) ty = ball.y;
    moveToward(p, tx, ty, WALK_SPEED * (ballComing ? 1.6 : 0.9), dt);
    spendStamina(p, false, dt);
    // A save: a fast ball on goal that reaches the keeper is parried away —
    // three times out of four; one shot in four slips past him.
    if (!ball.owner && ballComing && p.tackleTimer <= 0 &&
        Math.hypot(ball.x - p.x, ball.y - p.y) < 36 && rng.next() < 0.75) {
      ball.vx = -ball.vx * 0.45;
      ball.vy = rng.range(-260, 260);
      ball.vz = 50;
      ball.trail = [];
      p.tackleTimer = 1.0;
      p.flash = 0.3;
    }
    return;
  }

  if (ball.owner === p) {
    // Dribble at the goal; shoot or pass when the moment comes.
    moveToward(p, gx, gy + (p.y - cy) * 0.2, speedOf(p, false), dt);
    if (rng.next() < dt * 1.2) carrierDecision(state, p, rng);
    spendStamina(p, false, dt);
    return;
  }

  if (ball.owner && ball.owner.team === p.team) {
    // A teammate has it: spread out toward a shifted formation spot.
    const fx = p.team.key === 'home' ? p.homeX : 1 - p.homeX;
    const hx = PITCH.x + fx * PITCH.w + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.3;
    const hy = PITCH.y + p.homeY * PITCH.h + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.3;
    moveToward(p, hx, hy, speedOf(p, false), dt);
    spendStamina(p, false, dt);
    return;
  }

  if (p === chaser) {
    // Hunt the ball carrier, or a loose ball. Sprint only while stamina
    // holds up; below the reserve, walk and let it recover instead of
    // pressing all match on empty legs.
    const tx = ball.owner ? ball.owner.x : ball.x;
    const ty = ball.owner ? ball.owner.y : ball.y;
    const sprint = p.stamina > CHASER_SPRINT_MIN;
    moveToward(p, tx, ty, speedOf(p, sprint), dt);
    spendStamina(p, sprint, dt);
    return;
  }

  // Everyone else: hold a formation spot shifted toward the ball, ready to press.
  const fx = p.team.key === 'home' ? p.homeX : 1 - p.homeX;
  const hx = PITCH.x + fx * PITCH.w + (ball.x - (PITCH.x + PITCH.w / 2)) * 0.35;
  const hy = PITCH.y + p.homeY * PITCH.h + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.35;
  moveToward(p, hx, hy, speedOf(p, false), dt);
  spendStamina(p, false, dt);
}

// The controlled player runs on the input axes; everyone else runs AI.
// `demo` hands the controlled player to the AI too, so the game plays itself.
export function updatePlayers(state, input, dt, demo) {
  const players = state.players;
  const ball = state.ball;
  const rng = state.rng;

  // Who chases: the closest outfielder of each team to the ball.
  const homeChaser = nearestOutfielder(players, TEAM_HOME, ball.x, ball.y);
  const awayChaser = nearestOutfielder(players, TEAM_AWAY, ball.x, ball.y);

  for (const p of players) {
    if (p.tackleTimer > 0) p.tackleTimer -= dt;
    if (p.flash > 0) p.flash -= dt;
    if (p === state.controlled && !demo) {
      const a = input.axes();
      const sprint = input.sprinting();
      const sp = speedOf(p, sprint);
      p.vx = a.x * sp;
      p.vy = a.y * sp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (a.x !== 0 || a.y !== 0) {
        p.faceX = a.x;
        p.faceY = a.y;
      }
      clampToPitch(p);
      spendStamina(p, sprint, dt);
      continue;
    }
    const chaser = p.team === TEAM_HOME ? homeChaser : awayChaser;
    aiStep(state, p, chaser, dt, rng);
  }

  // Dribbling: the ball rides just ahead of its owner.
  if (ball.owner) {
    const o = ball.owner;
    ball.x = o.x + o.faceX * DRIBBLE_AHEAD;
    ball.y = o.y + o.faceY * DRIBBLE_AHEAD;
    ball.vx = 0;
    ball.vy = 0;
  }

  // When your team has the ball, you are the carrier: pass and shoot belong
  // to the player with the ball, not to a teammate chasing behind it.
  if (ball.owner && ball.owner.team === TEAM_HOME) state.controlled = ball.owner;

  // Catching: a slow loose ball near a player is trapped.
  if (!ball.owner && ball.z === 0) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed < 320) {
      let best = null;
      let bestD = CATCH_RADIUS;
      for (const p of players) {
        const d = dist(p, ball);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        ball.owner = best;
        ball.vx = 0;
        ball.vy = 0;
        best.flash = 0.15;
        switchControl(state);
      }
    }
  }

  // Tackling: an opponent close to the carrier can win the ball, with a cooldown.
  // An attempt only wins it half the time, so a carrier can ride a challenge.
  if (ball.owner) {
    const owner = ball.owner;
    for (const p of players) {
      if (p.team === owner.team || p.tackleTimer > 0) continue;
      if (dist(p, owner) < TACKLE_RADIUS && rng.next() < dt * 2.2) {
        p.tackleTimer = TACKLE_COOLDOWN;
        owner.tackleTimer = TACKLE_COOLDOWN;
        if (rng.next() < 0.5) {
          ball.owner = p;
          p.flash = 0.25;
          switchControl(state);
        }
        break;
      }
    }
  }
}

// Control switches to the teammate closest to the ball when possession changes.
export function switchControl(state) {
  const ball = state.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== TEAM_HOME || p.role === 'GK') continue;
    const d = dist(p, ball);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) state.controlled = best;
}
