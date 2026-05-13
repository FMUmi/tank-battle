const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width;
const H = canvas.height;
const TILE = 40;
const COLS = W / TILE;
const ROWS = H / TILE;

// --- Map layout: 0=empty, 1=brick, 2=steel, 3=base ---
const MAP_TEMPLATE = [
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,1,1,0,1,1,0,1,1,0,1,1,0,0,0],
  [0,1,0,0,0,1,0,1,0,0,0,1,0,0,0],
  [0,0,0,2,0,0,0,0,0,2,0,0,0,0,0],
  [0,1,0,0,0,1,0,1,0,0,0,1,0,0,0],
  [0,1,1,0,1,1,0,1,1,0,1,1,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,1,1,0,0,0,2,0,0,0,1,1,0,0,0],
  [0,1,0,0,1,0,0,0,1,0,0,1,0,0,0],
  [0,0,0,0,1,0,0,0,1,0,0,0,0,0,0],
  [0,1,0,0,0,0,2,0,0,0,0,1,0,0,0],
  [0,1,1,0,0,0,0,0,0,0,1,1,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,1,1,0,1,1,0,1,1,0,1,1,0,0],
  [0,0,0,0,0,0,3,0,0,0,0,0,0,0,0],
];

let map = MAP_TEMPLATE.map(row => [...row]);
let playerTank = null, enemies = [], bullets = [];
let score = 0, lives = 3, level = 1, gameState = 'start', spawnTimer = 0, spawnCount = 0;

const DIRS = {
  up:    { dx: 0, dy: -1, angle: 0 },
  down:  { dx: 0, dy:  1, angle: Math.PI },
  left:  { dx: -1, dy: 0, angle: -Math.PI / 2 },
  right: { dx:  1, dy: 0, angle:  Math.PI / 2 },
};

const keys = {};
document.addEventListener('keydown', e => { keys[e.code] = true; });
document.addEventListener('keyup',   e => { keys[e.code] = false; });

// --- Overlay ---
const overlay    = document.getElementById('overlay');
const overlayBtn = document.getElementById('overlay-btn');
const overlayTitle = document.getElementById('overlay-title');
const overlayMsg   = document.getElementById('overlay-msg');

function showOverlay(title, msg, btn) {
  overlayTitle.textContent = title;
  overlayMsg.textContent   = msg;
  overlayBtn.textContent   = btn;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

overlayBtn.addEventListener('click', () => {
  hideOverlay();
  if (gameState === 'dead' || gameState === 'win') initGame();
  else startGame();
});

// --- Init ---
function initGame() {
  score = 0;
  lives = 3;
  level = 1;
  startLevel();
}

function startLevel() {
  map = MAP_TEMPLATE.map(row => [...row]);
  spawnCount = 0;
  spawnTimer = 0;
  enemies = [];
  bullets = [];
  gameState = 'playing';

  // Player starts at col4, row12 (confirmed open in MAP_TEMPLATE)
  playerTank = {
    x: 4 * TILE + TILE / 2,
    y: 12 * TILE + TILE / 2,
    dir: 'up',
    speed: 2,
    size: 30,
    cooldown: 0,
    color: '#4fc3f7',
    isPlayer: true,
  };

  updateHUD();
}

function updateHUD() {
  document.getElementById('score').textContent = score;
  document.getElementById('lives').textContent = lives;
  document.getElementById('level').textContent = level;
}

// --- Tank drawing ---
function drawTank(t) {
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(DIRS[t.dir].angle);

  // Body
  ctx.fillStyle = t.color;
  ctx.fillRect(-12, -14, 24, 28);

  // Treads
  ctx.fillStyle = darken(t.color, 0.5);
  ctx.fillRect(-16, -14, 5, 28);
  ctx.fillRect( 11, -14, 5, 28);

  // Turret
  ctx.fillStyle = t.color;
  ctx.beginPath();
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.fill();

  // Barrel
  ctx.fillStyle = darken(t.color, 0.7);
  ctx.fillRect(-3, -18, 6, 18);

  ctx.restore();
}

function darken(hex, factor) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgb(${Math.floor(r*factor)},${Math.floor(g*factor)},${Math.floor(b*factor)})`;
}

// --- Map drawing ---
function drawMap() {
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const cell = map[row][col];
      const x = col * TILE;
      const y = row * TILE;
      if (cell === 1) {
        ctx.fillStyle = '#b5651d';
        ctx.fillRect(x+1, y+1, TILE-2, TILE-2);
        // brick lines
        ctx.strokeStyle = '#8b3a0f';
        ctx.lineWidth = 1;
        ctx.strokeRect(x+1, y+1, TILE-2, TILE-2);
        ctx.beginPath();
        ctx.moveTo(x+1, y+TILE/2); ctx.lineTo(x+TILE-1, y+TILE/2);
        ctx.moveTo(x+TILE/2, y+1); ctx.lineTo(x+TILE/2, y+TILE/2);
        ctx.moveTo(x+TILE/4, y+TILE/2); ctx.lineTo(x+TILE/4, y+TILE-1);
        ctx.moveTo(x+3*TILE/4, y+TILE/2); ctx.lineTo(x+3*TILE/4, y+TILE-1);
        ctx.stroke();
      } else if (cell === 2) {
        ctx.fillStyle = '#607d8b';
        ctx.fillRect(x+1, y+1, TILE-2, TILE-2);
        ctx.strokeStyle = '#37474f';
        ctx.lineWidth = 2;
        ctx.strokeRect(x+2, y+2, TILE-4, TILE-4);
      } else if (cell === 3) {
        // Base (eagle)
        ctx.fillStyle = '#ffd700';
        ctx.fillRect(x+4, y+4, TILE-8, TILE-8);
        ctx.fillStyle = '#1a1a2e';
        ctx.font = `${TILE-10}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('★', x + TILE/2, y + TILE/2);
      }
    }
  }
}

