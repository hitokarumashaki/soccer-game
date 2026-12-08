// Config: every number and name the game runs on, in one place.
// Canvas is 1280x800 so the whole pitch, both crowds and the scoreboard fit one screen.
export const CANVAS_W = 1280;
export const CANVAS_H = 800;

// The pitch: x 140..1140, y 120..680. Goals sit on the left and right edges.
export const PITCH = { x: 140, y: 120, w: 1000, h: 560 };
export const GOAL_HALF = 80; // goal mouth half-height in px (mouth is 160 px tall)
export const GOAL_DEPTH = 26; // how far the goal box sticks out past the pitch line

// A match is one half of 120 seconds; the clock counts down and the match ends at 0.
export const MATCH_SECONDS = 120;

// Teams: original names, original kits. No commercial club is named or copied.
export const TEAM_HOME = {
  key: 'home',
  name: 'SINGA MERAH',
  short: 'SINGA',
  shirt: '#d8402f',
  shorts: '#f4f1e8',
  socks: '#d8402f',
  gkShirt: '#f5b301',
  text: '#ffffff',
};
export const TEAM_AWAY = {
  key: 'away',
  name: 'ELANG BIRU',
  short: 'ELANG',
  shirt: '#2563d8',
  shorts: '#f4f1e8',
  socks: '#2563d8',
  gkShirt: '#22a06b',
  text: '#ffffff',
};

export const STADIUM_NAME = 'STADION SAWAH';
export const GAME_TITLE = 'GOL KAMPUNG';

// Movement and ball numbers, tuned so a pass visibly travels and a shot rises.
export const PLAYER_RADIUS = 14;
export const BALL_RADIUS = 8;
export const WALK_SPEED = 175; // px per second
export const SPRINT_MULT = 1.45; // sprint is faster but drains stamina
export const SPRINT_DRAIN = 30; // stamina points per second while sprinting
export const STAMINA_REGEN = 20; // stamina points per second while not sprinting
export const CHASER_SPRINT_MIN = 30; // a pressing chaser only sprints above this stamina, then walks and recovers instead of running dry
export const TIRED_BELOW = 25; // below this stamina a player runs slower
export const TIRED_MULT = 0.85;
export const PASS_SPEED = 430;
export const SHOT_SPEED = 560;
export const SHOT_RISE = 110; // starting upward speed of a shot, in height units
export const BALL_FRICTION = 0.55; // ball speed lost per second (fraction)
export const DRIBBLE_AHEAD = 16; // ball sits this far ahead of its owner
export const CATCH_RADIUS = 24; // a loose ball this close is caught
export const TACKLE_RADIUS = 21;
export const TACKLE_COOLDOWN = 0.8;
export const GOAL_BANNER_SECONDS = 2.4; // celebration pause before the next kickoff
export const BEST_KEY = 'gol-kampung-best';
export const STEP = 1 / 60; // fixed simulation step, in seconds
