// 23 Dec 2026 (Adam's date rulings). end_lines = the end of a life in words, per tradition (Isa: Raised / Died*): the year in dod only
// places him on a line and is never printed. OLD_SLUGS = joined cards: a link to the old id opens the kept card.
window.personEndText = function(p){ return (p && Array.isArray(p.end_lines)) ? p.end_lines.map(function(l){ return l.label + ' ' + l.text; }).join('; ') : ''; };
window.OLD_SLUGS = { F2027:'F1078', F1080:'F0779', F1759:'F0281', F1762:'F0209', F1764:'F0722', F1777:'F0269', F1780:'F0383', F1751:'F0316', F1753:'F0271', F1807:'F1068' };
(function(){
'use strict';

var TABS_ROW1 = ['TIMELINE','RELATIONS','FOLLOW','STUDY','BOOKS','ERAS','EVENTS','YEAR'];
var TABS_ROW2 = ['THINK','MAP','TALK','ONE','MONASTIC','EXPLAIN','START'];
// USUL (internal id FINANCE) removed from the tab rows (Adam, 2026-08-05):
// it is a separate commercial prototype with its own page — usul.html.
// VIEW_REGISTRY/FILTER_SPECS entries stay so nothing else breaks.
var ALL_TABS = TABS_ROW1.concat(TABS_ROW2);

// DEEP-AUDIT FIX (2026-08-07): a REAL global setView. Every view's inline
// cross-jumps call setView('<view>'); until now only console-log stubs
// existed (installed by whichever view loaded first), so ALL those jumps
// were silent no-ops — ONE's "View in RELATIONS/BOOKS/EVENTS", THINK's book
// links, BOOKS' author/tafsir jumps, EVENTS/MAP tafsir links, etc.
// setActiveTab handles gating, history and mounting. Views' own
// "if(typeof window.setView !== 'function')" guards now keep their stubs off.
window.setView = function(v){
  var name = String(v || '').toUpperCase();
  if(name === 'STUDYROOM') name = 'STUDY';
  if(ALL_TABS.indexOf(name) === -1) return;
  setActiveTab(name);
};

var _tabFocused = false;
var state = {
  tier: 'visitor',
  activeTab: 'TIMELINE',
  animating: false,
  audioPlaying: false,
  speed: '1x'
};

// ---------- View navigation history ----------
var NAV_MAX = 100;
var navHistory = { back: [], forward: [] };
var _gaSeq = 0;     // browser-history sequence counter
var _gaCurrent = 0; // ga of the state currently shown
var _pendingRestore = null;

// ── Scroll memory (generic, every view) ─────────────────────────────────────
// Each view scrolls inside its own box (START #st-reader, EXPLAIN .ex-body,
// TIMELINE #rowsScroll + #infoScroll, ONE #one-main ...). We record EVERY
// scrolled box inside zoneC, keyed by id (or tag.class + index), and put them
// back after the view has drawn again. Views do not need to know about it.
function _navScrollKey(el, idx){
  if(el.id) return '#' + el.id;
  var cls = (el.className && typeof el.className === 'string') ? el.className.trim().split(/\s+/).slice(0,2).join('.') : '';
  return el.tagName.toLowerCase() + (cls ? '.' + cls : '') + '@' + idx;
}
function _navCaptureScrolls(){
  // Every box that can scroll — including ones at the top (0), so a view that
  // jumps somewhere on its own while reopening is put back to the top too.
  // Index counting matches _navFindByKey (all elements with that tag+classes).
  var out = [];
  var zc = document.getElementById('zoneC');
  if(!zc) return out;
  if(zc.scrollHeight > zc.clientHeight + 1) out.push({ key: '#zoneC', top: zc.scrollTop });
  var all = zc.querySelectorAll('*');
  var seen = {};
  for(var i = 0; i < all.length; i++){
    var el = all[i];
    var base = null;
    if(!el.id){
      var cls = (typeof el.className === 'string' && el.className.trim()) ? '.' + el.className.trim().split(/\s+/).slice(0,2).join('.') : '';
      base = el.tagName.toLowerCase() + cls;
      seen[base] = (seen[base] || 0) + 1;
    }
    if(el.scrollHeight > el.clientHeight + 1 && el.clientHeight > 40){
      var oy = getComputedStyle(el).overflowY;
      if(oy === 'auto' || oy === 'scroll'){
        out.push({ key: el.id ? ('#' + el.id) : (base + '@' + (seen[base] - 1)), top: el.scrollTop });
      }
    }
  }
  return out;
}
function _navFindByKey(key){
  if(key.charAt(0) === '#' && key.indexOf('@') < 0) return document.getElementById(key.slice(1));
  var at = key.lastIndexOf('@');
  var sel = key.slice(0, at), idx = parseInt(key.slice(at + 1), 10) || 0;
  var zc = document.getElementById('zoneC');
  if(!zc) return null;
  var tag = sel.split('.')[0];
  var classes = sel.split('.').slice(1);
  var cands = zc.querySelectorAll(tag);
  var n = 0;
  for(var i = 0; i < cands.length; i++){
    var el = cands[i];
    var ok = true;
    for(var c = 0; c < classes.length; c++){ if(!el.classList.contains(classes[c])){ ok = false; break; } }
    if(!ok) continue;
    if(n === idx) return el;
    n++;
  }
  return null;
}
// Views draw asynchronously (data loads, two-frame renders), so one attempt is
// never enough. Keep re-applying for a few seconds until each box has content
// tall enough to hold the saved position.
var _navInputSeq = 0;   // bumps on any real user input (incl. wheel/touch scroll)
['wheel','touchmove','pointerdown','keydown'].forEach(function(ev){
  document.addEventListener(ev, function(e){ if(e.isTrusted || window.__navTestInput) _navInputSeq++; }, true);
});
window._navInputSeq = function(){ return _navInputSeq; };
function _navRestoreScrolls(list){
  if(!list || !list.length) return;
  // Re-apply for ~6 s: views redraw late and some scroll themselves (e.g. to
  // a figure's row) while reopening. Stop the moment the user touches anything.
  var seq0 = _navInputSeq;
  var delays = [0, 120, 300, 600, 1000, 1500, 2200, 3000, 4000, 5500];
  delays.forEach(function(d){
    setTimeout(function(){
      if(_navInputSeq !== seq0) return;
      list.forEach(function(it){
        var el = _navFindByKey(it.key);
        if(!el) return;
        var target = Math.min(it.top, Math.max(0, el.scrollHeight - el.clientHeight));
        if(el.scrollHeight - el.clientHeight >= it.top - 2 || d >= 3000){
          if(Math.abs(el.scrollTop - target) > 1) el.scrollTop = target;
        }
      });
    }, d);
  });
}

// Wait until cond() is true, then run fn(). Used by views' restoreState.
window._navWhen = function(cond, fn, maxMs){
  var t0 = Date.now(), lim = maxMs || 5000;
  (function tick(){
    var ok = false;
    try { ok = !!cond(); } catch(e){}
    if(ok){ try { fn(); } catch(e){ console.warn('[nav] restore step failed', e); } return; }
    if(Date.now() - t0 > lim) return;
    setTimeout(tick, 100);
  })();
};

// The address the app believes it is showing. The browser changes
// location.hash BEFORE popstate fires, so inside Back/Forward handling
// location.hash already belongs to the destination. Every hash write goes
// through _navSetHash / setActiveTab / navBack / navForward, which keep this.
var _navCurHash = '';
window._navLog = [];
function _navTrace(m){ try { window._navLog.push(Date.now() % 100000 + ' ' + m); if(window._navLog.length > 60) window._navLog.shift(); } catch(e){} }
function _captureCurrent(){
  var vs = null;
  try {
    if(_activeViewApi && typeof _activeViewApi.captureState === 'function'){
      vs = _activeViewApi.captureState();
    }
  } catch(e){}
  var rdr = null;
  try {
    if(window.FocusReader && window.FocusReader.isOpen() && typeof window.FocusReader.state === 'function'){
      rdr = window.FocusReader.state();   // { tab, scroll }
    }
  } catch(e){}
  return {
    tab: state.activeTab,
    hash: _navCurHash || location.hash || '',
    scrolls: _navCaptureScrolls(),
    viewState: vs,
    reader: rdr
  };
}
// READ mode: Back/Forward leave the reader first (its content is moved out of
// the view while open). The entry being restored says whether to reopen it.
function _navCloseReader(){
  try {
    if(window.FocusReader){
      if(typeof window.FocusReader.cancelReopen === 'function') window.FocusReader.cancelReopen();
      if(window.FocusReader.isOpen()) window.FocusReader.close();
    }
  } catch(e){}
}

// Views write the address through here, never through history.replaceState(null, ...)
// or location.hash = ... directly. Both of those erase the step number (ga) on
// the current browser entry; a later Back then reads it as step 0 and unwinds
// the whole trail to TIMELINE.
window._navSetHash = function(h){
  if(!h) return;
  if(h.charAt(0) !== '#') h = '#' + h;
  _navCurHash = h;
  try { history.replaceState({ga:_gaCurrent}, '', h); }
  catch(e){ try { location.replace(h); } catch(e2){} }
};

function _updateNavButtons(){
  var b = document.getElementById('zdBack');
  var f = document.getElementById('zdForward');
  if(b) b.disabled = navHistory.back.length === 0;
  if(f) f.disabled = navHistory.forward.length === 0;
}

function navBack(){
  if(navHistory.back.length === 0) return;
  window._navRestoring = true;   // no view may record a step while we move
  if(window._navRestoreT) clearTimeout(window._navRestoreT);
  window._navRestoreT = setTimeout(function(){ window._navRestoring = false; }, 6000);
  _navBlocked = true;
  navHistory.forward.push(_captureCurrent());
  if(navHistory.forward.length > NAV_MAX) navHistory.forward.shift();
  _navCloseReader();
  var entry = navHistory.back.pop();
  _navTrace('back -> ' + entry.tab + ' ' + entry.hash);
  if(entry.hash){
    _navCurHash = entry.hash;
    try { history.replaceState({ga:_gaCurrent}, '', entry.hash); } catch(e){ location.hash = entry.hash; }
  }
  setActiveTab(entry.tab, { skipHistory: true, restoreData: entry });
}

function navForward(){
  if(navHistory.forward.length === 0) return;
  window._navRestoring = true;
  if(window._navRestoreT) clearTimeout(window._navRestoreT);
  window._navRestoreT = setTimeout(function(){ window._navRestoring = false; }, 6000);
  _navBlocked = true;
  navHistory.back.push(_captureCurrent());
  if(navHistory.back.length > NAV_MAX) navHistory.back.shift();
  _navCloseReader();
  var entry = navHistory.forward.pop();
  _navTrace('fwd -> ' + entry.tab + ' ' + entry.hash);
  if(entry.hash){
    _navCurHash = entry.hash;
    try { history.replaceState({ga:_gaCurrent}, '', entry.hash); } catch(e){ location.hash = entry.hash; }
  }
  setActiveTab(entry.tab, { skipHistory: true, restoreData: entry });
}

// Record "where I am now" as a step. Called by views before an in-view move
// (new surah, new tafsir, new figure, new concept) and before cross-view jumps.
// Guards:
//  - BLOCKED from the moment a view opens, or Back/Forward starts, until the
//    user next presses a key / mouse / finger. Anything a view changes on its
//    own while opening or restoring is not a user step. (Replaces the old
//    fixed 2.5 s / 6 s timers, which also swallowed real clicks made quickly.)
//  - never twice within 600 ms (a jump often calls this and then clicks a tab).
//  - typing in a search box is ONE step, not one per letter.
var _navLastCaptureAt = 0;
var _navMountedAt = 0;
var _navBlocked = false;
var _navLastKeyAt = 0, _navLastStepWasTyping = false;
window._navRestoring = false;
// Snapshot of the screen taken at the instant of every user press/tap/key,
// BEFORE the app reacts to it. If that press leads to a step, this is what the
// step saves — exactly what the user was looking at, including filters, picks
// and scroll that are not steps themselves.
var _navPre = null;
function _navTakePre(e){
  try {
    if(!_activeViewApi) return;
    var now = Date.now();
    if(e.type === 'keydown' && _navPre && now - _navPre.at < 400) return;   // typing: don't rescan per letter
    if(e.target && e.target.closest && e.target.closest('#zoneD, #fr-bottom')) return; // Back/Forward bar
    _navPre = { at: now, entry: _captureCurrent() };
  } catch(err){ _navPre = null; }
}
function _navUserInput(e){
  if(!e || !(e.isTrusted || window.__navTestInput)) return;
  if(!_navBlocked && !window._navRestoring) _navTakePre(e);
  else _navPre = null;
  _navBlocked = false;
  window._navRestoring = false;
  if(e.type === 'keydown'){
    var t = e.target;
    if(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) _navLastKeyAt = Date.now();
  }
}
['pointerdown','mousedown','touchstart','keydown'].forEach(function(ev){
  document.addEventListener(ev, _navUserInput, true);
});
window._navIsBlocked = function(){ return _navBlocked; };
window._navDebug = function(){ return { back: navHistory.back, forward: navHistory.forward, ga: _gaCurrent, blocked: _navBlocked, restoring: window._navRestoring }; };   // test/diagnostics only
window._navCaptureCurrent = function(prevViewState){
  try {
    if(_navBlocked || window._navRestoring) return;
    var now = Date.now();
    if(now - _navLastCaptureAt < 600) return;
    var typing = (now - _navLastKeyAt) < 1500;
    if(typing && _navLastStepWasTyping) return;   // still the same search
    _navLastStepWasTyping = typing;
    var entry;
    if(_navPre && now - _navPre.at < 10000 && _navPre.entry.tab === state.activeTab){
      entry = _navPre.entry;            // the screen as it was when the user pressed
    } else {
      entry = _captureCurrent();
      // Views that detect a change at draw time have already changed their
      // state; they pass the snapshot taken at the previous draw.
      if(prevViewState) entry.viewState = prevViewState;
    }
    _navPre = null;
    navHistory.back.push(entry);
    if(navHistory.back.length > NAV_MAX) navHistory.back.shift();
    navHistory.forward = [];
    _gaCurrent = _gaCurrent + 1; _gaSeq = _gaCurrent;
    _navTrace('step ' + _gaSeq + ' from ' + state.activeTab + ' ' + _navCurHash);
    try { history.pushState({ga:_gaSeq}, '', _navCurHash || location.hash || ''); } catch(e){}
    _navLastCaptureAt = now;
    _updateNavButtons();
  } catch(e){}
};

// ── Shared "VIEW IN TIMELINE" exit ─────────────────────────────────────────
// One implementation for every view. Lifted verbatim from follow.js's
// _fwGoTimeline, which is the version verified to work: focusPersonInTimeline
// switches to TIMELINE but leaves the INFORMATION card on the PREVIOUS figure,
// whereas jumpTo actually opens the figure's card. jumpTo is therefore preferred
// and focusPersonInTimeline is kept only as the fallback.
// Views must route their timeline exits through this — do not fork a second copy.
function _gaTlClickTab(labels){
  var c = document.querySelectorAll('#tabRow1 button, #tabRow1 a, #tabRow2 button, #tabRow2 a');
  for(var i=0;i<c.length;i++){
    var el = c[i];
    var txt = (el.textContent||'').trim().toUpperCase();
    var dv  = (el.getAttribute('data-view')||'').toUpperCase();
    var dt  = (el.getAttribute('data-tab')||'').toUpperCase();
    if(labels.indexOf(txt)>=0 || labels.indexOf(dv)>=0 || labels.indexOf(dt)>=0){ el.click(); return true; }
  }
  return false;
}
function _gaTlNorm(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9]/g,''); }

