// ============================================================
// THE RESULT PANEL IS READABLE ON A PHONE.
//
//   jsc sim/touch-result.js
//
// .game-over-content rests at opacity 0.22 and goes solid on :hover, so a
// desktop player can glance at the final board behind it. A touch screen has
// no hover: on a phone the Victory/Defeat panel — stats, Rematch, Main Menu —
// stayed at 22% for good, with the board and hand showing through it. Seen in
// headless Chrome at 390x844, five seconds after game over.
//
// Touch players already have the peek toggle (×) to see the board, so on a
// device without hover the panel rests solid. Pins the cascade.
// ============================================================
var CSS = (read('style-parts.txt').trim().split('\n').map(function (f) { return read(f); }).join('\n')).replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, ' '); });
var HTML = read('index.html');
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

check('premise: the panel rests translucent', /\.game-over-content \{[^}]*opacity:\s*0\.22/.test(CSS));
check('premise: it goes solid only on :hover', /\.game-over-content:hover[^{]*\{[^}]*opacity:\s*1/.test(CSS));
check('touch players have the peek toggle to see the board', /id="game-over-overlay"[\s\S]{0,600}class="peek-toggle"/.test(HTML));

// Find a (hover: none) block that sets the panel solid.
var re = /@media[^{]*\(hover:\s*none\)[^{]*\{([\s\S]*?)\n\}/g, m, solidOnTouch = false;
while ((m = re.exec(CSS))) {
  if (/\.game-over-content\s*\{[^}]*opacity:\s*1\b/.test(m[1])) solidOnTouch = true;
}
check('with no hover (touch), the result panel rests fully opaque', solidOnTouch);

// Keyboard players can't hover either: focus inside the panel makes it solid.
check('focus inside the panel makes it solid (keyboard)', /\.game-over-content:focus-within[^{]*\{[^}]*opacity:\s*1/.test(CSS) || /\.game-over-content:hover,\s*\.game-over-content:focus-within\s*\{[^}]*opacity:\s*1/.test(CSS));

print('touch-result: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('touch-result failed');
