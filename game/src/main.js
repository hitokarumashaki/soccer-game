// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between title, play, goal, paused and full-time screens.
//
// Query hooks, for testing and screenshots only:
//   ?seed=N        fixes the random pattern for a repeatable run
//   ?demo=1        the AI plays both teams, so the game plays itself
//   ?shot=name     stages one scene (kickoff|pass|goal|fulltime) and paints it twice,
//                  then sets window.__shotReady for a screenshot
//   ?test=goal     a ball rolls into the goal on its own; window.__testResult reports it
//   ?test=fulltime the clock starts at 3 seconds; window.__testResult reports full time
//   ?clock=N       start a live match with N seconds on the clock
import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { createMatch, SCREEN_PLAY, SCREEN_TITLE, startMatch, updateMatch } from './match.js';
import { updateBall } from './ball.js';
import { updatePlayers } from './players.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const test = params.get('test');
const demo = params.get('demo') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const clockParam = Number.parseFloat(params.get('clock') ?? '');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const state = createMatch(seed);
state.audio = audio;
// Handle for live inspection (tests, debugging): the match state, nothing more.
window.__game = state;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
state.best = readBest();

// A staged shot: paint the scene twice, then signal the screenshot is ready.
function runShot(name) {
  const scene = stageShot(name, state);
  let painted = 0;
  function paint() {
    renderer.draw(state);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
  return scene;
}

// A live test: start a real match, let it run, and report what happened.
function setupTest(kind) {
  startMatch(state);
  if (kind === 'goal') {
    // A loose ball already flying at the home goal, close to the line and
    // off-centre: it crosses before the keeper can reach it. This proves the
    // goal detection and the celebration, not the keeper's save.
    state.ball.owner = null;
    state.ball.x = 150;
    state.ball.y = 330;
    state.ball.vx = -560;
    state.ball.vy = 0;
    state.ball.vz = 40;
  }
  if (kind === 'fulltime') {
    state.clock = 3;
  }
  window.__testResult = 'running';
}

if (shot) {
  runShot(shot);
} else {
  if (test === 'goal') {
    setupTest('goal');
  } else if (test === 'fulltime') {
    setupTest('fulltime');
  } else if (demo) {
    startMatch(state);
  } else if (Number.isFinite(clockParam)) {
    startMatch(state);
    state.clock = clockParam;
  }

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    acc += elapsed;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      step(STEP);
      acc -= STEP;
      steps += 1;
    }
    if (steps === 5) acc = 0;
    renderer.draw(state);
    announce();
    // Debug hook (?dbg=1): mirror the clock, screen and score into the title so a
    // headless dump can observe the live match without a screenshot.
    if (params.get('dbg')) {
      document.title = `clock=${state.clock.toFixed(2)} screen=${state.screen} score=${state.score.home}-${state.score.away}`;
    }
    if (test === 'goal' && state.score.away === 1 && window.__testResult === 'running') {
      window.__testResult = `goal:away-scored:${state.score.home}-${state.score.away}`;
    }
    if (test === 'fulltime' && state.screen === 'fulltime' && window.__testResult === 'running') {
      window.__testResult = `fulltime:${state.score.home}-${state.score.away}:${state.result}`;
    }
    // Surface the test result in the DOM so a headless dump can read it.
    if (test && window.__testResult && window.__testResult !== 'running') {
      document.title = window.__testResult;
    }
    requestAnimationFrame(frame);
  }

  function step(dt) {
    updateMatch(state, input, dt);
    // The world only moves while the ball is in play: during a goal celebration
    // the players and the ball freeze for the banner.
    if (state.screen === SCREEN_PLAY) {
      updatePlayers(state, input, dt, demo);
      updateBall(state.ball, dt);
    }
  }

  // Keep the screen-reader status line in step with the screen and the score.
  let lastStatus = '';
  function announce() {
    const text =
      state.screen === SCREEN_TITLE
        ? 'Gol Kampung: tekan Enter untuk mulai.'
        : state.screen === 'fulltime'
          ? `Penuh waktu. ${state.result} Skor ${state.score.home} lawan ${state.score.away}.`
          : `Singa Merah ${state.score.home}, Elang Biru ${state.score.away}.`;
    if (text !== lastStatus) {
      lastStatus = text;
      status.textContent = text;
    }
  }

  // First interaction unlocks sound; M toggles mute.
  window.addEventListener('keydown', () => audio.unlock(), { once: true });
  window.addEventListener('mousedown', () => audio.unlock(), { once: true });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM') audio.toggleMute();
  });

  requestAnimationFrame(frame);
}
