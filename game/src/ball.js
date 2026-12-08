// Ball: position, velocity and height. A shot rises (z) and falls back under gravity;
// the shadow stays on the grass so the rise reads. The ball bounces off the touchlines
// and goal lines, except through an open goal mouth, where it is a goal.
import { BALL_FRICTION, BALL_RADIUS, GOAL_DEPTH, GOAL_HALF, PASS_SPEED, PITCH, SHOT_RISE, SHOT_SPEED } from './config.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    z: 0,
    vz: 0,
    vx: 0,
    vy: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null,
    trail: [], // recent positions, drawn as a motion trail at speed
  };
}

function inMouth(y) {
  const cy = PITCH.y + PITCH.h / 2;
  return Math.abs(y - cy) < GOAL_HALF - BALL_RADIUS;
}

export function updateBall(ball, dt) {
  if (ball.owner) return; // a dribbled ball moves with its owner
  const decay = Math.max(0, 1 - BALL_FRICTION * dt);
  ball.vx *= decay;
  ball.vy *= decay;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: a shot rises, then gravity brings it back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 260 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // Bounce off the touchlines (top and bottom of the pitch).
  if (ball.y < PITCH.y + BALL_RADIUS) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.6;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_RADIUS) {
    ball.y = PITCH.y + PITCH.h - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.6;
  }
  // Goal lines: bounce unless the ball is inside a goal mouth.
  if (ball.x < PITCH.x + BALL_RADIUS && !inMouth(ball.y)) {
    ball.x = PITCH.x + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_RADIUS && !inMouth(ball.y)) {
    ball.x = PITCH.x + PITCH.w - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }
  // Keep the motion trail short: only fast balls leave one.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 240) {
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 8) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }
}

// Which goal, if any, the ball has crossed into: 'home' means the home goal was scored
// on (away scores), 'away' the other way, null when the ball is still in play.
export function crossedGoalLine(ball) {
  if (ball.x < PITCH.x - GOAL_DEPTH && inMouth(ball.y)) return 'home';
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH && inMouth(ball.y)) return 'away';
  return null;
}

// A pass: the ball leaves its owner toward a point at pass speed, on the grass.
export function passBall(ball, from, tx, ty) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * PASS_SPEED;
  ball.vy = (dy / len) * PASS_SPEED;
  ball.z = 0;
  ball.vz = 0;
  ball.lastTouch = from;
}

// A shot: faster than a pass, and it rises off the grass so it reads at speed.
export function shootBall(ball, from, tx, ty) {
  const dx = tx - from.x;
  const dy = ty - from.y;
  const len = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.vx = (dx / len) * SHOT_SPEED;
  ball.vy = (dy / len) * SHOT_SPEED;
  ball.z = 2;
  ball.vz = SHOT_RISE;
  ball.lastTouch = from;
}

// Place the ball at the centre spot for a kickoff.
export function placeAtCentre(ball) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = PITCH.y + PITCH.h / 2;
  ball.z = 0;
  ball.vz = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.trail = [];
}
