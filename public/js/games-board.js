/* ==========================================================================
   KINETIC — Board & Tabletop Classics: Chess, Ludo, Carrom
   Developed by Bishant
   ========================================================================== */

(() => {
  'use strict';
  const K = window.KINETIC;
  const { Sound, Effects, roundRect } = K;

  /* ------------------------------------------------------------------------
     1. CHESS (Full Legal Rules + Minimax Tactical AI / 2P Local Toggle)
     ------------------------------------------------------------------------ */
  const PIECE_GLYPH = {
    wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
    bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟'
  };
  const PIECE_VAL = { P: 10, N: 32, B: 33, R: 50, Q: 90, K: 900 };

  K.Games.chess = class ChessGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.vsAI = true;
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.board = [
        ['bR', 'bN', 'bB', 'bQ', 'bK', 'bB', 'bN', 'bR'],
        ['bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP', 'bP'],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        [null, null, null, null, null, null, null, null],
        ['wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP', 'wP'],
        ['wR', 'wN', 'wB', 'wQ', 'wK', 'wB', 'wN', 'wR']
      ];
      this.turn = 'w';
      this.selected = null;
      this.legalMoves = [];
      this.lastMove = null;
      this.score = 0;
      this.capturedCount = 0;
      this.aiTimer = 0;
      this.statusMsg = 'WHITE TO MOVE';
      this.finished = false;
      this.host.updateHUD(0, 'WHITE');
      this.host.setContextAction(this.vsAI ? 'MODE: VS AI' : 'MODE: 2P LOCAL', () => {
        this.vsAI = !this.vsAI;
        this.host.setContextAction(this.vsAI ? 'MODE: VS AI' : 'MODE: 2P LOCAL', () => {});
        this.reset();
      });
    }

    getLayout() {
      const w = this.host.width, h = this.host.height;
      const size = Math.floor(Math.min(w - 36, h - 46) / 8) * 8;
      const cell = size / 8;
      return { x: Math.floor((w - size) * 0.5), y: Math.floor((h - size) * 0.5) + 8, size, cell };
    }

    inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

    pseudoMoves(board, r, c) {
      const p = board[r][c];
      if (!p) return [];
      const col = p[0], type = p[1], opp = col === 'w' ? 'b' : 'w';
      const moves = [];
      const add = (nr, nc) => {
        if (!this.inBounds(nr, nc)) return false;
        const t = board[nr][nc];
        if (!t) { moves.push([nr, nc]); return true; }
        if (t[0] === opp) moves.push([nr, nc]);
        return false;
      };

      if (type === 'P') {
        const dir = col === 'w' ? -1 : 1;
        const startRow = col === 'w' ? 6 : 1;
        if (this.inBounds(r + dir, c) && !board[r + dir][c]) {
          moves.push([r + dir, c]);
          if (r === startRow && !board[r + dir * 2][c]) moves.push([r + dir * 2, c]);
        }
        [-1, 1].forEach((dc) => {
          const nr = r + dir, nc = c + dc;
          if (this.inBounds(nr, nc) && board[nr][nc] && board[nr][nc][0] === opp) moves.push([nr, nc]);
        });
      } else if (type === 'N') {
        [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]].forEach(([dr, dc]) => add(r + dr, c + dc));
      } else if (type === 'K') {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr || dc) add(r + dr, c + dc);
      } else {
        const dirs = [];
        if (type === 'B' || type === 'Q') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        if (type === 'R' || type === 'Q') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        for (const [dr, dc] of dirs) {
          let nr = r + dr, nc = c + dc;
          while (add(nr, nc)) { nr += dr; nc += dc; }
        }
      }
      return moves;
    }

    cloneBoard(b) { return b.map((row) => row.slice()); }

    applyRaw(b, fr, fc, tr, tc) {
      const nb = this.cloneBoard(b);
      let piece = nb[fr][fc];
      nb[fr][fc] = null;
      if (piece && piece[1] === 'P' && (tr === 0 || tr === 7)) piece = piece[0] + 'Q';
      nb[tr][tc] = piece;
      return nb;
    }

    isInCheck(board, col) {
      let kr = -1, kc = -1;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (board[r][c] === col + 'K') { kr = r; kc = c; }
      if (kr === -1) return true;
      const opp = col === 'w' ? 'b' : 'w';
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (board[r][c] && board[r][c][0] === opp) {
          const ms = this.pseudoMoves(board, r, c);
          if (ms.some(([mr, mc]) => mr === kr && mc === kc)) return true;
        }
      }
      return false;
    }

    legalMovesFor(board, r, c) {
      const p = board[r][c];
      if (!p) return [];
      const col = p[0];
      return this.pseudoMoves(board, r, c).filter(([tr, tc]) => {
        const nb = this.applyRaw(board, r, c, tr, tc);
        return !this.isInCheck(nb, col);
      });
    }

    allLegalMoves(board, col) {
      const list = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (board[r][c] && board[r][c][0] === col) {
          for (const [tr, tc] of this.legalMovesFor(board, r, c)) {
            list.push({ fr: r, fc: c, tr, tc });
          }
        }
      }
      return list;
    }

    evalBoard(board) {
      let val = 0;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const centerBonus = (3.5 - Math.abs(3.5 - r)) * 0.6 + (3.5 - Math.abs(3.5 - c)) * 0.6;
        const v = PIECE_VAL[p[1]] + centerBonus;
        val += p[0] === 'b' ? v : -v;
      }
      return val;
    }

    pickAIMove() {
      const moves = this.allLegalMoves(this.board, 'b');
      if (!moves.length) return null;
      let bestScore = -Infinity;
      let bestMoves = [];
      for (const m of moves) {
        const b1 = this.applyRaw(this.board, m.fr, m.fc, m.tr, m.tc);
        // 2-ply lookahead (opponent best reply)
        const replies = this.allLegalMoves(b1, 'w');
        let worstReply = Infinity;
        if (!replies.length) {
          worstReply = this.isInCheck(b1, 'w') ? 9999 : 0;
        } else {
          for (const rep of replies) {
            const b2 = this.applyRaw(b1, rep.fr, rep.fc, rep.tr, rep.tc);
            const ev = this.evalBoard(b2);
            if (ev < worstReply) worstReply = ev;
          }
        }
        if (worstReply > bestScore + 0.1) { bestScore = worstReply; bestMoves = [m]; }
        else if (Math.abs(worstReply - bestScore) <= 0.1) bestMoves.push(m);
      }
      return bestMoves[Math.floor(Math.random() * bestMoves.length)];
    }

    executeMove(fr, fc, tr, tc) {
      const captured = this.board[tr][tc];
      const mover = this.board[fr][fc];
      this.board = this.applyRaw(this.board, fr, fc, tr, tc);
      this.lastMove = { fr, fc, tr, tc };
      this.selected = null;
      this.legalMoves = [];

      const L = this.getLayout();
      const tx = L.x + (tc + 0.5) * L.cell;
      const ty = L.y + (tr + 0.5) * L.cell;

      if (captured) {
        Sound.chessTap(true);
        this.fx.burst(tx, ty, mover[0] === 'w' ? '#E9A02D' : '#EE5839', 10, 120);
        if (mover[0] === 'w') {
          const pts = Math.round(PIECE_VAL[captured[1]] / 2);
          this.score += pts;
          this.capturedCount++;
          this.fx.popup(tx, ty - 14, `+${pts}`, '#E9A02D');
          if (this.capturedCount >= 3) this.host.completeMission('m_chess_cap');
        }
      } else {
        Sound.chessTap(false);
      }

      this.turn = this.turn === 'w' ? 'b' : 'w';
      const nextMoves = this.allLegalMoves(this.board, this.turn);
      const inCheck = this.isInCheck(this.board, this.turn);

      if (!nextMoves.length) {
        this.finished = true;
        if (inCheck) {
          const whiteWon = this.turn === 'b';
          if (whiteWon) { this.score += 50; Sound.win(); }
          else Sound.fail();
          this.statusMsg = whiteWon ? 'CHECKMATE — WHITE WINS!' : 'CHECKMATE — BLACK WINS';
          this.host.updateHUD(this.score, whiteWon ? 'WIN' : 'MATE');
          setTimeout(() => this.host.gameOver(this.score, whiteWon ? 'CHECKMATE!' : 'DEFEATED'), 650);
        } else {
          this.statusMsg = 'STALEMATE DRAW';
          this.host.gameOver(this.score, 'STALEMATE');
        }
        return;
      }

      this.statusMsg = inCheck
        ? `${this.turn === 'w' ? 'WHITE' : 'BLACK'} IN CHECK!`
        : (this.turn === 'w' ? 'WHITE TO MOVE' : (this.vsAI ? 'AI THINKING...' : 'BLACK TO MOVE'));
      this.host.updateHUD(this.score, this.turn === 'w' ? 'WHITE' : 'BLACK');

      if (this.vsAI && this.turn === 'b') {
        this.aiTimer = 0.36;
      }
    }

    onPointerDown(x, y) {
      if (this.finished) return;
      if (this.vsAI && this.turn === 'b') return;
      const L = this.getLayout();
      const c = Math.floor((x - L.x) / L.cell);
      const r = Math.floor((y - L.y) / L.cell);
      if (!this.inBounds(r, c)) return;

      if (this.selected) {
        const hit = this.legalMoves.find(([mr, mc]) => mr === r && mc === c);
        if (hit) {
          this.executeMove(this.selected.r, this.selected.c, r, c);
          return;
        }
      }

      const p = this.board[r][c];
      if (p && p[0] === this.turn) {
        this.selected = { r, c };
        this.legalMoves = this.legalMovesFor(this.board, r, c);
        Sound.click();
      } else {
        this.selected = null;
        this.legalMoves = [];
      }
    }

    update(dt) {
      this.fx.update(dt);
      if (this.aiTimer > 0 && !this.finished) {
        this.aiTimer -= dt;
        if (this.aiTimer <= 0) {
          const mv = this.pickAIMove();
          if (mv) this.executeMove(mv.fr, mv.fc, mv.tr, mv.tc);
        }
      }
    }

    draw(ctx, w, h) {
      ctx.fillStyle = '#2B211A';
      ctx.fillRect(0, 0, w, h);

      const L = this.getLayout();
      // Status pill at top
      ctx.fillStyle = '#F4EFE6';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.statusMsg, w * 0.5, Math.max(15, L.y - 8));

      // Walnut border frame
      ctx.fillStyle = '#5C3B22';
      roundRect(ctx, L.x - 8, L.y - 8, L.size + 16, L.size + 16, 8);
      ctx.fill();

      const files = 'abcdefgh';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sx = L.x + c * L.cell, sy = L.y + r * L.cell;
          const isLight = (r + c) % 2 === 0;
          ctx.fillStyle = isLight ? '#EFE2C8' : '#9B6B43';
          ctx.fillRect(sx, sy, L.cell, L.cell);

          if (this.lastMove && ((this.lastMove.fr === r && this.lastMove.fc === c) || (this.lastMove.tr === r && this.lastMove.tc === c))) {
            ctx.fillStyle = 'rgba(233, 160, 45, 0.34)';
            ctx.fillRect(sx, sy, L.cell, L.cell);
          }

          if (this.selected && this.selected.r === r && this.selected.c === c) {
            ctx.fillStyle = 'rgba(46, 163, 154, 0.42)';
            ctx.fillRect(sx, sy, L.cell, L.cell);
          }

          // Coordinate labels
          if (c === 0) {
            ctx.fillStyle = isLight ? '#7A5332' : '#EFE2C8';
            ctx.font = '600 9px "IBM Plex Mono", monospace'; ctx.textAlign = 'left';
            ctx.fillText(String(8 - r), sx + 3, sy + 11);
          }
          if (r === 7) {
            ctx.fillStyle = isLight ? '#7A5332' : '#EFE2C8';
            ctx.font = '600 9px "IBM Plex Mono", monospace'; ctx.textAlign = 'right';
            ctx.fillText(files[c], sx + L.cell - 3, sy + L.cell - 3);
          }

          // Legal move indicators
          if (this.legalMoves.some(([mr, mc]) => mr === r && mc === c)) {
            if (this.board[r][c]) {
              ctx.strokeStyle = '#DF4728'; ctx.lineWidth = 3;
              ctx.beginPath(); ctx.arc(sx + L.cell * 0.5, sy + L.cell * 0.5, L.cell * 0.41, 0, Math.PI * 2); ctx.stroke();
            } else {
              ctx.fillStyle = 'rgba(26, 25, 23, 0.28)';
              ctx.beginPath(); ctx.arc(sx + L.cell * 0.5, sy + L.cell * 0.5, L.cell * 0.16, 0, Math.PI * 2); ctx.fill();
            }
          }

          // Piece glyph with clean contrast shadow
          const p = this.board[r][c];
          if (p) {
            ctx.font = `${Math.floor(L.cell * 0.72)}px serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = 'rgba(0,0,0,0.22)';
            ctx.fillText(PIECE_GLYPH[p], sx + L.cell * 0.5 + 1.5, sy + L.cell * 0.54 + 2);
            ctx.fillStyle = p[0] === 'w' ? '#FFFFFF' : '#181615';
            ctx.fillText(PIECE_GLYPH[p], sx + L.cell * 0.5, sy + L.cell * 0.54);
            if (p[0] === 'w') {
              ctx.strokeStyle = '#3B2A1E'; ctx.lineWidth = 0.8;
              ctx.strokeText(PIECE_GLYPH[p], sx + L.cell * 0.5, sy + L.cell * 0.54);
            }
          }
        }
      }
      ctx.textBaseline = 'alphabetic';
      this.fx.draw(ctx);
    }
  };

  /* ------------------------------------------------------------------------
     2. LUDO (Classic 4-House Royal Ludo: Red Player vs 3 AI Rivals)
     ------------------------------------------------------------------------ */
  // 52-square clockwise perimeter track on 15x15 grid
  const LUDO_PATH = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
    [0,7],[0,8],
    [1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
    [7,14],[8,14],
    [8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
    [14,7],[14,6],
    [13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
    [7,0],[6,0]
  ];
  const HOME_LANES = [
    [[7,1],[7,2],[7,3],[7,4],[7,5]], // 0: Red
    [[1,7],[2,7],[3,7],[4,7],[5,7]], // 1: Green
    [[7,13],[7,12],[7,11],[7,10],[7,9]], // 2: Yellow
    [[13,7],[12,7],[11,7],[10,7],[9,7]]  // 3: Blue
  ];
  const YARD_SPOTS = [
    [[1.8,1.8],[1.8,3.8],[3.8,1.8],[3.8,3.8]],
    [[1.8,10.8],[1.8,12.8],[3.8,10.8],[3.8,12.8]],
    [[10.8,10.8],[10.8,12.8],[12.8,10.8],[12.8,12.8]],
    [[10.8,1.8],[10.8,3.8],[12.8,1.8],[12.8,3.8]]
  ];
  const LUDO_SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
  const LUDO_PLAYERS = [
    { name: 'RED (YOU)', color: '#DF4728', start: 0 },
    { name: 'GREEN AI', color: '#2B7A4B', start: 13 },
    { name: 'YELLOW AI', color: '#D58815', start: 26 },
    { name: 'BLUE AI', color: '#2D5F8B', start: 39 }
  ];

  K.Games.ludo = class LudoGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      // progress: -1 = in yard, 0..50 = outer track, 51..55 = home stretch, 56 = HOME
      this.tokens = Array.from({ length: 4 }, () => [-1, -1, -1, -1]);
      this.turn = 0; // 0 = Red (Player)
      this.phase = 'roll'; // 'roll' | 'choose' | 'ai_wait'
      this.dice = 6;
      this.diceAnim = 0;
      this.aiTimer = 0;
      this.pulse = 0;
      this.statusText = 'YOUR TURN — ROLL DICE';
      this.host.updateHUD(0, 'ROLL');
      this.host.setContextAction('ROLL DICE', () => {
        if (this.turn === 0 && this.phase === 'roll') this.rollDice();
      });
    }

    getLayout() {
      const w = this.host.width, h = this.host.height;
      const sidePanel = w > 540 ? 132 : 0;
      const size = Math.floor(Math.min(w - sidePanel - 28, h - 32) / 15) * 15;
      const cell = size / 15;
      const bx = Math.floor((w - sidePanel - size) * 0.5);
      const by = Math.floor((h - size) * 0.5);
      const diceBox = sidePanel > 0
        ? { x: bx + size + 16, y: by + size * 0.5 - 48, w: 100, h: 96 }
        : { x: bx + size - 78, y: by + size - 78, w: 68, h: 68 };
      return { bx, by, size, cell, diceBox };
    }

    tokenGridCoord(pIdx, tIdx) {
      const prog = this.tokens[pIdx][tIdx];
      if (prog === -1) return YARD_SPOTS[pIdx][tIdx];
      if (prog <= 50) {
        const idx = (LUDO_PLAYERS[pIdx].start + prog) % 52;
        return LUDO_PATH[idx];
      }
      if (prog <= 55) return HOME_LANES[pIdx][prog - 51];
      // Home center offsets
      const center = [[7, 6.3], [6.3, 7], [7, 7.7], [7.7, 7]];
      return center[pIdx];
    }

    movableTokens(pIdx, roll) {
      const out = [];
      for (let i = 0; i < 4; i++) {
        const prog = this.tokens[pIdx][i];
        if (prog === -1 && roll === 6) out.push(i);
        else if (prog >= 0 && prog + roll <= 56) out.push(i);
      }
      return out;
    }

    rollDice() {
      if (this.phase !== 'roll') return;
      this.dice = 1 + Math.floor(Math.random() * 6);
      this.diceAnim = 0.25;
      Sound.dice();
      this.host.updateHUD(this.tokens[0].filter((x) => x === 56).length, String(this.dice));

      const moves = this.movableTokens(this.turn, this.dice);
      if (!moves.length) {
        this.statusText = `${LUDO_PLAYERS[this.turn].name} ROLLED ${this.dice} — NO MOVE`;
        this.phase = 'ai_wait';
        this.aiTimer = 0.55;
        return;
      }

      if (this.turn === 0) {
        if (moves.length === 1) {
          this.moveToken(0, moves[0]);
        } else {
          this.phase = 'choose';
          this.statusText = `ROLLED ${this.dice} — PICK A RED TOKEN`;
        }
      } else {
        this.phase = 'ai_wait';
        this.aiTimer = 0.45;
      }
    }

    moveToken(pIdx, tIdx) {
      const cur = this.tokens[pIdx][tIdx];
      const next = cur === -1 ? 0 : cur + this.dice;
      this.tokens[pIdx][tIdx] = next;
      Sound.place(next % 8);

      const L = this.getLayout();
      const [gr, gc] = this.tokenGridCoord(pIdx, tIdx);
      const tx = L.bx + (gc + 0.5) * L.cell;
      const ty = L.by + (gr + 0.5) * L.cell;
      this.fx.ring(tx, ty, LUDO_PLAYERS[pIdx].color, 26);

      // Check capture on outer track (0..50)
      let bonus = this.dice === 6;
      if (next >= 0 && next <= 50) {
        const absSq = (LUDO_PLAYERS[pIdx].start + next) % 52;
        if (!LUDO_SAFE.has(absSq)) {
          for (let op = 0; op < 4; op++) {
            if (op === pIdx) continue;
            for (let ot = 0; ot < 4; ot++) {
              const opProg = this.tokens[op][ot];
              if (opProg >= 0 && opProg <= 50 && ((LUDO_PLAYERS[op].start + opProg) % 52) === absSq) {
                this.tokens[op][ot] = -1;
                bonus = true;
                Sound.shatter(2);
                this.fx.burst(tx, ty, LUDO_PLAYERS[op].color, 14, 150);
                this.fx.popup(tx, ty - 14, 'CAPTURED!', '#E9A02D');
              }
            }
          }
        }
      }

      if (next === 56) {
        bonus = true;
        Sound.perfect(3);
        this.fx.popup(tx, ty - 14, 'HOME!', '#42A368');
      }

      const redHome = this.tokens[0].filter((x) => x === 56).length;
      this.host.updateHUD(redHome, String(this.dice));

      if (this.tokens[pIdx].every((x) => x === 56)) {
        if (pIdx === 0) Sound.win(); else Sound.fail();
        this.host.gameOver(pIdx === 0 ? 4 : redHome, pIdx === 0 ? 'LUDO CHAMPION!' : `${LUDO_PLAYERS[pIdx].name} WON`);
        return;
      }

      if (!bonus) this.turn = (this.turn + 1) % 4;

      if (this.turn === 0) {
        this.phase = 'roll';
        this.statusText = bonus ? 'BONUS TURN — ROLL AGAIN!' : 'YOUR TURN — ROLL DICE';
      } else {
        this.phase = 'ai_wait';
        this.aiTimer = 0.48;
        this.statusText = `${LUDO_PLAYERS[this.turn].name} TURN...`;
      }
    }

    onKeyDown(k) {
      if (k === ' ' || k === 'Enter') {
        if (this.turn === 0 && this.phase === 'roll') { this.rollDice(); return true; }
      }
      return false;
    }

    onPointerDown(x, y) {
      const L = this.getLayout();
      // Click Dice box
      const d = L.diceBox;
      if (this.turn === 0 && this.phase === 'roll') {
        if (x >= d.x - 10 && x <= d.x + d.w + 10 && y >= d.y - 10 && y <= d.y + d.h + 10) {
          this.rollDice();
          return;
        }
        // Also allow clicking anywhere on Red yard to roll quickly
        this.rollDice();
        return;
      }

      if (this.turn === 0 && this.phase === 'choose') {
        const moves = this.movableTokens(0, this.dice);
        let bestIdx = -1, bestDist = 34;
        for (const tIdx of moves) {
          const [gr, gc] = this.tokenGridCoord(0, tIdx);
          const tx = L.bx + (gc + 0.5) * L.cell;
          const ty = L.by + (gr + 0.5) * L.cell;
          const dist = Math.hypot(x - tx, y - ty);
          if (dist < bestDist) { bestDist = dist; bestIdx = tIdx; }
        }
        if (bestIdx !== -1) this.moveToken(0, bestIdx);
      }
    }

    update(dt) {
      this.fx.update(dt);
      this.pulse += dt * 6;
      if (this.diceAnim > 0) this.diceAnim = Math.max(0, this.diceAnim - dt);

      if (this.phase === 'ai_wait') {
        this.aiTimer -= dt;
        if (this.aiTimer <= 0) {
          if (this.turn === 0) {
            this.phase = 'roll';
            this.statusText = 'YOUR TURN — ROLL DICE';
          } else {
            const moves = this.movableTokens(this.turn, this.dice);
            if (!moves.length && this.statusText.includes('NO MOVE')) {
              this.turn = (this.turn + 1) % 4;
              if (this.turn === 0) { this.phase = 'roll'; this.statusText = 'YOUR TURN — ROLL DICE'; }
              else { this.phase = 'roll'; this.rollDice(); }
            } else if (this.statusText.includes('TURN...')) {
              this.phase = 'roll';
              this.rollDice();
            } else if (moves.length) {
              // Smart AI pick: prefer finishing or unlocking or advancing furthest token
              moves.sort((a, b) => this.tokens[this.turn][b] - this.tokens[this.turn][a]);
              this.moveToken(this.turn, moves[0]);
            } else {
              this.turn = (this.turn + 1) % 4;
              this.phase = this.turn === 0 ? 'roll' : 'ai_wait';
              this.aiTimer = 0.35;
            }
          }
        }
      }
    }

    drawDie(ctx, x, y, size, val) {
      ctx.fillStyle = '#FFFFFF';
      roundRect(ctx, x, y, size, size, 10); ctx.fill();
      ctx.strokeStyle = '#1A1917'; ctx.lineWidth = 2; ctx.stroke();
      const pips = {
        1: [[0.5,0.5]],
        2: [[0.28,0.28],[0.72,0.72]],
        3: [[0.28,0.28],[0.5,0.5],[0.72,0.72]],
        4: [[0.28,0.28],[0.72,0.28],[0.28,0.72],[0.72,0.72]],
        5: [[0.28,0.28],[0.72,0.28],[0.5,0.5],[0.28,0.72],[0.72,0.72]],
        6: [[0.28,0.25],[0.72,0.25],[0.28,0.5],[0.72,0.5],[0.28,0.75],[0.72,0.75]]
      }[val] || [];
      ctx.fillStyle = val === 6 ? '#DF4728' : '#1A1917';
      for (const [px, py] of pips) {
        ctx.beginPath(); ctx.arc(x + px * size, y + py * size, size * 0.085, 0, Math.PI * 2); ctx.fill();
      }
    }

    draw(ctx, w, h) {
      ctx.fillStyle = '#EAE5DA';
      ctx.fillRect(0, 0, w, h);

      const L = this.getLayout();
      const c = L.cell;

      // Board base
      ctx.fillStyle = '#FBF9F4';
      roundRect(ctx, L.bx - 4, L.by - 4, L.size + 8, L.size + 8, 8); ctx.fill();
      ctx.strokeStyle = '#1A1917'; ctx.lineWidth = 2; ctx.stroke();

      // Grid lines
      ctx.strokeStyle = '#D5CFC3'; ctx.lineWidth = 1;
      for (let i = 0; i <= 15; i++) {
        ctx.beginPath(); ctx.moveTo(L.bx + i * c, L.by); ctx.lineTo(L.bx + i * c, L.by + L.size); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(L.bx, L.by + i * c); ctx.lineTo(L.bx + L.size, L.by + i * c); ctx.stroke();
      }

      // 4 Home Yards
      const yards = [
        { r: 0, col: 0, fill: '#DF4728' },
        { r: 0, col: 9, fill: '#2B7A4B' },
        { r: 9, col: 9, fill: '#D58815' },
        { r: 9, col: 0, fill: '#2D5F8B' }
      ];
      yards.forEach((yd) => {
        ctx.fillStyle = yd.fill;
        ctx.fillRect(L.bx + yd.col * c, L.by + yd.r * c, c * 6, c * 6);
        ctx.fillStyle = '#FBF9F4';
        roundRect(ctx, L.bx + (yd.col + 0.9) * c, L.by + (yd.r + 0.9) * c, c * 4.2, c * 4.2, 8); ctx.fill();
      });

      // Home stretch colored tiles
      HOME_LANES.forEach((lane, pIdx) => {
        ctx.fillStyle = LUDO_PLAYERS[pIdx].color;
        lane.forEach(([r, col]) => ctx.fillRect(L.bx + col * c + 1, L.by + r * c + 1, c - 2, c - 2));
      });

      // Safe start & star squares
      LUDO_SAFE.forEach((idx) => {
        const [r, col] = LUDO_PATH[idx];
        ctx.fillStyle = 'rgba(26,25,23,0.09)';
        ctx.fillRect(L.bx + col * c + 1, L.by + r * c + 1, c - 2, c - 2);
        ctx.fillStyle = '#6E695F'; ctx.font = `${Math.floor(c * 0.55)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('★', L.bx + (col + 0.5) * c, L.by + (r + 0.54) * c);
      });

      // Central 4-triangle trophy
      const cx = L.bx + 7.5 * c, cy = L.by + 7.5 * c;
      const tris = [
        { pts: [[6,6],[6,9]], col: '#DF4728' },
        { pts: [[6,6],[9,6]], col: '#2B7A4B' },
        { pts: [[9,6],[9,9]], col: '#D58815' },
        { pts: [[6,9],[9,9]], col: '#2D5F8B' }
      ];
      tris.forEach((t) => {
        ctx.fillStyle = t.col;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(L.bx + t.pts[0][0] * c, L.by + t.pts[0][1] * c);
        ctx.lineTo(L.bx + t.pts[1][0] * c, L.by + t.pts[1][1] * c);
        ctx.closePath(); ctx.fill();
      });

      // Draw all tokens
      const movableRed = this.turn === 0 && this.phase === 'choose' ? this.movableTokens(0, this.dice) : [];
      for (let p = 0; p < 4; p++) {
        for (let t = 0; t < 4; t++) {
          const [gr, gc] = this.tokenGridCoord(p, t);
          const tx = L.bx + (gc + 0.5) * c;
          const ty = L.by + (gr + 0.5) * c;
          const isHighlight = p === 0 && movableRed.includes(t);

          if (isHighlight) {
            ctx.strokeStyle = '#1A1917';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(tx, ty, c * 0.44 + Math.sin(this.pulse) * 3, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.fillStyle = LUDO_PLAYERS[p].color;
          ctx.beginPath(); ctx.arc(tx, ty, c * 0.34, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.stroke();
        }
      }

      // Dice Control Panel
      const d = L.diceBox;
      ctx.fillStyle = '#FBF9F4';
      roundRect(ctx, d.x, d.y, d.w, d.h, 12); ctx.fill();
      ctx.strokeStyle = this.turn === 0 ? '#DF4728' : '#C4BDB0';
      ctx.lineWidth = this.turn === 0 ? 2.5 : 1.5; ctx.stroke();

      const dieSz = Math.min(52, d.w - 22);
      const jitter = this.diceAnim > 0 ? (Math.random() - 0.5) * 6 : 0;
      this.drawDie(ctx, d.x + (d.w - dieSz) * 0.5 + jitter, d.y + 10 + jitter, dieSz, this.dice);

      ctx.fillStyle = '#1A1917';
      ctx.font = '700 10px "IBM Plex Mono", monospace'; ctx.textAlign = 'center';
      ctx.fillText(this.turn === 0 && this.phase === 'roll' ? 'TAP ROLL' : LUDO_PLAYERS[this.turn].name.split(' ')[0], d.x + d.w * 0.5, d.y + d.h - 10);

      // Status pill bottom-left
      ctx.fillStyle = 'rgba(26,25,23,0.82)';
      roundRect(ctx, L.bx, Math.max(4, L.by - 14), Math.min(260, L.size), 22, 6); ctx.fill();
      ctx.fillStyle = '#F4F1EA'; ctx.font = '600 10px "IBM Plex Mono", monospace'; ctx.textAlign = 'left';
      ctx.fillText(this.statusText, L.bx + 8, Math.max(18, L.by));

      ctx.textBaseline = 'alphabetic';
      this.fx.draw(ctx);
    }
  };

  /* ------------------------------------------------------------------------
     3. CARROM (Authentic 2D Striker & Coin Elastic Physics)
     ------------------------------------------------------------------------ */
  K.Games.carrom = class CarromGame {
    constructor(host) {
      this.host = host;
      this.fx = new Effects();
      this.reset();
    }

    reset() {
      this.fx.clear();
      this.score = 0;
      this.pocketed = 0;
      this.strikerPos = 0.5; // 0.18..0.82 along baseline
      this.phase = 'aim'; // 'aim' | 'moving'
      this.dragMode = null; // 'slide' | 'pull'
      this.pullPt = null;
      this.pieces = [];

      // Arrange authentic center cluster: Queen + 6 inner + 6 outer coins
      this.pieces.push({ x: 0.5, y: 0.5, vx: 0, vy: 0, r: 0.029, kind: 'queen', color: '#DF4728', pts: 50 });
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const isW = i % 2 === 0;
        this.pieces.push({
          x: 0.5 + Math.cos(a) * 0.064, y: 0.5 + Math.sin(a) * 0.064,
          vx: 0, vy: 0, r: 0.029, kind: isW ? 'white' : 'black',
          color: isW ? '#FBF9F4' : '#262421', pts: isW ? 20 : 10
        });
      }
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6 + Math.PI / 6;
        const isW = i % 2 === 1;
        this.pieces.push({
          x: 0.5 + Math.cos(a) * 0.122, y: 0.5 + Math.sin(a) * 0.122,
          vx: 0, vy: 0, r: 0.029, kind: isW ? 'white' : 'black',
          color: isW ? '#FBF9F4' : '#262421', pts: isW ? 20 : 10
        });
      }

      this.resetStriker();
      this.host.updateHUD(0, `${this.pieces.length} LEFT`);
    }

    resetStriker() {
      this.striker = {
        x: this.strikerPos, y: 0.82, vx: 0, vy: 0, r: 0.038, kind: 'striker', color: '#2EA39A'
      };
      this.phase = 'aim';
    }

    getBoard() {
      const w = this.host.width, h = this.host.height;
      const size = Math.min(w - 36, h - 28);
      return { x: Math.floor((w - size) * 0.5), y: Math.floor((h - size) * 0.5), size };
    }

    toNorm(px, py) {
      const B = this.getBoard();
      return { x: (px - B.x) / B.size, y: (py - B.y) / B.size };
    }

    onPointerDown(px, py) {
      if (this.phase !== 'aim') return;
      const p = this.toNorm(px, py);
      const dStriker = Math.hypot(p.x - this.striker.x, p.y - this.striker.y);
      if (dStriker < 0.09) {
        this.dragMode = 'pull';
        this.pullPt = p;
      } else if (Math.abs(p.y - 0.82) < 0.1 && p.x > 0.12 && p.x < 0.88) {
        this.dragMode = 'slide';
        this.strikerPos = Math.max(0.2, Math.min(0.8, p.x));
        this.striker.x = this.strikerPos;
      } else {
        // Direct pull from anywhere to aim striker intuitively
        this.dragMode = 'pull';
        this.pullPt = p;
      }
    }

    onPointerMove(px, py) {
      if (this.phase !== 'aim' || !this.dragMode) return;
      const p = this.toNorm(px, py);
      if (this.dragMode === 'slide') {
        this.strikerPos = Math.max(0.2, Math.min(0.8, p.x));
        this.striker.x = this.strikerPos;
      } else if (this.dragMode === 'pull') {
        this.pullPt = p;
      }
    }

    onPointerUp() {
      if (this.phase !== 'aim' || !this.dragMode) return;
      if (this.dragMode === 'pull' && this.pullPt) {
        const dx = this.striker.x - this.pullPt.x;
        const dy = this.striker.y - this.pullPt.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.03) {
          const power = Math.min(2.6, dist * 7.8);
          this.striker.vx = (dx / dist) * power;
          this.striker.vy = (dy / dist) * power;
          this.phase = 'moving';
          Sound.clack(Math.min(1, power / 2.2));
        }
      }
      this.dragMode = null;
      this.pullPt = null;
    }

    update(dt) {
      this.fx.update(dt);
      if (this.phase !== 'moving') return;

      const B = this.getBoard();
      const all = [...this.pieces, this.striker];
      const pockets = [[0.06, 0.06], [0.94, 0.06], [0.06, 0.94], [0.94, 0.94]];
      const subSteps = 4;
      const sdt = Math.min(0.032, dt) / subSteps;

      for (let s = 0; s < subSteps; s++) {
        for (const a of all) {
          if (a.sunk) continue;
          a.x += a.vx * sdt;
          a.y += a.vy * sdt;
          const damp = Math.pow(0.22, sdt);
          a.vx *= damp;
          a.vy *= damp;
          if (Math.hypot(a.vx, a.vy) < 0.015) { a.vx = 0; a.vy = 0; }

          // Cushion bounces
          const minC = 0.055 + a.r, maxC = 0.945 - a.r;
          if (a.x < minC) { a.x = minC; a.vx = Math.abs(a.vx) * 0.84; Sound.clack(0.35); }
          if (a.x > maxC) { a.x = maxC; a.vx = -Math.abs(a.vx) * 0.84; Sound.clack(0.35); }
          if (a.y < minC) { a.y = minC; a.vy = Math.abs(a.vy) * 0.84; Sound.clack(0.35); }
          if (a.y > maxC) { a.y = maxC; a.vy = -Math.abs(a.vy) * 0.84; Sound.clack(0.35); }

          // Pocket detection
          for (const [px, py] of pockets) {
            if (Math.hypot(a.x - px, a.y - py) < 0.058) {
              a.sunk = true;
              a.vx = 0; a.vy = 0;
              const sx = B.x + px * B.size, sy = B.y + py * B.size;
              if (a.kind === 'striker') {
                this.score = Math.max(0, this.score - 10);
                Sound.fail();
                this.fx.popup(sx, sy, 'FOUL -10', '#EE5839');
              } else {
                this.score += a.pts;
                this.pocketed++;
                Sound.pocket();
                this.fx.burst(sx, sy, a.color, 12, 130);
                this.fx.popup(sx, sy, `+${a.pts}`, '#E9A02D');
                if (this.pocketed >= 2) this.host.completeMission('m_carrom_pocket');
              }
              break;
            }
          }
        }

        // Elastic circle-circle collisions
        for (let i = 0; i < all.length; i++) {
          const a = all[i]; if (a.sunk) continue;
          for (let j = i + 1; j < all.length; j++) {
            const b = all[j]; if (b.sunk) continue;
            const dx = b.x - a.x, dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minD = a.r + b.r;
            if (dist > 0.0001 && dist < minD) {
              const nx = dx / dist, ny = dy / dist;
              const overlap = (minD - dist) * 0.5;
              a.x -= nx * overlap; a.y -= ny * overlap;
              b.x += nx * overlap; b.y += ny * overlap;

              const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
              const velAlong = rvx * nx + rvy * ny;
              if (velAlong < 0) {
                const ma = a.kind === 'striker' ? 1.8 : 1;
                const mb = b.kind === 'striker' ? 1.8 : 1;
                const imp = (-(1 + 0.88) * velAlong) / (1 / ma + 1 / mb);
                a.vx -= (imp / ma) * nx; a.vy -= (imp / ma) * ny;
                b.vx += (imp / mb) * nx; b.vy += (imp / mb) * ny;
                Sound.clack(Math.min(1, Math.abs(velAlong)));
              }
            }
          }
        }
      }

      // Remove pocketed coins
      this.pieces = this.pieces.filter((p) => !p.sunk);
      this.host.updateHUD(this.score, `${this.pieces.length} LEFT`);

      // Check if board cleared
      if (this.pieces.length === 0) {
        Sound.win();
        this.host.gameOver(this.score, 'BOARD CLEARED!');
        return;
      }

      // Check if everything came to rest
      const moving = [...this.pieces, this.striker].some((p) => !p.sunk && Math.hypot(p.vx, p.vy) > 0.015);
      if (!moving) {
        this.resetStriker();
      }
    }

    draw(ctx, w, h) {
      ctx.fillStyle = '#3A2618';
      ctx.fillRect(0, 0, w, h);

      const B = this.getBoard();
      const s = B.size;

      // Polished hardwood frame & pale birch surface
      ctx.fillStyle = '#6B4226';
      roundRect(ctx, B.x - 10, B.y - 10, s + 20, s + 20, 14); ctx.fill();
      ctx.fillStyle = '#F2E3C6';
      roundRect(ctx, B.x + s * 0.04, B.y + s * 0.04, s * 0.92, s * 0.92, 10); ctx.fill();
      ctx.strokeStyle = '#3A2618'; ctx.lineWidth = 3; ctx.stroke();

      // Corner pockets
      [[0.06,0.06],[0.94,0.06],[0.06,0.94],[0.94,0.94]].forEach(([px, py]) => {
        ctx.fillStyle = '#141312';
        ctx.beginPath(); ctx.arc(B.x + px * s, B.y + py * s, s * 0.042, 0, Math.PI * 2); ctx.fill();
      });

      // Center rose medallion
      ctx.strokeStyle = '#B8332A'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(B.x + s * 0.5, B.y + s * 0.5, s * 0.145, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(B.x + s * 0.5, B.y + s * 0.5, s * 0.036, 0, Math.PI * 2); ctx.stroke();

      // 4 Baselines with red end circles
      const drawBaseline = (x1, y1, x2, y2) => {
        ctx.strokeStyle = '#4A392B'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(B.x + x1 * s, B.y + y1 * s); ctx.lineTo(B.x + x2 * s, B.y + y2 * s); ctx.stroke();
        [[x1, y1], [x2, y2]].forEach(([cx, cy]) => {
          ctx.fillStyle = '#DF4728';
          ctx.beginPath(); ctx.arc(B.x + cx * s, B.y + cy * s, s * 0.02, 0, Math.PI * 2); ctx.fill();
        });
      };
      drawBaseline(0.2, 0.82, 0.8, 0.82);
      drawBaseline(0.2, 0.18, 0.8, 0.18);
      drawBaseline(0.18, 0.2, 0.18, 0.8);
      drawBaseline(0.82, 0.2, 0.82, 0.8);

      // Coins
      for (const p of this.pieces) {
        const px = B.x + p.x * s, py = B.y + p.y * s, pr = p.r * s;
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath(); ctx.arc(px + 2, py + 2.5, pr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = p.kind === 'white' ? '#B8A88A' : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 1.5; ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py, pr * 0.55, 0, Math.PI * 2); ctx.stroke();
      }

      // Slingshot aim line
      if (this.phase === 'aim' && this.dragMode === 'pull' && this.pullPt) {
        const sx = B.x + this.striker.x * s, sy = B.y + this.striker.y * s;
        const dx = this.striker.x - this.pullPt.x, dy = this.striker.y - this.pullPt.y;
        ctx.save();
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = '#DF4728'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + dx * s * 2.2, sy + dy * s * 2.2); ctx.stroke();
        ctx.restore();
      }

      // Striker
      if (!this.striker.sunk) {
        const sx = B.x + this.striker.x * s, sy = B.y + this.striker.y * s, sr = this.striker.r * s;
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.beginPath(); ctx.arc(sx + 2, sy + 2.5, sr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = this.striker.color;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#1A1917'; ctx.lineWidth = 2; ctx.stroke();
        ctx.strokeStyle = '#FBF9F4'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(sx, sy, sr * 0.55, 0, Math.PI * 2); ctx.stroke();
      }

      this.fx.draw(ctx);
    }
  };
})();
