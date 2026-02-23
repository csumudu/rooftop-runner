import { Game }         from './Game.js';
import { InputManager } from './InputManager.js';

// ── DOM refs ────────────────────────────────────────────────────────────────
const canvas          = document.getElementById('game-canvas');
const nameInput       = document.getElementById('name-input');
const startOverlay    = document.getElementById('start-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const gameoverReason  = document.getElementById('gameover-reason');
const gameoverScore   = document.getElementById('gameover-score');
const lastScore       = document.getElementById('last-score');

// ── Input ────────────────────────────────────────────────────────────────────
const input = new InputManager();

// ── UI object passed to Game ─────────────────────────────────────────────────
const ui = {
  nameInput,
  startOverlay,
  gameoverOverlay,
  gameoverReason,
  gameoverScore,
  lastScore,
};

// ── Start game ───────────────────────────────────────────────────────────────
const game = new Game(canvas, input, ui);
game.start();

// ── Focus name input on load ─────────────────────────────────────────────────
nameInput.focus();
