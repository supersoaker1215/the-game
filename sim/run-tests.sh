#!/bin/bash
# CI-ready golden/snapshot test runner. Runs every headless regression
# suite and fails (exit 1) if ANY case fails or a suite crashes, so it
# can gate a build alongside sim/run-fuzz.sh.
#
#   sim/snapshots.js — pins Game.predictCombatGlobal (combat-math forecast)
#   sim/golden.js    — pins actual engine resolution of the trickiest
#                      status/keyword rules (Immunity/Unresistible,
#                      forced-freeze, canEffectLand gate, Revive)
#   sim/test.js      — mechanic-level unit suite (if present)
#
# Usage:  sim/run-tests.sh
JSC="/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"
cd "$(dirname "$0")/.." || exit 2
if [ ! -x "$JSC" ]; then echo "jsc not found at $JSC"; exit 2; fi

FAIL=0
run_suite() {
  local file="$1"
  [ -f "$file" ] || { echo "· skip $file (not present)"; return; }
  local out
  out="$("$JSC" "$file" 2>&1)"
  # Print the suite's summary line + any failure block.
  echo "$out" | grep -E "passed,|Failures:|^  - " | tail -40
  # A suite is bad if it reports a non-zero failed count, throws, or
  # emits a syntax/runtime error line.
  if echo "$out" | grep -qE "[1-9][0-9]* failed|Exception|SyntaxError|TypeError|ReferenceError|threw:"; then
    echo "  ❌ $file FAILED"
    # SAY WHY. The filter above prints only "passed," / "Failures:" / "  - "
    # lines, so a suite that reports `0 failed` and still trips this — because
    # an error TOKEN appeared anywhere in its output, including a console.error
    # the engine deliberately swallowed — printed a bare ❌ with nothing to act
    # on. That happened twice, and the second time it was mistaken for a real
    # failure and then for noise, which is the worst of both. Echo the lines
    # that actually tripped it.
    if ! echo "$out" | grep -qE "[1-9][0-9]* failed"; then
      echo "     (suite reported 0 failed — tripped by an error token in its output:)"
      echo "$out" | grep -nE "Exception|SyntaxError|TypeError|ReferenceError|threw:" | head -5 | sed 's/^/     /'
    fi
    FAIL=1
  else
    echo "  ✅ $file"
  fi
}

echo "=== snapshots.js (predictor goldens) ==="
run_suite sim/snapshots.js
echo ""
echo "=== golden.js (resolution goldens) ==="
run_suite sim/golden.js
echo ""
echo "=== test.js (mechanic units) ==="
run_suite sim/test.js

echo ""
echo "=== mpwire.js (MP wire budget + broadcast coalescing) ==="
run_suite sim/mpwire.js

echo "=== neverskip.js (a human's turn is only ended by that human) ==="
run_suite sim/neverskip.js

echo ""
echo "=== revive-and-record.js (revive resets once-per-life; dossier says HOW) ==="
run_suite sim/revive-and-record.js

echo ""
echo "=== before-tricks.js (Start of Tricks recurs unless the card says once) ==="
run_suite sim/before-tricks.js

echo ""
echo "=== prompt-clock.js (every 2v2 prompt slot has a timeout) ==="
run_suite sim/prompt-clock.js

echo ""
echo "=== jump-seat2v2.js (a human's jump stays theirs while a bot teammate drives) ==="
run_suite sim/jump-seat2v2.js

echo ""
echo "=== ai-drive-wait2v2.js (a bot waiting on someone else is not cut short) ==="
run_suite sim/ai-drive-wait2v2.js

echo ""
echo "=== pile-resurrect2v2.js (a drawn card never goes back in the 2v2 deck) ==="
run_suite sim/pile-resurrect2v2.js

echo ""
echo "=== hand-empower.js (an empower needs a body to land on) ==="
run_suite sim/hand-empower.js

echo ""
echo "=== local-2v2.js (a local 2v2 is still a 2v2) ==="
run_suite sim/local-2v2.js

echo ""
echo "=== lategame-growth.js (a round-16 match is the same game as a round-5 one) ==="
run_suite sim/lategame-growth.js

echo ""
echo "=== moder-lane-lock.js (one answer to which lanes are placeable) ==="
run_suite sim/moder-lane-lock.js

echo ""
echo "=== ai-targeting.js (the bot's target picks) ==="
run_suite sim/ai-targeting.js