// --- Collision helpers ---
function tileAt(px, py) {
  const col = Math.floor(px / TILE);
  const row = Math.floor(py / TILE);
  if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return -1;
  return map[row][col];
}

function isSolid(cell) { return cell === 1 || cell === 2 || cell === 3; }

function tankCanMove(tank, nx, ny) {
  const half = tank.size / 2 - 2;
  const corners = [
    [nx - half, ny - half],
    [nx + half, ny - half],
    [nx - half, ny + half],
    [nx + half, ny + half],
  ];
  for (const [cx, cy] of corners) {
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) return false;
    if (isSolid(tileAt(cx, cy))) return false;
  }
  return true;
}

// --- Movement ---
function moveTank(tank, dir) {
  const d = DIRS[dir];
  const nx = tank.x + d.dx * tank.speed;
  const ny = tank.y + d.dy * tank.speed;
  if (tankCanMove(tank, nx, ny)) {
    tank.x = nx;
    tank.y = ny;
  }
  tank.dir = dir;
}

// --- Shooting ---
function shoot(tank) {
  if (tank.cooldown > 0) return;
  const d = DIRS[tank.dir];
  bullets.push({
    x: tank.x + d.dx * 18,
    y: tank.y + d.dy * 18,
    dx: d.dx * 6,
    dy: d.dy * 6,
    owner: tank.isPlayer ? 'player' : 'enemy',
    size: 5,
  });
  tank.cooldown = 30;
}

// --- Enemy AI ---
const ENEMY_COLORS = ['#ef5350', '#ff7043', '#ce93d8'];

function spawnEnemy() {
  const spawnPoints = [[0,0],[7,0],[14,0]];
  const sp = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
  enemies.push({
    x: sp[0] * TILE + TILE / 2,
    y: sp[1] * TILE + TILE / 2,
    dir: 'down',
    speed: 1 + level * 0.3,
    size: 30,
    cooldown: 0,
    color: ENEMY_COLORS[Math.floor(Math.random() * ENEMY_COLORS.length)],
    aiTimer: 0,
    aiDir: 'down',
    health: level > 2 ? 2 : 1,
    isPlayer: false,
  });
  spawnCount++;
}

