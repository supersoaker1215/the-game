// ============================================================
// A LONG ENVIRONMENT NAME ENDS IN "…", NOT CUT FROM BOTH ENDS.
//
//   jsc sim/env-chip-ellipsis.js
//
// In a contested lane the centreline swaps its number for the environment's
// name (.lane-number-env). The pill is meant to ellipsize a long name at a
// narrow lane width — but it was `display: inline-flex` with centred content.
// Inside .lane-sep (itself flex) that blockifies to `flex`, and a flex
// container does not apply text-overflow to its own text: centred overflow
// spills out BOTH sides. Measured in headless Chrome at 390x844: "BOILER ROOM"
// rendered as "OILER ROO", no ellipsis — the B gone, a different word.
//
// A block box with centred text shrinks to fit the same way as a flex item and
// does take the ellipsis. Pins that.
// ============================================================
var CSS = (read('style-parts.txt').trim().split('\n').map(function (f) { return read(f); }).join('\n')).replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, ' '); });
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

var all = [], re = /([^{}]+)\{([^{}]*)\}/g, m;
while ((m = re.exec(CSS))) {
  if (m[1].split(',').some(function (s) { return s.trim() === '.lane-number.lane-number-env'; })) all.push(m[2]);
}
check('premise: the env pill rule exists', all.length > 0);
var decl = all.join(';');
check('premise: it is meant to ellipsize', /text-overflow:\s*ellipsis/.test(decl) && /overflow:\s*hidden/.test(decl) && /white-space:\s*nowrap/.test(decl), decl);
var disp = (decl.match(/display:\s*([a-z-]+)/g) || []).pop() || '';
check('premise: the lane separator is a flex container (its children are blockified)', /\.lane-sep\s*\{[^}]*display:\s*flex/.test(CSS));
check('the pill is NOT a flex box (flex ignores text-overflow on its own text)', disp && !/flex/.test(disp), disp);
check('…it is a block box', /display:\s*(block|inline-block)/.test(disp), disp);
check('…with its text centred', /text-align:\s*center/.test(decl), decl);
check('…and vertically centred: line-height = 18px height less a 1px border top and bottom', /height:\s*18px/.test(decl) && /line-height:\s*16px/.test(decl), decl);

print('env-chip-ellipsis: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('env-chip-ellipsis failed');
