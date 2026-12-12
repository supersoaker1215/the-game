// ============================================================
// THE AI-THINKING RING ONLY SPINS WHILE THE AI IS THINKING.
//
//   jsc sim/idle-ring.js
//
// sim/gfx-budget.js exempts aiThinkingRing as "bounded to that wait", but the
// CSS never bounded it: the circle's stroke-dashoffset loop (under a glow
// filter) ran for the whole match, hidden at opacity 0 on the player's turn —
// a style recalc every frame for something nobody could see. Found by
// profiling an idle player turn in headless Chrome: the only running
// animation besides a threat pulse. The loop now runs only under
// body.ai-thinking, which is exactly when the ring is shown.
// ============================================================
var CSS = (read('style-parts.txt').trim().split('\n').map(function (f) { return read(f); }).join('\n')).replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, ' '); });
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }
var rules = [], re = /([^{}]+)\{([^{}]*aiThinkingRing[^{}]*)\}/g, m;
while ((m = re.exec(CSS))) { if (!/^\s*@keyframes/.test(m[1]) && /animation/.test(m[2])) rules.push(m[1].trim()); }
check('the ring still spins (somewhere)', rules.length > 0);
check('every rule that runs it is scoped to body.ai-thinking', rules.length > 0 && rules.every(function (s) { return /body\.ai-thinking/.test(s); }), rules.join(' | '));
check('the ring is shown under the same class', /body\.ai-thinking \.ai-thinking-ring\s*\{[^}]*opacity:\s*1/.test(CSS));
print('idle-ring: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('idle-ring failed');
