// ============================================================
// THE CARD GLOW PASS READS EVERYTHING, THEN WRITES EVERYTHING.
//
//   jsc sim/glow-batch.js
//
// _applyCardGlow runs after every render over every card. It read a card's
// computed style, wrote its container's inline style, then read the next card
// — and each read after a write forces the browser to recalculate style
// again. Profiled over a 45s match (headless Chrome, Normal tier):
// getPropertyValue inside this pass was 571ms of self time, the largest
// main-thread cost in the game. Batched, the browser recalculates once.
//
// The real ui.js on shim-dom; the order of reads and writes is recorded.
// ============================================================
var __SIM_ROOT_OVERRIDE = '.';
load('./sim/shim-dom.js');
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

Game.init();
var root = document.createElement('div');
document.body.appendChild(root);
var log = [];
var hosts = [];
for (var i = 0; i < 6; i++) {
  var slot = document.createElement('div');
  slot.className = 'card-slot player-slot';
  var card = document.createElement('div');
  card.className = 'card' + (i === 5 ? ' unplayable' : '');
  card.setAttribute('data-card-name', 'C' + i);
  card.style.setProperty('--portrait-frame-rgb', '10, 20, ' + (30 + i));
  card.style.setProperty('--card-w', '120px');
  card.style.setProperty('--vibe-delay', '-' + i + '00ms');
  slot.appendChild(card);
  root.appendChild(slot);
  hosts.push(slot);
  (function (h) {
    var sp = h.style.setProperty.bind(h.style), rp = h.style.removeProperty ? h.style.removeProperty.bind(h.style) : null;
    h.style.setProperty = function (k, v) { log.push('W'); return sp(k, v); };
    if (rp) h.style.removeProperty = function (k) { log.push('W'); return rp(k); };
  })(slot);
}
var realGCS = window.getComputedStyle;
window.getComputedStyle = this.getComputedStyle = function (el) { log.push('R'); return realGCS(el); };

UI._applyCardGlow();
var seq = log.join('');
check('every card was read', (seq.match(/R/g) || []).length >= 6, seq);
check('every host was written', (seq.match(/W/g) || []).length >= 6, seq);
check('all reads come before any write (one style recalc, not one per card)', /^R+W+$/.test(seq), seq);

// Same result as before: colour, radii, dimmed unplayable, vibe phase copied.
var h0 = hosts[0], h5 = hosts[5];
check('the host carries the frame colour', h0.style.getPropertyValue('--cg-rgb') === '10, 20, 30', h0.style.getPropertyValue('--cg-rgb'));
check('…and the glow class', h0.classList.contains('card-glow-host'));
check('radii scale with the card', h0.style.getPropertyValue('--cg-r2') === (120 * 0.08).toFixed(2) + 'px');
check('an unplayable card dims its halo', h5.style.getPropertyValue('--cg-a1') === '0.20');
check('the slot gets the vibe phase', h0.style.getPropertyValue('--vibe-delay') === '-000ms' || h0.style.getPropertyValue('--vibe-delay') === '-0' + '00ms', h0.style.getPropertyValue('--vibe-delay'));

// Idempotent: a second pass with nothing changed writes nothing.
log.length = 0;
UI._applyCardGlow();
check('an unchanged board writes nothing on the next pass', !/W/.test(log.join('')), log.join(''));

// MEMOIZED: with nothing that could change the colour, the next pass reads
// nothing at all — so it forces no style recalc.
log.length = 0;
UI._applyCardGlow();
check('an unchanged board is not re-read (no forced recalc)', !/R/.test(log.join('')), log.join(''));
// …but anything that can change the colour is re-read.
var c2 = hosts[2].firstChild;
c2.className = 'card enemy-card';
c2.style.setProperty('--portrait-frame-rgb', '200, 0, 0');
log.length = 0;
UI._applyCardGlow();
check('a card whose class changed is re-read', (log.join('').match(/R/g) || []).length === 1, log.join(''));
check('…and its halo takes the new colour', hosts[2].style.getPropertyValue('--cg-rgb') === '200, 0, 0', hosts[2].style.getPropertyValue('--cg-rgb'));
document.body.classList.add('board-v2');
log.length = 0;
UI._applyCardGlow();
check('a body-level change (theme, board style) re-reads every card', (log.join('').match(/R/g) || []).length === 6, log.join(''));
document.body.classList.remove('board-v2');
UI._applyCardGlow();
var ga = document.getElementById('game-area');
check('premise: the game area exists', !!ga);
if (ga) {
  ga.style.setProperty('--board-card-w', '150px');
  log.length = 0;
  UI._applyCardGlow();
  check('a board resize (new card width) re-reads every card', (log.join('').match(/R/g) || []).length === 6, log.join(''));
}

// REBUILT ELEMENTS HIT THE CACHE TOO. The board re-creates its card nodes on
// every render, so a memo stored ON the element missed for every board card
// and forced a full style recalc each time — 274ms of getPropertyValue in a
// profiled 45s match at the Full tier. The answer is a function of the key,
// not of the node.
if (ga) { ga.style.setProperty('--board-card-w', '150px'); }
UI._applyCardGlow();
hosts.forEach(function (h, i) {
  var old = h.firstChild, fresh = document.createElement('div');
  fresh.className = old.className;
  fresh.setAttribute('data-card-name', old.getAttribute('data-card-name'));
  fresh.style.cssText = old.style.cssText;
  h.removeChild(old); h.appendChild(fresh);
});
log.length = 0;
UI._applyCardGlow();
check('re-created card nodes with the same key are not re-read', !/R/.test(log.join('')), log.join(''));
// …but the card NAME is part of the key (styles may select on it).
var renamed = hosts[1].firstChild;
renamed.setAttribute('data-card-name', 'Someone Else');
log.length = 0;
UI._applyCardGlow();
check('a different card in the same slot is re-read', (log.join('').match(/R/g) || []).length === 1, log.join(''));
// …and so is WHERE it sits: same classes, different container.
var elsewhere = document.createElement('div'); elsewhere.id = 'some-modal';
var eslot = document.createElement('div'); eslot.className = hosts[0].className;
var ecard = document.createElement('div'); ecard.className = hosts[0].firstChild.className;
ecard.setAttribute('data-card-name', hosts[0].firstChild.getAttribute('data-card-name'));
ecard.style.cssText = hosts[0].firstChild.style.cssText;
eslot.appendChild(ecard); elsewhere.appendChild(eslot); document.body.appendChild(elsewhere);
log.length = 0;
UI._applyCardGlow();
check('the same card in a different container is read', (log.join('').match(/R/g) || []).length === 1, log.join(''));

window.getComputedStyle = this.getComputedStyle = realGCS;
print('glow-batch: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('glow-batch failed');
