// ============================================================
// THE TRICK REVEAL FOLLOWS AI SPEED, AND A TAP SKIPS IT.
//
//   jsc sim/trick-pace.js
//
// Every trick reveal held for TRICK_NOTICE_MS (7s) whatever the AI-speed
// setting said, and the AI's trick loop waits on that queue — so on "fast" an
// AI turn with three tricks still took over 20s (seen in headless Chrome).
// Now the hold scales with the setting (normal unchanged), and tapping the
// reveal card takes it down early, which lets the queue — and the AI — move on.
//
// The real ui.js on shim-dom, timers held so the queue is observable.
// ============================================================
var __SIM_ROOT_OVERRIDE = '.';
load('./sim/shim-dom.js');

var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }
var _timers = [];
var _realST = this.setTimeout;
this.setTimeout = function (fn, ms) { _timers.push({ fn: fn, ms: ms || 0 }); return _timers.length; };
function flush() { var n = 0; while (_timers.length && n++ < 500) { var t = _timers.shift(); try { t.fn(); } catch (e) {} } }

Game.init();
Game.state.mode = { deck: 'classic', players: '1v1' };
UI._reducedMotion = function () { return false; };

check('premise: normal still holds the authored seven seconds', UI.TRICK_NOTICE_MS === 7000);
check('the hold is read through one method', typeof UI.trickNoticeMs === 'function');

var holds = {};
['fast', 'normal', 'slow'].forEach(function (sp) {
  UI.settings.aiSpeed = sp;
  holds[sp] = UI.trickNoticeMs ? UI.trickNoticeMs() : UI.TRICK_NOTICE_MS;
});
check('normal is unchanged', holds.normal === 7000, 'normal=' + holds.normal);
check('fast is at most half', holds.fast <= 3500, 'fast=' + holds.fast);
check('slow is longer than normal', holds.slow > 7000, 'slow=' + holds.slow);

// The queued reveal carries the scaled hold, and its dismissal timer uses it.
UI.settings.aiSpeed = 'fast';
UI._trickRevealQueue = []; UI._trickRevealActive = false; _timers = [];
UI.showTrickReveal('Mind Swap', 'Swap two cards', 3, false);
var wrap = document.getElementById('trick-reveal');
check('the reveal is up', !!wrap);
check('its dismissal is timed to the fast hold', _timers.some(function (t) { return t.ms === holds.fast; }),
      'timers=' + _timers.map(function (t) { return t.ms; }).join(','));

// Tap to skip: a second trick is queued; tapping the first brings the second up.
UI.showTrickReveal('Bacta Tank', 'Heal', 2, false);
var card = wrap && wrap.querySelector('.trick-reveal-card');
check('the reveal card is there to tap', !!card);
if (card) {
  var ev = { type: 'click', target: card, stopPropagation: function () {}, preventDefault: function () {} };
  if (card.click) card.click(); else if (card.dispatchEvent) card.dispatchEvent(ev);
}
check('a tap starts the exit at once', wrap && wrap.classList.contains('tr-exit'));
// Run only the short exit beat (240ms), not the 3.5s hold timers.
var exits = _timers.filter(function (t) { return t.ms === 240; }); _timers = _timers.filter(function (t) { return t.ms !== 240; });
exits.forEach(function (t) { t.fn(); });
var next = document.getElementById('trick-reveal');
check('…and the next reveal takes its place', !!next && next.querySelector('.trick-reveal-card') &&
      next.querySelector('.trick-reveal-card').getAttribute('data-reveal-name') === 'Bacta Tank');
// The skipped reveal's own hold timer must not end the NEXT one early.
var before = document.getElementById('trick-reveal');
_timers.filter(function (t) { return t.ms === holds.fast; }).slice(0, 1).forEach(function (t) { t.fn(); });
check("the skipped reveal's old timer leaves the next one alone", before && !before.classList.contains('tr-exit'));

check('the card takes taps (CSS)', /\.trick-reveal-card\s*\{[^}]*pointer-events:\s*auto/.test(read('style-06-cast-fx.css').replace(/\/\*[\s\S]*?\*\//g, '')));
var aiSrc = read('ai.js');
check("the AI's wait is capped from the same scaled hold", /UI\.trickNoticeMs\s*\?\s*UI\.trickNoticeMs\(\)/.test(aiSrc));

this.setTimeout = _realST;
print('trick-pace: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('trick-pace failed');