// A view's own label for a figure doesn't always match core's `famous`
// character-for-character ("Abd al-Qadir al-Jazairi" vs "Abd al-Qadir al-Jaza'iri"),
// and TIMELINE matches on `famous` exactly — an unresolved name lands on the wrong
// figure. Resolve against real PEOPLE entries and accept ONLY an unambiguous hit;
// anything ambiguous passes through untouched. Nothing is invented or guessed.
window._gaResolveFigureName = function(name){
  var people = window.PEOPLE || [];
  if(!name || !people.length) return name;
  for(var i=0;i<people.length;i++){ if(people[i] && people[i].famous === name) return name; }
  var n = _gaTlNorm(name), hits = [];
  for(var j=0;j<people.length;j++){
    if(people[j] && _gaTlNorm(people[j].famous) === n){ hits.push(people[j].famous); if(hits.length>1) break; }
  }
  return hits.length === 1 ? hits[0] : name;
};

// name → switch to TIMELINE and open THAT figure's card. Polls until timeline.js
// has mounted and exposed its real jumpTo (other views install short stubs under
// the same names, so toString length is what tells the real one from a stub).
window._gaGoTimeline = function(name, ev){
  if(ev && ev.stopPropagation) ev.stopPropagation();
  if(!name) return;
  try { if(window._navCaptureCurrent) window._navCaptureCurrent(); } catch(e){}
  if(!_gaTlClickTab(['TIMELINE'])){
    try { if(typeof window.setActiveTab === 'function') window.setActiveTab('TIMELINE'); } catch(e){}
  }
  var tries = 0;
  var iv = setInterval(function(){
    tries++;
    var fn = (typeof window.jumpTo === 'function' && window.jumpTo.toString().length > 60)
      ? window.jumpTo : window.focusPersonInTimeline;
    // 12 Nov 2026: other views also fill window.PEOPLE, so wait for TIMELINE's own
    // ready flag; otherwise the jump ran too early and the card fell back to Adam.
    if(typeof fn === 'function' && fn.toString().length > 60 && (window.PEOPLE||[]).length && window._tlReady === true){
      try { fn(window._gaResolveFigureName(name)); } catch(e){}
      clearInterval(iv); return;
    }
    if(tries > 250){ clearInterval(iv); console.warn('[shell] TIMELINE not ready for', name); }
  }, 80);
};

// ── Shared "FOLLOW their life" exit (A14) ──────────────────────────────────
// FOLLOW is lazy-loaded, but ONE / TIMELINE / YEAR need to (a) know which
// figures HAVE a journey before FOLLOW is ever mounted, so they can decide
// whether to render the button at all, and (b) hand a figure to FOLLOW from a
// cold start. Both live here because shell.js is the only always-loaded file.
//
// index.json carries only {file, name} — the F-code slug lives INSIDE each
// journey file, so the slug -> file lookup has to come from the journey data
// itself. That is exactly what follow.js already builds in _fwExposeCache();
// this preload mirrors it for the pre-FOLLOW case and reuses FOLLOW's cache
// whenever FOLLOW has already populated it. FOLLOW's own loading is untouched.
window._journeyFigures    = window._journeyFigures    || null;  // Set of slugs
window._journeySlugToFile = window._journeySlugToFile || null;  // slug -> filename
var _gaJourneyPreload = null;

// Build slug -> file from a {file: journeyData} cache. Index order decides ties:
// 7 slugs have TWO journey files each, and last-wins is the rule _fwExposeCache
// already uses for _getJourneyLocation, so MAP and FOLLOW stay consistent.
function _gaBuildJourneyMaps(index, byFile){
  var slugToFile = {}, figures = new Set();
  (index || []).forEach(function(item){
    var d = byFile[item.file];
    if(d && d.slug){ slugToFile[d.slug] = item.file; figures.add(d.slug); }
  });
  window._journeySlugToFile = slugToFile;
  window._journeyFigures = figures;
  return figures;
}

window._preloadJourneyIndex = function(){
  if(window._journeyFigures && typeof window._journeyFigures.size !== 'undefined'){
    return Promise.resolve(window._journeyFigures);
  }
  if(_gaJourneyPreload) return _gaJourneyPreload;
  var url = function(p){ return (typeof window.dataUrl === 'function') ? window.dataUrl(p) : p; };
  _gaJourneyPreload = fetch(url('data/islamic/journeys/index.json'))
    .then(function(r){ return r.json(); })
    .then(function(index){
      // FOLLOW already loaded everything — reuse it rather than refetching.
      var cache = window._journeyCache;
      if(cache && Object.keys(cache).length >= index.length){
        return _gaBuildJourneyMaps(index, cache);
      }
      return Promise.all(index.map(function(item){
        return fetch(url('data/islamic/journeys/' + item.file))
          .then(function(r){ return r.json(); })
          .catch(function(){ return null; });
      })).then(function(all){
        var byFile = {};
        index.forEach(function(item, i){ if(all[i]) byFile[item.file] = all[i]; });
        var figures = _gaBuildJourneyMaps(index, byFile);
        console.log('[shell] journey index ready:', figures.size, 'figures with a journey');
        return figures;
      });
    })
    .catch(function(e){
      // Fail soft: an empty Set means "no follow buttons", never a broken view.
      console.warn('[shell] journey index unavailable', e);
      window._journeyFigures = window._journeyFigures || new Set();
      window._journeySlugToFile = window._journeySlugToFile || {};
      return window._journeyFigures;
    });
  return _gaJourneyPreload;
};

// Does this figure have a journey? Callers use this to decide whether to render
// a follow affordance at all — no dead clicks.
window._hasJourney = function(slug){
  return !!(slug && window._journeyFigures && window._journeyFigures.has
            && window._journeyFigures.has(slug));
};

