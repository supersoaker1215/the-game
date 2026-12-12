// ============================================================
// A SCREEN SHAKE NEVER FORCES A LAYOUT OF THE WHOLE GAME.
//
//   jsc sim/shake-noreflow.js
//
// _screenShake restarted its CSS animation with `void area.offsetWidth` on
// #game-area — a synchronous layout of the entire game, on every card landing
// and every hit. Profiled over a 45s match: 211ms of self time, all from the
// landing thump. Every shake class has its OWN keyframes, so adding a
// different one restarts nothing and needs no reflow; only re-adding the SAME
// class does, and that is done a frame later instead of by forcing layout.
//
// The real ui.js on shim-dom; offsetWidth reads on #game-area are counted.
// ============================================================
var __SIM_ROOT_OVERRIDE = '.';
load('./sim/shim-dom.js');
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

var _q = [];
window.requestAnimationFrame = function (fn) { _q.push(fn); return _q.length; };
this.requestAnimationFrame = window.requestAnimationFrame;
var _t = [];
var _realST = this.setTimeout;
this.setTimeout = function (fn) { _t.push(fn); return _t.length; };
function frame() { var q = _q; _q = []; q.forEach(function (f) { f(); }); }

Game.init();
UI._reducedMotion = function () { return false; };
var area = document.getElementById('game-area');
check('premise: the game area exists', !!area);
var reads = 0;
Object.defineProperty(area, 'offsetWidth', { get: function () { reads++; return 1000; }, configurable: true });

UI._shakeUntil = 0;
UI._screenShake('land-m');
check('a landing thump shakes', area.classList.contains('screen-shake-land-m'));
UI._shakeUntil = 0;
UI._screenShake('heavy');
check('a hit shakes, replacing the thump at once', area.classList.contains('screen-shake-heavy') && !area.classList.contains('screen-shake-land-m'));
check('…with no forced layout', reads === 0, 'offsetWidth reads=' + reads);

// The same class again: it must restart, a frame later, still without a reflow.
UI._shakeUntil = 0;
UI._screenShake('heavy');
check('re-shaking the same class takes it off first', !area.classList.contains('screen-shake-heavy'));
frame();
check('…and puts it back next frame (the animation restarts)', area.classList.contains('screen-shake-heavy'));
check('still no forced layout', reads === 0, 'offsetWidth reads=' + reads);

this.setTimeout = _realST;
print('shake-noreflow: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('shake-noreflow failed');
