'use strict';

const GRID_SIZE = 4;
let board = [];
let score = 0;
let best = parseInt(localStorage.getItem('2048-best') || '0');
let won = false;
let over = false;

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
  if (pos) b[pos[0]][pos[1]] = Math.random() < 0.9 ? 2 : 4;
}

function initGame() {
  board = emptyBoard();
  score = 0;
  won = false;
  over = false;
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
  tileLayer.innerHTML = '';
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const v = board[r][c];
      if (!v) continue;
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.dataset.v = v;
      tile.textContent = v;
      const sz = tileSize();
      const fontSize = v >= 1024 ? sz * 0.33 : v >= 128 ? sz * 0.4 : sz * 0.5;
      tile.style.cssText = `
        grid-column: ${c + 1};
        grid-row: ${r + 1};
        font-size: ${fontSize}px;
      `;
      tileLayer.appendChild(tile);
    }
  }
}

function slideRow(row) {
  const filtered = row.filter(v => v);
  const merged = [];
  let gained = 0;
  let i = 0;
  while (i < filtered.length) {
    if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
      const val = filtered[i] * 2;
      merged.push(val);
      gained += val;
      i += 2;
    } else {
      merged.push(filtered[i]);
      i++;
    }
  }
  while (merged.length < GRID_SIZE) merged.push(0);
  return { row: merged, gained };
}

function moveLeft(b) {
  let moved = false;
  let gained = 0;
  for (let r = 0; r < GRID_SIZE; r++) {
    const { row, gained: g } = slideRow(b[r]);
    if (row.join() !== b[r].join()) moved = true;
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

function checkState() {
  if (!won) {
    for (let r = 0; r < GRID_SIZE; r++)
      for (let c = 0; c < GRID_SIZE; c++)
        if (board[r][c] === 2048) {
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

function canMove() {
  for (let r = 0; r < GRID_SIZE; r++)
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!board[r][c]) return true;
      if (c + 1 < GRID_SIZE && board[r][c] === board[r][c + 1]) return true;
      if (r + 1 < GRID_SIZE && board[r][c] === board[r + 1][c]) return true;
    }
  return false;
}

function showOverlay(msg) {
  overlayMsg.textContent = msg;
  overlay.classList.add('show');
}

document.addEventListener('keydown', e => {
  const map = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down' };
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
