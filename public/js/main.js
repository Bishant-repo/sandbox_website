/* ==========================================================================
   KINETIC — Interactive 12-Game Arcade Controller & Motion UI
   Developed by Bishant
   ========================================================================== */

(() => {
  'use strict';

  const K = window.KINETIC;
  const { Sound, CATALOG, GAME_MAP, MISSIONS, RANKS, SVG_ART, Confetti } = K;

  const STORAGE_KEY = 'kinetic_arcade_v2_profile';

  function defaultProfile() {
    const best = {};
    CATALOG.forEach((g) => { best[g.id] = 0; });
    return {
      theme: 'light',
      sound: true,
      best,
      missionsDone: {},
      bonusXp: 0,
      runs: 0
    };
  }

  let profile = (() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultProfile();
      const parsed = JSON.parse(raw);
      return {
        ...defaultProfile(),
        ...parsed,
        best: { ...defaultProfile().best, ...(parsed.best || {}) },
        missionsDone: { ...(parsed.missionsDone || {}) }
      };
    } catch {
      return defaultProfile();
    }
  })();

  function saveProfile() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(profile)); } catch {}
  }

  function getMedalFor(gameId, score) {
    const [b, s, g] = GAME_MAP[gameId].medals;
    if (score >= g) return { label: 'GOLD', tier: 'gold' };
    if (score >= s) return { label: 'SILVER', tier: 'silver' };
    if (score >= b) return { label: 'BRONZE', tier: 'bronze' };
    return { label: '—', tier: 'none' };
  }

  function getTotalArcadePts() {
    let sum = profile.bonusXp || 0;
    for (const g of CATALOG) {
      const best = profile.best[g.id] || 0;
      if (best <= 0) continue;
      // Normalized contribution based on each game's Bronze threshold
      const unit = Math.max(1, g.medals[0]);
      sum += Math.round((best / unit) * 90);
    }
    return sum;
  }

  function getRankInfo(pts) {
    let cur = RANKS[0];
    let next = RANKS[1] || null;
    for (let i = 0; i < RANKS.length; i++) {
      if (pts >= RANKS[i].min) {
        cur = RANKS[i];
        next = RANKS[i + 1] || null;
      }
    }
    const pct = next
      ? Math.max(4, Math.min(100, Math.round(((pts - cur.min) / (next.min - cur.min)) * 100)))
      : 100;
    return {
      name: cur.name,
      nextText: next ? `${next.min - pts} PTS TO ${next.name}` : 'MAX RANK REACHED',
      pct
    };
  }

  /* ------------------------------------------------------------------------
     DOM REFERENCES
     ------------------------------------------------------------------------ */
  const els = {
    canvas: document.getElementById('game-canvas'),
    viewport: document.getElementById('stage-viewport'),
    overlay: document.getElementById('stage-overlay'),
    overlayArt: document.getElementById('overlay-art'),
    overlayEyebrow: document.getElementById('overlay-eyebrow'),
    overlayTitle: document.getElementById('overlay-title'),
    overlayDesc: document.getElementById('overlay-desc'),
    overlaySummary: document.getElementById('overlay-summary'),
    summaryScore: document.getElementById('summary-score'),
    summaryBest: document.getElementById('summary-best'),
    summaryMedal: document.getElementById('summary-medal'),
    overlayHint: document.getElementById('overlay-hint'),
    btnPlay: document.getElementById('btn-play'),
    btnNextGame: document.getElementById('btn-next-game'),
    btnRestart: document.getElementById('btn-restart'),
    btnTheater: document.getElementById('btn-theater'),
    btnSurprise: document.getElementById('btn-surprise'),
    btnFastForward: document.getElementById('btn-fast-forward'),
    btnContextAction: document.getElementById('btn-context-action'),
    btnResetData: document.getElementById('btn-reset-data'),
    soundToggle: document.getElementById('sound-toggle'),
    themeToggle: document.getElementById('theme-toggle'),
    gameCategory: document.getElementById('active-game-category'),
    gameTitle: document.getElementById('active-game-title'),
    gameSubtitle: document.getElementById('active-game-subtitle'),
    hudScoreLabel: document.getElementById('hud-score-label'),
    hudScore: document.getElementById('hud-score'),
    hudBest: document.getElementById('hud-best'),
    hudExtraLabel: document.getElementById('hud-extra-label'),
    hudExtraValue: document.getElementById('hud-extra-value'),
    controlsLegend: document.getElementById('controls-legend'),
    rankName: document.getElementById('rank-name'),
    totalXp: document.getElementById('total-xp'),
    panelRank: document.getElementById('panel-rank'),
    panelNextRank: document.getElementById('panel-next-rank'),
    xpFill: document.getElementById('xp-fill'),
    medalsEarned: document.getElementById('medals-earned'),
    statGamesPlayed: document.getElementById('stat-games-played'),
    statBestSum: document.getElementById('stat-best-sum'),
    statMissionsDone: document.getElementById('stat-missions-done'),
    missionList: document.getElementById('mission-list'),
    missionsProgress: document.getElementById('missions-progress'),
    quickStrip: document.getElementById('quick-strip'),
    gameGallery: document.getElementById('game-gallery'),
    categoryTabs: document.getElementById('category-tabs'),
    toastRegion: document.getElementById('toast-region')
  };

  let activeCategory = 'all';
  let activeGameId = 'fruitninja';
  let activeGame = null;
  let state = 'ready'; // 'ready' | 'playing' | 'gameover'
  let viewW = 640;
  let viewH = 480;
  let lastTime = 0;
  let contextCallback = null;
  let lastHudScore = -1;

  function showToast(tag, message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span class="toast-tag">${tag}</span><span>${message}</span>`;
    els.toastRegion.appendChild(toast);
    setTimeout(() => {
      toast.style.transition = 'opacity 220ms ease, transform 220ms ease';
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(6px)';
      setTimeout(() => toast.remove(), 240);
    }, 3000);
  }

  function completeMission(missionId) {
    if (profile.missionsDone[missionId]) return;
    const m = MISSIONS.find((x) => x.id === missionId);
    if (!m) return;
    profile.missionsDone[missionId] = true;
    profile.bonusXp = (profile.bonusXp || 0) + m.xp;
    saveProfile();
    Sound.mission();
    Confetti.launch(45);
    showToast(`MISSION +${m.xp}`, m.label);
    renderProfileUI();
  }

  /* ------------------------------------------------------------------------
     RENDER QUICK STRIP, 12-GAME GALLERY & 3D CARD TILT
     ------------------------------------------------------------------------ */
  function renderQuickStrip() {
    els.quickStrip.innerHTML = '';
    for (const g of CATALOG) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = `strip-${g.id}`;
      btn.className = `strip-chip${g.id === activeGameId ? ' active' : ''}`;
      btn.setAttribute('data-game', g.id);
      btn.innerHTML = `<span class="strip-dot" style="background:${g.color}"></span><span>${g.title}</span>`;
      btn.addEventListener('click', () => {
        Sound.click();
        selectGame(g.id, false);
      });
      els.quickStrip.appendChild(btn);
    }
  }

  function attachCardTilt(card) {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(700px) rotateX(${(-ny * 7).toFixed(2)}deg) rotateY(${(nx * 7).toFixed(2)}deg) translateY(-3px)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  }

  function renderGallery() {
    els.gameGallery.innerHTML = '';
    const filtered = activeCategory === 'all'
      ? CATALOG
      : CATALOG.filter((g) => g.category === activeCategory);

    filtered.forEach((g, idx) => {
      const bestVal = profile.best[g.id] || 0;
      const medal = getMedalFor(g.id, bestVal);
      const card = document.createElement('button');
      card.type = 'button';
      card.id = `card-${g.id}`;
      card.className = `game-card${g.id === activeGameId ? ' active' : ''}`;
      card.setAttribute('data-game', g.id);
      card.style.animationDelay = `${idx * 30}ms`;
      card.innerHTML = `
        <div class="card-art-frame">
          ${SVG_ART[g.id] || ''}
          <span class="card-play-badge">${g.id === activeGameId ? 'PLAYING' : 'PLAY'}</span>
        </div>
        <div class="card-body">
          <div class="card-head">
            <span class="card-num">${g.num}</span>
            <span class="card-title">${g.title}</span>
            <span class="medal-badge" data-tier="${medal.tier}" data-medal-for="${g.id}">${medal.label}</span>
          </div>
          <p class="card-desc">${g.subtitle}</p>
          <div class="card-foot">
            <span class="card-tag">${g.tag}</span>
            <span class="card-best">BEST <strong data-best-for="${g.id}">${bestVal}</strong></span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => {
        Sound.click();
        selectGame(g.id, true);
        const stage = document.getElementById('stage-anchor');
        if (stage) stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      attachCardTilt(card);
      els.gameGallery.appendChild(card);
    });
  }

  function renderProfileUI() {
    const pts = getTotalArcadePts();
    const rk = getRankInfo(pts);

    els.rankName.textContent = rk.name;
    els.totalXp.textContent = `${pts} PTS`;
    els.panelRank.textContent = rk.name;
    els.panelNextRank.textContent = rk.nextText;
    els.xpFill.style.width = `${rk.pct}%`;
    els.statGamesPlayed.textContent = String(profile.runs || 0);
    els.statBestSum.textContent = String(pts);

    let medalsCount = 0;
    for (const g of CATALOG) {
      const b = profile.best[g.id] || 0;
      const medal = getMedalFor(g.id, b);
      if (medal.tier !== 'none') medalsCount++;
      const bEl = document.querySelector(`[data-best-for="${g.id}"]`);
      if (bEl) bEl.textContent = String(b);
      const mEl = document.querySelector(`[data-medal-for="${g.id}"]`);
      if (mEl) {
        mEl.textContent = medal.label;
        mEl.setAttribute('data-tier', medal.tier);
      }
    }
    els.medalsEarned.textContent = `${medalsCount} / ${CATALOG.length} MEDALS`;

    if (activeGameId) {
      els.hudBest.textContent = String(profile.best[activeGameId] || 0);
    }

    let doneCount = 0;
    els.missionList.innerHTML = '';
    for (const m of MISSIONS) {
      const done = !!profile.missionsDone[m.id];
      if (done) doneCount++;
      const li = document.createElement('li');
      li.className = `mission-item${done ? ' done' : ''}`;
      li.innerHTML = `
        <span class="mission-check" aria-hidden="true">${done ? '&#10003;' : ''}</span>
        <span class="mission-text">${m.label}</span>
        <span class="mission-xp">+${m.xp}</span>
      `;
      els.missionList.appendChild(li);
    }
    els.missionsProgress.textContent = `${doneCount} / ${MISSIONS.length}`;
    els.statMissionsDone.textContent = `${doneCount}/${MISSIONS.length}`;
  }

  function updateHUD(score, extraVal) {
    els.hudScore.textContent = String(score);
    if (score !== lastHudScore && score > 0) {
      lastHudScore = score;
      const stat = els.hudScore.parentElement;
      if (stat) {
        stat.classList.remove('pop');
        void stat.offsetWidth;
        stat.classList.add('pop');
      }
    }
    if (extraVal !== undefined) els.hudExtraValue.textContent = String(extraVal);
    if (score > (profile.best[activeGameId] || 0)) {
      profile.best[activeGameId] = score;
      els.hudBest.textContent = String(score);
      const bestEl = document.querySelector(`[data-best-for="${activeGameId}"]`);
      if (bestEl) bestEl.textContent = String(score);
    }
  }

  /* ------------------------------------------------------------------------
     GAME HOST CONTROLLER & CANVAS LOOP
     ------------------------------------------------------------------------ */
  const ctx = els.canvas.getContext('2d');

  const hostAPI = {
    get width() { return viewW; },
    get height() { return viewH; },
    updateHUD,
    completeMission,
    setFastForward(visible) {
      els.btnFastForward.hidden = !visible;
    },
    setContextAction(label, fn) {
      if (!label) {
        els.btnContextAction.hidden = true;
        contextCallback = null;
      } else {
        els.btnContextAction.textContent = label;
        els.btnContextAction.hidden = false;
        contextCallback = fn;
      }
    },
    gameOver(finalScore, customHeadline = null) {
      state = 'gameover';
      profile.runs = (profile.runs || 0) + 1;
      const prevBest = profile.best[activeGameId] || 0;
      const isNewBest = finalScore > prevBest || (finalScore > 0 && finalScore === prevBest && profile.runs === 1);
      if (finalScore > prevBest) profile.best[activeGameId] = finalScore;
      saveProfile();
      renderProfileUI();

      const meta = GAME_MAP[activeGameId];
      const medal = getMedalFor(activeGameId, finalScore);

      if (isNewBest || (customHeadline && customHeadline.includes('WON') || customHeadline && customHeadline.includes('CHAMPION') || customHeadline && customHeadline.includes('CHECKMATE'))) {
        Confetti.launch(80);
      }

      els.overlayArt.innerHTML = SVG_ART[activeGameId] || '';
      els.overlayEyebrow.textContent = isNewBest ? 'NEW PERSONAL BEST!' : `${meta.title.toUpperCase()} — COMPLETE`;
      els.overlayTitle.textContent = customHeadline || (isNewBest ? `${finalScore} PTS!` : 'RUN OVER');
      els.overlayDesc.textContent = isNewBest
        ? 'Awesome run — new record logged to your arcade profile.'
        : 'Ready for an instant rematch or switch to any of the 12 games below.';
      els.summaryScore.textContent = String(finalScore);
      els.summaryBest.textContent = String(profile.best[activeGameId] || 0);
      els.summaryMedal.textContent = medal.label;
      els.overlaySummary.hidden = false;
      els.btnPlay.textContent = 'PLAY AGAIN';
      els.btnNextGame.hidden = false;
      els.overlayHint.textContent = 'Press SPACE or R for instant restart';
      els.overlay.hidden = false;
    }
  };

  function createGame(id) {
    els.btnFastForward.hidden = true;
    els.btnContextAction.hidden = true;
    contextCallback = null;
    const Cls = K.Games[id] || K.Games.fruitninja;
    return new Cls(hostAPI);
  }

  function selectGame(id, autoStart = false) {
    if (!GAME_MAP[id]) return;
    activeGameId = id;
    const meta = GAME_MAP[id];
    lastHudScore = -1;

    document.querySelectorAll('[data-game]').forEach((el) => {
      const match = el.getAttribute('data-game') === id;
      el.classList.toggle('active', match);
      const badge = el.querySelector('.card-play-badge');
      if (badge) badge.textContent = match ? 'PLAYING' : 'PLAY';
    });

    const activeChip = document.getElementById(`strip-${id}`);
    if (activeChip) activeChip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });

    els.gameCategory.textContent = meta.categoryLabel;
    els.gameTitle.textContent = meta.title;
    els.gameSubtitle.textContent = meta.subtitle;
    els.hudScoreLabel.textContent = meta.scoreLabel || 'SCORE';
    els.hudExtraLabel.textContent = meta.extraLabel;
    els.hudBest.textContent = String(profile.best[id] || 0);
    els.controlsLegend.innerHTML = meta.controlsHTML;

    activeGame = createGame(id);

    if (autoStart) {
      startGame();
    } else {
      state = 'ready';
      els.overlayArt.innerHTML = SVG_ART[id] || '';
      els.overlayEyebrow.textContent = meta.eyebrow;
      els.overlayTitle.textContent = meta.title.toUpperCase();
      els.overlayDesc.textContent = meta.desc;
      els.overlaySummary.hidden = true;
      els.btnPlay.textContent = 'PLAY NOW';
      els.btnNextGame.hidden = true;
      els.overlayHint.textContent = 'Press SPACE or click Play Now';
      els.overlay.hidden = false;
    }
  }

  function startGame() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    Sound.click();
    activeGame = createGame(activeGameId);
    state = 'playing';
    els.overlay.hidden = true;
  }

  function resizeCanvas() {
    const rect = els.viewport.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = Math.max(300, Math.floor(rect.width));
    viewH = Math.max(300, Math.floor(rect.height));
    els.canvas.width = Math.floor(viewW * dpr);
    els.canvas.height = Math.floor(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop(ts) {
    if (!lastTime) lastTime = ts;
    const dt = Math.min(0.05, (ts - lastTime) / 1000);
    lastTime = ts;

    if (activeGame) {
      if (state === 'playing') activeGame.update(dt);
      else if (activeGame.fx) activeGame.fx.update(dt);
      activeGame.draw(ctx, viewW, viewH);
    }
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     INPUT & UI LISTENERS
     ------------------------------------------------------------------------ */
  function canvasCoords(e) {
    const rect = els.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  els.canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing' || !activeGame) return;
    if (e.button === 2 && activeGame.swapBubble) {
      activeGame.swapBubble();
      return;
    }
    els.canvas.setPointerCapture(e.pointerId);
    const { x, y } = canvasCoords(e);
    if (activeGame.onPointerDown) activeGame.onPointerDown(x, y);
    if (activeGame.onAction) activeGame.onAction();
  });

  els.canvas.addEventListener('contextmenu', (e) => {
    if (activeGameId === 'bubbles') e.preventDefault();
  });

  els.canvas.addEventListener('pointermove', (e) => {
    if (state !== 'playing' || !activeGame) return;
    const { x, y } = canvasCoords(e);
    if (activeGame.onPointerMove) activeGame.onPointerMove(x, y);
  });

  els.canvas.addEventListener('pointerup', (e) => {
    if (state !== 'playing' || !activeGame) return;
    const { x, y } = canvasCoords(e);
    if (activeGame.onPointerUp) activeGame.onPointerUp(x, y);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

    if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      startGame();
      return;
    }
    if (e.key === 'f' || e.key === 'F') {
      e.preventDefault();
      document.body.classList.toggle('theater-mode');
      setTimeout(resizeCanvas, 50);
      return;
    }

    if (state !== 'playing') {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        startGame();
      }
      return;
    }

    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault();
    }

    if (activeGame && activeGame.onKeyDown) {
      activeGame.onKeyDown(e.key);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (state === 'playing' && activeGame && activeGame.onKeyUp) {
      activeGame.onKeyUp(e.key);
    }
  });

  els.btnPlay.addEventListener('click', startGame);
  els.btnRestart.addEventListener('click', startGame);
  els.btnNextGame.addEventListener('click', () => {
    Sound.click();
    selectGame(GAME_MAP[activeGameId].next, false);
  });
  els.btnTheater.addEventListener('click', () => {
    Sound.click();
    document.body.classList.toggle('theater-mode');
    setTimeout(resizeCanvas, 50);
  });
  els.btnFastForward.addEventListener('click', () => {
    if (activeGame && activeGame.fastForward) activeGame.fastForward();
  });
  els.btnContextAction.addEventListener('click', () => {
    if (contextCallback) contextCallback();
  });

  els.btnSurprise.addEventListener('click', () => {
    const others = CATALOG.filter((g) => g.id !== activeGameId);
    const pick = others[Math.floor(Math.random() * others.length)];
    Sound.mission();
    showToast('SURPRISE PICK', `Launching ${pick.title}!`);
    selectGame(pick.id, true);
  });

  els.categoryTabs.querySelectorAll('.cat-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      Sound.click();
      activeCategory = tab.getAttribute('data-category');
      els.categoryTabs.querySelectorAll('.cat-tab').forEach((t) => {
        const isAct = t === tab;
        t.classList.toggle('active', isAct);
        t.setAttribute('aria-selected', String(isAct));
      });
      renderGallery();
    });
  });

  els.soundToggle.addEventListener('click', () => {
    const next = !Sound.isEnabled();
    Sound.setEnabled(next);
    profile.sound = next;
    saveProfile();
    els.soundToggle.setAttribute('aria-pressed', String(next));
    if (next) Sound.click();
  });

  els.themeToggle.addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    profile.theme = next;
    saveProfile();
    Sound.click();
  });

  els.btnResetData.addEventListener('click', () => {
    profile = { ...defaultProfile(), theme: profile.theme, sound: profile.sound };
    saveProfile();
    renderProfileUI();
    showToast('RESET', 'Local scores and missions cleared.');
  });

  /* ------------------------------------------------------------------------
     BOOTSTRAP
     ------------------------------------------------------------------------ */
  document.documentElement.setAttribute('data-theme', profile.theme || 'light');
  Sound.setEnabled(profile.sound !== false);
  els.soundToggle.setAttribute('aria-pressed', String(Sound.isEnabled()));

  resizeCanvas();
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(els.viewport);
  } else {
    window.addEventListener('resize', resizeCanvas);
  }

  renderQuickStrip();
  renderGallery();
  renderProfileUI();
  selectGame('fruitninja', false);
  requestAnimationFrame(loop);
})();
