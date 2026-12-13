// ============================================================
// ON A PHONE, THE BATTLE-LOG BUTTON DOES NOT SIT ON THE HUD PILL.
//
//   jsc sim/phone-hud-clear.js
//
// The top-bar cluster (log · ? · settings) is laid out from one anchor,
// --hudc-left, that reserves room for THREE buttons. On a phone the ? button
// is removed (rules live in Settings → Help), but the reservation was not: the
// log button stayed at slot 0 — measured in headless Chrome at 390x844 at
// x 250..286, squarely over "TRICKS 27" in the round pill (x 70..318), with an
// empty hole where ? used to be.
//
// On phones the log button takes the free top-left corner instead, mirroring
// the gear in the top-right; the pill stays centred between them.
// ============================================================
var CSS = (read('style-parts.txt').trim().split('\n').map(function (f) { return read(f); }).join('\n')).replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, ' '); });
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

// Blocks of a given at-rule, with their offset in the cascade.
function blocks(atRe) {
  var out = [], m, re = new RegExp(atRe.source, 'g');
  while ((m = re.exec(CSS))) {
    var i = CSS.indexOf('{', m.index), depth = 0, j = i;
    for (; j < CSS.length; j++) { if (CSS[j] === '{') depth++; else if (CSS[j] === '}') { if (--depth === 0) break; } }
    out.push({ at: m.index, body: CSS.slice(i + 1, j) });
  }
  return out;
}
var phone = blocks(/@container\s*\(max-width:\s*520px\)/);
check('premise: phone container blocks exist', phone.length > 0);
check('premise: on a phone the ? button is removed', phone.some(function (b) { return /\.cheat-help-toggle\s*\{[^}]*display:\s*none/.test(b.body); }));
var anchor = CSS.search(/--hudc-left:\s*calc\(100vw/);
check('premise: the narrow-window anchor reserves the cluster from the right', anchor > 0);

// The base placement: body.in-match .log-drawer-toggle { … left: var(--hudc-left) }
var base = CSS.search(/body\.in-match \.log-drawer-toggle\s*\{[^}]*left:\s*var\(--hudc-left\)/);
check('premise: the log button is placed at the cluster anchor', base > 0);

var moved = phone.filter(function (b) {
  var m = b.body.match(/body\.in-match \.log-drawer-toggle\s*\{([^}]*)\}/);
  return m && /left:/.test(m[1]) && !/--hudc-left/.test(m[1]) && b.at > base;
});
check('on a phone the log button gets its own left (not the 3-button anchor), later in the cascade than the base rule', moved.length > 0);
if (moved.length) {
  var decl = moved[0].body.match(/body\.in-match \.log-drawer-toggle\s*\{([^}]*)\}/)[1];
  var px = decl.match(/left:\s*(?:max\()?\s*(\d+)px/);
  check('…in the top-left corner (a small inset, under the pill\'s left edge)', px && +px[1] <= 16, decl);
  check('…respecting the notch (safe-area inset)', /safe-area-inset-left/.test(decl), decl);
}

// ROUND, NOT OVAL. The phone baseline `button, .btn { min-height: 40px }`
// outranks a 36px height (min-height wins over height), so the three round
// buttons rendered 36x40 — visibly oval. The cluster pins its own min-height.
check('premise: phones set a 40px minimum height on buttons', phone.some(function (b) { return /button, \.btn \{[^}]*min-height:\s*40px/.test(b.body); }));
var cluster = CSS.match(/body\.in-match \.log-drawer-toggle,\s*body\.in-match \.cheat-help-toggle,\s*body\.in-match \.settings-cog\s*\{([^}]*)\}/);
check('the round HUD buttons pin min-height to their own size (circles on a phone, not 36x40 ovals)',
      !!cluster && /min-height:\s*var\(--hudc-size\)/.test(cluster[1]), cluster && cluster[1]);

// …and a 36px circle is under the 44px touch minimum. An invisible ring
// (::after, inset -4px) gives each a 44px hit area without changing the look.
var ring = CSS.match(/body\.in-match \.log-drawer-toggle::after,\s*body\.in-match \.cheat-help-toggle::after,\s*body\.in-match \.settings-cog::after\s*\{([^}]*)\}/);
check('the round HUD buttons have a 44px invisible hit ring', !!ring && /content:\s*''/.test(ring[1]) && /inset:\s*-4px/.test(ring[1]) && /position:\s*absolute/.test(ring[1]), ring && ring[1]);

// The gear's hover sweep (.tron-fx) needs overflow:hidden, which clips that
// ring, so on a phone the circles themselves are 40px.
check('on a phone the log and gear are 40px circles', phone.some(function (b) {
  return /body\.in-match \.log-drawer-toggle,\s*body\.in-match \.settings-cog\s*\{[^}]*--hudc-size:\s*40px/.test(b.body); }));

// THE PILL FITS ITS COUNTERS. The phone rule tightened the pill (gap 6px,
// padding 10px) so ROUND · DECK · TRICKS fits beside the buttons, but a later
// global `.hud-pill-main { gap: 14px; padding: 6px 18px }` overrode it: at a
// 360px phone the content measured 273px in a 264px pill and the TRICKS box
// hung out past its right edge. The phone values must win the cascade.
var wide = CSS.search(/\.hud-pill-main\s*\{\s*gap:\s*14px/);
check('premise: a global rule widens the pill (gap 14px)', wide > 0);
check('a phone rule LATER in the cascade tightens the pill gap to <= 8px', phone.some(function (b) {
  var m = b.body.match(/\.hud-pill-main\s*\{([^}]*)\}/g) || [];
  return b.at > wide && m.some(function (r) { var g = r.match(/gap:\s*(\d+)px/); return g && +g[1] <= 8 && /padding-inline:\s*\d+px/.test(r); });
}));

print('phone-hud-clear: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('phone-hud-clear failed');
