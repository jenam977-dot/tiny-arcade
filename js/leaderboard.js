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
    submit: submit, top: top, save: save, load: load,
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

  /* Vice Streets has no submit hook: watch its game-over overlay. */
  if (game === 'vice-streets') {
    var overlay = document.getElementById('overlay');
    var lastSubmitted = '';
    if (overlay && typeof MutationObserver !== 'undefined') {
      new MutationObserver(function () {
        var title = document.getElementById('overTitle');
        var scoreEl = document.getElementById('score');
        if (!title || !scoreEl) return;
        var t = title.textContent || '';
        if (t !== 'WASTED' && t !== 'BUSTED') return;
        var score = Math.floor(parseFloat(scoreEl.textContent) || 0);
        var key = t + ':' + score;
        if (score > 0 && key !== lastSubmitted) {
          lastSubmitted = key;
          submit('vice-streets', score).then(function () { renderTop(); });
        }
      }).observe(overlay, { attributes: true, childList: true, subtree: true, characterData: true });
    }
  }

  /* Top-10 panel */
  var panel = null, listEl = null;
  function buildPanel() {
    if (!game || panel) return;
    panel = document.createElement('section');
    panel.className = 'panel gp-leaderboard';
    panel.setAttribute('aria-label', 'Leaderboard');
    panel.innerHTML =
      '<h2 style="margin:0 0 8px">🏆 Leaderboard</h2>' +
      '<label style="display:block;margin:0 0 8px;font-size:14px">Your name ' +
      '<input id="lbName" maxlength="16" style="max-width:160px" value="">' +
      ' <button type="button" id="lbSaveName">Save</button></label>' +
      '<ol id="lbList" style="margin:0;padding-left:22px;line-height:1.7"><li>Loading…</li></ol>';
    var arena = document.querySelector('.gp-arena');
    var how = document.querySelector('details.panel.gp-how');
    if (game === 'vice-streets') {
      var ov = document.getElementById('overlay');
      var btn = document.getElementById('overBtn');
      if (ov && btn) { panel.style.maxHeight = '38vh'; panel.style.overflow = 'auto'; ov.insertBefore(panel, btn); }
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
    });
  }
  function renderTop() {
    if (!game) return;
    buildPanel();
    if (!listEl) return;
    top(game, 10).then(function (d) {
      if (!d || !d.leaderboard || !d.leaderboard.length) {
        listEl.innerHTML = '<li>No scores yet — be the first!</li>';
        return;
      }
      listEl.innerHTML = d.leaderboard.map(function (r) {
        var name = String(r.player_name).replace(/[<>&"]/g, '');
        return '<li>' + name + ' — <strong>' + r.score + '</strong></li>';
      }).join('');
    });
  }
  if (game) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderTop);
    else renderTop();
  }
})();
