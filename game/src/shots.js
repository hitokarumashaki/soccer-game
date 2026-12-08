// Shots: staged scenes for the screenshots, built from the game's own state.
// ?shot=kickoff|pass|goal|fulltime paints one fixed scene instead of running the
// loop, so each screenshot is a real render of the game's code, not a composite.
import { MATCH_SECONDS, PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PLAY, startMatch } from './match.js';
import { resetPositions } from './players.js';

function midY() {
  return PITCH.y + PITCH.h / 2;
}

export function stageShot(name, state) {
  startMatch(state);
  const ball = state.ball;
  const home = state.players.filter((p) => p.team === TEAM_HOME);
  const away = state.players.filter((p) => p.team === TEAM_AWAY);
  const fwHome = home.find((p) => p.role === 'FW');
  const fwAway = away.find((p) => p.role === 'FW');
  const mfHome = home.find((p) => p.role === 'MF');

  if (name === 'kickoff') {
    // Kickoff: both teams in formation, the ball on the centre spot, 0-0, 02:00.
    state.screen = SCREEN_PLAY;
    return { screen: SCREEN_PLAY, best: state.best };
  }

  if (name === 'pass') {
    // A pass travelling: the home midfielder has just played it up the wing, the
    // forward runs onto it, an away defender presses, clock at 01:12.
    state.screen = SCREEN_PLAY;
    state.clock = 72;
    mfHome.x = PITCH.x + 430;
    mfHome.y = midY() - 60;
    mfHome.faceX = 1;
    mfHome.faceY = -0.3;
    fwHome.x = PITCH.x + 690;
    fwHome.y = midY() - 140;
    ball.owner = null;
    ball.x = PITCH.x + 560;
    ball.y = midY() - 100;
    ball.vx = 430;
    ball.vy = -130;
    ball.trail = [
      { x: PITCH.x + 470, y: midY() - 72 },
      { x: PITCH.x + 500, y: midY() - 82 },
      { x: PITCH.x + 530, y: midY() - 91 },
    ];
    const dfAway = away.find((p) => p.role === 'DF');
    dfAway.x = PITCH.x + 640;
    dfAway.y = midY() - 90;
    state.controlled = fwHome;
    state.message = 'Umpan ke FW #5';
    state.messageT = 99;
    return { screen: SCREEN_PLAY, best: state.best };
  }

  if (name === 'goal') {
    // The goal moment: the ball has just crossed the away line, the crowd is
    // jumping, the GOOOL! banner is up, and the score reads 1-0.
    state.score.home = 1;
    state.score.away = 0;
    state.clock = 64;
    state.screen = SCREEN_GOAL;
    state.banner = 'GOOOL!';
    state.bannerT = 2.0;
    state.goalScorer = TEAM_HOME;
    state.crowd = 1;
    state.crowdJump = 1;
    ball.owner = null;
    ball.x = PITCH.x + PITCH.w + 18;
    ball.y = midY() - 10;
    ball.vx = 0;
    ball.vy = 0;
    fwHome.x = PITCH.x + PITCH.w - 120;
    fwHome.y = midY() - 60;
    const gkAway = away.find((p) => p.role === 'GK');
    gkAway.x = PITCH.x + PITCH.w - 30;
    gkAway.y = midY() + 90;
    state.controlled = fwHome;
    return { screen: SCREEN_GOAL, best: state.best };
  }

  if (name === 'fulltime') {
    // Full time: the result screen over a finished 2-1 match.
    state.score.home = 2;
    state.score.away = 1;
    state.clock = 0;
    state.result = 'SINGA MERAH MENANG!';
    state.screen = SCREEN_FULLTIME;
    resetPositions(state.players);
    ball.owner = null;
    ball.x = PITCH.x + PITCH.w / 2;
    ball.y = midY();
    return { screen: SCREEN_FULLTIME, best: state.best };
  }

  state.screen = SCREEN_PLAY;
  return { screen: SCREEN_PLAY, best: state.best };
}
