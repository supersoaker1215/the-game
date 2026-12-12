// ============================================================
// THE HAND-OFF SCREEN: one renderer, safe names, the game's own look.
//
//   jsc sim/pass-screen.js
//
// Local 2v2 and 1v1 hotseat hand the device over with a pass screen. It was
// three copies of the same markup with an emoji lock and a flat button —
// the only screen in the match not in the neon kit — and it put the typed
// player name into innerHTML raw. A seat named "You" read "You's Turn".
//
// The real ui.js / ui-2v2.js on shim-dom.
// ============================================================
var __SIM_ROOT_OVERRIDE = '.';
load('./sim/shim-dom.js');
var pass = 0, fails = [];
function check(name, cond, detail) { if (cond) pass++; else fails.push(name + (detail ? ' — ' + detail : '')); }

Game.init();
check('one shared renderer', typeof UI._passPanelHtml === 'function');

// ---- 1v1 hotseat ----
Game.state.pendingHotseatPass = { name: '<img src=x onerror=alert(1)>' };
UI._renderHotseatPass(Game.state);
var ov = document.getElementById('hotseat-pass-overlay');
check('the hotseat cover is built', !!ov);
var _nm = ov && ov.querySelector('.twov2-pass-name');
check('a typed name is text, not markup', ov && !ov.querySelector('img') && _nm && _nm.textContent.indexOf('<img') >= 0, _nm && _nm.textContent);
check('the lock is drawn, not an emoji', ov && !!ov.querySelector('svg.twov2-pass-lock') && ov.innerHTML.indexOf('🔒') < 0);
check('the button still confirms the pass', ov && /Game\.confirmHotseatPass\(\)/.test(ov.innerHTML));
UI._removeHotseatPass();

Game.state.pendingHotseatPass = { name: 'You' };
UI._renderHotseatPass(Game.state);
ov = document.getElementById('hotseat-pass-overlay');
var nm = ov && ov.querySelector('.twov2-pass-name');
check('"You" reads "Your Turn"', nm && nm.textContent.trim() === 'Your Turn', nm && nm.textContent);
UI._removeHotseatPass();

// ---- 2v2 pass ----
Game.start2v2Match({ names: { p1: 'Ana', p2: 'Bo', p3: 'Cy', p4: 'Di' } });
var tt = Game.state.twoVTwo;
var el = document.createElement('div');
UI._render2v2Pass(el, Game.state, tt);
var panel = el.querySelector('.twov2-pass-panel');
var who = Game._2v2ActivePlayer();
var teamA = who && tt.players[who].team === 'A';
check('the 2v2 pass panel is built', !!panel);
check('it carries its team colour as one variable', panel && /--pass-rgb:\s*(79,\s*195,\s*247|244,\s*67,\s*54)/.test(panel.getAttribute('style') || ''), panel && panel.getAttribute('style'));
check('…the right team', panel && (teamA ? /79,\s*195,\s*247/ : /244,\s*67,\s*54/).test(panel.getAttribute('style') || ''));
check('the 2v2 lock is drawn too', !!el.querySelector('svg.twov2-pass-lock'));
check('and confirms the 2v2 pass', /Game\.confirm2v2Pass\(\)/.test(el.innerHTML));

// ---- the look (CSS) ----
var CSS = read('style-06-cast-fx.css').replace(/\/\*[\s\S]*?\*\//g, '');
check('the panel glows in its team colour', /\.twov2-pass-panel\s*\{[^}]*--pc:\s*var\(--pass-rgb[^}]*box-shadow:[^;]*rgba\(var\(--pc\)/.test(CSS));
check('the name is set in the display face', /\.twov2-pass-name\s*\{[^}]*font-family:\s*var\(--font-display\)/.test(CSS));
var anims = CSS.match(/\.twov2-pass-[a-z-]+[^{]*\{[^}]*animation:[^;]*;/g) || [];
check('its entrance is one-shot (nothing loops on this screen)', anims.length > 0 && !anims.some(function (a) { return /infinite/.test(a); }), anims.join(' | '));

print('pass-screen: ' + pass + ' passed, ' + fails.length + ' failed');
fails.forEach(function (x) { print('  FAIL  ' + x); });
if (fails.length) throw new Error('pass-screen failed');