// Public entry point used by ONE (x2), TIMELINE and YEAR. Works whether or not
// FOLLOW has been mounted yet: park the figure, switch to FOLLOW, and let
// follow.js apply it (on mount, or immediately when already mounted).
window._followShowFigure = function(slugOrName, ev){
  if(ev && ev.stopPropagation) ev.stopPropagation();
  if(!slugOrName) return;
  try { if(window._navCaptureCurrent) window._navCaptureCurrent(); } catch(e){}
  window._fwPendingFigure = slugOrName;
  if(!_gaTlClickTab(['FOLLOW'])){
    try { if(typeof window.setActiveTab === 'function') window.setActiveTab('FOLLOW'); } catch(e){}
  }
  var tries = 0;
  var iv = setInterval(function(){
    tries++;
    if(typeof window._fwApplyPendingFigure === 'function'){
      try { window._fwApplyPendingFigure(); } catch(e){}
      clearInterval(iv); return;
    }
    if(tries > 60){ clearInterval(iv); console.warn('[shell] FOLLOW not ready for', slugOrName); }
  }, 80);
};

window.userTier = 'visitor';
window.userRole = 'user';

// Two-field tier model per CV21:
//   tier: 'visitor' | 'tester' | 'subscriber'   (auth.js also surfaces 'free' as alias for tester)
//   role: 'user'    | 'contributor' | 'admin'
// SHARE/SNAPSHOT/FEEDBACK unlock at tier !== 'visitor'.
// Suggest Correction unlocks at role === 'contributor' or 'admin'.
var TIER_RANK = { visitor:0, tester:1, free:1, subscriber:2 };
var ROLE_RANK = { user:0, contributor:1, admin:2 };
var _displayName = '';

function setUserTier(tier){
  if(!(tier in TIER_RANK)) tier = 'visitor';
  state.tier = tier;
  window.userTier = tier;
  _renderUserPill();
  _refreshToolsLocks();
}
function setUserRole(role){
  if(!(role in ROLE_RANK)) role = 'user';
  window.userRole = role;
  _renderUserPill();
  _refreshToolsLocks();
}
function setUserDisplayName(name){
  _displayName = name ? String(name) : '';
  _renderUserPill();
}

function _renderUserPill(){
  var pill = document.getElementById('userPill');
  if(!pill) return;
  var tier = state.tier || 'visitor';
  var role = window.userRole || 'user';
  var dn = _displayName || 'Signed in';
  var I = window.GoldArkI18n;
  if(tier === 'visitor'){
    pill.textContent = (I && I.tt) ? I.tt('Visitor') : 'VISITOR';
    pill.setAttribute('data-i18n', 'Visitor');
  } else {
    pill.removeAttribute('data-i18n');
    if(tier === 'subscriber'){
      pill.textContent = dn + ' · SCHOLAR';
    } else if(tier === 'tester' || tier === 'free'){
      if(role === 'contributor' || role === 'admin'){
        pill.textContent = dn + ' · ' + role.toUpperCase();
      } else {
        pill.textContent = dn + ' · TESTER';
      }
    } else {
      pill.textContent = dn;
    }
  }
}

function _refreshToolsLocks(){
  var dd = document.getElementById('toolsDropdown');
  if(!dd) return;
  var tier = state.tier || 'visitor';
  var role = window.userRole || 'user';
  dd.querySelectorAll('.menu-item').forEach(function(item){
    var lockKey = item.dataset.lock;
    if(!lockKey) return;
    var locked;
    var needRole = item.dataset.needRole;
    if(needRole === 'contributor'){
      locked = (ROLE_RANK[role] || 0) < ROLE_RANK.contributor;
    } else {
      locked = (tier === 'visitor');
    }
    item.classList.toggle('locked', locked);
    // The 🔒 is drawn by CSS (.menu-item.locked::after) — the label itself is
    // re-written by the translation layer, which used to drop a typed emoji.
    item.textContent = item.textContent.replace(/\s*🔒\s*$/, '').trim();
  });
}
window.setUserTier = setUserTier;
window.setUserRole = setUserRole;
window.setUserDisplayName = setUserDisplayName;
window.setActiveTab = setActiveTab;

// Zone D per-view rules: which controls are enabled
var ZONE_D_RULES = {
  TIMELINE:  { animate: true,  audio: false },
  YEAR:      { animate: false, audio: false },
  RELATIONS: { animate: false, audio: false },
  FOLLOW:    { animate: true,  audio: false },
  STUDY:     { animate: false, audio: false },
  BOOKS:     { animate: true,  audio: false },
  ERAS:      { animate: true,  audio: false },
  EVENTS:    { animate: true,  audio: false },
  THINK:     { animate: true,  audio: false },
  MAP:       { animate: true,  audio: false },
  TALK:      { animate: false, audio: false },
  ONE:       { animate: false, audio: false },
  MONASTIC:  { animate: false, audio: false },
  EXPLAIN:   { animate: false, audio: false },
  START:     { animate: true,  audio: false }
};

// ---------- Filter specs (slot model) ----------
// Universal Zone B layout: [SEARCH 240px] [filters...] [spacer] [actions...]
// Each view declares: { search, filters, actions }
// ---------- View registry (lazy-loaded view modules) ----------
var VIEW_REGISTRY = {
  TIMELINE: { script: 'timeline.js', css: 'timeline.css', api: 'TimelineView' },
  YEAR:     { script: 'year.js',     css: 'year.css',     api: 'YearView' },
  RELATIONS: { script: 'relations.js', css: 'relations.css', api: 'RelationsView' },
  FOLLOW:   { script: 'follow.js',   css: 'follow.css',   api: 'FollowView' },
  STUDY:    { script: 'study.js',    css: 'study.css',    api: 'StudyView' },
  BOOKS:    { script: 'books.js',    css: 'books.css',    api: 'BooksView' },
  ERAS:     { script: 'eras.js',     css: 'eras.css',     api: 'ErasView' },
  EVENTS:   { script: 'events.js',   css: 'events.css',   api: 'EventsView' },
  THINK:    { script: 'think.js',    css: 'think.css',    api: 'ThinkView' },
  MAP:      { script: 'map.js',      css: 'map.css',      api: 'MapView' },
  TALK:     { script: 'talk.js',     css: 'talk.css',     api: 'TalkView' },
  ONE:      { script: 'one.js',      css: 'one.css',      api: 'OneView' },
  MONASTIC: { script: 'monastic.js', css: 'monastic.css', api: 'MonasticView' },
  EXPLAIN:  { script: 'explain.js',  css: 'explain.css',  api: 'ExplainView' },
  START:    { script: 'start.js',    css: 'start.css',    api: 'StartView' },
  FINANCE:  { script: 'finance.js',  css: 'finance.css',  api: 'FinanceView' }
};

var _activeViewApi = null;
var _loadedViews = {};  // cache loaded scripts

function loadAndMountView(name){
  var cfg = VIEW_REGISTRY[name];
  if(!cfg) return false;
  var zoneC = document.getElementById('zoneC');
  var zoneB = document.getElementById('zoneB');
  // Clear Zone C only — Zone B is owned by shell renderZoneB; the view wires handlers to its existing DOM.
  zoneC.innerHTML = '';
  function doMount(){
    // 12 Nov 2026: the user moved to another view while this one was still loading.
    // Do not draw it over the view they are on now (that left views blank later).
    if(state.activeTab !== name) return;
    _activeViewApi = window[cfg.api];
    if(_activeViewApi && typeof _activeViewApi.mount === 'function'){
      _activeViewApi.mount(zoneC, zoneB);
    }
    _navMountedAt = Date.now();
    _navBlocked = true;
    if(_pendingRestore){
      var rd = _pendingRestore;
      _pendingRestore = null;
      window._navRestoring = true;
      if(window._navRestoreT) clearTimeout(window._navRestoreT);
      window._navRestoreT = setTimeout(function(){ window._navRestoring = false; }, 8000);
      var owns = false;
      if(rd.viewState && _activeViewApi && typeof _activeViewApi.restoreState === 'function'){
        try { owns = _activeViewApi.restoreState(rd.viewState) === true; } catch(e){ console.warn('[nav] restoreState failed', e); }
      }
      // A view that returns true puts its own reading position back
      // (START: by verse, which survives READ mode and font size changes).
      if(!owns) _navRestoreScrolls(rd.scrolls);
      if(rd.reader && rd.reader.tab === name && window.FocusReader && typeof window.FocusReader.restore === 'function'){
        try { window.FocusReader.restore(rd.reader, !owns); } catch(e){ console.warn('[nav] reader restore failed', e); }
      }
    }
    _updateNavButtons();
  }
  _ensureViewScript(name, doMount);
  return true;
}

// Load a view's script + CSS once, without mounting it. Used by the mount path
// above and by the INFORMATION panel (information.js), which reads a view's
// infoHtml() even when that view hasn't been opened yet.
var _viewLoadWaiters = {};  // name -> callbacks while the script is in flight
function _ensureViewScript(name, cb){
  var cfg = VIEW_REGISTRY[name];
  if(!cfg){ cb(null); return; }
  if(_loadedViews[name]){ cb(window[cfg.api]); return; }
  if(_viewLoadWaiters[name]){ _viewLoadWaiters[name].push(cb); return; }
  _viewLoadWaiters[name] = [cb];
  // load CSS once (with cache-bust to defeat browser caching during dev)
  var _cb = '?v=293';
  if(cfg.css){
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = cfg.css + _cb;
    document.head.appendChild(l);
  }
  var s = document.createElement('script');
  s.src = cfg.script + _cb;
  s.onload = function(){
    _loadedViews[name] = true;
    var waiting = _viewLoadWaiters[name] || [];
    delete _viewLoadWaiters[name];
    waiting.forEach(function(fn){ fn(window[cfg.api]); });
  };
  document.head.appendChild(s);
}
window._gaEnsureViewScript = _ensureViewScript;

