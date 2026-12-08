// Match: the state machine around the players and the ball.
// Screens: title -> play -> (goal banner) -> play ... -> fulltime (result) -> title.
// The clock runs only while the ball is in play; a goal pauses it for the celebration,
// then the conceding team kicks off. The crowd's excitement rises near a goal.
import { GOAL_BANNER_SECONDS, MATCH_SECONDS, PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';
import { createBall, crossedGoalLine, passBall, placeAtCentre, shootBall } from './ball.js';
import { createRandom } from './random.js';
import { bestPassTarget, createTeams, resetPositions, switchControl } from './players.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_GOAL = 'goal';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_PAUSED = 'paused';

export function createMatch(seed) {
  const players = createTeams();
  resetPositions(players);
  const state = {
    rng: createRandom(seed),
    players,
    ball: createBall(),
    screen: SCREEN_TITLE,
    prevScreen: SCREEN_PLAY,
    clock: MATCH_SECONDS,
    score: { home: 0, away: 0 },
    controlled: null,
    kickoffTeam: TEAM_HOME,
    banner: '',
    bannerT: 0,
    crowd: 0.25, // 0 quiet .. 1 roaring
    crowdJump: 0, // 0..1, how high the crowd is jumping right now
    result: '',
    best: 0,
    goalScorer: null,
    message: '',
    messageT: 0,
    audio: null, // set by main.js after the audio module is created
  };
  return state;
}

function kickoff(state, team) {
  state.kickoffTeam = team;
  resetPositions(state.players);
  placeAtCentre(state.ball);
  // The kicking team's forward takes the ball at the centre spot.
  const fw = state.players.find((p) => p.team === team && p.role === 'FW');
  state.ball.owner = fw;
  switchControl(state);
  // A short no-tackle window after every kickoff: the carrier gets a first touch
  // instead of being stripped by the midfielder standing 20 px away.
  for (const p of state.players) p.tackleTimer = 1.2;
  state.screen = SCREEN_PLAY;
}

export function startMatch(state) {
  state.score = { home: 0, away: 0 };
  state.clock = MATCH_SECONDS;
  state.result = '';
  state.message = '';
  state.messageT = 0;
  state.crowd = 0.25;
  kickoff(state, TEAM_HOME);
  if (state.audio) state.audio.whistle(1);
}

function celebrateGoal(state, scoredOn) {
  // scoredOn is the goal that was scored on: 'home' means away scored.
  const scorer = scoredOn === 'home' ? TEAM_AWAY : TEAM_HOME;
  if (scorer === TEAM_HOME) state.score.home += 1;
  else state.score.away += 1;
  state.goalScorer = scorer;
  state.banner = 'GOOOL!';
  state.bannerT = GOAL_BANNER_SECONDS;
  state.screen = SCREEN_GOAL;
  state.crowd = 1;
  state.crowdJump = 1;
  if (state.audio) {
    state.audio.cheer();
    state.audio.whistle(1);
  }
}

function endMatch(state) {
  state.screen = SCREEN_FULLTIME;
  const { home, away } = state.score;
  if (home > away) state.result = 'SINGA MERAH MENANG!';
  else if (away > home) state.result = 'ELANG BIRU MENANG!';
  else state.result = 'SERI!';
  if (state.audio) state.audio.whistle(3);
  const total = home + away;
  if (total > state.best) {
    state.best = total;
    try {
      window.localStorage.setItem('gol-kampung-best', String(total));
    } catch {
      // Best score is decoration; a failure here never stops the game.
    }
  }
}

// Pass and shoot, read once per step so a held key never fires twice.
function playActions(state, input) {
  const ctrl = state.controlled;
  const ball = state.ball;
  if (!ctrl || ball.owner !== ctrl) return;
  const click = input.takeClickPass();
  if (click) {
    // Mouse: pass toward the clicked spot on the pitch.
    const dx = click.x - ctrl.x;
    const dy = click.y - ctrl.y;
    const len = Math.hypot(dx, dy) || 1;
    passBall(ball, ctrl, ctrl.x + (dx / len) * 260, ctrl.y + (dy / len) * 260);
    state.message = 'Umpan ke titik klik';
    state.messageT = 1.2;
    if (state.audio) state.audio.kick();
    return;
  }
  if (input.take('pass')) {
    const target = bestPassTarget(state.players, ctrl, ctrl.faceX, ctrl.faceY);
    if (target) {
      passBall(ball, ctrl, target.x, target.y);
      state.message = `Umpan ke ${target.role} #${target.number}`;
      state.messageT = 1.2;
    } else {
      passBall(ball, ctrl, ctrl.x + ctrl.faceX * 220, ctrl.y + ctrl.faceY * 220);
    }
    if (state.audio) state.audio.kick();
    return;
  }
  if (input.take('shoot')) {
    const gx = ctrl.team.key === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    const gy = PITCH.y + PITCH.h / 2 + (ctrl.y - (PITCH.y + PITCH.h / 2)) * 0.25;
    shootBall(ball, ctrl, gx, gy);
    state.message = 'Tendangan keras!';
    state.messageT = 1.2;
    if (state.audio) state.audio.kick();
  }
}

// One fixed step of the match. Input actions are read here, the world moves in
// players.js and ball.js, and the clock and goals are settled here.
export function updateMatch(state, input, dt) {
  if (state.screen === SCREEN_TITLE) {
    if (input.take('confirm')) startMatch(state);
    return;
  }
  if (state.screen === SCREEN_FULLTIME) {
    if (input.take('confirm')) {
      state.screen = SCREEN_TITLE;
      state.banner = '';
    }
    return;
  }
  if (state.screen === SCREEN_PAUSED) {
    if (input.take('pause') || input.take('confirm')) state.screen = state.prevScreen;
    return;
  }
  if (input.take('pause')) {
    state.prevScreen = state.screen;
    state.screen = SCREEN_PAUSED;
    return;
  }

  if (state.screen === SCREEN_GOAL) {
    state.bannerT -= dt;
    state.crowdJump = Math.max(0, state.crowdJump - dt * 0.5);
    if (state.bannerT <= 0) {
      state.banner = '';
      const conceded = state.goalScorer === TEAM_HOME ? TEAM_AWAY : TEAM_HOME;
      kickoff(state, conceded);
    }
    return;
  }

  // SCREEN_PLAY: the clock runs, the players move, the ball moves, goals settle.
  state.clock = Math.max(0, state.clock - dt);
  if (state.clock <= 0) {
    endMatch(state);
    return;
  }

  // Crowd excitement: high when the ball is near either goal, low at midfield.
  const ball = state.ball;
  const nearGoal = Math.min(Math.abs(ball.x - PITCH.x), Math.abs(ball.x - (PITCH.x + PITCH.w)));
  const target = nearGoal < 240 ? 0.8 : 0.3;
  state.crowd += (target - state.crowd) * dt * 1.5;
  if (state.messageT > 0) state.messageT -= dt;

  playActions(state, input);

  const scoredOn = crossedGoalLine(ball);
  if (scoredOn) {
    celebrateGoal(state, scoredOn);
  }
}
