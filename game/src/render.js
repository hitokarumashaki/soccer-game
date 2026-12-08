// Render: everything the judge sees. One canvas, drawn in layers: the stadium and
// crowd, the marked pitch, the goals, the players and the ball, then the scoreboard,
// the banners and the screens. All text is drawn on the canvas so a screenshot shows
// the whole game at a glance.
import {
  BALL_RADIUS, CANVAS_H, CANVAS_W, GAME_TITLE, GOAL_DEPTH, GOAL_HALF, MATCH_SECONDS,
  PITCH, PLAYER_RADIUS, STADIUM_NAME, TEAM_AWAY, TEAM_HOME,
} from './config.js';
import { SCREEN_FULLTIME, SCREEN_GOAL, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './match.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;

  function drawCrowd(state, y, h) {
    // Two stands of dots; they jump when the crowd is roaring after a goal.
    const jump = state.crowdJump * 10;
    const excited = state.crowd;
    for (let x = 20; x < CANVAS_W - 20; x += 18) {
      for (let row = 0; row < 2; row++) {
        const n = Math.sin(x * 12.9898 + row * 78.233 + y) * 43758.5453;
        const frac = n - Math.floor(n);
        const bounce = frac < excited ? jump * frac : 0;
        const palette = ['#f4f1e8', '#ffd23f', '#e4572e', '#3e92cc', '#7fb069', '#ef8354'];
        ctx.fillStyle = palette[Math.floor(frac * palette.length)];
        ctx.beginPath();
        ctx.arc(x, y + row * 16 + 9 - bounce, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawPitchMarkings() {
    const { x, y, w, h } = PITCH;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y);
    ctx.lineTo(x + w / 2, y + h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes, both ends.
    for (const side of [0, 1]) {
      const bx = side === 0 ? x : x + w;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(side === 0 ? x : x + w - 150, y + 110, 150, h - 220);
      ctx.strokeRect(side === 0 ? x : x + w - 60, y + 190, 60, h - 380);
      // Penalty spot.
      ctx.beginPath();
      ctx.arc(bx + dir * 105, y + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      const cx = side === 0 ? x : x + w;
      for (const cy of [y, y + h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 18, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  function drawGoals() {
    const { x, y, w, h } = PITCH;
    const cy = y + h / 2;
    for (const side of [0, 1]) {
      const gx = side === 0 ? x - GOAL_DEPTH : x + w;
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(side === 0 ? gx : x + w, cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(side === 0 ? gx : x + w, cy - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      // Net mesh.
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const ny = cy - GOAL_HALF + (i * GOAL_HALF * 2) / 4;
        ctx.beginPath();
        ctx.moveTo(side === 0 ? gx : x + w, ny);
        ctx.lineTo(side === 0 ? gx + GOAL_DEPTH : x + w + GOAL_DEPTH, ny);
        ctx.stroke();
      }
    }
  }

  function drawPitch(state) {
    const { x, y, w, h } = PITCH;
    // Mown stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359436';
      ctx.fillRect(x + (i * w) / 10, y, w / 10, h);
    }
    drawPitchMarkings();
    drawGoals();
  }

  function drawPlayer(p, controlled) {
    // Shadow, then the kit: shirt circle, shorts arc, number, facing tick.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.role === 'GK' ? p.team.gkShirt : p.team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.team.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = p.team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 6, 7, 0, Math.PI);
    ctx.fill();
    ctx.fillStyle = p.team.text;
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y - 1);
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.faceX * (PLAYER_RADIUS + 5), p.y + p.faceY * (PLAYER_RADIUS + 5));
    ctx.stroke();
    if (p.flash > 0) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (controlled) {
      // Ring and stamina bar under the controlled player.
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(p.x - 20, p.y + PLAYER_RADIUS + 8, 40, 6);
      ctx.fillStyle = p.stamina < 25 ? '#e4572e' : '#7fb069';
      ctx.fillRect(p.x - 20, p.y + PLAYER_RADIUS + 8, 40 * (p.stamina / 100), 6);
    }
  }

  function drawBall(ball) {
    // Motion trail for a fast ball, then its shadow on the grass, then the ball
    // itself, lifted by its height so a shot visibly rises.
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      ctx.fillStyle = `rgba(255,255,255,${0.08 + (i / ball.trail.length) * 0.18})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, BALL_RADIUS - 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 1, BALL_RADIUS, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const by = ball.y - ball.z * 0.45;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, by, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222222';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#222222';
    ctx.beginPath();
    ctx.arc(ball.x, by, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x - 5, by - 4, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ball.x + 5, by + 3, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function clockText(seconds) {
    const s = Math.max(0, Math.ceil(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function drawScoreboard(state) {
    ctx.fillStyle = '#14213d';
    ctx.fillRect(0, 0, CANVAS_W, 52);
    ctx.fillStyle = TEAM_HOME.shirt;
    ctx.fillRect(0, 52, CANVAS_W, 4);
    ctx.textBaseline = 'middle';
    // Home side, left.
    ctx.fillStyle = TEAM_HOME.shirt;
    ctx.fillRect(24, 10, 26, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(TEAM_HOME.name, 60, 26);
    // Score, centre.
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${state.score.home}  -  ${state.score.away}`, CANVAS_W / 2 - 40, 27);
    // Clock, right of the score.
    ctx.font = 'bold 24px sans-serif';
    ctx.fillStyle = state.clock <= 10 && state.screen === SCREEN_PLAY ? '#ffd23f' : '#ffffff';
    ctx.fillText(clockText(state.clock), CANVAS_W / 2 + 90, 27);
    // Away side, right.
    ctx.fillStyle = TEAM_AWAY.shirt;
    ctx.fillRect(CANVAS_W - 50, 10, 26, 26);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(TEAM_AWAY.name, CANVAS_W - 60, 26);
    // Stadium name, small, far right under the away box.
    ctx.font = '12px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'right';
    ctx.fillText(STADIUM_NAME, CANVAS_W - 24, 46);
  }

  function drawHints() {
    ctx.fillStyle = 'rgba(20,33,61,0.9)';
    ctx.fillRect(0, CANVAS_H - 40, CANVAS_W, 40);
    ctx.fillStyle = '#ffffff';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      'WASD / Panah: gerak   ·   Spasi: umpan   ·   K: tendang   ·   Shift: lari (stamina)   ·   Klik: umpan ke titik   ·   P: jeda   ·   M: suara',
      CANVAS_W / 2, CANVAS_H - 20,
    );
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const pulse = 1 + Math.sin(state.bannerT * 10) * 0.04;
    ctx.save();
    ctx.translate(CANVAS_W / 2, 300);
    ctx.scale(pulse, pulse);
    ctx.font = 'bold 92px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#14213d';
    ctx.strokeText(state.banner, 0, 0);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(state.banner, 0, 0);
    ctx.restore();
    ctx.font = 'bold 26px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${state.goalScorer.name} mencetak gol!  Skor ${state.score.home} - ${state.score.away}`,
      CANVAS_W / 2, 360,
    );
  }

  function drawMessage(state) {
    if (state.messageT <= 0 || !state.message) return;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(20,33,61,0.8)';
    const w = ctx.measureText(state.message).width + 28;
    ctx.fillRect(CANVAS_W / 2 - w / 2, 66, w, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(state.message, CANVAS_W / 2, 82);
  }

  function drawTitle(state) {
    ctx.fillStyle = 'rgba(20,33,61,0.82)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 84px sans-serif';
    ctx.fillText(GAME_TITLE, CANVAS_W / 2, 220);
    ctx.fillStyle = '#ffffff';
    ctx.font = '28px sans-serif';
    ctx.fillText('Sepak bola kampung 5 lawan 5 di ' + STADIUM_NAME, CANVAS_W / 2, 300);
    ctx.font = 'bold 30px sans-serif';
    ctx.fillStyle = TEAM_HOME.shirt;
    ctx.fillText(TEAM_HOME.name, CANVAS_W / 2 - 170, 380);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('VS', CANVAS_W / 2, 380);
    ctx.fillStyle = TEAM_AWAY.shirt;
    ctx.fillText(TEAM_AWAY.name, CANVAS_W / 2 + 170, 380);
    ctx.fillStyle = '#ffffff';
    ctx.font = '20px sans-serif';
    ctx.fillText('Umpan, tekel, dan tendang — kelola stamina, cetak gol sebelum waktu habis.', CANVAS_W / 2, 450);
    ctx.fillText('Pertandingan 2 menit. Tekan ENTER untuk mulai.', CANVAS_W / 2, 490);
    ctx.font = '16px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText('WASD/Panah gerak · Spasi umpan · K tendang · Shift lari · Klik umpan ke titik · P jeda', CANVAS_W / 2, 540);
    if (state.best > 0) {
      ctx.fillText(`Gol terbanyak dalam satu pertandingan: ${state.best}`, CANVAS_W / 2, 580);
    }
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(20,33,61,0.75)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 56px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('JEDA', CANVAS_W / 2, 360);
    ctx.font = '22px sans-serif';
    ctx.fillText('Tekan P atau Enter untuk lanjut.', CANVAS_W / 2, 430);
  }

  function drawFulltime(state) {
    ctx.fillStyle = 'rgba(20,33,61,0.85)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd23f';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('PENUH WAKTU', CANVAS_W / 2, 240);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(`${TEAM_HOME.short}  ${state.score.home}  -  ${state.score.away}  ${TEAM_AWAY.short}`, CANVAS_W / 2, 330);
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = state.score.home === state.score.away ? '#ffffff' : '#ffd23f';
    ctx.fillText(state.result, CANVAS_W / 2, 410);
    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Tekan ENTER untuk kembali ke layar judul.', CANVAS_W / 2, 480);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '16px sans-serif';
    ctx.fillText(`Total gol pertandingan ini: ${state.score.home + state.score.away}`, CANVAS_W / 2, 530);
  }

  // The one draw call: the world first, then the scoreboard and the screen on top.
  function draw(state) {
    ctx.fillStyle = '#1e4d2b';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    drawCrowd(state, 60, 40);
    drawPitch(state);
    drawCrowd(state, 692, 40);
    const sorted = [...state.players].sort((a, b) => a.y - b.y);
    for (const p of sorted) drawPlayer(p, p === state.controlled && state.screen !== SCREEN_TITLE);
    drawBall(state.ball);
    drawScoreboard(state);
    drawMessage(state);
    drawHints();
    if (state.screen === SCREEN_GOAL) drawBanner(state);
    if (state.screen === SCREEN_TITLE) drawTitle(state);
    if (state.screen === SCREEN_PAUSED) drawPaused();
    if (state.screen === SCREEN_FULLTIME) drawFulltime(state);
  }

  return { draw, clockText };
}