var FILTER_SPECS = {
  FINANCE: { search:false, filters:[], actions:[], hint:'' },
  YEAR: {
    search: false,
    slider: true,
    filters: [],
    actions: [
      { type:'pill', label:'± 5',  id:'yrRange5',  cls:'zb-active' },
      { type:'pill', label:'± 10', id:'yrRange10' },
      { type:'pill', label:'± 25', id:'yrRange25' },
      { type:'pill', label:'± 50', id:'yrRange50' }
    ],
    hint: 'Pick a year — see what happened in and around it',
    hintInRow2: true
  },
  TIMELINE: {
    search: true,
    filters: [
      { type:'select', label:'TYPE' },
      { type:'select', label:'TRADITION' },
      { type:'select', label:'HAS' }
    ],
    actions: [ { type:'pill', label:'+ NARRATORS', id:'tlNarrPill' } ]
  },
  RELATIONS: {
    search: true,
    filters: [],
    actions: [],
    hint: 'Search for names, traditions, or types above · or click a category below',
    hintInRow2: true
  },
  FOLLOW: {
    search: false,
    filters: [],
    actions: []
  },
  STUDY: {
    search: true,
    filters: [],
    actions: [],
    hint: 'Browse slide decks, summaries, and curated video content',
    hintInRow2: true
  },
  BOOKS: {
    search: true,
    filters: [
      { type:'select', label:'SOURCE' },
      { type:'select', label:'THEME' },
      { type:'select', label:'AUTHOR' }
    ],
    actions: [
      { type:'pill', label:'+ ANCIENT' }
    ],
    hint: 'Books timeline · explore free reads',
    hintInRow2: true
  },
  ERAS: {
    search: false,
    filters: [
      { type:'select', label:'TYPE' },
      { type:'pill',   label:'AND', id:'eraLogicPill', cls:'era-logic-pill' },
      { type:'select', label:'TRADITION' },
      { type:'pill',   label:'HIGH', id:'eraConfPill', cls:'era-conf-pill era-conf-h' }
    ],
    actions: [],
    hint: 'Explore the time lines individually',
    hintInRow2: true
  },
  EVENTS: {
    search: true,
    filters: [
      { type:'select', label:'CATEGORY' },
      { type:'select', label:'CENTURY' }
    ],
    actions: [ { type:'pill', label:'Show next 100' } ],
    hint: 'Important historical events',
    hintInRow2: true
  },
  THINK: {
    search: false,
    filters: [
      { type:'select', label:'Concept' },
      { type:'select', label:'Languages' },
      { type:'pill', label:'HIGH', id:'thinkConfPill', cls:'tk-conf-pill tk-conf-h' }
    ],
    actions: [],
    hint: 'Follow a concept through history',
    hintInRow2: true
  },
  MAP: {
    search: true,
    slider: true,
    filters: [
      { type:'select', label:'Type' },
      { type:'select', label:'Tradition' }
    ],
    actions: [ { type:'pill', label:'Empires' }, { type:'pill', label:'Recenter' } ],
    hint: 'See the people on the maps at the same time',
    hintInRow2: true
  },
  TALK: {
    search: false,
    filters: [],
    actions: [],
    hint: 'Talk to a scholar',
    hintInRow2: true
  },
  ONE: {
    search: true,
    filters: [
      { type:'select', label:'Era' },
      { type:'select', label:'Century' },
      { type:'select', label:'City' },
      { type:'select', label:'Type' },
      { type:'select', label:'Tradition' }
    ],
    actions: [ { type:'pill', label:'+ Compare' } ]
  },
  MONASTIC: {
    search: true,
    filters: [
      { type:'select', label:'Collections' },
      { type:'select', label:'Narrators' },
      { type:'select', label:'Topics' },
      { type:'select', label:'Volume' },
      { type:'select', label:'Concepts' },
      { type:'select', label:'Grades' }
    ],
    actions: [
      { type:'pill', label:'✦ Guided' },
      { type:'pill', label:'⛭ DRILL' }
    ],
    actionsInRow1: false,
    bookmarks: true,
    hint: 'Hadith — 29 collections across Sunni and Shia traditions',
    hintInRow2: false
  },
  EXPLAIN: {
    search: true,
    filters: [
      { type:'select', label:'Tafsir' },
      { type:'select', label:'Language' }
    ],
    actions: [],
    bookmarks: true,
    hint: 'Tafsir Collection — The Explanation',
    hintInRow2: true
  },
  START: {
    search: false,
    filters: [
      { type:'select', label:'Surah' },
      { type:'select', label:'Verse' },
      { type:'select', label:'Juz' },
      { type:'select', label:'Hizb' },
      { type:'select', label:'Manzil' },
      { type:'select', label:'Reciter' },
      { type:'select', label:'Translation' }
    ],
    actions: [
      // Phase 2: A−/A+ hidden — global font control at top of app handles this.
      // { type:'pill', label:'A−' },
      // { type:'pill', label:'A+' },
      // Phase 2: ع (arabic-only) and T (translation-only) hidden — hybrid only.
      // { type:'pill', label:'ع' },
      { type:'pill', label:'ع | T' }
      // { type:'pill', label:'T' }
    ],
    actionsInRow1: true,
    hint: 'READ THE QURAN',
    hintInRow2: false
  }
};

