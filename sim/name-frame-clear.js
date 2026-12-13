// ============================================================
// A CARD NAME KEEPS CLEAR OF THE FRAME YOU CAN SEE.
//
//   jsc sim/name-frame-clear.js
//
// fitCardNames keeps every name a CN_FIT_BREATH fraction in from "the card
// edge" — measured as the .card / .trick-card BOX. But the card is clip-pathed
// to a polygon a FIXED ~10px inside that box, and the painted frame
// (.cf-frame) is what the eye reads as the edge. On a desktop card (110px box,
// ~90px frame) the fraction still clears the frame; on a phone hand card
// (72px box, 52px frame) the reserve is almost all eaten by the clip, so the
// rule allowed a 51.8px name in a 52px frame. Measured in headless Chrome at
// 390x844: DOOMSDAY and JIN-WOO ran into both sides of the frame, BATARANG and
// BAT SIGNAL lost letters on trick tiles (2px clear).
//
// The fit now also caps the name at the visible frame less CN_FIT_EDGE_MIN on
// each side. On desktop the fraction is already the tighter limit, so nothing
// there moves.
//
// Real ui.js on shim-dom; layout reads are stubbed with the measured numbers.
// ============================================================
var __SIM_ROOT_OVERRIDE = '.';
load('./sim/shim-dom.js');
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }
Game.init();

function rect(w) { return function () { return { left: 0, top: 0, right: w, bottom: 20, width: w, height: 20, x: 0, y: 0 }; }; }
function build(boxW, frameW, inkW, cls) {
  var card = document.createElement('div'); card.className = cls || 'card hand-card';
  var portrait = document.createElement('div'); portrait.className = 'card-portrait';
  var ov = document.createElement('div'); ov.className = 'card-name-overlay';
  var t = document.createElement('span'); t.className = 'cn-text'; t.textContent = 'Doomsday';
  ov.appendChild(t); portrait.appendChild(ov); card.appendChild(portrait);
  if (frameW) { var fr = document.createElement('div'); fr.className = 'cf-frame'; fr.getBoundingClientRect = rect(frameW); card.appendChild(fr); }
  card.getBoundingClientRect = rect(boxW);
  t.getBoundingClientRect = rect(inkW);
  t._ink = inkW;
  var root = document.createElement('div'); root.appendChild(card); document.body.appendChild(root);
  return { root: root, t: t };
}
// Measurements the shim can't make: the plate is the overlay's content box;
// ink is the widest painted line. Both stubbed per element.
UI._cnPlateWidth = function (box) { return box._plate || 0; };
UI._cnInkWidth = function (el) { return el._ink || 0; };
function fitOf(t) { return parseFloat(t.style.getPropertyValue('--cn-fit')) || 1; }

check('premise: the breathing reserve is a fraction of the card box', typeof UI.CN_FIT_BREATH === 'number' && UI.CN_FIT_BREATH > 0);

// PHONE hand card: 72px box, 52px painted frame, 52px plate, name 50px.
var ph = build(72, 52, 50);
ph.t.parentElement._plate = 52;
UI.fitCardNames(ph.root);
var edge = UI.CN_FIT_EDGE_MIN;
check('there is a minimum clearance from the painted frame', typeof edge === 'number' && edge >= 3, String(edge));
var phFit = fitOf(ph.t);
check('a phone card name that would touch the frame shrinks', phFit < 1, 'fit ' + phFit);
check('…to inside the frame less the clearance on each side', 50 * phFit <= 52 - 2 * (edge || 4) + 0.5, (50 * phFit).toFixed(1) + 'px of ' + (52 - 2 * (edge || 4)));

// PHONE trick tile: 58px box, 46px frame, name 42px.
var tr = build(58, 46, 42, 'trick-card');
tr.t.parentElement._plate = 42;
UI.fitCardNames(tr.root);
check('a trick tile name keeps clear of its frame too', 42 * fitOf(tr.t) <= 46 - 2 * (edge || 4) + 0.5, (42 * fitOf(tr.t)).toFixed(1));