echo ""
echo "=== absorbed-hit.js (a shield stops the damage, not the swing) ==="
run_suite sim/absorbed-hit.js

echo ""
echo "=== seat-scope.js (your cards, not your team's) ==="
run_suite sim/seat-scope.js
echo ""
echo "=== log-secrecy.js (what you drew is yours) ==="
run_suite sim/log-secrecy.js

echo ""
echo "=== card-tube.js (the frame's neon stack is reachable, not dead code) ==="
run_suite sim/card-tube.js

echo ""
echo "=== css-parse.js (the stylesheet says what it looks like it says) ==="
run_suite sim/css-parse.js

echo ""
echo "=== lane-slot-fit.js (a board card sits centred in its own lane) ==="
run_suite sim/lane-slot-fit.js

echo ""
echo "=== visual-system.js (controls keep the type system; elevation is a ramp) ==="
run_suite sim/visual-system.js

# ---- ART TIERS: every card exists in every tier, and no tier is a copy ------
# Two shipped bugs this would have caught. (1) Enclosure and T-Rex had no
# art-md/art-sm entry at all, so on any phone a cost-2 environment and the
# dinosaur it spawns both drew as an empty black box -- permanently, because the
# failure fallback retried the same missing directory and memoised the result.
# Desktop was fine, so local testing never showed it. (2) Pinhead was
# byte-identical in all three tiers: a phone board tile decoded 2.84MB for a
# 141x185 slot, more image memory than the other eleven tiles combined.
# Deliberately sh + md5 rather than python3: the vendor-pin note further down
# records python3 being absent making a check SILENTLY pass, and the whole point
# of this one is noticing an absence.
echo ""
echo "=== art tiers (every card in every tier; no tier is a byte-copy) ==="
_art_fail=0
_ART=audio/cards/art
if [ ! -d "$_ART" ]; then
  echo "  ❌ art tiers: $_ART not found"; _art_fail=1
