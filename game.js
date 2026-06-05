'use strict';

const GRID_SIZE = 4;
let board = [];
let score = 0;
let best = parseInt(localStorage.getItem('2048-best') || '0');
let won = false;
let over = false;
let nextId = 1;
let tileEls = {};

const tileLayer = document.getElementById('tile-layer');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const overlay = document.getElementById('overlay');
const overlayMsg = document.getElementById('overlay-msg');

function emptyBoard() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(0));
}

function randomEmpty(b) {
  const cells = [];
  for (let r = 0; r < GRID_SIZE; r++)
    for (let c = 0; c < GRID_SIZE; c++)
      if (!b[r][c]) cells.push([r, c]);
  if (!cells.length) return null;
  return cells[Math.floor(Math.random() * cells.length)];
}

function addTile(b) {
  const pos = randomEmpty(b);
  if (pos) {
    b[pos[0]][pos[1]] = { v: Math.random() < 0.9 ? 2 : 4, id: nextId++, isNew: true };
  }
}

function initGame() {
  board = emptyBoard();
  score = 0;
  won = false;
  over = false;
  nextId = 1;
  tileEls = {};
  tileLayer.innerHTML = '';
  addTile(board);
  addTile(board);
  updateScore();
  render();
  overlay.classList.remove('show');
}

function updateScore() {
  scoreEl.textContent = score;
  if (score > best) {
    best = score;
    localStorage.setItem('2048-best', best);
  }
  bestEl.textContent = best;
}

function tileSize() {
  const w = tileLayer.offsetWidth;
  return (w - (GRID_SIZE - 1) * 10) / GRID_SIZE;
}

function render() {
  const sz = tileSize();
  const seenIds = new Set();

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const cell = board[r][c];
      if (!cell) continue;

      seenIds.add(cell.id);
      let el = tileEls[cell.id];

      if (!el) {
        el = document.createElement('div');
        tileEls[cell.id] = el;
        tileLayer.appendChild(el);
        el.className = 'tile tile-new';
      } else if (cell.isMerged) {
        el.className = 'tile';
        void el.offsetWidth; // force reflow to restart animation
        el.className = 'tile tile-merged';
        cell.isMerged = false;
      } else {
        el.className = 'tile';
      }

      el.dataset.v = cell.v;
      el.textContent = cell.v;
      const fontSize = cell.v >= 1024 ? sz * 0.33 : cell.v >= 128 ? sz * 0.4 : sz * 0.5;
      el.style.cssText = `grid-column: ${c + 1}; grid-row: ${r + 1}; font-size: ${fontSize}px;`;
    }
  }

  for (const id in tileEls) {
    if (!seenIds.has(+id)) {
      tileEls[id].remove();
      delete tileEls[id];
    }
  }
}

function slideRow(row) {
  const filtered = row.filter(x => x);
  const result = [];
  let gained = 0;
  let i = 0;
  while (i < filtered.length) {
    if (i + 1 < filtered.length && filtered[i].v === filtered[i + 1].v) {
      const val = filtered[i].v * 2;
      gained += val;
      result.push({ v: val, id: filtered[i].id, isMerged: true });
      i += 2;
    } else {
      result.push(filtered[i]);
      i++;
    }
  }
  while (result.length < GRID_SIZE) result.push(0);
  return { row: result, gained };
}

function moveLeft(b) {
  let moved = false;
  let gained = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    const oldVals = b[r].map(x => x ? x.v : 0).join(',');
    const { row, gained: g } = slideRow(b[r]);
    const newVals = row.map(x => x ? x.v : 0).join(',');
    if (oldVals !== newVals) moved = true;
    b[r] = row;
    gained += g;
  }
  return { moved, gained };
}

function rotateRight(b) {
  const n = b.length;
  return b[0].map((_, c) => b.map((row, r) => b[n - 1 - r][c]));
}

function move(dir) {
  if (over) return;
  const rotations = { left: 0, up: 3, right: 2, down: 1 }[dir];
  let b = board;
  for (let i = 0; i < rotations; i++) b = rotateRight(b);
  const { moved, gained } = moveLeft(b);
  for (let i = 0; i < (4 - rotations) % 4; i++) b = rotateRight(b);
  board = b;
  if (!moved) return;
  score += gained;
  updateScore();
  addTile(board);
  render();
  checkState();
}

function canMove() {
  for (let r = 0; r < GRID_SIZE; r++)
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!board[r][c]) return true;
      if (c + 1 < GRID_SIZE && board[r][c].v === board[r][c + 1].v) return true;
      if (r + 1 < GRID_SIZE && board[r][c].v === board[r + 1][c].v) return true;
    }
  return false;
}

function showOverlay(msg) {
  overlayMsg.textContent = msg;
  overlay.classList.add('show');
}

function checkState() {
  if (!won) {
    for (let r = 0; r < GRID_SIZE; r++)
      for (let c = 0; c < GRID_SIZE; c++)
        if (board[r][c] && board[r][c].v === 2048) {
          won = true;
          showOverlay('You Win! 🎉');
          return;
        }
  }
  if (!canMove()) {
    over = true;
    showOverlay('Game Over');
  }
}

document.addEventListener('keydown', e => {
  const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
  if (map[e.key]) { e.preventDefault(); move(map[e.key]); }
});

let tx = 0, ty = 0;
document.getElementById('grid-container').addEventListener('touchstart', e => {
  tx = e.touches[0].clientX;
  ty = e.touches[0].clientY;
}, { passive: true });

document.getElementById('grid-container').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - tx;
  const dy = e.changedTouches[0].clientY - ty;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
  if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
  else move(dy > 0 ? 'down' : 'up');
}, { passive: true });

document.getElementById('new-game-btn').addEventListener('click', initGame);
document.getElementById('overlay-btn').addEventListener('click', initGame);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

initGame();
