const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

let W, H;
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

// ---- Estado ----
const player = { x: W/2, y: H/2, r: 16, speed: 220, hp: 100, aim: {x:1, y:0} };
const bullets = [];
const enemies = [];
let shootCooldown = 0;

// ---- Joystick virtual (canto inferior esquerdo) ----
const joy = {
  baseX: 100, baseY: H - 100,
  radius: 60,
  knobX: 100, knobY: H - 100,
  active: false,
  touchId: null,
  dx: 0, dy: 0
};

// ---- Botão de tiro (canto inferior direito) ----
const shootBtn = {
  x: W - 100, y: H - 100,
  radius: 55,
  active: false,
  touchId: null
};

function repositionControls() {
  joy.baseX = 100;
  joy.baseY = H - 100;
  joy.knobX = joy.baseX;
  joy.knobY = joy.baseY;
  shootBtn.x = W - 100;
  shootBtn.y = H - 100;
}
repositionControls();
window.addEventListener("resize", repositionControls);

// ---- Touch events ----
function getTouchPos(t) {
  const rect = canvas.getBoundingClientRect();
  return { x: t.clientX - rect.left, y: t.clientY - rect.top };
}

canvas.addEventListener("touchstart", (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const p = getTouchPos(t);

    // tocou na área do joystick?
    if (!joy.active && Math.hypot(p.x - joy.baseX, p.y - joy.baseY) < joy.radius * 2) {
      joy.active = true;
      joy.touchId = t.identifier;
      joy.baseX = p.x;
      joy.baseY = p.y;
      joy.knobX = p.x;
      joy.knobY = p.y;
      continue;
    }

    // tocou no botão de tiro?
    if (!shootBtn.active && Math.hypot(p.x - shootBtn.x, p.y - shootBtn.y) < shootBtn.radius * 1.5) {
      shootBtn.active = true;
      shootBtn.touchId = t.identifier;
      continue;
    }
  }
}, { passive: false });

canvas.addEventListener("touchmove", (e) => {
  e.preventDefault();
  for (const t of e.changedTouches) {
    const p = getTouchPos(t);

    if (joy.active && t.identifier === joy.touchId) {
      let dx = p.x - joy.baseX;
      let dy = p.y - joy.baseY;
      const dist = Math.hypot(dx, dy);
      if (dist > joy.radius) {
        dx = dx / dist * joy.radius;
        dy = dy / dist * joy.radius;
      }
      joy.knobX = joy.baseX + dx;
      joy.knobY = joy.baseY + dy;
      joy.dx = dx / joy.radius;
      joy.dy = dy / joy.radius;
    }
  }
}, { passive: false });

function endTouch(e) {
  for (const t of e.changedTouches) {
    if (joy.active && t.identifier === joy.touchId) {
      joy.active = false;
      joy.touchId = null;
      joy.dx = 0; joy.dy = 0;
      joy.knobX = joy.baseX;
      joy.knobY = joy.baseY;
    }
    if (shootBtn.active && t.identifier === shootBtn.touchId) {
      shootBtn.active = false;
      shootBtn.touchId = null;
    }
  }
}
canvas.addEventListener("touchend", endTouch);
canvas.addEventListener("touchcancel", endTouch);

// ---- Spawn de inimigos ----
function spawnEnemy() {
  const edge = Math.floor(Math.random() * 4);
  let x, y;
  if (edge === 0) { x = Math.random()*W; y = -20; }
  if (edge === 1) { x = Math.random()*W; y = H+20; }
  if (edge === 2) { x = -20; y = Math.random()*H; }
  if (edge === 3) { x = W+20; y = Math.random()*H; }
  enemies.push({ x, y, r: 16, speed: 90, hp: 3 });
}
setInterval(spawnEnemy, 1500);

// ---- Loop ----
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

function update(dt) {
  // movimento pelo joystick
  if (joy.active && (joy.dx !== 0 || joy.dy !== 0)) {
    const len = Math.hypot(joy.dx, joy.dy);
    const nx = joy.dx / len;
    const ny = joy.dy / len;
    player.x += nx * player.speed * dt;
    player.y += ny * player.speed * dt;
    player.aim = { x: nx, y: ny };
  }

  // tiro pelo botão
  shootCooldown -= dt;
  if (shootBtn.active && shootCooldown <= 0) {
    bullets.push({
      x: player.x, y: player.y,
      vx: player.aim.x * 600,
      vy: player.aim.y * 600,
      r: 4, life: 2
    });
    shootCooldown = 0.25;
  }

  // balas
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    for (let j = enemies.length - 1; j >= 0; j--) {
      const e = enemies[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < b.r + e.r) {
        e.hp -= 1;
        bullets.splice(i, 1);
        if (e.hp <= 0) enemies.splice(j, 1);
        break;
      }
    }

    if (b.life <= 0 || b.x < -50 || b.x > W+50 || b.y < -50 || b.y > H+50) {
      bullets.splice(i, 1);
    }
  }

  // inimigos
  for (const e of enemies) {
    const ddx = player.x - e.x;
    const ddy = player.y - e.y;
    const d = Math.hypot(ddx, ddy) || 1;
    e.x += (ddx / d) * e.speed * dt;
    e.y += (ddy / d) * e.speed * dt;

    if (d < e.r + player.r) {
      player.hp -= 20 * dt;
    }
  }
}

function draw() {
  ctx.fillStyle = "#2b2b2b";
  ctx.fillRect(0, 0, W, H);

  // balas
  ctx.fillStyle = "#ffd84d";
  for (const b of bullets) {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI*2); ctx.fill();
  }

  // inimigos
  ctx.fillStyle = "#e04b4b";
  for (const e of enemies) {
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r, 0, Math.PI*2); ctx.fill();
  }

  // player
  ctx.fillStyle = "#4db8ff";
  ctx.beginPath(); ctx.arc(player.x, player.y, player.r, 0, Math.PI*2); ctx.fill();

  // mira
  ctx.strokeStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.aim.x * 30, player.y + player.aim.y * 30);
  ctx.stroke();

  // hp
  ctx.fillStyle = "#000a";
  ctx.fillRect(16, 16, 200, 20);
  ctx.fillStyle = "#4dff88";
  ctx.fillRect(16, 16, 200 * Math.max(player.hp, 0) / 100, 20);

  // ---- controles na tela ----
  // joystick
  ctx.fillStyle = "rgba(255,255,255,0.15)";
  ctx.beginPath(); ctx.arc(joy.baseX, joy.baseY, joy.radius, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.arc(joy.knobX, joy.knobY, joy.radius * 0.5, 0, Math.PI*2); ctx.fill();

  // botão de tiro
  ctx.fillStyle = shootBtn.active ? "rgba(255,80,80,0.7)" : "rgba(255,80,80,0.35)";
  ctx.beginPath(); ctx.arc(shootBtn.x, shootBtn.y, shootBtn.radius, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("TIRO", shootBtn.x, shootBtn.y);
}