else
  # art-sm legitimately has no card-back: ui.js serves that from art-md on
  # mobile and art/ on desktop, never from art-sm.
  for _tier in art-md art-sm; do
    _missing=$(comm -23 \
      "$(ls "$_ART" | sed 's/\.[^.]*$//' | sort > /tmp/_art_a; echo /tmp/_art_a)" \
      "$(ls "audio/cards/$_tier" | sed 's/\.[^.]*$//' | sort > /tmp/_art_b; echo /tmp/_art_b)" \
      | { [ "$_tier" = art-sm ] && grep -v '^card-back$' || cat; })
    if [ -n "$_missing" ]; then
      echo "  ❌ $_tier is missing: $(echo "$_missing" | tr '\n' ' ')"
      echo "     a phone renders these as a blank portrait, permanently"
      _art_fail=1
    else
      echo "  ok  $_tier covers every card in $_ART"
    fi
  done
  # A stem whose bytes are identical across tiers was copied, not resized.
  _copies=""
  for _f in audio/cards/art-sm/*; do
    _stem=$(basename "$_f"); _big="$_ART/$_stem"
    [ -f "$_big" ] || continue
    if [ "$(md5 -q "$_f" 2>/dev/null || md5sum "$_f" | cut -d' ' -f1)" = \
         "$(md5 -q "$_big" 2>/dev/null || md5sum "$_big" | cut -d' ' -f1)" ]; then
      _copies="$_copies $_stem"
    fi
  done
  if [ -n "$_copies" ]; then
    echo "  ❌ art-sm is a byte-identical copy of art/ for:$_copies"
    echo "     the resize script skipped these; a phone decodes the full master"
    _art_fail=1
  else
    echo "  ok  no art-sm file is a byte-copy of its master"
  fi
fi
[ "$_art_fail" = 0 ] || FAIL=1
rm -f /tmp/_art_a /tmp/_art_b

echo "=== gfx-budget.js (nothing repaints every frame at the Normal tier) ==="
run_suite sim/gfx-budget.js

echo "=== ui-render.js (the real ui.js, executed against a real DOM) ==="
run_suite sim/ui-render.js

# ---- CACHE STAMP -------------------------------------------------------
# Did the LAST COMMIT ship with its ?v= and CACHE_VERSION in step?
#
# Checked against HEAD, not the working tree, and that is the whole point: a
# working-tree check would be red from the first keystroke of every edit until
# you committed, which is how a gate stops meaning anything. This asks the only
# question that is actionable — "is what I already pushed correct?" — and the
# pre-commit hook (tools/pre-commit.sample) keeps the answer yes without anyone
# remembering to.
#
# It is here as well as in the hook because the hook is per-clone and opt-in,
# while this script is what everybody runs.
echo "=== cache-stamp (the ?v= HEAD shipped match the files HEAD shipped) ==="
# A PIPELINE'S EXIT STATUS IS ITS LAST COMMAND'S. `git archive | tar` therefore
# reported TAR's success and hid a failing git archive completely, and the else
# branch then called that a skip — so "could not check" and "checked, fine" were
# the same outcome. Each half is run and tested separately.
_cs_tmp="$(mktemp -d)"
_cs_tar="$_cs_tmp/HEAD.tar"
_cs_ok=1
git archive HEAD > "$_cs_tar" 2>/dev/null || _cs_ok=0
if [ "$_cs_ok" = "1" ]; then tar -x -f "$_cs_tar" -C "$_cs_tmp" 2>/dev/null || _cs_ok=0; fi
if [ "$_cs_ok" = "1" ] && [ -f "$_cs_tmp/tools/stamp-cache.js" ]; then
  _cs_out="$( cd "$_cs_tmp" && "$JSC" tools/stamp-cache.js -- --check 2>&1 )"
  if [ $? -eq 0 ]; then
    echo "$_cs_out" | grep -E "versioned assets|✅"
    echo "  ✅ cache stamp"
  else
    echo "$_cs_out" | grep -E "STALE|❌" | head -8
    echo "     Fix with: jsc tools/stamp-cache.js   (then commit)"
    echo "  ❌ cache stamp FAILED"
    FAIL=1
  fi
elif [ "$_cs_ok" = "1" ] && ! git cat-file -e HEAD:tools/stamp-cache.js 2>/dev/null; then
  # Genuinely not committed yet — the only honest skip.
  echo "· skip (tools/stamp-cache.js is not in HEAD yet)"
else
  # It IS in HEAD and we still could not check it. That is a broken gate, and a
  # broken gate must not report success.
  echo "  could not extract HEAD to verify the cache stamp (git archive / tar failed)"
  echo "  ❌ cache stamp COULD NOT RUN"
  FAIL=1
fi
rm -rf "$_cs_tmp"
echo ""

# ---- VENDOR PIN --------------------------------------------------------
# peerjs.min.js is 93KB of third-party code committed straight into the repo,
# and it is the ENTIRE multiplayer transport — nothing in sim/ exercises it, so
# a change to it would first show up as a multiplayer bug nobody can place.
# tools/vendor.json records what it is meant to be; this checks that it still is.
echo "=== vendor pin (committed third-party files are what they claim) ==="
# READ IT WITH THE INTERPRETER THIS SCRIPT ALREADY REQUIRES. This parsed the
# pin with three python3 calls, in a script that otherwise needs only sh + jsc —
# so on a machine without python3 every variable came back empty, control fell
# to "skip (pin incomplete)", and the check whose whole job is noticing a
# swapped multiplayer transport reported nothing while the run still ended
# green. jsc is already mandatory here and parses JSON natively.
if [ -f tools/vendor.json ]; then
  _vp_json=$("$JSC" -e 'var v=JSON.parse(read("tools/vendor.json")).peerjs; print(v.file+"\n"+v.sha256+"\n"+v.version);' 2>/dev/null)
  _vp_file=$(echo "$_vp_json" | sed -n 1p)
  _vp_want=$(echo "$_vp_json" | sed -n 2p)
  _vp_ver=$(echo  "$_vp_json" | sed -n 3p)
  if [ -n "$_vp_want" ] && [ -f "$_vp_file" ]; then
    _vp_got=$(shasum -a 256 "$_vp_file" | cut -d' ' -f1)
    if [ "$_vp_got" = "$_vp_want" ]; then
      echo "  peerjs $_vp_ver — sha256 matches"
      echo "  ✅ vendor pin"
    else
      echo "  $_vp_file does NOT match the pin in tools/vendor.json"
      echo "    recorded $_vp_want"
      echo "    on disk  $_vp_got"
      echo "  If this was a deliberate upgrade, update tools/vendor.json — and test"
      echo "  a real two-client game first; no suite here covers the transport."
      echo "  ❌ vendor pin FAILED"
      FAIL=1
    fi
  else
    # A pin that cannot be read is not a pin that passed.
    echo "  tools/vendor.json could not be read, or $_vp_file is missing"
    echo "  ❌ vendor pin COULD NOT RUN"
    FAIL=1
  fi
elif [ -f peerjs.min.js ]; then
  # Vendored code present with no pin to check it against is the ungoverned
  # state the pin exists to end, not a clean skip.
  echo "  peerjs.min.js is here but tools/vendor.json is not — nothing pins it"
  echo "  ❌ vendor pin MISSING"
  FAIL=1
else
  echo "· skip (nothing vendored)"
fi

echo ""
echo "=== bat-lock.js (a locked card does not look like an expensive one) ==="
run_suite sim/bat-lock.js

echo ""
echo "=== menu-fits.js (the main menu fits on one screen) ==="
run_suite sim/menu-fits.js

echo ""
echo "=== mp-screens.js (multiplayer set-up + lobby, to spec) ==="
run_suite sim/mp-screens.js

echo ""
echo "=== draft-screen.js (the draft's six changes) ==="
run_suite sim/draft-screen.js

echo ""
echo "=== event-rail.js (one rail, every event type) ==="
run_suite sim/event-rail.js

echo ""
echo "=== cog-ladder.js (which Cog spawns is a function of turn) ==="
run_suite sim/cog-ladder.js

echo ""
echo "=== event-slot.js (one event, three rounds, no overlap) ==="
run_suite sim/event-slot.js

echo ""
echo "=== seat-purse.js (a seat's purse is never negative) ==="
run_suite sim/seat-purse.js

echo "=== max-health-floor.js (maxHealth is capacity, never 0) ==="
run_suite sim/max-health-floor.js

echo "=== art-accent.js (a card's border comes from its own art) ==="
run_suite sim/art-accent.js

echo "=== fx-director.js (effects paced by track and beat; one voice cue owns the channel) ==="
run_suite sim/fx-director.js

echo "=== wire-deadpile.js (dead piles sent once and slim mid-match — the late-game online lag) ==="
run_suite sim/wire-deadpile.js

echo "=== sw-prune.js (the offline asset cache keeps one copy of each file) ==="
run_suite sim/sw-prune.js

echo "=== phone-hand.js (phone hand: full row, cards fill slots, honest chrome width, player block at the bottom) ==="
run_suite sim/phone-hand.js

echo "=== drag-smooth.js (drag ghost: one frame step, compositor translate, eased tilt) ==="
run_suite sim/drag-smooth.js

echo "=== fx-probe-idle.js (frame-rate probe sleeps outside a match) ==="
run_suite sim/fx-probe-idle.js

echo "=== idle-loops.js (repainting idle loops paused at Normal / where invisible) ==="
run_suite sim/idle-loops.js
echo "=== status-oneshots.js (status cards still lunge/flash/knock back — loops yield to one-shots) ==="
run_suite sim/status-oneshots.js

echo ""
echo "=== apocalypse-summon.js (Apocalypse raises a random 1-4 cost card) ==="
run_suite sim/apocalypse-summon.js

echo ""
echo "=== darkseid-purge.js (the purge re-checks lanes between prompts) ==="
run_suite sim/darkseid-purge.js

echo ""
echo "=== reveal-fit.js (a trick reveal never covers an open decision) ==="
run_suite sim/reveal-fit.js

echo ""
echo "=== ai-fly.js (the opponent's played card flies in like yours) ==="
run_suite sim/ai-fly.js
echo "=== env-reveal.js (the location reveal outlives the render after it) ==="
run_suite sim/env-reveal.js
echo "=== reduced-motion-calm.js (reduced motion shortens information, never deletes it) ==="
run_suite sim/reduced-motion-calm.js

echo "=== sjw-ai.js (the AI sees Sung Jin-Woo at his real X/X) ==="
run_suite sim/sjw-ai.js

echo "=== trade-impact.js (lunge + flash together; every vibe yields to one-shots) ==="
run_suite sim/trade-impact.js

echo "=== kill-float.js (the killing blow shows its number) ==="
run_suite sim/kill-float.js
echo "=== stat-pop.js (every board stat change pops: hurt cards, boosted ATK, re-render mid-pop) ==="
run_suite sim/stat-pop.js

echo "=== land-thump.js (card touchdown: cost-tiered micro-shake, lane flash, ring at landing, wind-up in flight) ==="
run_suite sim/land-thump.js
echo "=== drag-land.js (a dragged card lands where it was dropped) ==="
run_suite sim/drag-land.js

echo "=== overdrive-callout.js (Overdrive is seen, not just logged) ==="
run_suite sim/overdrive-callout.js

echo "=== round-banner-rm.js (ROUND N still shows under reduced motion) ==="
run_suite sim/round-banner-rm.js

echo "=== phase-banner-fast.js (the turn banner is Snap-fast) ==="
run_suite sim/phase-banner-fast.js

echo "=== trade-sequence.js (each lunge lands on its hit; death comes last) ==="
run_suite sim/trade-sequence.js

echo "=== draft-trick-hover.js (draft tricks never magnify on hover) ==="
run_suite sim/draft-trick-hover.js

echo "=== inspect-no-magnify.js (the inspect card never grows on hover) ==="
run_suite sim/inspect-no-magnify.js

echo "=== floating-bars.js (no full-width rules across the board) ==="
run_suite sim/floating-bars.js

echo "=== menu-video.js (title + menu share one looping video) ==="
run_suite sim/menu-video.js

echo "=== menu-score.js (the menu plays the generative score, not card tracks) ==="
run_suite sim/menu-score.js

echo "=== menu-scene.js (random backdrop each visit, names along the bottom) ==="
run_suite sim/menu-scene.js

echo "=== move-styles.js (per-card move animations + Catwoman energy theft) ==="
run_suite sim/move-styles.js

echo "=== touch-result.js (the Victory/Defeat panel is readable on a phone) ==="
run_suite sim/touch-result.js

echo "=== gameover-quiet.js (no announcement pops over the result panel) ==="
run_suite sim/gameover-quiet.js

echo "=== trick-pace.js (trick reveals follow AI speed; a tap skips one) ==="
run_suite sim/trick-pace.js

echo "=== pass-screen.js (the hand-off screen: one renderer, safe names, neon kit) ==="
run_suite sim/pass-screen.js

echo "=== glow-batch.js (card glow: reads batched before writes, cached by key across re-renders) ==="
run_suite sim/glow-batch.js

echo "=== shake-noreflow.js (a screen shake never forces a whole-game layout) ==="
run_suite sim/shake-noreflow.js

echo "=== strip-batch.js (forecast strip measures all lanes, then pins all cells) ==="
run_suite sim/strip-batch.js

echo "=== composited-moments.js (round echo, block deflect, result scan: transform/opacity only) ==="
run_suite sim/composited-moments.js

echo "=== idle-ring.js (the AI-thinking ring only spins while the AI is thinking) ==="
run_suite sim/idle-ring.js
echo "=== title-legible.js (title subtitle legible over the art; build badge quiet at rest) ==="
run_suite sim/title-legible.js
echo "=== phone-hud-clear.js (phone top bar: log button clear of the round pill; round 40px buttons; pill fits its counters) ==="
run_suite sim/phone-hud-clear.js
echo "=== env-chip-ellipsis.js (a long environment name on the centreline ends in an ellipsis) ==="
run_suite sim/env-chip-ellipsis.js
echo "=== name-frame-clear.js (card and trick names keep clear of the painted frame and its cut corner) ==="
run_suite sim/name-frame-clear.js

echo "=== dissolve-owner.js (a death never throws; kill flash credits the right side) ==="
run_suite sim/dissolve-owner.js

echo "=== habitat-pair.js (a two-room event never splits its pair) ==="
run_suite sim/habitat-pair.js

echo "=== impact-layer.js (heavy hits: hit-stop, contact flash, camera kick) ==="
run_suite sim/impact-layer.js

echo "=== css-parts.js (the stylesheet is ordered parts, loaded in order) ==="
run_suite sim/css-parts.js

echo "=== sjw-x-display.js (Sung Jin-Woo prints X until he has an X) ==="
run_suite sim/sjw-x-display.js

echo "=== draft-phone.js (phone draft one screen; desktop rail + rarity glow) ==="
run_suite sim/draft-phone.js

echo "=== no-page-zoom.js (the page never zooms on phones) ==="
run_suite sim/no-page-zoom.js

echo "=== sung-jin-woo.js (X-cost X/X, shadows bound to their master, odds-based revive) ==="
run_suite sim/sung-jin-woo.js

echo ""
echo "=== forecast-batch.js (hover forecast measures first, builds second) ==="
run_suite sim/forecast-batch.js
echo ""
echo "=== portrait-refresh.js (a crop edit reaches the cached art node) ==="
run_suite sim/portrait-refresh.js
echo ""
echo "=== gutter-stack.js (everything right of the board is one stack) ==="
run_suite sim/gutter-stack.js

echo "=== attack-cue.js (a registered sound has to be reachable) ==="
run_suite sim/attack-cue.js

echo "=== viewport-fit.js (the layout re-solves on every device) ==="
run_suite sim/viewport-fit.js

# ---- AUDITS -----------------------------------------------------------------
# These nine sweep the whole card set for a class of fault rather than asserting
# named cases, and they used to print their findings and exit 0 — so they only
# ever spoke when somebody ran them by hand, and nothing failed if they had
# something to say. The sfx.playEffect relay gap sat in fxrelay2v2's output,
# correct and unread, until a sound went missing and sent someone looking.
#
# Each now ends with one machine-readable line — `AUDIT <name>: N findings` —
# which is the same variable its own human-readable summary prints. A non-zero
# count fails the build. Verified both ways: every one reports its forced count
# when its counter is bumped, and fxrelay2v2 reports the real historical 1 when
# run against the commit before the playEffect fix.
run_audit() {
  local file="$1"
  [ -f "$file" ] || { echo "· skip $file (not present)"; return; }
  local out
  # AUDIT_SEED=<n> replays a whole CI run of the seeded audits locally.
  out="$("$JSC" "$file" ${AUDIT_SEED:+-- --seed "$AUDIT_SEED"} 2>&1)"
  echo "$out" | grep -E "^AUDIT " | tail -1
  if echo "$out" | grep -qE "^AUDIT [^:]*: [1-9]"; then
    echo "  ❌ $file — findings (run it directly for the detail)"
    echo "$out" | grep -vE "^\[SEED\]|^\[WARN\]|^\[REPLAY\]|^\[AUDIT-SEED\]" | tail -12 | sed 's/^/     /'
    # The seeded audits name their master seed and one replay command per
    # failing scenario (sim/audit-seed.js); a random-seed failure is only
    # useful if the log says how to get it back.
    echo "$out" | grep -E "^\[AUDIT-SEED\]|^\[REPLAY\]" | sed 's/^/     /'
    FAIL=1
  elif ! echo "$out" | grep -qE "^AUDIT "; then
    echo "  ❌ $file — no verdict line (it threw before finishing?)"
    echo "$out" | tail -6 | sed 's/^/     /'
    FAIL=1
  else
    echo "  ✅ $file"
  fi
}

echo "=== audits (whole-set sweeps; each fails the build on any finding) ==="
run_audit sim/fx-cannot-break-abilities.js
run_audit sim/invisible-cards.js
run_audit sim/silentsim-ui-leak.js
run_audit sim/repro-zombie.js
run_audit sim/ownership2v2.js
run_audit sim/parity2v2.js
run_audit sim/aiStall2v2.js
run_audit sim/fxrelay2v2.js
run_audit sim/audit2v2.js
run_audit sim/lane-centreline.js

echo ""
echo "=== pointer-cost.js (no <body> custom-prop write on every mousemove) ==="
run_suite sim/pointer-cost.js

echo ""
echo "=== deno lint (shipped JS — config in deno.json) ==="
# Catches the bug classes no unit test looks for: a duplicate object key that
# silently drops an entry (a stale 'Winter Soldier' sound row hid this way),
# redeclarations, unreachable code. Zero findings is the bar; an intentional
# exception carries a `// deno-lint-ignore <rule>` with its reason.
if command -v deno >/dev/null 2>&1; then
  if deno lint >/tmp/clb-lint.out 2>&1; then
    echo "  ✅ $(tail -1 /tmp/clb-lint.out)"
  else
    cat /tmp/clb-lint.out | tail -40
    echo "  ❌ deno lint FAILED"
    FAIL=1
  fi
else
  echo "  (deno not installed — lint skipped)"
fi

echo ""
if [ "$FAIL" -ne 0 ]; then
  echo "❌ TESTS FAILED — see suites above."
  exit 1
fi
echo "✅ ALL GOLDEN/SNAPSHOT SUITES PASSED."
