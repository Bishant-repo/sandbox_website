/* ==========================================================================
   KINETIC — Original Arcade Classics: Stack, Orbit, Ricochet, GridFit
   Developed by Bishant
   ========================================================================== */

(() => {
  'use strict';
  const K = window.KINETIC;
  const { Sound, Effects, getPalette, roundRect } = K;

  /* ------------------------------------------------------------------------
     STACK (2.5D Isometric Precision Tower)
     ------------------------------------------------------------------------ */
  K.Games.stack = class StackGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.streak = 0;
      this.slabH = 26;
      this.baseWidth = 210;
      this.blocks = [{ x: -this.baseWidth / 2, w: this.baseWidth, level: 0, colorIdx: 0 }];
      this.debris = [];
      this.flashes = [];
      this.cameraY = 0;
      this.targetCameraY = 0;
      this.spawnNext();
      this.host.updateHUD(0, '0');
    }

    spawnNext() {
      const top = this.blocks[this.blocks.length - 1];
      const level = this.blocks.length;
      const dir = level % 2 === 1 ? 1 : -1;
      const range = 195;
      this.mover = {
        x: dir > 0 ? -range - top.w * 0.5 : range - top.w * 0.5,
        w: top.w,
        level,
        dir,
        speed: Math.min(430, 190 + level * 7.5),
        range,
        colorIdx: level
      };
      this.targetCameraY = Math.max(0, (level - 6) * this.slabH);
    }

    levelToScreenY(level) {
      return (this.host.height - 86) - level * this.slabH + this.cameraY;
    }

    drop() {
      if (!this.mover) return;
      const prev = this.blocks[this.blocks.length - 1];
      const cur = this.mover;
      const pal = getPalette();
      const color = pal.slabPalette[cur.colorIdx % pal.slabPalette.length];
      const delta = cur.x - prev.x;
      const absDelta = Math.abs(delta);

      if (absDelta >= cur.w) {
        this.debris.push({
          x: cur.x, y: cur.level * this.slabH, w: cur.w, h: this.slabH,
          vx: cur.dir * 60, vy: 20, rot: 0, vrot: cur.dir * 2.2, color
        });
        this.mover = null;
        Sound.fail();
        this.fx.shake(7, 0.2);
        this.host.gameOver(this.score);
        return;
      }

      let placedX = cur.x;
      let placedW = cur.w;

      if (absDelta <= 6.5) {
        placedX = prev.x;
        placedW = prev.w;
        this.streak++;
        this.score += 1 + Math.min(3, Math.floor(this.streak / 3));
        let txt = this.streak > 1 ? `PERFECT x${this.streak}` : 'PERFECT';
        if (this.streak >= 5 && placedW < this.baseWidth) {
          const grow = Math.min(18, this.baseWidth - placedW);
          placedW += grow;
          placedX -= grow / 2;
          txt = 'EXPAND +WIDTH';
        }
        const sy = this.levelToScreenY(cur.level);
        const cx = this.host.width * 0.5 + placedX + placedW * 0.5;
        this.flashes.push({ x: placedX, w: placedW, level: cur.level, life: 0.42, maxLife: 0.42 });
        this.fx.burst(cx, sy, pal.amber, 14, 150);
        this.fx.popup(cx, sy - 18, txt, pal.amber);
        Sound.perfect(this.streak);
      } else {
        this.streak = 0;
        this.score += 1;
        const os = Math.max(cur.x, prev.x);
        const oe = Math.min(cur.x + cur.w, prev.x + prev.w);
        placedX = os;
        placedW = oe - os;
        this.debris.push({
          x: delta > 0 ? oe : cur.x, y: cur.level * this.slabH, w: cur.w - placedW, h: this.slabH,
          vx: delta > 0 ? 75 : -75, vy: 30, rot: 0, vrot: delta > 0 ? 3.2 : -3.2, color
        });
        Sound.place(this.blocks.length);
      }

      this.blocks.push({ x: placedX, w: placedW, level: cur.level, colorIdx: cur.colorIdx });
      this.host.updateHUD(this.score, this.streak > 0 ? `x${this.streak}` : '0');
      this.spawnNext();
    }

    onAction() { this.drop(); }
    onKeyDown(k) {
      if (k === ' ' || k === 'ArrowDown' || k === 'Enter') { this.drop(); return true; }
      return false;
    }

    update(dt) {
      this.fx.update(dt);
      this.cameraY += (this.targetCameraY - this.cameraY) * Math.min(1, dt * 7);
      if (this.mover) {
        this.mover.x += this.mover.dir * this.mover.speed * dt;
        const minX = -this.mover.range - this.mover.w * 0.5;
        const maxX = this.mover.range - this.mover.w * 0.5;
        if (this.mover.x > maxX) { this.mover.x = maxX; this.mover.dir = -1; }
        else if (this.mover.x < minX) { this.mover.x = minX; this.mover.dir = 1; }
      }
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const d = this.debris[i];
        d.vy -= 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.rot += d.vrot * dt;
        if (d.y < this.cameraY - 300) this.debris.splice(i, 1);
      }
      for (let i = this.flashes.length - 1; i >= 0; i--) {
        this.flashes[i].life -= dt;
        if (this.flashes[i].life <= 0) this.flashes.splice(i, 1);
      }
    }

    drawSlab(ctx, cx, sy, w, h, color, pal) {
      const b = 7;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, sy); ctx.lineTo(cx + w, sy);
      ctx.lineTo(cx + w - b * 0.7, sy - b); ctx.lineTo(cx + b * 0.7, sy - b);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
      ctx.fillStyle = color; ctx.fillRect(cx, sy, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(cx, sy + h - 4, w, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(cx, sy, 3, h);
      ctx.strokeStyle = pal.dark ? 'rgba(0,0,0,0.35)' : 'rgba(26,25,23,0.15)';
      ctx.lineWidth = 1; ctx.strokeRect(cx + 0.5, sy + 0.5, w - 1, h - 1);
    }

    draw(ctx, w, h) {
      const pal = getPalette();
      ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillStyle = pal.muted; ctx.globalAlpha = 0.45;
      const startLv = Math.max(0, Math.floor(this.cameraY / this.slabH) - 2);
      for (let lv = startLv; lv < startLv + 26; lv += 5) {
        const sy = this.levelToScreenY(lv);
        if (sy < 12 || sy > h - 12) continue;
        ctx.fillRect(14, sy, 10, 1); ctx.fillText(String(lv).padStart(2, '0'), 28, sy + 3);
      }
      ctx.restore();

      ctx.save(); this.fx.applyShake(ctx);
      const cx = w * 0.5;
      const pedY = this.levelToScreenY(0) + this.slabH;
      ctx.fillStyle = pal.gridLine;
      ctx.fillRect(cx - this.baseWidth / 2 - 14, pedY, this.baseWidth + 28, h - pedY + 40);

      for (const b of this.blocks) {
        const sy = this.levelToScreenY(b.level);
        if (sy > h + 40 || sy < -60) continue;
        this.drawSlab(ctx, cx + b.x, sy, b.w, this.slabH, pal.slabPalette[b.colorIdx % pal.slabPalette.length], pal);
      }
      for (const f of this.flashes) {
        const sy = this.levelToScreenY(f.level);
        const p = 1 - f.life / f.maxLife;
        const pad = p * 22;
        ctx.save(); ctx.globalAlpha = (1 - p) * 0.85; ctx.strokeStyle = pal.amber; ctx.lineWidth = 2.5;
        ctx.strokeRect(cx + f.x - pad, sy - pad * 0.35, f.w + pad * 2, this.slabH + pad * 0.7);
        ctx.restore();
      }
      if (this.mover) {
        this.drawSlab(ctx, cx + this.mover.x, this.levelToScreenY(this.mover.level), this.mover.w, this.slabH, pal.slabPalette[this.mover.colorIdx % pal.slabPalette.length], pal);
      }
      for (const d of this.debris) {
        const sy = (this.host.height - 86) - d.y + this.cameraY;
        ctx.save(); ctx.translate(cx + d.x + d.w / 2, sy + d.h / 2); ctx.rotate(d.rot);
        ctx.fillStyle = d.color; ctx.globalAlpha = 0.85;
        ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h); ctx.restore();
      }
      this.fx.draw(ctx);
      ctx.restore();
    }
  };

  /* ------------------------------------------------------------------------
     ORBIT (Dual-Ring Flow Reflex)
     ------------------------------------------------------------------------ */
  K.Games.orbit = class OrbitGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0; this.flow = 1; this.angle = -Math.PI / 2; this.angularSpeed = 1.95;
      this.lane = 1; this.laneLerp = 1; this.trail = []; this.pips = []; this.hazards = [];
      this.elapsed = 0; this.pipTimer = 0; this.hazardTimer = 1.1; this.graceTime = 0; this.survivalAccum = 0;
      for (let i = 0; i < 4; i++) this.spawnPip(this.angle + 0.9 + i * 0.65, i % 2);
      this.host.updateHUD(0, 'x1');
    }

    norm(a) { const t = Math.PI * 2; return ((a % t) + t) % t; }
    diff(a, b) { let d = this.norm(a - b); if (d > Math.PI) d -= Math.PI * 2; return Math.abs(d); }
    spawnPip(a, lane) { this.pips.push({ angle: this.norm(a), lane, pulse: Math.random() * 6 }); }
    spawnHazard() {
      this.hazards.push({
        angle: this.norm(this.angle + 2.15 + Math.random()),
        lane: Math.random() < 0.5 ? 0 : 1,
        span: 0.28 + Math.min(0.18, this.elapsed * 0.003),
        speed: (Math.random() < 0.35 ? -0.45 : 0.32) * (1 + Math.min(0.8, this.elapsed * 0.01)),
        age: 0, maxAge: 7.5
      });
    }

    flipLane() { this.lane = this.lane === 0 ? 1 : 0; this.graceTime = 0.085; Sound.switchRing(this.lane === 1); }
    onAction() { this.flipLane(); }
    onKeyDown(k) {
      if (k === ' ' || k === 'ArrowUp' || k === 'ArrowDown' || k === 'Enter') { this.flipLane(); return true; }
      return false;
    }

    getMetrics() {
      const w = this.host.width, h = this.host.height, m = Math.min(w, h);
      return { cx: w * 0.5, cy: h * 0.5, rInner: m * 0.22, rOuter: m * 0.36 };
    }

    update(dt) {
      this.fx.update(dt);
      this.elapsed += dt;
      if (this.graceTime > 0) this.graceTime -= dt;
      this.angularSpeed = Math.min(3.5, 1.95 + this.elapsed * 0.024);
      this.angle = this.norm(this.angle + this.angularSpeed * dt);
      this.laneLerp += (this.lane - this.laneLerp) * Math.min(1, dt * 22);
      this.trail.unshift({ angle: this.angle, laneLerp: this.laneLerp, life: 0.25 });
      for (let i = this.trail.length - 1; i >= 0; i--) {
        this.trail[i].life -= dt;
        if (this.trail[i].life <= 0) this.trail.splice(i, 1);
      }

      this.pipTimer -= dt;
      if (this.pipTimer <= 0 && this.pips.length < 6) {
        this.spawnPip(this.angle + 1.8 + Math.random() * 2.2, Math.random() < 0.5 ? 0 : 1);
        this.pipTimer = 0.72;
      }
      this.hazardTimer -= dt;
      if (this.hazardTimer <= 0 && this.hazards.length < Math.min(6, 2 + Math.floor(this.elapsed / 12))) {
        this.spawnHazard();
        this.hazardTimer = Math.max(0.75, 1.65 - this.elapsed * 0.015);
      }

      const { cx, cy, rInner, rOuter } = this.getMetrics();
      const pr = rInner + (rOuter - rInner) * this.laneLerp;
      const px = cx + Math.cos(this.angle) * pr, py = cy + Math.sin(this.angle) * pr;
      const pal = getPalette();

      for (let i = this.pips.length - 1; i >= 0; i--) {
        const p = this.pips[i]; p.pulse += dt * 5;
        if (Math.abs(this.laneLerp - p.lane) < 0.42 && this.diff(this.angle, p.angle) < 0.2) {
          this.pips.splice(i, 1);
          const pts = 10 * this.flow; this.score += pts; this.flow = Math.min(8, this.flow + 1);
          Sound.place(this.flow + 2);
          this.fx.burst(px, py, pal.amber, 10, 130);
          this.fx.popup(px, py - 14, `+${pts}`, pal.amber);
          this.host.updateHUD(this.score, `x${this.flow}`);
        }
      }

      for (let i = this.hazards.length - 1; i >= 0; i--) {
        const hz = this.hazards[i]; hz.age += dt; hz.angle = this.norm(hz.angle + hz.speed * dt);
        if (hz.age > hz.maxAge) { this.hazards.splice(i, 1); continue; }
        if (hz.age < 0.65 || this.graceTime > 0) continue;
        if (Math.abs(this.laneLerp - hz.lane) < 0.35 && this.diff(this.angle, hz.angle) < hz.span * 0.5 + 0.07) {
          Sound.fail(); this.fx.burst(px, py, pal.vermilion, 22, 220); this.fx.shake(8, 0.22);
          this.host.gameOver(this.score); return;
        }
      }

      this.survivalAccum += dt * 4;
      if (this.survivalAccum >= 1) {
        const g = Math.floor(this.survivalAccum);
        this.survivalAccum -= g; this.score += g;
        this.host.updateHUD(this.score, `x${this.flow}`);
      }
    }

    draw(ctx, w, h) {
      const pal = getPalette(); ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, w, h);
      ctx.save(); this.fx.applyShake(ctx);
      const { cx, cy, rInner, rOuter } = this.getMetrics();
      ctx.strokeStyle = pal.gridLine; ctx.lineWidth = 1;
      for (let i = 0; i < 24; i++) {
        const a = (Math.PI * 2 * i) / 24;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (rOuter + 14), cy + Math.sin(a) * (rOuter + 14));
        ctx.lineTo(cx + Math.cos(a) * (rOuter + (i % 3 === 0 ? 22 : 18)), cy + Math.sin(a) * (rOuter + (i % 3 === 0 ? 22 : 18)));
        ctx.stroke();
      }
      [rInner, rOuter].forEach((r, idx) => {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.strokeStyle = idx === this.lane ? pal.ink : pal.gridLine;
        ctx.globalAlpha = idx === this.lane ? 0.38 : 0.9;
        ctx.lineWidth = idx === this.lane ? 3 : 2; ctx.stroke();
      });
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(cx, cy, rInner * 0.5, 0, Math.PI * 2);
      ctx.fillStyle = pal.bgAlt; ctx.fill(); ctx.strokeStyle = pal.gridLine; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = pal.muted; ctx.font = '600 10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText('FLOW', cx, cy - 8);
      ctx.fillStyle = this.flow >= 4 ? pal.amber : pal.ink; ctx.font = '700 22px "Space Grotesk", sans-serif'; ctx.fillText(`x${this.flow}`, cx, cy + 16);

      for (const p of this.pips) {
        const r = p.lane === 0 ? rInner : rOuter, x = cx + Math.cos(p.angle) * r, y = cy + Math.sin(p.angle) * r, sz = 6.5 + Math.sin(p.pulse) * 1.5;
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = pal.amber; ctx.fillRect(-sz * 0.7, -sz * 0.7, sz * 1.4, sz * 1.4); ctx.restore();
      }
      for (const hz of this.hazards) {
        const r = hz.lane === 0 ? rInner : rOuter, fi = Math.min(1, hz.age / 0.65), fo = hz.age > hz.maxAge - 0.6 ? Math.max(0, (hz.maxAge - hz.age) / 0.6) : 1;
        ctx.save(); ctx.globalAlpha = fi * fo; ctx.beginPath(); ctx.arc(cx, cy, r, hz.angle - hz.span * 0.5, hz.angle + hz.span * 0.5);
        ctx.strokeStyle = pal.vermilion; ctx.lineWidth = fi < 1 ? 4 : 11; ctx.lineCap = 'round'; ctx.stroke(); ctx.restore();
      }
      for (const t of this.trail) {
        const r = rInner + (rOuter - rInner) * t.laneLerp;
        ctx.save(); ctx.globalAlpha = (t.life / 0.25) * 0.35; ctx.fillStyle = pal.teal;
        ctx.beginPath(); ctx.arc(cx + Math.cos(t.angle) * r, cy + Math.sin(t.angle) * r, 7 * (t.life / 0.25), 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      const pr = rInner + (rOuter - rInner) * this.laneLerp;
      ctx.beginPath(); ctx.arc(cx + Math.cos(this.angle) * pr, cy + Math.sin(this.angle) * pr, 10, 0, Math.PI * 2);
      ctx.fillStyle = pal.teal; ctx.fill(); ctx.strokeStyle = pal.bg; ctx.lineWidth = 2.5; ctx.stroke();
      this.fx.draw(ctx); ctx.restore();
    }
  };

  /* ------------------------------------------------------------------------
     RICOCHET (Ball-Chain Brick Breaker)
     ------------------------------------------------------------------------ */
  K.Games.ricochet = class RicochetGame {
    constructor(host) {
      this.host = host; this.fx = new Effects(); this.cols = 7; this.rows = 8; this.reset();
    }

    reset() {
      this.fx.clear(); this.level = 1; this.ballCount = 1; this.pendingBalls = 0;
      this.blocks = []; this.pickups = []; this.balls = []; this.phase = 'aim';
      this.launchX = 0.5; this.nextLaunchX = null; this.aimAngle = -Math.PI / 2;
      this.isDragging = false; this.spawnQueue = 0; this.spawnTimer = 0; this.bouncePitch = 0; this.speedMult = 1;
      this.spawnRow(); this.host.updateHUD(0, '1'); this.host.setFastForward(false);
    }

    getArena() {
      const w = this.host.width, h = this.host.height;
      const padX = Math.max(24, (w - Math.min(w - 32, 460)) * 0.5);
      const aw = w - padX * 2, ah = h - 60;
      return { x: padX, y: 24, w: aw, h: ah, cellW: aw / this.cols, cellH: ah / this.rows };
    }

    spawnRow() {
      for (const b of this.blocks) b.row++;
      for (const p of this.pickups) p.row++;
      if (this.blocks.some((b) => b.row >= this.rows - 1)) {
        Sound.fail(); this.fx.shake(8, 0.22); this.host.setFastForward(false);
        this.host.gameOver(this.level - 1); return;
      }
      this.pickups = this.pickups.filter((p) => p.row < this.rows - 1);
      const cols = Array.from({ length: this.cols }, (_, i) => i).sort(() => Math.random() - 0.5);
      this.pickups.push({ col: cols[0], row: 0 });
      const count = Math.min(this.cols - 1, 2 + Math.floor(Math.random() * 3) + (this.level > 8 ? 1 : 0));
      for (let i = 1; i <= count; i++) {
        const hp = Math.random() < 0.22 && this.level >= 3 ? this.level * 2 : this.level;
        this.blocks.push({ col: cols[i], row: 0, hp, maxHp: hp, hitFlash: 0 });
      }
    }

    updateAim(px, py) {
      const a = this.getArena(), ox = a.x + this.launchX * a.w, oy = a.y + a.h - 10;
      let ang = Math.atan2(py - oy, px - ox);
      const minA = -Math.PI + 0.21, maxA = -0.21;
      ang = ang > 0 ? (px < ox ? minA : maxA) : Math.max(minA, Math.min(maxA, ang));
      this.aimAngle = ang;
    }

    fire() {
      if (this.phase !== 'aim') return;
      this.phase = 'firing'; this.spawnQueue = this.ballCount; this.spawnTimer = 0;
      this.nextLaunchX = null; this.bouncePitch = 0; this.speedMult = 1;
      this.host.setFastForward(true); Sound.click();
    }

    fastForward() { if (this.phase === 'firing') this.speedMult = 3.2; }
    onPointerDown(x, y) { if (this.phase === 'aim') { this.isDragging = true; this.updateAim(x, y); } }
    onPointerMove(x, y) { if (this.phase === 'aim') this.updateAim(x, y); }
    onPointerUp(x, y) { if (this.phase === 'aim' && this.isDragging) { this.updateAim(x, y); this.isDragging = false; this.fire(); } }
    onKeyDown(k) {
      if (this.phase !== 'aim') { if (k === ' ') { this.fastForward(); return true; } return false; }
      if (k === 'ArrowLeft') { this.aimAngle = Math.max(-Math.PI + 0.21, this.aimAngle - 0.08); return true; }
      if (k === 'ArrowRight') { this.aimAngle = Math.min(-0.21, this.aimAngle + 0.08); return true; }
      if (k === ' ' || k === 'Enter') { this.fire(); return true; }
      return false;
    }

    update(dt) {
      this.fx.update(dt);
      const a = this.getArena(), pal = getPalette(), simDt = Math.min(0.032, dt) * this.speedMult;
      for (const b of this.blocks) if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 5);
      if (this.phase !== 'firing') return;
      if (this.spawnQueue > 0) {
        this.spawnTimer -= simDt;
        if (this.spawnTimer <= 0) {
          this.balls.push({ x: a.x + this.launchX * a.w, y: a.y + a.h - 10, vx: Math.cos(this.aimAngle) * 560, vy: Math.sin(this.aimAngle) * 560, r: 6 });
          this.spawnQueue--; this.spawnTimer = 0.068;
        }
      }
      const stepDt = simDt / 3;
      for (let s = 0; s < 3; s++) {
        for (let i = this.balls.length - 1; i >= 0; i--) {
          const ball = this.balls[i]; ball.x += ball.vx * stepDt; ball.y += ball.vy * stepDt;
          if (ball.x - ball.r < a.x) { ball.x = a.x + ball.r; ball.vx = Math.abs(ball.vx); }
          else if (ball.x + ball.r > a.x + a.w) { ball.x = a.x + a.w - ball.r; ball.vx = -Math.abs(ball.vx); }
          if (ball.y - ball.r < a.y) { ball.y = a.y + ball.r; ball.vy = Math.abs(ball.vy); if (Math.abs(ball.vy) < 55) ball.vy = 70; }
          if (ball.y + ball.r >= a.y + a.h - 2 && ball.vy > 0) {
            if (this.nextLaunchX === null) this.nextLaunchX = Math.max(0.06, Math.min(0.94, (ball.x - a.x) / a.w));
            this.balls.splice(i, 1); continue;
          }
          for (let pi = this.pickups.length - 1; pi >= 0; pi--) {
            const p = this.pickups[pi], px = a.x + (p.col + 0.5) * a.cellW, py = a.y + (p.row + 0.5) * a.cellH;
            if ((ball.x - px) ** 2 + (ball.y - py) ** 2 < 256) {
              this.pickups.splice(pi, 1); this.pendingBalls++; Sound.place(6);
              this.fx.burst(px, py, pal.moss, 8, 110); this.fx.popup(px, py - 8, '+1', pal.moss);
            }
          }
          for (let bi = this.blocks.length - 1; bi >= 0; bi--) {
            const b = this.blocks[bi], rx = a.x + b.col * a.cellW + 4, ry = a.y + b.row * a.cellH + 4, rw = a.cellW - 8, rh = a.cellH - 8;
            const cx = Math.max(rx, Math.min(ball.x, rx + rw)), cy = Math.max(ry, Math.min(ball.y, ry + rh));
            const dx = ball.x - cx, dy = ball.y - cy;
            if (dx * dx + dy * dy <= ball.r * ball.r) {
              if (Math.abs(dx) > Math.abs(dy)) ball.vx = dx >= 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
              else ball.vy = dy >= 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
              b.hp--; b.hitFlash = 1; this.bouncePitch++; Sound.bounce(this.bouncePitch);
              if (b.hp <= 0) { this.blocks.splice(bi, 1); this.fx.burst(rx + rw / 2, ry + rh / 2, pal.vermilion, 10, 140); this.fx.shake(2.5, 0.06); }
              break;
            }
          }
        }
      }
      if (this.spawnQueue === 0 && this.balls.length === 0) {
        this.ballCount += this.pendingBalls; this.pendingBalls = 0;
        if (this.nextLaunchX !== null) this.launchX = this.nextLaunchX;
        this.level++; this.phase = 'aim'; this.host.setFastForward(false);
        this.host.updateHUD(this.level - 1, String(this.ballCount));
        this.spawnRow();
      }
    }

    draw(ctx, w, h) {
      const pal = getPalette(); ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, w, h);
      ctx.save(); this.fx.applyShake(ctx);
      const a = this.getArena();
      ctx.fillStyle = pal.bgAlt; ctx.fillRect(a.x, a.y, a.w, a.h); ctx.strokeStyle = pal.gridLine; ctx.lineWidth = 1.5; ctx.strokeRect(a.x, a.y, a.w, a.h);
      const dyLine = a.y + (this.rows - 1) * a.cellH;
      ctx.save(); ctx.setLineDash([5, 5]); ctx.strokeStyle = pal.vermilion; ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(a.x, dyLine); ctx.lineTo(a.x + a.w, dyLine); ctx.stroke(); ctx.restore();
      for (const p of this.pickups) {
        const px = a.x + (p.col + 0.5) * a.cellW, py = a.y + (p.row + 0.5) * a.cellH;
        ctx.beginPath(); ctx.arc(px, py, 10, 0, Math.PI * 2); ctx.strokeStyle = pal.moss; ctx.lineWidth = 2; ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fillStyle = pal.moss; ctx.fill();
      }
      for (const b of this.blocks) {
        const rx = a.x + b.col * a.cellW + 4, ry = a.y + b.row * a.cellH + 4, rw = a.cellW - 8, rh = a.cellH - 8;
        const ratio = Math.min(1, b.hp / Math.max(4, this.level * 1.5));
        ctx.fillStyle = b.hitFlash > 0.2 ? pal.ink : ratio > 0.65 ? pal.vermilion : ratio > 0.35 ? pal.amber : pal.teal;
        roundRect(ctx, rx, ry, rw, rh, 6); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(rx + 2, ry + rh - 3, rw - 4, 3);
        ctx.fillStyle = '#FFFFFF'; ctx.font = '700 13px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(String(b.hp), rx + rw * 0.5, ry + rh * 0.5);
      }
      const ox = a.x + this.launchX * a.w, oy = a.y + a.h - 10;
      if (this.phase === 'aim') {
        ctx.save(); ctx.setLineDash([4, 6]); ctx.strokeStyle = pal.ink; ctx.globalAlpha = 0.55; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ox, oy);
        const dx = Math.cos(this.aimAngle), dy = Math.sin(this.aimAngle);
        let tW = Infinity;
        if (dx < -0.001) tW = Math.min(tW, (a.x + 6 - ox) / dx);
        if (dx > 0.001) tW = Math.min(tW, (a.x + a.w - 6 - ox) / dx);
        if (dy < -0.001) tW = Math.min(tW, (a.y + 6 - oy) / dy);
        if (tW < 280) { const hx = ox + dx * tW, hy = oy + dy * tW; ctx.lineTo(hx, hy); ctx.lineTo(hx - dx * 120, hy + dy * 120); }
        else ctx.lineTo(ox + dx * 280, oy + dy * 280);
        ctx.stroke(); ctx.restore();
        ctx.beginPath(); ctx.arc(ox, oy, 7, 0, Math.PI * 2); ctx.fillStyle = pal.ink; ctx.fill();
        ctx.fillStyle = pal.muted; ctx.font = '600 11px "IBM Plex Mono", monospace'; ctx.textAlign = 'center'; ctx.fillText(`x${this.ballCount}`, ox, oy + 19);
      }
      for (const ball of this.balls) { ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fillStyle = pal.ink; ctx.fill(); }
      this.fx.draw(ctx); ctx.restore();
    }
  };

  /* ------------------------------------------------------------------------
     GRIDFIT (8x8 Polyomino Line-Blaster)
     ------------------------------------------------------------------------ */
  const SHAPES = [
    [[1]], [[1, 1]], [[1], [1]], [[1, 1, 1]], [[1], [1], [1]],
    [[1, 1, 1, 1]], [[1], [1], [1], [1]], [[1, 1], [1, 1]],
    [[1, 1, 1], [1, 1, 1], [1, 1, 1]], [[1, 0], [1, 1]], [[0, 1], [1, 1]],
    [[1, 1], [1, 0]], [[1, 1], [0, 1]], [[1, 1, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 1, 1]], [[1, 1, 0], [0, 1, 1]], [[0, 1, 1], [1, 1, 0]],
    [[1, 0, 0], [1, 1, 1]], [[0, 0, 1], [1, 1, 1]], [[1, 1, 1], [1, 0, 0]], [[1, 1, 1], [0, 0, 1]]
  ];

  K.Games.gridfit = class GridFitGame {
    constructor(host) { this.host = host; this.fx = new Effects(); this.size = 8; this.reset(); }
    reset() {
      this.fx.clear(); this.score = 0; this.combo = 0;
      this.grid = Array.from({ length: this.size }, () => Array(this.size).fill(null));
      this.tray = [null, null, null]; this.draggingIdx = -1; this.selectedIdx = -1;
      this.pointerX = 0; this.pointerY = 0; this.clearFlashes = [];
      this.refillTray(); this.host.updateHUD(0, '0');
    }
    refillTray() {
      const pal = getPalette();
      for (let i = 0; i < 3; i++) {
        const shape = SHAPES[Math.floor(Math.random() * (this.score < 120 ? 15 : SHAPES.length))];
        this.tray[i] = { cells: shape, rows: shape.length, cols: shape[0].length, colorIdx: Math.floor(Math.random() * pal.slabPalette.length) };
      }
      this.checkGameOver();
    }
    getLayout() {
      const w = this.host.width, h = this.host.height, trayH = 114, topPad = 18;
      const availH = h - trayH - topPad - 12, availW = w - 36;
      const boardSize = Math.floor(Math.min(availW, availH) / this.size) * this.size;
      const cell = boardSize / this.size, boardX = Math.floor((w - boardSize) * 0.5), boardY = topPad + Math.floor((availH - boardSize) * 0.5);
      return { boardX, boardY, boardSize, cell, trayY: boardY + boardSize + 14, w, h };
    }
    canPlace(p, r0, c0) {
      if (!p) return false;
      for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) {
        if (!p.cells[r][c]) continue;
        const gr = r0 + r, gc = c0 + c;
        if (gr < 0 || gr >= this.size || gc < 0 || gc >= this.size || this.grid[gr][gc] !== null) return false;
      }
      return true;
    }
    checkGameOver() {
      if (this.tray.every((p) => p === null)) return;
      for (const p of this.tray) if (p) for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) if (this.canPlace(p, r, c)) return;
      Sound.fail(); this.fx.shake(7, 0.22); this.host.gameOver(this.score);
    }
    anchor(p, px, py, lift = 0) {
      const L = this.getLayout();
      return { col: Math.round((px - p.cols * L.cell * 0.5 - L.boardX) / L.cell), row: Math.round((py - lift - p.rows * L.cell * 0.5 - L.boardY) / L.cell) };
    }
    placePiece(idx, r0, c0) {
      const p = this.tray[idx]; if (!this.canPlace(p, r0, c0)) return false;
      const pal = getPalette(), L = this.getLayout(); let placed = 0;
      for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) if (p.cells[r][c]) { this.grid[r0 + r][c0 + c] = p.colorIdx; placed++; }
      this.tray[idx] = null; this.score += placed * 5;
      const fullR = [], fullC = [];
      for (let r = 0; r < this.size; r++) if (this.grid[r].every((v) => v !== null)) fullR.push(r);
      for (let c = 0; c < this.size; c++) if (this.grid.every((row) => row[c] !== null)) fullC.push(c);
      const lines = fullR.length + fullC.length;
      if (lines > 0) {
        this.combo++;
        const set = new Set();
        fullR.forEach((r) => { for (let c = 0; c < this.size; c++) set.add(`${r},${c}`); });
        fullC.forEach((c) => { for (let r = 0; r < this.size; r++) set.add(`${r},${c}`); });
        set.forEach((k) => {
          const [r, c] = k.split(',').map(Number);
          this.fx.burst(L.boardX + (c + 0.5) * L.cell, L.boardY + (r + 0.5) * L.cell, pal.slabPalette[this.grid[r][c] % pal.slabPalette.length], 5, 135);
          this.clearFlashes.push({ r, c, life: 0.25, maxLife: 0.25 });
          this.grid[r][c] = null;
        });
        const bonus = lines * lines * 40 * this.combo; this.score += bonus;
        Sound.shatter(this.combo); this.fx.shake(4 + lines * 1.8, 0.16);
        this.fx.popup(L.boardX + L.boardSize * 0.5, L.boardY + L.boardSize * 0.45, lines >= 2 ? `${lines}x CROSS +${bonus}` : `CLEAR +${bonus}`, pal.amber);
      } else { this.combo = 0; Sound.place(placed); }
      this.host.updateHUD(this.score, this.combo > 0 ? `x${this.combo}` : '0');
      if (this.tray.every((x) => x === null)) this.refillTray(); else this.checkGameOver();
      return true;
    }
    hitTray(x, y) {
      const L = this.getLayout(); if (y < L.trayY - 12 || y > L.h) return -1;
      const rel = x - L.boardX; if (rel < -24 || rel > L.boardSize + 24) return -1;
      const idx = Math.max(0, Math.min(2, Math.floor(rel / (L.boardSize / 3))));
      return this.tray[idx] ? idx : -1;
    }
    onPointerDown(x, y) {
      this.pointerX = x; this.pointerY = y;
      const idx = this.hitTray(x, y);
      if (idx !== -1) { this.draggingIdx = idx; this.selectedIdx = idx; Sound.click(); return; }
      if (this.selectedIdx !== -1 && this.tray[this.selectedIdx]) {
        const { row, col } = this.anchor(this.tray[this.selectedIdx], x, y, 0);
        if (this.placePiece(this.selectedIdx, row, col)) this.selectedIdx = -1;
      }
    }
    onPointerMove(x, y) { this.pointerX = x; this.pointerY = y; }
    onPointerUp(x, y) {
      this.pointerX = x; this.pointerY = y;
      if (this.draggingIdx !== -1) {
        const idx = this.draggingIdx, p = this.tray[idx]; this.draggingIdx = -1;
        if (p) { const { row, col } = this.anchor(p, x, y, 36); if (this.placePiece(idx, row, col)) this.selectedIdx = -1; }
      }
    }
    update(dt) {
      this.fx.update(dt);
      for (let i = this.clearFlashes.length - 1; i >= 0; i--) { this.clearFlashes[i].life -= dt; if (this.clearFlashes[i].life <= 0) this.clearFlashes.splice(i, 1); }
    }
    drawCell(ctx, x, y, sz, color, alpha = 1) {
      ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color; roundRect(ctx, x + 2, y + 2, sz - 4, sz - 4, 5); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(x + 5, y + 4, sz - 10, 3);
      ctx.fillStyle = 'rgba(0,0,0,0.16)'; ctx.fillRect(x + 4, y + sz - 5, sz - 8, 3); ctx.restore();
    }
    draw(ctx, w, h) {
      const pal = getPalette(); ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, w, h);
      ctx.save(); this.fx.applyShake(ctx);
      const L = this.getLayout();
      const aIdx = this.draggingIdx !== -1 ? this.draggingIdx : this.selectedIdx;
      const aPiece = aIdx !== -1 ? this.tray[aIdx] : null;
      let ghost = null;
      if (aPiece && this.pointerY < L.trayY + 24) {
        const { row, col } = this.anchor(aPiece, this.pointerX, this.pointerY, this.draggingIdx !== -1 ? 36 : 0);
        if (this.canPlace(aPiece, row, col)) ghost = { row, col, piece: aPiece };
      }
      ctx.fillStyle = pal.bgAlt; roundRect(ctx, L.boardX - 6, L.boardY - 6, L.boardSize + 12, L.boardSize + 12, 10); ctx.fill();
      ctx.strokeStyle = pal.gridLine; ctx.lineWidth = 1.5; ctx.stroke();
      for (let r = 0; r < this.size; r++) for (let c = 0; c < this.size; c++) {
        const x = L.boardX + c * L.cell, y = L.boardY + r * L.cell;
        ctx.fillStyle = pal.cellEmpty; roundRect(ctx, x + 2, y + 2, L.cell - 4, L.cell - 4, 4); ctx.fill();
        if (this.grid[r][c] !== null) this.drawCell(ctx, x, y, L.cell, pal.slabPalette[this.grid[r][c] % pal.slabPalette.length]);
      }
      if (ghost) {
        const colHex = pal.slabPalette[ghost.piece.colorIdx % pal.slabPalette.length];
        for (let r = 0; r < ghost.piece.rows; r++) for (let c = 0; c < ghost.piece.cols; c++)
          if (ghost.piece.cells[r][c]) this.drawCell(ctx, L.boardX + (ghost.col + c) * L.cell, L.boardY + (ghost.row + r) * L.cell, L.cell, colHex, 0.42);
      }
      for (const fl of this.clearFlashes) {
        ctx.save(); ctx.globalAlpha = fl.life / fl.maxLife; ctx.fillStyle = pal.amber;
        roundRect(ctx, L.boardX + fl.c * L.cell + 2, L.boardY + fl.r * L.cell + 2, L.cell - 4, L.cell - 4, 4); ctx.fill(); ctx.restore();
      }
      const slotW = L.boardSize / 3, mini = Math.min(20, L.cell * 0.56);
      for (let i = 0; i < 3; i++) {
        const sx = L.boardX + i * slotW, sel = this.selectedIdx === i && this.draggingIdx === -1;
        ctx.fillStyle = sel ? pal.cellEmpty : pal.bgAlt; roundRect(ctx, sx + 4, L.trayY, slotW - 8, 92, 8); ctx.fill();
        ctx.strokeStyle = sel ? pal.vermilion : pal.gridLine; ctx.lineWidth = sel ? 2 : 1; ctx.stroke();
        const p = this.tray[i]; if (!p || this.draggingIdx === i) continue;
        const ox = sx + (slotW - p.cols * mini) * 0.5, oy = L.trayY + (92 - p.rows * mini) * 0.5;
        const col = pal.slabPalette[p.colorIdx % pal.slabPalette.length];
        for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) if (p.cells[r][c]) this.drawCell(ctx, ox + c * mini, oy + r * mini, mini, col);
      }
      if (this.draggingIdx !== -1 && this.tray[this.draggingIdx]) {
        const p = this.tray[this.draggingIdx], col = pal.slabPalette[p.colorIdx % pal.slabPalette.length], dc = L.cell * 0.92;
        const ox = this.pointerX - p.cols * dc * 0.5, oy = this.pointerY - 36 - p.rows * dc * 0.5;
        for (let r = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++) if (p.cells[r][c]) this.drawCell(ctx, ox + c * dc, oy + r * dc, dc, col, 0.94);
      }
      this.fx.draw(ctx); ctx.restore();
    }
  };
})();
