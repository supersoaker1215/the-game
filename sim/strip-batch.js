// ============================================================
// THE LANE FORECAST STRIP MEASURES ALL LANES, THEN PINS ALL CELLS.
//
//   jsc sim/strip-batch.js
//
// alignLaneForecastStrip wrote a cell's position and then read the NEXT
// lane's rect, so every lane forced its own layout (6 per call in 1v1, 8 in
// 2v2) — ~174ms over a profiled 45s match, across its three call sites. The
// lane rects don't depend on the cells, so they are read in one batch first.
//
// The real ui.js on shim-dom; lane reads and cell writes are recorded.
// ============================================================
var __SIM_ROOT_OVERRIDE = '.';
load('./sim/shim-dom.js');
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

Game.init();
var log = [];
var board = document.getElementById('board') || (function () { var b = document.createElement('div'); b.id = 'board'; document.body.appendChild(b); return b; })();
while (board.firstChild) board.removeChild(board.firstChild);
var strip = document.getElementById('lane-forecast-strip') || (function () { var s = document.createElement('div'); s.id = 'lane-forecast-strip'; document.body.appendChild(s); return s; })();
while (strip.firstChild) strip.removeChild(strip.firstChild);
strip.style.display = '';
for (var i = 0; i < 6; i++) {
  var lane = document.createElement('div'); lane.className = 'lane';
  (function (k) { lane.getBoundingClientRect = function () { log.push('R'); return { left: 10 + k * 100, width: 90, top: 0, height: 300, right: 100 + k * 100, bottom: 300 }; }; })(i);
  board.appendChild(lane);
  var cell = document.createElement('div'); cell.className = 'lf-cell';
  (function (c) {
    var st = c.style, v = '';
    Object.defineProperty(st, 'left', { get: function () { return v; }, set: function (x) { if (x !== '') log.push('W'); v = x; }, configurable: true });
  })(cell);
  strip.appendChild(cell);
}
board.getBoundingClientRect = function () { return { left: 0, width: 600, top: 0, height: 300 }; };
strip.getBoundingClientRect = function () { return { left: 0, width: 600, top: 300, height: 24 }; };

UI._laneStripLastSize = null;
UI.alignLaneForecastStrip(true);
var seq = log.join('');
var cells = strip.querySelectorAll('.lf-cell');
check('every cell was pinned', (seq.match(/W/g) || []).length === 6, seq);
check('every lane is read before any cell is pinned (one layout, not one per lane)', /^R+W+$/.test(seq), seq);
check('a cell sits over its own lane', cells[3].style.left === '310px' && cells[3].style.width === '90px', cells[3].style.left + ' / ' + cells[3].style.width);

print('strip-batch: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('strip-batch failed');