// ---------- Entry door ----------
function showEntry(){
  document.getElementById('entryDoor').hidden = false;
  document.getElementById('appShell').hidden = true;
}
function showShell(){
  document.getElementById('entryDoor').hidden = true;
  document.getElementById('appShell').hidden = false;
  _gaSeq = 0; _gaCurrent = 0;
  // Deep-link: if the address names a real view, open THAT view (not TIMELINE).
  var _raw = (location.hash || '').replace(/^#/, '');
  var _viewPart = _raw.split('?')[0].split('&')[0].toLowerCase();
  // USUL is no longer a tab — old #finance links go to its own page.
  if(_viewPart === 'finance'){ location.replace('usul.html'); return; }
  var _target = '';
  for(var _i = 0; _i < ALL_TABS.length; _i++){
    if(ALL_TABS[_i].toLowerCase() === _viewPart){ _target = ALL_TABS[_i]; break; }
  }
  if(_target){
    // Valid deep link — keep the full address intact, route to that view.
    _navCurHash = location.hash;
    try { history.replaceState({ga:0}, '', location.hash); } catch(e){}
    state.activeTab = _target;
    setActiveTab(_target, { skipHistory: true });
    return;
  }
  // No valid deep link — clean baseline on TIMELINE.
  try { history.replaceState({ga:0}, '', location.pathname + location.search); } catch(e){ location.hash = ''; }
  state.activeTab = 'TIMELINE';
  setActiveTab('TIMELINE');
}

// ---------- Tabs ----------
function buildTabs(){
  var r1 = document.getElementById('tabRow1');
  var r2 = document.getElementById('tabRow2');
  if(!r1 || !r2) return;
  r1.innerHTML = '';
  r2.innerHTML = '';
  TABS_ROW1.forEach(function(t){ r1.appendChild(makeTab(t)); });
  TABS_ROW2.forEach(function(t){ r2.appendChild(makeTab(t)); });
  document.body.setAttribute('data-tab-mode', 'browse');
  _tabFocused = false;
}

function _enterFocusedMode(){
  if(_tabFocused) return;
  _tabFocused = true;

  var r1 = document.getElementById('tabRow1');
  var r2 = document.getElementById('tabRow2');
  if(!r1 || !r2) return;

  // Move row2 tabs into row1 in their original order.
  while(r2.firstChild){ r1.appendChild(r2.firstChild); }

  // Wrap row1 in a viewport with prev/next arrows (idempotent).
  if(r1.parentNode && r1.parentNode.id !== 'tabViewport'){
    var vp = document.createElement('div');
    vp.id = 'tabViewport';
    vp.className = 'tab-viewport';
    r1.parentNode.insertBefore(vp, r1);
    vp.appendChild(r1);

    var prev = document.createElement('button');
    prev.className = 'tab-arrow tab-arrow-prev';
    prev.type = 'button';
    prev.setAttribute('aria-label', 'Previous tab');
    prev.textContent = '◀';
    prev.addEventListener('click', function(){
      var idx = ALL_TABS.indexOf(state.activeTab);
      if(idx > 0) setActiveTab(ALL_TABS[idx - 1]);
    });
    var next = document.createElement('button');
    next.className = 'tab-arrow tab-arrow-next';
    next.type = 'button';
    next.setAttribute('aria-label', 'Next tab');
    next.textContent = '▶';
    next.addEventListener('click', function(){
      var idx = ALL_TABS.indexOf(state.activeTab);
      if(idx >= 0 && idx < ALL_TABS.length - 1) setActiveTab(ALL_TABS[idx + 1]);
    });
    vp.appendChild(prev);
    vp.appendChild(next);
  }

  if(!window._tabResizeBound){
    window._tabResizeBound = true;
    window.addEventListener('resize', function(){ _centerActiveTab(); });
  }

  document.body.setAttribute('data-tab-mode', 'focused');
  setTimeout(_centerActiveTab, 0);
}
// Translate the tab row so the active tab's centre aligns with the
// viewport's centre. Also flips the prev/next arrow disabled state.
function _centerActiveTab(){
  if(!_tabFocused) return;
  var vp = document.getElementById('tabViewport');
  var row = document.getElementById('tabRow1');
  if(!vp || !row) return;
  var active = row.querySelector('.tab-btn.active');
  if(!active){
    row.style.transform = 'translateX(0)';
  } else {
    var vpW = vp.clientWidth;
    var aLeft = active.offsetLeft;
    var aW = active.offsetWidth;
    var dx = (vpW / 2) - (aLeft + aW / 2);
    row.style.transform = 'translateX(' + dx + 'px)';
  }
  var idx = ALL_TABS.indexOf(state.activeTab);
  var prev = vp.querySelector('.tab-arrow-prev');
  var next = vp.querySelector('.tab-arrow-next');
  if(prev) prev.disabled = (idx <= 0);
  if(next) next.disabled = (idx < 0 || idx >= ALL_TABS.length - 1);
}

function makeTab(name){
  var b = document.createElement('button');
  b.className = 'tab-btn';
  b.dataset.tab = name;
  var _I = window.GoldArkI18n;
  b.textContent = (_I && _I.tt) ? _I.tt(name) : name;
  if(name === 'FINANCE'){
    b.textContent = 'USUL 🔒'; // displayed name is USUL; internal tab id stays FINANCE (gating + CSS depend on it)
  } else {
    b.setAttribute('data-i18n', name);
  }
  b.addEventListener('click', function(){
    _enterFocusedMode();
    setActiveTab(name);
  });
  return b;
}
// 12 Nov 2026: menus, filter lists and name labels that a view adds to the page
// stayed open after the user changed view (auto-test: MAP name label, ONE / EVENTS /
// THINK / MAP filter lists, EXPLAIN tafsir list, START search panel). Close them on every view change.
function _closeLeftoverPanels(){
  Array.prototype.forEach.call(document.body.children, function(p){
    var id = p.id || '';
    if(id === 'appShell' || id === 'information-panel') return;
    // dropdown lists kept inside a holder on the page body (EXPLAIN tafsir / surah / verse lists)
    p.querySelectorAll('.dd-panel.open').forEach(function(d){
      d.classList.remove('open');
      if(d.style.display && d.style.display !== 'none') d.style.display = 'none';
    });
    if(!/(-panel|-tip|-tt)$|^st-dd-/.test(id)) return;
    p.classList.remove('open');
    if(p.style.display && p.style.display !== 'none') p.style.display = 'none';
  });
}
function setActiveTab(name, opts){
  if(name === 'FINANCE' && !window._finUnlocked){
    if(typeof window.requireTester === 'function'){
      window.requireTester('Finance preview', function(){
        window._finUnlocked = true;
        setActiveTab('FINANCE', opts);
      });
      return;
    }
  }
  opts = opts || {};
  if(state.activeTab !== name){ try { _closeLeftoverPanels(); } catch(e){} }
  var _isNewFwd = (!opts.skipHistory && _activeViewApi && state.activeTab !== name);
  // A view that called _navCaptureCurrent() just before switching tab has
  // already recorded this step. Do not record it twice.
  var _justCaptured = (Date.now() - _navLastCaptureAt) < 600;
  if(_isNewFwd && _justCaptured){ _isNewFwd = false; }
  // Push outgoing state onto back stack ONLY for user-driven new tab clicks
  if(_isNewFwd){
    navHistory.back.push(_captureCurrent());
    if(navHistory.back.length > NAV_MAX) navHistory.back.shift();
    navHistory.forward = [];
    _navPre = null;
    _navLastCaptureAt = Date.now();
  }
  // From here until the user next presses something, nothing the views do
  // while closing / opening counts as a step (the tab switch IS the step).
  if(VIEW_REGISTRY[name] && state.activeTab !== name || _isNewFwd || opts.skipHistory) _navBlocked = true;
  if(opts.restoreData){ _pendingRestore = opts.restoreData; }
  try { document.body.setAttribute('data-active-tab', String(name).toUpperCase()); } catch(e){}
  state.activeTab = name;
  document.body.setAttribute('data-active-tab', name);
  // Reset transient zone D state on tab change
  if(_animTickTimer){ clearTimeout(_animTickTimer); _animTickTimer = null; }
  state.animating = false;
  state.audioPlaying = false;
  document.querySelectorAll('.tab-btn').forEach(function(b){
    b.classList.toggle('active', b.dataset.tab === name);
  });
  _centerActiveTab();

  // If we have a previously-active view, unmount it before swapping content
  if(_activeViewApi && typeof _activeViewApi.unmount === 'function'){
    try { _activeViewApi.unmount(); } catch(e) {}
    _activeViewApi = null;
  }
  // 12 Nov 2026: if the view being opened is still marked open from an earlier switch
  // (it was never closed), close it first so it draws again instead of staying blank.
  var _tCfg = VIEW_REGISTRY[name];
  if(_tCfg && _loadedViews[name]){
    var _tApi = window[_tCfg.api];
    if(_tApi && typeof _tApi.unmount === 'function'){ try { _tApi.unmount(); } catch(e) {} }
  }

  // Always render Zone B from spec (universal row 1 + view-specific row 2)
  renderZoneB(name);

  if(VIEW_REGISTRY[name]){
    // Real view: lazy-load and mount; the view wires its own handlers to the shell-built Zone B DOM
    loadAndMountView(name);
  } else {
    // Placeholder fallback for unimplemented views
    var zoneC = document.getElementById('zoneC');
    if(zoneC){
      zoneC.innerHTML = '<div class="view-placeholder" id="viewPlaceholder">'
        + '<div class="placeholder-name" id="placeholderName">' + name + '</div>'
        + '<div class="placeholder-sub">View body placeholder</div>'
        + '</div>';
    }
    _pendingRestore = null;
  }

  _renderShellBookmarkPill(name);
  syncZoneD();
  if(window.InformationPanel) window.InformationPanel.setCurrentView(name);
  if(!opts.skipHistory){
    var _h = '#' + name.toLowerCase();
    // Inbound deep links (e.g. usul.html opens #start?surah=2&verse=275): if the
    // address already targets THIS view with params, keep them — start.js /
    // explain.js consume them on mount. In-app tab clicks still write the plain hash.
    try {
      var _curH = location.hash || '';
      if(_curH.toLowerCase().indexOf(_h + '?') === 0) _h = _curH;
    } catch(e){}
    _navCurHash = _h;
    if(_isNewFwd){
      _gaCurrent = _gaCurrent + 1; _gaSeq = _gaCurrent;
      _navTrace('tab ' + _gaSeq + ' -> ' + name);
      try { history.pushState({ga:_gaSeq}, '', _h); } catch(e){ location.hash = name.toLowerCase(); }
    } else {
      try { history.replaceState({ga:_gaCurrent}, '', _h); } catch(e){ location.hash = name.toLowerCase(); }
    }
  }
  _updateNavButtons();
}

// ---------- Zone B render (2 rows) ----------
// Row 1 — universal, locked slot positions: [Search] [Slider] [spacer] [Saved] [HTW]
// Row 2 — view-specific filters + actions, collapsible if empty
function renderZoneB(viewName){
  var zb = document.getElementById('zoneB');
  zb.innerHTML = '';
  var spec = FILTER_SPECS[viewName] || { search:false, filters:[], actions:[] };

  // ── ROW 1 ──
  var row1 = document.createElement('div');
  row1.className = 'zb-row1';

  // Search slot
  var searchSlot = document.createElement('div');
  searchSlot.className = 'zb-slot-search';
  if(spec.search){
    var sLbl = document.createElement('label');
    sLbl.className = 'zb-search';
    var sInp = document.createElement('input');
    sInp.type = 'text';
    sInp.id = 'search';
    sInp.className = 'zb-search-input';
    sInp.placeholder = (window.GoldArkI18n && window.GoldArkI18n.tt) ? window.GoldArkI18n.tt('Search…') : 'Search…';
    sInp.setAttribute('data-i18n-placeholder', 'Search…');
    sLbl.appendChild(sInp);
    bindActiveToggle(sLbl, sInp);
    searchSlot.appendChild(sLbl);
  }
  if(viewName === 'FOLLOW'){
    searchSlot.style.position = 'relative';
    searchSlot.innerHTML =
      '<div id="fw-add-wrap" style="position:relative">' +
        '<button id="fw-add-btn" class="zb-select" type="button">+ Add figures</button>' +
        '<div id="fw-add-panel" style="display:none"></div>' +
      '</div>';
  }
  row1.appendChild(searchSlot);

  // Year-slider slot — DOM built for TIMELINE or any view declaring spec.slider
  var sliderSlot = document.createElement('div');
  sliderSlot.className = 'zb-slot-slider';
  if(viewName === 'TIMELINE' || spec.slider){
    sliderSlot.innerHTML =
      '<div id="hdrYearControls">' +
        '<span id="yearQuestion" data-i18n="WHO WAS ALIVE IN">WHO WAS ALIVE IN</span>' +
        '<span class="hdr-range-cap">500</span>' +
        '<div id="sliderOuter">' +
          '<input id="sliderInput" type="range" min="500" max="2000" value="800" step="5">' +
          '<div id="sliderTrack" class="sl-inactive">' +
            '<div id="sliderFill"></div>' +
            '<div id="sliderThumb" tabindex="0"></div>' +
          '</div>' +
        '</div>' +
        '<span id="yearDisplay">&mdash;</span>' +
        '<span id="yrPrecisionPill">1 YR</span>' +
        '<button id="yearClearBtn" type="button" aria-label="Clear year">&times;</button>' +
        '<span id="yrShiftHint" class="hdr-range-cap">hold &#8679; for 1yr</span>' +
      '</div>';
  }
  if(viewName === 'FOLLOW'){
    sliderSlot.innerHTML = '<div id="fw-title" style="font-family:Cinzel,serif;font-size:var(--fs-3);letter-spacing:.08em;color:var(--muted);text-align:center;font-variant:small-caps;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Follow figures through their life journey</div>';
    sliderSlot.style.flex = '1';
  }
  if(viewName === 'THINK'){
    sliderSlot.innerHTML = '<div id="think-shell-legend" style="display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;width:100%;font-family:\'Source Sans 3\',sans-serif;font-size:var(--fs-3);color:#A0AEC0;letter-spacing:.04em"></div>';
    sliderSlot.style.flex = '1';
  }
  row1.appendChild(sliderSlot);

  // Spacer
  var sp1 = document.createElement('span');
  sp1.className = 'zb-slot-spacer';
  row1.appendChild(sp1);

  // Hint slot in row 1 — only if spec.hint set AND not pushed to row 2
  if(spec.hint && !spec.hintInRow2){
    var hintSlot = document.createElement('span');
    hintSlot.className = 'zb-slot-hint';
    hintSlot.textContent = (window.GoldArkI18n && window.GoldArkI18n.tt) ? window.GoldArkI18n.tt(spec.hint) : spec.hint;
    hintSlot.setAttribute('data-i18n', spec.hint);
    row1.appendChild(hintSlot);
  }

  // Saved slot — TIMELINE has its own pill; if spec.actionsInRow1, render actions here
  var savedSlot = document.createElement('div');
  savedSlot.className = 'zb-slot-saved';
  if(viewName === 'TIMELINE'){
    var sBtn = document.createElement('button');
    sBtn.className = 'zb-pill';
    sBtn.id = 'zbBookmarksPill';
    sBtn.type = 'button';
    // NO data-i18n on the button itself — that would wipe icon + count on retranslate.
    // Structured: bookmark flag SVG + i18n word span + separate count span.
    var _zbI = window.GoldArkI18n;
    var _zbLbl = (_zbI && _zbI.tt) ? _zbI.tt('BOOKMARKS') : 'BOOKMARKS';
    sBtn.innerHTML =
      '<svg width="11" height="14" viewBox="0 0 12 16" fill="currentColor" stroke="currentColor" stroke-width="1.4" style="vertical-align:-2px;margin-right:5px"><path d="M1 1 L1 15 L6 11 L11 15 L11 1 Z"/></svg>'
      + '<span data-i18n="BOOKMARKS">' + _zbLbl + '</span>'
      + ' <span id="zbBmkCount"></span>';
    sBtn.addEventListener('click', function(){
      function _open(){ try { window._stBmkPopup(); } catch(e){} }
      if(typeof window._stBmkPopup === 'function'){ _open(); return; }
      var _s = document.createElement('script');
      _s.src = 'start.js?v=' + Date.now();
      _s.onload = function(){ if(typeof window._stBmkPopup === 'function') _open(); };
      document.head.appendChild(_s);
    });
    savedSlot.appendChild(sBtn);
    // Refresh only the count span — survives DOM-walker retranslation.
    window._zbBmkRefresh = function(){
      var c = document.getElementById('zbBmkCount');
      if(!c) return;
      var n = (window.GoldArkAuth && window.GoldArkAuth.getBookmarks) ? window.GoldArkAuth.getBookmarks().length : 0;
      c.textContent = n ? '(' + n + ')' : '';
    };
    window._zbBmkRefresh();
    // Subscribe ONCE to auth state. Fires when Firestore loads user doc and on every bookmark change.
    if(!window._zbBmkAuthBound && window.GoldArkAuth && window.GoldArkAuth.onStateChange){
      window._zbBmkAuthBound = true;
      window.GoldArkAuth.onStateChange(function(){
        try { if(typeof window._zbBmkRefresh === 'function') window._zbBmkRefresh(); } catch(e){}
      });
    }
  } else if(viewName === 'FOLLOW'){
    savedSlot.innerHTML =
      '<div id="fw-grades-inline">' +
        '<span class="fw-grade-pill" style="background:#4a7c59">A</span>Highly' +
        '<span class="fw-gi-sep">·</span>' +
        '<span class="fw-grade-pill" style="background:#4a6d8c">B</span>Mostly' +
        '<span class="fw-gi-sep">·</span>' +
        '<span class="fw-grade-pill" style="background:#b08030">C</span>Some' +
        '<span class="fw-gi-sep">·</span>' +
        '<span class="fw-grade-pill" style="background:#707070">D</span>Weak' +
      '</div>';
  } else if(spec.actionsInRow1 && spec.actions){
    spec.actions.forEach(function(a){
      var el = makeZBItem(a);
      if(el) savedSlot.appendChild(el);
    });
  }
  row1.appendChild(savedSlot);

  // View-specific pills at the far right of row 1
  if(viewName === 'BOOKS'){
    var frPill = document.createElement('button');
    frPill.className = 'zb-pill';
    frPill.id = 'shell-btn-free-reads';
    frPill.type = 'button';
    frPill.textContent = 'FREE LIBRARY';
    frPill.addEventListener('click', function(){
      if(typeof window._bvOpenFreeLibrary === 'function') window._bvOpenFreeLibrary();
    });
    row1.appendChild(frPill);
  }
  if(viewName === 'RELATIONS'){
    var rel3d = document.createElement('button');
    rel3d.className = 'zb-pill rel-3d-btn';
    rel3d.id = 'shell-btn-rel-3d';
    rel3d.type = 'button';
    rel3d.textContent = 'VIEW IN 3D';
    rel3d.addEventListener('click', function(){
      if(window.Relations3D && window.RelationsView){
        var _s = window.RelationsView.getState();
        Relations3D.open(_s.currentSlug, _s);
      }
    });
    row1.appendChild(rel3d);
  }

  zb.appendChild(row1);

  // ── ROW 2 ──
  var row2 = document.createElement('div');
  row2.className = 'zb-row2';
  var filters = spec.filters || [];
  var actions = spec.actions || [];
  var actionsForRow2 = spec.actionsInRow1 ? [] : actions;
  var hintForRow2 = (spec.hint && spec.hintInRow2) ? spec.hint : '';
  if(filters.length === 0 && actionsForRow2.length === 0 && !hintForRow2){
    row2.classList.add('is-empty');
  } else {
    filters.forEach(function(f){
      var el = makeZBItem(f);
      if(el) row2.appendChild(el);
    });
    var sp2 = document.createElement('span');
    sp2.className = 'zb-slot-spacer';
    row2.appendChild(sp2);
    if(hintForRow2){
      var hintR2 = document.createElement('span');
      hintR2.className = 'zb-slot-hint';
      hintR2.textContent = (window.GoldArkI18n && window.GoldArkI18n.tt) ? window.GoldArkI18n.tt(hintForRow2) : hintForRow2;
      hintR2.setAttribute('data-i18n', hintForRow2);
      row2.appendChild(hintR2);
    }
    actionsForRow2.forEach(function(a){
      var el = makeZBItem(a);
      if(el) row2.appendChild(el);
    });
  }
  if(viewName === 'FOLLOW'){
    row2.classList.remove('is-empty');
    row2.innerHTML =
      '<div id="fw-scrubber" style="flex:1;min-width:0">' +
        '<div id="fw-scrubber-track">' +
          '<div id="fw-scrubber-fill"></div>' +
          '<div id="fw-scrubber-marks"></div>' +
          '<div id="fw-scrubber-thumb"></div>' +
        '</div>' +
        '<div id="fw-scrubber-labels">' +
          '<span id="fw-scrub-start"></span>' +
          '<span id="fw-scrub-current"></span>' +
          '<span id="fw-scrub-end"></span>' +
        '</div>' +
      '</div>';
  }
  zb.appendChild(row2);
  // Re-translate any data-i18n nodes we just built — needed because Zone B
  // is rebuilt on every tab switch, and the i18n-ready/lang-changed events
  // already fired earlier in the page lifetime.
  if(window.GoldArkI18n && window.GoldArkI18n.applyDomTranslations){
    window.GoldArkI18n.applyDomTranslations();
  }
}

function makeZBItem(item){
  var el;
  var I = window.GoldArkI18n;
  var tt = (I && I.tt) ? I.tt : function(s){ return s; };
  switch(item.type){
    case 'search':
      el = document.createElement('label');
      el.className = 'zb-search';
      if(item.width) el.style.width = item.width + 'px';
      var inp = document.createElement('input');
      inp.type = 'text';
      inp.className = 'zb-search-input';
      var phr = item.placeholder || 'Search…';
      inp.placeholder = tt(phr);
      inp.setAttribute('data-i18n-placeholder', phr);
      el.appendChild(inp);
      bindActiveToggle(el, inp);
      return el;
    case 'select':
      el = document.createElement('button');
      el.className = 'zb-select';
      el.type = 'button';
      var slbl = item.label || 'Select';
      el.textContent = tt(slbl);
      el.setAttribute('data-i18n', slbl);
      if(item.width) el.style.width = item.width + 'px';
      if(item.hidden) el.style.display = 'none';
      bindActiveToggle(el);
      return el;
    case 'pill':
      el = document.createElement('button');
      el.className = 'zb-pill';
      el.type = 'button';
      var plbl = item.label || 'Pill';
      el.textContent = tt(plbl);
      el.setAttribute('data-i18n', plbl);
      if(item.id)  el.id = item.id;
      if(item.cls) el.className += ' ' + item.cls;
      bindActiveToggle(el);
      return el;
    case 'iconbtn':
      el = document.createElement('button');
      el.className = 'zb-icon-btn';
      el.type = 'button';
      el.textContent = item.icon || '•';
      if(item.title) el.title = item.title;
      bindActiveToggle(el);
      return el;
    case 'divider':
      el = document.createElement('span');
      el.className = 'zb-divider';
      return el;
    case 'spacer':
      el = document.createElement('span');
      el.className = 'zb-spacer';
      return el;
  }
  return null;
}

function bindActiveToggle(el, focusTarget){
  el.addEventListener('click', function(e){
    if(focusTarget && e.target === focusTarget) return;
    el.classList.toggle('zb-active');
  });
  if(focusTarget){
    focusTarget.addEventListener('focus', function(){ el.classList.add('zb-active'); });
    focusTarget.addEventListener('blur',  function(){
      if(!focusTarget.value) el.classList.remove('zb-active');
    });
  }
}

// ---------- Universal bookmarks pill ----------
// Injects a "★ BOOKMARKS (N)" pill into row 1 search slot for any view whose
// FILTER_SPEC has bookmarks:true. Click delegates to window.openBookmarksModal,
// which lazy-loads start.js if needed to use the existing modal.
function _renderShellBookmarkPill(viewName){
  var spec = FILTER_SPECS[viewName];
  if(!spec || !spec.bookmarks) return;
  var zb = document.getElementById('zoneB');
  if(!zb) return;
  var row1 = zb.querySelector('.zb-row1');
  if(!row1) return;
  var slot;
  if(viewName === 'MONASTIC'){
    var _r2 = zb.querySelector('.zb-row2');
    if(_r2){ _r2.classList.remove('is-empty'); slot = _r2; }
  }
  if(!slot) slot = row1.querySelector('.zb-slot-saved') || row1.querySelector('.zb-slot-search');
  if(!slot) return;

  // Avoid duplicate (start.js / TIMELINE may inject their own pill).
  if(slot.querySelector('#ga-shell-bmk') || row1.querySelector('#zbBookmarksPill')) return;

  var btn = document.createElement('button');
  btn.id = 'ga-shell-bmk';
  btn.type = 'button';
  btn.className = 'zb-pill';
  btn.style.marginLeft = '8px';
  btn.addEventListener('click', function(){
    if(typeof window.requireTester === 'function'){
      window.requireTester('bookmarks', function(){
        if(typeof window.openBookmarksModal === 'function') window.openBookmarksModal();
      });
    } else if(typeof window.openBookmarksModal === 'function'){
      window.openBookmarksModal();
    }
  });
  slot.appendChild(btn);
  _refreshShellBookmarkPill();
}

function _refreshShellBookmarkPill(){
  var btn = document.getElementById('ga-shell-bmk');
  if(!btn) return;
  var auth = window.GoldArkAuth;
  var count = (auth && auth.isSignedIn && auth.isSignedIn() && auth.getBookmarks)
    ? auth.getBookmarks().length : 0;
  var hasAny = count > 0;
  btn.textContent = '★ BOOKMARKS' + (hasAny ? ' (' + count + ')' : '');
  btn.title = hasAny ? ('View my ' + count + ' bookmark(s)') : 'No bookmarks yet';
}

// Open bookmarks modal. Lazy-load start.js if its modal function isn't defined yet.
window.openBookmarksModal = function(){
  if(typeof window._stBmkPopup === 'function'){ window._stBmkPopup(); return; }
  // Lazy-load start.js to bring in _stBmkPopup, then open.
  if(window._loadingStartJsForBmk) return;
  window._loadingStartJsForBmk = true;
  var s = document.createElement('script');
  s.src = 'start.js?v=' + Date.now();
  s.onload = function(){
    window._loadingStartJsForBmk = false;
    if(typeof window._stBmkPopup === 'function') window._stBmkPopup();
  };
  s.onerror = function(){ window._loadingStartJsForBmk = false; };
  document.head.appendChild(s);
};

// Refresh the pill count when auth state changes.
if(typeof window !== 'undefined'){
  document.addEventListener('gold-ark-auth-ready', function(){
    if(window.GoldArkAuth && typeof window.GoldArkAuth.onStateChange === 'function'){
      window.GoldArkAuth.onStateChange(function(){ _refreshShellBookmarkPill(); });
    }
  });
}

// ---------- Zone D ----------
function syncZoneD(){
  var rules = ZONE_D_RULES[state.activeTab] || { animate:false, audio:false };
  var animBtn   = document.getElementById('zdAnimate');
  var animIcon  = document.getElementById('zdAnimateIcon');
  var animLabel = document.getElementById('zdAnimateLabel');
  var speedBtn  = document.getElementById('zdSpeed');

  // ANIMATE
  animBtn.disabled = !rules.animate;
  animBtn.classList.toggle('zd-active', state.animating && rules.animate);
  var isStart = (state.activeTab === 'START');
  if(state.animating && rules.animate){
    animIcon.textContent  = '⏸';
    animLabel.textContent = isStart ? 'PAUSE' : 'PAUSE';
  } else {
    animIcon.textContent  = '▶';
    animLabel.textContent = isStart ? 'PLAY SURAH' : 'ANIMATE';
  }

  // SPEED — enabled only when ANIMATE enabled AND active
  speedBtn.disabled = !(rules.animate && state.animating);
  speedBtn.textContent = 'SPEED ' + state.speed;
}

// ---------- Animation engine (drives year slider) ----------
var _animTickTimer = null;
var SPEED_TICK_MS = { '0.5x': 200, '1x': 100, '2x': 50, '4x': 25 };
var ANIM_STEP_YR = 5;

function _animStop(reset){
  if(_animTickTimer){ clearTimeout(_animTickTimer); _animTickTimer = null; }
  state.animating = false;
  if(reset && typeof window._clearSliderYear === 'function') window._clearSliderYear();
  syncZoneD();
}

function _animTick(){
  if(!state.animating) return;
  if(typeof window._setSliderYear !== 'function'){ _animStop(false); return; }
  var range = window._YR_RANGE || { MIN:500, MAX:2000 };
  var cur = (typeof window.activeYear === 'number' && window.activeYear !== null) ? window.activeYear : range.MIN;
  var next = cur + ANIM_STEP_YR;
  if(next >= range.MAX){
    // Pin slider at MAX, pause animation, KEEP last activePerson + slider position (no reset)
    window._setSliderYear(range.MAX);
    _animStop(false);
    return;
  }
  window._setSliderYear(next);
  var ms = SPEED_TICK_MS[state.speed] || 100;
  _animTickTimer = setTimeout(_animTick, ms);
}

function _animStart(){
  if(_animTickTimer){ clearTimeout(_animTickTimer); _animTickTimer = null; }
  var range = window._YR_RANGE || { MIN:500, MAX:2000 };
  // Begin from current year if in range; otherwise from MIN
  var cur = (typeof window.activeYear === 'number' && window.activeYear !== null) ? window.activeYear : null;
  if(cur === null || cur >= range.MAX) {
    if(typeof window._setSliderYear === 'function') window._setSliderYear(range.MIN);
  }
  state.animating = true;
  syncZoneD();
  _animTick();
}

function bindZoneD(){
  document.getElementById('zdAnimate').addEventListener('click', function(){
    var rules = ZONE_D_RULES[state.activeTab] || {};
    if(!rules.animate) return;
    var api = _activeViewApi;
    // View-specific animation delegation (e.g. RELATIONS drives its own engine).
    if(api && typeof api.animateStart === 'function' && typeof api.animatePause === 'function'){
      if(state.animating){
        api.animatePause();
        state.animating = false;
        console.log('animate paused for ' + state.activeTab + ' (view-driven)');
      } else {
        api.animateStart();
        state.animating = true;
        console.log('animate started for ' + state.activeTab + ' (view-driven)');
      }
      syncZoneD();
      return;
    }
    // Fallback: shell year-driven engine (TIMELINE)
    if(state.animating){
      if(_animTickTimer){ clearTimeout(_animTickTimer); _animTickTimer = null; }
      state.animating = false;
      console.log('animate paused for ' + state.activeTab);
      syncZoneD();
    } else {
      _animStart();
      console.log('animate started for ' + state.activeTab);
    }
  });
  document.getElementById('zdSpeed').addEventListener('click', function(){
    var rules = ZONE_D_RULES[state.activeTab] || {};
    if(!(rules.animate && state.animating)) return;
    var seq = ['0.5x','1x','2x','4x'];
    var i = seq.indexOf(state.speed);
    state.speed = seq[(i+1) % seq.length];
    var api = _activeViewApi;
    if(api && typeof api.animateSetSpeed === 'function'){
      api.animateSetSpeed(state.speed);
    }
    syncZoneD();
  });
  document.getElementById('zdBack').addEventListener('click', function(){ if(navHistory.back.length) history.back(); });
  document.getElementById('zdForward').addEventListener('click', function(){ if(navHistory.forward.length) history.forward(); });
  window.addEventListener('popstate', function(e){
    var sh = document.getElementById('appShell');
    if(!sh || sh.hidden) return;
    if(!(e.state && typeof e.state.ga === 'number')){
      // Entry with no step number (written by old code or an outside link).
      // Never treat it as "step 0" — that unwinds the whole trail to TIMELINE.
      // Re-stamp it as the current step and stay where we are.
      try { history.replaceState({ga:_gaCurrent}, '', location.hash || ''); } catch(e2){}
      return;
    }
    var target = e.state.ga;
    _navTrace('pop ' + _gaCurrent + ' -> ' + target + ' back=' + navHistory.back.length + ' fwd=' + navHistory.forward.length);
    var steps;
    if(target < _gaCurrent){
      steps = _gaCurrent - target; _gaCurrent = target;
      while(steps-- > 0 && navHistory.back.length){ navBack(); }
    } else if(target > _gaCurrent){
      steps = target - _gaCurrent; _gaCurrent = target;
      while(steps-- > 0 && navHistory.forward.length){ navForward(); }
    }
  });
  // Tips for each view are not written yet: hide the button so no placeholder text shows (10 Nov 2026).
  var _zdTip = document.getElementById('zdTip'); if(_zdTip) _zdTip.style.display = 'none';
}

// ---------- User pill (Sign out dropdown) ----------
function bindUserPill(){
  var btn = document.getElementById('userPill');
  var dd  = document.getElementById('userDropdown');
  if(!btn || !dd) return;
  btn.addEventListener('click', function(e){
    e.stopPropagation();
    dd.hidden = !dd.hidden;
    var td = document.getElementById('toolsDropdown'); if(td) td.hidden = true;
  });
  document.addEventListener('click', function(e){
    if(!dd.hidden && !dd.contains(e.target) && e.target !== btn) dd.hidden = true;
  });
  dd.querySelectorAll('.menu-item').forEach(function(item){
    item.addEventListener('click', function(){
      dd.hidden = true;
      var act = item.dataset.action;
      if(act === 'signout'){
        if(window.GoldArkAuth && typeof window.GoldArkAuth.signOut === 'function'){
          window.GoldArkAuth.signOut().catch(function(e){ console.error('[shell] signOut error', e); });
        }
        showEntry();
      }
    });
  });
}

// ---------- Tools dropdown ----------
function bindTools(){
  var btn = document.getElementById('toolsBtn');
  var dd  = document.getElementById('toolsDropdown');
  if(!btn || !dd) return;
  btn.addEventListener('click', function(e){
    e.stopPropagation();
    dd.hidden = !dd.hidden;
    // close ⋯ menu if open
    var md = document.getElementById('menuDropdown'); if(md) md.hidden = true;
  });
  document.addEventListener('click', function(e){
    if(!dd.hidden && !dd.contains(e.target) && e.target !== btn) dd.hidden = true;
  });
  // Strip the locked styling and lock emoji from items the current user can use.
  // Re-runs whenever auth state changes.
  function _refreshToolsLockState(){
    var user = window.GoldArkAuth && window.GoldArkAuth.getCurrentUser && window.GoldArkAuth.getCurrentUser();
    var signedIn = !!user;
    var isContrib = !!(user && (user.role === 'contributor' || user.role === 'admin'));
    dd.querySelectorAll('.menu-item').forEach(function(item){
      var key = item.dataset.lock;
      if(!key) return;
      var unlocked = false;
      if(key === 'correction'){ unlocked = isContrib; }
      else { unlocked = signedIn; } // share / snapshot / feedback unlock at any signed-in tier
      item.classList.toggle('locked', !unlocked);
      item.textContent = item.textContent.replace(/\s*🔒\s*$/, '').trim();   // 🔒 comes from CSS
    });
  }
  _refreshToolsLockState();
  if(window.GoldArkAuth && typeof window.GoldArkAuth.onStateChange === 'function'){
    window.GoldArkAuth.onStateChange(function(){ _refreshToolsLockState(); });
  }
  dd.querySelectorAll('.menu-item').forEach(function(item){
    item.addEventListener('click', function(){
      dd.hidden = true;
      var act = item.dataset.action;
      var key = item.dataset.lock;

      // Locked items: send guests to the sign-in / sign-up modal.
      // After sign-in (free account), the action runs.
      if(item.classList.contains('locked')){
        var actionLabel = (key || 'this feature').replace(/^./, function(c){ return c.toUpperCase(); });
        if(typeof window.requireTester === 'function'){
          window.requireTester(actionLabel, function(){
            // Contributor-gated action — needs role check
            if(key === 'correction'){
              if(window.GoldArkAuth && window.GoldArkAuth.isContributor()){
                _runTool(act, key);
              } else {
                openModal('Contributor access', 'Suggest Correction is open to contributors. Contact us via Feedback to request contributor access.');
              }
              return;
            }
            // Signed in now — run the tool they asked for.
            _runTool(act, key);
          });
        } else {
          openModal('Sign in required', 'Please sign in to use ' + actionLabel + '.');
        }
        return;
      }

      _runTool(act, key);
    });
  });
  function _runTool(act, key){
      if(act === 'tour'){
        if(window.InformationPanel) window.InformationPanel.open(state.activeTab);
      } else if(act === 'updates'){
        // Real feed: data/updates.json (written by the Study Room upload script).
        openModal('Updates', 'Loading…');
        fetch(dataUrl('data/updates.json')).then(function(r){ return r.ok ? r.json() : []; }).catch(function(){ return []; })
          .then(function(list){
            var mb = document.getElementById('modalBody'); if(!mb) return;
            if(!Array.isArray(list) || !list.length){ mb.textContent = 'No updates yet.'; return; }
            mb.textContent = '';
            list.slice().reverse().forEach(function(u){
              var row = document.createElement('div');
              row.style.cssText = 'padding:6px 0;border-bottom:1px solid rgba(212,175,55,0.15)';
              var d = document.createElement('span'); d.style.cssText = 'color:var(--gold);margin-right:10px;font-size:12px'; d.textContent = u.date || '';
              var t = document.createElement('span'); t.textContent = u.text || '';
              row.appendChild(d); row.appendChild(t); mb.appendChild(row);
            });
          });
      } else if(act === 'community'){
        window.open('https://goldark.discourse.group', '_blank', 'noopener');
      } else {
        if(act === 'feedback' || key === 'feedback'){
          if(window.GoldArkFeedback && typeof window.GoldArkFeedback.open === 'function'){
            window.GoldArkFeedback.open();
          } else {
            console.warn('[tools] feedback opener not loaded');
          }
        } else if(act === 'snapshot' || key === 'snapshot'){
          if(window.GoldArkSnapshot && typeof window.GoldArkSnapshot.capture === 'function'){
            window.GoldArkSnapshot.capture();
          } else {
            console.warn('[tools] snapshot not loaded');
          }
        } else if(act === 'export' || key === 'export'){
          if(window.GoldArkExport && typeof window.GoldArkExport.open === 'function'){
            window.GoldArkExport.open();
          } else {
            console.warn('[tools] export not loaded');
          }
        } else if(act === 'share' || key === 'share'){
          if(window.GoldArkShare && typeof window.GoldArkShare.open === 'function'){
            window.GoldArkShare.open();
          } else {
            console.warn('[tools] share not loaded');
          }
        } else if(act === 'print' || key === 'print'){
          if(window.GoldArkPrint && typeof window.GoldArkPrint.open === 'function') window.GoldArkPrint.open();
        } else if(key === 'correction'){
          // Suggest Correction (12 Nov 2026): opens the correction form for the figure on screen.
          var _au = window.GoldArkAuth;
          if(!(_au && typeof _au.isContributor === 'function' && _au.isContributor())){
            openModal('Contributor access', 'Suggest Correction is open to contributors. Contact us via Feedback to request contributor access.');
            return;
          }
          var _vis = function(el){ return !!(el && el.offsetParent !== null); };
          var _oneBtn = document.querySelector('.one-correction-btn');
          var _star = document.getElementById('favToggleBtn');
          if(_vis(_oneBtn)){
            _oneBtn.click();
          } else if(_vis(_star) && _star.dataset.slug && typeof window._gaOpenCorrectionModal === 'function'){
            window._gaOpenCorrectionModal({ figureSlug: _star.dataset.slug, figureName: _star.dataset.name || '' });
          } else {
            openModal('Suggest Correction', 'Open a figure first (a card on TIMELINE, or a page in ONE), then choose Suggest Correction.');
          }
        } else {
          console.log('[tools] ' + (act || key));
        }
      }
  }
}

// ---------- Modals ----------
function openModal(title, body){
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').textContent = body;
  document.getElementById('modalBackdrop').hidden = false;
}
function bindModal(){
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalBackdrop').addEventListener('click', function(e){
    if(e.target.id === 'modalBackdrop') closeModal();
  });
}
function closeModal(){ document.getElementById('modalBackdrop').hidden = true; }