// DESKTOP hand card: 110px box, 90px frame, name 75px. The fraction already
// allows 79.2px and the frame cap would allow 82: the fraction is tighter,
// so the name is left exactly as it was.
var dk = build(110, 90, 75);
dk.t.parentElement._plate = 94;
UI.fitCardNames(dk.root);
check('a desktop name inside both limits is untouched', fitOf(dk.t) === 1, 'fit ' + fitOf(dk.t));

// No painted frame (an older surface): the fraction alone, as before.
var nf = build(72, 0, 50);
nf.t.parentElement._plate = 60;
UI.fitCardNames(nf.root);
check('without a .cf-frame the card-box fraction alone applies (unchanged)', fitOf(nf.t) === 1, 'fit ' + fitOf(nf.t));

// ---- THE TRAY TRICK'S SPACING HAS TO SHRINK WITH IT ----------------------
// The tray trick name INHERITS letter-spacing: 0.13em from the overlay, and an
// inherited em is a computed PX value — 1.69px, fixed, while --cn-fit scales the
// font. At the 0.62 floor "ASSIMILATE" still measured 55px in a 38px space
// (17px of it was spacing). Declared ON the text, the same 0.13em scales.
var CSS = (read('style-parts.txt').trim().split('\n').map(function (f) { return read(f); }).join('\n')).replace(/\/\*[\s\S]*?\*\//g, function (c) { return c.replace(/[^\n]/g, ' '); });
check('premise: the overlay sets the name spacing in em', /\.card-portrait \.card-name-overlay\s*\{[^}]*letter-spacing:\s*0\.13em/.test(CSS));
check('the in-match tray trick name declares its own em letter-spacing (scales with --cn-fit)',
      /\.trick-cards \.trick-card \.card-name-overlay \.cn-text\s*\{[^}]*letter-spacing:\s*0\.13em/.test(CSS));
// A single word still too wide at the floor cannot wrap at a space; it
// hyphenates (the page is lang="en") instead of losing its tail.
check('premise: the page declares its language (hyphenation needs it)', /<html[^>]*lang="en"/.test(read('index.html')));
check('a name pinned at the floor may hyphenate a single long word', /\.cn-text\.cn-wrap\s*\{[^}]*hyphens:\s*auto/.test(CSS));

// Hyphenation needs a dictionary the browser may not have (headless Chromium
// on Linux has none), so a pinned single word also tightens its tracking to
// the trick-draft house value and may break anywhere as the last resort: a
// complete word over two lines beats a clipped one.
check('a pinned name may break anywhere as a last resort', /\.cn-text\.cn-wrap\s*\{[^}]*overflow-wrap:\s*anywhere/.test(CSS));
check('…and a pinned tray trick name tightens its tracking (beats the 0.13em tray rule)',
      /\.trick-cards \.trick-card \.card-name-overlay \.cn-text\.cn-wrap\s*\{[^}]*letter-spacing:\s*0\.02em/.test(CSS));

// ---- …AND CLEAR OF THE CUT CORNER ------------------------------------------
// The frame's bottom-right corner is cut at a fixed 10.56px diagonal. On a
// phone's 46px trick frame the last line of the name reached 2.6-4px from the
// right edge and sat 1.2px off the bottom: 4 + 1.2 < 10.56, so the corner
// sliced its last letter (SIGNAL, KRYPTONITE, EQUATION). On desktop the same
// line sits 14px in, clear. On phones the tray trick name is lifted.
var phoneBlocks = [], pre = /@container\s*\(max-width:\s*520px\)/g, pm;
while ((pm = pre.exec(CSS))) {
  var i0 = CSS.indexOf('{', pm.index), d = 0, j0 = i0;
  for (; j0 < CSS.length; j0++) { if (CSS[j0] === '{') d++; else if (CSS[j0] === '}') { if (--d === 0) break; } }
  phoneBlocks.push(CSS.slice(i0 + 1, j0));
}
var lift = phoneBlocks.map(function (b) { return (b.match(/\.trick-cards \.trick-card \.card-name-overlay\s*\{([^}]*)\}/) || [])[1] || ''; }).join(';');
var pb = parseFloat((lift.match(/padding-bottom:\s*(\d+)px/) || [])[1]);
check('on a phone the tray trick name is lifted clear of the cut corner (>= 12px off the bottom)', pb >= 12, lift);

print('name-frame-clear: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('name-frame-clear failed');
