/* ==========================================================================
   KINETIC — Shared Core: Procedural Web Audio, Effects, Palette, Catalog & SVG Art
   Developed by Bishant
   ========================================================================== */

(() => {
  'use strict';

  const K = (window.KINETIC = window.KINETIC || {});
  K.Games = {};

  /* ------------------------------------------------------------------------
     1. PROCEDURAL WEB AUDIO SYNTH
     ------------------------------------------------------------------------ */
  K.Sound = (() => {
    let ctx = null;
    let enabled = true;
    const SCALE = [
      261.63, 293.66, 329.63, 392.0, 440.0,
      523.25, 587.33, 659.25, 783.99, 880.0,
      1046.5, 1174.66, 1318.51, 1567.98
    ];

    function ensureCtx() {
      if (!enabled) return null;
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function tone(freq, dur = 0.09, type = 'triangle', peak = 0.13, slideTo = null) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(25, slideTo), now + dur);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.007);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    function noise(dur = 0.08, peak = 0.09, filterFreq = 1800) {
      const c = ensureCtx();
      if (!c) return;
      const bufSize = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, bufSize, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      const flt = c.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = filterFreq;
      const g = c.createGain();
      const now = c.currentTime;
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(c.destination);
      src.start(now);
    }

    return {
      isEnabled: () => enabled,
      setEnabled(v) { enabled = !!v; },
      click() { tone(520, 0.035, 'triangle', 0.09, 280); },
      place(step = 0) {
        tone(SCALE[Math.min(SCALE.length - 1, Math.max(0, step % SCALE.length))], 0.11, 'triangle', 0.13);
      },
      perfect(streak = 1) {
        const idx = Math.min(SCALE.length - 1, Math.max(0, streak + 2));
        tone(SCALE[idx], 0.18, 'sine', 0.15);
        setTimeout(() => tone(SCALE[Math.min(SCALE.length - 1, idx + 2)], 0.16, 'triangle', 0.1), 45);
      },
      bounce(p = 0) {
        const f = 340 + Math.min(18, p) * 30;
        tone(f, 0.045, 'sine', 0.08, f * 0.85);
      },
      shatter(combo = 1) {
        const b = SCALE[Math.min(SCALE.length - 3, combo + 1)];
        tone(b, 0.14, 'triangle', 0.15);
        setTimeout(() => tone(b * 1.25, 0.14, 'sine', 0.12), 45);
        setTimeout(() => tone(b * 1.5, 0.18, 'sine', 0.1), 90);
      },
      switchRing(outer) { tone(outer ? 480 : 340, 0.06, 'sine', 0.11, outer ? 620 : 260); },
      slice() {
        noise(0.09, 0.14, 2600);
        tone(760, 0.08, 'sine', 0.09, 260);
      },
      pop(step = 0) {
        const f = 420 + Math.min(10, step) * 48;
        tone(f, 0.065, 'sine', 0.12, f * 1.45);
      },
      thwack(power = 1) {
        noise(0.05, 0.11 * power, 900);
        tone(220 + 60 * power, 0.07, 'triangle', 0.14, 110);
      },
      bowRelease() {
        tone(240, 0.12, 'triangle', 0.11, 130);
        noise(0.07, 0.08, 3200);
      },
      arrowHit(bullseye = false) {
        tone(bullseye ? 660 : 180, 0.11, 'triangle', 0.14, bullseye ? 990 : 95);
        if (bullseye) setTimeout(() => tone(1046.5, 0.18, 'sine', 0.13), 55);
      },
      clack(intensity = 0.7) {
        const g = Math.min(0.16, 0.04 + intensity * 0.1);
        tone(680 + intensity * 240, 0.032, 'triangle', g, 340);
      },
      pocket() {
        tone(310, 0.12, 'sine', 0.14, 140);
        setTimeout(() => tone(523.25, 0.14, 'triangle', 0.12), 60);
      },
      chessTap(capture = false) {
        tone(capture ? 280 : 360, 0.055, 'triangle', 0.13, 150);
        if (capture) noise(0.04, 0.08, 1200);
      },
      dice() {
        [0, 45, 95, 145].forEach((d, i) => {
          setTimeout(() => tone(380 + i * 70 + Math.random() * 60, 0.03, 'square', 0.05, 220), d);
        });
      },
      coin() {
        tone(987.77, 0.07, 'sine', 0.11);
        setTimeout(() => tone(1318.51, 0.12, 'sine', 0.11), 50);
      },
      jump() { tone(260, 0.1, 'sine', 0.1, 520); },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 85);
        });
      },
      fail() {
        tone(210, 0.22, 'sawtooth', 0.09, 88);
        setTimeout(() => tone(130, 0.26, 'triangle', 0.11, 72), 80);
      },
      mission() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          setTimeout(() => tone(f, 0.16, 'triangle', 0.12), i * 65);
        });
      }
    };
  })();

  /* ------------------------------------------------------------------------
     2. PALETTE & CANVAS HELPERS
     ------------------------------------------------------------------------ */
  K.getPalette = function getPalette() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return dark
      ? {
          dark: true,
          bg: '#131210',
          bgAlt: '#1B1A17',
          gridLine: '#2A2823',
          cellEmpty: '#1D1C18',
          ink: '#F2EFE9',
          muted: '#9A9488',
          vermilion: '#EE5839',
          amber: '#E9A02D',
          teal: '#2EA39A',
          moss: '#42A368',
          cobalt: '#5293C7',
          slabPalette: ['#EE5839', '#E9A02D', '#2EA39A', '#42A368', '#D97757', '#5293C7', '#C9963B']
        }
      : {
          dark: false,
          bg: '#EAE5DA',
          bgAlt: '#E2DDD1',
          gridLine: '#D3CCB9',
          cellEmpty: '#DFD9CC',
          ink: '#1A1917',
          muted: '#6E695F',
          vermilion: '#DF4728',
          amber: '#D58815',
          teal: '#1A6E68',
          moss: '#2B7A4B',
          cobalt: '#2D5F8B',
          slabPalette: ['#DF4728', '#D58815', '#1A6E68', '#2B7A4B', '#C95D3A', '#2D5F8B', '#B98223']
        };
  };

  K.roundRect = function roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  };

  /* ------------------------------------------------------------------------
     3. PARTICLE, POPUP, RING & SCREEN SHAKE EFFECTS
     ------------------------------------------------------------------------ */
  K.Effects = class Effects {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.shakeTime = 0;
      this.shakeMag = 0;
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.popups.length = 0;
      this.shakeTime = 0;
    }

    burst(x, y, color, count = 12, speed = 180, gravity = 340) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
        const spd = speed * (0.4 + Math.random() * 0.8);
        this.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 20,
          size: 2.5 + Math.random() * 4.5,
          color,
          life: 0.4 + Math.random() * 0.3,
          maxLife: 0.7,
          gravity,
          circle: Math.random() < 0.45
        });
      }
    }

    ring(x, y, color, maxR = 46) {
      this.rings.push({ x, y, color, r: 6, maxR, life: 0.35, maxLife: 0.35 });
    }

    popup(x, y, text, color) {
      this.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    }

    shake(mag = 5, dur = 0.14) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, dur);
    }

    update(dt) {
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime === 0) this.shakeMag = 0;
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) { this.rings.splice(i, 1); continue; }
        r.r = r.maxR * (1 - r.life / r.maxLife);
      }
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const f = this.popups[i];
        f.life -= dt;
        if (f.life <= 0) { this.popups.splice(i, 1); continue; }
        f.y -= 42 * dt;
      }
    }

    applyShake(ctx) {
      if (this.shakeTime > 0 && this.shakeMag > 0) {
        ctx.translate(
          (Math.random() - 0.5) * 2 * this.shakeMag,
          (Math.random() - 0.5) * 2 * this.shakeMag
        );
      }
    }

    draw(ctx) {
      for (const r of this.rings) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.life / r.maxLife);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        if (p.circle) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        }
        ctx.restore();
      }
      for (const f of this.popups) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.45);
        ctx.font = '700 15px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }
  };

  /* ------------------------------------------------------------------------
     4. 12-GAME CATALOG & CUSTOM VECTOR ARTWORK THUMBNAILS
     ------------------------------------------------------------------------ */
  K.SVG_ART = {
    fruitninja: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#2A1F18"/><path d="M0 24H160M0 52H160M0 80H160" stroke="#3B2C22" stroke-width="1.5"/><g class="svg-float"><path d="M44 68 A24 24 0 0 1 82 34 Z" fill="#2F855A"/><path d="M48 64 A20 20 0 0 1 78 38 Z" fill="#E53E3E"/><path d="M58 76 A24 24 0 0 0 96 42 Z" fill="#2F855A"/><path d="M62 72 A20 20 0 0 0 92 46 Z" fill="#E53E3E"/></g><circle cx="118" cy="34" r="13" fill="#ED8936"/><circle cx="118" cy="34" r="9.5" fill="#FBD38D"/><path d="M22 86 Q80 50 144 16" stroke="#FFF7ED" stroke-width="4" stroke-linecap="round" fill="none" opacity="0.92"/></svg>`,
    templerun: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#1F2421"/><polygon points="62,28 98,28 144,100 16,100" fill="#8C7A5B"/><polygon points="73,28 87,28 106,100 54,100" fill="#A69374"/><rect x="44" y="14" width="12" height="44" fill="#574B3A"/><rect x="104" y="14" width="12" height="44" fill="#574B3A"/><circle cx="80" cy="48" r="5" fill="#F4A738"/><circle cx="80" cy="64" r="6.5" fill="#F4A738"/><circle cx="80" cy="83" r="8" fill="#DF4728"/></svg>`,
    chess: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#3B2A1E"/><g transform="translate(30,10)"><rect width="100" height="80" fill="#ECD9B9"/><rect x="25" y="0" width="25" height="20" fill="#8C5A34"/><rect x="75" y="0" width="25" height="20" fill="#8C5A34"/><rect x="0" y="20" width="25" height="20" fill="#8C5A34"/><rect x="50" y="20" width="25" height="20" fill="#8C5A34"/><rect x="25" y="40" width="25" height="20" fill="#8C5A34"/><rect x="75" y="40" width="25" height="20" fill="#8C5A34"/><rect x="0" y="60" width="25" height="20" fill="#8C5A34"/><rect x="50" y="60" width="25" height="20" fill="#8C5A34"/><text x="37" y="55" font-size="26" text-anchor="middle" fill="#1A1917">&#9822;</text><text x="63" y="36" font-size="26" text-anchor="middle" fill="#FFFFFF" stroke="#1A1917" stroke-width="0.6">&#9813;</text></g></svg>`,
    ludo: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#F4EFE6"/><rect x="30" y="5" width="38" height="38" rx="4" fill="#DF4728"/><rect x="92" y="5" width="38" height="38" rx="4" fill="#2B7A4B"/><rect x="30" y="57" width="38" height="38" rx="4" fill="#2D5F8B"/><rect x="92" y="57" width="38" height="38" rx="4" fill="#D58815"/><polygon points="68,43 92,43 80,50" fill="#2B7A4B"/><polygon points="92,43 92,57 80,50" fill="#D58815"/><polygon points="68,57 92,57 80,50" fill="#2D5F8B"/><polygon points="68,43 68,57 80,50" fill="#DF4728"/><rect x="70" y="40" width="20" height="20" rx="4" fill="#FFFFFF" stroke="#1A1917" stroke-width="1.5"/><circle cx="76" cy="46" r="1.8" fill="#1A1917"/><circle cx="84" cy="54" r="1.8" fill="#1A1917"/><circle cx="80" cy="50" r="1.8" fill="#DF4728"/></svg>`,
    carrom: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#5B3A24"/><rect x="14" y="8" width="132" height="84" rx="8" fill="#F0DFC1"/><circle cx="22" cy="16" r="6" fill="#1A1917"/><circle cx="138" cy="16" r="6" fill="#1A1917"/><circle cx="22" cy="84" r="6" fill="#1A1917"/><circle cx="138" cy="84" r="6" fill="#1A1917"/><circle cx="80" cy="46" r="18" fill="none" stroke="#C53030" stroke-width="1.5"/><circle cx="80" cy="46" r="5" fill="#DF4728"/><circle cx="70" cy="42" r="4.5" fill="#1A1917"/><circle cx="90" cy="42" r="4.5" fill="#FBF9F4" stroke="#8C7A5B"/><circle cx="80" cy="76" r="6.5" fill="#2EA39A" stroke="#1A1917" stroke-width="1.2"/></svg>`,
    bubbles: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#1D2630"/><circle cx="36" cy="22" r="11" fill="#EE5839"/><circle cx="58" cy="22" r="11" fill="#EE5839"/><circle cx="80" cy="22" r="11" fill="#E9A02D"/><circle cx="102" cy="22" r="11" fill="#2EA39A"/><circle cx="124" cy="22" r="11" fill="#2EA39A"/><circle cx="47" cy="41" r="11" fill="#E9A02D"/><circle cx="69" cy="41" r="11" fill="#2EA39A"/><circle cx="91" cy="41" r="11" fill="#EE5839"/><circle cx="113" cy="41" r="11" fill="#42A368"/><line x1="80" y1="88" x2="62" y2="54" stroke="#F4F1EA" stroke-dasharray="4 4" stroke-width="2"/><circle cx="80" cy="88" r="10" fill="#EE5839" stroke="#FFFFFF" stroke-width="1.5"/></svg>`,
    tennis: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#215A36"/><polygon points="34,14 126,14 148,92 12,92" fill="#2D7A49" stroke="#F4F1EA" stroke-width="2"/><line x1="22" y1="48" x2="138" y2="48" stroke="#F4F1EA" stroke-width="2.5"/><line x1="80" y1="14" x2="80" y2="92" stroke="#F4F1EA" stroke-width="1.2" opacity="0.65"/><circle cx="98" cy="38" r="6" fill="#D9F94D" class="svg-float"/><rect x="52" y="76" width="32" height="7" rx="3.5" fill="#DF4728"/></svg>`,
    archery: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="68" fill="#82B6C9"/><rect y="68" width="160" height="32" fill="#3C7A4C"/><circle cx="116" cy="48" r="24" fill="#FBF9F4" stroke="#1A1917" stroke-width="1"/><circle cx="116" cy="48" r="18" fill="#2D5F8B"/><circle cx="116" cy="48" r="12" fill="#DF4728"/><circle cx="116" cy="48" r="6" fill="#F4A738"/><path d="M32 22 Q48 50 32 78" fill="none" stroke="#6B4423" stroke-width="3.5"/><line x1="34" y1="50" x2="94" y2="48" stroke="#1A1917" stroke-width="2"/><polygon points="94,48 86,44 86,52" fill="#DF4728"/></svg>`,
    stack: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#EAE5DA"/><rect x="44" y="74" width="72" height="14" rx="2" fill="#DF4728"/><rect x="48" y="58" width="64" height="14" rx="2" fill="#D58815"/><rect x="52" y="42" width="56" height="14" rx="2" fill="#1A6E68"/><rect x="64" y="26" width="56" height="14" rx="2" fill="#2B7A4B" class="svg-float"/></svg>`,
    orbit: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#191815"/><circle cx="80" cy="50" r="34" fill="none" stroke="#434039" stroke-width="2"/><circle cx="80" cy="50" r="20" fill="none" stroke="#F2EFE9" stroke-width="2" opacity="0.5"/><path d="M80 16 A34 34 0 0 1 112 38" fill="none" stroke="#EE5839" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="50" r="6" fill="#2EA39A"/><rect x="108" y="54" width="8" height="8" transform="rotate(45 112 58)" fill="#E9A02D"/></svg>`,
    ricochet: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#EAE5DA"/><rect x="24" y="14" width="24" height="16" rx="3" fill="#DF4728"/><rect x="54" y="14" width="24" height="16" rx="3" fill="#D58815"/><rect x="114" y="14" width="24" height="16" rx="3" fill="#1A6E68"/><rect x="54" y="36" width="24" height="16" rx="3" fill="#DF4728"/><circle cx="96" cy="44" r="6" fill="none" stroke="#2B7A4B" stroke-width="2"/><path d="M80 86 L40 50 L66 30" fill="none" stroke="#1A1917" stroke-dasharray="4 4" stroke-width="2"/><circle cx="80" cy="86" r="5" fill="#1A1917"/></svg>`,
    gridfit: `<svg viewBox="0 0 160 100" xmlns="http://www.w3.org/2000/svg"><rect width="160" height="100" fill="#1E1D1A"/><g transform="translate(42,12)"><rect x="0" y="0" width="17" height="17" rx="3" fill="#2F2D28"/><rect x="20" y="0" width="17" height="17" rx="3" fill="#EE5839"/><rect x="40" y="0" width="17" height="17" rx="3" fill="#EE5839"/><rect x="60" y="0" width="17" height="17" rx="3" fill="#2F2D28"/><rect x="0" y="20" width="17" height="17" rx="3" fill="#2EA39A"/><rect x="20" y="20" width="17" height="17" rx="3" fill="#EE5839"/><rect x="40" y="20" width="17" height="17" rx="3" fill="#E9A02D"/><rect x="60" y="20" width="17" height="17" rx="3" fill="#E9A02D"/><rect x="0" y="40" width="17" height="17" rx="3" fill="#2EA39A"/><rect x="20" y="40" width="17" height="17" rx="3" fill="#2EA39A"/><rect x="40" y="40" width="17" height="17" rx="3" fill="#E9A02D"/><rect x="60" y="40" width="17" height="17" rx="3" fill="#2F2D28"/><rect x="0" y="60" width="17" height="17" rx="3" fill="#2F2D28"/><rect x="20" y="60" width="17" height="17" rx="3" fill="#42A368"/><rect x="40" y="60" width="17" height="17" rx="3" fill="#42A368"/><rect x="60" y="60" width="17" height="17" rx="3" fill="#42A368"/></g></svg>`
  };

  K.CATALOG = [
    {
      id: 'fruitninja', num: '01', title: 'Fruit Ninja', category: 'action', categoryLabel: 'ACTION & REFLEX', tag: 'BLADE SLICE', color: '#DF4728',
      eyebrow: 'GAME 01 / BLADE ARCADE',
      subtitle: 'Swipe across flying fruits to slice juicy combos. Never touch a spiked bomb.',
      desc: 'Drag or swipe across the dojo wall to split fruits into tumbling halves. Slice 3+ fruits in a single stroke for Blitz combos.',
      scoreLabel: 'SCORE', extraLabel: 'LIVES',
      controlsHTML: '<span>Click &amp; Drag / Swipe across fruits &middot; Avoid Bombs</span>',
      medals: [25, 65, 130]
    },
    {
      id: 'templerun', num: '02', title: 'Temple Run', category: 'action', categoryLabel: 'ACTION & REFLEX', tag: '3D RUNNER', color: '#D58815',
      eyebrow: 'GAME 02 / ENDLESS TEMPLE',
      subtitle: 'Sprint the ancient 3-lane stone causeway. Leap fire traps, slide under arches, grab gold.',
      desc: 'Switch lanes with Left/Right (A/D), jump with Up/Space (W), and slide with Down (S) — or swipe on touchscreens.',
      scoreLabel: 'METERS', extraLabel: 'COINS',
      controlsHTML: '<span class="keycap">&larr;</span><span class="keycap">&rarr;</span><span>Lane</span><span class="keycap">&uarr;</span><span>Jump</span><span class="keycap">&darr;</span><span>Slide</span>',
      medals: [250, 650, 1400]
    },
    {
      id: 'chess', num: '03', title: 'Chess', category: 'board', categoryLabel: 'BOARD & TABLE', tag: 'STRATEGY AI', color: '#8C5A34',
      eyebrow: 'GAME 03 / GRANDMASTER BOARD',
      subtitle: 'Classic 8x8 Chess vs smart tactical AI (or toggle 2-Player pass & play).',
      desc: 'Click any White piece to highlight legal moves and captures. Outsmart the engine, capture material, and deliver checkmate.',
      scoreLabel: 'CAPTURE', extraLabel: 'TURN',
      controlsHTML: '<span>Click piece &rarr; Click destination square</span>',
      medals: [15, 35, 65]
    },
    {
      id: 'ludo', num: '04', title: 'Ludo', category: 'board', categoryLabel: 'BOARD & TABLE', tag: '4-PLAYER BOARD', color: '#2B7A4B',
      eyebrow: 'GAME 04 / ROYAL LUDO',
      subtitle: 'Roll the 3D dice, unlock Red tokens on a 6, capture rivals, and race home first.',
      desc: 'You command Red against Green, Yellow, and Blue AI. Roll the dice (Click or Space), then pick any pulsing token to advance.',
      scoreLabel: 'HOME', extraLabel: 'DICE',
      controlsHTML: '<span class="keycap">SPACE</span><span>or Click Dice to roll &middot; Click token to move</span>',
      medals: [1, 2, 4]
    },
    {
      id: 'carrom', num: '05', title: 'Carrom', category: 'board', categoryLabel: 'BOARD & TABLE', tag: 'STRIKER PHYSICS', color: '#C95D3A',
      eyebrow: 'GAME 05 / TABLETOP STRIKER',
      subtitle: 'Slide your striker, pull back to aim, and sink coins & the Red Queen into corner pockets.',
      desc: 'Drag along the baseline to position your striker, then pull back from the striker to aim & power your shot. Release to strike!',
      scoreLabel: 'POINTS', extraLabel: 'COINS',
      controlsHTML: '<span>Drag striker along rail &middot; Pull back &amp; release to shoot</span>',
      medals: [40, 90, 160]
    },
    {
      id: 'bubbles', num: '06', title: 'Bubble Shooter', category: 'puzzle', categoryLabel: 'PUZZLE & SHOOT', tag: 'HEX MATCH-3', color: '#1A6E68',
      eyebrow: 'GAME 06 / HEX CASCADE',
      subtitle: 'Ricochet glossy bubbles off walls to match 3+ and trigger avalanche drops.',
      desc: 'Aim with your pointer and click to shoot. Press Space or Right-Click to swap active & next bubbles before the ceiling drops.',
      scoreLabel: 'SCORE', extraLabel: 'DROP IN',
      controlsHTML: '<span>Aim &amp; Click to shoot &middot;</span><span class="keycap">SPACE</span><span>Swap bubble</span>',
      medals: [300, 900, 2000]
    },
    {
      id: 'tennis', num: '07', title: 'Tennis', category: 'sports', categoryLabel: 'SPORTS & AIM', tag: 'GRASS COURT', color: '#2B7A4B',
      eyebrow: 'GAME 07 / CENTER COURT',
      subtitle: 'Rally across the 3D grass court. Time power forehands and win a 5-point match.',
      desc: 'Move your player with Mouse/Touch or Left/Right arrows. Click or press Space as the ball arrives for a high-speed angled smash!',
      scoreLabel: 'PTS', extraLabel: 'RALLY',
      controlsHTML: '<span>Move pointer or</span><span class="keycap">&larr;</span><span class="keycap">&rarr;</span><span>&middot; Click/Space for Power Shot</span>',
      medals: [3, 5, 8]
    },
    {
      id: 'archery', num: '08', title: 'Archery', category: 'sports', categoryLabel: 'SPORTS & AIM', tag: 'WIND TARGET', color: '#2D5F8B',
      eyebrow: 'GAME 08 / RECURVE RANGE',
      subtitle: 'Read the live wind flag, draw your recurve bow, and nail moving bullseyes.',
      desc: 'Hold & pull back anywhere on the range to draw tension and adjust elevation. Compensate for wind drift across 10 arrows.',
      scoreLabel: 'SCORE', extraLabel: 'ARROWS',
      controlsHTML: '<span>Hold &amp; Pull back to draw bow &middot; Release to fire</span>',
      medals: [180, 310, 420]
    },
    {
      id: 'stack', num: '09', title: 'Stack', category: 'action', categoryLabel: 'ACTION & REFLEX', tag: '1-TAP TIMING', color: '#DF4728',
      eyebrow: 'GAME 09 / PRECISION TOWER',
      subtitle: 'Drop each moving slab with razor timing. Chain perfects to widen your deck.',
      desc: 'Tap, click, or press Space to drop the slab. Align perfectly to stack combo multipliers and regrow width after 5 perfects.',
      scoreLabel: 'SCORE', extraLabel: 'STREAK',
      controlsHTML: '<span class="keycap">SPACE</span><span>or Click / Tap to drop</span>',
      medals: [12, 25, 45]
    },
    {
      id: 'orbit', num: '10', title: 'Orbit', category: 'action', categoryLabel: 'ACTION & REFLEX', tag: 'FLOW REFLEX', color: '#1A6E68',
      eyebrow: 'GAME 10 / DUAL RING FLOW',
      subtitle: 'Snap between inner and outer rings. Collect amber pips and dodge radial sweeps.',
      desc: 'Click, tap, or press Space to flip tracks instantly. Chain pips without missing to ramp your flow multiplier up to 8x.',
      scoreLabel: 'SCORE', extraLabel: 'FLOW',
      controlsHTML: '<span class="keycap">SPACE</span><span>or Click / Tap to flip ring</span>',
      medals: [150, 400, 850]
    },
    {
      id: 'ricochet', num: '11', title: 'Ricochet', category: 'puzzle', categoryLabel: 'PUZZLE & SHOOT', tag: 'BALL CASCADE', color: '#D58815',
      eyebrow: 'GAME 11 / STEEL VOLLEY',
      subtitle: 'Aim steel ball volleys upward, collect +1 orbs, and clear descending numbered blocks.',
      desc: 'Drag or move pointer to aim and release to fire your ball chain. Collect green +1 orbs to expand your volley indefinitely.',
      scoreLabel: 'WAVE', extraLabel: 'BALLS',
      controlsHTML: '<span>Aim &amp; Release to launch volley</span>',
      medals: [10, 22, 40]
    },
    {
      id: 'gridfit', num: '12', title: 'GridFit', category: 'puzzle', categoryLabel: 'PUZZLE & SHOOT', tag: '8x8 PUZZLE', color: '#2D5F8B',
      eyebrow: 'GAME 12 / POLYOMINO BLAST',
      subtitle: 'Place polyominoes onto the 8x8 board. Complete full rows or columns to blast them clear.',
      desc: 'Drag pieces from the tray (or click a piece then click the board). Cross-clear multiple lines at once for huge streak bonuses.',
      scoreLabel: 'SCORE', extraLabel: 'COMBO',
      controlsHTML: '<span>Drag piece to board &middot; or Click piece then Click cell</span>',
      medals: [250, 700, 1500]
    }
  ];

  K.GAME_MAP = {};
  K.CATALOG.forEach((g, idx) => {
    g.next = K.CATALOG[(idx + 1) % K.CATALOG.length].id;
    K.GAME_MAP[g.id] = g;
  });

  K.MISSIONS = [
    { id: 'm_fruit_combo', label: 'Slice a 3+ Fruit Combo in Fruit Ninja', xp: 140 },
    { id: 'm_temple_200', label: 'Run 200+ meters in Temple Run', xp: 140 },
    { id: 'm_chess_cap', label: 'Capture 3+ pieces in Chess', xp: 150 },
    { id: 'm_carrom_pocket', label: 'Pocket 2+ coins in Carrom', xp: 150 },
    { id: 'm_archery_bull', label: 'Hit a 50-pt Bullseye in Archery', xp: 160 },
    { id: 'm_bubbles_drop', label: 'Score 250+ points in Bubble Shooter', xp: 140 }
  ];

  K.RANKS = [
    { name: 'ROOKIE', min: 0 },
    { name: 'REGULAR', min: 300 },
    { name: 'SHARP', min: 900 },
    { name: 'ACE', min: 2000 },
    { name: 'LEGEND', min: 4000 },
    { name: 'GRANDMASTER', min: 7000 }
  ];

  /* ------------------------------------------------------------------------
     5. CELEBRATORY CONFETTI OVERLAY
     ------------------------------------------------------------------------ */
  K.Confetti = (() => {
    const pieces = [];
    let canvas = null;
    let ctx = null;
    let running = false;

    function init() {
      canvas = document.getElementById('confetti-canvas');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
    }

    function resize() {
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    function launch(count = 70) {
      if (!canvas) init();
      if (!canvas) return;
      const colors = ['#DF4728', '#F4A738', '#2EA39A', '#42A368', '#5293C7', '#FBF9F4'];
      for (let i = 0; i < count; i++) {
        pieces.push({
          x: window.innerWidth * (0.2 + Math.random() * 0.6),
          y: window.innerHeight * 0.35 + (Math.random() - 0.5) * 80,
          vx: (Math.random() - 0.5) * 460,
          vy: -240 - Math.random() * 320,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 11,
          color: colors[i % colors.length],
          life: 1.5 + Math.random() * 0.9
        });
      }
      if (!running) {
        running = true;
        let last = performance.now();
        const tick = (now) => {
          const dt = Math.min(0.04, (now - last) / 1000);
          last = now;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          for (let i = pieces.length - 1; i >= 0; i--) {
            const p = pieces[i];
            p.life -= dt;
            if (p.life <= 0) { pieces.splice(i, 1); continue; }
            p.vy += 680 * dt;
            p.vx *= 0.99;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.rot += p.vrot * dt;
            ctx.save();
            ctx.globalAlpha = Math.min(1, p.life * 1.4);
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
            ctx.restore();
          }
          if (pieces.length > 0) requestAnimationFrame(tick);
          else { running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
        };
        requestAnimationFrame(tick);
      }
    }

    return { launch };
  })();
})();