// ---------- Entry buttons ----------
function bindEntry(){
  document.getElementById('btnGuest').addEventListener('click', function(){
    setUserTier('visitor');
    setUserRole('user');
    setUserDisplayName(null);
    showShell();
  });
  document.getElementById('btnSignIn').addEventListener('click', function(){
    if(typeof window._gaOpenAuthModal === 'function'){
      window._gaOpenAuthModal();
    } else {
      console.warn('[shell] auth modal not ready — gate.js still loading');
    }
  });
  document.getElementById('flagHome').addEventListener('click', showEntry);
}

// ---------- Firebase auth state subscription ----------
function _entryDoorVisible(){
  var ed = document.getElementById('entryDoor');
  return !!(ed && !ed.hidden);
}
function _hideEntryDoor(){
  document.getElementById('entryDoor').hidden = true;
  document.getElementById('appShell').hidden = false;
  _gaSeq = 0; _gaCurrent = 0;
  // Deep-link: if the address names a real view, open THAT view (not TIMELINE).
  var _raw = (location.hash || '').replace(/^#/, '');
  var _viewPart = _raw.split('?')[0].split('&')[0].toLowerCase();
  // USUL is no longer a tab — old #finance links go to its own page.
  if(_viewPart === 'finance'){ location.replace('usul.html'); return; }
  var _target = '';
  for(var _i = 0; _i < ALL_TABS.length; _i++){
    if(ALL_TABS[_i].toLowerCase() === _viewPart){ _target = ALL_TABS[_i]; break; }
  }
  if(_target){
    _navCurHash = location.hash;
    try { history.replaceState({ga:0}, '', location.hash); } catch(e){}
    state.activeTab = _target;
    setActiveTab(_target, { skipHistory: true });
    return;
  }
  try { history.replaceState({ga:0}, '', location.pathname + location.search); } catch(e){ location.hash = ''; }
  state.activeTab = 'TIMELINE';
  setActiveTab('TIMELINE');
}

function _wireGoldArkAuth(){
  if(!window.GoldArkAuth || typeof window.GoldArkAuth.onStateChange !== 'function'){
    console.warn('[shell] GoldArkAuth not available');
    return;
  }
  window.GoldArkAuth.onStateChange(function(user){
    if(user){
      var tier = user.tier || 'tester';
      var role = user.role || 'user';
      setUserTier(tier);
      setUserRole(role);
      setUserDisplayName(user.displayName || user.email || '');
      if(_entryDoorVisible()) _hideEntryDoor();
    } else {
      setUserTier('visitor');
      setUserRole('user');
      setUserDisplayName(null);
    }
  });
}
function _bindAuth(){
  if(window.GoldArkAuth){
    _wireGoldArkAuth();
  } else {
    document.addEventListener('gold-ark-auth-ready', _wireGoldArkAuth, { once: true });
  }
}

// ---------- Global font scale ----------
function bindFontScale(){
  var KEY = 'gold-ark-font-scale';
  var MIN = 0.8, MAX = 2.0, STEP = 0.1;
  var cur = parseFloat(localStorage.getItem(KEY) || '1') || 1;
  cur = Math.max(MIN, Math.min(MAX, cur));

  if(!document.getElementById('shell-fs-css')){
    var st = document.createElement('style');
    st.id = 'shell-fs-css';
    st.textContent = ''
      + ':root{--content-font-scale:1}'
      + '.content-body{zoom:var(--content-font-scale)}'
      + '.fs-group{display:flex;align-items:center;gap:4px;margin-right:8px;background:rgba(14,20,32,.6);padding:3px 6px;border-radius:18px;border:1px solid rgba(123,157,196,.35)}'
      + '.fs-btn{background:transparent;color:#7B9DC4;border:1px solid #7B9DC4;border-radius:14px;padding:3px 9px;font-size:12px;font-weight:700;cursor:pointer;font-family:Lato,sans-serif;letter-spacing:.02em;line-height:1;transition:.15s}'
      + '.fs-btn:hover{background:rgba(123,157,196,0.15);border-color:#A8BCD9;color:#A8BCD9}'
      + '.fs-btn:disabled{opacity:.35;cursor:default}'
      + '.fs-lbl{color:#c9a961;font-size:11px;font-weight:700;font-family:Lato,sans-serif;min-width:34px;text-align:center}';
    document.head.appendChild(st);
  }

  function injectBtns(){
    if(document.getElementById('fsGroup')) return true;
    var anchor = document.getElementById('toolsBtn');
    var parent = anchor && anchor.parentNode;
    if(!parent) parent = document.querySelector('.row1-right');
    if(!parent) parent = document.querySelector('.zone-a-row1');
    if(!parent) parent = document.querySelector('.zone-a');
    if(!parent) return false;
    var grp = document.createElement('div');
    grp.id = 'fsGroup';
    grp.className = 'fs-group';
    grp.innerHTML = '<button class="fs-btn" id="fsMinus" title="Smaller text">A−</button>'
      + '<span class="fs-lbl" id="fsLbl">100%</span>'
      + '<button class="fs-btn" id="fsPlus" title="Larger text">A+</button>';
    if(anchor && anchor.parentNode === parent) parent.insertBefore(grp, anchor);
    else parent.insertBefore(grp, parent.firstChild);
    return true;
  }

  function bindClicks(){
    var minus = document.getElementById('fsMinus');
    var plus  = document.getElementById('fsPlus');
    if(minus && !minus._fsBound){ minus._fsBound = true; minus.addEventListener('click', function(){ cur = Math.max(MIN, +(cur - STEP).toFixed(2)); apply(); }); }
    if(plus  && !plus._fsBound){  plus._fsBound  = true; plus.addEventListener('click',  function(){ cur = Math.min(MAX, +(cur + STEP).toFixed(2)); apply(); }); }
  }

  function apply(){
    document.documentElement.style.setProperty('--content-font-scale', cur);
    var lbl = document.getElementById('fsLbl');
    if(lbl) lbl.textContent = Math.round(cur*100) + '%';
    var minus = document.getElementById('fsMinus');
    var plus  = document.getElementById('fsPlus');
    if(minus) minus.disabled = (cur <= MIN + 0.001);
    if(plus)  plus.disabled  = (cur >= MAX - 0.001);
    localStorage.setItem(KEY, String(cur));
    try{ window.dispatchEvent(new CustomEvent('content-font-scale-change', {detail:{scale:cur}})); }catch(e){}
  }

  // Try inject now and on retries (zone-a may render slightly later)
  var ok = injectBtns(); bindClicks(); apply();
  if(!ok){
    var tries = 0;
    var iv = setInterval(function(){
      tries++;
      if(injectBtns() || tries > 20){ clearInterval(iv); bindClicks(); apply(); }
    }, 200);
  }
}

// ---------- Boot ----------
document.addEventListener('DOMContentLoaded', function(){
  buildTabs();
  // Journey index is needed by ONE / TIMELINE / YEAR to decide whether a figure
  // gets a follow affordance, so warm it at boot (matches FOLLOW's eager model).
  try { window._preloadJourneyIndex(); } catch(e){}
  // INFORMATION button (beside the logo) — opens the panel on the active view's page.
  var _infoBtn = document.getElementById('infoBtn');
  if(_infoBtn){
    _infoBtn.addEventListener('click', function(){
      if(window.InformationPanel) window.InformationPanel.toggle(state.activeTab);
    });
  }
  // The welcome tour is gone; clear its one-time flag left in returning browsers.
  try { localStorage.removeItem('gold-ark-tour-seen'); } catch(e){}
  bindEntry();
  bindUserPill();
  bindTools();
  document.addEventListener('gold-ark-lang-changed', function(){
    _renderUserPill();
    // DO NOT rebuild Zone B — it destroys buttons that views (e.g. start.js)
    // bind their click handlers to. The data-i18n walker translates labels
    // in place without touching the DOM nodes.
    requestAnimationFrame(function(){
      requestAnimationFrame(function(){
        if (typeof _centerActiveTab === 'function') _centerActiveTab();
      });
    });
    if (window.GoldArkI18n && typeof window.GoldArkI18n.applyDomTranslations === 'function'){
      window.GoldArkI18n.applyDomTranslations();
    }
  });
  setUserTier('visitor');
  setUserRole('user');
  setUserDisplayName(null);
  _bindAuth();
  bindModal();
  bindZoneD();
  bindFontScale();
});
})();
