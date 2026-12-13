// ============================================================
// THE TITLE SCREEN READS CLEANLY OVER ITS BACKDROP.
//
//   jsc sim/title-legible.js
//
// The PRESS START screen sits the "CARD LANE BATTLE" subtitle directly over
// the brightest part of the black-hole backdrop (the accretion disk). Under the
// white theme it is white text with a white glow: measured in headless Chrome
// at 1440x900, the letters vanished into the disk. A dark halo behind the
// letters (static text-shadow — no paint per frame) separates them from any
// backdrop without changing their colour.
//
// The build badge stays (it is the tap-to-hard-reload control), but at rest it
// is a quiet readout, not a debug tag in the corner of a showcase screen:
// dimmed until it is hovered or focused.
// ============================================================
var CSS = (read('style-parts.txt').trim().split('\n').map(function (f) { return read(f); }).join('\n')).replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, ' '); });
var HTML = read('index.html');
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

function rulesFor(sel) {
  var out = [], re = /([^{}]+)\{([^{}]*)\}/g, m;
  while ((m = re.exec(CSS))) {
    var sels = m[1].split(',').map(function (s) { return s.trim(); });
    if (sels.indexOf(sel) >= 0) out.push(m[2]);
  }
  return out;
}

check('premise: the title screen has a tagline', /class="mm-tagline"/.test(read('ui-menu.js')));
check('premise: the build badge is a tap-to-reload control', /id="clb-build-badge"[\s\S]{0,200}onclick=/.test(HTML));

var tag = rulesFor('#main-menu-overlay.ts-menulike .mm-tagline').join(';');
var shadow = (tag.match(/text-shadow:\s*([^;]+)/) || [])[1] || '';
check('the title-screen tagline has a text-shadow', !!shadow, tag);
check('…with a DARK halo (rgba(0,0,0,…)) to separate it from a bright backdrop', /rgba\(\s*0\s*,\s*0\s*,\s*0\s*,/.test(shadow), shadow);
check('…and it is static (no animation on the tagline)', !/animation\s*:/.test(tag), tag);

var rest = rulesFor('body.on-main-menu #clb-build-badge').join(';');
var op = parseFloat((rest.match(/opacity:\s*([\d.]+)/) || [])[1]);
check('the build badge rests dimmed on the menu', op > 0 && op <= 0.6, rest);
var hov = rulesFor('body.on-main-menu #clb-build-badge:hover').concat(rulesFor('body.on-main-menu #clb-build-badge:focus-visible')).join(';');
check('…and comes up to full on hover / focus', /opacity:\s*1\b/.test(hov), hov);
check('the badge still shows on the menu (not hidden)', /body\.on-main-menu #clb-build-badge\s*\{[^}]*display:\s*block/.test(CSS));

print('title-legible: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('title-legible failed');
