(function () {
  'use strict';
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var N = 20, CELL = 20;
  canvas.width = N * CELL;
  canvas.height = N * CELL;
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var overlay = document.getElementById('overlay');
  var gameoverEl = document.getElementById('gameover');
  var finalScore = document.getElementById('finalScore');
  var finalBest = document.getElementById('finalBest');
  var finalGlobalBest = document.getElementById('finalGlobalBest');
  var startBtn = document.getElementById('startBtn');
  var restartBtn = document.getElementById('restartBtn');
  var pauseOverlay = document.getElementById('pauseOverlay');
  var pauseBtn = document.getElementById('pauseBtn');
  var resumeBtn = document.getElementById('resumeBtn');
  var pauseRestartBtn = document.getElementById('pauseRestartBtn');
  var snake, dir, queue, food, score, best, timer, alive, started, speed, paused;
  try { best = parseInt(localStorage.getItem('tinyarcade_snake_best') || '0', 10) || 0; } catch (e) {}
  best = best || 0;
  var globalBest = null;
  /* Sound (js/kit.js). Every call is guarded so the game runs without it. */
  var TA = window.TA;
  function sfx(name, p) { if (TA) TA.sfx(name, p); }
  if (TA) TA.bindMuteButton(document.getElementById('muteBtn'));
  var eaten = 0;
  if (window.TinyArcadeScores) {
    window.TinyArcadeScores.fetchBest('snake', function (b) {
      globalBest = b;
      if (b !== null && finalGlobalBest) finalGlobalBest.textContent = b;
    });
  }

  function setup() {
    snake = [{ x: 6, y: 10 }, { x: 5, y: 10 }, { x: 4, y: 10 }];
    dir = { x: 1, y: 0 };
    queue = [];
    score = 0;
    speed = 150;
    alive = false;
    started = false;
    paused = false;
    placeFood();
    updateHud();
  }

  function reset() {
    setup();
    alive = true;
    started = true;
    overlay.classList.add('hidden');
    gameoverEl.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    clearTimeout(timer);
    eaten = 0;
    sfx('select');
    timer = setTimeout(tick, speed);
  }

  function pauseGame() {
    if (!started || !alive || paused) return;
    paused = true;
    clearTimeout(timer);
    pauseOverlay.classList.remove('hidden');
  }
  function resumeGame() {
    if (!paused) return;
    paused = false;
    pauseOverlay.classList.add('hidden');
    timer = setTimeout(tick, speed);
  }
  pauseBtn.addEventListener('click', pauseGame);
  resumeBtn.addEventListener('click', resumeGame);
  pauseRestartBtn.addEventListener('click', reset);
  document.addEventListener('visibilitychange', function () { if (document.hidden) pauseGame(); });

  function placeFood() {
    while (true) {
      var f = { x: (Math.random() * N) | 0, y: (Math.random() * N) | 0 };
      var clash = false;
      for (var i = 0; i < snake.length; i++) {
        if (snake[i].x === f.x && snake[i].y === f.y) { clash = true; break; }
      }
      if (!clash) { food = f; return; }
    }
  }

  function setDir(x, y) {
    var last = queue.length ? queue[queue.length - 1] : dir;
    if (x === -last.x && y === -last.y) return;
    if (x === last.x && y === last.y) return;
    if (queue.length < 3) { queue.push({ x: x, y: y }); return true; }
    return false;
  }

  function press(x, y) {
    if (paused) return;
    var fresh = !started || !alive;
    if (fresh) { reset(); }
    if (setDir(x, y) && !fresh) sfx('tick');
  }

  function tick() {
    if (!alive) return;
    if (queue.length) dir = queue.shift();
    var head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
    var dead = head.x < 0 || head.y < 0 || head.x >= N || head.y >= N;
    if (!dead) {
      for (var i = 0; i < snake.length; i++) {
        if (snake[i].x === head.x && snake[i].y === head.y) { dead = true; break; }
      }
    }
    if (dead) {
      alive = false;
      gameOver();
      draw();
      return;
    }
    snake.unshift(head);
    if (head.x === food.x && head.y === food.y) {
      score += 10;
      sfx('coin', eaten % 14);
      eaten++;
      if (speed > 70) speed -= 4;
      placeFood();
    } else {
      snake.pop();
    }
    updateHud();
    draw();
    timer = setTimeout(tick, speed);
  }

  function updateHud() { scoreEl.textContent = score; bestEl.textContent = best; }

  function gameOver() {
    sfx('lose');
    if (TA) TA.buzz(90);
    paused = false;
    pauseOverlay.classList.add('hidden');
    var newBest = score > best; /* for the game-over card's glow only */
    if (score > best) {
      best = score;
      try { localStorage.setItem('tinyarcade_snake_best', String(best)); } catch (e) {}
    }
    bestEl.textContent = best;
    finalScore.textContent = score;
    finalBest.textContent = best;
    if (finalGlobalBest) finalGlobalBest.textContent = globalBest === null ? '—' : globalBest;
    if (window.TinyArcadeScores && score > 0) {
      window.TinyArcadeScores.submitScore('snake', score, function (b) {
        if (b !== null) {
          globalBest = b;
          if (finalGlobalBest) finalGlobalBest.textContent = b;
        }
      });
    }
    gameoverEl.classList.remove('hidden');
    if (window.TAGamePage) try { window.TAGamePage.over(gameoverEl, newBest); } catch (e) {}
  }

  function rr(x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
    else ctx.fillRect(x, y, w, h);
  }

  function draw() {
    var i;
    ctx.fillStyle = '#0a0f24';
    ctx.fillRect(0, 0, N * CELL, N * CELL);
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    for (i = 1; i < N; i++) {
      ctx.beginPath(); ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, N * CELL); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * CELL); ctx.lineTo(N * CELL, i * CELL); ctx.stroke();
    }
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.36, 0, 6.283);
    ctx.fill();
    for (i = 0; i < snake.length; i++) {
      var seg = snake[i];
      var pad = i === 0 ? 2 : 3;
      ctx.fillStyle = i === 0 ? '#38d996' : '#2f9e44';
      rr(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 5);
    }
  }

  document.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === 'p' || k === 'P' || k === 'Escape') { if (paused) resumeGame(); else pauseGame(); e.preventDefault(); }
    else if (k === 'ArrowUp' || k === 'w' || k === 'W') { press(0, -1); e.preventDefault(); }
    else if (k === 'ArrowDown' || k === 's' || k === 'S') { press(0, 1); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'a' || k === 'A') { press(-1, 0); e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd' || k === 'D') { press(1, 0); e.preventDefault(); }
    else if (k === ' ' || k === 'Enter') { if (!started || !alive) reset(); e.preventDefault(); }
  });

  var padBtns = document.querySelectorAll('[data-dir]');
  for (var b = 0; b < padBtns.length; b++) {
    (function (btn) {
      btn.addEventListener('click', function () {
        var d = btn.getAttribute('data-dir');
        if (d === 'up') press(0, -1);
        else if (d === 'down') press(0, 1);
        else if (d === 'left') press(-1, 0);
        else if (d === 'right') press(1, 0);
      });
    })(padBtns[b]);
  }

  var touchX = 0, touchY = 0;
  canvas.addEventListener('touchstart', function (e) {
    var t = e.changedTouches[0];
    touchX = t.clientX; touchY = t.clientY;
  }, { passive: true });
  canvas.addEventListener('touchend', function (e) {
    var t = e.changedTouches[0];
    var dx = t.clientX - touchX, dy = t.clientY - touchY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) press(dx > 0 ? 1 : -1, 0);
    else press(0, dy > 0 ? 1 : -1);
  }, { passive: true });

  startBtn.addEventListener('click', reset);
  restartBtn.addEventListener('click', reset);
  setup();
  draw();
})();