function updateEnemy(e) {
  e.cooldown = Math.max(0, e.cooldown - 1);
  e.aiTimer--;

  if (e.aiTimer <= 0) {
    // Pick direction toward player sometimes
    const dirs = ['up','down','left','right'];
    if (Math.random() < 0.5) {
      const dx = playerTank.x - e.x;
      const dy = playerTank.y - e.y;
      e.aiDir = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? 'right' : 'left')
        : (dy > 0 ? 'down' : 'up');
    } else {
      e.aiDir = dirs[Math.floor(Math.random() * 4)];
    }
    e.aiTimer = 30 + Math.floor(Math.random() * 60);
  }

  moveTank(e, e.aiDir);

  // Random shoot
  if (e.cooldown === 0 && Math.random() < 0.02) shoot(e);
}

// --- Bullet update ---
function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.dx;
    b.y += b.dy;

    // Wall bounds
    if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) {
      bullets.splice(i, 1);
      continue;
    }

    // Tile collision
    const cell = tileAt(b.x, b.y);
    if (cell === 1) {
      // Destroy brick
      const col = Math.floor(b.x / TILE);
      const row = Math.floor(b.y / TILE);
      map[row][col] = 0;
      bullets.splice(i, 1);
      continue;
    }
    if (cell === 2) {
      bullets.splice(i, 1);
      continue;
    }
    if (cell === 3) {
      // Base destroyed => game over
      bullets.splice(i, 1);
      endGame(false);
      return;
    }

    // Hit enemy
    if (b.owner === 'player') {
      let hit = false;
      for (let j = enemies.length - 1; j >= 0; j--) {
        if (dist(b, enemies[j]) < 20) {
          enemies[j].health--;
          if (enemies[j].health <= 0) {
            score += 100 * level;
            enemies.splice(j, 1);
          }
          bullets.splice(i, 1);
          hit = true;
          updateHUD();
          break;
        }
      }
      if (hit) continue;
    }

    // Hit player
    if (b.owner === 'enemy' && dist(b, playerTank) < 20) {
      bullets.splice(i, 1);
      lives--;
      updateHUD();
      if (lives <= 0) {
        endGame(false);
        return;
      }
      // Respawn player
      playerTank.x = 4 * TILE + TILE / 2;
      playerTank.y = 12 * TILE + TILE / 2;
      playerTank.dir = 'up';
    }
  }
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// --- Game end ---
function endGame(win) {
  gameState = win ? 'win' : 'dead';
  if (win) {
    showOverlay('关卡完成！', `得分: ${score}  |  下一关即将开始`, '继续');
  } else {
    showOverlay('游戏结束', `最终得分: ${score}`, '重新开始');
  }
}

// --- Main loop ---
let lastTime = 0;
function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;

  ctx.clearRect(0, 0, W, H);
  if (map) drawMap();

  if (gameState === 'playing') {
    // Player input
    playerTank.cooldown = Math.max(0, playerTank.cooldown - 1);
    if (keys['ArrowUp'])    moveTank(playerTank, 'up');
    if (keys['ArrowDown'])  moveTank(playerTank, 'down');
    if (keys['ArrowLeft'])  moveTank(playerTank, 'left');
    if (keys['ArrowRight']) moveTank(playerTank, 'right');
    if (keys['Space'])      shoot(playerTank);

    // Enemy spawn
    const maxEnemies = 4 + level;
    const totalEnemies = 5 + level * 3;
    spawnTimer--;
    if (spawnTimer <= 0 && spawnCount < totalEnemies && enemies.length < maxEnemies) {
      spawnEnemy();
      spawnTimer = 120;
    }

    enemies.forEach(updateEnemy);
    updateBullets();

    // Win condition
    if (spawnCount >= (5 + level * 3) && enemies.length === 0) {
      level++;
      updateHUD();
      if (level > 5) {
        score += 1000;
        endGame(true);
      } else {
        showOverlay(`关卡 ${level}`, `准备好了吗？`, '开始');
        gameState = 'between';
      }
    }
  }

  // Draw tanks
  if (playerTank) drawTank(playerTank);
  enemies.forEach(drawTank);

  // Draw bullets
  bullets.forEach(b => {
    ctx.fillStyle = b.owner === 'player' ? '#fff176' : '#ff5252';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
    ctx.fill();
  });

  requestAnimationFrame(loop);
}

function startGame() {
  if (gameState === 'between') {
    startLevel();
    return;
  }
  initGame();
}

// Boot
showOverlay('坦克大战', '用方向键移动，空格键射击，保护基地！', '开始游戏');
gameState = 'start';
requestAnimationFrame(loop);
