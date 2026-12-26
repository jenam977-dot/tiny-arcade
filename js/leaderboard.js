/* Tiny Arcade leaderboard + cloud save client.
   API: Cloudflare Worker + D1 at /api on the arcade domain (fails silently
   until the Worker route is live; games keep working either way).
   Anonymous device player_id + display name only — no email/password. */
(function () {
  'use strict';
  var API = 'https://arcade.manasonroads.cv/api';
  var NAME_KEY = 'tinyarcade_player_name';
  var ID_KEY = 'tinyarcade_player_id';

  function playerId() {
    try {
      var id = localStorage.getItem(ID_KEY);
      if (!id) {
        id = 'p-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        localStorage.setItem(ID_KEY, id);
      }
      return id;
    } catch (e) { return 'p-anonymous1'; }
  }
  function playerName() {
    try { return localStorage.getItem(NAME_KEY) || 'Player'; } catch (e) { return 'Player'; }
  }
  function setPlayerName(name) {
    name = String(name || '').replace(/[<>&"]/g, '').trim().slice(0, 16) || 'Player';
    try { localStorage.setItem(NAME_KEY, name); } catch (e) {}
    return name;
  }
  function call(path, opts) {
    opts = opts || {};
    if (typeof fetch === 'undefined') return Promise.resolve(null);
    var ctrl = null, timer = null;
    if (typeof AbortController !== 'undefined') {
      ctrl = new AbortController();
      opts.signal = ctrl.signal;
      timer = setTimeout(function () { ctrl.abort(); }, 5000);
    }
    return fetch(API + path, opts)
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (d) { if (timer) clearTimeout(timer); return d; });
  }
  function submit(game, score) {
    return call('/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game_id: game, player_name: playerName(), player_id: playerId(), score: Math.floor(score) })
    });
  }
  function top(game, limit) {
    return call('/leaderboard?game=' + encodeURIComponent(game) + '&limit=' + (limit || 10), {});
  }
  function save(game, data) {
    return call('/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ player_id: playerId(), game_id: game, data: data })
    });
  }
  function load(game) {
    return call('/save?player_id=' + encodeURIComponent(playerId()) + '&game=' + encodeURIComponent(game), {});
  }

  window.TinyArcadeLeaderboard = {
    submit: submit, top: top, save: save, load: load, refresh: function () { renderTop(); },
    playerId: playerId, playerName: playerName, setPlayerName: setPlayerName
  };

  /* Wrap the existing score submitter so snake/fruit-slice/breaker/memory
     also post to the leaderboard with the player's name. */
  var main = document.querySelector('main[data-game]');
  var game = main ? main.getAttribute('data-game') : null;
  if (window.TinyArcadeScores && game) {
    var origSubmit = window.TinyArcadeScores.submitScore;
    window.TinyArcadeScores.submitScore = function (g, score, cb) {
      submit(g, score).then(function () { renderTop(); });
      return origSubmit(g, score, cb);
    };
  }

  /* Kit games (js/kit.js) announce each finished run with a 'ta:gameover'
     event. Endless-mode scores go to the board, and the player's rank is
     shown on the game-over card. Today's run is skipped, because it is a
     different, seeded challenge each day. */
  window.addEventListener('ta:gameover', function (e) {
    var d = e.detail || {};
    if (!d.slug || d.mode === 'daily' || !(d.score > 0)) return;
    /* Memory Match's board ranks fewest moves on the classic 16-card board
       (lower is better on the server), so js/memory.js posts that itself. */
    if (d.slug === 'memory') return;
    var card = d.card && d.card.querySelector ? d.card.querySelector('.overlay-card') : null;
    var line = null;
    if (card) {
      line = card.querySelector('.ta-rank');
      if (!line) {
        line = document.createElement('p');
        line.className = 'ta-rank';
        var stats = card.querySelector('.ov-stats');
        card.insertBefore(line, stats ? stats.nextSibling : null);
      }
      line.textContent = '';
    }
    submit(d.slug, d.score).then(function (r) {
      if (r && r.ok && r.rank) {
        if (line) {
          line.textContent = '';
          line.appendChild(document.createTextNode('This run is '));
          var b = document.createElement('b'); b.textContent = '#' + r.rank; line.appendChild(b);
          line.appendChild(document.createTextNode(r.rank === 1 ? ' on the leaderboard. Top spot!' : ' on the leaderboard'));
        }
      }
      renderTop();
    });
  });

  /* Top-10 panel. The empty-board line names the game's own scored mode
     where it is not called Endless: a page can set <main data-lb-empty="...">,
     or the game is listed here. */
  var EMPTY_LINES = {
    'tangram-fit': 'No scores yet. Finish a Journey run to take the first spot.',
    'memory': 'No scores yet. Clear the Classic 16 board (board 2) without a Peek to post your fewest moves.',
    'market-stall': 'No scores yet. Finish a Season run to take the first spot.',
    'lantern-float': 'No scores yet. Finish a Full night run to take the first spot.'
  };
  function emptyLine() {
    var own = main ? main.getAttribute('data-lb-empty') : '';
    return String(own || EMPTY_LINES[game] || 'No scores yet. Finish an endless run to take the first spot.').replace(/[<>&"]/g, '');
  }
  var panel = null, listEl = null;
  function buildPanel() {
    if (!game || panel) return;
    panel = document.createElement('section');
    panel.className = 'panel gp-leaderboard';
    panel.setAttribute('aria-label', 'Leaderboard');
    panel.innerHTML =
      '<h2>🏆 Leaderboard</h2>' +
      '<label class="lb-name">Your name on the board' +
      '<input id="lbName" maxlength="16" value="" autocomplete="nickname">' +
      '<button type="button" class="btn btn-ghost btn-sm" id="lbSaveName">Save</button></label>' +
      '<ol class="lb-list" id="lbList"><li class="lb-empty">Loading…</li></ol>';
    var arena = document.querySelector('.gp-arena');
    var how = document.querySelector('details.panel.gp-how');
    if (game === 'vice-streets') {
      /* Relight Bay plays full screen, so its board sits on the end-of-run card. */
      var oc = document.getElementById('overCard');
      var btns = document.getElementById('overBtns');
      if (oc && btns) { panel.style.maxHeight = '34vh'; panel.style.overflow = 'auto'; panel.style.display = 'none'; panel.style.textAlign = 'left'; oc.insertBefore(panel, btns); }
      else return;
    } else if (arena && arena.parentNode) {
      arena.parentNode.insertBefore(panel, how || arena.nextSibling);
    } else if (main) {
      main.appendChild(panel);
    } else return;
    listEl = panel.querySelector('#lbList');
    var input = panel.querySelector('#lbName');
    input.value = playerName();
    panel.querySelector('#lbSaveName').addEventListener('click', function () {
      input.value = setPlayerName(input.value);
      var btn = panel.querySelector('#lbSaveName');
      btn.textContent = 'Saved';
      setTimeout(function () { btn.textContent = 'Save'; }, 1400);
    });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); panel.querySelector('#lbSaveName').click(); } });
  }
  function renderTop() {
    if (!game) return;
    buildPanel();
    if (!listEl) return;
    top(game, 10).then(function (d) {
      if (!d || !d.leaderboard || !d.leaderboard.length) {
        listEl.innerHTML = '<li class="lb-empty">' + emptyLine() + '</li>';
        return;
      }
      var me = playerName();
      listEl.innerHTML = d.leaderboard.map(function (r) {
        var name = String(r.player_name).replace(/[<>&"']/g, '');
        var you = me !== 'Player' && name === me ? ' class="is-you"' : '';
        return '<li' + you + '><span>' + name + (you ? ' (you)' : '') + '</span><strong>' + Math.floor(Number(r.score) || 0) + (game === 'memory' ? ' moves' : '') + '</strong></li>';
      }).join('');
    });
  }
  if (game) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderTop);
    else renderTop();
  }
})();
