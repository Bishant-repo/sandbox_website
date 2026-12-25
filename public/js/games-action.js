/* ==========================================================================
   KINETIC — Action, Sports & Shooter Games:
   Fruit Ninja, Temple Run, Bubble Shooter, Tennis, Archery
   Developed by Bishant
   ========================================================================== */

(() => {
  'use strict';
  const K = window.KINETIC;
  const { Sound, Effects, roundRect } = K;

  /* ------------------------------------------------------------------------
     1. FRUIT NINJA (Dojo Blade Slice Arcade)
     ------------------------------------------------------------------------ */
  const FRUITS = [
    { name: 'watermelon', r: 30, outer: '#2B7A4B', inner: '#E53E3E', juice: '#E53E3E', seeds: true },
    { name: 'orange', r: 24, outer: '#DD6B20', inner: '#F6AD55', juice: '#ED8936', segments: true },
    { name: 'kiwi', r: 22, outer: '#744210', inner: '#68D391', juice: '#48BB78', seeds: true },
    { name: 'mango', r: 25, outer: '#D69E2E', inner: '#FAF089', juice: '#ECC94B', seeds: false },
    { name: 'berry', r: 23, outer: '#C53030', inner: '#FC8181', juice: '#E53E3E', seeds: false }
  ];

  K.Games.fruitninja = class FruitNinjaGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.lives = 3;
      this.items = [];
      this.halves = [];
      this.splats = [];
      this.trail = [];
      this.petals = Array.from({ length: 14 }, () => ({
        x: Math.random() * 700,
        y: Math.random() * 500,
        vx: 14 + Math.random() * 18,
        vy: 18 + Math.random() * 20,
        rot: Math.random() * Math.PI * 2,
        sz: 3 + Math.random() * 4
      }));
      this.slicing = false;
      this.waveTimer = 0.45;
      this.elapsed = 0;
      this.comboCount = 0;
      this.comboTimer = 0;
      this.comboX = 0;
      this.comboY = 0;
      this.bombFlash = 0;
      this.host.updateHUD(0, '♥♥♥');
    }

    spawnWave() {
      const w = this.host.width;
      const h = this.host.height;
      const count = Math.min(5, 1 + Math.floor(Math.random() * 3) + Math.floor(this.elapsed / 18));
      for (let i = 0; i < count; i++) {
        const isBomb = this.elapsed > 4 && Math.random() < Math.min(0.24, 0.12 + this.elapsed * 0.002);
        const f = FRUITS[Math.floor(Math.random() * FRUITS.length)];
        const startX = w * (0.14 + Math.random() * 0.72);
        const targetX = w * (0.25 + Math.random() * 0.5);
        const vx = (targetX - startX) * (0.65 + Math.random() * 0.4);
        const vy = -(Math.sqrt(2 * 640 * (h * (0.62 + Math.random() * 0.24))));
        this.items.push({
          x: startX,
          y: h + 34 + i * 16,
          vx,
          vy,
          r: isBomb ? 25 : f.r,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 4.5,
          isBomb,
          fruit: f,
          sliced: false,
          entered: false
        });
      }
    }

    onPointerDown(x, y) {
      this.slicing = true;
      this.trail = [{ x, y, life: 0.16 }];
    }

    onPointerMove(x, y) {
      if (!this.slicing) return;
      const prev = this.trail[0] || { x, y };
      this.trail.unshift({ x, y, life: 0.16 });
      if (this.trail.length > 18) this.trail.pop();
      this.checkSliceSegment(prev.x, prev.y, x, y);
    }

    onPointerUp() {
      this.slicing = false;
    }

    distToSegment(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1, dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 0.01) return Math.hypot(px - x1, py - y1);
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    checkSliceSegment(x1, y1, x2, y2) {
      const sliceAng = Math.atan2(y2 - y1, x2 - x1);
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        if (it.sliced) continue;
        if (this.distToSegment(it.x, it.y, x1, y1, x2, y2) <= it.r + 7) {
          it.sliced = true;
          if (it.isBomb) {
            this.bombFlash = 0.6;
            Sound.fail();
            this.fx.burst(it.x, it.y, '#F4A738', 28, 300, 120);
            this.fx.burst(it.x, it.y, '#EE5839', 22, 240, 120);
            this.fx.shake(12, 0.35);
            this.host.gameOver(this.score);
            return;
          }

          // Slice fruit cleanly into 2 tumbling halves
          Sound.slice();
          this.score += 1;
          this.comboCount++;
          this.comboTimer = 0.19;
          this.comboX = it.x;
          this.comboY = it.y;

          this.splats.push({
            x: it.x, y: it.y, r: it.r * (1.2 + Math.random() * 0.5),
            color: it.fruit.juice, life: 4.5, maxLife: 4.5,
            dots: Array.from({ length: 5 }, () => ({
              ox: (Math.random() - 0.5) * it.r * 2.2,
              oy: (Math.random() - 0.5) * it.r * 2.2,
              r: 3 + Math.random() * 5
            }))
          });
          if (this.splats.length > 16) this.splats.shift();

          const perpX = -Math.sin(sliceAng) * 85;
          const perpY = Math.cos(sliceAng) * 85;
          [-1, 1].forEach((side) => {
            this.halves.push({
              x: it.x, y: it.y,
              vx: it.vx + perpX * side,
              vy: it.vy - 40 + perpY * side * 0.4,
              r: it.r,
              rot: sliceAng,
              vrot: side * (3.2 + Math.random() * 2.4),
              side,
              fruit: it.fruit
            });
          });

          this.fx.burst(it.x, it.y, it.fruit.juice, 12, 190, 420);
          this.fx.ring(it.x, it.y, '#FFF7ED', it.r * 1.6);
          this.items.splice(i, 1);
          this.host.updateHUD(this.score, '♥'.repeat(this.lives));
        }
      }
    }

    update(dt) {
      this.fx.update(dt);
      this.elapsed += dt;
      if (this.bombFlash > 0) this.bombFlash = Math.max(0, this.bombFlash - dt * 2.4);

      // Drift petals
      const w = this.host.width, h = this.host.height;
      for (const p of this.petals) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += dt * 1.4;
        if (p.x > w + 10) p.x = -10;
        if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
      }

      // Combo resolution
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          if (this.comboCount >= 3) {
            const bonus = this.comboCount * 2;
            this.score += bonus;
            Sound.perfect(this.comboCount);
            this.fx.popup(this.comboX, this.comboY - 20, `${this.comboCount}x BLITZ +${bonus}!`, '#F4A738');
            this.host.updateHUD(this.score, '♥'.repeat(this.lives));
            this.host.completeMission('m_fruit_combo');
          }
          this.comboCount = 0;
        }
      }

      // Spawn waves
      this.waveTimer -= dt;
      if (this.waveTimer <= 0) {
        this.spawnWave();
        this.waveTimer = Math.max(0.85, 1.85 - this.elapsed * 0.015);
      }

      // Trail fade
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }

      // Splats fade
      for (let i = this.splats.length - 1; i >= 0; i--) {
        this.splats[i].life -= dt;
        if (this.splats[i].life <= 0) this.splats.splice(i, 1);
      }

      // Update whole fruits / bombs
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        it.vy += 640 * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        it.rot += it.vrot * dt;
        if (it.y < h - 20) it.entered = true;
        if (it.y > h + 70 && it.vy > 0) {
          this.items.splice(i, 1);
          if (!it.isBomb && it.entered) {
            this.lives--;
            this.fx.shake(5, 0.14);
            this.fx.popup(Math.max(60, Math.min(w - 60, it.x)), h - 36, 'MISSED!', '#EE5839');
            this.host.updateHUD(this.score, this.lives > 0 ? '♥'.repeat(this.lives) : '0');
            if (this.lives <= 0) {
              Sound.fail();
              this.host.gameOver(this.score);
              return;
            }
          }
        }
      }

      // Update sliced halves
      for (let i = this.halves.length - 1; i >= 0; i--) {
        const hv = this.halves[i];
        hv.vy += 680 * dt;
        hv.x += hv.vx * dt;
        hv.y += hv.vy * dt;
        hv.rot += hv.vrot * dt;
        if (hv.y > h + 90) this.halves.splice(i, 1);
      }
    }

    drawFruit(ctx, f, r, halfSide = 0) {
      ctx.beginPath();
      if (halfSide === 0) ctx.arc(0, 0, r, 0, Math.PI * 2);
      else if (halfSide > 0) ctx.arc(0, 0, r, 0, Math.PI);
      else ctx.arc(0, 0, r, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = f.outer;
      ctx.fill();

      ctx.beginPath();
      if (halfSide === 0) ctx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      else if (halfSide > 0) ctx.arc(0, 0, r * 0.82, 0, Math.PI);
      else ctx.arc(0, 0, r * 0.82, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = f.inner;
      ctx.fill();

      if (f.seeds) {
        ctx.fillStyle = '#1A1917';
        const angles = halfSide === 0 ? [0, 1, 2, 3, 4, 5] : halfSide > 0 ? [0.5, 1.5, 2.5] : [-0.5, -1.5, -2.5];
        angles.forEach((a) => {
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, 2, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      if (f.segments && halfSide === 0) {
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 1.5;
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI * 2 * k) / 6;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
          ctx.stroke();
        }
      }
      // Gloss specular
      if (halfSide === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.28, -r * 0.3, r * 0.26, r * 0.14, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    draw(ctx, w, h) {
      // Rich timber dojo wall
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#33241B');
      grad.addColorStop(1, '#211711');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Horizontal wood planks
      ctx.strokeStyle = 'rgba(0,0,0,0.25)';
      ctx.lineWidth = 1.5;
      for (let y = 52; y < h; y += 56) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Drifting blossoms
      for (const p of this.petals) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = 'rgba(251, 207, 232, 0.26)';
        ctx.beginPath(); ctx.ellipse(0, 0, p.sz, p.sz * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      ctx.save();
      this.fx.applyShake(ctx);

      // Wall juice splats
      for (const s of this.splats) {
        ctx.save();
        ctx.globalAlpha = Math.min(0.32, (s.life / s.maxLife) * 0.38);
        ctx.fillStyle = s.color;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
        for (const d of s.dots) {
          ctx.beginPath(); ctx.arc(s.x + d.ox, s.y + d.oy, d.r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      // Halves
      for (const hv of this.halves) {
        ctx.save(); ctx.translate(hv.x, hv.y); ctx.rotate(hv.rot);
        this.drawFruit(ctx, hv.fruit, hv.r, hv.side);
        ctx.restore();
      }

      // Whole fruits & Bombs
      for (const it of this.items) {
        ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(it.rot);
        if (it.isBomb) {
          ctx.fillStyle = '#18181B';
          ctx.beginPath(); ctx.arc(0, 0, it.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#EE5839'; ctx.lineWidth = 2.5; ctx.stroke();
          // Danger X
          ctx.strokeStyle = '#EE5839'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(-9, -9); ctx.lineTo(9, 9); ctx.moveTo(9, -9); ctx.lineTo(-9, 9); ctx.stroke();
          // Sparking fuse
          ctx.strokeStyle = '#D69E2E'; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.moveTo(0, -it.r); ctx.quadraticCurveTo(8, -it.r - 12, 14, -it.r - 8); ctx.stroke();
          ctx.fillStyle = Math.random() < 0.5 ? '#F6E05E' : '#EE5839';
          ctx.beginPath(); ctx.arc(14, -it.r - 8, 4.5, 0, Math.PI * 2); ctx.fill();
        } else {
          this.drawFruit(ctx, it.fruit, it.r, 0);
        }
        ctx.restore();
      }

      // Luminous Blade Ribbon
      if (this.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = 0; i < this.trail.length - 1; i++) {
          const a = this.trail[i], b = this.trail[i + 1];
          const frac = 1 - i / this.trail.length;
          ctx.strokeStyle = `rgba(255, 247, 237, ${frac * 0.92})`;
          ctx.lineWidth = frac * 9;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
        ctx.restore();
      }

      if (this.bombFlash > 0) {
        ctx.fillStyle = `rgba(255, 245, 230, ${this.bombFlash})`;
        ctx.fillRect(0, 0, w, h);
      }

      this.fx.draw(ctx);
      ctx.restore();
    }
  };

  /* ------------------------------------------------------------------------
     2. TEMPLE RUN (3D Perspective 3-Lane Endless Stone Runner)
     ------------------------------------------------------------------------ */
  K.Games.templerun = class TempleRunGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.distance = 0;
      this.coins = 0;
      this.speed = 1.05; // world units / sec (0 = player, 1 = horizon)
      this.lane = 1; // 0, 1, 2
      this.lanePos = 1;
      this.jumpY = 0;
      this.jumpVy = 0;
      this.slideTimer = 0;
      this.obstacles = [];
      this.coinObjs = [];
      this.spawnTimer = 0.6;
      this.roadPhase = 0;
      this.swipeStart = null;
      this.host.updateHUD(0, '0');
    }

    moveLane(dir) {
      const next = Math.max(0, Math.min(2, this.lane + dir));
      if (next !== this.lane) {
        this.lane = next;
        Sound.click();
      }
    }

    jump() {
      if (this.jumpY <= 0.01) {
        this.jumpVy = 3.2;
        this.slideTimer = 0;
        Sound.jump();
      }
    }

    slide() {
      this.slideTimer = 0.65;
      if (this.jumpY > 0) this.jumpVy = -4.5;
      Sound.switchRing(false);
    }

    onKeyDown(k) {
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { this.moveLane(-1); return true; }
      if (k === 'ArrowRight' || k === 'd' || k === 'D') { this.moveLane(1); return true; }
      if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === ' ') { this.jump(); return true; }
      if (k === 'ArrowDown' || k === 's' || k === 'S') { this.slide(); return true; }
      return false;
    }

    onPointerDown(x, y) {
      this.swipeStart = { x, y };
    }

    onPointerUp(x, y) {
      if (!this.swipeStart) return;
      const dx = x - this.swipeStart.x;
      const dy = y - this.swipeStart.y;
      this.swipeStart = null;
      if (Math.hypot(dx, dy) < 22) {
        // Tap left/center/right thirds
        const w = this.host.width;
        if (x < w * 0.34) this.moveLane(-1);
        else if (x > w * 0.66) this.moveLane(1);
        else this.jump();
        return;
      }
      if (Math.abs(dx) > Math.abs(dy)) this.moveLane(dx > 0 ? 1 : -1);
      else if (dy < 0) this.jump();
      else this.slide();
    }

    spawnPattern() {
      const types = ['barrier', 'arch', 'pillar'];
      const laneA = Math.floor(Math.random() * 3);
      const tA = types[Math.floor(Math.random() * types.length)];
      this.obstacles.push({ z: 1.05, lane: laneA, type: tA });

      if (Math.random() < 0.52) {
        const laneB = (laneA + 1 + Math.floor(Math.random() * 2)) % 3;
        this.obstacles.push({ z: 1.05, lane: laneB, type: Math.random() < 0.5 ? 'barrier' : 'pillar' });
      }

      // Coin line in a safe lane
      const coinLane = (laneA + 2) % 3;
      for (let i = 0; i < 4; i++) {
        this.coinObjs.push({ z: 1.0 + i * 0.08, lane: coinLane, spin: i * 0.7 });
      }
    }

    project(laneCoord, z) {
      // z=1 horizon, z=0 player plane
      const w = this.host.width, h = this.host.height;
      const horizonY = h * 0.28;
      const groundY = h * 0.88;
      const depth = Math.max(0.05, 1 - z);
      const persp = Math.pow(depth, 1.55);
      const y = horizonY + (groundY - horizonY) * persp;
      const roadW = w * (0.14 + 0.74 * persp);
      const laneOffset = (laneCoord - 1) * (roadW / 3);
      return { x: w * 0.5 + laneOffset, y, scale: 0.22 + 0.98 * persp, roadW };
    }

    update(dt) {
      this.fx.update(dt);
      this.speed = Math.min(1.85, this.speed + dt * 0.016);
      const dz = this.speed * dt * 0.62;
      this.roadPhase = (this.roadPhase + dz * 8) % 1;
      this.distance += dz * 145;
      this.lanePos += (this.lane - this.lanePos) * Math.min(1, dt * 15);

      if (this.jumpY > 0 || this.jumpVy !== 0) {
        this.jumpY += this.jumpVy * dt;
        this.jumpVy -= 9.5 * dt;
        if (this.jumpY <= 0) { this.jumpY = 0; this.jumpVy = 0; }
      }
      if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);

      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnPattern();
        this.spawnTimer = Math.max(0.68, 1.38 - (this.speed - 1.0) * 0.6);
      }

      const meters = Math.floor(this.distance);
      this.host.updateHUD(meters, String(this.coins));
      if (meters >= 200) this.host.completeMission('m_temple_200');

      // Coins
      for (let i = this.coinObjs.length - 1; i >= 0; i--) {
        const c = this.coinObjs[i];
        c.z -= dz;
        c.spin += dt * 7;
        if (c.z < 0.08 && c.z > -0.05 && Math.abs(this.lanePos - c.lane) < 0.55) {
          this.coinObjs.splice(i, 1);
          this.coins++;
          this.distance += 10;
          Sound.coin();
          const p = this.project(c.lane, 0.04);
          this.fx.burst(p.x, p.y - 24, '#F4A738', 7, 110);
          continue;
        }
        if (c.z < -0.1) this.coinObjs.splice(i, 1);
      }

      // Obstacles
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        o.z -= dz;
        if (o.z < 0.08 && o.z > -0.02 && Math.abs(this.lanePos - o.lane) < 0.45) {
          let hit = false;
          if (o.type === 'barrier' && this.jumpY < 0.35) hit = true;
          else if (o.type === 'arch' && this.slideTimer <= 0) hit = true;
          else if (o.type === 'pillar') hit = true;

          if (hit) {
            Sound.fail();
            const p = this.project(this.lanePos, 0.04);
            this.fx.burst(p.x, p.y - 28, '#EE5839', 22, 220);
            this.fx.shake(9, 0.25);
            this.host.gameOver(Math.floor(this.distance));
            return;
          }
        }
        if (o.z < -0.12) this.obstacles.splice(i, 1);
      }
    }

    draw(ctx, w, h) {
      // Sunset temple sky
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.36);
      sky.addColorStop(0, '#1B2226');
      sky.addColorStop(0.65, '#3E3328');
      sky.addColorStop(1, '#7A5436');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Distant temple silhouette
      const horizonY = h * 0.28;
      ctx.fillStyle = '#261F19';
      ctx.fillRect(w * 0.32, horizonY - 46, w * 0.36, 48);
      ctx.fillRect(w * 0.38, horizonY - 68, w * 0.24, 24);
      ctx.fillRect(w * 0.44, horizonY - 82, w * 0.12, 16);

      // Jungle abyss floor below horizon
      ctx.fillStyle = '#181E1A';
      ctx.fillRect(0, horizonY, w, h - horizonY);

      ctx.save();
      this.fx.applyShake(ctx);

      // Stone Causeway Trapezoid
      const topLeft = this.project(0, 1);
      const topRight = this.project(2, 1);
      const botLeft = this.project(0, 0);
      const botRight = this.project(2, 0);
      const topHalf = topLeft.roadW * 0.5;
      const botHalf = botLeft.roadW * 0.5;

      ctx.fillStyle = '#8A785D';
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - topHalf, topLeft.y);
      ctx.lineTo(w * 0.5 + topHalf, topRight.y);
      ctx.lineTo(w * 0.5 + botHalf, h);
      ctx.lineTo(w * 0.5 - botHalf, h);
      ctx.closePath();
      ctx.fill();

      // Stone flagstone horizontal seams
      for (let i = 0; i < 10; i++) {
        const z = ((i + (1 - this.roadPhase)) / 10);
        if (z <= 0 || z >= 1) continue;
        const p = this.project(1, z);
        ctx.strokeStyle = 'rgba(26,25,23,0.28)';
        ctx.lineWidth = Math.max(1, p.scale * 2);
        ctx.beginPath();
        ctx.moveTo(w * 0.5 - p.roadW * 0.5, p.y);
        ctx.lineTo(w * 0.5 + p.roadW * 0.5, p.y);
        ctx.stroke();

        // Side torch pillars every 2nd seam
        if (i % 2 === 0) {
          const pw = 18 * p.scale, ph = 64 * p.scale;
          [-1, 1].forEach((side) => {
            const px = w * 0.5 + side * (p.roadW * 0.5 + pw * 0.6);
            ctx.fillStyle = '#4B4033';
            ctx.fillRect(px - pw / 2, p.y - ph, pw, ph);
            // Flickering torch
            ctx.fillStyle = '#F4A738';
            ctx.beginPath();
            ctx.arc(px, p.y - ph - 4 * p.scale, (4 + Math.sin(this.distance * 0.4 + i) * 1.5) * p.scale, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      // Lane divider lines
      [-0.5, 0.5].forEach((laneEdge) => {
        const t = this.project(1 + laneEdge, 1);
        const b = this.project(1 + laneEdge, 0);
        ctx.strokeStyle = 'rgba(244, 241, 234, 0.25)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(t.x, t.y); ctx.lineTo(b.x, h); ctx.stroke();
      });

      // Depth-sorted render list (obstacles & coins back-to-front)
      const drawables = [];
      for (const o of this.obstacles) if (o.z > -0.05 && o.z <= 1) drawables.push({ kind: 'obs', z: o.z, obj: o });
      for (const c of this.coinObjs) if (c.z > -0.05 && c.z <= 1) drawables.push({ kind: 'coin', z: c.z, obj: c });
      drawables.sort((a, b) => b.z - a.z);

      for (const d of drawables) {
        const p = this.project(d.obj.lane, d.z);
        if (d.kind === 'coin') {
          const r = 13 * p.scale;
          const sq = Math.max(0.25, Math.abs(Math.cos(d.obj.spin)));
          ctx.save();
          ctx.translate(p.x, p.y - 24 * p.scale);
          ctx.scale(sq, 1);
          ctx.fillStyle = '#F4A738';
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#9C5E0E'; ctx.lineWidth = 2; ctx.stroke();
          ctx.restore();
        } else {
          const o = d.obj;
          const bw = (p.roadW / 3) * 0.78;
          if (o.type === 'barrier') {
            // Low fire-stone barrier (JUMP over)
            const bh = 30 * p.scale;
            ctx.fillStyle = '#4A382B';
            roundRect(ctx, p.x - bw / 2, p.y - bh, bw, bh, 4); ctx.fill();
            ctx.fillStyle = '#EE5839';
            ctx.fillRect(p.x - bw * 0.42, p.y - bh - 5 * p.scale, bw * 0.84, 6 * p.scale);
          } else if (o.type === 'arch') {
            // Hanging stone arch (SLIDE under)
            const legW = bw * 0.16, hTot = 72 * p.scale, beamH = 30 * p.scale;
            ctx.fillStyle = '#52493D';
            ctx.fillRect(p.x - bw / 2, p.y - hTot, legW, hTot);
            ctx.fillRect(p.x + bw / 2 - legW, p.y - hTot, legW, hTot);
            ctx.fillStyle = '#C95D3A';
            roundRect(ctx, p.x - bw / 2 - 4, p.y - hTot, bw + 8, beamH, 4); ctx.fill();
          } else {
            // Tall monolith pillar (DODGE lane)
            const bh = 86 * p.scale;
            ctx.fillStyle = '#3D3730';
            roundRect(ctx, p.x - bw * 0.4, p.y - bh, bw * 0.8, bh, 5); ctx.fill();
            ctx.strokeStyle = '#DF4728'; ctx.lineWidth = 2; ctx.stroke();
          }
        }
      }

      // Runner avatar
      const rp = this.project(this.lanePos, 0.04);
      const jumpPx = this.jumpY * 125;
      const isSliding = this.slideTimer > 0;
      const bodyH = isSliding ? 22 : 46;

      // Ground shadow
      ctx.fillStyle = 'rgba(0,0,0,0.38)';
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, 20 * (1 - Math.min(0.45, this.jumpY * 0.4)), 7, 0, 0, Math.PI * 2);
      ctx.fill();

      // Runner body
      const py = rp.y - jumpPx;
      ctx.fillStyle = '#DF4728';
      roundRect(ctx, rp.x - 14, py - bodyH, 28, bodyH, 8);
      ctx.fill();
      // Head
      ctx.fillStyle = '#F4F1EA';
      ctx.beginPath();
      ctx.arc(rp.x, py - bodyH - 10, 11, 0, Math.PI * 2);
      ctx.fill();
      // Flowing scarf ribbon
      ctx.strokeStyle = '#F4A738';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(rp.x, py - bodyH + 4);
      ctx.quadraticCurveTo(rp.x + Math.sin(this.distance * 0.5) * 18, py - bodyH + 14, rp.x + Math.cos(this.distance * 0.4) * 24, py - bodyH + 22);
      ctx.stroke();

      this.fx.draw(ctx);
      ctx.restore();
    }
  };

  /* ------------------------------------------------------------------------
     3. BUBBLE SHOOTER (Hexagonal Grid Color Pop + Avalanche Drops)
     ------------------------------------------------------------------------ */
  const BUBBLE_COLORS = ['#EE5839', '#E9A02D', '#2EA39A', '#42A368', '#5293C7'];

  K.Games.bubbles = class BubbleShooterGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.cols = 10;
      this.maxRows = 12;
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.shotsUntilDrop = 6;
      this.grid = Array.from({ length: this.maxRows }, () => Array(this.cols).fill(-1));
      for (let r = 0; r < 5; r++) {
        const len = r % 2 === 1 ? this.cols - 1 : this.cols;
        for (let c = 0; c < len; c++) {
          this.grid[r][c] = Math.floor(Math.random() * BUBBLE_COLORS.length);
        }
      }
      this.curColor = this.pickActiveColor();
      this.nextColor = this.pickActiveColor();
      this.aimAngle = -Math.PI / 2;
      this.shot = null;
      this.falling = [];
      this.host.updateHUD(0, String(this.shotsUntilDrop));
      this.host.setContextAction('SWAP BUBBLE', () => this.swapBubble());
    }

    pickActiveColor() {
      const present = new Set();
      for (let r = 0; r < this.maxRows; r++) {
        for (let c = 0; c < this.cols; c++) if (this.grid[r][c] >= 0) present.add(this.grid[r][c]);
      }
      const arr = present.size > 0 ? Array.from(present) : [0, 1, 2, 3, 4];
      return arr[Math.floor(Math.random() * arr.length)];
    }

    swapBubble() {
      const tmp = this.curColor;
      this.curColor = this.nextColor;
      this.nextColor = tmp;
      Sound.click();
    }

    getLayout() {
      const w = this.host.width, h = this.host.height;
      const r = Math.min(20, Math.floor((Math.min(w - 40, 440)) / (this.cols * 2)));
      const boardW = this.cols * r * 2;
      const left = Math.floor((w - boardW) * 0.5);
      const top = 16;
      const rowH = r * 1.74;
      const shooterX = w * 0.5;
      const shooterY = h - 34;
      return { r, boardW, left, top, rowH, shooterX, shooterY, w, h };
    }

    cellCenter(r, c, L) {
      const offset = r % 2 === 1 ? L.r : 0;
      return { x: L.left + L.r + offset + c * L.r * 2, y: L.top + L.r + r * L.rowH };
    }

    neighbors(r, c) {
      const even = r % 2 === 0;
      const dirs = even
        ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
        : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
      const out = [];
      for (const [dr, dc] of dirs) {
        const nr = r + dr, nc = c + dc;
        const maxC = nr % 2 === 1 ? this.cols - 1 : this.cols;
        if (nr >= 0 && nr < this.maxRows && nc >= 0 && nc < maxC) out.push([nr, nc]);
      }
      return out;
    }

    updateAim(px, py) {
      const L = this.getLayout();
      let ang = Math.atan2(py - L.shooterY, px - L.shooterX);
      if (ang > -0.18 && ang < Math.PI / 2) ang = -0.18;
      if (ang >= Math.PI / 2 || ang < -Math.PI + 0.18) ang = -Math.PI + 0.18;
      this.aimAngle = ang;
    }

    fire() {
      if (this.shot) return;
      const L = this.getLayout();
      this.shot = {
        x: L.shooterX, y: L.shooterY,
        vx: Math.cos(this.aimAngle) * 640,
        vy: Math.sin(this.aimAngle) * 640,
        color: this.curColor
      };
      this.curColor = this.nextColor;
      this.nextColor = this.pickActiveColor();
      Sound.click();
    }

    onPointerDown(x, y) { this.updateAim(x, y); this.fire(); }
    onPointerMove(x, y) { this.updateAim(x, y); }
    onKeyDown(k) {
      if (k === ' ') { this.swapBubble(); return true; }
      if (k === 'ArrowLeft') { this.aimAngle = Math.max(-Math.PI + 0.18, this.aimAngle - 0.08); return true; }
      if (k === 'ArrowRight') { this.aimAngle = Math.min(-0.18, this.aimAngle + 0.08); return true; }
      if (k === 'Enter' || k === 'ArrowUp') { this.fire(); return true; }
      return false;
    }

    snapShot() {
      const L = this.getLayout();
      let bestR = 0, bestC = 0, bestDist = Infinity;
      for (let r = 0; r < this.maxRows; r++) {
        const len = r % 2 === 1 ? this.cols - 1 : this.cols;
        for (let c = 0; c < len; c++) {
          if (this.grid[r][c] !== -1) continue;
          const p = this.cellCenter(r, c, L);
          const d = Math.hypot(this.shot.x - p.x, this.shot.y - p.y);
          if (d < bestDist) { bestDist = d; bestR = r; bestC = c; }
        }
      }
      const color = this.shot.color;
      this.grid[bestR][bestC] = color;
      this.shot = null;

      // Flood-fill matching cluster
      const visited = new Set([`${bestR},${bestC}`]);
      const queue = [[bestR, bestC]];
      const cluster = [];
      while (queue.length) {
        const [r, c] = queue.shift();
        cluster.push([r, c]);
        for (const [nr, nc] of this.neighbors(r, c)) {
          const key = `${nr},${nc}`;
          if (!visited.has(key) && this.grid[nr][nc] === color) {
            visited.add(key);
            queue.push([nr, nc]);
          }
        }
      }

      if (cluster.length >= 3) {
        cluster.forEach(([r, c], idx) => {
          const p = this.cellCenter(r, c, L);
          this.fx.burst(p.x, p.y, BUBBLE_COLORS[color], 7, 130);
          this.grid[r][c] = -1;
          setTimeout(() => Sound.pop(idx), idx * 25);
        });
        let gained = cluster.length * 25;

        // Drop floating bubbles not connected to top row
        const anchored = new Set();
        const aq = [];
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[0][c] !== -1) { anchored.add(`0,${c}`); aq.push([0, c]); }
        }
        while (aq.length) {
          const [r, c] = aq.shift();
          for (const [nr, nc] of this.neighbors(r, c)) {
            const k = `${nr},${nc}`;
            if (!anchored.has(k) && this.grid[nr][nc] !== -1) {
              anchored.add(k);
              aq.push([nr, nc]);
            }
          }
        }
        let dropped = 0;
        for (let r = 0; r < this.maxRows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (this.grid[r][c] !== -1 && !anchored.has(`${r},${c}`)) {
              const p = this.cellCenter(r, c, L);
              this.falling.push({ x: p.x, y: p.y, vy: -40, vx: (Math.random() - 0.5) * 60, color: this.grid[r][c] });
              this.grid[r][c] = -1;
              dropped++;
            }
          }
        }
        if (dropped > 0) {
          gained += dropped * 40;
          Sound.shatter(2);
          this.fx.popup(L.shooterX, L.h * 0.45, `AVALANCHE +${dropped * 40}!`, '#E9A02D');
        }
        this.score += gained;
        if (this.score >= 250) this.host.completeMission('m_bubbles_drop');
      } else {
        Sound.place(2);
        this.shotsUntilDrop--;
        if (this.shotsUntilDrop <= 0) {
          this.shotsUntilDrop = 6;
          // Shift down 1 row and add fresh top row
          for (let r = this.maxRows - 1; r >= 1; r--) {
            this.grid[r] = this.grid[r - 1].slice();
          }
          this.grid[0] = Array.from({ length: this.cols }, () => Math.floor(Math.random() * BUBBLE_COLORS.length));
          this.fx.shake(4, 0.12);
        }
      }

      // Check board clear bonus or bottom overflow
      let anyLeft = false;
      for (let r = 0; r < this.maxRows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (this.grid[r][c] !== -1) {
            anyLeft = true;
            if (r >= this.maxRows - 1) {
              Sound.fail();
              this.host.gameOver(this.score);
              return;
            }
          }
        }
      }
      if (!anyLeft) {
        this.score += 300;
        Sound.win();
        this.fx.popup(L.shooterX, L.h * 0.4, 'BOARD CLEAR +300!', '#E9A02D');
        for (let r = 0; r < 4; r++) {
          const len = r % 2 === 1 ? this.cols - 1 : this.cols;
          for (let c = 0; c < len; c++) this.grid[r][c] = Math.floor(Math.random() * BUBBLE_COLORS.length);
        }
      }

      this.host.updateHUD(this.score, String(this.shotsUntilDrop));
    }

    update(dt) {
      this.fx.update(dt);
      const L = this.getLayout();
      if (this.shot) {
        const steps = 3;
        const sdt = dt / steps;
        for (let s = 0; s < steps && this.shot; s++) {
          this.shot.x += this.shot.vx * sdt;
          this.shot.y += this.shot.vy * sdt;
          if (this.shot.x - L.r < L.left) {
            this.shot.x = L.left + L.r; this.shot.vx = Math.abs(this.shot.vx); Sound.bounce(1);
          } else if (this.shot.x + L.r > L.left + L.boardW) {
            this.shot.x = L.left + L.boardW - L.r; this.shot.vx = -Math.abs(this.shot.vx); Sound.bounce(1);
          }
          if (this.shot.y - L.r <= L.top) { this.snapShot(); break; }
          let hit = false;
          for (let r = 0; r < this.maxRows && !hit; r++) {
            const len = r % 2 === 1 ? this.cols - 1 : this.cols;
            for (let c = 0; c < len; c++) {
              if (this.grid[r][c] === -1) continue;
              const p = this.cellCenter(r, c, L);
              if (Math.hypot(this.shot.x - p.x, this.shot.y - p.y) < L.r * 1.84) {
                hit = true; break;
              }
            }
          }
          if (hit) { this.snapShot(); break; }
        }
      }

      for (let i = this.falling.length - 1; i >= 0; i--) {
        const f = this.falling[i];
        f.vy += 760 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.y > L.h + 40) this.falling.splice(i, 1);
      }
    }

    drawBubble(ctx, x, y, r, colorIdx) {
      const col = BUBBLE_COLORS[colorIdx % BUBBLE_COLORS.length];
      ctx.beginPath(); ctx.arc(x, y, r - 1, 0, Math.PI * 2);
      ctx.fillStyle = col; ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.3, r * 0.28, r * 0.16, -0.5, 0, Math.PI * 2); ctx.fill();
    }

    draw(ctx, w, h) {
      const L = this.getLayout();
      ctx.fillStyle = '#182028';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      this.fx.applyShake(ctx);

      // Well walls
      ctx.fillStyle = '#202B36';
      ctx.fillRect(L.left, L.top, L.boardW, L.h - L.top - 12);
      ctx.strokeStyle = '#364657'; ctx.lineWidth = 1.5;
      ctx.strokeRect(L.left, L.top, L.boardW, L.h - L.top - 12);

      // Danger line
      const dangerY = L.top + (this.maxRows - 1) * L.rowH;
      ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = '#EE5839'; ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(L.left, dangerY); ctx.lineTo(L.left + L.boardW, dangerY); ctx.stroke(); ctx.restore();

      // Grid bubbles
      for (let r = 0; r < this.maxRows; r++) {
        const len = r % 2 === 1 ? this.cols - 1 : this.cols;
        for (let c = 0; c < len; c++) {
          if (this.grid[r][c] === -1) continue;
          const p = this.cellCenter(r, c, L);
          this.drawBubble(ctx, p.x, p.y, L.r, this.grid[r][c]);
        }
      }

      // Falling avalanche bubbles
      for (const f of this.falling) this.drawBubble(ctx, f.x, f.y, L.r, f.color);

      // Aim trajectory with wall bounce
      if (!this.shot) {
        ctx.save(); ctx.setLineDash([4, 7]); ctx.strokeStyle = 'rgba(244, 241, 234, 0.55)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(L.shooterX, L.shooterY);
        const dx = Math.cos(this.aimAngle), dy = Math.sin(this.aimAngle);
        let tW = Infinity;
        if (dx < -0.001) tW = Math.min(tW, (L.left + L.r - L.shooterX) / dx);
        if (dx > 0.001) tW = Math.min(tW, (L.left + L.boardW - L.r - L.shooterX) / dx);
        if (tW < 280) {
          const hx = L.shooterX + dx * tW, hy = L.shooterY + dy * tW;
          ctx.lineTo(hx, hy); ctx.lineTo(hx - dx * 120, hy + dy * 120);
        } else {
          ctx.lineTo(L.shooterX + dx * 280, L.shooterY + dy * 280);
        }
        ctx.stroke(); ctx.restore();
      } else {
        this.drawBubble(ctx, this.shot.x, this.shot.y, L.r, this.shot.color);
      }

      // Cannon base + active & next bubbles
      ctx.beginPath(); ctx.arc(L.shooterX, L.shooterY, L.r + 5, 0, Math.PI * 2);
      ctx.fillStyle = '#12181F'; ctx.fill(); ctx.strokeStyle = '#4B5E73'; ctx.lineWidth = 2; ctx.stroke();
      this.drawBubble(ctx, L.shooterX, L.shooterY, L.r, this.curColor);

      // Next bubble indicator
      ctx.fillStyle = '#94A3B8'; ctx.font = '600 10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText('NEXT', L.shooterX - 58, L.shooterY - 14);
      this.drawBubble(ctx, L.shooterX - 58, L.shooterY + 3, L.r * 0.72, this.nextColor);

      this.fx.draw(ctx);
      ctx.restore();
    }
  };

  /* ------------------------------------------------------------------------
     4. TENNIS (3D Perspective Grass Center Court Rally)
     ------------------------------------------------------------------------ */
  K.Games.tennis = class TennisGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.playerPts = 0;
      this.aiPts = 0;
      this.rally = 0;
      this.bestRally = 0;
      this.playerX = 0; // -1 .. 1
      this.targetX = 0;
      this.aiX = 0;
      this.swingTimer = 0;
      this.aiSwingTimer = 0;
      this.keys = { left: false, right: false };
      this.serveBall(1);
      this.host.updateHUD(0, '0');
    }

    serveBall(towardPlayer) {
      this.ball = {
        x: (Math.random() - 0.5) * 0.4,
        z: towardPlayer > 0 ? 0.85 : 0.12, // 0 = player baseline, 1 = AI baseline
        y: 0.35, // height above turf
        vx: (Math.random() - 0.5) * 0.55,
        vz: towardPlayer > 0 ? -0.78 : 0.82,
        vy: 0.65
      };
      this.rally = 0;
    }

    onPointerMove(x) {
      const w = this.host.width;
      this.targetX = Math.max(-1, Math.min(1, ((x / w) - 0.5) * 2.5));
    }

    onPointerDown(x) {
      this.onPointerMove(x);
      this.swingTimer = 0.22;
    }

    onKeyDown(k) {
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') { this.keys.left = true; return true; }
      if (k === 'ArrowRight' || k === 'd' || k === 'D') { this.keys.right = true; return true; }
      if (k === ' ') { this.swingTimer = 0.22; return true; }
      return false;
    }

    onKeyUp(k) {
      if (k === 'ArrowLeft' || k === 'a' || k === 'A') this.keys.left = false;
      if (k === 'ArrowRight' || k === 'd' || k === 'D') this.keys.right = false;
    }

    project(nx, nz, ny = 0) {
      const w = this.host.width, h = this.host.height;
      const topY = h * 0.17, botY = h * 0.87;
      const depth = 1 - nz; // 0 at far AI, 1 at near player
      const persp = 0.42 + 0.58 * depth;
      const y = topY + (botY - topY) * depth;
      const halfW = w * 0.41 * persp;
      return { x: w * 0.5 + nx * halfW, y: y - ny * 115 * persp, groundY: y, scale: persp, halfW };
    }

    scorePoint(forPlayer) {
      if (forPlayer) {
        this.playerPts++;
        Sound.perfect(2);
        this.fx.popup(this.host.width * 0.5, this.host.height * 0.45, 'POINT YOU!', '#D9F94D');
      } else {
        this.aiPts++;
        Sound.fail();
        this.fx.popup(this.host.width * 0.5, this.host.height * 0.45, 'POINT CPU', '#EE5839');
      }
      this.host.updateHUD(this.playerPts, `${this.playerPts}-${this.aiPts}`);

      if (this.playerPts >= 5 || this.aiPts >= 5) {
        const finalScore = this.playerPts * 2 + this.bestRally;
        if (this.playerPts >= 5) Sound.win();
        this.host.gameOver(finalScore, this.playerPts >= 5 ? 'MATCH WON!' : 'MATCH OVER');
        return;
      }
      this.serveBall(forPlayer ? 1 : 1);
    }

    update(dt) {
      this.fx.update(dt);
      if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
      if (this.aiSwingTimer > 0) this.aiSwingTimer = Math.max(0, this.aiSwingTimer - dt);

      if (this.keys.left) this.targetX = Math.max(-1, this.targetX - dt * 2.2);
      if (this.keys.right) this.targetX = Math.min(1, this.targetX + dt * 2.2);
      this.playerX += (this.targetX - this.playerX) * Math.min(1, dt * 14);

      // AI tracking with slight skill cap so player can win with sharp angles
      const aiTrackSpeed = 1.05 + Math.min(0.45, this.rally * 0.04);
      const aiErr = Math.sin(this.rally * 2.3) * 0.08;
      const aiTarget = this.ball.vz > 0 ? Math.max(-0.92, Math.min(0.92, this.ball.x + aiErr)) : 0;
      const aiDiff = aiTarget - this.aiX;
      this.aiX += Math.sign(aiDiff) * Math.min(Math.abs(aiDiff), aiTrackSpeed * dt);

      // Ball physics
      const b = this.ball;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y += b.vy * dt;
      b.vy -= 2.35 * dt;

      if (b.y <= 0) {
        b.y = 0;
        b.vy = Math.abs(b.vy) * 0.78;
        if (b.vy < 0.35) b.vy = 0.52;
        const p = this.project(b.x, b.z, 0);
        this.fx.burst(p.x, p.groundY, '#F4F1EA', 4, 65, 180);
      }

      // Soft court sideline cushion
      if (Math.abs(b.x) > 1.15) {
        b.x = Math.sign(b.x) * 1.15;
        b.vx *= -0.7;
      }

      // Player hit check near z = 0.05
      if (b.vz < 0 && b.z <= 0.1 && b.z >= -0.08) {
        if (Math.abs(b.x - this.playerX) < 0.32) {
          const isPower = this.swingTimer > 0;
          const offset = (b.x - this.playerX) * 2.4;
          this.rally++;
          this.bestRally = Math.max(this.bestRally, this.rally);
          b.z = 0.11;
          b.vz = (isPower ? 1.18 : 0.92) + Math.min(0.35, this.rally * 0.03);
          b.vx = Math.max(-1.25, Math.min(1.25, offset + (Math.random() - 0.5) * 0.2));
          b.vy = isPower ? 0.62 : 0.78;
          this.swingTimer = 0.16;
          Sound.thwack(isPower ? 1.4 : 1.0);
          const p = this.project(b.x, b.z, b.y);
          this.fx.ring(p.x, p.y, isPower ? '#D9F94D' : '#FFFFFF', isPower ? 36 : 22);
          if (isPower) this.fx.popup(p.x, p.y - 22, 'POWER!', '#D9F94D');
          this.host.updateHUD(this.playerPts, `R${this.rally}`);
        }
      }

      // AI hit check near z = 0.95
      if (b.vz > 0 && b.z >= 0.9 && b.z <= 1.06) {
        if (Math.abs(b.x - this.aiX) < 0.28) {
          this.rally++;
          this.bestRally = Math.max(this.bestRally, this.rally);
          b.z = 0.89;
          b.vz = -(0.88 + Math.min(0.4, this.rally * 0.03));
          b.vx = (Math.random() - 0.5) * 1.35;
          b.vy = 0.74;
          this.aiSwingTimer = 0.18;
          Sound.thwack(0.9);
          this.host.updateHUD(this.playerPts, `R${this.rally}`);
        }
      }

      if (b.z < -0.14) this.scorePoint(false);
      else if (b.z > 1.14) this.scorePoint(true);
    }

    draw(ctx, w, h) {
      // Stadium surround
      ctx.fillStyle = '#1B432C';
      ctx.fillRect(0, 0, w, h);

      // Court surface
      const tl = this.project(-1, 1), tr = this.project(1, 1);
      const bl = this.project(-1, 0), br = this.project(1, 0);
      ctx.fillStyle = '#2B7A4B';
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.groundY); ctx.lineTo(tr.x, tr.groundY);
      ctx.lineTo(br.x, br.groundY); ctx.lineTo(bl.x, bl.groundY);
      ctx.closePath(); ctx.fill();

      // Grass mowing stripes
      for (let i = 0; i < 6; i += 2) {
        const a = this.project(-1, i / 6), b = this.project(1, i / 6);
        const c = this.project(1, (i + 1) / 6), d = this.project(-1, (i + 1) / 6);
        ctx.fillStyle = 'rgba(255,255,255,0.045)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.groundY); ctx.lineTo(b.x, b.groundY);
        ctx.lineTo(c.x, c.groundY); ctx.lineTo(d.x, d.groundY);
        ctx.closePath(); ctx.fill();
      }

      // Chalk lines
      ctx.strokeStyle = 'rgba(244, 241, 234, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.groundY); ctx.lineTo(tr.x, tr.groundY);
      ctx.lineTo(br.x, br.groundY); ctx.lineTo(bl.x, bl.groundY);
      ctx.closePath(); ctx.stroke();

      // Service lines & center line
      const sl1 = this.project(-1, 0.28), sr1 = this.project(1, 0.28);
      const sl2 = this.project(-1, 0.72), sr2 = this.project(1, 0.72);
      const cm1 = this.project(0, 0.28), cm2 = this.project(0, 0.72);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sl1.x, sl1.groundY); ctx.lineTo(sr1.x, sr1.groundY);
      ctx.moveTo(sl2.x, sl2.groundY); ctx.lineTo(sr2.x, sr2.groundY);
      ctx.moveTo(cm1.x, cm1.groundY); ctx.lineTo(cm2.x, cm2.groundY);
      ctx.stroke();

      // Scoreboard banner at top
      ctx.fillStyle = '#12291B';
      roundRect(ctx, w * 0.5 - 92, 12, 184, 32, 7); ctx.fill();
      ctx.fillStyle = '#F4F1EA'; ctx.font = '700 13px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText(`YOU  ${this.playerPts}  :  ${this.aiPts}  CPU`, w * 0.5, 33);

      // AI Player
      const aiP = this.project(this.aiX, 0.96);
      ctx.fillStyle = '#F4F1EA';
      roundRect(ctx, aiP.x - 24 * aiP.scale, aiP.groundY - 12 * aiP.scale, 48 * aiP.scale, 10 * aiP.scale, 5);
      ctx.fill();
      if (this.aiSwingTimer > 0) {
        ctx.strokeStyle = '#D9F94D'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(aiP.x, aiP.groundY - 8, 22 * aiP.scale, 0, Math.PI * 2); ctx.stroke();
      }

      // Center Net
      const nl = this.project(-1.08, 0.5), nr = this.project(1.08, 0.5);
      ctx.fillStyle = 'rgba(244, 241, 234, 0.16)';
      ctx.fillRect(nl.x, nl.groundY - 26, nr.x - nl.x, 26);
      ctx.strokeStyle = '#FBF9F4'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(nl.x, nl.groundY - 26); ctx.lineTo(nr.x, nr.groundY - 26); ctx.stroke();

      // Ball shadow & Tennis ball
      const bp = this.project(this.ball.x, this.ball.z, this.ball.y);
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.beginPath();
      ctx.ellipse(bp.x, bp.groundY, 8 * bp.scale, 3.5 * bp.scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#D9F94D';
      ctx.beginPath(); ctx.arc(bp.x, bp.y, Math.max(4.5, 9 * bp.scale), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#6B7A18'; ctx.lineWidth = 1.2; ctx.stroke();

      // Player paddle/racket
      const pl = this.project(this.playerX, 0.04);
      ctx.fillStyle = this.swingTimer > 0 ? '#F4A738' : '#DF4728';
      roundRect(ctx, pl.x - 36, pl.groundY - 12, 72, 13, 6); ctx.fill();
      ctx.strokeStyle = '#FBF9F4'; ctx.lineWidth = 1.5; ctx.stroke();

      this.fx.draw(ctx);
    }
  };

  /* ------------------------------------------------------------------------
     5. ARCHERY (Wind-Adjusted Outdoor Recurve Range)
     ------------------------------------------------------------------------ */
  K.Games.archery = class ArcheryGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.arrowsLeft = 10;
      this.wind = (Math.random() - 0.5) * 2.8; // -1.4..1.4
      this.targetY = 0.48;
      this.targetDir = 1;
      this.drawing = false;
      this.drawStart = null;
      this.pullX = 0;
      this.pullY = 0;
      this.arrow = null;
      this.stuckArrows = [];
      this.clouds = [
        { x: 90, y: 55, w: 68 },
        { x: 310, y: 38, w: 86 },
        { x: 520, y: 66, w: 60 }
      ];
      this.windPhase = 0;
      this.host.updateHUD(0, `${this.arrowsLeft} LEFT`);
    }

    getBowPos() {
      return { x: Math.max(85, this.host.width * 0.16), y: this.host.height * 0.62 };
    }

    getTargetPos() {
      return { x: this.host.width * 0.84, y: this.host.height * this.targetY, r: Math.min(54, this.host.height * 0.125) };
    }

    onPointerDown(x, y) {
      if (this.arrow || this.arrowsLeft <= 0) return;
      this.drawing = true;
      this.drawStart = { x, y };
      this.pullX = 0; this.pullY = 0;
    }

    onPointerMove(x, y) {
      if (!this.drawing || !this.drawStart) return;
      this.pullX = Math.max(-130, Math.min(20, x - this.drawStart.x));
      this.pullY = Math.max(-110, Math.min(110, y - this.drawStart.y));
    }

    onPointerUp() {
      if (!this.drawing) return;
      this.drawing = false;
      const power = Math.hypot(this.pullX, this.pullY);
      if (power < 18) return;
      const bow = this.getBowPos();
      const scale = 6.2;
      this.arrow = {
        x: bow.x + 12,
        y: bow.y,
        vx: -this.pullX * scale,
        vy: -this.pullY * scale,
        trail: []
      };
      if (this.arrow.vx < 180) this.arrow.vx = 180;
      this.arrowsLeft--;
      Sound.bowRelease();
      this.host.updateHUD(this.score, `${this.arrowsLeft} LEFT`);
    }

    finishArrow(hitPts, hitX, hitY) {
      this.arrow = null;
      if (hitPts > 0) {
        this.score += hitPts;
        const isBull = hitPts === 50;
        Sound.arrowHit(isBull);
        this.fx.burst(hitX, hitY, isBull ? '#F4A738' : '#FFFFFF', isBull ? 18 : 9, 140);
        this.fx.popup(hitX, hitY - 22, isBull ? 'BULLSEYE +50!' : `+${hitPts}`, isBull ? '#F4A738' : '#FFFFFF');
        if (isBull) this.host.completeMission('m_archery_bull');
      } else {
        Sound.fail();
        this.fx.popup(this.host.width * 0.72, this.host.height * 0.5, 'MISS', '#EE5839');
      }
      this.host.updateHUD(this.score, `${this.arrowsLeft} LEFT`);

      // Next wind shift
      this.wind = Math.max(-2.4, Math.min(2.4, (Math.random() - 0.5) * 4.4));

      if (this.arrowsLeft <= 0) {
        setTimeout(() => {
          if (this.arrowsLeft <= 0) this.host.gameOver(this.score);
        }, 550);
      }
    }

    update(dt) {
      this.fx.update(dt);
      this.windPhase += dt * (3 + Math.abs(this.wind) * 3);
      for (const c of this.clouds) {
        c.x += (10 + this.wind * 12) * dt;
        if (c.x > this.host.width + 60) c.x = -60;
        if (c.x < -70) c.x = this.host.width + 50;
      }

      // Target gently glides after 3 arrows used
      if (this.arrowsLeft <= 7) {
        const spd = 0.14 + (7 - this.arrowsLeft) * 0.025;
        this.targetY += this.targetDir * spd * dt;
        if (this.targetY > 0.68) { this.targetY = 0.68; this.targetDir = -1; }
        if (this.targetY < 0.28) { this.targetY = 0.28; this.targetDir = 1; }
      }

      if (this.arrow) {
        const a = this.arrow;
        a.trail.push({ x: a.x, y: a.y });
        if (a.trail.length > 14) a.trail.shift();
        a.vx += this.wind * 46 * dt;
        a.vy += 320 * dt;
        a.x += a.vx * dt;
        a.y += a.vy * dt;

        const tgt = this.getTargetPos();
        if (a.x >= tgt.x - 10 && a.x <= tgt.x + 18) {
          const dy = Math.abs(a.y - tgt.y);
          if (dy <= tgt.r) {
            const frac = dy / tgt.r;
            const pts = frac < 0.2 ? 50 : frac < 0.4 ? 40 : frac < 0.62 ? 30 : frac < 0.82 ? 20 : 10;
            this.stuckArrows.push({ relY: a.y - tgt.y, ang: Math.atan2(a.vy, a.vx) });
            if (this.stuckArrows.length > 5) this.stuckArrows.shift();
            this.finishArrow(pts, tgt.x, a.y);
            return;
          }
        }
        if (a.x > this.host.width + 40 || a.y > this.host.height + 30) {
          this.finishArrow(0, a.x, a.y);
        }
      }
    }

    draw(ctx, w, h) {
      // Sunlit sky & meadow
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.72);
      sky.addColorStop(0, '#5B98B8');
      sky.addColorStop(1, '#B9D6DF');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Clouds
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      for (const c of this.clouds) {
        roundRect(ctx, c.x, c.y, c.w, 18, 9); ctx.fill();
      }

      // Rolling hills & turf
      ctx.fillStyle = '#4E8C5B';
      ctx.beginPath(); ctx.moveTo(0, h * 0.72); ctx.quadraticCurveTo(w * 0.35, h * 0.62, w, h * 0.73);
      ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3A7448';
      ctx.fillRect(0, h * 0.76, w, h * 0.24);

      // Wind indicator badge & animated flag
      const fx = w * 0.5, fy = 26;
      ctx.fillStyle = 'rgba(26,25,23,0.72)';
      roundRect(ctx, fx - 76, fy - 14, 152, 28, 7); ctx.fill();
      ctx.fillStyle = '#F4F1EA'; ctx.font = '600 11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
      const wDir = this.wind >= 0 ? '→' : '←';
      ctx.fillText(`WIND ${wDir} ${Math.abs(this.wind).toFixed(1)} m/s`, fx, fy + 4);

      // Target stand & 5-ring target
      const tgt = this.getTargetPos();
      ctx.strokeStyle = '#6B4423'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(tgt.x, tgt.y + tgt.r * 0.6); ctx.lineTo(tgt.x - 16, h * 0.84);
      ctx.moveTo(tgt.x, tgt.y + tgt.r * 0.6); ctx.lineTo(tgt.x + 18, h * 0.84); ctx.stroke();

      const rings = [
        { f: 1.0, col: '#FBF9F4' },
        { f: 0.8, col: '#2D5F8B' },
        { f: 0.6, col: '#DF4728' },
        { f: 0.4, col: '#F4A738' },
        { f: 0.2, col: '#FFF5B8' }
      ];
      for (const rg of rings) {
        ctx.fillStyle = rg.col;
        ctx.beginPath(); ctx.ellipse(tgt.x, tgt.y, tgt.r * 0.34 * rg.f, tgt.r * rg.f, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(26,25,23,0.22)'; ctx.lineWidth = 1; ctx.stroke();
      }

      // Stuck arrows
      for (const sa of this.stuckArrows) {
        const ax = tgt.x, ay = tgt.y + sa.relY;
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(sa.ang);
        ctx.strokeStyle = '#2A1F18'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.fillStyle = '#DF4728';
        ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(-42, -4); ctx.lineTo(-30, 0); ctx.lineTo(-42, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      // Archer's Recurve Bow
      const bow = this.getBowPos();
      const pullMag = this.drawing ? Math.hypot(this.pullX, this.pullY) : 0;
      const aimAng = this.drawing && pullMag > 10 ? Math.atan2(-this.pullY, -this.pullX) : -0.15;
      const bend = Math.min(26, pullMag * 0.2);

      ctx.save();
      ctx.translate(bow.x, bow.y);
      ctx.rotate(aimAng);
      // Bowstring
      ctx.strokeStyle = '#F4F1EA'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-6, -42); ctx.lineTo(-10 - bend, 0); ctx.lineTo(-6, 42); ctx.stroke();
      // Wooden limb
      ctx.strokeStyle = '#6B3E1F'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-6, -42); ctx.quadraticCurveTo(22 - bend * 0.3, 0, -6, 42); ctx.stroke();
      // Nocked arrow when drawing
      if (this.drawing && pullMag > 8) {
        ctx.strokeStyle = '#1A1917'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-10 - bend, 0); ctx.lineTo(36 - bend * 0.4, 0); ctx.stroke();
      }
      ctx.restore();

      // Dotted trajectory preview while drawing
      if (this.drawing && pullMag > 18) {
        const vx = Math.max(180, -this.pullX * 6.2), vy = -this.pullY * 6.2;
        ctx.fillStyle = 'rgba(26, 25, 23, 0.55)';
        for (let t = 0.06; t <= 0.46; t += 0.065) {
          const px = bow.x + 12 + vx * t;
          const py = bow.y + vy * t + 0.5 * 320 * t * t;
          ctx.beginPath(); ctx.arc(px, py, 3, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Flying arrow
      if (this.arrow) {
        const a = this.arrow;
        if (a.trail.length > 1) {
          ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(a.trail[0].x, a.trail[0].y);
          a.trail.forEach((pt) => ctx.lineTo(pt.x, pt.y)); ctx.stroke();
        }
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(Math.atan2(a.vy, a.vx));
        ctx.strokeStyle = '#1A1917'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(6, 0); ctx.stroke();
        ctx.fillStyle = '#DF4728';
        ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-40, -4); ctx.lineTo(-28, 0); ctx.lineTo(-40, 4); ctx.closePath(); ctx.fill();
        ctx.restore();
      }

      this.fx.draw(ctx);
    }
  };
})();
