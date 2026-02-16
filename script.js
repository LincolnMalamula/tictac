// ===== script.js =====
(() => {
  // ----- state & DOM elements -----
  let board = ['', '', '', '', '', '', '', '', ''];
  let currentPlayer = 'X';                // X always starts
  let gameActive = true;
  let mode = 'PVP';                       // 'PVP' or 'PVAI'
  let winCombo = null;                    // store winning indices for highlight

  // score state
  let scores = { X: 0, O: 0, draw: 0 };

  // DOM elements
  const boardEl = document.getElementById('board');
  const turnIndicator = document.getElementById('turnIndicator');
  const scoreXSpan = document.getElementById('scoreX');
  const scoreOSpan = document.getElementById('scoreO');
  const scoreDrawSpan = document.getElementById('scoreDraw');
  const modePVP = document.getElementById('modePVP');
  const modePVAI = document.getElementById('modePVAI');
  const restartBtn = document.getElementById('restartBtn');
  const themeToggle = document.getElementById('themeToggle');

  // ----- localStorage helpers -----
  function loadScores() {
    const saved = localStorage.getItem('t3_scores');
    if (saved) {
      try { scores = JSON.parse(saved); } catch {}
    }
    updateScoreUI();
  }
  function saveScores() {
    localStorage.setItem('t3_scores', JSON.stringify(scores));
  }

  // ----- render board from array, apply win highlights -----
  function renderBoard() {
    boardEl.innerHTML = '';  // clear
    board.forEach((value, index) => {
      const cell = document.createElement('div');
      cell.className = 'cell';
      if (!gameActive || value !== '' || (mode === 'PVAI' && currentPlayer === 'O' && gameActive)) {
        // visually disable but keep class for styling
        cell.classList.add('disabled-cell');
      }
      // winning highlight class if index in winCombo
      if (winCombo && winCombo.includes(index)) {
        cell.classList.add('win-highlight');
      }
      cell.dataset.index = index;
      cell.textContent = value;
      cell.addEventListener('click', handleCellClick);
      boardEl.appendChild(cell);
    });
  }

  // ----- update turn indicator & disable/enable classes after move/win/draw -----
  function refreshUI() {
    // refresh board to reflect disabled/highlight
    renderBoard();
    if (!gameActive) {
      if (winCombo) {
        const winner = board[winCombo[0]]; // X or O
        turnIndicator.textContent = `✨ player ${winner} wins! ✨`;
      } else {
        turnIndicator.textContent = `🤝 it's a draw! 🤝`;
      }
    } else {
      turnIndicator.textContent = `player ${currentPlayer}'s turn`;
    }
  }

  // ----- win detection & optional draw, returns { winner, combo } or null -----
  function checkWinner() {
    const winPatterns = [
      [0,1,2],[3,4,5],[6,7,8], // rows
      [0,3,6],[1,4,7],[2,5,8], // cols
      [0,4,8],[2,4,6]         // diags
    ];
    for (let pattern of winPatterns) {
      const [a,b,c] = pattern;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return { winner: board[a], combo: pattern };
      }
    }
    if (board.every(cell => cell !== '')) return { winner: 'draw', combo: null };
    return null;
  }

  // ----- update scores and localStorage -----
  function updateScoreboard(winner) {
    if (winner === 'X') scores.X++;
    else if (winner === 'O') scores.O++;
    else if (winner === 'draw') scores.draw++;
    saveScores();
    updateScoreUI();
  }
  function updateScoreUI() {
    scoreXSpan.textContent = scores.X;
    scoreOSpan.textContent = scores.O;
    scoreDrawSpan.textContent = scores.draw;
  }

  // ----- handle end of game -----
  function endGame(winnerObj) {
    gameActive = false;
    if (winnerObj && winnerObj.winner !== 'draw') {
      winCombo = winnerObj.combo;          // store for highlight
      updateScoreboard(winnerObj.winner);
    } else if (winnerObj && winnerObj.winner === 'draw') {
      winCombo = null;
      updateScoreboard('draw');
    } else {
      winCombo = null;
    }
    refreshUI();
  }

  // ----- reset board (keep mode, scores) -----
  function resetGame() {
    board = ['', '', '', '', '', '', '', '', ''];
    currentPlayer = 'X';
    gameActive = true;
    winCombo = null;
    refreshUI();
  }

  // ----- core minimax (AI unbeatable) -----
  function minimax(newBoard, depth, isMaximizing) {
    const result = checkWinnerOnBoard(newBoard);
    if (result) {
      if (result.winner === 'X') return -10 + depth; // AI is O, minimize X
      if (result.winner === 'O') return 10 - depth;
      if (result.winner === 'draw') return 0;
    }

    if (isMaximizing) { // O's turn (AI)
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (newBoard[i] === '') {
          newBoard[i] = 'O';
          const score = minimax(newBoard, depth + 1, false);
          newBoard[i] = '';
          best = Math.max(score, best);
        }
      }
      return best;
    } else { // X's turn (player)
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        if (newBoard[i] === '') {
          newBoard[i] = 'X';
          const score = minimax(newBoard, depth + 1, true);
          newBoard[i] = '';
          best = Math.min(score, best);
        }
      }
      return best;
    }
  }

  // helper: winner check for minimax (returns similar to checkWinner but without using external state)
  function checkWinnerOnBoard(b) {
    const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    for (let w of wins) {
      if (b[w[0]] && b[w[0]] === b[w[1]] && b[w[1]] === b[w[2]]) {
        return { winner: b[w[0]], combo: w };
      }
    }
    if (b.every(cell => cell !== '')) return { winner: 'draw', combo: null };
    return null;
  }

  // AI move: find best index for O
  function getAIMove() {
    let bestScore = -Infinity;
    let bestMove = -1;
    for (let i = 0; i < 9; i++) {
      if (board[i] === '') {
        board[i] = 'O';
        const moveScore = minimax(board, 0, false);
        board[i] = '';
        if (moveScore > bestScore) {
          bestScore = moveScore;
          bestMove = i;
        }
      }
    }
    return bestMove;
  }

  // ----- handle player move & AI chain -----
  function handleCellClick(e) {
    const index = e.currentTarget.dataset.index;
    if (!gameActive) return;
    if (board[index] !== '') return;           // invalid

    // Player move (always X in PVAI, or any in PVP)
    if (mode === 'PVAI' && currentPlayer === 'O') return; // not player's turn in AI mode

    // apply move
    board[index] = currentPlayer;
    const winnerCheck = checkWinner();

    if (winnerCheck) {
      endGame(winnerCheck);
      return;
    }

    // switch player
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    refreshUI();

    // if mode = PVAI and game still active and currentPlayer = O => AI move
    if (mode === 'PVAI' && gameActive && currentPlayer === 'O') {
      // small timeout to mimic thinking and avoid blocking UI
      setTimeout(() => {
        if (!gameActive) return; // game might have ended already? double-check
        const aiIndex = getAIMove();
        if (aiIndex !== -1) {
          board[aiIndex] = 'O';
          const afterAI = checkWinner();
          if (afterAI) {
            endGame(afterAI);
          } else {
            currentPlayer = 'X';
            refreshUI();
          }
        } else {
          // if no move possible (draw) but game still active? check winner again
          const drawCheck = checkWinner();
          if (drawCheck) endGame(drawCheck);
        }
      }, 80); // smooth
    }
  }

  // ----- set mode & reset -----
  function setMode(newMode) {
    mode = newMode;
    modePVP.classList.toggle('active', mode === 'PVP');
    modePVAI.classList.toggle('active', mode === 'PVAI');
    resetGame();
  }

  // ----- theme toggle -----
  function initTheme() {
    const stored = localStorage.getItem('t3_theme');
    if (stored === 'dark') {
      document.body.classList.add('dark-mode');
      document.body.classList.remove('light-mode');
    } else {
      document.body.classList.add('light-mode');
      document.body.classList.remove('dark-mode');
    }
  }
  themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    document.body.classList.toggle('light-mode');
    const isDark = document.body.classList.contains('dark-mode');
    localStorage.setItem('t3_theme', isDark ? 'dark' : 'light');
  });

  // ----- event listeners -----
  modePVP.addEventListener('click', () => setMode('PVP'));
  modePVAI.addEventListener('click', () => setMode('PVAI'));
  restartBtn.addEventListener('click', resetGame);

  // ----- initial boot -----
  loadScores();
  initTheme();
  resetGame();  // sets board, active, currentPlayer = X, renders

  // Ensure that board initially disabled classes correct
})();