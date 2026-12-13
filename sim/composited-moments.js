// ============================================================
// THE ROUND ECHO, THE BLOCK DEFLECT AND THE RESULT SCAN RUN ON THE COMPOSITOR.
//
//   jsc sim/composited-moments.js
//
// Three animations moved LAYOUT properties every frame:
//   roundEchoExpand    width/height 6px → 1200px, every round
//   blockDeflectExpand width/height 0 → 140px, every block
//   gameOverScan       top 0 → 100%, looping for as long as the result is up
// A layout property re-lays-out (and re-rasterizes) on every frame of the
// animation; transform and opacity are handed to the compositor. Each now
// animates only those two, from a box already at its final size.
// ============================================================
var CSS = (read('style-parts.txt').trim().split('\n').map(function (f) { return read(f); }).join('\n')).replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, ' '); });
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }
function keyframes(name) {
  var at = CSS.indexOf('@keyframes ' + name + ' ');
  if (at < 0) at = CSS.indexOf('@keyframes ' + name + '{');
  if (at < 0) return null;
  var i = CSS.indexOf('{', at) + 1, d = 1, j = i;
  while (d && j < CSS.length) { if (CSS[j] === '{') d++; else if (CSS[j] === '}') d--; j++; }
  return CSS.slice(i, j - 1);
}
function props(body) {
  var out = {}, re = /([\w-]+)\s*:/g, m;
  while ((m = re.exec(body))) out[m[1].toLowerCase()] = 1;
  return Object.keys(out);
}
['roundEchoExpand', 'blockDeflectExpand', 'gameOverScan'].forEach(function (k) {
  var b = keyframes(k);
  check(k + ' exists', !!b);
  if (!b) return;
  var p = props(b), bad = p.filter(function (x) { return x !== 'transform' && x !== 'opacity'; });
  check(k + ' animates only transform and opacity', bad.length === 0, 'also: ' + bad.join(', '));
});
check('the round echo ring is built at its final size',
      /\.round-echo-ring\s*\{[^}]*width:\s*1200px[^}]*height:\s*1200px/.test(CSS));
check('the deflect arc is built at its final size',
      /\.block-deflect-arc\s*\{[^}]*width:\s*140px[^}]*height:\s*140px/.test(CSS));
check('the result scan spans the title, so 100% of itself is the full sweep',
      /\.game-over-title::after\s*\{[^}]*height:\s*100%/.test(CSS));
print('composited-moments: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('composited-moments failed');
