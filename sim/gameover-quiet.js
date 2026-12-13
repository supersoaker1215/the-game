// ============================================================
// GAME OVER SILENCES THE ANNOUNCEMENT STAGE.
//
//   jsc sim/gameover-quiet.js
//
// Toasts ("Notice — Superman: Targeting Bane", "AI played a Trick") queue on
// UI._stage and draw at z-index 600, above the result overlay (400). A match
// that ended with announcements still queued kept popping them, one by one,
// over the Victory/Defeat panel. Seen in headless Chrome at game over.
//
// The real ui.js, run against shim-dom, with timers held so the queue is
// observable (the shim's setTimeout runs inline, which would hide it).
// ============================================================
var __SIM_ROOT_OVERRIDE = '.';
load('./sim/shim-dom.js');

var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

var _timers = [];
var _realST = this.setTimeout;
this.setTimeout = function (fn) { _timers.push(fn); return _timers.length; };
function flush() { var n = 0; while (_timers.length && n++ < 500) { var f = _timers.shift(); try { f(); } catch (e) {} } }

Game.init();
Game.state.mode = { deck: 'classic', players: '1v1' };
Game.state.phase = 'player-cards';
Game.state.round = 5;
UI._stageQ = []; UI._stageBusy = false;

var toast = document.getElementById('ai-trick-toast');
var nameEl = document.getElementById('ai-trick-name');
check('premise: the toast exists in the shell', !!toast && !!nameEl);

UI.showAITrickToast('Superman', 'Targeting Bane', 'info');
UI.showAITrickToast('Bane', 'Venom surge', 'info');
UI.showAITrickToast('Mind Swap', 'Swaps two cards', 'trick');
check('premise: one toast is up and more are queued', toast.style.display === 'block' && UI._stageQ.length === 2,
      'display=' + toast.style.display + ' queued=' + (UI._stageQ && UI._stageQ.length));

Game.state.gameOver = true; Game.state.winner = 'ai';
UI.showGameOverScreen('ai');

check('game over drops the queued announcements', UI._stageQ.length === 0, 'queued=' + UI._stageQ.length);
check('game over takes down the toast that was up', !toast.classList.contains('active') && toast.style.display === 'none',
      'display=' + toast.style.display + ' class=' + toast.className);

flush();
check('no later announcement surfaces over the result', toast.style.display === 'none' && nameEl.textContent !== 'Bane' && nameEl.textContent !== 'Mind Swap',
      'display=' + toast.style.display + ' name=' + nameEl.textContent);
check('the stage is free again for the next match', UI._stageBusy === false);

this.setTimeout = _realST;
print('gameover-quiet: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('gameover-quiet failed');
