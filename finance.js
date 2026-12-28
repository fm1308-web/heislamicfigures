/* ─────────────────────────────────────────────────────────────
   FINANCE view — PRIVATE Islamic-finance provenance timeline.
   window.FinanceView = { mount, unmount, showHtw }

   Demonstration-grade, UNVERIFIED data loaded verbatim from
   bv-app/data/Finance/. Nothing here is added, corrected, or
   re-sourced. Confidence badges map the data's assurance field:
     verified    -> Our entry: firm (green)
     plausible   -> Our entry: not re-checked (amber)
     needs_check -> Placeholder (grey)
   The word "verified" is never printed anywhere in the UI.

   Coordinate model mirrors THINK: fixed vertical gold stem at
   STEM_X, CE marks left / Hijri marks right, piecewise-linear
   _finYrToY, era bands on the right, concept-family arcs as
   cubic-bézier bulges off the stem.
   ───────────────────────────────────────────────────────────── */

// Standalone-only stub: define window.openStartAtVerse ONLY if the real app hasn't already,
// so the real app's Qur'an cross-link function is never overwritten.
if(typeof window.openStartAtVerse !== 'function'){
  window.openStartAtVerse = function(){ /* no-op in standalone — the app supplies the real START cross-link */ };
}

window.FinanceView = (function(){
  'use strict';

  // ── Data cache-bust version — bump this ONE constant on every data reship. ──
  var DATA_V = '17';

  // ── Layout constants (mirror THINK) ──
  var STEM_X = 500, ROW_H = 34, PAD = 30, PRESENT = 2025;   // compact single-line rows (title + chip only; detail lives in DETAILS)

  // ── Confidence mapping — NEVER print the raw assurance word ──
  var CONF = {
    verified:    { key:'est', label:'Our entry: firm',  color:'#2ECC71' },
    plausible:   { key:'ill', label:'Our entry: not re-checked', color:'#F59E0B' },
    needs_check: { key:'plc', label:'Our entry: incomplete',  color:'#8A94A2' }
  };
  function _conf(a){ return CONF[a] || CONF.needs_check; }
  var CONF_LABELS = ['Our entry: firm','Our entry: not re-checked','Our entry: incomplete'];
  // Beside the Qur'an the tag rates OUR LINK to the verse, never the Qur'an (Adam, 26 Dec 2026).
  function _linkBadge(a){ var c = _conf(a); return '<span class="fin-badge fin-badge-'+c.key+'">'+c.label.replace('Our entry', 'Our link')+'</span>'; }

  var SECTS   = ['Sunni','Shia'];
  // Apostrophes here are ASCII (') to match the data's tradition_tags exactly.
  var SCHOOLS = ['Hanafi','Maliki','Shafi\'i','Hanbali','Ja\'fari'];

  // ── Tradition-category colors: Global framework vs Madhab/tradition ──
  // Global framework (AAOIFI, IFSB, etc.) = neutral, cross-madhab
  // Madhab/school = distinct colors for each school
  // Movement/tradition_app = secondary tradition indicator
  var TRAD_COLORS = {
    'global-framework':  '#8A94A2',  // neutral gray — regulators, standards bodies
    'sunni-hanafi':      '#6366F1',  // indigo
    'sunni-maliki':      '#8B5CF6',  // violet
    'sunni-shafi':       '#D946EF',  // fuchsia
    'sunni-hanbali':     '#EC4899',  // pink
    'shia-jafari':       '#14B8A6',  // teal — Ja'fari/Shia
    'revelation':        '#D1D5DB',  // light gray — Qur'an, hadith, untagged
    'other':             '#6B7280',  // medium gray — movements, tradition_app without madhab
    'sunni':             '#B45309'   // amber-brown — Sunni, school not stated (PEOPLE/BOOKS lines, 26 Nov 2026)
  };

  function _tradCategory(r){
    // Determine which tradition-color category a row belongs to.
    // Returns a key from TRAD_COLORS.
    if(!r) return 'revelation';
    var sect = r.sect || '', school = r.school || '', movement = r.movement || '';

    // Global framework (institution with no sect/school/movement tags)
    if(r.entity_type === 'institution') return 'global-framework';

    // Revelation/untagged (Qur'an, hadith, no tradition tags)
    if(r.entity_type === 'revelation') return 'revelation';
    if(!sect && !school && !movement && !(r.tradition_app||'')) return 'revelation';

    // Madhab schools (sect="Sunni" with school tag)
    if(sect === 'Sunni'){
      if(school === 'Hanafi') return 'sunni-hanafi';
      if(school === 'Maliki') return 'sunni-maliki';
      if(school === 'Shafi\'i') return 'sunni-shafi';
      if(school === 'Hanbali') return 'sunni-hanbali';
    }

    // Shia / Ja'fari
    if(sect === 'Shia' || school === 'Ja\'fari') return 'shia-jafari';

    // Movement or tradition_app (without a madhab)
    if(movement || (r.tradition_app && sect !== 'Sunni')) return 'other';

    // Default
    return 'revelation';
  }

  // Display-only cleaning: hides our own record notes (file names, "in app", check dates) from readers.
  // The data files are NOT changed. Tested on all rows: factory-scripts\usul_clean_text_test_20261126.js
  var _PUB_INTERNAL = /\.txt|\.pdf|\.json|\b[TB]\d{3}\b|Standards\/|\bin (the )?app\b|\bapp file\b|this session|earlier session|\bfile\b|^\d{4}-\d{2}-\d{2}$/i;
  var _PUB_CODE = /F\d{4}|\.json|\.txt|\.pdf|TK_|batch\d|extract\b|_extract|this session|\bAdam (asked|said|wants|approved|decided|supplied)\b|project rule|\bthe app\b|\bin app\b|\bL\d{3}\b|\bDV\d{2}\b/i;
  var _LINK_RE = /(?:https?:\/\/|www\.)[^\s;,<>"'()\]]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,6}\/[^\s;,<>"'()\]]*/gi;
  function _pubClean(s){
    return String(s==null?'':s)
      .replace(/\s*[—–-]+\s*both in the app/gi,'')
      .replace(/\s*\(([^()]*)\)/g,function(m,inner){
        if(!_PUB_INTERNAL.test(inner) && !/\.txt|\.pdf|\.json|\d{4}-\d{2}-\d{2}/i.test(inner)) return m;
        var keep=inner.split(/\s*;\s*|,\s+/).filter(function(p){ return p && !_PUB_INTERNAL.test(p) && !/\d{4}-\d{2}-\d{2}/.test(p); });
        return keep.length ? ' ('+keep.join(', ')+')' : '';
      })
      .replace(/\s*[-—–]?\s*full text in \S+\.(txt|pdf|json)\b/gi,'')
      .replace(/\s+(from|in)\s+\S+\.(txt|pdf|json)\b/gi,'')
      .replace(/\s+on disk\b/gi,'')
      .replace(/,?\s*read( verbatim)?\s+\d{4}-\d{2}-\d{2}\.?/gi,'')
      .replace(/\s+\d{4}-\d{2}-\d{2}\b/g,'')
      // web addresses never sit inside reader text — they become Source buttons (_srcBtns)
      .replace(_LINK_RE, '').replace(/\(\s*\)/g,'').replace(/\s+(at|see|via)\s*([.;,)]|$)/gi,'$2')
      // record codes: drop brackets holding only codes, then turn any other code into its name (exact lookup only)
      .replace(/\s*\((?:links\s+)?(?:[BSET]\d{3}|C\d{2}|F\d{4})(?:(?:,\s*|\s+|\s*\/\s*)(?:[BSET]\d{3}|C\d{2}|F\d{4}))*\)/g,'')
      .replace(/\b(?:[BSET]\d{3}|C\d{2})\b/g, function(m){ return _idName(m) || m; })
      .replace(/\s{2,}/g,' ').replace(/\s+([,.;:])/g,'$1')
      // a removed web address or date must not leave its comma behind
      .replace(/,\s*;/g,';').replace(/\b(Source|note):\s*[,;]\s*/g,'$1: ').replace(/^\s*[,;]\s*(\S)/,function(m,c){ return c.toUpperCase(); }).trim();
  }
  function _idName(id){
    try {
      var c = id.charAt(0), x;
      if(c === 'S') x = _idx.scholar[id] && _idx.scholar[id].name;
      else if(c === 'B') x = _idx.book[id] && (_idx.book[id].title_english || _idx.book[id].title_original);
      else if(c === 'E') x = _idx.event[id] && _idx.event[id].event;
      else if(c === 'C') x = _idx.contract[id] && _idx.contract[id].name;
      else if(c === 'T') x = _idx.term[id] && _idx.term[id].term_english;
      return x || '';
    } catch(e){ return ''; }
  }
  // Long text: same cleaning, then drop any sentence that still names a file or record code.
  function _pubLong(s){
    // Split only at a sentence end followed by a space, so "3.5" or "U.S." stay whole (26 Nov: the old
    // match() pattern silently dropped "3." from "3.5 billion").
    var parts=_pubClean(s).split(/(?<=[.!?])\s+/);
    return parts.filter(function(p){ return p && !_PUB_CODE.test(p); }).join(' ').trim();
  }
  // Long text as short book-style paragraphs (3 sentences each). Cleaned first with _pubLong.
  function _paras(s, cls){
    var t = _pubLong(s); if(!t || /^not found\.?$/i.test(t)) return '';
    var ss = t.split(/(?<!\b(?:Dr|Mr|Mrs|St|vol|Vol|vols|no|No|ed|eds|pp|cf|[A-Za-z])\.)(?<=[.!?]["”')\]]?)\s+(?=["“(]?[A-Z؀-ۿ])/);
    var out = [];
    for(var i = 0; i < ss.length; i += 3) out.push(ss.slice(i, i + 3).join(' '));
    return out.map(function(p){ return '<p class="'+(cls || 'fin-para')+'">'+_esc(p)+'</p>'; }).join('');
  }
  // Web links held in a record's own notes, shown ONLY as "Source" buttons (the notes text itself is never shown).
  function _srcBtns(){
    var s = Array.prototype.slice.call(arguments).map(function(x){ return x == null ? '' : String(x); }).join(' \n ');
    var re = new RegExp(_LINK_RE.source, 'gi'), m, seen = {}, out = [];
    while((m = re.exec(s))){
      var u = m[0].replace(/[.:]+$/, '');
      if(!/^https?:\/\//i.test(u)) u = 'https://' + u;
      if(seen[u]) continue; seen[u] = 1;
      var host = ''; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch(e){ continue; }
      if(/localhost|r2\.dev|workers\.dev|pages\.dev|goldark/i.test(host)) continue;
      seen[host] = (seen[host] || 0) + 1;
      if(seen[host] > 1) host += ' (' + seen[host] + ')';
      var tg = s.slice(Math.max(0, m.index - 50), m.index).match(/\[([A-Za-z][A-Za-z \/&-]{1,38})\]\s*(?:::)?\s*$/);
      out.push('<a class="fin-src-btn" href="'+_esc(u)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">Source ↗ '
             + _esc(host) + (tg ? ' · ' + _esc(tg[1].trim()) : '') + '</a>');
    }
    return out.length ? '<div class="fin-src-row">'+out.join('')+'</div>' : '';
  }
  // Story block for any record: paragraphs + Source buttons at the end.
  function _storyHtml(rec, head){
    // A person's life story (bio_full) with its own listed sources; the record's notes are not used for it.
    if(rec && rec.bio_full && !rec.detail_long){
      var bp = String(rec.bio_full).split(/\n\s*\n/).map(function(x){ return _paras(x.trim()); }).join('');
      var bl = (rec.bio_sources || []).map(function(x){ return x && x.url; }).filter(Boolean);
      if(!bl.length && rec.bio_full_url) bl = [rec.bio_full_url];
      var bb = _srcBtns(bl.join(' '));
      return (bp || bb) ? ((head ? '<div class="fin-hub-sec">Life</div>' : '') + bp + bb) : '';
    }
    var p = _paras(rec && rec.detail_long), b = _srcBtns(rec && rec.internal_ref, rec && rec.detail_long, rec && rec.detail, rec && rec.significance, rec && rec.description);
    if(!p && !b) return '';
    return (head ? '<div class="fin-hub-sec">'+head+'</div>' : '') + p + b;
  }
  // Books written as this row's own work: exact title match, or the row's finance scholar id. No guessing by name.
  function _rowBooks(r){
    var bs = (D && D.books) || [], wt = String(r.work_title||'').trim(), fid = r.finance_scholar_id || '';
    return bs.filter(function(b){
      return (wt && (b.title_original === wt || b.title_english === wt)) || (fid && b.author_id === fid) || (r.book_id && b.id === r.book_id);
    });
  }

  var NOTICE = 'Open test version — demonstration data. Nothing here is independently checked. '
             + 'Illustrative only. Qualified Shariah-scholar review is a separate, later stage. Not certified.';

  // Era bands (same set THINK/BOOKS use); local copy so FINANCE is standalone.
  var FIN_ERAS = [
    {name:'Prophetic Era',      start:-4000, end:632,  dates:'Before 632 CE', glow:'210,170,50'},
    {name:'Rashidun',           start:632,   end:661,  dates:'632–661 CE',   glow:'60,160,90'},
    {name:'Umayyad',            start:661,   end:750,  dates:'661–750 CE',   glow:'50,180,180'},
    {name:'Abbasid Golden Age', start:750,   end:1258, dates:'750–1258 CE',  glow:'70,130,210'},
    {name:'Post-Mongol',        start:1258,  end:1501, dates:'1258–1501 CE', glow:'180,60,60'},
    {name:'Gunpowder Empires',  start:1501,  end:1800, dates:'1501–1800 CE', glow:'50,140,90'},
    {name:'Colonial & Reform',  start:1800,  end:1950, dates:'1800–1950 CE', glow:'200,150,60'},
    {name:'Contemporary',       start:1950,  end:2025, dates:'1950–Present', glow:'80,160,200'}
  ];

  var ORIGIN_YEARS = {
    'Prophetic/Companion':610, 'Prophetic':610, 'Prophetic/early fiqh':630, 'Prophetic (aqilah)':610,
    'early fiqh':750, 'medieval':1100, 'modern':1950, 'modern (classical sakk root)':1950,
    'Qur’anic':610, "Qur'anic":610, "Qur'anic (2:283)":610
  };
  function _originYear(p){
    if(ORIGIN_YEARS[p] != null) return ORIGIN_YEARS[p];
    var s = String(p||'').toLowerCase();
    if(s.indexOf('prophet')>=0 || s.indexOf('qur')>=0) return 610;
    if(s.indexOf('early fiqh')>=0) return 750;
    if(s.indexOf('medieval')>=0) return 1100;
    if(s.indexOf('modern')>=0) return 1950;
    return 900;
  }

  // ── State ──
  var D = null, _idx = {}, _entries = [];
  var WORD_COLORS = {}, CONTRACT_COLORS = {};   // data-driven term-lifeline palettes (built at load from D.terms)
  var _spineById = {};                          // crosslinks_spine edges indexed under BOTH endpoints (from/to)
  var _mounted = false, _sel = null, _docClick = null, _docKey = null;
  var _showCE = true, _showHijri = true;
  var _mode = 'home';       // home | ladder | lecture | timeline — JS-only, not stored
  var _readerCode = '';     // STANDARDS reader page: currently open standard code
  var _navStack = [];       // USUL page history for the toolbar Back button
  var _readerReturn = 'standards'; // STANDARDS reader: page to return to on Back
  var _ladSel = null;       // LADDER: id of the currently selected lineage row (hub)
  var _qSel   = null;       // HOME: id of the currently selected Qur'an-word card (hub)
  var _lecTopic = { kind:'master' };  // LECTURE: {kind:'master'} | {kind:'contract',id} | {kind:'word',id}
  var _stdSel  = null;      // STANDARDS: code of the currently selected standard row (hub)
  var _repSel  = null;      // REPORT: { idx, rec } of the open item drilled into the Details hub
  var _repActions = {};     // REPORT: scholar traffic-light choice per open-item id ('accept'|'hold'|'refer') — session only, never persisted
  var _repCase = null;      // REPORT: the business case currently selected in the CASE dropdown (null → default D.demo_case)
  var _repFabIdx = null;    // REPORT: index into D.compliance_reports of the selected FAB per-document report (null → none)
  var _fabSel  = null;      // REPORT/FAB: index of the FAB open item drilled into the panel (null → none)
  var _ruleSel = null;      // REPORT/FAB: rule_id of the rule-checklist row drilled into the panel (null → none)
  var _liveDoc = null;      // UPLOAD: { name, pages, text } of the extracted PDF — session only, never stored/sent
  var _docHighlight = null; // UPLOAD: quote to highlight + scroll to when jumping from a report
  var _liveCase = null;     // REPORT: AI-generated live report object (replaced on each run; kept in localStorage until archived)
  var _liveSeqNext = 0;     // REPORT: counter for live-case numbering (0 → 10.70, 1 → 10.71, …); restored with the stored live case
  var _runTick = null;      // REPORT: setInterval id of the live-run timer (cleared on success / failure / unmount)
  var _pipe = null;         // REPORT: tiered live-review pipeline state { doc, tier1, tier2, tier3, usage:[], error, errorTier } — session only, reset per document
  var _famOpen = new Set(); // SETTINGS: family names currently expanded (accordion)
  var _famPillar = {};      // SETTINGS: { familyName: Set of selected pillars } — empty/missing Set = show all
  var _famDDOpen = null;    // SETTINGS: family whose in-page PILLAR dropdown panel is open (survives re-render)

  // LADDER stage colours (dark/gold-friendly). Also exposed as CSS vars.
  var STAGE_COLORS = {
    quran:              '#D4AF37',  // gold
    hadith:             '#4FD1C5',  // teal
    tafsir:             '#7C93A8',  // blue-grey
    classical_fiqh:     '#B8860B',  // bronze
    modern_codification:'#9DB86B',  // green-gold
    current_status:     '#C36A6A'   // muted red
  };
  function _stageName(st){
    var M = { quran:"Qur'an", hadith:'Hadith', tafsir:'Tafsir', classical_fiqh:'Classical fiqh',
      modern_codification:'Modern codification', current_status:'Current status',
      evidentiary_tier:'Evidence tier', cross_reference:'Cross-reference', structural_note:'Structural note',
      master_timeline:'Timeline' };
    return M[st] || String(st||'').replace(/_/g,' ');
  }
  var F = {
    conf:new Set(), sect:new Set(), school:new Set(), movement:new Set(),
    show:new Set(['scholars','books','events','lineage']), contract:new Set(), concepts:new Set(), pillar:new Set(), family:new Set(), qwords:new Set()
  };

  // ── Report-vetting scope (STANDARDS settings page) — persisted to localStorage ──
  var VET = { standards:new Set(), traditions:new Set(), confidence:'all' };
  var JURIS = new Set(['J01']);
  var _jurisInit = false;
  var VET_KEY = 'finproto_vet2';   // bumped from finproto_vet: multi-regulator standards reset scope, all new standards start selected
  function _vetAllCodes(){ return ((D && D.tracker && D.tracker.rows) || []).map(function(r){ return r.code; }); }
  function _vetSave(){
    try{ localStorage.setItem(VET_KEY, JSON.stringify({
      standards:  Array.from(VET.standards),
      traditions: Array.from(VET.traditions),
      confidence: VET.confidence
    })); }catch(e){}
  }
  function _vetInit(){
    var codes = _vetAllCodes(), saved = null;
    try{ var s = localStorage.getItem(VET_KEY); saved = s ? JSON.parse(s) : null; }catch(e){ saved = null; }
    if(saved && typeof saved === 'object'){                 // restore
      VET.standards  = new Set((saved.standards || []).filter(function(c){ return codes.indexOf(c) !== -1; }));
      VET.traditions = new Set(saved.traditions || []);
      VET.confidence = saved.confidence || 'all';
    } else {                                                // defaults: every standard selected, no traditions, all confidence
      VET.standards  = new Set(codes);
      VET.traditions = new Set();
      VET.confidence = 'all';
    }
  }
  function _vetReset(){
    VET.standards  = new Set(_vetAllCodes());
    VET.traditions = new Set();
    VET.confidence = 'all';
    _vetSave();
    if(_mode === 'standards') _renderStandards();
  }
  function _stdUpdateCount(){
    var el = document.getElementById('fin-vet-count');
    if(el) el.textContent = VET.standards.size + ' of ' + ((D && D.tracker && D.tracker.rows || []).length) + ' standards selected';
  }

  // ── Archived signed-off reports — persisted to localStorage (same pattern as VET) ──
  var ARCH_KEY = 'finance_archive_v1';   // JSON array of { id, savedAt, title, meta, html }
  var _archive = [];                     // in-memory copy
  var _archOpen = null;                  // id of the archive entry currently opened, or null for the list
  function _archInit(){
    try{ var s = localStorage.getItem(ARCH_KEY); var a = s ? JSON.parse(s) : null; _archive = Array.isArray(a) ? a : []; }
    catch(e){ _archive = []; }           // missing / corrupt → empty archive
  }
  // ── Last live case — kept across a refresh until it is archived (report object only; the document text is never stored) ──
  var LIVE_KEY = 'finance_live_case_v1';      // JSON { savedAt, seqNext, report }
  var LIVE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // older than 7 days → ignored and removed
  function _liveSave(){
    if(!_liveCase) return;
    try{ localStorage.setItem(LIVE_KEY, JSON.stringify({ savedAt: Date.now(), seqNext: _liveSeqNext, report: _liveCase })); }catch(e){}
  }
  function _liveClear(){ try{ localStorage.removeItem(LIVE_KEY); }catch(e){} }
  function _liveRestore(){
    try{
      var s = localStorage.getItem(LIVE_KEY); if(!s) return;
      var o = JSON.parse(s);
      if(!o || !o.report || typeof o.report !== 'object' || !(Date.now() - Number(o.savedAt || 0) <= LIVE_MAX_AGE)){ _liveClear(); return; }
      o.report._live = true;
      _liveCase = o.report;
      _liveSeqNext = Number(o.seqNext || 0);
    }catch(e){ _liveClear(); }          // corrupt → drop it
  }
  // Returns true when the archive actually reached localStorage, false when the write
  // failed (quota exceeded is the realistic case). Callers that ignore the value behave
  // exactly as before; the archive-time caller surfaces a visible warning.
  function _archSave(list){
    if(list) _archive = list;
    try{ localStorage.setItem(ARCH_KEY, JSON.stringify(_archive)); return true; }
    catch(e){ return false; }
  }
  // Visible failure notice — a silent drop would let a scholar believe a report was filed.
  function _archWarnFull(canvas){
    var msg = 'Archive is full — report NOT saved. Export or clear old archive entries.';
    try{
      var host = (canvas && canvas.querySelector('.fin-report')) || canvas
              || document.getElementById('finance-canvas');
      if(host){
        var old = host.querySelector('#fin-arch-full');
        if(old){ old.textContent = msg; return; }   // already showing — never stack duplicates
        var w = document.createElement('div');
        w.id = 'fin-arch-full';
        w.setAttribute('role', 'alert');
        w.style.cssText = 'margin:12px 0;padding:11px 14px;border:2px solid #B03A2E;'
          + 'border-radius:6px;background:#FBEDEB;color:#B03A2E;font-weight:700;'
          + 'font-size:14px;line-height:1.45;font-family:\'Source Sans 3\',system-ui,sans-serif;';
        w.textContent = msg;
        host.insertBefore(w, host.firstChild);
        return;
      }
    }catch(e){}
    try{ alert(msg); }catch(e2){}   // last resort — the user must not miss this
  }

  // ── Scholar determinations for the FAB compliance report — persisted to localStorage (same plain pattern) ──
  var SCH_KEY = 'finance_scholar_det_v1';   // object keyed by report_id + '::' + open-item id → { stance, rationale, scholar_name, date }
  var _schDet = {};
  function _schInit(){
    try{ var s = localStorage.getItem(SCH_KEY); var o = s ? JSON.parse(s) : null; _schDet = (o && typeof o === 'object') ? o : {}; }
    catch(e){ _schDet = {}; }               // missing / corrupt → empty
  }
  function _schSave(){ try{ localStorage.setItem(SCH_KEY, JSON.stringify(_schDet)); }catch(e){} }
  function _fabActiveReport(){
    if(_repFabIdx === 'live') return _liveCase || null;
    return (_repFabIdx !== null && D && D.compliance_reports) ? (D.compliance_reports[_repFabIdx] || null) : null;
  }
  function _schKeyFor(itemId){
    var rep = _fabActiveReport();
    var rid = (rep && rep.report_id) || 'FAB';
    return rid + '::' + itemId;
  }
  function _schGet(itemId){ return _schDet[_schKeyFor(itemId)] || null; }
  // Merge a patch into an item's determination; auto-stamp today's date the first time a stance OR rationale is saved.
  function _schUpdate(itemId, patch){
    var k = _schKeyFor(itemId);
    var cur = _schDet[k] || { stance:'', rationale:'', scholar_name:'', date:'' };
    for(var p in patch){ if(patch.hasOwnProperty(p)) cur[p] = patch[p]; }
    if(!cur.date && (cur.stance || cur.rationale)){
      var d = ''; try{ d = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' }); }catch(e){ d = ''; }
      cur.date = d;
    }
    _schDet[k] = cur;
    _schSave();
    if(_repFabIdx === 'live') _liveSave();   // keep the stored live case in step with its stances
    return cur;
  }

  // ── Live-demo API key — persisted to localStorage (same plain pattern; NEVER logged or written to any file) ──
  var API_KEY_LS = 'finance_api_key_v1';
  function _apiKeyGet(){ try{ return localStorage.getItem(API_KEY_LS) || ''; }catch(e){ return ''; } }
  function _apiKeySave(k){ try{ if(k) localStorage.setItem(API_KEY_LS, k); else localStorage.removeItem(API_KEY_LS); }catch(e){} }
  function _apiKeyClear(){ try{ localStorage.removeItem(API_KEY_LS); }catch(e){} }

  // ── Live-run provider + model selection — persisted (same plain pattern). Single source of truth for providers, models + pricing. ──
  var API_PROVIDER_LS = 'finance_api_provider_v1';
  var API_MODEL_LS = 'finance_api_model_v1';              // Anthropic keeps the original key; other providers append '_<provider>'
  var API_MODEL_CUSTOM_LS = 'finance_api_model_custom_v1_'; // + provider — typed model id, used instead of the list when non-empty
  var PROVIDERS = {
    anthropic: { label:'Claude (Anthropic)', def:'claude-sonnet-4-6', models:[
      { value:'claude-sonnet-4-6',          label:'Claude Sonnet 4.6' },
      { value:'claude-haiku-4-5-20251001',  label:'Claude Haiku 4.5' }
    ] },
    gemini:    { label:'Google Gemini', def:'gemini-2.5-flash', models:[
      { value:'gemini-2.5-flash',           label:'Gemini 2.5 Flash' },
      { value:'gemini-2.5-pro',             label:'Gemini 2.5 Pro' }
    ] },  // no pricing — the cost line shows tokens only
    // OpenAI-compatible providers (baseUrl set) share one request path in _aiCall.
    // cap = output-token ceiling sent as tokenParam; a typed model id uses capDefault. No pricing — tokens + costNote.
    openai:    { label:'OpenAI', def:'gpt-4.1', baseUrl:'https://api.openai.com/v1/chat/completions', tokenParam:'max_completion_tokens',
                 capDefault:16384, costNote:'· pricing: see your OpenAI account', models:[
      { value:'gpt-4.1',                    label:'GPT-4.1',      cap:32768 },
      { value:'gpt-4.1-mini',               label:'GPT-4.1 mini', cap:32768 },
      { value:'gpt-4o',                     label:'GPT-4o',       cap:16384 }
    ] },
    mistral:   { label:'Mistral', def:'mistral-large-latest', baseUrl:'https://api.mistral.ai/v1/chat/completions', tokenParam:'max_tokens',
                 capDefault:32768, costNote:'· pricing: see your Mistral account', models:[
      { value:'mistral-large-latest',       label:'Mistral Large', cap:32768 },
      { value:'mistral-small-latest',       label:'Mistral Small', cap:32768 }
    ] },
    deepseek:  { label:'DeepSeek', def:'deepseek-chat', baseUrl:'https://api.deepseek.com/chat/completions', tokenParam:'max_tokens',
                 capDefault:8192, costNote:'· pricing: see your DeepSeek account', models:[
      { value:'deepseek-chat',              label:'DeepSeek Chat', cap:8192 }
    ] }
  };
  // Price per MILLION tokens { in, out }. Any model listed above but absent here shows
  // no USD figure on the cost line — it points to console.anthropic.com instead.
  var LIVE_MODEL_PRICING = {
    'claude-sonnet-4-6':          { in:3, out:15 },
    'claude-haiku-4-5-20251001':  { in:1, out:5 }
  };
  function _apiProviderGet(){ try{ var p = localStorage.getItem(API_PROVIDER_LS); return (p && PROVIDERS[p]) ? p : 'anthropic'; }catch(e){ return 'anthropic'; } }
  function _apiProviderSave(p){ try{ if(p && PROVIDERS[p]) localStorage.setItem(API_PROVIDER_LS, p); }catch(e){} }
  function _apiProviderLabel(p){ return (PROVIDERS[p] || PROVIDERS.anthropic).label; }
  function _apiModelLs(p){ return (p === 'anthropic') ? API_MODEL_LS : (API_MODEL_LS + '_' + p); }
  function _apiModelCustomGet(p){ p = p || _apiProviderGet(); try{ return String(localStorage.getItem(API_MODEL_CUSTOM_LS + p) || '').trim(); }catch(e){ return ''; } }
  function _apiModelCustomSave(m, p){ p = p || _apiProviderGet(); try{ m = String(m || '').trim(); if(m) localStorage.setItem(API_MODEL_CUSTOM_LS + p, m); else localStorage.removeItem(API_MODEL_CUSTOM_LS + p); }catch(e){} }
  // The model picked from the list for a provider (ignores the custom box).
  function _apiModelListGet(p){
    p = p || _apiProviderGet(); var P = PROVIDERS[p] || PROVIDERS.anthropic;
    try{ var m = localStorage.getItem(_apiModelLs(p)); return (m && P.models.some(function(x){ return x.value === m; })) ? m : P.def; }catch(e){ return P.def; }
  }
  // The model actually sent: the typed custom id when non-empty, else the list choice.
  function _apiModelGet(p){ return _apiModelCustomGet(p) || _apiModelListGet(p); }
  function _apiModelSave(m, p){ p = p || _apiProviderGet(); try{ if(m) localStorage.setItem(_apiModelLs(p), m); }catch(e){} }
  function _modelLabel(v){
    for(var k in PROVIDERS){ var ms = PROVIDERS[k].models; for(var i=0;i<ms.length;i++){ if(ms[i].value === v) return ms[i].label; } }
    return v || '';
  }
  // Map a failed test to a short plain message — NEVER echoes the key.
  function _apiPlainErr(msg, status){
    msg = String(msg || '');
    if(status === 401 || status === 403 || (status === 400 && /API key/i.test(msg))) return 'invalid key';
    if(status === 404) return 'model not found — check the model id';
    if(status === 400 && /parameter|field|temperature|max_completion_tokens|max_tokens|response_format|unsupported/i.test(msg)) return ('the model rejected a setting: ' + msg).slice(0, 180);
    if(status === 429) return 'rate limited — wait a minute and retry';
    if(msg) return msg.slice(0, 140);
    return 'error (HTTP ' + status + ')';
  }
  // ONE provider call. opts = { system, user, maxTokens, tools, toolChoice }.
  // Resolves { status, j } with j in Anthropic's shape (content[] text / tool_use, stop_reason, usage, error.message).
  // Rejects { reason:'network blocked' } when the request never reaches the provider.
  function _aiCall(provider, key, model, opts){
    opts = opts || {};
    function _net(){ throw { reason: 'network blocked' }; }
    function _read(r){ return r.json().then(function(j){ return { status: r.status, j: j }; }).catch(function(){ return { status: r.status, j: null }; }); }
    if(provider === 'gemini'){
      // No responseSchema — the prompts carry the exact JSON shape; a schema would strip unlisted fields.
      // Output floor of 8192 so Gemini's thinking tokens can never starve a small call (Tier 1 asks 2,000).
      var _gBody = {
        contents: [{ role:'user', parts:[{ text: String(opts.user || '') }] }],
        generationConfig: { temperature: 0, maxOutputTokens: (opts.system ? Math.min(Math.max(opts.maxTokens || 0, 8192), 65536) : opts.maxTokens), responseMimeType: 'application/json' }   // no system = the TEST ping → its own 10
      };
      if(opts.system) _gBody.systemInstruction = { parts:[{ text: opts.system }] };
      var _gConvert = function(res){
        var g = res.j || {};
        if(res.status !== 200){
          return { status: res.status, j: { error: { message: (g.error && g.error.message) ? g.error.message : ('HTTP ' + res.status) } } };
        }
        var c = (g.candidates || [])[0] || {};
        var txt = ((c.content && c.content.parts) || []).map(function(p){ return p.text || ''; }).join('');
        var content = [{ type:'text', text: txt }];
        if(opts.tools){ try{ var parsed = JSON.parse(txt); if(parsed && typeof parsed === 'object') content = [{ type:'tool_use', input: parsed }]; }catch(e){} }
        var um = g.usageMetadata || {};
        return { status: 200, j: {
          content: content,
          stop_reason: (c.finishReason === 'MAX_TOKENS') ? 'max_tokens' : 'end_turn',
          usage: { input_tokens: um.promptTokenCount || 0, output_tokens: (um.candidatesTokenCount || 0) + (um.thoughtsTokenCount || 0) }   // thinking billed as output
        } };
      };
      return fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(String(model).replace(/^models\//, '')) + ':generateContent', {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'content-type': 'application/json' },   // key in a header, never in the URL
        body: JSON.stringify(_gBody)
      }).then(_read, _net).then(_gConvert);
    }
    // OpenAI-compatible path (OpenAI, Mistral, DeepSeek) — endpoint, token param + caps come from PROVIDERS.
    var _oP = PROVIDERS[provider];
    if(_oP && _oP.baseUrl){
      var _oMsgs = [];
      if(opts.system) _oMsgs.push({ role:'system', content: opts.system });
      _oMsgs.push({ role:'user', content: String(opts.user || '') });
      var _oCap = _oP.capDefault;
      _oP.models.forEach(function(m){ if(m.value === model) _oCap = m.cap; });
      var _oBody = { model: model, temperature: 0 };
      _oBody[_oP.tokenParam] = Math.min(opts.maxTokens || 0, _oCap);
      _oBody.messages = _oMsgs;
      // json_object mode needs the word "JSON" in the messages — every live prompt has it; the TEST 'ping' does not.
      if(/json/i.test((opts.system || '') + ' ' + (opts.user || ''))) _oBody.response_format = { type:'json_object' };
      var _oConvert = function(res){
        var o = res.j || {};
        if(res.status !== 200){
          return { status: res.status, j: { error: { message: (o.error && o.error.message) ? o.error.message : ('HTTP ' + res.status) } } };
        }
        var ch = (o.choices || [])[0] || {};
        var txt = String((ch.message && ch.message.content) || '');
        var content = [{ type:'text', text: txt }];
        if(opts.tools){ try{ var parsed = JSON.parse(txt); if(parsed && typeof parsed === 'object') content = [{ type:'tool_use', input: parsed }]; }catch(e){} }
        var ou = o.usage || {};
        return { status: 200, j: {
          content: content,
          stop_reason: (ch.finish_reason === 'length') ? 'max_tokens' : 'end_turn',
          usage: { input_tokens: ou.prompt_tokens || 0, output_tokens: ou.completion_tokens || 0 }
        } };
      };
      return fetch(_oP.baseUrl, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify(_oBody)
      }).then(_read, _net).then(_oConvert);
    }
    // anthropic — the original browser-direct POST, unchanged.
    var body = { model: model, max_tokens: opts.maxTokens, messages: [{ role: 'user', content: opts.user }] };
    if(opts.system){ body.temperature = 0; body.system = opts.system; }   // live runs; the TEST ping sends neither (as before)
    if(opts.tools){ body.tools = opts.tools; if(opts.toolChoice) body.tool_choice = opts.toolChoice; }
    return fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
        'content-type': 'application/json'
      },
      body: JSON.stringify(body)
    }).then(_read, _net);
  }
  // TEST CONNECTION — minimal 'ping' to the chosen provider; 200 → green, anything else → red plain error.
  function _apiTestConnection(inputEl, setStatus){
    var key = inputEl ? String(inputEl.value || '').trim() : _apiKeyGet();
    if(inputEl) _apiKeySave(key);          // persist whatever is currently typed before testing
    if(!key){ setStatus('red', 'no key entered'); return; }
    setStatus('grey', 'testing…');
    var prov = _apiProviderGet();
    _aiCall(prov, key, _apiModelGet(prov), { user:'ping', maxTokens:10 }).then(function(res){
      if(res.status === 200){ setStatus('green', 'Connected — live demo ready'); return; }
      var m = (res.j && res.j.error && res.j.error.message) ? res.j.error.message : '';
      setStatus('red', _apiPlainErr(m, res.status));
    }, function(){ setStatus('red', 'network blocked, or this provider does not allow calls from a browser'); });
  }

  // ── Small helpers ──
  function _esc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function _du(p){ return p; }
  function _py(v){ if(v==null) return null; var m = String(v).match(/-?\d{1,4}/); return m ? parseInt(m[0],10) : null; }
  function _ceToHijri(ce){ return Math.round((ce-622)*33/32); }
  // A CE year overlaps two Hijri years, so the sum above can be one year out. Where a row carries the
  // Hijri year of the death itself (timeline_year_ah), that one is shown.
  function _rowsHijri(rows, ce){
    for(var i=0;i<rows.length;i++){ if(rows[i].ah) return rows[i].ah; if(rows[i].timeline_year_ah) return rows[i].timeline_year_ah; }
    return _ceToHijri(ce);
  }
  function _anyIn(set, tags){ if(!set.size) return true; for(var i=0;i<tags.length;i++){ if(set.has(tags[i])) return true; } return false; }

  // Parse a term's earliest_date_ce ("~1600s", "7th c.", "c.610 CE", "795").
  function _termYear(s){
    if(s==null) return null; s = String(s);
    var full = s.match(/\d{3,4}/); if(full) return parseInt(full[0],10);
    var cen = s.match(/(\d+)\s*(?:st|nd|rd|th)?\s*c/i); if(cen) return (parseInt(cen[1],10)-1)*100+50;
    var any = s.match(/\d+/); return any ? parseInt(any[0],10) : null;
  }

  // ── Data load — STOP if any REQUIRED file is missing / unreadable.
  //    'kafalah_v4' is OPTIONAL (richer C08 rows); everything else is REQUIRED. No old lineage.json. ──
  function _load(){
    var files = ['people_goldark','contracts','terms','scholars','books','events','concept_families','crosslinks','_manifest','quran_finance_layer','new_terms_T201_T214','kafalah_v4','murabaha_v4','qard_v4','musharakah_v4','mudarabah_v4','ijarah_v4','salam_v4','istisna_v4','rahn_v4','wakala_v4','quran_word_filter_map','standards_tracker','standards_kb','standards_kb_multiregulator','standards_kb_IFSB','standards_kb_star','standards_kb_fix4','standards_kb_fix5','standards_kb_new_batch_1','standards_kb_new_batch_2','standards_kb_new_batch_3','standards_kb_new_batch_4','demo_case_kafalah','demo_case_fab_offer','demo_case_fab_murabaha','demo_case_fab_indemnity','demo_case_mib_guarantee','compliance_reports_all_cases','book_quran_root','enriched_terms_all','q_to_c_map','crosslinks_spine','standards_lights','jurisdictions','tradition_index','standards_files','term_lineage_links_C02_v2','reliability_log','usul_branches','usul_term_origins'];
    // The 10 per-contract v4 files (kafalah + the 9 new) and the word map are OPTIONAL — console.warn if missing.
    // NO lineage_v4 any more: TIMELINE lineage builds ONLY from the per-contract v4 files.
    var OPTIONAL = { kafalah_v4:true, murabaha_v4:true, qard_v4:true, musharakah_v4:true, mudarabah_v4:true, ijarah_v4:true, salam_v4:true, istisna_v4:true, rahn_v4:true, wakala_v4:true, quran_word_filter_map:true, demo_case_kafalah:true, demo_case_fab_offer:true, demo_case_fab_murabaha:true, demo_case_fab_indemnity:true, demo_case_mib_guarantee:true, compliance_reports_all_cases:true, book_quran_root:true, enriched_terms_all:true, q_to_c_map:true, crosslinks_spine:true, standards_kb_star:true, standards_kb_fix4:true, standards_kb_fix5:true, standards_kb_new_batch_1:true, standards_kb_new_batch_2:true, standards_kb_new_batch_3:true, standards_kb_new_batch_4:true, standards_lights:true, jurisdictions:true, tradition_index:true, standards_files:true, term_lineage_links_C02_v2:true, reliability_log:true, people_goldark:true, usul_branches:true, usul_term_origins:true };
    // OPTIONAL files that must also stay SILENT when absent (not on the CDN yet) — no console noise.
    var SILENT = { reliability_log:true, standards_kb_fix4:true, standards_kb_fix5:true };
    // Fetched RELATIVE to the app (no CDN), the same way the Standards .txt full-text
    // files are loaded. Everything else keeps going through window.dataUrl.
    var RELATIVE = { reliability_log:true };
    // Always revalidated (never served from the browser cache) so newly appended log rows
    // show up on a normal refresh. Applies to the relative-fetch files only.
    var NOSTORE = { reliability_log:true };
    return Promise.all(files.map(function(f){
      var _u = 'data/Finance/'+f+'.json';
      return fetch(RELATIVE[f] ? _u : window.dataUrl(_u), NOSTORE[f] ? { cache:'no-store' } : undefined)
        .then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); })
        .then(function(j){ return { f:f, j:j }; })
        .catch(function(e){ return { f:f, err:String((e && e.message) || e) }; });
    })).then(function(res){
      var out = {}, errs = [];
      res.forEach(function(x){
        if(x.err){ if(!OPTIONAL[x.f]) errs.push(x.f+'.json ('+x.err+')'); else if(!SILENT[x.f]) console.warn('[finance] optional file not loaded: '+x.f+'.json ('+x.err+')'); }
        else out[x.f] = x.j;
      });
      return errs.length ? { error: errs } : { data: out };
    });
  }

  // Report data uses a legacy standard code that differs from the live standards_lights id.
  // Map it to the live id so the chip and the reader resolve (same document, different code).
  var _STD_ALIAS = { 'CBUAE-SG': 'SG Std' };
  function _stdCode(c){ return (c && _STD_ALIAS[c]) || c || ''; }

  function _lightsToTracker(lz){
    var src = (lz && lz.standards) || [];
    var byStatus = { processed_deep_note:0, pdf_on_disk_unprocessed:0, missing:0, superseded:0 };
    var byFamily = {};
    var rows = src.map(function(r){
      var st;
      if(r.superseded_or_withdrawn === true) st = 'superseded';
      else if(r.light === 'green')           st = 'processed_deep_note';
      else if(r.have_file === 'YES')         st = 'pdf_on_disk_unprocessed';
      else                                    st = 'missing';
      if(byStatus[st] != null) byStatus[st]++;
      var fam = r.family || '—';
      byFamily[fam] = (byFamily[fam] || 0) + 1;
      return { code:r.standard_id, family:fam, regulator:r.regulator,
               title:r.title, light:r.light, status_in_project:st };
    });
    return { rows: rows, counts: { total_rows: rows.length, by_status: byStatus, by_family: byFamily } };
  }

  function _ingest(out){
    D = {
      contracts: (out.contracts && out.contracts.rows) || [],
      terms:     (out.terms && out.terms.rows) || [],
      scholars:  (out.scholars && out.scholars.rows) || [],
      // Display copies: a title/year the data marks "Not found" is shown as absent (the file is not changed).
      books:     ((out.books && out.books.rows) || []).map(function(b){
                   var c = Object.assign({}, b);
                   ['title_english','year_ce','year_ah','language'].forEach(function(k){ if(/^not found\.?$/i.test(String(c[k] || '').trim())) c[k] = ''; });
                   return c;
                 }),
      events:    (out.events && out.events.rows) || [],
      families:  (out.concept_families && out.concept_families.rows) || [],
      crosslinks:(out.crosslinks) || {},
      manifest:  (out._manifest) || {},
      qlayer:    out.quran_finance_layer || null,          // whole Qur'an-word layer: rows, tiers, worked_example_qard_hasan
      tracker:   (out.standards_lights
                   ? _lightsToTracker(out.standards_lights)
                   : (out.standards_tracker || { rows:[], counts:{} })), // multi-regulator coverage board (rows + counts)
      // Deep notes = base standards_kb + the multi-regulator KB files + the RV STAR regulator drop,
      // merged into ONE notes list (the STAR file keys its entries under `rows`; tolerate either key).
      kb: [].concat(
        (out.standards_kb && out.standards_kb.notes) || [],
        (out.standards_kb_multiregulator && out.standards_kb_multiregulator.notes) || [],
        (out.standards_kb_IFSB && out.standards_kb_IFSB.notes) || [],
        (out.standards_kb_star && (out.standards_kb_star.notes || out.standards_kb_star.rows)) || [],
        (out.standards_kb_new_batch_1 && out.standards_kb_new_batch_1.notes) || [],
        (out.standards_kb_new_batch_2 && out.standards_kb_new_batch_2.notes) || [],
        (out.standards_kb_new_batch_3 && out.standards_kb_new_batch_3.notes) || [],
        (out.standards_kb_new_batch_4 && out.standards_kb_new_batch_4.notes) || [],
        // FIX-4 clause-verified rule notes (optional file; fail-soft when absent).
        (out.standards_kb_fix4 && out.standards_kb_fix4.notes) || [],
        // FIX-5 — every numbered rule of every AAOIFI Shari'ah Standard held as text (optional; fail-soft).
        (out.standards_kb_fix5 && out.standards_kb_fix5.notes) || []
      ),
      // OPTIONAL demo business-case document (clauses + excerpt_map). null when the file did not load.
      demo_case: out.demo_case_kafalah || null
    };
    // All successfully-loaded business cases, kafalah FIRST — the report's CASE selector reads this.
    D.demo_cases = ['demo_case_kafalah','demo_case_fab_offer','demo_case_fab_murabaha','demo_case_fab_indemnity','demo_case_mib_guarantee']
      .map(function(k){ return out[k]; }).filter(Boolean);
    // RV term-lineage links (C02 pilot) — born_at_row / status per term, verbatim citations only.
    D.lineageLinks = {};
    (((out.term_lineage_links_C02_v2 || {}).links) || []).forEach(function(L){ if(L && L.term_id) D.lineageLinks[L.term_id] = L; });
    // Contract family trees (usul_branches) + term origins (usul_term_origins). 26 Nov 2026.
    D.branches = ((out.usul_branches || {}).rows) || [];
    D.branchById = {}; D.branches.forEach(function(r){ D.branchById[r.id] = r; });
    D.termOrigin = {}; (((out.usul_term_origins || {}).rows) || []).forEach(function(r){ D.termOrigin[r.id] = r; });
    // FAB per-document compliance reports (3) — extra CASE options, rendered separately (NOT part of D.demo_cases).
    D.compliance_reports      = (out.compliance_reports_all_cases && out.compliance_reports_all_cases.reports) || [];
    D.compliance_reports_meta = (out.compliance_reports_all_cases && out.compliance_reports_all_cases._meta) || {};
    // Read-only Settings-page "Standards coverage lights" feed. Additive; independent of D.tracker.
    D.stdLights = out.standards_lights || null;
    D.juris = (out.jurisdictions && out.jurisdictions.rows) || [];
    // Tradition index (sect/school/movement/tradition-group tags) — id -> its tradition row.
    // id = the part after '#' in each row_ref (lineage v4 row id e.g. IJ002, or scholar id e.g. S001).
    // Labels = the non-empty of sect/school/movement/tradition_app. NOTHING invented.
    D.tradIndex = out.tradition_index || null;
    D.tradFilterMap = (out.tradition_index && out.tradition_index.filter_map) || {};
    D.tradById = {};
    ((out.tradition_index && out.tradition_index.rows) || []).forEach(function(r){
      if(!r || !r.row_ref) return;
      var id = String(r.row_ref).split('#')[1];
      if(!id) return;
      var labels = [];
      [r.sect, r.school, r.movement, r.tradition_app].forEach(function(x){
        if(x && labels.indexOf(x) === -1) labels.push(x);
      });
      D.tradById[id] = { labels:labels, sect:r.sect||'', school:r.school||'',
                         movement:r.movement||'', tradition_app:r.tradition_app||'', tag:r.tag||'' };
    });
    console.log('[finance] tradition tags loaded: ' + Object.keys(D.tradById).length);
    // PEOPLE page: Gold Ark records (word-for-word copies) of the people the ladders name by slug.
    D.peopleGold = {};
    (((out.people_goldark || {}).rows) || []).forEach(function(p){ if(p && p.slug) D.peopleGold[p.slug] = p; });
    // OPTIONAL reliability log — null whenever the file is missing / unreadable / unparseable. Not rendered yet.
    D.reliability = out.reliability_log || null;
    // Qur'an-root flags for books (glow + root_tag). Whole file on D.bookQuranRoot; lookup by book id.
    D.bookQuranRoot = out.book_quran_root || null;
    D.bookQuranRootById = {};
    ((out.book_quran_root && out.book_quran_root.rows) || []).forEach(function(r){ if(r && r.book_id) D.bookQuranRootById[r.book_id] = r; });
    // Qur'an word → contract filter map (optional).
    D.quranWordMap = out.quran_word_filter_map || null;
    // Q→C map (optional) — the SOLE authority for Qur'an-word → contract origin links; never derived by verse matching.
    D.qToC = out.q_to_c_map || null;
    D.qToCById = {};
    ((out.q_to_c_map && out.q_to_c_map.rows) || []).forEach(function(r){ if(r && r.contract_id) D.qToCById[r.contract_id] = r; });
    // Crosslinks spine (605-edge relation graph). Index each edge under BOTH endpoints so a term/id lookup
    // finds every edge it participates in (as from_id or to_id). No graph drawing yet — chips only.
    D.spine = (out.crosslinks_spine && out.crosslinks_spine.edges) || [];
    _spineById = {};
    D.spine.forEach(function(e){
      if(!e) return;
      if(e.from_id){ (_spineById[e.from_id] = _spineById[e.from_id] || []).push(e); }
      if(e.to_id){   (_spineById[e.to_id]   = _spineById[e.to_id]   || []).push(e); }
    });
    // TIMELINE lineage rows come ONLY from the 10 per-contract *_v4 files (kafalah_v4 + the 9 new),
    // one contract each — NO lineage_v4 any more. Supersession is BY CONTRACT ID: each v4 file owns
    // its contract's rows outright and they don't overlap, so the loaded *_v4 files ARE the full set.
    var _mergedLineage = [];
    Object.keys(out).forEach(function(k){
      if(!/_v4$/.test(k)) return;
      var rws = out[k] && out[k].rows;
      if(rws && rws.length) _mergedLineage = _mergedLineage.concat(rws);
    });
    D.lineage    = _mergedLineage;   // LADDER reads this
    D.lineage_v4 = _mergedLineage;   // LECTURE + REPORT read this (identical v4 rows)
    // Newly-minted Qur'an-layer terms (T201–T214) join D.terms BEFORE _idx is built,
    // so they resolve in _idx.term exactly like any other term.
    if(out.new_terms_T201_T214 && out.new_terms_T201_T214.rows){
      D.terms = D.terms.concat(out.new_terms_T201_T214.rows);
    }
    // Enriched terms file (T001–T214) SUPERSEDES terms + new_terms entirely — it preserves all original
    // fields and adds an `enrichment` object per row. Missing file → concat fallback above stays in effect.
    if(out.enriched_terms_all && Array.isArray(out.enriched_terms_all.rows) && out.enriched_terms_all.rows.length){
      D.terms = out.enriched_terms_all.rows;
    }
    _idx = { scholar:{}, contract:{}, term:{}, book:{}, event:{}, family:{}, kbnote:{}, standard:{}, lineage:{} };
    (D.lineage||[]).forEach(function(r){ if(r && r.id) _idx.lineage[r.id]=r; });   // lineage rows by id (TIMELINE spine + hub)
    D.scholars.forEach(function(s){ _idx.scholar[s.id]=s; });
    D.contracts.forEach(function(c){ _idx.contract[c.id]=c; });
    D.terms.forEach(function(t){ _idx.term[t.id]=t; });
    D.books.forEach(function(b){ _idx.book[b.id]=b; });
    D.events.forEach(function(e){ _idx.event[e.id]=e; });
    D.families.forEach(function(fm){ _idx.family[fm.id]=fm; });
    D.kb.forEach(function(n){ if(n && n.id) _idx.kbnote[n.id]=n; });          // deep notes by note id
    (D.tracker.rows||[]).forEach(function(r){ if(r && r.code) _idx.standard[r.code]=r; }); // tracker rows by code
    _buildTermColorMaps();
  }

  // Data-driven term-lifeline palettes. Distinct Qur'an-word ids (t.enrichment.quran_word_ids) and
  // distinct contract codes (C## inside t.parent_contract) are each sorted and spread around the hue
  // wheel — never hard-coded. WORD_COLORS is the primary key; CONTRACT_COLORS the fallback.
  function _firstContractCode(t){ var m = String((t && t.parent_contract) || '').match(/C\d\d/); return m ? m[0] : null; }
  function _buildTermColorMaps(){
    WORD_COLORS = {}; CONTRACT_COLORS = {};
    var words = {}, contracts = {};
    (D.terms || []).forEach(function(t){
      var en = t && t.enrichment;
      (en && en.quran_word_ids || []).forEach(function(w){ if(w) words[w] = true; });
      var cc = _firstContractCode(t); if(cc) contracts[cc] = true;
    });
    var wKeys = Object.keys(words).sort(), N = wKeys.length;
    wKeys.forEach(function(w, i){ WORD_COLORS[w] = 'hsl(' + Math.round(i * 360 / N) + ', 68%, 62%)'; });
    var cKeys = Object.keys(contracts).sort(), M = cKeys.length;
    cKeys.forEach(function(c, i){ CONTRACT_COLORS[c] = 'hsl(' + Math.round(i * 360 / M) + ', 55%, 55%)'; });
  }
  function _termColor(t){
    var en = t && t.enrichment, ids = en && en.quran_word_ids;
    if(ids && ids.length && WORD_COLORS[ids[0]]) return WORD_COLORS[ids[0]];
    var cc = _firstContractCode(t);
    if(cc && CONTRACT_COLORS[cc]) return CONTRACT_COLORS[cc];
    return '#D4AF37';
  }

  // ── Cross-reference helpers ──
  function _bookAuthorId(b){
    var x = (D.crosslinks.books_to_authors && D.crosslinks.books_to_authors[b.id]) || '';
    if(x) return x;
    if(b.author_id && /^S\d+/.test(b.author_id)) return b.author_id;
    if(b.author_person_id && /^S\d+/.test(b.author_person_id)) return b.author_person_id;
    return '';
  }
  function _bookAuthorLabel(b){
    var sid = _bookAuthorId(b);
    if(sid && _idx.scholar[sid]) return _idx.scholar[sid].name;
    var m = String(b.author_id||'').match(/\(classical:\s*(.+?)\)/i);
    if(m) return '(classical: '+m[1]+')';
    return b.author_id || '';
  }
  function _sTags(s){
    var t = (s.tradition_tags||[]).slice();
    if(s.sect) t.push(s.sect);
    if(s.madhhab) t.push(s.madhhab);
    return t;
  }
  function _movementOptions(){
    var counts = {};
    D.scholars.forEach(function(s){
      (s.tradition_tags||[]).forEach(function(t){
        if(SECTS.indexOf(t)===-1 && SCHOOLS.indexOf(t)===-1) counts[t] = (counts[t]||0)+1;
      });
    });
    return Object.keys(counts).sort().map(function(k){ return { val:k, count:counts[k] }; });
  }
  function _eventsForScholar(sid){
    var out = new Set();
    var m = D.crosslinks.scholars_to_events || {};
    (m[sid]||[]).forEach(function(e){ out.add(e); });
    D.events.forEach(function(e){ if((e.linked_scholars||[]).indexOf(sid)!==-1) out.add(e.id); });
    return out;
  }
  function _booksForScholar(sid){
    var out = new Set();
    D.books.forEach(function(b){ if(_bookAuthorId(b)===sid) out.add(b.id); });
    return out;
  }
  function _termContracts(t){ return String(t.parent_contract||'').match(/C\d{2}/g) || []; }
  // Origin year for a term from t.earliest_date_ce (trimmed). STRICT: only a PLAIN YEAR ONLY
  // (a full-string match on 3 or 4 digits, nothing else) plots on the spine → returns that int.
  // Anything else ('~1600s', '8th c.', '1980s', 'modern', ranges, undated, NEEDS_VERIFICATION,
  // missing) → null. No first-number extraction, no guessing.
  function _termOriginYear(t){
    var s = t && t.earliest_date_ce;
    if(s == null) return null;
    s = String(s).trim();
    return /^\d{3,4}$/.test(s) ? parseInt(s, 10) : null;
  }
  // LATEST year for a ROUGH/period date — plots an approximate tile at the END of the stated period
  // (Adam's locked rule: end of period, NEVER earlier). Recognises ONLY these shapes (case-insensitive,
  // trimmed, ignoring a trailing "(...)" note); anything else → null. Plain years are the exact parser's
  // job; undated / NEEDS_VERIFICATION / any other text yield no year here. Never reads any other field.
  function _termLatestYear(t){
    var s = t && t.earliest_date_ce;
    if(s == null) return null;
    s = String(s).trim().replace(/\s*\([^)]*\)\s*$/, '').trim();   // drop a trailing bracket note
    var m;
    if((m = s.match(/^~\s*(\d{3,4})s$/i)))                          return parseInt(m[1], 10) + 99;   // ~1600s → 1699
    if((m = s.match(/^(\d{3,4})s\s*[-–—]\s*(\d{3,4})$/i)))          return parseInt(m[2], 10);        // 1980s-2000 → 2000
    if((m = s.match(/^(\d{3,4})s$/i)))                              return parseInt(m[1], 10) + 9;    // 1980s → 1989
    if((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)\s*[-–—]\s*(\d{1,2})(?:st|nd|rd|th)\s*c\.?$/i))) return parseInt(m[2], 10) * 100; // 8th-9th c. → 900
    if((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)\s*c\.?$/i)))         return parseInt(m[1], 10) * 100;  // 8th c. → 800
    return null;
  }
  function _familyContracts(fm){
    var set = new Set();
    (fm.member_terms||[]).forEach(function(tid){
      var t = _idx.term[tid]; if(!t) return;
      _termContracts(t).forEach(function(c){ set.add(c); });
    });
    return set;
  }
  function _familyLinkedIds(fm){
    var cs = _familyContracts(fm), ids = new Set();
    D.books.forEach(function(b){
      if((b.contracts_covered||[]).some(function(c){ return cs.has(c); })){ ids.add(b.id); var a=_bookAuthorId(b); if(a) ids.add(a); }
    });
    D.events.forEach(function(e){
      if((e.linked_contracts||[]).some(function(c){ return cs.has(c); })){ ids.add(e.id); (e.linked_scholars||[]).forEach(function(s){ ids.add(s); }); }
    });
    return ids;
  }
  function _familyOrigin(fm){
    var years = [];
    (fm.member_terms||[]).forEach(function(tid){
      var t = _idx.term[tid]; if(!t) return;
      var y = _termYear(t.earliest_date_ce);
      if(y!=null && y>=-4000 && y<=2100) years.push(y);
    });
    if(years.length) return { year: Math.min.apply(null, years), approx:false };
    return { year: _originYear(fm.origin_period), approx:true };
  }

  // ── Qur'an verse extraction — parse ONLY text that already exists; invent nothing ──
  function _termLabel(t){
    var en = t.term_english || '', ar = t.term_arabic || '';
    return (en && ar) ? (en + ' — ' + ar) : (en || ar || t.id);
  }
  // A "S:A" match counts as a verse ONLY if the same field also mentions "Qur".
  function _versesFromText(text, citedFor){
    var out = [];
    if(text == null) return out;
    var s = String(text);
    if(!/qur/i.test(s)) return out;
    var re = /(\d{1,3}):(\d{1,3})/g, m;
    while((m = re.exec(s))){
      out.push({ surah: parseInt(m[1],10), ayah: parseInt(m[2],10), cited_for: citedFor });
    }
    return out;
  }
  function _dedupVerses(vs){
    var seen = {}, out = [];
    vs.forEach(function(v){ var k = v.surah+':'+v.ayah; if(!seen[k]){ seen[k]=1; out.push(v); } });
    return out;
  }
  // Contracts a row touches (shared by concept-arc highlight + verse resolution).
  function _rowContracts(kind, id){
    var cs = new Set();
    if(kind==='book'){ ((_idx.book[id]||{}).contracts_covered||[]).forEach(function(c){ cs.add(c); }); }
    else if(kind==='event'){ ((_idx.event[id]||{}).linked_contracts||[]).forEach(function(c){ cs.add(c); }); }
    else if(kind==='branch'){ var _br = D.branchById && D.branchById[id]; if(_br && _br.contract_id) cs.add(_br.contract_id); }
    else if(kind==='scholar'){
      _eventsForScholar(id).forEach(function(eid){ ((_idx.event[eid]||{}).linked_contracts||[]).forEach(function(c){ cs.add(c); }); });
      _booksForScholar(id).forEach(function(bid){ ((_idx.book[bid]||{}).contracts_covered||[]).forEach(function(c){ cs.add(c); }); });
    }
    return cs;
  }
  // Concept family selected: verses from origin_period + each member term's earliest_source.
  function _familyVerses(fm){
    var vs = [];
    _versesFromText(fm.origin_period, (fm.family_name || fm.id)).forEach(function(v){ vs.push(v); });
    (fm.member_terms||[]).forEach(function(tid){
      var t = _idx.term[tid]; if(!t) return;
      _versesFromText(t.earliest_source, _termLabel(t)).forEach(function(v){ vs.push(v); });
    });
    return _dedupVerses(vs);
  }
  // Row selected: contracts it touches -> terms whose parent_contract references those -> their verses.
  function _rowVerses(kind, id){
    var cs = _rowContracts(kind, id), vs = [];
    if(!cs.size) return vs;
    D.terms.forEach(function(t){
      if(_termContracts(t).some(function(c){ return cs.has(c); })){
        _versesFromText(t.earliest_source, _termLabel(t)).forEach(function(v){ vs.push(v); });
      }
    });
    return _dedupVerses(vs);
  }
  // Open a verse in START via the existing global — navigation is NOT reimplemented here.
  // Leaving USUL for a library view: drop fullscreen cleanly first (no broken half-state).
  function _exitFullIfNeeded(){
    if(document.body.classList.contains('fin-fullscreen')){
      document.body.classList.remove('fin-fullscreen');
      document.removeEventListener('keydown', _finFsEsc);
      _syncFullBtn();
    }
  }
  function _openVerse(S, A){
    _exitFullIfNeeded();
    if(typeof window.openStartAtVerse === 'function'){ window.openStartAtVerse(S, A, A); return; }
    location.hash = '#start?surah=' + S + '&verse=' + A;
    var tabs = document.querySelectorAll('#tabRow1 button, #tabRow1 a, #tabRow2 button, #tabRow2 a, [data-view="start"], [data-tab="START"], .tab-btn, .tab-start');
    for(var i=0;i<tabs.length;i++){
      var el = tabs[i];
      var txt = (el.textContent||'').trim().toUpperCase();
      var dv = el.getAttribute('data-view')||'', dt = el.getAttribute('data-tab')||'';
      if(txt==='START' || dv==='start' || dt==='START'){ el.click(); break; }
    }
  }
  // Open START with the concept banner + verse chips, jumping to verse (S,A).
  // verses: [{surah,ayah}] gathered from the data. Invents nothing.
  function _openConceptInStart(name, verses, S, A){
    _exitFullIfNeeded();
    // START's concept-pin shape (see start.js _stRenderConceptPin): {surah, verse}.
    var pinVerses = (verses||[]).map(function(v){ return { surah: v.surah, verse: v.ayah }; });
    if(typeof window.openStartConcept === 'function'){
      window.openStartConcept(name, pinVerses); return;
    }
    if(typeof window.setStartConcept === 'function'){
      window.setStartConcept(name, pinVerses);
      _openVerse(S, A); return;
    }
    // Real hook: window._stPendingPinnedVerses = { label, verses:[{surah,verse}] },
    // consumed by _stRenderConceptPin() on START init (or immediately if already mounted).
    window._stPendingPinnedVerses = { label: name, verses: pinVerses };
    if(typeof window._stRenderConceptPin === 'function' && document.getElementById('st-reader')){
      try { window._stRenderConceptPin(); } catch(e){}
    }
    _openVerse(S, A);
  }

  // ── App integration — verse & hadith deep-links ──
  // In-app detection: the real app renders inside #appShell; the standalone prototype does not.
  var IN_APP = !!document.getElementById('appShell');
  // Hadith collection label → MONASTIC xref slug (matched by substring, lowercase).
  var HADITH_SLUGS = { 'bukhari':'sahih-bukhari', 'muslim':'sahih-muslim', 'abu dawud':'sunan-abi-daud', 'tirmidhi':'jami-al-tirmidhi', "nasa":'sunan-an-nasai', 'ibn majah':'sunan-ibn-majah' };

  // Parse "2:275" / "12:66" / "4:11-12" → surah, verse-start, verse-end (end = start when no range).
  // In-app → START via window.openStartAtVerse(S,VS,VE); otherwise keep the standalone behaviour.
  function _finOpenVerse(ref){
    _exitFullIfNeeded();
    var m = String(ref || '').match(/(\d+)\s*:\s*(\d+)(?:\s*[-–]\s*(\d+))?/);
    if(!m) return;
    var S = parseInt(m[1], 10), VS = parseInt(m[2], 10), VE = m[3] ? parseInt(m[3], 10) : VS;
    if(IN_APP && typeof window.openStartAtVerse === 'function'){ window.openStartAtVerse(S, VS, VE); return; }
    _openVerse(S, VS);   // standalone fallback (unchanged prototype behaviour)
  }
  // Small "→ read" affordance for a verse ref (self-contained inline style — no CSS file edits).
  function _finVerseTag(ref){
    return ' <span class="fin-verse-read" data-fin-verse="'+_esc(ref)+'" style="cursor:pointer;color:#4FD1C5;'
         + 'font-family:\'Cinzel\',serif;font-size:10px;letter-spacing:.06em;margin-left:6px">→ read</span>';
  }
  // Hadith: label → slug (first substring match); in-app hand off to MONASTIC; else nothing visible.
  function _finOpenHadith(collection_label, number){
    _exitFullIfNeeded();
    var low = String(collection_label || '').toLowerCase(), slug = null;
    for(var k in HADITH_SLUGS){ if(HADITH_SLUGS.hasOwnProperty(k) && low.indexOf(k) !== -1){ slug = HADITH_SLUGS[k]; break; } }
    if(!slug){ console.warn('[finance] no MONASTIC slug for hadith collection:', collection_label); return; }
    if(IN_APP){
      window._stPendingHadith = { col: slug, num: String(number) };
      var monBtn = document.querySelector('.tab-btn[data-tab="MONASTIC"]');   // exactly how start.js switches
      if(monBtn) monBtn.click();
    }
    // when not IN_APP the local prototype hadith panel is the fallback (rendered by the READ pill)
  }
  // "→ open in Monastic" link (IN_APP only) for a hadith citation.
  function _finHadithTag(col, num){
    if(!IN_APP) return '';
    return ' <span class="fin-mon-open" data-fin-hadith="1" data-fin-hcol="'+_esc(col||'')+'" data-fin-hnum="'+_esc(String(num||''))+'"'
         + ' style="cursor:pointer;color:#4FD1C5;font-family:\'Cinzel\',serif;font-size:10px;letter-spacing:.06em;margin-left:8px">→ open in Monastic</span>';
  }
  // Wire both jump affordances inside any freshly-rendered container.
  function _wireFinJumps(container){
    if(!container) return;
    container.querySelectorAll('[data-fin-verse]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _finOpenVerse(this.getAttribute('data-fin-verse')); });
    });
    container.querySelectorAll('[data-fin-hadith]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _finOpenHadith(this.getAttribute('data-fin-hcol'), this.getAttribute('data-fin-hnum')); });
    });
  }
  // Concept families whose contracts intersect the contracts a row (or contract) touches.
  function _famsForContracts(cs){
    var fams = [];
    D.families.forEach(function(fm){
      var fc = _familyContracts(fm), hit = false;
      cs.forEach(function(c){ if(fc.has(c)) hit = true; });
      if(hit) fams.push(fm.id);
    });
    return fams;
  }
  // Verses cited for a single contract: terms whose parent_contract references it.
  function _contractVerses(cid){
    var vs = [];
    D.terms.forEach(function(t){
      if(_termContracts(t).indexOf(cid) !== -1){
        _versesFromText(t.earliest_source, _termLabel(t)).forEach(function(v){ vs.push(v); });
      }
    });
    return _dedupVerses(vs);
  }

  // ── Build the row list under the active filters ──
  function _scholarTradOk(s){ var t=_sTags(s); return _anyIn(F.sect,t) && _anyIn(F.school,t) && _anyIn(F.movement,t); }
  // Tradition labels for a spine row. Scholars: real tradition_tags+sect+madhhab.
  // Lineage: tradition_index tags. NOTHING invented.
  function _rowTradLabels(kind, id){
    if(kind === 'lineage'){ var e = D.tradById && D.tradById[id]; return (e && e.labels) || []; }
    if(kind === 'scholar'){ var s = _idx.scholar[id]; return s ? _sTags(s) : []; }
    return [];
  }
  // 'all'=no tradition picked · 'untagged'=no tag, always shown+marked ·
  // 'match'=tags satisfy picks, stays lit · 'off'=tagged but no match, greyed.
  function _tradState(kind, id){
    if(!(F.sect.size || F.school.size || F.movement.size)) return 'all';
    if(kind !== 'lineage' && kind !== 'scholar') return 'all';
    var labels = _rowTradLabels(kind, id);
    if(!labels.length) return 'untagged';
    return (_anyIn(F.sect,labels) && _anyIn(F.school,labels) && _anyIn(F.movement,labels)) ? 'match' : 'off';
  }
  function _confOk(a){ return !F.conf.size || F.conf.has(_conf(a).label); }
  function _contractOk(ids){ if(!F.contract.size) return true; return (ids||[]).some(function(id){ return F.contract.has(id); }); }

  // ── lineage_v4 rows on the TIMELINE spine ────────────────────────────────
  //    Uses ONLY the fields named in the spec; never fabricates a year.
  var _LINEAGE_STAGES = { quran:1, hadith:1, tafsir:1, classical_fiqh:1, modern_codification:1, current_status:1 };
  function _clip(s, n){ s = String(s == null ? '' : s); if(s.length <= n) return s; return s.slice(0, n-1).replace(/\s+\S*$/, '') + '…'; }
  // Respect the CONTRACT filter (one contract → only its lineage rows) and the CONFIDENCE filter (by assurance).
  function _linRowOk(r){
    if(F.contract.size && !F.contract.has(r.contract)) return false;
    if(!_confOk(r.assurance)) return false;
    return true;
  }
  // Concise one-line meta: plain-language stage + evidence citation + (hadith) grading + period note.
  function _stageLbl(r){
    if(r.stage === 'current_status' && r.timeline_year != null) return 'Market practice, as entered for ' + r.timeline_year;
    return r.stage_label || _stageName(r.stage);
  }
  function _linMeta(r){
    var parts = [];
    var lbl = _stageLbl(r);
    if(lbl) parts.push(lbl);
    if(r.evidence_display) parts.push(_clip(r.evidence_display, 72));
    if(r.stage === 'hadith' && r.hadith_meta && r.hadith_meta.grading_app) parts.push('grading ' + r.hadith_meta.grading_app);
    if(r.display_note) parts.push(_clip(r.display_note, 60));
    if(r.confidence === 'period_only') parts.push('period only');
    return parts.join(' · ');
  }
  function _linEntry(r){
    var _nm = (r.name && String(r.name).trim()) ? r.name : (r.stage_label || _stageName(r.stage));
    return { kind:'lineage', id:r.id, yr:(typeof r.timeline_year === 'number' ? r.timeline_year : null),
             yr_end:(r.timeline_year_end != null ? r.timeline_year_end : null),
             title:(r.contract_name ? r.contract_name + ' · ' : '') + _nm,   // "{contract_name} · {name}"
             meta:_linMeta(r), conf:_conf(r.assurance), stage:r.stage, ah:(r.timeline_year_ah || null),
             note:(r.display_note || ''), tradState:_tradState('lineage', r.id) };   // substantive note; NOT the dating fallback
  }
  // Dated lineage rows (timeline_order 1, real integer year). `taken` = title@year keys already on the
  // spine from scholar/book/event rows → DEDUP: prefer the lineage row for lineage stages (all rows here
  // are lineage stages, so both are kept); scholar/book/event rows are never dropped.
  function _lineageDated(taken){
    var out = [];
    (D.lineage || []).forEach(function(r){
      if(r.timeline_order !== 1 || r.stage === 'quran' || typeof r.timeline_year !== 'number') return;   // Qur'an rows never dated on the spine
      if(!_linRowOk(r)) return;
      var key = String(r.name || '').trim().toLowerCase() + '@' + r.timeline_year;
      if(taken && taken[key] && !_LINEAGE_STAGES[r.stage]) return;
      out.push(_linEntry(r));
    });
    return out;
  }
  // (Qur'an rows are timeline_order 0 / stage 'quran' — they are NEVER spine rows; their verses feed
  //  the QUR'AN READ pill only, and stay undated everywhere.)

  // ── Family-tree steps on the timeline (28 Nov 2026). Names shortened to the part before ':' (full name in the panel).
  var BR_SPLIT = { key:'split', label:'SPLIT', color:'#2f5f8f' }, BR_CHANGE = { key:'chg', label:'CHANGE', color:'#2f5f8f' };
  function _brShort(r){
    var n = String(r.new_version_name || ''), i = n.indexOf(':'), s = (i > 0 ? n.slice(0, i) : n).trim();
    return (s.indexOf(' ') === -1) ? n.trim() : s;   // a one-word head ("Root") says nothing alone → keep the full name
  }
  function _brTitle(r){
    var s = _brShort(r), cn = String(r.contract || '');
    return (cn && s.toLowerCase().indexOf(cn.toLowerCase()) === -1) ? cn + ' · ' + s : s;
  }
  function _brIsSplit(r){
    if(!r.from_version || r.from_version === 'none') return false;
    return D.branches.filter(function(x){ return x.from_version === r.from_version; }).length > 1;
  }
  function _buildEntries(){
    // Tradition filter HIDES non-matching rows (filtered at the end of this fn); untagged rows stay.
    var schOk = D.scholars.filter(function(s){ return _confOk(s.assurance); });
    var entries = [];
    if(F.show.has('scholars')){
      schOk.forEach(function(s){
        var yr = _py(s.birth_year); if(yr==null) return;
        // CONTRACT filter → HIDE (never render) scholars that don't touch a selected contract. When the
        // filter is empty this is skipped, so default behaviour (all scholars shown) is unchanged.
        if(F.contract.size && !_contractOk(Array.from(_rowContracts('scholar', s.id)))) return;
        var death = (s.death_year==='living') ? 'living' : (_py(s.death_year)!=null ? _py(s.death_year) : (s.death_year||'?'));
        var meta = 'b.'+yr+(death?'–'+death:'')
                 + (s.sect?' · '+s.sect:'')
                 + (s.madhhab && s.madhhab!=='non-denominational' ? ' · '+s.madhhab : '');
        entries.push({ kind:'scholar', id:s.id, yr:yr, title:s.name, meta:meta, conf:_conf(s.assurance), tradState:_tradState('scholar', s.id) });
      });
    }
    if(F.show.has('books')){
      D.books.forEach(function(b){
        var yr = _py(b.year_ce); if(yr==null) return;
        if(!_confOk(b.assurance)) return;
        if(!_contractOk(b.contracts_covered)) return;
        var meta = _bookAuthorLabel(b)+' · '+yr+' CE'+(b.year_ah?' · '+b.year_ah+' AH':'');
        entries.push({ kind:'book', id:b.id, yr:yr, title:(b.title_english||b.title_original||b.id), meta:meta, conf:_conf(b.assurance), url:(b.public_url||'') });
      });
    }
    if(F.show.has('events')){
      D.events.forEach(function(e){
        var yr = _py(e.year); if(yr==null) return;
        if(!_confOk(e.assurance)) return;
        if(!_contractOk(e.linked_contracts)) return;
        var meta = (e.country?e.country+' · ':'')+String(e.type||'').replace(/_/g,' ');
        entries.push({ kind:'event', id:e.id, yr:yr, title:e.event, meta:meta, conf:_conf(e.assurance) });
      });
    }
    // Dated lineage_v4 rows join the same spine, by year. DEDUP keys off the scholar/book/event titles above.
    if(F.show.has('lineage')){
      var _taken = {};
      entries.forEach(function(en){ _taken[String(en.title||'').trim().toLowerCase()+'@'+en.yr] = true; });
      _lineageDated(_taken).forEach(function(en){ entries.push(en); });
    }
    // Family-tree steps (usul_branches) that have a year → rows on the left, for each ticked contract
    // (28 Nov 2026, Adam: the moments a contract changed or split sit on the timeline like events).
    // Badge SPLIT when the step's parent has more than one child in the tree, else CHANGE. Undated steps never get a row.
    if(F.contract.size && D.branches){
      D.branches.forEach(function(r){
        if(typeof r.year_ce !== 'number' || !F.contract.has(r.contract_id)) return;
        entries.push({ kind:'branch', id:r.id, yr:r.year_ce, title:_brTitle(r), meta:'', conf:(_brIsSplit(r) ? BR_SPLIT : BR_CHANGE) });
      });
    }
    entries.sort(function(a,b){ if(a.yr!==b.yr) return a.yr-b.yr; return String(a.title||'').localeCompare(String(b.title||'')); });
    // Tradition filter now HIDES non-matching rows (Adam, 2026-08-05) so the
    // timeline visibly shortens — was greyed (fin-row-tdim). Untagged rows
    // stay visible and marked, per the locked rule (never hidden).
    entries = entries.filter(function(en){ return en.tradState !== 'off'; });
    return entries;
  }

  // ── Year -> Y (piecewise-linear over rendered rows; mirrors _tkYrToY) ──
  function _finYrToY(yr, rows, totalH){
    if(!rows.length) return PAD;
    if(rows.length===1) return rows[0].y + ROW_H/2;
    var first = rows[0], last = rows[rows.length-1];
    if(yr <= first.yr){
      var a=rows[0], b=rows[1];
      if(b.yr===a.yr) return a.y;
      return Math.max(0, a.y + ((b.y-a.y)/(b.yr-a.yr))*(yr-a.yr));
    }
    if(yr >= last.yr){
      var L=rows[rows.length-1], P=rows[rows.length-2];
      if(L.yr===P.yr) return L.y + ROW_H;
      return Math.min(totalH, L.y + ((L.y-P.y)/(L.yr-P.yr))*(yr-L.yr));
    }
    for(var i=1;i<rows.length;i++){
      if(rows[i].yr >= yr){
        var pr=rows[i-1], cu=rows[i];
        if(cu.yr===pr.yr) return cu.y;
        return pr.y + ((yr-pr.yr)/(cu.yr-pr.yr))*(cu.y-pr.y);
      }
    }
    return last.y + ROW_H;
  }

  function _eraBandsHtml(rows, totalH, minY){
    var h = '';
    FIN_ERAS.forEach(function(era){
      var y1 = Math.max(minY, _finYrToY(era.start, rows, totalH));
      var y2 = Math.min(totalH, _finYrToY(era.end, rows, totalH));
      if(y2 - y1 <= 0) return;
      var bandH = y2 - y1;
      h += '<div class="fin-era-band" style="top:'+y1+'px;height:'+bandH+'px;background:linear-gradient(to right,transparent 15%,rgba('+era.glow+',0.04) 50%,rgba('+era.glow+',0.10) 100%)">';
      if(bandH >= 20){
        h += '<span class="fin-era-band-label" style="color:rgba('+era.glow+',0.85)">'+_esc(era.name)+'</span>';
        h += '<span class="fin-era-band-dates" style="color:rgba('+era.glow+',0.7)">'+_esc(era.dates)+'</span>';
      }
      h += '</div>';
    });
    return h;
  }

  // ── Concept-family parabolic arcs (right of stem) ──
  function _buildArcs(rows, totalH){
    if(!F.concepts.size) return null;
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'fin-concept-arcs');
    // Bounded width + capped peak so arcs stay inside .fin-canvas, never reaching the hub.
    svg.style.cssText = 'position:absolute;top:0;left:'+(STEM_X+6)+'px;width:300px;height:'+totalH+'px;pointer-events:none;z-index:0;overflow:hidden';
    var sel = D.families.filter(function(fm){ return F.concepts.has(fm.id); });
    var i = 0;
    sel.forEach(function(fm){
      var orig = _familyOrigin(fm);
      var y1 = _finYrToY(orig.year, rows, totalH);
      var y2 = _finYrToY(PRESENT, rows, totalH);
      if(y2 < y1){ var t=y1; y1=y2; y2=t; }
      if(y2 - y1 < 24) y2 = y1 + 24;
      var midY = (y1+y2)/2;
      var peakX = Math.min(280, 44 + i*22);   // cap ~300px from the spine
      var color = fm.color || '#D4AF37';
      var d = 'M 0 '+y1.toFixed(1)
            + ' C '+(peakX*0.4).toFixed(1)+' '+(y1+(midY-y1)*0.2).toFixed(1)
            + ', '+peakX.toFixed(1)+' '+(y1+(midY-y1)*0.5).toFixed(1)
            + ', '+peakX.toFixed(1)+' '+midY.toFixed(1)
            + ' C '+peakX.toFixed(1)+' '+(midY+(y2-midY)*0.5).toFixed(1)
            + ', '+(peakX*0.4).toFixed(1)+' '+(midY+(y2-midY)*0.8).toFixed(1)
            + ', 0 '+y2.toFixed(1);
      var path = document.createElementNS(NS,'path');
      path.setAttribute('d', d); path.setAttribute('fill','none'); path.setAttribute('stroke', color);
      path.setAttribute('stroke-opacity','0.75'); path.setAttribute('stroke-width','2.5');
      path.setAttribute('data-fam', fm.id); path.style.pointerEvents = 'stroke'; path.style.cursor = 'pointer';
      svg.appendChild(path);
      [y1, y2].forEach(function(yy){
        var c = document.createElementNS(NS,'circle');
        c.setAttribute('cx','0'); c.setAttribute('cy', yy.toFixed(1)); c.setAttribute('r','3.5');
        c.setAttribute('fill', color); c.setAttribute('data-fam', fm.id);
        c.style.pointerEvents = 'all'; c.style.cursor = 'pointer';
        svg.appendChild(c);
      });
      var lbl = document.createElementNS(NS,'text');
      lbl.setAttribute('x', (peakX+8).toFixed(1)); lbl.setAttribute('y', (y1+3).toFixed(1));
      lbl.setAttribute('fill', color); lbl.setAttribute('fill-opacity','0.92');
      lbl.setAttribute('font-family','Cinzel,serif'); lbl.setAttribute('font-size','10');
      lbl.setAttribute('letter-spacing','.06em'); lbl.setAttribute('font-weight','600');
      lbl.setAttribute('data-fam', fm.id); lbl.style.pointerEvents = 'all'; lbl.style.cursor = 'pointer';
      lbl.textContent = String(fm.family_name||fm.id).toUpperCase()+' · '+(orig.approx?'c.':'')+orig.year+' CE';
      svg.appendChild(lbl);
      i++;
    });
    return svg;
  }

  // ── Render the canvas ──
  function _render(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var entries = _buildEntries();
    _entries = entries;
    // Qur'an material is UNDATED and NEVER a spine row — its verses feed the QUR'AN READ pill only.
    var ro = document.getElementById('finance-readout');
    if(ro) ro.textContent = entries.length + ' rows';
    if(!entries.length){
      canvas.style.height = '';
      canvas.innerHTML = '<div class="fin-empty">No rows match the current filters.<br>Adjust the filter bar above, or press RESET.</div>';
      return;
    }
    // THINK-style Qur'an rows: one per SHOWN concept (CONCEPTS filter) that has a cited verse.
    var startConcepts = D.families
      .filter(function(fm){ return F.concepts.has(fm.id); })
      .map(function(fm){ return { fm:fm, verses:_familyVerses(fm) }; })
      .filter(function(s){ return s.verses.length; });
    var startN = startConcepts.length;

    // ── Spine header Qur'an pill (mirror LADDER's fin-qpill / fin-qread split) ──
    //    The gold QUR'AN pill is a PERMANENT fixture of the spine — always visible,
    //    exactly like LADDER, whether or not anything is selected. The SEPARATE READ
    //    pill beside it is what toggles by data: live (gold, clickable) only when a
    //    contract's lineage quran row cites verses (SAME resolution LADDER uses), or a
    //    concept with a cited verse is selected; otherwise pale/inactive. No fabrication.
    var _pill = null;   // { active:bool, row:<quran-verses row | synthetic | null> }
    // A selected QUR'AN WORD drives the pill first: glow:true → its verses[] light READ gold; glow:false → pale.
    var _qwSel = F.qwords.size ? _qwordById(Array.from(F.qwords)[0]) : null;
    if(_qwSel){
      var _qwLive = !!(_qwSel.glow && _qwSel.verses && _qwSel.verses.length);
      _pill = { active:_qwLive, row:(_qwLive ? { stage:'quran', stage_label:(_qwSel.english || _qwSel.arabic || "Qur'an word"),
                crosstag:{ quran_verses:_qwSel.verses.slice() } } : null) };
    }
    var _pillC = (F.contract.size === 1) ? Array.from(F.contract)[0] : null;
    if(!_pill && _pillC && /^C\d{2}$/.test(_pillC)){
      var _pillLin = (D && D.lineage) || [];
      var _pillRow = _pillLin.filter(function(r){ return r.contract === _pillC && r.stage === 'quran'; })[0] || null;
      var _pillV = _pillRow && _pillRow.crosstag && _pillRow.crosstag.quran_verses;
      // QUR'AN pill always shows for a chosen contract; READ is live only when verses are actually cited.
      _pill = { active:!!(_pillV && _pillV.length), row:_pillRow };
    }
    // Row-0 name label (shown only beside concept rows): the qword's English name, else the ticked contract's name.
    var _pillName = _qwSel ? (_qwSel.english || _qwSel.arabic || '')
                  : (_pill && _pillC && _idx.contract[_pillC] ? (_idx.contract[_pillC].name || _pillC) : '');
    // Concept rows: synthetic quran-verses row per concept → same Verses panel as the row-0 READ.
    var _conceptRows = {};
    startConcepts.forEach(function(s){
      _conceptRows[s.fm.id] = { stage:'quran', stage_label:s.fm.family_name,
        crosstag:{ quran_verses:s.verses.map(function(v){ return v.surah+':'+v.ayah; }) } };
    });

    var PILL_ROW  = 40;                                       // one stacked pill row (row 0 = contract, rows 1..n = concepts)
    var PILL_BAND = (1 + startN) * PILL_ROW + 24;             // reserved band above the first dated row — clears title/era text
    var pillY  = PAD + PILL_ROW/2;                            // row-0 (contract) pill centre

    // ── Term buckets — run for ONE OR MORE ticked contracts. Three-way split on the FINAL enriched date
    //    rules (see _termOriginYear), computed PER ticked contract (a term belongs to a contract when its
    //    parent_contract C## codes include it — a term tied to two ticked contracts appears under both):
    //      PLOTTED    → plain-year terms → coloured tiles + a weaving vein per contract.
    //      QUR'AN BLOCK → earliest_date_ce contains 'undated (Qur'an block rule)' → chip strip below the pill.
    //      PENDING    → everything else (NEEDS_VERIFICATION + non-plain formats) → bottom strip, not plotted.
    // Lanes are assigned in ticked-code order (sorted) so the layout is deterministic.
    var _cids = Array.from(F.contract).filter(function(c){ return /^C\d{2}$/.test(c); }).sort();
    var _tByC = _cids.map(function(cid){
      var cterms = D.terms.filter(function(t){ return _termContracts(t).indexOf(cid) !== -1; });
      var plotted = [], qblock = [], pending = [];
      cterms.forEach(function(t){
        var yr = _termOriginYear(t);
        if(yr != null){ plotted.push({ t:t, yr:yr, approx:false }); return; }
        var lyr = _termLatestYear(t);   // rough/period date → plot at the END of the period, marked approx
        if(lyr != null){ plotted.push({ t:t, yr:lyr, approx:true }); return; }
        var raw = (t.earliest_date_ce == null ? '' : String(t.earliest_date_ce));
        if(/undated \(qur['’]?an block rule\)/i.test(raw)) qblock.push(t);
        else pending.push(t);
      });
      plotted.sort(function(a,b){ return a.yr - b.yr; });
      return { cid:cid, plotted:plotted, qblock:qblock, pending:pending };
    });
    // Union of qblock / pending across ticked contracts (each term shown ONCE) → the two strips + band size.
    var _qUnion = [], _pUnion = [], _seenQ = {}, _seenP = {};
    _tByC.forEach(function(b){
      b.qblock.forEach(function(t){ if(!_seenQ[t.id]){ _seenQ[t.id] = 1; _qUnion.push(t); } });
      b.pending.forEach(function(t){ if(!_seenP[t.id]){ _seenP[t.id] = 1; _pUnion.push(t); } });
    });
    var _hasTerms = _cids.length > 0;

    // Reserve a band below the pill for the QUR'AN-BLOCK chip strip so it never overlaps the spine.
    // Estimate wrapped height from the chip count (~6 chips/row); corrected by measurement after render.
    var _qbCount = _qUnion.length;
    var QBLOCK_BAND = _qbCount ? (30 + Math.ceil(_qbCount / 6) * 28) : 0;
    var topPad = PAD + PILL_BAND + QBLOCK_BAND;   // dated spine begins below pill (+ qblock band)

    // Left flow is the real dated `entries` only. Plotted term origins are NOT woven in here — they
    // render as coloured tiles on the RIGHT of the stem (see below). Era bands, concept arcs and year
    // math are therefore exactly as before.
    var layoutRows = entries;
    layoutRows.forEach(function(en, i){ en.y = topPad + i*ROW_H; });
    var totalH = topPad + layoutRows.length*ROW_H + PAD;
    var rows = entries; // year-mapping / arcs / era bands use the real dated rows only

    var html = '';
    html += '<div class="fin-stem-cap" style="top:2px">CE</div>';
    var stemTop = topPad - 6;
    html += '<div class="fin-stem" style="top:'+stemTop+'px;height:'+(totalH-stemTop-PAD+6)+'px"></div>';

    // Spine header — the gold QUR'AN pill is ALWAYS rendered; only the READ pill toggles
    // (live/clickable when verses are cited, else pale/inactive).
    var _pillActive = !!(_pill && _pill.active);
    html += '<div class="fin-qpill-wrap" style="top:'+pillY+'px">'
          + '<span class="fin-qpill">QUR\'AN</span>'
          + '<span class="fin-qread'+(_pillActive ? '' : ' fin-qread-off')+'"'+(_pillActive ? ' data-fin-pill-read="1"' : '')+'>READ</span>'
          + ((startN && _pillName) ? '<span class="fin-qpill-name" style="color:var(--muted,#6B7B8C)">'+_esc(_pillName)+'</span>' : '')
          + '</div>';
    // Concept pill rows — identical QUR'AN + READ pills stacked under row 0, family name to the right.
    startConcepts.forEach(function(s, idx){
      var y = PAD + (idx+1)*PILL_ROW + PILL_ROW/2, n = s.verses.length;
      html += '<div class="fin-qpill-wrap" style="top:'+y+'px">'
            + '<span class="fin-qpill">QUR\'AN</span>'
            + '<span class="fin-qread" data-fin-concept-read="'+_esc(s.fm.id)+'">READ</span>'
            + '<span class="fin-qpill-name" data-fam="'+_esc(s.fm.id)+'" title="'+n+' cited verse'+(n===1?'':'s')+'" style="color:'+(s.fm.color || '#D4AF37')+'">'+_esc(s.fm.family_name)+'</span>'
            + '</div>';
    });

    // QUR'AN-BLOCK terms — undated by the Qur'an block rule. Chip strip directly below the gold pill,
    // in the qblock band reserved above. Chips route to the term details panel (data-term-chip → _selectTerm).
    if(_qUnion.length){
      var _qbTop = PAD + PILL_BAND - 8;
      html += '<div class="fin-term-qblock" id="fin-term-qblock" style="top:'+_qbTop+'px">'
            + '<div class="fin-term-qblock-head">QUR\'ANIC-ERA TERMS · undated ('+_qUnion.length+')</div>'
            + '<div class="fin-term-qblock-chips">'
            + _qUnion.map(function(t){ return '<span class="fin-term-undated-chip" data-term-chip="'+_esc(t.id)+'">'+_esc(t.term_english||t.id)+'</span>'; }).join('')
            + '</div></div>';
    }


    var shown = {};
    entries.forEach(function(en){
      var midY = en.y + ROW_H/2;
      if(shown[en.yr]){ shown[en.yr].count++; return; }
      shown[en.yr] = { midY:midY, count:1 };
    });
    Object.keys(shown).forEach(function(yr){
      var info = shown[yr], n = Number(yr), multi = info.count>1 ? ' year-multi' : '';
      html += '<div class="fin-yr-mark'+multi+'" style="top:'+info.midY+'px;'+(_showCE?'':'display:none')+'">'+Math.abs(n)+'<span class="year-era">'+(n<0?'BCE':'CE')+'</span></div>';
      var hij = _rowsHijri(entries.filter(function(en){ return en.yr === n; }), n);
      html += '<div class="fin-hij-mark'+multi+'" style="top:'+info.midY+'px;'+(_showHijri?'':'display:none')+'">'+(hij<0?Math.abs(hij)+'<span class="year-era">ق.هـ</span>':hij+'<span class="year-era">هـ</span>')+'</div>';
    });

    html += '<div class="fin-ruler-toggle" style="top:'+(PAD-28)+'px">'
          + '<span class="fin-ruler-btn'+(_showCE?' on':'')+'" data-ruler="ce">CE</span>'
          + '<span class="fin-ruler-sep">│</span>'
          + '<span class="fin-ruler-btn'+(_showHijri?' on':'')+'" data-ruler="hij">هـ</span></div>';

    html += _eraBandsHtml(rows, totalH, stemTop);

    // ORIGIN 610–632 band — labels the top origin rows. The main dated spine begins at 632; rows ≥632
    // flow normally. Neutral stone tone (gold stays reserved). Its label is pushed DOWN (margin-top)
    // so it never collides with the "Prophetic Era / Before 632 CE" era label pinned at the band top.
    if(rows.some(function(r){ return r.yr >= 610 && r.yr <= 632; })){
      var _oy1 = Math.max(stemTop, _finYrToY(610, rows, totalH));
      var _oy2 = Math.min(totalH, _finYrToY(632, rows, totalH));
      if(_oy2 - _oy1 > 4){
        html += '<div class="fin-era-band" style="top:'+_oy1+'px;height:'+(_oy2-_oy1)+'px;background:linear-gradient(to right,transparent 15%,rgba(201,191,168,0.05) 50%,rgba(201,191,168,0.12) 100%)">'
              + '<span class="fin-era-band-label" style="color:rgba(201,191,168,0.9);margin-top:34px">ORIGIN 610–632</span>'
              + '<span class="fin-era-band-dates" style="color:rgba(201,191,168,0.75)">origin band</span>'
              + '</div>';
      }
    }

    // Single-line spine rows: title + confidence/assurance chip ONLY. All detail (evidence, dating,
    // grading, notes, verse refs, book URL) lives in the DETAILS panel shown on click.
    layoutRows.forEach(function(en){
      var midY = en.y + ROW_H/2;
      var _tdim = (en.tradState === 'off') ? ' fin-row-tdim' : '';
      var _utag = (en.tradState === 'untagged') ? '<span class="fin-tag fin-tag-untagged">untagged</span>' : '';
      html += '<div class="fin-row fin-row-1l'+_tdim+'" data-kind="'+en.kind+'" data-id="'+_esc(en.id)+'"'+(en.kind==='lineage' ? ' data-stage="'+_esc(en.stage||'')+'"' : '')+' data-y="'+midY+'" style="top:'+en.y+'px;height:'+ROW_H+'px">';
      html += '<div class="fin-row-title fin-row-title-fx"><span class="fin-row-nm" title="'+_esc(en.title)+'">'+_esc(en.title)+'</span><span class="fin-badge fin-badge-'+en.conf.key+'">'+en.conf.label+'</span>'+(en.note && en.note.length <= 30 && en.note !== 'attribution disputed' ? '<span class="fin-tag">'+_esc(en.note)+'</span>' : '')+_utag+'</div>';
      html += '</div>';
      html += '<div class="fin-conf-dot'+_tdim+'" data-id="'+_esc(en.id)+'" style="top:'+midY+'px;background:'+en.conf.color+'"></div>';
    });

    // ── Term origins — shown when ONE OR MORE contracts are ticked (buckets computed above). Each ticked
    //    contract gets its OWN weaving lifeline (own lane, colour, earliest-evidence start, dashed cap) in a
    //    SHARED tile column. PLOTTED → tiles + veins; QUR'AN-BLOCK / PENDING → union strips. 0 ticked → none.
    if(_hasTerms){
      var STEM_RIGHT = 506, LANE0 = 545, _lifeBot = totalH - PAD;

      // A left-spine entry's contracts: books/events/scholars via _rowContracts; lineage via _idx.lineage.
      var _entryHasC = function(en, cid){
        if(en.kind === 'lineage'){ var lr = _idx.lineage[en.id]; return !!(lr && lr.contract === cid); }
        return _rowContracts(en.kind, en.id).has(cid);
      };
      // Earliest documented left-row Y for a contract (rows are year-sorted) — never guesses a year.
      var _earliestYForC = function(cid, fallbackY){
        for(var _r = 0; _r < rows.length; _r++){ if(_entryHasC(rows[_r], cid)) return _finYrToY(rows[_r].yr, rows, totalH); }
        return fallbackY;
      };

      // ── Contract lifelines as FAMILY TREES (28 Nov 2026, Adam). The floating term boxes are gone. Each ticked
      //    contract's line starts at its earliest left row and follows its family tree (usul_branches): where a step
      //    has more than one child the line SPLITS; the child that starts last carries on the main lane, the others
      //    branch off on new lanes. A dated step sits at its own year (its row is on the left); an undated step sits
      //    just below its parent (no year shown or guessed). Lines with no further child run on to today.
      //    Only a small name tag sits beside each step; everything else opens in the details panel on click.
      var _svgInner = '', _tagHtml = '', LANE_W = 30, UND_STEP = 26, TAG_W = 230, _blockX = LANE0;
      _cids.forEach(function(cid){
        var col = CONTRACT_COLORS[cid] || '#D4AF37';
        var _fbY = rows.length ? _finYrToY(rows[0].yr, rows, totalH) : topPad;
        var _trunkTop = _earliestYForC(cid, _fbY);
        var root = D.branchById && D.branchById[cid + '-B00'];
        if(D.qToCById && D.qToCById[cid]){
          var _tipTop = Math.max(pillY, _trunkTop - 80);
          if(_tipTop < _trunkTop - 2){
            _svgInner += '<path d="M '+STEM_RIGHT+' '+_trunkTop.toFixed(1)+' L '+STEM_RIGHT+' '+_tipTop.toFixed(1)+'"'
                       + ' fill="none" stroke="'+col+'" stroke-width="2" stroke-opacity="0.7" stroke-dasharray="4 4"/>';
          }
        }
        var x0 = _blockX;
        _svgInner += '<circle cx="'+STEM_RIGHT+'" cy="'+_trunkTop.toFixed(1)+'" r="3" fill="'+col+'"/>'
                   + '<path d="M '+STEM_RIGHT+' '+_trunkTop.toFixed(1)+' C '+(STEM_RIGHT+20)+' '+_trunkTop.toFixed(1)+', '+x0+' '+(_trunkTop+4).toFixed(1)+', '+x0+' '+(_trunkTop+18).toFixed(1)+'"'
                   + ' fill="none" stroke="'+col+'" stroke-width="3" stroke-opacity="0.9"/>';
        if(!root){   // no family tree for this contract: one plain line, as before
          _svgInner += '<path d="M '+x0+' '+(_trunkTop+18).toFixed(1)+' L '+x0+' '+_lifeBot+'" fill="none" stroke="'+col+'" stroke-width="3" stroke-opacity="0.9"/>';
          _blockX += LANE_W + 40;
          return;
        }
        var kids = _ftKids(cid), nodes = [], laneN = 0;
        var place = function(r, y, lane, parent){
          var n = { r:r, y:y, lane:lane, parent:parent }; nodes.push(n);
          var ch = (kids[r.id] || []).map(function(k){ return k.r; });
          var und = 0;
          var cy = ch.map(function(c){
            return (typeof c.year_ce === 'number') ? Math.max(_finYrToY(c.year_ce, rows, totalH), y + 12) : y + UND_STEP * (++und);
          });
          var last = ch.length ? Math.max.apply(null, cy) : _lifeBot;
          n.end = ch.length ? last : _lifeBot;
          var lastI = cy.indexOf(last);
          ch.forEach(function(c, i){ place(c, cy[i], (i === lastI) ? lane : ++laneN, n); });
        };
        place(root, _trunkTop + 18, 0, null);
        var xOf = function(lane){ return x0 + lane * LANE_W; };
        nodes.forEach(function(n){
          var x = xOf(n.lane);
          if(n.parent && n.parent.lane !== n.lane){
            var xp = xOf(n.parent.lane), ys = Math.max(n.parent.y, n.y - 34);
            _svgInner += '<path d="M '+xp+' '+ys.toFixed(1)+' C '+xp+' '+(ys + (n.y - ys) * 0.6).toFixed(1)+', '+x+' '+(n.y - (n.y - ys) * 0.5).toFixed(1)+', '+x+' '+n.y.toFixed(1)+'"'
                       + ' fill="none" stroke="'+col+'" stroke-width="3" stroke-opacity="0.9"/>';
          }
          _svgInner += '<path d="M '+x+' '+n.y.toFixed(1)+' L '+x+' '+n.end.toFixed(1)+'" fill="none" stroke="'+col+'" stroke-width="3" stroke-opacity="0.9"/>'
                     + '<circle cx="'+x+'" cy="'+n.y.toFixed(1)+'" r="4" fill="#fff" stroke="'+col+'" stroke-width="2"/>';
        });
        // Name tags: one column to the right of this contract's lanes, nudged so they never overlap,
        // each joined to its step by a faint dotted leader.
        var tagX = xOf(laneN) + 22, prevY = -1e9;
        nodes.slice().sort(function(a, b){ return a.y - b.y; }).forEach(function(n){
          var ty = Math.max(n.y - 11, prevY + 24); prevY = ty;
          var yrTxt = (typeof n.r.year_ce === 'number') ? n.r.year_ce + ' CE' : 'year not known';
          _svgInner += '<path d="M '+(xOf(n.lane) + 5)+' '+n.y.toFixed(1)+' L '+(tagX - 2)+' '+(ty + 11).toFixed(1)+'" fill="none" stroke="'+col+'" stroke-width="1" stroke-opacity="0.45" stroke-dasharray="2 3"/>';
          _tagHtml += '<div class="fin-br-tag'+(typeof n.r.year_ce === 'number' ? '' : ' fin-br-tag-und')+'" data-br-tag="'+_esc(n.r.id)+'"'
                    + ' style="top:'+ty.toFixed(1)+'px;left:'+tagX+'px;max-width:'+TAG_W+'px;border-left-color:'+col+'"'
                    + ' title="'+_esc(_brShort(n.r)+' — '+yrTxt)+'">'+_esc(_brShort(n.r))+'</div>';
        });
        _blockX = tagX + TAG_W + 30;
      });
      html += '<svg class="fin-term-lifelines-svg" width="'+Math.max(1300, _blockX)+'" height="'+totalH+'" style="position:absolute;left:0;top:0;pointer-events:none;z-index:3;overflow:visible">'
            + _svgInner + '</svg>' + _tagHtml;

      if(_pUnion.length){
        html += '<div class="fin-term-undated" id="fin-term-undated" style="top:'+totalH+'px">'
              + '<div class="fin-term-undated-head">TERM ORIGINS — NOT PLOTTED ('+_pUnion.length+')</div>'
              + '<div class="fin-term-undated-chips">'
              + _pUnion.map(function(t){
                  var raw = (t.earliest_date_ce == null ? '' : String(t.earliest_date_ce).trim());
                  var showDate = raw && !/NEEDS_VERIFICATION/i.test(raw);
                  return '<span class="fin-term-undated-chip" data-term-chip="'+_esc(t.id)+'">'+_esc(t.term_english||t.id)
                       + (showDate ? ' <span class="fin-term-chip-date">('+_esc(raw)+')</span>' : '')
                       + '</span>';
                }).join('')
              + '</div></div>';
      }
    }

    // Tradition lifelines removed 26 Nov 2026 (Adam): the lines floated far right with nothing joining them to
    // their rows. The tradition colour bar on each row label already shows the tradition.

    canvas.style.height = totalH+'px';
    canvas.innerHTML = html;
    var svg = _buildArcs(rows, totalH);
    if(svg) canvas.appendChild(svg);
    _wireCanvas(canvas);

    // Grow the canvas so the undated strip (absolute, below the spine) is fully scrollable into view.
    var _ub = canvas.querySelector('#fin-term-undated');
    if(_ub) canvas.style.height = (totalH + _ub.offsetHeight + 48) + 'px';

    // Spine header pill READ → the SAME Verses panel LADDER opens (reuse; no new panel).
    if(_pill && _pill.active){
      var _pr = canvas.querySelector('[data-fin-pill-read]');
      if(_pr) _pr.addEventListener('click', function(e){ e.stopPropagation(); _renderQuranVersesHub(_pill.row); });
    }
    canvas.querySelectorAll('[data-fin-concept-read]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _renderQuranVersesHub(_conceptRows[el.getAttribute('data-fin-concept-read')]); });
    });

    // Reapply any active selection after a re-render.
    if(_sel){
      if(_sel.type==='row') _selectRow(_sel.kind, _sel.id);
      else if(_sel.type==='family') _selectFamily(_sel.id);
      else if(_sel.type==='contract') _selectContract(_sel.id, _sel.noDim);
      else if(_sel.type==='term') _renderHub();
      else if(_sel.type==='qword'){ _applyQwordDim(_sel.id); _renderHub(); }
    } else if(F.qwords.size){
      _applyQwordDim(Array.from(F.qwords)[0]);   // word-filter dim persists even after a cleared selection
    }
  }

  // ── Mode dispatch (TIMELINE | LADDER | STORY | RIVERS) ──
  //    TIMELINE is the original view; the others swap the canvas only.
  //    Toolbar, notice bar and right-hand hub always stay mounted.
  function _renderMode(){
    if(_mode === 'home')           _renderHome();
    else if(_mode === 'ladder')    _renderLadder();
    else if(_mode === 'lecture')   _renderLecture();
    else if(_mode === 'standards') _renderStandards();
    else if(_mode === 'report')    _renderReport();
    else if(_mode === 'archive')   _renderArchive();
    else if(_mode === 'upload')    _renderUpload();
    else if(_mode === 'reader')    _renderStandardsReader();
    else if(_mode === 'htw')       _renderHtwPage();
    else if(_mode === 'prism')     _renderPrism();
    else if(_mode === 'people')    _renderPeople();
    else if(_mode === 'books')     _renderBooks();
    else if(_mode === 'trace')     _renderTrace();
    else if(_mode === 'reliability') _renderReliability();
    else                           _render();
  }
  // Reflect the active mode on #finance-view so per-mode CSS can hide filters.
  function _applyModeAttr(){ var fv = document.getElementById('finance-view'); if(fv) fv.setAttribute('data-mode', _mode); }
  // Always-visible name of the page the user is on (shown as a chip in the toolbar).
  function _pageLabel(m){
    var L = { home:'HOME', trace:'TRACE', timeline:'TIMELINE', ladder:'LADDER', prism:'PRISM', people:'PEOPLE', books:'BOOKS',
              reader:'STANDARDS', lecture:'LECTURE', htw:'HOW THIS WORKS', upload:'UPLOAD',
              standards:'SETTINGS', report:'REPORT', archive:'ARCHIVE', reliability:'RELIABILITY' };
    return L[m] || String(m || '').toUpperCase();
  }
  // ── Page history (27 Nov 2026). Each step = { m: mode, t: lecture topic }. In-app ← BACK and the
  //    browser's back / forward buttons walk the same list; the browser stays inside USUL. ──
  var _fwdStack = [];
  function _histOK(){ try{ return !!(window.history && history.pushState); }catch(e){ return false; } }
  function _pushNav(){
    _navStack.push({ m:_mode, t:_lecTopic }); if(_navStack.length > 40) _navStack.shift();
    _fwdStack = [];
    if(_histOK()){ try{ history.pushState({ usulDepth:_navStack.length }, ''); }catch(e){} }
  }
  function _restore(s){
    _lecTopic = s.t || { kind:'master' };
    if(s.m === _mode){ _clearSelection(); _renderMode(); _syncBackBtn(); }
    else _setMode(s.m, true);
  }
  function _stepBack(){ if(!_navStack.length) return; _fwdStack.push({ m:_mode, t:_lecTopic }); _restore(_navStack.pop()); }
  function _stepFwd(){ if(!_fwdStack.length) return; _navStack.push({ m:_mode, t:_lecTopic }); _restore(_fwdStack.pop()); }
  function _onPop(e){
    if(!_mounted) return;
    var d = e && e.state && typeof e.state.usulDepth === 'number' ? e.state.usulDepth : 0;
    while(d < _navStack.length) _stepBack();
    while(d > _navStack.length && _fwdStack.length) _stepFwd();
  }
  // Open a lecture topic from anywhere, as ONE history step.
  function _goLecture(topic){
    if(_mode === 'lecture'){ _setLecTopic(topic); return; }
    _pushNav(); _lecTopic = topic || { kind:'master' }; _setMode('lecture', true);
  }
  function _setMode(m, _fromBack){
    if(m === _mode) return;
    if(!_fromBack) _pushNav();
    _mode = m;
    var _pc = document.getElementById('fin-cur-page'); if(_pc) _pc.textContent = _pageLabel(m);
    _applyModeAttr();
    _clearSelection();   // drop any timeline selection; hub returns to its hint state
    var tb = document.getElementById('finance-toolbar');
    if(tb) tb.querySelectorAll('.fin-mode-btn').forEach(function(b){
      b.classList.toggle('on', b.getAttribute('data-mode') === m);
    });
    _renderMode();
    _syncBackBtn();
  }
  function _goBack(){
    if(!_navStack.length) return;
    // Let the browser do the step when its history is ours, so browser back / forward stay in step.
    if(_histOK() && history.state && history.state.usulDepth === _navStack.length){ history.back(); return; }
    _stepBack();
  }
  function _syncBackBtn(){ var b = document.getElementById('fin-back-btn'); if(b) b.disabled = (_navStack.length === 0); }

  // ── LECTURE mode — the "elevator ride": read a topic top-to-bottom as a document ──
  //    Master course → word lectures (D.qlayer) + contract lectures (D.lineage_v4).
  var LEC_STAGE_ORDER = ['quran','hadith','tafsir','classical_fiqh','modern_codification','current_status'];

  function _lecBadge(a){ var c = _conf(a); return '<span class="fin-badge fin-badge-'+c.key+'">'+c.label+'</span>'; }
  function _lecEntityTag(et){
    if(et === 'scholar')     return '<span class="fin-lec-enttag">Scholar</span>';
    if(et === 'institution') return '<span class="fin-lec-enttag">Institution</span>';
    return '';   // 'revelation' (and anything else) → nothing
  }
  // ── Per-row v4 enrichment (display only) — surfaces fields the base entry drops.
  //    opts.skipGrading / skipEvidence / skipBasis suppress a field the calling section already prints. ──
  function _lecDatingLine(da){
    if(!da || !da.range) return '';
    var e = da.range.earliest, l = da.range.latest;
    if(e == null && l == null) return '';
    var span = (l == null || l === e) ? String(e) : String(e) + '–' + String(l);
    var out = 'app dating ' + span + ' CE';
    if(da.confidence) out += ', ' + da.confidence + ' confidence';
    return out;
  }
  function _lecMeta(r, opts){
    opts = opts || {};
    var hm = r.hadith_meta || {};
    var chips = '';
    var stageLbl = r.stage_label || _stageName(r.stage);
    if(stageLbl)
      chips += '<span class="fin-lec-mchip fin-lec-mstage">' + _esc(stageLbl) + '</span>';
    if(r.confidence)
      chips += '<span class="fin-lec-mchip fin-lec-mconf">confidence: ' + _esc(String(r.confidence).replace(/_/g,' ')) + '</span>';
    if(!opts.skipGrading && hm.grading_app)
      chips += '<span class="fin-lec-mchip fin-lec-mgrade">grading: ' + _esc(hm.grading_app) + '</span>';
    if(r.display_note)
      chips += '<span class="fin-lec-mchip fin-lec-mnote">' + _esc(r.display_note) + '</span>';
    var h = '';
    if(chips) h += '<div class="fin-lec-mchips">' + chips + '</div>';
    var dat = _lecDatingLine(hm.dating_app);
    var parts = [];
    if(dat) parts.push(_esc(dat));
    // timeline_year_basis and internal_ref are our own record notes — not shown to readers.
    if(parts.length) h += '<div class="fin-lec-mbasis">' + parts.join(' · ') + '</div>';
    if(!opts.skipEvidence && r.evidence_display)
      h += '<div class="fin-lec-mevi">Evidence: ' + _linkifyStandards(_pubClean(r.evidence_display)) + '</div>';
    if(r.id) h += '<div class="fin-lec-mid">' + _esc(r.id) + '</div>';
    return h;
  }
  function _setLecTopic(topic){
    topic = topic || { kind:'master' };
    if(_lecTopic && _lecTopic.kind === topic.kind && _lecTopic.id === topic.id){ _renderLecture(); return; }
    _pushNav();   // each lecture topic is its own BACK step (e.g. shirkah → Mudarabah → BACK → shirkah)
    _lecTopic = topic; _renderLecture(); _syncBackBtn();
  }

  // ── Lecture levels (28 Nov 2026, Adam): BASICS (Qur'an words, chapters 1-3), CHAIN (development steps
  //    per contract, chapter 4), COURSE (the full professional manual per contract, only once it has passed QA).
  //    A contract is listed here ONLY when its file data/Finance/courses/<id>.json is built from a QA-passed manual.
  var COURSE_IDS = { C01:true, C02:true, C03:true, C05:true, C08:true, C10:true };
  var _lecLevel = 'basics';
  var _courseCache = {};

  function _renderLecture(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    if(!_lecTopic) _lecTopic = { kind:'master' };
    canvas.style.height = '';
    if(_lecTopic.kind === 'course')    _renderLectureCourse(_lecTopic.id);
    else if(_lecTopic.kind === 'contract')  _renderLectureContract(_lecTopic.id);
    else if(_lecTopic.kind === 'word') _renderLectureWord(_lecTopic.id);
    else                               _renderLectureMaster();
    var wrap = document.getElementById('finance-canvas-wrap'); if(wrap) wrap.scrollTop = 0;
  }

  // Wire all lecture cross-links (word / contract / back-to-master / view-ladder).
  function _wireLecture(canvas){
    canvas.querySelectorAll('[data-lec-word]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _setLecTopic({ kind:'word', id:this.getAttribute('data-lec-word') }); });
    });
    canvas.querySelectorAll('[data-lec-contract]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _setLecTopic({ kind:'contract', id:this.getAttribute('data-lec-contract') }); });
    });
    canvas.querySelectorAll('[data-lec-master]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _setLecTopic({ kind:'master' }); });
    });
    canvas.querySelectorAll('[data-lec-course]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _setLecTopic({ kind:'course', id:this.getAttribute('data-lec-course') }); });
    });
    canvas.querySelectorAll('[data-lec-level]').forEach(function(el){
      el.addEventListener('click', function(e){
        e.stopPropagation(); _lecLevel = this.getAttribute('data-lec-level');
        if(_lecTopic && _lecTopic.kind === 'master') _renderLecture(); else _setLecTopic({ kind:'master' });
      });
    });
    canvas.querySelectorAll('[data-crs-jump]').forEach(function(a){
      a.addEventListener('click', function(e){ e.stopPropagation(); var t = document.getElementById(this.getAttribute('data-crs-jump')); if(t) t.scrollIntoView({ behavior:'smooth', block:'start' }); });
    });
    canvas.querySelectorAll('[data-lec-ladder]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _openLadderForContract(this.getAttribute('data-lec-ladder')); });
    });
    _wireStdLinks(canvas);   // clickable standard codes inside evidence / standard-landing lines
    _wireFinJumps(canvas);   // "→ read" verse affordances in lecture verse sub-titles
  }
  // Cross-mode hook → set the CONTRACT filter to exactly this contract, then show its ladder.
  function _openLadderForContract(cid){
    F.contract = new Set([cid]);
    _syncAllDD();
    if(_mode === 'ladder') _renderLadder(); else _setMode('ladder');
  }

  // ── Master course ──
  function _renderLectureMaster(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var ql = D.qlayer || {}, words = ql.rows || [], tiers = ql.tiers || {};
    var CHAP = { A:'Chapter 1', B:'Chapter 2', C:'Chapter 3' };

    var h = '<div class="fin-lecture fin-lv-'+_lecLevel+'">';
    h += '<h1 class="fin-lec-h1">Master course — Islamic finance from the Qur\'an down</h1>';
    // Depth labels (27 Nov 2026): tell the reader which lectures are short today and which carry a full chain.
    // Three levels, each with its own button.
    var LV = [
      { k:'basics', b:'BASICS', d:'The Qur\'an words behind Islamic finance: what each word means and where it stands (chapters 1-3).' },
      { k:'chain',  b:'CHAIN',  d:'Each contract step by step: from the Qur\'an and hadith through the scholars to today\'s standards (chapter 4).' },
      { k:'course', b:'COURSE', d:'The full professional manual for each contract: every school\'s position with its source, practice and governance, at exam level.' }
    ];
    var nCourse = Object.keys(COURSE_IDS).length;
    h += '<div class="fin-lec-levels">';
    LV.forEach(function(l){
      var cnt = l.k === 'course' ? ' <span class="fin-lec-lvcnt">'+nCourse+' / 10</span>' : '';
      h += '<button type="button" class="fin-lec-lvbtn fin-lv-'+l.k+(_lecLevel === l.k ? ' on' : '')+'" data-lec-level="'+l.k+'">'+l.b+cnt+'</button>';
    });
    h += '</div>';
    LV.forEach(function(l){ if(l.k === _lecLevel) h += '<p class="fin-lec-lvdesc"><span class="fin-lv-tag">'+l.b+'</span> '+_esc(l.d)+'</p>'; });

    if(_lecLevel === 'course'){
      h += '<h2 class="fin-lec-h2">Courses · The ten contracts</h2><ul class="fin-lec-list">';
      D.contracts.forEach(function(c){
        if(!/^C\d{2}$/.test(c.id)) return;
        if(COURSE_IDS[c.id]) h += '<li><a class="fin-lec-link" data-lec-course="'+_esc(c.id)+'">'+_esc(c.name)+' — '+_esc(c.description||'')+'</a>'
                                + ' <button type="button" class="fin-lec-crsbtn" data-lec-course="'+_esc(c.id)+'">COURSE →</button></li>';
        else h += '<li><span class="fin-lec-nolink">'+_esc(c.name)+' — '+_esc(c.description||'')+'</span>'
                + ' <span class="fin-lec-stat fin-lec-stat-soon">COURSE COMING</span></li>';
      });
      h += '</ul></div>';
      canvas.innerHTML = h;
      _wireLecture(canvas);
      if(ro) ro.textContent = 'Master course · COURSE';
      return;
    }

    h += '<p class="fin-lec-statkey"><span class="fin-lec-stat fin-lec-stat-full">FULL CHAIN</span> step-by-step from the Qur\'an to today\'s standards &nbsp; '
       + '<span class="fin-lec-stat fin-lec-stat-soon">SHORT · FULL STUDY COMING</span> short version now; the full study is being researched and checked</p>';

    // Chapters 1–3 = tiers A/B/C: heading + tier description + word list.
    if(_lecLevel === 'basics') ['A','B','C'].forEach(function(tier){
      var tw = words.filter(function(w){ return w.tier === tier; });
      if(!tw.length) return;
      h += '<h2 class="fin-lec-h2">'+CHAP[tier]+' · Tier '+tier+'</h2>';
      if(tiers[tier]) h += '<p class="fin-lec-tierdesc">'+_esc(tiers[tier])+'</p>';
      h += '<ul class="fin-lec-list">';
      tw.forEach(function(w){
        h += '<li><a class="fin-lec-link" data-lec-word="'+_esc(w.id)+'">'+_esc(w.arabic)+' — '+_esc(w.english)+'</a>'
           + ' <span class="fin-lec-stat fin-lec-stat-soon">SHORT · FULL STUDY COMING</span></li>';
      });
      h += '</ul>';
    });

    // Chapter 4 — the ten contracts.
    if(_lecLevel === 'chain'){
      h += '<h2 class="fin-lec-h2">Chapter 4 · The ten contracts</h2><ul class="fin-lec-list">';
      D.contracts.forEach(function(c){
        if(!/^C\d{2}$/.test(c.id)) return;
        var nSteps = (D.lineage_v4 || []).filter(function(r){ return r.contract === c.id; }).length;
        h += '<li><a class="fin-lec-link" data-lec-contract="'+_esc(c.id)+'">'+_esc(c.name)+' — '+_esc(c.description||'')+'</a>'
           + (nSteps ? ' <span class="fin-lec-stat fin-lec-stat-full">FULL CHAIN · '+nSteps+' STEPS</span>'
                     : ' <span class="fin-lec-stat fin-lec-stat-soon">SHORT · FULL STUDY COMING</span>')
           + (COURSE_IDS[c.id] ? ' <button type="button" class="fin-lec-crsbtn" data-lec-course="'+_esc(c.id)+'">COURSE →</button>' : '')
           + '</li>';
      });
      h += '</ul>';
    }
    h += '</div>';

    canvas.innerHTML = h;
    _wireLecture(canvas);
    if(ro) ro.textContent = 'Master course · ' + (_lecLevel === 'chain' ? 'CHAIN' : 'BASICS');
  }

  // ── Contract lecture — built ONLY from D.lineage_v4 rows, grouped by fixed stage order ──
  function _renderLectureContract(cid){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var c = _idx.contract[cid] || {};
    var rows = (D.lineage_v4 || []).filter(function(r){ return r.contract === cid; });

    var h = '<div class="fin-lecture fin-lv-chain">';
    h += '<a class="fin-lec-back" data-lec-master="1">← Master course</a>';
    h += '<div class="fin-wl-kicker">Master course · CHAIN · '+_esc(c.name || cid)+'</div>';
    h += '<h1 class="fin-lec-h1">'+_esc(c.name || cid)+'</h1>';
    if(c.description) h += '<p class="fin-lec-desc">'+_esc(c.description)+'</p>';
    h += '<p class="fin-lec-banner">'+_esc(NOTICE)+'</p>';
    h += '<a class="fin-lec-cross" data-lec-ladder="'+_esc(cid)+'">View ladder →</a>';
    if(COURSE_IDS[cid]) h += ' <button type="button" class="fin-lec-crsbtn" data-lec-course="'+_esc(cid)+'">COURSE →</button>';

    // One section per stage that has rows, in the fixed elevator order. Skip empties.
    LEC_STAGE_ORDER.forEach(function(stage){
      var srows = rows.filter(function(r){ return r.stage === stage; });
      if(!srows.length) return;
      var label = srows[0].stage_label || _stageName(stage);
      h += '<section class="fin-lec-sec"><h2 class="fin-lec-h2">'+_esc(label)+'</h2>';
      if(stage === 'quran')                h += _lecQuranSection(srows);
      else if(stage === 'hadith')          h += _lecHadithSection(srows);
      else if(stage === 'current_status')  h += _lecTodaySection(srows);
      else                                 h += _lecScholarSection(srows);   // tafsir / classical / modern
      h += '</section>';
    });

    h += '</div>';
    canvas.innerHTML = h;
    _wireLecture(canvas);
    if(ro) ro.textContent = 'Lecture · ' + (c.name || cid);
  }
  // ── COURSE — the full manual for one contract, from data/Finance/courses/<id>.json (blocks built by
  //    factory-scripts/usul_course_build_20261128.py from the QA-passed manual; text copied as-is). ──
  function _crsInline(s){
    return _esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>');
  }
  function _crsLoad(cid){
    if(!_courseCache[cid]){
      var u = 'data/Finance/courses/' + cid + '.json';
      _courseCache[cid] = fetch(window.dataUrl ? window.dataUrl(u) : u)
        .then(function(r){ if(!r.ok) throw new Error('HTTP '+r.status); return r.json(); })
        .catch(function(e){ delete _courseCache[cid]; throw e; });
    }
    return _courseCache[cid];
  }
  function _renderLectureCourse(cid){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var c = _idx.contract[cid] || {};
    var head = '<article class="fin-lecture fin-wl fin-crs fin-lv-course">'
             + '<a class="fin-lec-back" data-lec-master="1">← Master course</a>'
             + '<div class="fin-wl-kicker">Master course · COURSE · '+_esc(c.name || cid)+'</div>';
    if(!COURSE_IDS[cid]){
      canvas.innerHTML = head + '<p class="fin-wl-p">The course for this contract is not ready yet.</p></article>';
      _wireLecture(canvas); return;
    }
    canvas.innerHTML = head + '<div class="fin-wl-loading">Loading the course…</div></article>';
    _wireLecture(canvas);
    if(ro) ro.textContent = 'Course · ' + (c.name || cid);
    _crsLoad(cid).then(function(J){
      if(!(_mode === 'lecture' && _lecTopic && _lecTopic.kind === 'course' && _lecTopic.id === cid)) return;
      var bl = J.blocks || [];
      var h = head;
      h += '<h1 class="fin-wl-title">'+_crsInline(J.title || c.name || cid)+'</h1>';
      (J.subtitle || []).forEach(function(s, i){ h += '<div class="fin-wl-sub'+(i ? ' fin-crs-sub2' : '')+'">'+_crsInline(s)+'</div>'; });
      h += '<p class="fin-lec-cross-row"><a class="fin-lec-cross" data-lec-contract="'+_esc(cid)+'">Read the CHAIN lecture →</a></p>';
      // Contents: the top-level parts.
      var toc = bl.filter(function(b){ return b.t === 'h' && b.l <= 2 && (b.l === 1 || /^How to use/.test(b.x)); });
      h += '<nav class="fin-wl-toc"><div class="fin-wl-toc-h">In this course</div><ol>';
      toc.forEach(function(b){ h += '<li><a data-crs-jump="'+_esc(b.id)+'">'+_crsInline(b.x)+'</a></li>'; });
      h += '</ol></nav>';
      bl.forEach(function(b){
        if(b.t === 'h'){
          var cls = b.l === 1 ? 'fin-wl-part fin-crs-h1' : (b.l === 2 ? 'fin-crs-h2' : 'fin-wl-h3');
          var tag = b.l === 1 ? 'h2' : (b.l === 2 ? 'h3' : 'h4');
          h += '<'+tag+' class="'+cls+'" id="'+_esc(b.id)+'">'+_crsInline(b.x)+'</'+tag+'>';
        }
        else if(b.t === 'p')  h += '<p class="fin-wl-p">'+_crsInline(b.x)+'</p>';
        else if(b.t === 'q')  h += '<blockquote class="fin-crs-q">'+_crsInline(b.x)+'</blockquote>';
        else if(b.t === 'hr') h += '<hr class="fin-crs-hr">';
        else if(b.t === 'ul' || b.t === 'ol'){
          h += '<'+b.t+' class="fin-wl-list">' + (b.i || []).map(function(x){ return '<li>'+_crsInline(x)+'</li>'; }).join('') + '</'+b.t+'>';
        }
        else if(b.t === 'table'){
          h += '<div class="fin-crs-tblwrap"><table class="fin-crs-tbl"><thead><tr>'
             + (b.h || []).map(function(x){ return '<th>'+_crsInline(x)+'</th>'; }).join('') + '</tr></thead><tbody>'
             + (b.r || []).map(function(r){ return '<tr>' + r.map(function(x){ return '<td>'+_crsInline(x)+'</td>'; }).join('') + '</tr>'; }).join('')
             + '</tbody></table></div>';
        }
      });
      h += '<p class="fin-lec-cross-row"><a class="fin-lec-back" data-lec-master="1">← Master course</a></p></article>';
      canvas.innerHTML = h;
      _wireLecture(canvas);
    }).catch(function(e){
      if(!(_mode === 'lecture' && _lecTopic && _lecTopic.kind === 'course' && _lecTopic.id === cid)) return;
      canvas.innerHTML = head + '<p class="fin-wl-p">The course could not be loaded. Please try again.</p></article>';
      _wireLecture(canvas);
      console.warn('[finance] course not loaded: '+cid+' ('+((e && e.message) || e)+')');
    });
  }

  // Qur'an section — never a year. Verse chips + detail + detail_long + badge.
  function _lecQuranSection(rows){
    var h = '';
    rows.forEach(function(r){
      if(r.position === 'no_direct_verse') h += '<div class="fin-lec-honesty">No dedicated verse</div>';
      var verses = (r.crosstag && r.crosstag.quran_verses) || [];
      if(verses.length){
        h += '<div class="fin-lec-chips">' + verses.map(function(v){ return '<span class="fin-lec-vchip">'+_esc(v)+'</span>'; }).join('') + '</div>';
      }
      if(r.detail)      h += '<p class="fin-lec-body">'+_esc(_pubClean(r.detail))+'</p>';
      if(r.detail_long) h += _paras(r.detail_long, 'fin-lec-body') + _srcBtns(r.internal_ref, r.detail, r.detail_long, r.evidence_display);
      h += '<div class="fin-lec-badgeline">'+_linkBadge(r.assurance)+'</div>';
      h += _lecMeta(r);
    });
    return h;
  }
  // Hadith section — sahih first; da'eef corralled under "Supporting narrations only".
  function _lecHadithIsDaeef(r){ return !!(r.hadith_meta && /da/i.test(r.hadith_meta.grading_app || '')); }
  function _lecHadithEntry(r, dim){
    var hm = r.hadith_meta || {};
    var h = '<div class="fin-lec-entry'+(dim ? ' fin-lec-dim' : '')+'">';
    h += '<div class="fin-lec-subtitle">'+_esc(r.name || '')+' '+_lecBadge(r.assurance)+'</div>';
    var coll = _esc(hm.collection_label || ''), num = hm.number ? (' · '+_esc(hm.number)) : '';
    if(coll) h += '<div class="fin-lec-cite">'+coll+num+'</div>';
    if(hm.grading_app) h += '<div><span class="fin-lec-grade">'+_esc(hm.grading_app)+'</span></div>';
    if(hm.narrator)    h += '<div class="fin-lec-narr">Narrator: '+_esc(hm.narrator)+'</div>';
    var body = _pubLong(r.detail_long) || _pubClean(r.detail);
    if(body) h += (_pubLong(r.detail_long) ? _paras(r.detail_long, 'fin-lec-body') : '<p class="fin-lec-body">'+_esc(body)+'</p>') + _srcBtns(r.internal_ref, r.detail, r.detail_long, r.evidence_display);
    h += _lecMeta(r, { skipGrading:true });
    h += '</div>';
    return h;
  }
  function _lecHadithSection(rows){
    var h = '';
    var noHadith  = rows.filter(function(r){ return r.position === 'no_direct_hadith'; });
    var rest      = rows.filter(function(r){ return r.position !== 'no_direct_hadith'; });
    var main      = rest.filter(function(r){ return !_lecHadithIsDaeef(r); });
    var support   = rest.filter(_lecHadithIsDaeef);
    noHadith.forEach(function(r){ h += '<div class="fin-lec-honesty">'+_esc(_pubLong(r.detail_long) || _pubClean(r.detail) || 'No direct hadith')+'</div>'; });
    main.forEach(function(r){ h += _lecHadithEntry(r, false); });
    if(support.length){
      h += '<h3 class="fin-lec-h3">Supporting narrations only</h3>';
      support.forEach(function(r){ h += _lecHadithEntry(r, true); });
    }
    return h;
  }
  // Year display for a v4 lineage row: single year, or "start–end" when timeline_year_end differs.
  function _lecYear(r){
    if(r.timeline_year == null) return '';
    var y = String(r.timeline_year);
    if(r.timeline_year_end != null && r.timeline_year_end !== r.timeline_year) y += '–' + String(r.timeline_year_end);
    return y;
  }
  // Tafsir / Classical / Modern — scholar/institution sub-entries with date basis.
  function _lecScholarSection(rows){
    var h = '';
    rows.forEach(function(r){
      var yr = (r.timeline_year != null) ? ' ('+_esc(_lecYear(r))+')' : '';
      h += '<div class="fin-lec-entry">';
      h += '<div class="fin-lec-subtitle">'+_esc(r.name || '')+yr+' '+_lecEntityTag(r.entity_type)+' '+_lecBadge(r.assurance)+'</div>';
      if(r.work_title) h += '<div class="fin-lec-work"><em>'+_esc(r.work_title)+'</em></div>';
      var body = _pubLong(r.detail_long) || _pubClean(r.detail);
      if(body) h += (_pubLong(r.detail_long) ? _paras(r.detail_long, 'fin-lec-body') : '<p class="fin-lec-body">'+_esc(body)+'</p>') + _srcBtns(r.internal_ref, r.detail, r.detail_long, r.evidence_display);
      if(r.evidence_display) h += '<p class="fin-lec-evidence"><em>'+_linkifyStandards(_pubClean(r.evidence_display))+'</em></p>';
      h += _lecMeta(r, { skipEvidence:true, skipBasis:true });
      h += '</div>';
    });
    return h;
  }
  // Today (current_status) — statement + badge + position chip.
  function _lecTodaySection(rows){
    var h = '';
    rows.forEach(function(r){
      var body = _pubLong(r.detail_long) || _pubClean(r.detail);
      h += '<div class="fin-lec-entry">';
      if(body) h += '<p class="fin-lec-body">'+_esc(body)+' '+_lecBadge(r.assurance)+'</p>';
      else     h += '<div class="fin-lec-badgeline">'+_lecBadge(r.assurance)+'</div>';
      if(r.position) h += '<div class="fin-lec-chips"><span class="fin-ladder-pos">'+_esc(r.position)+'</span></div>';
      h += _lecMeta(r);
      h += '</div>';
    });
    return h;
  }

  // ── Word lecture — from D.qlayer row (rebuilt 27 Nov 2026 as a lecture / manual: parts, headings,
  //    paragraphs, the verses in Arabic and English, no record codes or catalogue notes). ──
  var _wlSurah = {};   // surah number -> Promise of the Gold Ark Qur'an file
  var _wlVetted = null;   // Promise of { surah number: { ayah number: Arabic } } from the vetted reader text
  function _wlLoadVetted(){
    if(!_wlVetted){
      var u = 'data/islamic/quran/quran_text.json';
      _wlVetted = fetch(window.dataUrl ? window.dataUrl(u) : u)
        .then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function(q){ var m = {}; (q || []).forEach(function(s){ var o = m[+s.id] = {}; (s.verses || []).forEach(function(v){ o[+v.id] = v.ar; }); }); return m; })
        .catch(function(e){ console.warn('[USUL] vetted Arabic not loaded', e); _wlVetted = null; return null; });
    }
    return _wlVetted;
  }
  function _wlLoadSurah(n){
    if(!_wlSurah[n]){
      var u = 'data/islamic/quran/surah-' + ('00' + n).slice(-3) + '.json';
      // 29 Dec 2026: the Arabic shown is the vetted reader text (quran_text.json), never the older copy in the surah file.
      // If the vetted text cannot be loaded, no verse is shown.
      _wlSurah[n] = Promise.all([
          fetch(window.dataUrl ? window.dataUrl(u) : u).then(function(r){ if(!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }),
          _wlLoadVetted()
        ]).then(function(x){
          var d = x[0], ar = x[1] && x[1][n];
          if(!d || !ar) throw new Error('vetted Arabic not loaded');
          d.verses = (d.verses || []).filter(function(v){ return typeof ar[+v.ayah] === 'string' && ar[+v.ayah]; });
          d.verses.forEach(function(v){ v.arabic = ar[+v.ayah]; });
          return d;
        })
        .catch(function(e){ console.warn('[USUL] verse text not loaded', n, e); delete _wlSurah[n]; return null; });
    }
    return _wlSurah[n];
  }
  function _wlParseRef(ref){
    var m = String(ref || '').match(/^(\d+):(\d+)(?:\s*[-–]\s*(\d+))?$/);
    return m ? { s:+m[1], a:+m[2], b:+(m[3] || m[2]) } : null;
  }
  // Reader text only: the usual cleaning, then drop any sentence that still carries a record code or a catalogue note.
  var _WL_INTERNAL = /\b(?:NT|MS|Q|F)\d{2,4}\b|\bT\d{3}\b|terms\.json|\bLevel \d\b|\bStep [A-Z]\b|starting block|honest about it|\bstub\b|\benrich\b/i;
  function _wlText(s){
    s = String(s == null ? '' : s).replace(/\s*\bfamily\s+F\d{1,2}\b/gi, '').replace(/\(\s*\)/g, '');
    return _pubLong(s).split(/(?<=[.!?])\s+/).filter(function(p){ return p && !_WL_INTERNAL.test(p); }).join(' ').trim();
  }
  function _wlOrder(){
    var rows = (D.qlayer && D.qlayer.rows) || [], out = [];
    ['A','B','C'].forEach(function(t){ rows.forEach(function(w){ if(w.tier === t) out.push(w); }); });
    return out;
  }
  function _wlContracts(w){
    var cset = {};
    (w.existing_term_ids || []).forEach(function(tid){
      var t = _idx.term[tid]; if(!t) return;
      _termContracts(t).forEach(function(cc){ cset[cc] = 1; });
    });
    return Object.keys(cset).filter(function(cc){ return _idx.contract[cc]; }).sort();
  }
  function _wlJoin(a){ return a.length < 2 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }
  // The one-line promise under the LECTURE button — names only what the lecture really holds.
  function _wlTagline(w){
    var parts = [];
    parts.push((w.verse_refs || []).length ? 'the Qur\'an verses in full' : 'where the idea comes from');
    if(w.meaning_summary && w.meaning_summary.text) parts.push('what the word means');
    if(String(w.developed_into || '').split(/\s*(?:->|→)\s*/).some(function(x){ return _wlText(x); })) parts.push('how the idea grew');
    if((w.standard_landing || []).length) parts.push('where it stands in today\'s standards');
    var cn = _wlContracts(w).map(function(cc){ return _idx.contract[cc].name; });
    var s = 'Follow the lecture for ' + _wlJoin(parts);
    if(cn.length) s += ' - then the full chain of hadith, tafsir, scholars\' views and current standards behind ' + _wlJoin(cn);
    return s + '.';
  }

  function _renderLectureWord(qid){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var w = ((D.qlayer && D.qlayer.rows) || []).filter(function(x){ return x.id === qid; })[0];
    if(!w){ canvas.innerHTML = '<div class="fin-empty">Word not found.</div>'; return; }
    var CHAP = { A:'Chapter 1', B:'Chapter 2', C:'Chapter 3' };
    var vr = w.verse_refs || [], cids = _wlContracts(w), sl = w.standard_landing || [];
    var steps = String(w.developed_into || '').split(/\s*(?:->|→)\s*/).map(function(x){ return _wlText(x); }).filter(Boolean);
    var origin = w.origin_flag ? _wlText(w.origin_flag) : '';
    var we = (D.qlayer && D.qlayer.worked_example_qard_hasan && /^qard/i.test(String(w.arabic || ''))) ? D.qlayer.worked_example_qard_hasan : null;

    // Parts of this lecture, in order (only the ones that have content).
    var parts = [];
    parts.push({ id:'quran', title: vr.length ? 'What the Qur\'an says' : 'Where the idea comes from' });
    if(w.meaning_summary && w.meaning_summary.text) parts.push({ id:'meaning', title:'What the word means' });
    if(steps.length) parts.push({ id:'grew', title:'How the idea grew' });
    if(we) parts.push({ id:'journey', title:'One word\'s journey' });
    if(cids.length) parts.push({ id:'chain', title:'From the Qur\'an to the contracts' });
    if(sl.length) parts.push({ id:'today', title:'Where it stands today' });
    var num = {}; parts.forEach(function(p, i){ num[p.id] = i + 1; });
    function partHead(id){ return '<h2 class="fin-wl-part" id="fin-wl-'+id+'"><span class="fin-wl-pnum">Part '+num[id]+'</span>'+_esc(parts[num[id]-1].title)+'</h2>'; }

    var h = '<article class="fin-lecture fin-wl fin-lv-basics">';
    h += '<a class="fin-lec-back" data-lec-master="1">← Master course</a>';
    h += '<div class="fin-wl-kicker">Master course · BASICS · '+_esc(CHAP[w.tier] || '')+' · Tier '+_esc(w.tier || '')+'</div>';
    h += '<h1 class="fin-wl-title">'+_esc(w.arabic)+'</h1>';
    h += '<div class="fin-wl-sub">'+_esc(w.english)+'</div>';
    h += '<p class="fin-lec-statnote"><span class="fin-lec-stat fin-lec-stat-soon">SHORT · FULL STUDY COMING</span> '
       + 'This is the short version. A full study of this word - every scholar\'s reading, who held it, and his own words - is being researched and checked. It will appear here once it passes checking.</p>';

    // Introduction + contents.
    h += '<p class="fin-wl-lead">This lecture follows <i>'+_esc(w.arabic)+'</i> ('+_esc(w.english)+') '
       + (vr.length ? 'from the verses of the Qur\'an where it stands' : 'from where the idea begins')
       + ' to the place it holds in Islamic finance today. It is set out in '+parts.length+' part'+(parts.length === 1 ? '' : 's')+'.</p>';
    h += '<nav class="fin-wl-toc"><div class="fin-wl-toc-h">In this lecture</div><ol>';
    parts.forEach(function(p){ h += '<li><a data-wl-jump="fin-wl-'+p.id+'">'+_esc(p.title)+'</a></li>'; });
    h += '</ol></nav>';

    // Part — the Qur'an.
    h += '<section class="fin-wl-sec">' + partHead('quran');
    if(vr.length){
      h += '<p class="fin-wl-p">'+(vr.length === 1 ? 'The word stands in one passage' : 'The word stands in '+vr.length+' passages')
         + ' of the Qur\'an. Each is given below in Arabic with an English translation, followed by a short note on what it says.</p>';
      vr.forEach(function(v){
        h += '<div class="fin-wl-verse" data-wl-ref="'+_esc(v.ref)+'">'
           + '<h3 class="fin-wl-h3">'+_esc(v.ref)+'<span class="fin-wl-surah" data-wl-surah></span>'+_finVerseTag(v.ref)+'</h3>'
           + '<div class="fin-wl-ayat"><div class="fin-wl-loading">Loading the verse…</div></div>';
        var g = _wlText(v.gist);
        if(g) h += '<p class="fin-wl-p fin-wl-gist"><span class="fin-wl-label">In short</span> '+_esc(g)+' '+_linkBadge(v.tag)+'</p>';
        h += '</div>';
      });
    } else {
      h += '<p class="fin-wl-p">This word does not stand in the Qur\'an itself as a financial term.</p>';
    }
    if(origin) h += '<div class="fin-wl-note"><div class="fin-wl-note-h">Where this idea comes from</div><p class="fin-wl-p">'+_esc(origin)+'</p></div>';
    h += '</section>';

    // Part — meaning.
    if(num.meaning){
      h += '<section class="fin-wl-sec">' + partHead('meaning')
         + '<p class="fin-wl-p">'+_esc(_wlText(w.meaning_summary.text))+' '+_lecBadge(w.meaning_summary.tag)+'</p></section>';
    }
    // Part — how the idea grew (one step per arrow in the record).
    if(num.grew){
      h += '<section class="fin-wl-sec">' + partHead('grew');
      h += '<p class="fin-wl-p">Over the centuries the idea in this word was carried forward step by step:</p><ol class="fin-wl-steps">';
      steps.forEach(function(s){ h += '<li>'+_esc(s.charAt(0).toUpperCase() + s.slice(1))+'</li>'; });
      h += '</ol></section>';
    }
    // Part — the worked example (qard only).
    if(num.journey){
      h += '<section class="fin-wl-sec">' + partHead('journey');
      if(we.headline) h += '<p class="fin-wl-p">'+_esc(_wlText(we.headline))+'</p>';
      (we.chain || []).forEach(function(item){
        var c = _wlText(item.content); if(!c) return;
        h += '<h3 class="fin-wl-h3">'+_esc(_stageName(item.stage))+' '+(item.tag ? _lecBadge(item.tag) : '')+'</h3><p class="fin-wl-p">'+_esc(c)+'</p>';
      });
      h += '</section>';
    }
    // Part — the contracts this word shaped (each opens its full chain lecture).
    if(num.chain){
      h += '<section class="fin-wl-sec">' + partHead('chain');
      h += '<p class="fin-wl-p">This word sits at the root of '+(cids.length === 1 ? 'one contract' : cids.length+' contracts')
         + ' in this course. Each has its own lecture that walks the full chain: the hadith, the commentaries on the Qur\'an, the classical scholars, the modern codifications and where the contract stands today.</p>';
      var SL = { hadith:'hadith', tafsir:'tafsir', classical_fiqh:'classical scholars', modern_codification:'modern standards' };
      cids.forEach(function(cc){
        var c = _idx.contract[cc], rows = (D.lineage_v4 || []).filter(function(r){ return r.contract === cc; });
        var cnt = Object.keys(SL).map(function(st){ var n = rows.filter(function(r){ return r.stage === st; }).length; return n ? n+' '+SL[st] : ''; }).filter(Boolean);
        h += '<div class="fin-wl-card"><h3 class="fin-wl-h3">'+_esc(c.name)+'</h3>';
        if(c.description) h += '<p class="fin-wl-p">'+_esc(_wlText(c.description))+'</p>';
        if(cnt.length) h += '<div class="fin-wl-meta">'+_esc(cnt.join(' · '))+'</div>';
        h += '<a class="fin-wl-btn" data-lec-contract="'+_esc(cc)+'">Follow the full chain →</a></div>';
      });
      h += '</section>';
    }
    // Part — today's standards.
    if(num.today){
      h += '<section class="fin-wl-sec">' + partHead('today');
      h += '<p class="fin-wl-p">In today\'s Islamic finance standards the word is carried by:</p><ul class="fin-wl-list">';
      sl.forEach(function(s){ var t = _wlText(s.ref); if(t) h += '<li>'+_linkifyStandards(t)+' '+_lecBadge(s.tag)+'</li>'; });
      h += '</ul></section>';
    }

    // Next / previous word, so the course reads like a book.
    var ord = _wlOrder(), at = -1;
    ord.forEach(function(x, i){ if(x.id === w.id) at = i; });
    var prev = at > 0 ? ord[at-1] : null, next = (at >= 0 && at < ord.length - 1) ? ord[at+1] : null;
    h += '<nav class="fin-wl-pager">'
       + (prev ? '<a data-lec-word="'+_esc(prev.id)+'">← '+_esc(prev.arabic)+'</a>' : '<span></span>')
       + '<a data-lec-master="1">Master course</a>'
       + (next ? '<a data-lec-word="'+_esc(next.id)+'">'+_esc(next.arabic)+' →</a>' : '<span></span>')
       + '</nav>';
    h += '<p class="fin-lec-banner">'+_esc(NOTICE)+'</p>';
    h += '</article>';

    canvas.innerHTML = h;
    _wireLecture(canvas);
    _wireStdLinks(canvas);
    _wireFinJumps(canvas);
    canvas.querySelectorAll('[data-wl-jump]').forEach(function(a){
      a.addEventListener('click', function(e){ e.stopPropagation(); var t = document.getElementById(this.getAttribute('data-wl-jump')); if(t) t.scrollIntoView({ behavior:'smooth', block:'start' }); });
    });
    if(ro) ro.textContent = 'Lecture · ' + (w.arabic || '');

    // Fill each passage with its Arabic and English from the Gold Ark Qur'an files.
    canvas.querySelectorAll('[data-wl-ref]').forEach(function(box){
      var p = _wlParseRef(box.getAttribute('data-wl-ref')), slot = box.querySelector('.fin-wl-ayat');
      if(!p){ slot.innerHTML = ''; return; }
      _wlLoadSurah(p.s).then(function(d){
        if(!slot.isConnected) return;
        if(!d){ slot.innerHTML = ''; return; }
        var nm = box.querySelector('[data-wl-surah]'); if(nm && d.name_en) nm.textContent = ' · Surah ' + d.surah + ', ' + d.name_en;
        var by = {}; (d.verses || []).forEach(function(v){ by[+v.ayah] = v; });
        var o = '';
        for(var a = p.a; a <= p.b; a++){
          var v = by[a]; if(!v) continue;
          o += '<div class="fin-wl-ayah"><div class="fin-wl-ar" dir="rtl" lang="ar">'+_esc(v.arabic)+' <span class="fin-wl-anum">('+a+')</span></div>'
             + (v.english ? '<div class="fin-wl-en">'+_esc(v.english)+' <span class="fin-wl-anum">('+p.s+':'+a+')</span></div>' : '') + '</div>';
        }
        slot.innerHTML = o;
      });
    });
  }

  // ── STANDARDS mode — AAOIFI coverage board (D.tracker) + deep notes (D.kb) ──
  var STD_STATUS = {
    processed_deep_note:     { color:'#2ECC71', word:'Deep note ready',                 strike:false },
    pdf_on_disk_unprocessed: { color:'#F59E0B', word:'Not yet processed in full', strike:false },
    missing:                 { color:'#C36A6A', word:'Not yet acquired',                strike:false },
    superseded:              { color:'#8A94A2', word:'Superseded',                       strike:true  }
  };
  function _stdStatus(s){ return STD_STATUS[s] || { color:'#8A94A2', word:String(s || ''), strike:false }; }
  // Name-check glyph by name_tag (raw tag word never shown — the mapped word rides the title attribute).
  // Plain words for the jurisdiction tiers in the data.
  var JX_TIER_WORDS = { baseline:'baseline', mandatory:'mandatory', own_regime:'own rules', mandatory_adapted:'adapted', basis:'basis', voluntary:'voluntary' };
  function _jxTierWord(t){ return JX_TIER_WORDS[t] || String(t || '').replace(/_/g, ' '); }
  var STD_GLYPH = { verified:'●', plausible:'◐', needs_check:'○' };
  // Flatten a KB array element to display text: strings verbatim; objects → their string values, verbatim, joined.
  function _kbFlat(x){
    if(x == null) return '';
    if(typeof x === 'string') return x;
    if(typeof x === 'object') return Object.keys(x).map(function(k){ return (typeof x[k] === 'string') ? x[k] : null; }).filter(Boolean).join(' — ');
    return String(x);
  }
  // Read-only "Standards coverage lights" section for SETTINGS. Fed ONLY by D.stdLights
  // (standards_lights.json). Purely display — never feeds coverage or report-vetting logic.
  function _stdLightsHtml(){
    if(!D.stdLights || !D.stdLights.standards || !D.stdLights.standards.length){
      return '<div class="fin-lite-empty">standards_lights.json not loaded</div>';
    }
    var rows = D.stdLights.standards;
    // Counts — COMPUTED from rows, never hard-coded.
    var green = 0, red = 0;
    rows.forEach(function(r){ if(r.light === 'green') green++; else if(r.light === 'red') red++; });
    var total = rows.length;

    var h = '<div class="fin-lite-head">'
          + '<span class="fin-lite-title">Standards coverage lights</span>'
          + '<span class="fin-lite-chip">'+green+' covered · '+red+' not held · '+total+' total</span>'
          + '</div>';

    // Group by regulator in first-seen order (never hard-coded).
    var regsOrder = [], byReg = {};
    rows.forEach(function(r){
      var reg = r.regulator || '';
      if(!byReg[reg]){ byReg[reg] = []; regsOrder.push(reg); }
      byReg[reg].push(r);
    });

    function rowHtml(r){
      var color = (r.light === 'green') ? '#2ECC71' : '#C36A6A';
      var cls = 'fin-lite-row' + (r.light === 'red' ? ' fin-lite-red' : '');
      return '<div class="'+cls+'">'
           + '<span class="fin-lite-dot" style="background:'+color+'"></span>'
           + '<span class="fin-lite-id">'+_esc(r.standard_id)+'</span>'
           + '<span class="fin-lite-ttl">'+_esc(r.title)+'</span>'
           + '</div>';
    }

    regsOrder.forEach(function(reg){
      var regRows = byReg[reg];
      var active = regRows.filter(function(r){ return r.superseded_or_withdrawn !== true; });
      var gone   = regRows.filter(function(r){ return r.superseded_or_withdrawn === true; });
      h += '<div class="fin-lite-reg">'+_esc(reg)+'</div>';
      // Sub-group active rows by governance group = leading letters of standard_id.
      var grpOrder = [], byGrp = {};
      active.forEach(function(r){
        var m = String(r.standard_id||'').match(/^[A-Za-z]+/);
        var g = m ? m[0] : '—';
        if(!byGrp[g]){ byGrp[g] = []; grpOrder.push(g); }
        byGrp[g].push(r);
      });
      grpOrder.forEach(function(g){
        h += '<div class="fin-lite-grp">'+_esc(g)+'</div>';
        byGrp[g].forEach(function(r){ h += rowHtml(r); });
      });
      if(gone.length){
        h += '<details class="fin-lite-gone"><summary>Superseded / withdrawn ('+gone.length+')</summary>';
        gone.forEach(function(r){ h += rowHtml(r); });
        h += '</details>';
      }
    });
    return h;
  }

  // Map ONE jurisdiction's stack[] to the codes of standards we actually hold.
  // Keyword match on regulator + family. Stack entries with no regulator we
  // hold (SBP, DSN-MUI, "National standards") match nothing — honest.
  function _jxCodes(jrow){
    var out = new Set();
    (jrow && jrow.stack || []).forEach(function(s){
      s = String(s);
      var reg = /^AAOIFI/i.test(s) ? 'AAOIFI'
              : /CBUAE/i.test(s)   ? 'CBUAE'
              : /^BNM/i.test(s)    ? 'BNM'
              : /^SAMA/i.test(s)   ? 'SAMA'
              : /^SC\b/i.test(s)   ? 'SC'
              : /^IFSB/i.test(s)   ? 'IFSB' : null;
      if(!reg) return;
      var fam = /\bSS\b/.test(s) ? 'SS'
              : /\bGS\b/.test(s) ? 'GS'
              : /\bFAS\b/.test(s)? 'FAS'
              : /HSA/i.test(s)   ? 'HSA'
              : /\bSG\b/i.test(s)? 'SG'
              : /policy doc/i.test(s) ? 'PD' : null;
      ((D.tracker && D.tracker.rows) || []).forEach(function(r){
        if(r.regulator === reg && (!fam || r.family === fam)) out.add(r.code);
      });
    });
    return out;
  }
  function _applyJuris(){
    var codes = new Set();
    (D.juris || []).forEach(function(j){
      if(JURIS.has(j.id)) _jxCodes(j).forEach(function(c){ codes.add(c); });
    });
    VET.standards = codes;
  }

  function _renderStandards(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    _stdSel = null;
    var tr = D.tracker || {}, rows = tr.rows || [], counts = tr.counts || {};
    if(!_jurisInit){ _applyJuris(); _jurisInit = true; }

    // Distinct families in first-seen order (never hard-coded).
    var famsAll = [];
    rows.forEach(function(r){ var f = r.family; if(f && famsAll.indexOf(f) === -1) famsAll.push(f); });

    // Totals line — computed from the data. The multi-regulator tracker nests status/family
    // counts under counts.by_status / counts.by_family; fall back to the old flat shape.
    var bs = counts.by_status || counts;
    var famCount = counts.by_family ? Object.keys(counts.by_family).length : famsAll.length;
    // Truthful labels: green = we hold the text in our own files (never shown in the app); red = no text held yet.
    var _held = 0, _noText = 0;
    rows.forEach(function(r){ if(r.light === 'green') _held++; else if(r.light === 'red') _noText++; });
    var totals = [
      (counts.total_rows || rows.length) + ' standards',
      _held + ' text held, not shown',
      _noText + ' no text yet',
      (bs.superseded || 0) + ' superseded',
      famCount + ' families'
    ].join(' · ');

    // Pillars are per-regulator (AAOIFI: SS/FAS/GS/SOAA/Ethics; IFSB: IFSB-Prudential/…; BNM: BNM-Contract/…).
    // Derive the full pillar set from the data in first-seen order — never hard-coded — so every family renders.
    var pillarsAll = [];
    rows.forEach(function(r){ if(r.pillar && pillarsAll.indexOf(r.pillar) === -1) pillarsAll.push(r.pillar); });
    var showP = pillarsAll.filter(function(p){ return !F.pillar.size || F.pillar.has(p); });

    var h = '<div class="fin-std">';
    // ── LIVE DEMO — API CONNECTION panel (top of SETTINGS). Key value is set in JS, never inlined into this string. ──
    function _apiModelOptionsHtml(p){
      var cur = _apiModelListGet(p);
      return PROVIDERS[p].models.map(function(m){ return '<option value="'+_esc(m.value)+'"'+((cur === m.value) ? ' selected' : '')+'>'+_esc(m.label)+'</option>'; }).join('');
    }
    h += '<div class="fin-api">'
       + '<div class="fin-api-title">LIVE DEMO — API CONNECTION</div>'
       + '<div class="fin-api-row">'
       +   '<label class="fin-api-lbl" for="fin-api-provider">Provider</label>'
       +   '<select id="fin-api-provider" class="fin-api-input fin-api-model">'
       +     Object.keys(PROVIDERS).map(function(p){ return '<option value="'+_esc(p)+'"'+((_apiProviderGet() === p) ? ' selected' : '')+'>'+_esc(PROVIDERS[p].label)+'</option>'; }).join('')
       +   '</select>'
       + '</div>'
       + '<div class="fin-api-row">'
       +   '<label class="fin-api-lbl" for="fin-api-key">API key</label>'
       +   '<input type="password" id="fin-api-key" class="fin-api-input" placeholder="paste key — stored on this device only" autocomplete="off" spellcheck="false">'
       +   '<button type="button" id="fin-api-test" class="fin-api-btn">TEST CONNECTION</button>'
       +   '<button type="button" id="fin-api-clear" class="fin-api-btn fin-api-clear">CLEAR</button>'
       + '</div>'
       + '<div class="fin-api-row">'
       +   '<label class="fin-api-lbl" for="fin-api-model">Model for live runs</label>'
       +   '<select id="fin-api-model" class="fin-api-input fin-api-model">'
       +     _apiModelOptionsHtml(_apiProviderGet())
       +   '</select>'
       +   '<input type="text" id="fin-api-model-custom" class="fin-api-input" placeholder="or type a model id" autocomplete="off" spellcheck="false">'
       + '</div>'
       + '<div class="fin-api-status grey" id="fin-api-status">not connected</div>'
       + '<div class="fin-api-note">Your key stays in this browser. Use it only on your own device.</div>'
       + '</div>';
    // ── Read-only Standards coverage lights (additive; independent of the AAOIFI coverage board below) ──
    h += '<div class="fin-std-head"><div class="fin-std-title">Standards coverage</div>'
       + '<div class="fin-std-totals">'+_esc(totals)+'</div></div>';
    // Legend — defined once under the header (two groups on one slim line).
    h += '<div class="fin-std-legend">'
       + '<span class="fin-std-leg-grp"><span class="fin-std-leg-k">Coverage:</span> '
       +   '<span class="fin-std-leg-dot" style="color:#2ECC71">●</span> Available · '
       +   '<span class="fin-std-leg-dot" style="color:#C36A6A">●</span> Not held</span>'
       + '</div>';

    // ── Report-vetting settings bar (pinned above the columns) ──
    var mv = _movementOptions();
    var tradOpts = SECTS.map(function(s){ return {val:s, prefix:'Sect', label:s}; })
      .concat(SCHOOLS.map(function(s){ return {val:s, prefix:'School', label:s}; }))
      .concat(mv.map(function(m){ return {val:m.val, prefix:'Movement', label:m.val, count:m.count}; }));
    h += '<div class="fin-vet-bar">';
    h += '<div class="fin-vet-head"><span class="fin-vet-title">Report vetting scope</span>'
       + '<span class="fin-vet-count" id="fin-vet-count">'+VET.standards.size+' of '+rows.length+' standards selected</span>'
       + '<span class="fin-vet-reset" data-vet-reset="1">Reset scope</span></div>';
    h += '<div class="fin-vet-picker"><span class="fin-vet-plabel">Jurisdiction</span>';
    (D.juris || []).forEach(function(j){
      var muted = (j.tag === 'plausible') ? ' muted' : '';
      h += '<span class="fin-vet-chip'+(JURIS.has(j.id) ? ' sel' : '')+muted+'" data-juris="'+_esc(j.id)+'">'
         + _esc(j.name)
         + ' <span class="fin-jx-tier">'+_esc(_jxTierWord(j.tier))+'</span></span>';
    });
    h += '</div>';
    h += '<div class="fin-vet-picker"><span class="fin-vet-plabel">Tradition</span>'
       + '<span class="fin-vet-hint"'+(VET.traditions.size ? ' style="display:none"' : '')+'>All traditions</span>';
    tradOpts.forEach(function(o){
      h += '<span class="fin-vet-chip'+(VET.traditions.has(o.val) ? ' sel' : '')+'" data-trad="'+_esc(o.val)+'">'
         + '<span class="fin-vet-chip-pre">'+_esc(o.prefix)+'</span> '+_esc(o.label)
         + (o.count != null ? ' <span class="fin-vet-chip-n">'+o.count+'</span>' : '')+'</span>';
    });
    h += '</div>';
    var CONFOPTS = [['all','All'],['est_ill','Firm + not re-checked'],['est','Firm only']];
    h += '<div class="fin-vet-picker"><span class="fin-vet-plabel">Our entries</span>';
    CONFOPTS.forEach(function(c){ h += '<span class="fin-vet-chip'+(VET.confidence === c[0] ? ' sel' : '')+'" data-conf="'+c[0]+'">'+_esc(c[1])+'</span>'; });
    h += '</div></div>';
    h += '<div class="fin-vet-note">These selections define the ruleset the demonstration report is vetted against.</div>';

    // ── Issuer → Standard group → standards. Native <details> for collapsing.
    //    Vetting checkboxes (data-vetcode) preserved. Names are the standard
    //    bodies' own category names (RV can override via data later).
    var ISSUER_ORDER = ['AAOIFI','IFSB','BNM','CBUAE','SAMA','SC'];
    var ISSUER_LABEL = {
      AAOIFI:'AAOIFI — Accounting and Auditing Organization for Islamic Financial Institutions',
      IFSB:'IFSB — Islamic Financial Services Board',
      BNM:'BNM — Bank Negara Malaysia',
      CBUAE:'CBUAE — Central Bank of the UAE',
      SAMA:'SAMA — Saudi Central Bank',
      SC:'SC — Securities Commission Malaysia'
    };
    var GROUP_LABEL = {
      SS:"Shari'ah Standards", GS:'Governance Standards', FAS:'Financial Accounting Standards',
      ASIFI:'Auditing Standards', CF:'Conceptual Framework', COE:'Code of Ethics',
      AAB:'AAOIFI Accounting Board', AGEB:'AAOIFI Governance & Ethics Board',
      IFSB:'IFSB Standards', GN:'Guidance Notes', TN:'Technical Notes',
      PD:'Policy Documents', SG:"Shari'ah Governance", HSA:"Higher Shari'ah Authority",
      SC:'Rulings & Guidelines', OTHER:'Other'
    };
    var famActive = F.family.size > 0;
    var issuers = [];
    ISSUER_ORDER.forEach(function(rg){ if(rows.some(function(r){ return r.regulator === rg; })) issuers.push(rg); });
    rows.forEach(function(r){ if(r.regulator && issuers.indexOf(r.regulator) === -1) issuers.push(r.regulator); });
    issuers.forEach(function(rg){
      var iRows = rows.filter(function(r){ return r.regulator === rg && (!famActive || F.family.has(r.family)); });
      if(!iRows.length) return;
      h += '<details class="fin-iss" open><summary class="fin-iss-sum">'
         + '<span class="fin-iss-name">'+_esc(ISSUER_LABEL[rg] || rg)+'</span>'
         + '<span class="fin-iss-n">'+iRows.length+'</span>'
         + '<span class="fin-ckall'+(iRows.every(function(r){ return VET.standards.has(r.code); }) ? ' on' : '')+'" data-ckall="1" title="Select / deselect every standard under this issuer">&#10003; ALL</span></summary>';
      var gOrder = [], byG = {};
      iRows.forEach(function(r){ var f = r.family || 'OTHER'; if(!byG[f]){ byG[f] = []; gOrder.push(f); } byG[f].push(r); });
      gOrder.forEach(function(f){
        var gRows = byG[f];
        var gLabel = (GROUP_LABEL[f] || f) + ' (' + f + ')';
        h += '<details class="fin-grp"><summary class="fin-grp-sum">'
           + '<span class="fin-grp-name">'+_esc(gLabel)+'</span>'
           + '<span class="fin-grp-n">'+gRows.length+'</span>'
           + '<span class="fin-ckall'+(gRows.every(function(r){ return VET.standards.has(r.code); }) ? ' on' : '')+'" data-ckall="1" title="Select / deselect every standard in this group">&#10003; ALL</span></summary>';
        gRows.forEach(function(r){
          var avail = (r.light === 'green');
          var dot = avail ? '#2ECC71' : '#C36A6A';
          h += '<div class="fin-sr fin-sr-open" data-stdcode="'+_esc(r.code)+'">'
             + '<span class="bv-ck fin-std-ck'+(VET.standards.has(r.code) ? ' on' : '')+'" data-vetcode="'+_esc(r.code)+'"></span>'
             + '<span class="fin-sr-dot" style="background:'+dot+'"></span>'
             + '<span class="fin-sr-id">'+_esc(r.code)+'</span>'
             + '<span class="fin-sr-ttl'+(avail ? '' : ' fin-sr-off')+'" title="'+_esc(r.title || '')+'">'+_esc(r.title || '')+'</span>'
             + '</div>';
        });
        h += '</details>';
      });
      h += '</details>';
    });
    // Footer — RUN REPORT pins the UPLOAD → SETTINGS → REPORT flow to the report page.
    h += '<div class="fin-run-bar">'
       + '<span class="fin-run-note">Review the scope above, then generate the demonstration report.</span>'
       + '<button type="button" class="fin-run-btn" id="fin-run-report">RUN REPORT →</button>'
       + '</div>';
    h += '</div>';   // close .fin-std

    canvas.style.height = '';
    canvas.innerHTML = h;
    // LIVE DEMO — API CONNECTION wiring. Key is restored via JS (not embedded in HTML); saved on change; never logged.
    var apiKey = canvas.querySelector('#fin-api-key');
    var apiStatus = canvas.querySelector('#fin-api-status');
    function _apiSetStatus(cls, txt){ if(apiStatus){ apiStatus.className = 'fin-api-status ' + cls; apiStatus.textContent = txt; } }
    if(apiKey){
      apiKey.value = _apiKeyGet();
      apiKey.addEventListener('click', function(e){ e.stopPropagation(); });
      apiKey.addEventListener('change', function(e){ e.stopPropagation(); _apiKeySave(String(this.value || '').trim()); });
    }
    var apiTest = canvas.querySelector('#fin-api-test');
    if(apiTest) apiTest.addEventListener('click', function(e){ e.stopPropagation(); _apiTestConnection(apiKey, _apiSetStatus); });
    var apiClear = canvas.querySelector('#fin-api-clear');
    if(apiClear) apiClear.addEventListener('click', function(e){ e.stopPropagation(); _apiKeyClear(); if(apiKey) apiKey.value = ''; _apiSetStatus('grey', 'not connected'); });
    // Model for live runs — restore saved selection; persist on change. Used by TEST CONNECTION + RUN LIVE REVIEW.
    var apiModel = canvas.querySelector('#fin-api-model');
    if(apiModel){
      apiModel.value = _apiModelListGet();
      apiModel.addEventListener('click', function(e){ e.stopPropagation(); });
      apiModel.addEventListener('change', function(e){ e.stopPropagation(); _apiModelSave(this.value); });
    }
    // Typed model id (per provider) — overrides the list when non-empty.
    var apiModelCustom = canvas.querySelector('#fin-api-model-custom');
    if(apiModelCustom){
      apiModelCustom.value = _apiModelCustomGet();
      apiModelCustom.addEventListener('click', function(e){ e.stopPropagation(); });
      apiModelCustom.addEventListener('change', function(e){ e.stopPropagation(); _apiModelCustomSave(this.value); });
    }
    // Provider — refill the model list + custom box for that provider; the old status no longer applies.
    var apiProvider = canvas.querySelector('#fin-api-provider');
    if(apiProvider){
      apiProvider.value = _apiProviderGet();
      apiProvider.addEventListener('click', function(e){ e.stopPropagation(); });
      apiProvider.addEventListener('change', function(e){
        e.stopPropagation();
        _apiProviderSave(this.value);
        if(apiModel){ apiModel.innerHTML = _apiModelOptionsHtml(this.value); apiModel.value = _apiModelListGet(this.value); }
        if(apiModelCustom) apiModelCustom.value = _apiModelCustomGet(this.value);
        _apiSetStatus('grey', 'not connected');
      });
    }
    var runBtn = canvas.querySelector('#fin-run-report');
    if(runBtn) runBtn.addEventListener('click', function(e){ e.stopPropagation(); _setMode('report'); });
    // Row checkbox → toggle standard selection; must NOT open the hub card.
    canvas.querySelectorAll('.fin-std-ck').forEach(function(el){
      el.addEventListener('click', function(e){
        e.stopPropagation();
        var code = this.getAttribute('data-vetcode');
        if(VET.standards.has(code)) VET.standards.delete(code); else VET.standards.add(code);
        this.classList.toggle('on', VET.standards.has(code));
        _vetSave(); _stdUpdateCount();
      });
    });
    // Tick-all chip on an issuer/group heading → select every standard under it,
    // or deselect all if they are already all selected. Updates in place (no collapse).
    canvas.querySelectorAll('.fin-ckall').forEach(function(el){
      el.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        var box = this.closest('details'); if(!box) return;
        var cks = box.querySelectorAll('.fin-std-ck[data-vetcode]');
        var codes = Array.prototype.map.call(cks, function(c){ return c.getAttribute('data-vetcode'); });
        var all = codes.length && codes.every(function(c){ return VET.standards.has(c); });
        codes.forEach(function(c){ if(all) VET.standards.delete(c); else VET.standards.add(c); });
        Array.prototype.forEach.call(cks, function(c){ c.classList.toggle('on', VET.standards.has(c.getAttribute('data-vetcode'))); });
        // Refresh the filled/outline state of EVERY ✓ALL chip (issuer chips cover group chips too).
        canvas.querySelectorAll('.fin-ckall').forEach(function(chip){
          var d = chip.closest('details'); if(!d) return;
          var cc = d.querySelectorAll('.fin-std-ck[data-vetcode]');
          var allSel = cc.length && Array.prototype.every.call(cc, function(c){ return VET.standards.has(c.getAttribute('data-vetcode')); });
          chip.classList.toggle('on', !!allSel);
        });
        _vetSave(); _stdUpdateCount();
      });
    });
    // Standard row → open the full-text reader (fixes audit A).
    canvas.querySelectorAll('.fin-sr-open').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); openReader(this.getAttribute('data-stdcode')); });
    });
    // Pillar All / None (its own rows only)
    canvas.querySelectorAll('[data-pill-all]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        var p = this.getAttribute('data-pill-all');
        rows.forEach(function(r){ if(r.pillar === p) VET.standards.add(r.code); });
        _vetSave(); _renderStandards();
      });
    });
    canvas.querySelectorAll('[data-pill-none]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        var p = this.getAttribute('data-pill-none');
        rows.forEach(function(r){ if(r.pillar === p) VET.standards.delete(r.code); });
        _vetSave(); _renderStandards();
      });
    });
    // Family accordion bar → expand/collapse this family; never opens a hub card.
    canvas.querySelectorAll('[data-fam-toggle]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        var fm = this.getAttribute('data-fam-toggle');
        if(_famOpen.has(fm)){ _famOpen.delete(fm); if(_famDDOpen === fm) _famDDOpen = null; }
        else _famOpen.add(fm);
        _renderStandards();
      });
    });
    // Per-family PILLAR dropdown (bv-dd widget inside a family body) — same interaction as the toolbar dropdowns.
    canvas.querySelectorAll('.fin-fam-body .bv-dd-wrap[data-dd="fampillar"]').forEach(function(wrap){
      var sec = wrap.closest('.fin-fam-sec'); if(!sec) return;
      var fm = sec.getAttribute('data-fam');
      if(!_famPillar[fm]) _famPillar[fm] = new Set();
      var set = _famPillar[fm];
      var btn = wrap.querySelector('.bv-dd-btn'), panel = wrap.querySelector('.bv-dd-panel'), base = btn.getAttribute('data-base');
      // Reflect current selection on the checkmarks + button count.
      wrap.querySelectorAll('.bv-ck-row').forEach(function(r){
        var on = set.has(r.getAttribute('data-val'));
        r.classList.toggle('checked', on);
        r.querySelector('.bv-ck').classList.toggle('on', on);
      });
      btn.innerHTML = _esc(base)+(set.size ? ' ('+set.size+')' : '')+' <span style="opacity:.6">▾</span>';
      if(_famDDOpen === fm) panel.classList.add('open');   // restore open state across the re-render
      btn.addEventListener('click', function(e){ e.stopPropagation();
        var isOpen = panel.classList.contains('open');
        canvas.querySelectorAll('.fin-fam-body .bv-dd-panel.open').forEach(function(p){ p.classList.remove('open'); });
        if(isOpen){ panel.classList.remove('open'); _famDDOpen = null; }
        else { panel.classList.add('open'); _famDDOpen = fm; }
      });
      panel.addEventListener('click', function(e){ e.stopPropagation(); });
      wrap.querySelectorAll('.bv-ck-row').forEach(function(row){
        row.addEventListener('click', function(e){ e.stopPropagation();
          var v = this.getAttribute('data-val');
          if(set.has(v)) set.delete(v); else set.add(v);
          _famDDOpen = fm; _renderStandards();
        });
      });
      var allEl = wrap.querySelector('[data-all]'), noneEl = wrap.querySelector('[data-none]');
      if(allEl) allEl.addEventListener('click', function(e){ e.stopPropagation(); wrap.querySelectorAll('.bv-ck-row').forEach(function(r){ set.add(r.getAttribute('data-val')); }); _famDDOpen = fm; _renderStandards(); });
      if(noneEl) noneEl.addEventListener('click', function(e){ e.stopPropagation(); set.clear(); _famDDOpen = fm; _renderStandards(); });
    });
    // Jurisdiction chips (multi-select) → set VET.standards from selected jurisdictions' stacks
    canvas.querySelectorAll('[data-juris]').forEach(function(el){
      el.addEventListener('click', function(e){
        e.stopPropagation();
        var id = this.getAttribute('data-juris');
        if(JURIS.has(id)) JURIS.delete(id); else JURIS.add(id);
        _applyJuris();
        _renderStandards();
      });
    });
    // Tradition chips (multi-select) — empty = all traditions
    canvas.querySelectorAll('[data-trad]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        var v = this.getAttribute('data-trad');
        if(VET.traditions.has(v)) VET.traditions.delete(v); else VET.traditions.add(v);
        this.classList.toggle('sel', VET.traditions.has(v));
        var hint = canvas.querySelector('.fin-vet-hint'); if(hint) hint.style.display = VET.traditions.size ? 'none' : '';
        _vetSave();
      });
    });
    // Confidence chips (single-select) → 'all' | 'est_ill' | 'est'
    canvas.querySelectorAll('[data-conf]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        VET.confidence = this.getAttribute('data-conf');
        canvas.querySelectorAll('[data-conf]').forEach(function(c){ c.classList.toggle('sel', c.getAttribute('data-conf') === VET.confidence); });
        _vetSave();
      });
    });
    // Reset scope → defaults
    canvas.querySelectorAll('[data-vet-reset]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _vetReset(); });
    });
    canvas.addEventListener('click', function(){
      _stdSel = null;
      canvas.querySelectorAll('.fin-std-row.sel').forEach(function(el){ el.classList.remove('sel'); });
      _renderHub();
    });
    _renderHub();
    if(ro) ro.textContent = rows.length + ' standards';
  }
  // ── Standards full-text readability (Adam 2026-08-05) ──
  // Collapse runs of blank lines (page-layout dead space) — text itself is
  // never altered — and give the user an A−/A+ size control shared by both
  // readers via the --usul-rdr-fs CSS variable.
  function _stdTxtClean(t){
    return String(t || '').replace(/\r/g, '')
      .replace(/\n[ \t]*\n(?:[ \t]*\n)+/g, '\n\n')
      .replace(/^\s*\n+/, '');
  }
  var _stdRdrFsVal = null;
  function _stdRdrFs(){
    if(_stdRdrFsVal == null){
      var v = NaN; try { v = parseFloat(localStorage.getItem('usul_rdr_fs')); } catch(e){}
      _stdRdrFsVal = (v >= 11 && v <= 26) ? v : 15;
    }
    return _stdRdrFsVal;
  }
  function _stdRdrFsSet(v){
    _stdRdrFsVal = Math.min(26, Math.max(11, v));
    try { localStorage.setItem('usul_rdr_fs', String(_stdRdrFsVal)); } catch(e){}
    try { document.documentElement.style.setProperty('--usul-rdr-fs', _stdRdrFsVal + 'px'); } catch(e){}
  }
    // Copyright: the reader shows code, title and at most STD_EXTRACT_N short clause extracts, never a full text (26 Dec 2026).
    var STD_EXTRACT_N = 5, STD_EXTRACT_CH = 200;
    function _stdExtracts(code){
      var n = _cgNormCode(code || ''); if(!n) return [];
      return _fix4AllRules().filter(function(x){ return _cgNormCode(x.code) === n; });
    }
    function _renderStandardsReader(){
      var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
      var codes = Object.keys(_idx.standard || {}).sort(function(a,b){ return a.localeCompare(b, undefined, {numeric:true}); });
      var opts = '<option value="">— choose a standard —</option>';
      var _exCodes = {}; _fix4AllRules().forEach(function(x){ _exCodes[_cgNormCode(x.code)] = 1; });
      codes.forEach(function(c){
        var r = _idx.standard[c] || {}; var has = !!_exCodes[_cgNormCode(c)];
        opts += '<option value="'+_esc(c)+'">'+_esc(c)+' — '+_esc(r.title||'')+(has?'':' (no extract yet)')+'</option>';
      });
      canvas.innerHTML =
        '<div class="fin-reader-page">'
        + '<div class="fin-reader-head">'
        +   '<button type="button" id="fin-reader-back" class="fin-reader-back">← Back</button>'
        +   '<label class="fin-reader-lbl">Standard</label>'
        +   '<select id="fin-reader-sel" class="fin-reader-sel">'+opts+'</select>'
        +   '<button type="button" id="fin-reader-fm" class="fin-reader-back" title="Smaller text">A−</button>'
        +   '<button type="button" id="fin-reader-fp" class="fin-reader-back" title="Larger text">A+</button></div>'
        + '<div class="fin-reader-body" id="fin-reader-body"><div class="fin-reader-empty">Choose a standard above to see its title and short extracts.</div></div>'
        + '</div>';
      var sel = document.getElementById('fin-reader-sel');
      sel.addEventListener('change', function(){ _readerLoad(this.value); });
      var _rback = document.getElementById('fin-reader-back');
      if(_rback) _rback.addEventListener('click', function(e){ e.stopPropagation(); _setMode(_readerReturn || 'standards'); });
      _stdRdrFsSet(_stdRdrFs());
      var _rfm = document.getElementById('fin-reader-fm'), _rfp = document.getElementById('fin-reader-fp');
      if(_rfm) _rfm.addEventListener('click', function(){ _stdRdrFsSet(_stdRdrFs() - 1); });
      if(_rfp) _rfp.addEventListener('click', function(){ _stdRdrFsSet(_stdRdrFs() + 1); });
      if(_readerCode){ sel.value = _readerCode; _readerLoad(_readerCode); }
      _renderHub();
    }
    function _readerLoad(code){
      code = _stdCode(code);
      _readerCode = code || '';
      var body = document.getElementById('fin-reader-body'); if(!body) return;
      var r = _idx.standard[code] || {};
      if(!code){ body.innerHTML = '<div class="fin-reader-empty">Choose a standard above to see its title and short extracts.</div>'; return; }
      var ex = _stdExtracts(code);
      var rh = '<div class="fin-reader-ttl">'+_esc(code)+' — '+_esc(r.title||'')+'</div>'
        + '<div class="fin-reader-empty">Short extracts only. The full text is not shown here unless the body that issued it gives permission.</div>';
      if(!ex.length) rh += '<div class="fin-reader-text" id="fin-reader-text">No extract held for this standard yet.</div>';
      else rh += '<div class="fin-reader-text" id="fin-reader-text">' + ex.slice(0, STD_EXTRACT_N).map(function(x){
        return '<p><b>Clause '+_esc(x.clause)+'</b> — '+_esc(x.quote.length > STD_EXTRACT_CH ? x.quote.slice(0, STD_EXTRACT_CH).replace(/\s+\S*$/, '') + ' …' : x.quote)+'</p>';
      }).join('') + '</div>';
      body.innerHTML = rh;
    }
    function openReader(code){
      _readerCode = code || '';
      if(_mode !== 'reader'){ _readerReturn = _mode; _setMode('reader'); } else { _renderStandardsReader(); }
    }

  function _renderStandardHub(r){
    var hub = document.getElementById('finance-hub'); if(!hub) return;
    var st = _stdStatus(r.status_in_project);

    // Header: code + name + plain-language status.
    var h = '<div class="fin-hub-head"><span class="fin-hub-title">'+_esc(r.code)+' — '+_esc(r.name)+'</span></div>';
    h += '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(st.word)+'</span></div>';

    var note = (r.note_id && _idx.kbnote[r.note_id]) || null;
    if(!note){
      h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-style:italic;color:#8B95A5">Deep note not yet written.</span></div>';
      h += _reportBackTag(r.code, r.note_id);
      hub.innerHTML = h; _wireStdLinks(hub); return;
    }

    // display_card AS-IS (no rewording): string → body; object → one_liner / what_it_is / why / source_label.
    var dc = note.display_card;
    if(typeof dc === 'string'){
      h += '<div class="fin-hub-sec">Note</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(dc)+'</span></div>';
    } else if(dc && typeof dc === 'object'){
      if(dc.one_liner)                 h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-weight:600">'+_esc(dc.one_liner)+'</span></div>';
      if(dc.what_it_is)                h += '<div class="fin-hub-sec">What it is</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(dc.what_it_is)+'</span></div>';
      if(dc.why_it_matters_to_timeline)h += '<div class="fin-hub-sec">Why it matters</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(dc.why_it_matters_to_timeline)+'</span></div>';
      if(dc.source_label)              h += '<div class="fin-hub-field"><span class="fin-hub-k">Source</span><span class="fin-hub-v">'+_esc(dc.source_label)+'</span></div>';
    }

    // Effective date.
    if(note.timeline_bridge && note.timeline_bridge.effective_date){
      h += '<div class="fin-hub-field"><span class="fin-hub-v">Effective: '+_esc(note.timeline_bridge.effective_date)+'</span></div>';
    }

    // Related standards — muted chips.
    var rel = note.related_standards || [];
    if(rel.length){
      h += '<div class="fin-hub-sec">Related standards</div><div class="fin-hub-chips">'
         + rel.map(function(x){ var t = (typeof x === 'string') ? x : (x.ref || _kbFlat(x)); return '<span class="fin-hub-chip fin-ladder-link">'+_linkifyStandards(t)+'</span>'; }).join('')
         + '</div>';
    }

    // Disputes — collapsible, each rendered verbatim.
    var dis = note.disputes || [];
    if(dis.length){
      h += '<details class="fin-std-debates"><summary>Recorded debates ('+dis.length+')</summary>';
      dis.forEach(function(x){ h += '<div class="fin-std-debate">'+_esc(_kbFlat(x))+'</div>'; });
      h += '</details>';
    }

    // Assurance checkpoints — small chips.
    var kr = note.key_rules_for_assurance || [];
    if(kr.length){
      h += '<div class="fin-hub-sec">Assurance checkpoints</div><div class="fin-hub-chips">'
         + kr.map(function(x){ var t = (typeof x === 'string') ? x : (x.rule || _kbFlat(x)); return '<span class="fin-hub-chip fin-std-rulechip">'+_esc(t)+'</span>'; }).join('')
         + '</div>';
    }

    // Source link — source.url or display_card.source_url, new tab, rel=noopener.
    var url = (note.source && note.source.url) || (dc && typeof dc === 'object' && dc.source_url) || '';
    if(/^https?:\/\//i.test(url)){
      h += '<div class="fin-hub-sec">Source</div><div class="fin-hub-chips"><a class="fin-std-source" href="'+_esc(url)+'" target="_blank" rel="noopener">Source ↗</a></div>';
    }

    h += _reportBackTag(r.code, r.note_id);
    hub.innerHTML = h;
    _wireStdLinks(hub);
  }

  // ── Clickable standard codes — linkify text + open the standard card in the hub (any mode) ──
  // Wraps (SS|FAS|GS|SOAA) + space + number in a link ONLY when that exact code exists in _idx.standard.
  function _linkifyStandards(text){
    if(text == null) return '';
    var s = _esc(String(text));
    return s.replace(/\b(SS|FAS|GS|SOAA)\s+(\d+)\b/g, function(m){
      return _idx.standard[m] ? '<span class="fin-std-link" data-std="'+_esc(m)+'">'+m+'</span>' : m;
    });
  }
  function _wireStdLinks(container){
    if(!container) return;
    container.querySelectorAll('.fin-std-link').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); openReader(this.getAttribute('data-std')); });
    });
    // Back-tag chips: "Cited in demo report →" (appear in any hub that renders a REPORT_REFS record).
    container.querySelectorAll('[data-goto-report]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _setMode('report'); });
    });
  }
  // Small back-tag chip, returned only when one of the given ids/codes is in REPORT_REFS.
  // 27 Nov 2026 (Adam): HOME and the PAGES are the app's permanent reference and belong to no user;
  // they must not point to a user's own reports. The "Cited in demo report" chip is switched off everywhere.
  function _reportBackTag(){ return ''; }

  // ── LADDER "Standards coverage" strip — shown in the hub when no node is selected ──
  function _coverageStripHtml(){
    var counts = (D.tracker && D.tracker.counts) || {}, rows = (D.tracker && D.tracker.rows) || [];
    var byFam  = counts.by_family || {};
    var NAMES = { SS:'Shariah (SS)', FAS:'Accounting (FAS)', IFSB:'IFSB', GS:'Governance (GS)',
                  PD:'Regulator PDs', GN:'Guidance Notes', TN:'Technical Notes', ASIFI:'Audit (ASIFI)',
                  SG:'Shariah Gov', HSA:'CBUAE HSA', SC:'SC Malaysia', AAB:'AAOIFI Board',
                  CF:'Conceptual', COE:'Code of Ethics', OTHER:'Other' };
    var proc = {};
    rows.forEach(function(r){
      if(r.status_in_project === 'processed_deep_note') proc[r.family] = (proc[r.family]||0)+1;
    });
    var fams = Object.keys(byFam).sort(function(a,b){ return (byFam[b]||0)-(byFam[a]||0); });
    var h = '<div class="fin-cov"><div class="fin-hub-sec">Standards coverage</div>';
    fams.forEach(function(f){
      var total = byFam[f] || 0; if(!total) return;
      var p = proc[f] || 0;
      var pct = total ? Math.round(p / total * 100) : 0;
      var label = NAMES[f] || f;
      h += '<div class="fin-cov-row"><span class="fin-cov-label">'+_esc(label)+' · '+total+'</span>'
         + '<span class="fin-std-bar" title="'+p+' processed of '+total+'"><span class="fin-std-bar-proc" style="width:'+pct+'%"></span></span></div>';
    });
    h += '<div class="fin-cov-foot"><a class="fin-cov-open" data-open-standards="1">Open standards board →</a></div></div>';
    return h;
  }
  function _wireCoverageStrip(hub){
    var link = hub && hub.querySelector('[data-open-standards]');
    if(link) link.addEventListener('click', function(e){ e.stopPropagation(); _setMode('standards'); });
  }

  // ── REPORT mode — demonstration compliance report on ONE product family (Kafalah / C08) ──
  //    Built ONLY by pulling existing records; every content line names its source. No authored content.
  var REPORT_REFS = ['Q01','Q15','K018','K019','K020','SS 5','SS 19','KB-GS1','C08'];
  function _capFirst(s){ s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  function _notLoaded(){ return '<span class="fin-rep-missing">record not loaded</span>'; }

  // Cross-tag navigation used by the report ---------------------------------
  function _reportToLadderStage(stage){
    F.contract = new Set(['C08']); _syncAllDD(); _setMode('ladder');
    if(!stage) return;
    var c08 = (D.lineage || []).filter(function(r){ return r.contract === 'C08'; });  // LADDER renders lineage.json (L-ids)
    var row = c08.filter(function(r){ return r.stage === stage; })[0];
    if(row) _selectLadderNode(row.id, c08);
  }
  function _reportToLadderRecord(id){
    var rec = ((D.lineage_v4 || []).concat(D.lineage || [])).filter(function(r){ return r.id === id; })[0];
    _reportToLadderStage(rec ? rec.stage : null);   // open that record's stage in the C08 ladder
  }
  function _reportToWord(qid){ _setMode('home'); _selectQWord(qid); }
  function _reportToLecture(){ _goLecture({ kind:'contract', id:'C08' }); }
  function _wireReport(canvas){
    // PRINT — the print stylesheet already turns the report into a clean white sheet.
    var pb = canvas.querySelector('#fin-rep-print');
    if(pb) pb.addEventListener('click', function(e){ e.stopPropagation(); window.print(); });
    // FIX-6 — EXPORT: the report sheet ALONE in a clean window, then the print dialog (→ Save as PDF).
    var xb = canvas.querySelector('#fin-rep-export');
    if(xb) xb.addEventListener('click', function(e){ e.stopPropagation(); _repExport(canvas); });
    // SIGN OFF & ARCHIVE — snapshot the current sheet into the localStorage archive.
    var ab = canvas.querySelector('#fin-rep-archive');
    if(ab) ab.addEventListener('click', function(e){ e.stopPropagation(); _archiveCurrentReport(canvas); });
    // RUN LIVE REVIEW — only wired when an API key is present (button is otherwise disabled).
    var liveBtn = canvas.querySelector('#fin-live-run');
    if(liveBtn && _apiKeyGet()) liveBtn.addEventListener('click', function(e){ e.stopPropagation(); _runPipeline(); });
    // CASE selector — switch the business case; decisions are per-document so reset selection + actions.
    var csel = canvas.querySelector('#fin-rep-caseselect');
    if(csel){
      csel.addEventListener('click', function(e){ e.stopPropagation(); });
      csel.addEventListener('change', function(e){ e.stopPropagation();
        var v = this.value;
        // Blank-start placeholder — stay in the blank state; clear any panel selection so no stale item shows.
        if(v === 'blank'){ _repFabIdx = null; _fabSel = null; _ruleSel = null; _repSel = null; _renderReport(); return; }
        if(v === 'live'){ _repFabIdx = 'live'; _fabSel = null; _ruleSel = null; _renderReport(); return; }
        if(v.indexOf('fab') === 0){
          _repFabIdx = parseInt(v.slice(3), 10); _fabSel = null; _ruleSel = null;   // FAB report has its own panel state; leave _repActions/_repSel untouched
          _renderReport();
          return;
        }
        _repFabIdx = null;
        var idx = parseInt(v, 10);
        _repCase = (D.demo_cases || [])[idx] || null;
        _repSel = null; _repActions = {};
        _renderReport();   // re-renders the hub too
      });
    }
    // Source link — let it open normally (target=_blank) but do not bubble to the sheet.
    canvas.querySelectorAll('[data-rep-source]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); });
    });
    // Clicking anywhere on an open-item row (but not on a traffic light) selects it into the Details hub.
    canvas.querySelectorAll('.fin-rep-open-item').forEach(function(li){
      li.addEventListener('click', function(e){
        var idx = parseInt(this.getAttribute('data-oi'), 10);
        var list = _reportOpenListView();
        _repSel = { idx: idx, rec: list[idx] };
        canvas.querySelectorAll('.fin-rep-open-item').forEach(function(x){ x.classList.remove('sel'); });
        this.classList.add('sel');
        _renderHub();
      });
    });
    // Scholar decisions live on the Details hub (ACCEPT / HOLD / REFER BACK); the list only shows a status dot.
    canvas.querySelectorAll('.fin-oi-dbtn').forEach(function(btn){
      btn.addEventListener('click', function(e){ e.stopPropagation();
        var wrap = this.closest ? this.closest('.fin-oi-decide') : null; if(!wrap) return;
        var id = wrap.getAttribute('data-oiid'), act = this.getAttribute('data-oi-act');
        if(_repActions[id] === act) delete _repActions[id]; else _repActions[id] = act;  // toggle off when re-chosen
        var keep = _repSel;          // preserve the drilled item across the report re-render (which nulls _repSel)
        _renderReport();             // rebuild list dots / dim / count
        _repSel = keep;
        var cv = document.getElementById('finance-canvas');
        if(cv && _repSel){ var li = cv.querySelector('.fin-rep-open-item[data-oi="'+_repSel.idx+'"]'); if(li) li.classList.add('sel'); }
        _renderHub();                // rebuild hub card with the chosen button highlighted, same item selected
      });
    });
    canvas.querySelectorAll('[data-report-stage]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _reportToLadderStage(this.getAttribute('data-report-stage')); });
    });
    canvas.querySelectorAll('[data-report-kl]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _reportToLadderRecord(this.getAttribute('data-report-kl')); });
    });
    canvas.querySelectorAll('[data-report-q]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _reportToWord(this.getAttribute('data-report-q')); });
    });
    canvas.querySelectorAll('[data-report-lecture]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _reportToLecture(); });
    });
    canvas.querySelectorAll('[data-goto-standards]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _setMode('standards'); });
    });
    // ── FAB compliance report wiring ──
    // Rule checklist "→ open item OI-n": scroll to that item and flash it.
    canvas.querySelectorAll('[data-goto-oi]').forEach(function(a){
      a.addEventListener('click', function(e){
        e.stopPropagation();
        var li = document.querySelector('#finance-canvas .fin-fab-item[data-fabidx="'+this.getAttribute('data-goto-oi')+'"]'); if(!li) return;
        li.scrollIntoView({ behavior:'smooth', block:'center' });
        li.classList.add('fin-flash'); setTimeout(function(){ li.classList.remove('fin-flash'); }, 1600);
      });
    });
    // Row → open its panel in the hub.
    canvas.querySelectorAll('.fin-fab-item').forEach(function(li){
      li.addEventListener('click', function(e){
        _fabSel = parseInt(this.getAttribute('data-fabidx'), 10);
        _ruleSel = null;
        canvas.querySelectorAll('.fin-fab-item, .fin-rule-row').forEach(function(x){ x.classList.remove('sel'); });
        this.classList.add('sel');
        _renderHub();
      });
    });
    // Rule checklist row → its detail card in the panel (replaces any open-item card).
    canvas.querySelectorAll('.fin-rule-row[data-rule-id]').forEach(function(tr){
      tr.addEventListener('click', function(e){
        e.stopPropagation();
        _ruleSel = this.getAttribute('data-rule-id');
        _fabSel = null;
        canvas.querySelectorAll('.fin-fab-item, .fin-rule-row').forEach(function(x){ x.classList.remove('sel'); });
        this.classList.add('sel');
        _renderHub();
      });
    });
    // Scholar stance buttons — toggle (re-click clears), persist, refresh row dot + panel.
    canvas.querySelectorAll('[data-fab-stance]').forEach(function(btn){
      btn.addEventListener('click', function(e){ e.stopPropagation();
        var box = this.closest ? this.closest('.fin-fab-det') : null; if(!box) return;
        var id = box.getAttribute('data-fabid'), act = this.getAttribute('data-fab-stance');
        var cur = _schGet(id) || {};
        var newStance = (cur.stance === act) ? '' : act;
        var ta = box.querySelector('[data-fab-rationale]'), ni = box.querySelector('[data-fab-name]');
        _schUpdate(id, { stance:newStance, rationale: ta ? ta.value : (cur.rationale || ''), scholar_name: ni ? ni.value : (cur.scholar_name || '') });
        _renderReport();   // rebuild list dot + panel; _fabSel persists
      });
    });
    // Rationale / name — save on change (no full re-render, to preserve the cursor); refresh the date line inline.
    canvas.querySelectorAll('[data-fab-rationale]').forEach(function(ta){
      ta.addEventListener('click', function(e){ e.stopPropagation(); });
      ta.addEventListener('change', function(e){ e.stopPropagation();
        var box = this.closest('.fin-fab-det'); if(!box) return; var id = box.getAttribute('data-fabid');
        var ni = box.querySelector('[data-fab-name]');
        var cur = _schUpdate(id, { rationale:this.value, scholar_name: ni ? ni.value : '' });
        var ds = box.querySelector('.fin-fab-date'); if(ds) ds.textContent = cur.date ? ('Date: ' + cur.date) : '';
        _signSync();
      });
    });
    // While typing: save, and keep the SIGN OFF button in step (a disabled button cannot take the first click).
    canvas.querySelectorAll('[data-fab-rationale],[data-fab-name]').forEach(function(el){
      el.addEventListener('input', function(){
        var box = this.closest('.fin-fab-det'); if(!box) return;
        var ta = box.querySelector('[data-fab-rationale]'), ni = box.querySelector('[data-fab-name]');
        _schUpdate(box.getAttribute('data-fabid'), { rationale: ta ? ta.value : '', scholar_name: ni ? ni.value : '' });
        _signSync();
      });
    });
    canvas.querySelectorAll('[data-rep-name]').forEach(function(ni){
      ni.addEventListener('click', function(e){ e.stopPropagation(); });
      ni.addEventListener('input', function(){ _schUpdate(SCH_REPORT, { scholar_name:this.value }); _signSync(); });
    });
    canvas.querySelectorAll('[data-fab-name]').forEach(function(ni){
      ni.addEventListener('click', function(e){ e.stopPropagation(); });
      ni.addEventListener('change', function(e){ e.stopPropagation();
        var box = this.closest('.fin-fab-det'); if(!box) return; var id = box.getAttribute('data-fabid');
        var ta = box.querySelector('[data-fab-rationale]');
        var cur = _schUpdate(id, { scholar_name:this.value, rationale: ta ? ta.value : '' });
        var ds = box.querySelector('.fin-fab-date'); if(ds) ds.textContent = cur.date ? ('Date: ' + cur.date) : '';
      });
    });
    _wireStdLinks(canvas);   // tracker-code chips (.fin-std-link) open the standards card
    canvas.querySelectorAll('.fin-rep-quote-jump').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _jumpToDocQuote(el.getAttribute('data-q')); });
    });
  }

  // Fixed dropdown label for a FAB per-document report (same source of truth the selector uses).
  function _fabReportLabel(i){
    var LBL = [
      'Demo 1 · Facility Offer Letter — LME Murabaha',
      'Demo 2 · Murabaha Agreement — Sale & Purchase of Commodities',
      'Demo 3 · Indemnity Undertaking (bank as Investment Agent)'
    ];
    var rep = (D.compliance_reports || [])[i];
    return LBL[i] || (rep && rep.exhibit ? (rep.exhibit + ' · ' + (rep.case || '')) : ('Report ' + (i+1)));
  }
  // The report header's business-case name. "<UNKNOWN>" is a PLACEHOLDER some runs produced,
  // not a real case name — it is truthy, so a plain `fab.case || ''` printed it verbatim in the
  // header. Same rule as _reliArchDoc: treat it as absent and fall back to the document title.
  function _repCaseName(fab){
    if(!fab) return '';
    var c = String(fab.case == null ? '' : fab.case).trim();
    if(c && c.toUpperCase() !== '<UNKNOWN>') return c;
    var alt = String((fab._liveName || fab.title || '')).trim();
    return (alt && alt.toUpperCase() !== '<UNKNOWN>') ? alt : '';
  }

  // ══ FIX-6 — REPORT EXPORT ══════════════════════════════════════════════════════════
  //    Opens the report sheet ALONE in a new window — no app frame, no dashboards, no hub —
  //    inlines the two report stylesheets, then calls print() so the browser can Save as PDF.
  //    Entirely local: no server, no library, no network fetch beyond the same-origin CSS
  //    already loaded by the app. Nothing is written to disk by the app itself.
  function _repExport(canvas){
    var sheet = canvas.querySelector('.fin-report');
    if(!sheet){ console.warn('FIX-6 export — no report sheet on the page.'); return; }
    var clone = sheet.cloneNode(true);
    // Same strip list the archive snapshot uses — controls must never reach the printed sheet.
    ['.fin-rep-actions','#fin-rep-print','#fin-rep-export','#fin-rep-archive','#fin-rep-archived',
     '.fin-rep-caseselect-wrap','#fin-live-strip','#fin-pipe-extra',
     '.fin-rep-signoff-hint','#fin-rep-signedoff'].forEach(function(sel){
      clone.querySelectorAll(sel).forEach(function(el){ if(el.parentNode) el.parentNode.removeChild(el); });
    });
    var css = '';
    try{
      // Same-origin stylesheets only; a cross-origin sheet throws on cssRules and is skipped.
      Array.prototype.slice.call(document.styleSheets).forEach(function(ss){
        var href = ss.href || '';
        if(href && !/finance\.css|finance-shim\.css/.test(href)) return;
        try{
          Array.prototype.slice.call(ss.cssRules).forEach(function(r){ css += r.cssText + '\n'; });
        }catch(e){}
      });
    }catch(e){ css = ''; }
    var title = 'Shari\'ah Compliance Review';
    try{
      var t = clone.querySelector('.fin-rep-h1');
      if(t && t.textContent) title = t.textContent.trim();
    }catch(e){}
    var w = window.open('', '_blank');
    if(!w){ console.warn('FIX-6 export — the browser blocked the export window (pop-up blocker).'); return; }
    var doc = '<!doctype html><html><head><meta charset="utf-8"><title>' + _esc(title) + '</title>'
            + '<style>' + css + '</style>'
            + '<style>html,body{background:#fff;margin:0;padding:24px;}'
            + '.fin-report{max-width:900px;margin:0 auto;}'
            + '@page{margin:14mm;}</style>'
            + '</head><body>' + clone.outerHTML + '</body></html>';
    w.document.open(); w.document.write(doc); w.document.close();
    // Let the inlined CSS apply before the dialog opens; print() is the user's Save-as-PDF path.
    w.onload = function(){ try{ w.focus(); w.print(); }catch(e){} };
    setTimeout(function(){ try{ if(w && !w.closed) { w.focus(); w.print(); } }catch(e){} }, 400);
  }

  // Snapshot the live report sheet into the archive: strip controls, freeze traffic lights to static dots.
  function _archiveCurrentReport(canvas){
    var sheet = canvas.querySelector('.fin-report'); if(!sheet) return;
    var _sign = _signState();
    if(_sign.missing.length){ _signSync(); return; }   // nothing is filed unsigned
    var clone = sheet.cloneNode(true);
    var isFab = (_repFabIdx !== null), isLive = (_repFabIdx === 'live');
    // Drop the controls from the frozen copy. The per-item status dot (.fin-oi-dot) is already static — keep as-is.
    // The red AI-GENERATED banner (.fin-live-banner) is deliberately NOT in this list, so it stays in the archived copy.
    // The live-review strip + sign-off hint/confirmation are removed only for the LIVE case (saved cases never carry them).
    var _archStrip = ['.fin-rep-actions','#fin-rep-print','#fin-rep-export','#fin-rep-archive','#fin-rep-archived','.fin-rep-caseselect-wrap'];
    if(isLive) _archStrip = _archStrip.concat(['#fin-live-strip','#fin-pipe-extra','.fin-rep-signoff-hint','#fin-rep-signedoff']);
    _archStrip.forEach(function(sel){
      var el = clone.querySelector(sel); if(el && el.parentNode) el.parentNode.removeChild(el);
    });
    if(isFab){
      // The determination buttons/inputs live in the hub, never in the sheet, so the clone already has none.
      // Freeze each item's saved rationale + scholar name + date as static text under its row (stance = its dot).
      clone.querySelectorAll('.fin-fab-item').forEach(function(li){
        var det = _schGet(li.getAttribute('data-fabid'));
        if(det && (det.rationale || det.scholar_name || det.date)){
          var parts = '';
          if(det.rationale)    parts += '<div>Rationale: '+_esc(det.rationale)+'</div>';
          if(det.scholar_name) parts += '<div>Signed: '+_esc(det.scholar_name)+'</div>';
          if(det.date)         parts += '<div>Date: '+_esc(det.date)+'</div>';
          var block = document.createElement('div');
          block.style.cssText = 'margin:4px 0 10px 6px;font-size:12px;color:#5A5A5A;line-height:1.5;';
          block.innerHTML = parts;
          li.appendChild(block);
        }
      });
    }
    var titleEl = sheet.querySelector('.fin-rep-casev');   // first caserow value = business-case title
    var metaEl  = sheet.querySelector('.fin-rep-meta');
    var savedAt = ''; try{ savedAt = new Date().toLocaleString(); }catch(e){ savedAt = ''; }
    var liveN = isLive ? (((_liveCase && _liveCase.open_items) || []).length) : 0;
    // The report object this snapshot was taken from — its own findings are frozen into the
    // entry below so the RELIABILITY scorer compares THIS run, never a shared live object.
    var _srcRep = null;
    try{
      _srcRep = isLive ? (_liveCase || null)
              : (isFab ? ((D.compliance_reports || [])[_repFabIdx] || null) : _activeCase());
    }catch(e){ _srcRep = null; }
    var _srcItems = [];
    try{
      if(_srcRep && Array.isArray(_srcRep.open_items))
        _srcItems = JSON.parse(JSON.stringify(_srcRep.open_items));   // deep copy — later edits can't mutate it
    }catch(e){ _srcItems = []; }
    var _srcModel = '';
    try{ _srcModel = (_srcRep && (_srcRep._liveModel || _srcRep.model)) || ''; }catch(e){ _srcModel = ''; }
    var _srcDoc = '';
    try{ _srcDoc = (_srcRep && (_srcRep.case || _srcRep._liveName || _srcRep.title)) || ''; }catch(e){ _srcDoc = ''; }
    _archive.push({
      id:      String(Date.now()),
      savedAt: savedAt,
      signed:  _sign.signed,   // who signed, and how many were accepted / held / referred back
      title:   isLive ? _liveLabel() : (isFab ? _fabReportLabel(_repFabIdx) : (titleEl ? titleEl.textContent : '')),
      meta:    isLive ? ('LIVE review · ' + liveN + ' open items') : (metaEl ? metaEl.textContent : ''),
      html:    clone.innerHTML,
      // ── Added for the RELIABILITY scorer. Old entries lack these and stay readable. ──
      open_items: _srcItems,
      document:   _srcDoc,
      model:      _srcModel,
      // FIX-3 — how many findings the citation guard dropped before this snapshot was taken.
      // open_items above is already the surviving list, so the count travels with it.
      dropped_count: Number((_srcRep && _srcRep._citationDropped) || 0),
      // FIX-4 — the reconciled rule verdicts for this run (empty when no rules were in scope).
      rules_verdicts: (function(){
        try{ return (_srcRep && Array.isArray(_srcRep.rules_verdicts))
          ? JSON.parse(JSON.stringify(_srcRep.rules_verdicts)) : []; }catch(e){ return []; }
      })()
    });
    // A failed write means the report is NOT filed — warn instead of confirming.
    // Drop the just-pushed entry so the in-memory archive matches what actually persisted.
    if(!_archSave(_archive)){ _archive.pop(); _archWarnFull(canvas); return; }
    if(isLive) _liveClear();      // archived → the stored live case is no longer needed
    if(isLive){
      // Persistent green confirmation line under the SIGN OFF button.
      var g = canvas.querySelector('#fin-rep-signedoff');
      if(g) g.style.display = '';
    } else {
      // Inline "Archived ✓" confirmation next to the button for 2 seconds.
      var note = canvas.querySelector('#fin-rep-archived');
      if(note){ note.style.display = ''; setTimeout(function(){ if(note) note.style.display = 'none'; }, 2000); }
    }
  }

  // Report-cell chips -------------------------------------------------------
  //   outOfScope → row dimmed (fin-dimmed) with one appended muted exclusion line. Content is never reworded.
  function _repRow(n, check, src, status, outOfScope){
    var excl = outOfScope ? '<div class="fin-rep-excluded">Outside selected ruleset — excluded from this vetting.</div>' : '';
    return '<tr class="fin-rep-row'+(outOfScope ? ' fin-dimmed' : '')+'"><td class="fin-rep-num">'+_esc(n)+'</td><td class="fin-rep-check">'+_esc(check)+'</td>'
         + '<td class="fin-rep-src">'+src+excl+'</td><td class="fin-rep-stat">'+status+'</td></tr>';
  }
  function _qChip(id){ var w = ((D.qlayer && D.qlayer.rows) || []).filter(function(x){ return x.id === id; })[0];
    return '<span class="fin-rep-chip fin-rep-ref" data-report-q="'+_esc(id)+'">'+_esc(id)+(w ? ' '+_esc(w.arabic) : '')+' →</span>'; }
  function _klChip(id){ return '<span class="fin-rep-chip fin-rep-ref" data-report-kl="'+_esc(id)+'">'+_esc(id)+' →</span>'; }
  function _trackerChip(code){ return _idx.standard[code] ? '<span class="fin-std-link" data-std="'+_esc(code)+'">'+_esc(code)+'</span>' : _esc(code); }

  // ── Report vetting scope (reads VET) ──
  // Confidence floor: which assurance tags are IN. 'est' = Established only (plausible-and-below out);
  // 'est_ill' = Established + Illustrative (needs_check out); 'all' = everything in.
  function _confIn(tag){
    var t = String(tag || '').toLowerCase();
    if(VET.confidence === 'est')     return t === 'verified';
    if(VET.confidence === 'est_ill') return t === 'verified' || t === 'plausible';
    return true;
  }
  // A row/record is out of scope when its cited standard code is unticked, or its assurance is below the floor.
  function _rowInScope(code, assurance){
    if(code && !VET.standards.has(code)) return false;
    if(!_confIn(assurance)) return false;
    return true;
  }
  function _confLabel(){ return { all:'All', est_ill:'Firm + not re-checked', est:'Firm only' }[VET.confidence] || 'All'; }

  // Honest status of every cited record (computed) — each carries its cited code + assurance for scoping.
  function _reportUsedRecords(){
    var ql = (D.qlayer && D.qlayer.rows) || [];
    var c08 = (D.lineage_v4 || []).filter(function(r){ return r.contract === 'C08'; });
    function qw(id){ return ql.filter(function(w){ return w.id === id; })[0]; }
    function kr(id){ return c08.filter(function(r){ return r.id === id; })[0]; }
    function tr(code){ return _idx.standard[code]; }
    var out = [];
    var q01 = qw('Q01'); if(q01){ var l = (q01.standard_landing || []).filter(function(s){ return /^SS 19/.test(s.ref); })[0]; var lt = l ? l.tag : '';
      out.push({ id:'Q01', code:'SS 19', assurance:lt, label:'riba — SS 19 landing', honest:_conf(lt).label, verified: lt === 'verified' }); }
    var q15 = qw('Q15'); if(q15){ var v = (q15.verse_refs || [])[0]; var vt = v ? v.tag : '';
      out.push({ id:'Q15', code:null, assurance:vt, label:'dayn + documentation — '+(v ? v.ref : ''), honest:_conf(vt).label, verified: vt === 'verified' }); }
    [['K018','OIC Fiqh Academy'],['K019','AAOIFI'],['K020','Industry practice']].forEach(function(p){
      var r = kr(p[0]); if(r) out.push({ id:p[0], code:null, assurance:r.assurance, label:p[1], honest:_conf(r.assurance).label, verified: r.assurance === 'verified' });
    });
    ['SS 5','SS 19'].forEach(function(code){
      var r = tr(code); if(r) out.push({ id:code, code:code, assurance:r.name_tag, label:r.name, honest:_stdStatus(r.status_in_project).word, verified: r.status_in_project === 'processed_deep_note' });
    });
    var gs1 = tr('GS 1'); if(gs1) out.push({ id:'KB-GS1', code:'GS 1', assurance:gs1.name_tag, label:gs1.name, honest:_stdStatus(gs1.status_in_project).word, verified: gs1.status_in_project === 'processed_deep_note' });
    return out;
  }
  // The in-scope, not-verified open items — the SAME list section 3 and the Details hub both read.
  function _reportOpenList(){
    return _reportUsedRecords().filter(function(u){ return _rowInScope(u.code, u.assurance) && !u.verified; });
  }
  // Case-scoped view of the open list: when the active case sets open_items_from_map, keep only ids that are
  // keys in its excerpt_map. Kafalah (no flag) is unaffected. This is what the report + hub actually display/count.
  function _reportOpenListView(){
    var list = _reportOpenList();
    var ac = _activeCase();
    if(ac && ac.open_items_from_map){
      var em = ac.excerpt_map || {};
      return list.filter(function(u){ return Object.prototype.hasOwnProperty.call(em, u.id); });
    }
    return list;
  }
  // Count of open items with NO green (accept) action yet — the number shown in the hub header.
  function _openReviewCount(){
    return _reportOpenListView().filter(function(u){ return _repActions[u.id] !== 'accept'; }).length;
  }
  // Refresh the hub's permanent count line in place after a traffic-light click (no full re-render).
  function _updateOpenCount(){
    var hub = document.getElementById('finance-hub'); if(!hub) return;
    var c = hub.querySelector('.fin-rep-hub-count'); if(!c) return;
    var n = _openReviewCount();
    c.textContent = n + ' open item' + (n === 1 ? '' : 's') + ' for scholar review';
  }

  // The business case the report is currently showing — the CASE dropdown selection, else the kafalah default.
  function _activeCase(){ return _repCase || D.demo_case; }

  // ── LIVE REVIEW — send _liveDoc to Claude and install the result as a session-only case ──
  // Structural example = a real saved report with its open-item TEXTS stripped, so the model copies the exact shape.
  function _liveExample(){
    var base = (D.compliance_reports && D.compliance_reports[0]) ? D.compliance_reports[0] : null;
    var ex;
    try{ ex = base ? JSON.parse(JSON.stringify(base)) : {}; }catch(e){ ex = {}; }
    ex.report_id = 'LIVE-REPORT-ID';
    ex.case = '';
    ex.provenance_statement = '';
    // Shape only: nothing of the saved case's own scope or standards may steer the live run.
    var _ls = _liveScope();
    ex.jurisdiction = _ls.jurisdiction; ex.scope = _ls.frameworks; ex.exhibit = ''; ex.institution = ''; ex.source_url = ''; ex.applied_standards = [];
    // Keep ONE stripped open item as the shape guide (all text fields blanked; tag fixed to plausible).
    ex.open_items = [{
      id: 'OI-1', severity: 'high|medium|low', title: '',
      from_document: { case:'', clause_ref:'', quoted_text:'A VERBATIM SPAN COPIED CHARACTER-FOR-CHARACTER FROM THE DOCUMENT' },
      affected_standards: [{ code:'SS 8', name:'Murabahah', status:'pdf_on_disk_unprocessed' }],
      principle: { text:'', clause_ref:'', tag:'plausible' },
      issue_summary: '',
      scholar_determination: { stance:'', rationale:'', scholar_name:'', date:'' }
    }];
    return ex;
  }
  var LIVE_MAX_CHARS = 100000;   // only this much of a document is sent to the AI
  function _longDocNote(n, done){
    n = Number(n) || 0; if(n <= LIVE_MAX_CHARS) return '';
    var f = function(x){ return x.toLocaleString('en-US'); };
    return '<div class="fin-long-note"><b>Long document.</b> It has ' + f(n) + ' characters. The live review ' + (done ? 'read' : 'reads')
         + ' only the first ' + f(LIVE_MAX_CHARS) + '. The last ' + f(n - LIVE_MAX_CHARS) + ' characters ' + (done ? 'were' : 'are') + ' not reviewed.</div>';
  }
  function _buildLivePrompt(){
    var content =
      'You are a Shari\'ah compliance analyst. Review the DOCUMENT provided below.\n'
    + _liveScope().lines.join('\n') + '\n'
    + 'Produce between 6 and 9 open items (potential Shari\'ah issues).\n'
    + 'CRITICAL RULES:\n'
    + '- EVERY from_document.quoted_text MUST be copied VERBATIM (character-for-character) from the DOCUMENT text below. Never paraphrase, never summarise, never invent a quote.\n'
    + '- If a clause cannot be quoted verbatim from the DOCUMENT, DROP that item entirely.\n'
    + '- Every principle.tag MUST be exactly "plausible".\n'
    + '- Respond with ONLY raw JSON. No markdown, no code fences, no commentary before or after.\n'
    + 'Return ONLY the JSON object. Do not write any text before or after it. Do not use markdown code fences.\n'
    + 'The JSON MUST match EXACTLY this shape (same keys). open_items is an array of 6 to 9 items, each shaped like the single example item shown:\n'
    + JSON.stringify(_liveExample()) + '\n'
    + '=== DOCUMENT START ===\n'
    + String((_liveDoc && _liveDoc.text) || '').slice(0, LIVE_MAX_CHARS) + '\n'
    + '=== DOCUMENT END ===';
    return { model: _apiModelGet(), max_tokens: 50000, temperature: 0, system: _recipeSystem(), messages: [{ role: 'user', content: content }] };
  }
  // Strip accidental ``` fences / prose, then JSON.parse. Returns object or null.
  function _parseLiveJson(txt){
    if(!txt) return null;
    var s = String(txt).trim();
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/,'').trim();
    var first = s.indexOf('{'), last = s.lastIndexOf('}');
    if(first !== -1 && last !== -1 && last > first) s = s.slice(first, last + 1);
    try{ return JSON.parse(s); }catch(e){ return null; }
  }
  // Hardened parse for the Tier-3 report: remove ``` fences + a leading "json" label, cut to the first "{"
  // and last "}", straighten curly quotes/apostrophes, then JSON.parse. Returns object or null.
  function _parseTier3Json(txt){
    if(!txt) return null;
    var s = String(txt).trim();
    s = s.replace(/```/g, '').replace(/^json\s*/i, '').trim();
    var first = s.indexOf('{'), last = s.lastIndexOf('}');
    if(first !== -1 && last !== -1 && last > first) s = s.slice(first, last + 1);
    var noTrail = function(x){ return x.replace(/,(\s*[}\]])/g, '$1'); };          // remove trailing commas
    var tries = [
      s,                                                                            // 1) as-is (keeps quotes inside clauses intact)
      noTrail(s),                                                                   // 2) drop trailing commas
      noTrail(s.replace(/[\r\n\t]+/g, ' ')),                                         // 3) collapse line breaks inside strings
      noTrail(s.replace(/[\r\n\t]+/g, ' ').replace(/[“”„‟]/g, '"').replace(/[‘’‚‛]/g, "'"))  // 4) last resort: straighten quotes
    ];
    for(var i = 0; i < tries.length; i++){
      try{ var o = JSON.parse(tries[i]); if(o && typeof o === 'object') return o; }catch(e){}
    }
    return null;
  }
  // Live-case sequential number as a string: 0 → "10.70", 1 → "10.71", …
  function _liveNumStr(i){ return '10.' + (70 + i); }
  // The live case's full label used in the dropdown / header: "10.70 · <filename>".
  function _liveLabel(){ return _liveCase ? (_liveCase._liveNum + ' · ' + (_liveCase._liveName || 'document')) : ''; }
  // SIGN-OFF RULE (saved and live reports alike): a scholar name is typed, every open item has a stance,
  // every HOLD and REFER BACK has a written reason. Returns { missing:[plain words], signed:{…} }.
  // A report with no open items has no scholar box, so its name is typed beside the button (SCH_REPORT).
  var SCH_REPORT = '__report__';
  function _signState(){
    var rep = _fabActiveReport(), items = (rep && rep.open_items) || [];
    var names = [], undecided = [], noReason = [], n = { accept:0, hold:0, refer:0 };
    function addName(d){ var v = String((d && d.scholar_name) || '').trim(); if(v && names.indexOf(v) === -1) names.push(v); }
    items.forEach(function(it){
      var d = _schGet(it.id) || {};
      addName(d);
      if(!d.stance){ undecided.push(it.id); return; }
      if(n[d.stance] != null) n[d.stance]++;
      if((d.stance === 'hold' || d.stance === 'refer') && !String(d.rationale || '').trim()) noReason.push(it.id);
    });
    if(!items.length) addName(_schGet(SCH_REPORT));
    function list(a){ return a.length > 4 ? (a.length + ' open items') : a.join(', '); }
    var missing = [];
    if(!rep) missing.push('open a report');
    if(!names.length) missing.push('type the scholar name');
    if(undecided.length) missing.push('decide ' + list(undecided));
    if(noReason.length) missing.push('write a reason for ' + list(noReason) + ' (HOLD or REFER BACK)');
    return { missing: missing, signed: { names: names, accepted: n.accept, held: n.hold, referred: n.refer } };
  }
  function _signHintText(st){ return st.missing.length ? ('To sign off: ' + st.missing.join(' · ')) : ''; }
  // Bring the button and the hint in step with what is typed, without redrawing the report.
  function _signSync(){
    var btn = document.getElementById('fin-rep-archive'); if(!btn) return;
    var st = _signState();
    btn.disabled = !!st.missing.length;
    var hint = document.querySelector('#finance-canvas .fin-rep-signoff-hint');
    if(hint){ hint.textContent = _signHintText(st); hint.style.display = st.missing.length ? '' : 'none'; }
  }
  // Grey cost/usage line for a completed live run (empty until usage is recorded).
  // Uses the single price table above; carried verbatim into the archived copy as static text.
  function _liveCostLine(rep){
    if(!rep || !rep._liveUsage) return '';
    var u = rep._liveUsage, model = rep._liveModel || '';
    var tin = u.input_tokens || 0, tout = u.output_tokens || 0;
    var tierSeg = rep._liveTiers ? (' · ' + rep._liveTiers + ' tiers') : '';   // tiered pipeline → "· 3 tiers"
    var s = 'Live review · ' + _modelLabel(model) + tierSeg + ' · ' + tin + ' in + ' + tout + ' out tokens';
    // Measured run time + exact provider-reported token total (old archived reports have no _liveSeconds → unchanged).
    if(typeof rep._liveSeconds === 'number'){
      var ntok = (typeof rep._liveTokens === 'number') ? rep._liveTokens : (tin + tout);
      s = 'Took ' + _fmtMSS(rep._liveSeconds) + ' · about ' + ntok.toLocaleString('en-US') + ' tokens · ' + s;
    }
    if(rep._liveProvider === 'gemini') return s + ' · pricing: see your Google AI Studio account';   // tokens only
    var _cp = PROVIDERS[rep._liveProvider];
    if(_cp && _cp.costNote) return s + ' ' + _cp.costNote;                                              // OpenAI-compatible: tokens only
    var pr = LIVE_MODEL_PRICING[model];
    if(pr){ var usd = (tin / 1e6) * pr.in + (tout / 1e6) * pr.out; return s + ' ≈ $' + usd.toFixed(2) + ' USD'; }
    return s + ' · pricing: see console.anthropic.com';   // Fable 5 — pricing unknown
  }
  // Normalise a parsed report and install it as the live case, then re-render selected.
  // ── RUN HISTORY (8 Nov 2026) — every finished live run is kept automatically in this browser
  //    (newest 40), so RELIABILITY can compare any two runs of the same document without a sign-off.
  //    Measured values only: copied from the finished report, nothing estimated.
  var RUNS_KEY = 'usul_run_history_v1';
  var _runHist = null;
  function _runHistAll(){
    if(_runHist) return _runHist;
    try{ var a = JSON.parse(localStorage.getItem(RUNS_KEY) || '[]'); _runHist = Array.isArray(a) ? a : []; }catch(e){ _runHist = []; }
    return _runHist;
  }
  function _runHistSave(){
    var L = _runHistAll();
    while(L.length > 40) L.shift();
    for(var tries = 0; tries < 40; tries++){
      try{ localStorage.setItem(RUNS_KEY, JSON.stringify(L)); return true; }
      catch(e){ if(L.length <= 1) return false; L.shift(); }   // storage full → drop the oldest and retry
    }
    return false;
  }
  function _runHistAdd(report){
    try{
      var u = report._liveUsage || {}, tin = u.input_tokens || 0, tout = u.output_tokens || 0;
      var pr = LIVE_MODEL_PRICING[report._liveModel || ''];
      var rv = Array.isArray(report.rules_verdicts) ? report.rules_verdicts : [];
      var rc = { total: rv.length, COMPLIANT:0, NON_COMPLIANT:0, UNCERTAIN:0, NOT_APPLICABLE:0 };
      rv.forEach(function(r){ if(rc[r.verdict] != null) rc[r.verdict]++; });
      var sev = { high:0, medium:0, low:0 };
      (report.open_items || []).forEach(function(it){ var s = String(it.severity || '').toLowerCase(); if(sev[s] != null) sev[s]++; });
      var doc = report._liveName || report.case || 'Live document';
      var ts = Date.now();
      _runHistAll().push({
        id: 'run-' + ts, kind: 'run', savedAt: new Date(ts).toISOString(),
        title: 'RUN · ' + doc, document: doc, model: report._liveModel || '', provider: report._liveProvider || '',
        seconds: (typeof report._liveSeconds === 'number') ? report._liveSeconds : null,
        tokens_in: tin, tokens_out: tout,
        cost_usd: pr ? Math.round(((tin / 1e6) * pr.in + (tout / 1e6) * pr.out) * 100) / 100 : null,
        pages: report._livePages != null ? report._livePages : null, chars: report._liveChars || null,
        rules: rc, rules_not_tested: Number(report._rulesNotTested || 0),
        open_count: (report.open_items || []).length, severity: sev,
        scope: report._scope ? { frameworks: report._scope.frameworks, jurisdiction: report._scope.jurisdiction, tradition: report._scope.tradition, school: report._scope.school } : null,
        open_items: JSON.parse(JSON.stringify(report.open_items || []))
      });
      _runHistSave();
    }catch(e){ console.warn('[USUL] run history not saved', e); }
  }

  function _installLiveCase(report){
    // Fresh, unique id per live run — NEVER reuse the id the AI echoes from the example ('LIVE-REPORT-ID').
    // Scholar determinations are keyed report_id + '::' + item id, so a shared id would let one document
    // inherit another's saved stances. A distinct id per run keeps each live report's stances its own.
    report.report_id  = 'LIVE-' + Date.now();
    report.case       = report.case || report.title || report.business_case || (_liveDoc ? _liveDoc.name : 'Live document');
    report._liveName = _liveDoc ? _liveDoc.name : '';
    // Sequential live numbering (session only): the first document reviewed → 10.70; a re-run of the
    // SAME document keeps its number; a different document takes the next number (10.71, 10.72, …).
    if(_liveCase && _liveCase._liveNum && _liveCase._liveName === report._liveName){
      report._liveNum = _liveCase._liveNum;
    } else {
      report._liveNum = _liveNumStr(_liveSeqNext);
      _liveSeqNext++;
    }
    report.exhibit    = report._liveNum;   // exhibit reference = the live case number
    report.institution = report.institution || '';
    report.source_url = '';   // live doc — no external source link
    report.applied_standards = Array.isArray(report.applied_standards) ? report.applied_standards : [];
    report.open_items = Array.isArray(report.open_items) ? report.open_items : [];
    // Keep only items that actually carry a verbatim quote; normalise each.
    report.open_items = report.open_items.filter(function(it){ return it && it.from_document && String(it.from_document.quoted_text || '').trim(); });
    report.open_items.forEach(function(it, i){
      it.id = it.id || ('OI-' + (i + 1));
      it.from_document = it.from_document || {};
      it.affected_standards = Array.isArray(it.affected_standards) ? it.affected_standards : [];
      it.principle = it.principle || {};
      it.principle.tag = 'plausible';   // guardrail
      it.scholar_determination = { stance:'', rationale:'', scholar_name:'', date:'' };
    });
    if(_pipe && _pipe.startedAt){
      if(!_pipe.endedAt){ _pipe.endedAt = Date.now(); _pipe.timerState = 'done'; }
      report._liveSeconds = Math.round((_pipe.endedAt - _pipe.startedAt) / 1000);
    }
    if(report._liveUsage) report._liveTokens = (report._liveUsage.input_tokens || 0) + (report._liveUsage.output_tokens || 0);
    if(_liveDoc){ report._livePages = _liveDoc.pages; report._liveChars = (_liveDoc.text || '').length; }
    _recheckQuotes(report);
    report._live = true;
    _liveCase = report;           // replaces any previous live case
    _liveSave();                  // …and the stored copy (survives a refresh until archived)
    _runHistAdd(report);          // RUN HISTORY — kept automatically for RELIABILITY
    _repFabIdx = 'live';
    _fabSel = null; _ruleSel = null;
    _renderReport();
  }
  function _runLiveReview(){
    var key = _apiKeyGet();
    if(!key || !_liveDoc || !_liveDoc.text) return;
    var provider = _apiProviderGet();
    var model = _apiModelGet(provider);   // captured at request time so the cost line matches what was actually sent
    var statusEl = document.getElementById('fin-live-status');
    var btn = document.getElementById('fin-live-run');
    function setStatus(cls, txt){ if(statusEl){ statusEl.className = 'fin-live-status ' + cls; statusEl.textContent = txt; } }
    function fail(reason){
      setStatus('red', 'Live review failed — ' + String(reason || 'unknown error').slice(0, 140) + '. Saved demo cases are unaffected.');
      var b = document.getElementById('fin-live-run'); if(b) b.disabled = false;
    }
    if(btn) btn.disabled = true;
    setStatus('amber', 'Reviewing document with ' + _apiProviderLabel(provider) + ' — this takes 1–2 minutes...');
    var _lp = _buildLivePrompt();
    _aiCall(provider, key, model, { system: _lp.system, user: _lp.messages[0].content, maxTokens: _lp.max_tokens }).then(function(res){
      if(res.status !== 200){
        fail((res.j && res.j.error && res.j.error.message) ? res.j.error.message : ('HTTP ' + res.status));
        return;
      }
      // Truncated response — the model hit the token ceiling, so the JSON is incomplete. Give a specific hint.
      if(res.j && res.j.stop_reason === 'max_tokens'){
        setStatus('red', 'Document too long for a single pass — try a shorter document or a saved case.');
        var bMax = document.getElementById('fin-live-run'); if(bMax) bMax.disabled = false;
        return;
      }
      var txt = '';
      try{ txt = (res.j.content || []).map(function(c){ return c.text || ''; }).join(''); }catch(e){ txt = ''; }
      var report = _parseLiveJson(txt);
      if(!report || typeof report !== 'object'){
        console.error('Live review — raw AI response (could not be parsed as JSON):\n', txt);   // full text to console only, never the UI
        setStatus('red', 'Live review failed — the AI response could not be read. Try again, or use a saved case.');
        var bParse = document.getElementById('fin-live-run'); if(bParse) bParse.disabled = false;
        return;
      }
      var items = Array.isArray(report.open_items) ? report.open_items.filter(function(it){ return it && it.from_document && String(it.from_document.quoted_text || '').trim(); }) : [];
      if(!items.length){ fail('no quotable open items were returned'); return; }
      // Record the model + token usage for the cost line (carried into the live case + its archive).
      var usage = (res.j && res.j.usage) || {};
      report._liveModel = model;
      report._liveProvider = provider;
      report._liveUsage = { input_tokens: usage.input_tokens || 0, output_tokens: usage.output_tokens || 0 };
      _installLiveCase(report);
    }).catch(function(){ fail('network blocked'); });
  }

  // ══ FIX-2 — DETERMINISTIC TERM PRE-SCAN (Tier 1) ═════════════════════════════════════
  //    CODE, not the model, decides which finance terms are candidates in an uploaded
  //    document. Pure string rules over data already loaded (D.terms — the 214 enriched
  //    rows — plus D.contracts names). No API call, no invention: the only strings ever
  //    searched are term_arabic / term_english / contract name as they exist in the data.
  //    The model may only SELECT and RANK from this list; anything it adds is discarded by
  //    _tsFilterModelTerms before Tier 2. Same document text → byte-identical list, always.
  //
  //    NOTE ON FIELDS: the enriched rows carry no aliases/variants field, so none is read.
  //    Surface variation is handled by fixed normalisation rules below, not by extra data.

  // Marks treated as OPTIONAL by the matcher — dropped on BOTH the document side and the
  // term side, so "al-ijarah", "al'ijarah" and "alijarah" collapse to one form.
  var TS_DROP = /[ʿʾʻʼ‘’'`´‐-―\-_]/;
  // Interchangeable transliteration endings on the final word (ijara / ijarah / ijaraa).
  var TS_ENDINGS = ['a', 'ah', 'aa'];
  var TS_MIN_LEN = 3;   // variants shorter than this are ignored — they match noise

  // Normalise text and keep a per-character map back to ORIGINAL offsets, so a hit can
  // report first_position in the document the user actually uploaded.
  //   lowercase · strip combining diacritics · drop TS_DROP marks ·
  //   every other non-alphanumeric becomes a single space · whitespace collapsed.
  function _tsNormMap(src){
    src = String(src == null ? '' : src);
    var out = [], map = [], lastSpace = true;
    for(var i = 0; i < src.length; i++){
      var raw = src.charAt(i);
      if(TS_DROP.test(raw)) continue;                 // optional mark → contributes nothing
      var dec = raw;
      try{ dec = raw.normalize('NFD').replace(/[̀-ͯ]/g, ''); }catch(e){ dec = raw; }
      dec = dec.toLowerCase();
      for(var k = 0; k < dec.length; k++){
        var c = dec.charAt(k);
        if((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')){ out.push(c); map.push(i); lastSpace = false; }
        else if(!lastSpace){ out.push(' '); map.push(i); lastSpace = true; }
      }
    }
    while(out.length && out[out.length - 1] === ' '){ out.pop(); map.pop(); }
    return { text: out.join(''), map: map };
  }
  function _tsNorm(s){ return _tsNormMap(s).text; }

  // Every searchable surface form of ONE data string. Two hyphen readings (removed vs
  // word-break) × the -a/-ah/-aa ending swap on the last word. Deterministic, closed set.
  function _tsVariants(raw){
    var s = String(raw == null ? '' : raw).trim();
    if(!s) return [];
    var seen = {}, out = [];
    function add(v){
      v = _tsNorm(v);
      if(v && v.length >= TS_MIN_LEN && !seen[v]){ seen[v] = 1; out.push(v); }
    }
    var spaced = s.replace(/[‐-―\-_]+/g, ' ');   // hyphen as a word break
    [s, spaced].forEach(function(base){
      add(base);
      var n = _tsNorm(base);
      var m = /^(.*?)([a-z0-9]+)$/.exec(n);
      if(!m) return;
      var head = m[1], last = m[2];
      var stem = last.replace(/(aa|ah|a)$/, '');
      if(stem && stem !== last && stem.length >= 2){
        TS_ENDINGS.forEach(function(e){ add(head + stem + e); });
      }
    });
    return out;
  }

  // Every whole-word occurrence of a normalised variant — start offsets in the normalised text.
  function _tsFindAll(hay, needle){
    var hits = [], from = 0;
    while(true){
      var i = hay.indexOf(needle, from);
      if(i === -1) break;
      var before = i === 0 ? '' : hay.charAt(i - 1);
      var end = i + needle.length;
      var after = end >= hay.length ? '' : hay.charAt(end);
      if((before === '' || before === ' ') && (after === '' || after === ' ')) hits.push(i);
      from = i + 1;
    }
    return hits;
  }

  // Canonical display label for a candidate id (term row or contract row).
  function _tsLabel(id){
    var t = _idx && _idx.term && _idx.term[id];
    if(t) return String(t.term_arabic || t.term_english || id);
    var c = _idx && _idx.contract && _idx.contract[id];
    if(c) return String(c.name || id);
    return String(id);
  }

  // THE PRE-SCAN. Returns the fixed candidate list for a document:
  //   [{ term_id, matched_variant, count, first_position }] sorted alphabetically.
  function _tsScanDocument(text){
    var nm = _tsNormMap(text), hay = nm.text;
    if(!hay) return [];
    var sources = [];
    ((D && D.terms) || []).forEach(function(t){
      if(t && t.id) sources.push({ id: String(t.id), strings: [t.term_arabic, t.term_english] });
    });
    ((D && D.contracts) || []).forEach(function(c){
      if(c && c.id) sources.push({ id: String(c.id), strings: [c.name] });
    });
    // One row per term_id, pooling hits from ALL its variants: a document writing
    // "Murabaha", "murabahah" and "Murabahaa" reports count 3, not 1. Positions are pooled
    // in a set, so two spellings that land on the same offset are never double-counted.
    var acc = {};
    sources.forEach(function(src){
      src.strings.forEach(function(raw){
        _tsVariants(raw).forEach(function(v){
          var hits = _tsFindAll(hay, v);
          if(!hits.length) return;
          var a = acc[src.id] || (acc[src.id] = { pos: {}, best: '' });
          hits.forEach(function(i){ a.pos[i] = 1; });
          // Longest hitting variant labels the row; ties broken alphabetically for determinism.
          if(v.length > a.best.length || (v.length === a.best.length && v < a.best)) a.best = v;
        });
      });
    });
    var list = Object.keys(acc).map(function(id){
      var a = acc[id];
      var pos = Object.keys(a.pos).map(Number).sort(function(x, y){ return x - y; });
      var first = nm.map[pos[0]];
      return {
        term_id: id,
        matched_variant: a.best,
        count: pos.length,
        first_position: (first == null ? pos[0] : first)
      };
    });
    // Plain codepoint compare, NOT localeCompare — locale must never change the output.
    list.sort(function(a, b){
      if(a.matched_variant !== b.matched_variant) return a.matched_variant < b.matched_variant ? -1 : 1;
      return a.term_id < b.term_id ? -1 : (a.term_id > b.term_id ? 1 : 0);
    });
    return list;
  }

  // The candidate block handed to Tier 1 — the model's entire permitted vocabulary.
  function _tsCandidateBlock(cands){
    var lines = (cands || []).map(function(c){
      return '- term_id: ' + c.term_id + ' | term: ' + _tsLabel(c.term_id)
           + ' | matched as "' + c.matched_variant + '" | occurrences: ' + c.count;
    });
    return '=== CANDIDATE TERMS (deterministic code scan — the ONLY terms you may return) ===\n'
         + (lines.length ? lines.join('\n') : '(none found)')
         + '\n=== END CANDIDATE TERMS ===';
  }

  // CODE GATE: drop anything the model returned that is not in the candidate list.
  function _tsFilterModelTerms(raw, cands){
    var byId = {}, byVariant = {};
    (cands || []).forEach(function(c){ byId[c.term_id] = c; byVariant[c.matched_variant] = c; });
    var kept = [], dropped = [], seen = {};
    (raw || []).forEach(function(t){
      if(!t) return;
      var id = String(t.term_id || '').trim();
      var name = String(t.term || '').trim();
      var c = byId[id] || byVariant[_tsNorm(name)] || null;
      if(!c){   // the model may have echoed another surface form of a real candidate
        _tsVariants(name).some(function(v){ if(byVariant[v]){ c = byVariant[v]; return true; } return false; });
      }
      if(!c){ dropped.push(id || name || '(unnamed)'); return; }
      if(seen[c.term_id]) return;                      // model repeated a candidate
      seen[c.term_id] = 1;
      kept.push({ term_id: c.term_id, term: name || _tsLabel(c.term_id), why_flagged: String(t.why_flagged || '').trim() });
    });
    if(dropped.length){
      console.warn('Tier 1 — dropped ' + dropped.length + ' term(s) not in the code-scan candidate list:', dropped);
    }
    return { kept: kept.slice(0, 20), dropped: dropped };
  }

  // ══ TIERED LIVE-REVIEW PIPELINE — Tier 1 → Tier 2 → Tier 3 ═══════════════════════════
  //    Replaces the single-pass path on the RUN button. _liveExample() + _installLiveCase()
  //    are shared with the pipeline (schema + assembly); _buildLivePrompt / _runLiveReview
  //    stay intact but unreachable.

  // RECIPE MODULE — the single home for every tier's instruction text. Assembled at runtime
  // from fragments (never stored as one readable block). All tiers read from here.
  // ══ FIX-4 — FIXED RULE CHECKLIST ═══════════════════════════════════════════════════
  //    The rule list is built by CODE from the loaded clause-verified deep notes
  //    (standards_kb_fix4.json → D.kb entries whose key_clauses carry a rule_id).
  //    Selection is deterministic: a note is in scope when its topic words appear in the
  //    document text. No model decides which rules apply. Every rule keeps a stable id
  //    (e.g. "SS5-6/1/1"), its clause ref, and the verbatim standard quote behind it.
  var FIX4_MAX_RULES = 40;      // prompt-size cap; anything dropped is logged, never silent
  var _fix4Dropped   = 0;       // rules cut by the cap on the last build

  // Topic words per standard — matched against the document text to decide scope.
  var FIX4_TOPICS = {
    'SS3':  ['late payment','default','overdue','penalty','procrastinat','arrears','charity'],
    'SS5':  ['guarantee','kafalah','surety','letter of guarantee','indemnit','security deposit','hamish'],
    'SS8':  ['murabaha','murabahah','cost-plus','purchase orderer','mark-up','markup'],
    'SS9':  ['ijarah','lease','lessor','lessee','rental','ijara'],
    'SS10': ['salam'],
    'SS11': ['istisna','manufactur'],
    'SS12': ['musharak','partnership','sharikah','joint venture'],
    'SS13': ['mudarab','profit-sharing','profit sharing'],
    'SS23': ['wakala','wakalah','agency','agent'],
    'SS30': ['tawarruq','monetization','monetisation','commodity murabaha']
  };

  // Every rule the loaded notes define, flattened. Read-only; safe when the file is absent.
  function _fix4AllRules(){
    var out = [];
    (D.kb || []).forEach(function(note){
      if(!note || !Array.isArray(note.key_clauses)) return;
      var code = note.code || String(note.id || '').replace(/^KB-AAOIFI-/, '').replace(/^SS0*/, 'SS');
      note.key_clauses.forEach(function(kc){
        // The first FIX-4 note (SS 5) was written before rule_id existed — derive it from the
        // clause ref so those rules are not silently invisible to the checklist.
        if(!kc || !kc.quote || !kc.clause) return;
        var rid = kc.rule_id || (code + '-' + kc.clause);
        out.push({ rule_id: rid, code: code, clause: kc.clause, quote: kc.quote,
                   gloss: kc.gloss || '', standard: note.title || code });
      });
    });
    return out;
  }
  // The fixed list for THIS document: rules from standards whose topic words appear in the text.
  // FIX-5 — topic words: the 10 original standards above, plus every rule note that carries its own
  // `topics` list (standards_kb_fix5.json). A standard is in scope when one of its words is in the document.
  function _fix4Topics(){
    var t = {};
    Object.keys(FIX4_TOPICS).forEach(function(c){ t[c] = FIX4_TOPICS[c].slice(); });
    (D.kb || []).forEach(function(note){
      if(!note || !note.code || !Array.isArray(note.topics)) return;
      t[note.code] = (t[note.code] || []).concat(note.topics.map(function(w){ return String(w).toLowerCase(); }));
    });
    return t;
  }

  // FIX-3 (8 Nov 2026) — the live run uses what the user chose in SETTINGS:
  // jurisdiction chips (JURIS), standards ticked (VET.standards), tradition/school chips (VET.traditions).
  function _liveScope(){
    var ORDER = ['AAOIFI','IFSB','BNM','CBUAE','SAMA','SC'];
    var regs = {};
    ((D.tracker && D.tracker.rows) || []).forEach(function(r){ if(VET.standards.has(r.code) && r.regulator) regs[r.regulator] = 1; });
    var regList = ORDER.filter(function(x){ return regs[x]; }).concat(Object.keys(regs).filter(function(x){ return ORDER.indexOf(x) === -1; }));
    var juris = (typeof _traceJurisNames === 'function' ? _traceJurisNames() : '') || 'International (AAOIFI baseline)';
    var picks = Array.from(VET.traditions);
    var sects = picks.filter(function(t){ return SECTS.indexOf(t) !== -1; });
    var schools = picks.filter(function(t){ return SCHOOLS.indexOf(t) !== -1; });
    var moves = picks.filter(function(t){ return SECTS.indexOf(t) === -1 && SCHOOLS.indexOf(t) === -1; });
    var s = {
      frameworks:   regList.length ? regList.join(' + ') : 'no standards selected',
      jurisdiction: juris,
      tradition:    sects.length ? sects.join(', ') : 'unrestricted',
      school:       schools.length ? schools.join(', ') + (moves.length ? ' (also: ' + moves.join(', ') + ')' : '') : (moves.length ? moves.join(', ') : 'unrestricted'),
      standardsN:   VET.standards.size
    };
    s.lines = [
      'Scope: ' + s.frameworks + ' standards (' + s.standardsN + ' selected by the user) as adopted in: ' + s.jurisdiction + '.',
      'Tradition: ' + (sects.length ? sects.join(', ') : 'not restricted — where Sunni and Shia positions differ, say so') + '. '
        + 'School: ' + (schools.length ? schools.join(', ') : 'not restricted — where the schools differ, say so')
        + (moves.length ? '. Also consider: ' + moves.join(', ') : '') + '.',
      'You review from the perspective of the financing bank (the financier).'
    ];
    return s;
  }
  // A fixed rule is used only when the user has its standard ticked in SETTINGS.
  function _fix4UserAllows(code){
    var n = _cgNormCode(code);
    var ok = false;
    VET.standards.forEach(function(c){ if(!ok && _cgNormCode(c) === n) ok = true; });
    return ok;
  }

  function _fix4RulesFor(docText){
    var text = String(docText || '').toLowerCase();
    var all = _fix4AllRules();
    if(!all.length){ _fix4Dropped = 0; return []; }
    var inScope = {}, TOP = _fix4Topics();
    Object.keys(TOP).forEach(function(code){
      var hit = TOP[code].some(function(w){ return text.indexOf(w) !== -1; });
      if(hit) inScope[code] = 1;
    });
    var picked = all.filter(function(r){ return inScope[r.code] && _fix4UserAllows(r.code); });
    // Round-robin across the in-scope standards when capping, so a large standard cannot crowd
    // every other one out — a murabaha document must still get its late-payment rules tested.
    var byCode = {}, order = [];
    picked.forEach(function(r){
      if(!byCode[r.code]){ byCode[r.code] = []; order.push(r.code); }
      byCode[r.code].push(r);
    });
    var sel = [], i = 0;
    while(sel.length < FIX4_MAX_RULES){
      var added = false;
      for(var k = 0; k < order.length && sel.length < FIX4_MAX_RULES; k++){
        var list = byCode[order[k]];
        if(i < list.length){ sel.push(list[i]); added = true; }
      }
      if(!added) break;
      i++;
    }
    _fix4Dropped = Math.max(0, picked.length - sel.length);
    if(_fix4Dropped){
      console.warn('FIX-4 — ' + picked.length + ' rules in scope across ' + order.length
                 + ' standard(s), sending ' + sel.length + ' (round-robin); '
                 + _fix4Dropped + ' not tested this run (prompt-size cap).');
    }
    sel.sort(function(a, b){ return a.rule_id.localeCompare(b.rule_id, undefined, { numeric: true }); });
    return sel;
  }
  // FIX-2 (8 Nov 2026) — EVERY in-scope rule, no cap. The first Tier-3 call still carries the
  // first 40 (chosen by _fix4RulesFor); the rest are tested in extra rule-only rounds of 40.
  function _fix4AllInScope(docText){
    var text = String(docText || '').toLowerCase();
    var inScope = {}, TOP = _fix4Topics();
    Object.keys(TOP).forEach(function(code){
      if(TOP[code].some(function(w){ return text.indexOf(w) !== -1; })) inScope[code] = 1;
    });
    return _fix4AllRules().filter(function(r){ return inScope[r.code] && _fix4UserAllows(r.code); });
  }
  // The rules block appended to the Tier-3 prompt.
  function _fix4Block(rules){
    if(!rules.length) return '';
    var lines = rules.map(function(r){
      return '- rule_id: ' + r.rule_id + '\n  standard: ' + r.code + ' clause ' + r.clause
           + '\n  rule_text: ' + r.quote;
    });
    return '=== FIXED RULE CHECKLIST (test EVERY rule) ===\n'
         + 'For EVERY rule_id below return one verdict in rules_verdicts:\n'
         + '  COMPLIANT      — the rule is engaged by this document and the document satisfies it.\n'
         + '  NOT_APPLICABLE — the rule is not engaged: its subject does not arise in this document.\n'
         + '  NON_COMPLIANT  — the document breaches the rule. You MUST give document_quote, copied\n'
         + '                   character-for-character from the DOCUMENT/CLAUSES, showing the breach.\n'
         + '  UNCERTAIN      — the rule IS engaged but the document does not give you enough to decide.\n'
         + '                   Use this rather than guess.\n'
         + 'Return a verdict for every rule_id, and NEVER invent a rule_id that is not listed here.\n'
         + lines.join('\n') + '\n=== END RULE CHECKLIST ===';
  }
  // CODE GATE — the model never gets the last word on the checklist.
  //   * a verdict citing a rule_id not in the fixed list is DROPPED and logged
  //   * a rule the model skipped is filled in as UNCERTAIN by code
  //   * NON_COMPLIANT without a document quote is downgraded to UNCERTAIN (nothing to show a scholar)
  function _fix4Reconcile(rules, raw){
    var byId = {}; rules.forEach(function(r){ byId[r.rule_id] = r; });
    var seen = {}, dropped = [], out = [];
    (Array.isArray(raw) ? raw : []).forEach(function(v){
      var id = v && String(v.rule_id || '').trim();
      if(!id || !byId[id]){ dropped.push(id || '(no rule_id)'); return; }
      if(seen[id]) return;
      seen[id] = 1;
      var verdict = String((v.verdict || '')).toUpperCase().replace(/[^A-Z_]/g, '');
      if(['COMPLIANT','NON_COMPLIANT','UNCERTAIN','NOT_APPLICABLE'].indexOf(verdict) === -1) verdict = 'UNCERTAIN';
      var q = String(v.document_quote || '').trim();
      if(verdict === 'NON_COMPLIANT' && !q) verdict = 'UNCERTAIN';
      out.push({ rule_id: id, code: byId[id].code, clause: byId[id].clause, rule_text: byId[id].quote,
                 verdict: verdict, document_quote: q, note: String(v.note || '').trim() });
    });
    rules.forEach(function(r){
      if(seen[r.rule_id]) return;
      out.push({ rule_id: r.rule_id, code: r.code, clause: r.clause, rule_text: r.quote,
                 verdict: 'UNCERTAIN', document_quote: '', note: 'No verdict returned — filled in by code.' });
    });
    if(dropped.length) console.warn('FIX-4 rule gate — dropped ' + dropped.length
      + ' verdict(s) citing unknown rule id(s): ' + dropped.join(', '));
    var filled = out.length - (Array.isArray(raw) ? raw.length : 0) + dropped.length;
    if(filled > 0) console.warn('FIX-4 rule gate — ' + filled + ' rule(s) had no verdict; filled in as UNCERTAIN.');
    out.sort(function(a, b){ return a.rule_id.localeCompare(b.rule_id, undefined, { numeric: true }); });
    return { verdicts: out, dropped: dropped.length };
  }

  var _pipelineRecipe = (function(){
    // FIX-3 — scope read from SETTINGS at the moment each prompt is built (was fixed to UAE / Sunni / Maliki).
    function _scope(){ return _liveScope().lines; }
    var _jsonOnly = [
      'Respond with ONLY raw JSON. No markdown, no code fences, no commentary before or after.'
    ];
    var _t1Task = [
      'You are a Shari\'ah compliance analyst performing TIER 1 of a tiered review — a fast scan.',
      'A deterministic code scan has ALREADY identified every candidate term present in the DOCUMENT.',
      'That CANDIDATE TERMS list is authoritative and closed. Your ONLY job is to SELECT and RANK from it:',
      'keep the candidates that are materially relevant to Shari\'ah compliance in this DOCUMENT, most material first.',
      'You MUST NOT add, invent, rename, generalise, or infer any term that is not in the CANDIDATE TERMS list.',
      'Copy term_id exactly as given. Any term you return that is not in the list is discarded automatically by code.',
      'Return at most 20. If a candidate is not relevant here, simply omit it.'
    ];
    var _t1Shape = [
      'Return ONLY this JSON object (same keys):',
      '{ "terms": [ { "term_id": "T001", "term": "tawarruq", "why_flagged": "one line" } ] }'
    ];
    var _t2Task = [
      'You are a Shari\'ah compliance analyst performing TIER 2 of a tiered review — verbatim clause extraction.',
      'You are given the FLAGGED TERMS found in Tier 1 and the same DOCUMENT.',
      'For each flagged term, locate the clause(s) in the DOCUMENT where that term operates and return the clause text COPIED VERBATIM (character-for-character) from the DOCUMENT — never paraphrase, never summarise, never invent.',
      'Each quoted_text MUST be ONE CONTIGUOUS span of at most 60 words, copied character-for-character, with NO ellipses, no "...", and no summarising.',
      'If a clause is longer than 60 words, quote only its most operative 60-word span.',
      'Include a clause reference: the clause number or heading if the DOCUMENT has one, otherwise a short locator.',
      'Add one line on what the clause does.',
      'If a term has no real clause in the DOCUMENT, return that entry with "no_clause": true instead of inventing any text.',
      'Return at most 15 clause entries; prefer the highest-risk terms.'
    ];
    var _t2Shape = [
      'Return ONLY this JSON object (same keys):',
      '{ "clauses": [ { "term":"...", "clause_ref":"...", "quoted_text":"...", "function":"one line", "no_clause":false } ] }'
    ];
    // Amended brief for the automatic retry after a truncated (max_tokens) Tier-2 response — fewer, shorter quotes.
    var _t2Tight = [
      'TIGHTER BRIEF (the previous response was cut off — this overrides the count/length above):',
      '- Return AT MOST 10 clause entries.',
      '- Each quoted_text must be at most 40 words.'
    ];
    var _t3Task = [
      'You are a Shari\'ah compliance analyst performing TIER 3 of a tiered review — testing the extracted clauses against the standards.',
      'You are given the CLAUSES extracted and verbatim-checked in Tier 2.',
      'Report EVERY clause that carries a genuine Shari\'ah issue — one open item per issue. There is NO minimum and NO maximum: return as many open items as the document genuinely raises, and no more. Never pad the list to reach a count, and never drop a real issue to stay under one. If the document is fully compliant, an empty open_items array is a valid and correct answer.',
      'Prefer clauses whose quote was verbatim-confirmed; a clause flagged "unverified quote" may be used but is weaker evidence.'
    ];
    var _t3Rules = [
      'CRITICAL RULES:',
      '- EVERY open item MUST include from_document with quoted_text — the Tier-2 quoted_text of the clause it is about, copied EXACTLY — never rewrite, paraphrase, summarise, shorten, or add ellipses. An item without a clause quote is invalid and must not be returned.',
      '- If a clause carries no genuine issue, do not force an item for it.',
      '- Every principle.tag MUST be exactly "plausible".',
      '- Respond with ONLY raw JSON. No markdown, no code fences, no commentary before or after.',
      'Return ONLY the JSON object. Do not write any text before or after it. Do not use markdown code fences.',
      'The JSON MUST match EXACTLY this shape (same keys). open_items is an array holding ONE item per genuine issue found — however many that is — each shaped like the single example item shown:'
    ];
    // Amended brief for the automatic retry after a truncated (max_tokens) response — shorter prose,
    // and severity-ordered so a cut-off response still leads with the most serious issues.
    var _t3Tight = [
      'TIGHTER BRIEF (the previous response was too long and was cut off — this overrides the length guidance above):',
      '- Order the open items by severity, most severe FIRST, and include as many as fit within the response limit.',
      '- Do not invent or omit issues to hit a count; the ordering is what matters here.',
      '- principle.text must be at most 60 words.',
      '- issue_summary must be at most 60 words.'
    ];
    function _join(parts){ return parts.join('\n'); }
    function _doc(text){ return '=== DOCUMENT START ===\n' + String(text || '').slice(0, LIVE_MAX_CHARS) + '\n=== DOCUMENT END ==='; }
    function _terms(list){ return '=== FLAGGED TERMS (from Tier 1) ===\n' + list + '\n=== END TERMS ==='; }
    // Serialise the Tier-2 clauses (drop no_clause / empty) for the Tier-3 prompt, carrying the verbatim status.
    function _clauseBlock(clauses){
      var lines = (clauses || []).filter(function(c){ return !c.no_clause && c.quoted_text; }).map(function(c, i){
        return (i + 1) + '. term: ' + c.term
          + '\n   clause_ref: ' + (c.clause_ref || '(none)')
          + '\n   verbatim_status: ' + (c.unverified_quote ? 'UNVERIFIED — weaker evidence' : 'verbatim-confirmed')
          + '\n   function: ' + (c.function || '')
          + '\n   quoted_text: ' + c.quoted_text;
      });
      return '=== TIER-2 CLAUSES ===\n' + lines.join('\n') + '\n=== END CLAUSES ===';
    }
    return {
      // Tier 1 — select/rank from the deterministic code-scan candidate list (never free-form).
      tier1: function(text, cands){
        return _join([].concat(_t1Task, _scope(), _t1Shape, _jsonOnly))
             + '\n' + _tsCandidateBlock(cands) + '\n' + _doc(text);
      },
      // Tier 2 — verbatim clause extraction, chained on Tier 1's terms.
      // tight=true appends the amended brief used for the automatic retry after a truncated response.
      tier2: function(text, terms, tight){
        var listStr = (terms || []).map(function(t){ return '- ' + t.term + (t.why_flagged ? ' — ' + t.why_flagged : ''); }).join('\n');
        return _join([].concat(_t2Task, (tight ? _t2Tight : []), _scope(), _t2Shape, _jsonOnly)) + '\n' + _terms(listStr) + '\n' + _doc(text);
      },
      // Tier 3 — issue-finding against standards; open items must reuse Tier-2 quotes EXACTLY.
      // Uses _liveExample() so the JSON shape is byte-for-byte the existing live-report schema.
      // tight=true appends the amended brief used for the automatic retry after a truncated response.
      // fix4Rules (optional) appends the fixed rule checklist; empty list → prompt byte-identical to before.
      // FIX-2 — extra rule-only round: same clauses, same scope, a further batch of fixed rules.
      rulesOnly: function(clauses, rules){
        return _join([
          'You are a Shari\'ah compliance analyst performing an EXTRA ROUND of TIER 3 — rule checking only.',
          'You are given the CLAUSES extracted and verbatim-checked in Tier 2, and a further batch of fixed rules.',
          'Do NOT write open items. Return ONLY rules_verdicts, one verdict for every rule_id listed.',
          'Every document_quote MUST be copied character-for-character from the CLAUSES below.'
        ].concat(_scope())) + '\n' + _clauseBlock(clauses) + '\n' + _fix4Block(rules || []);
      },
      tier3: function(clauses, tight, fix4Rules){
        var base = _join([].concat(_t3Task, (tight ? _t3Tight : []), _scope(), _t3Rules)) + '\n' + JSON.stringify(_liveExample()) + '\n' + _clauseBlock(clauses);
        var rb = _fix4Block(fix4Rules || []);
        return rb ? (base + '\n' + rb) : base;
      }
    };
  })();

  // The scope in this instruction is always the one chosen in SETTINGS (_liveScope), never a fixed one.
  function _recipeSystem(){ return 'You are a Shari\'ah compliance analyst. NEVER INVENT: every quote must be copied character-for-character from the provided DOCUMENT; every claim must trace to the DOCUMENT, the provided clauses, or the named standards. If unsure, mark it uncertain rather than guess. ' + _liveScope().lines.join(' ') + ' Respond with ONLY raw JSON matching the requested shape.'; }

  // One browser-direct POST to the chosen provider (via _aiCall); resolves { status, j }. Rejects { reason } on network failure.
  function _pipeApiCall(key, model, promptText, maxTokens, tools, toolChoice){
    var system = tools
      ? _recipeSystem().replace('Respond with ONLY raw JSON matching the requested shape.', 'Return your answer through the provided tool, matching its schema exactly.')
      : _recipeSystem();
    return _aiCall(_apiProviderGet(), key, model, { system: system, user: promptText, maxTokens: maxTokens, tools: tools, toolChoice: toolChoice });
  }
  function _pipeReason(err){
    if(err && err.reason)  return String(err.reason).slice(0, 140);
    if(err && err.message) return String(err.message).slice(0, 140);
    return 'unknown error';
  }
  // Shared normalisation for the verbatim guard: straighten curly quotes/apostrophes, collapse all
  // whitespace/newlines to single spaces, trim. Case preserved.
  function _normText(s){
    s = String(s == null ? '' : s);
    s = s.replace(/[‘’‚‛′]/g, "'").replace(/[“”„‟″]/g, '"');
    return s.replace(/\s+/g, ' ').trim();
  }
  // Normalise a model-returned quote for comparison: shared normalisation, then strip any leading/trailing
  // ellipsis (… or "..") or quote marks the model may have added around the span.
  function _normQuote(s){
    return _normText(s).replace(/^(?:["'…\s]|\.{2,})+/, '').replace(/(?:["'…\s]|\.{2,})+$/, '').trim();
  }
  // Looser quote check (used only when the exact one fails): drop soft hyphens, join words split by a hyphen at a
  // line break, then compare letters and digits only. Shared by Tier 2 and the final check of the report.
  function _loosePrep(s){ return _normText(String(s || '').replace(/\u00AD/g, '').replace(/-[ \t]*\r?\n[ \t]*/g, '')); }
  function _looseStrip(s){ var out = '', map = []; for(var i = 0; i < s.length; i++){ var ch = s.charAt(i); if(/[\p{L}\p{N}]/u.test(ch)){ out += ch; map.push(i); } } return { s: out, map: map }; }
  // Final check: every quote on the finished report is compared again with the document. Sets unverified_quote.
  function _recheckQuotes(report){
    var text = (_liveDoc && _liveDoc.text) || ''; if(!text) return;
    var normDoc = _normText(text), loose = null;
    function found(q){
      var c = _normQuote(q); if(!c) return false;
      if(normDoc.indexOf(c) !== -1) return true;
      var l = _looseStrip(_loosePrep(q)).s; if(l.length < 20) return false;
      if(loose === null) loose = _looseStrip(_loosePrep(text)).s;
      return loose.indexOf(l) !== -1;
    }
    (report.open_items || []).forEach(function(it){ var fd = it.from_document; if(fd && fd.quoted_text) fd.unverified_quote = !found(fd.quoted_text); });
    (report.rules_verdicts || []).forEach(function(r){ if(r && r.document_quote) r.unverified_quote = !found(r.document_quote); });
    (report._manualRef || []).forEach(function(m){ if(m && m.quoted_text) m.unverified_quote = !found(m.quoted_text); });
  }
  function _unvTag(flag, long){
    return flag ? '<div class="fin-unv-quote">unverified quote' + (long ? ' — these exact words were not found in the document' : '') + '</div>' : '';
  }
  // Tier-1 UI line for the deterministic pre-scan. States what CODE found, not what the AI chose.
  function _tsScanCount(pipe){
    var n = (pipe && pipe.scan && pipe.scan.candidates || []).length;
    return n + ' candidate term' + (n === 1 ? '' : 's') + ' found by code scan';
  }
  // Progress strip — one segment per tier. Amber while running, green ✓ on complete, red + plain reason on failure.
  function _pipeStripHtml(pipe){
    if(!pipe) return '';
    var segs = [];
    function fail(n, reason){ return '<span class="fin-pipe-seg red">TIER ' + n + ' failed — ' + _esc(reason) + '. Saved demo cases are unaffected.</span>'; }
    // TIER 1
    if(pipe.error && pipe.errorTier === 1){
      segs.push(fail(1, pipe.error));
    } else if(pipe.tier1){
      var n1 = (pipe.tier1.terms || []).length;
      segs.push('<span class="fin-pipe-seg green">TIER 1 &#10003; ' + n1 + ' term' + (n1 === 1 ? '' : 's')
              + '<span class="fin-pipe-scan"> · ' + _tsScanCount(pipe) + '</span></span>');
    } else {
      segs.push('<span class="fin-pipe-seg amber">TIER 1 — scanning terms…'
              + '<span class="fin-pipe-scan"> · ' + _tsScanCount(pipe) + '</span></span>');
    }
    // TIER 2 — shown once Tier 1 has completed (or Tier 2 itself failed).
    if(pipe.error && pipe.errorTier === 2){
      segs.push(fail(2, pipe.error));
    } else if(pipe.tier2){
      var n2 = (pipe.tier2.clauses || []).length, m2 = pipe.tier2.verbatim_ok || 0;
      segs.push('<span class="fin-pipe-seg green">TIER 2 &#10003; ' + n2 + ' clause' + (n2 === 1 ? '' : 's') + ' (' + m2 + ' verbatim-checked)</span>');
    } else if(pipe.tier2Notice && pipe.tier1 && !pipe.error){
      segs.push('<span class="fin-pipe-seg amber">' + _esc(pipe.tier2Notice) + '</span>');   // transient truncation/retry notice
    } else if(pipe.tier1 && !pipe.error){
      segs.push('<span class="fin-pipe-seg amber">TIER 2 — reading clauses…</span>');
    }
    // TIER 3 — shown once Tier 2 has completed (or Tier 3 itself failed).
    if(pipe.error && pipe.errorTier === 3){
      segs.push(fail(3, pipe.error));
    } else if(pipe.tier3){
      segs.push('<span class="fin-pipe-seg green">TIER 3 &#10003; — report ready</span>');
    } else if(pipe.tier3Notice && pipe.tier2 && !pipe.error){
      segs.push('<span class="fin-pipe-seg red">' + _esc(pipe.tier3Notice) + '</span>');   // transient truncation/retry notice
    } else if(pipe.tier2 && !pipe.error){
      segs.push('<span class="fin-pipe-seg amber">TIER 3 — testing against standards…</span>');
    }
    return segs.join('<span class="fin-pipe-sep"> · </span>');
  }
  // Under-strip block — Tier-1 term chips, then (after Tier 2) the compact clause list + Tier-3 note.
  function _pipeExtraHtml(pipe){
    if(!pipe || pipe.error || !pipe.tier1) return '';
    var h = '';
    // Tier-1 term chips.
    var terms = pipe.tier1.terms || [];
    if(terms.length){
      h += '<div class="fin-pipe-chips"><span class="fin-pipe-chips-lbl">terms found:</span> '
         + terms.map(function(t){ return '<span class="fin-pipe-chip"' + (t.why_flagged ? ' title="' + _esc(t.why_flagged) + '"' : '') + '>' + _esc(t.term) + '</span>'; }).join(' ')
         + '</div>';
    } else {
      h += '<div class="fin-pipe-chips fin-pipe-none">No Islamic-finance terms were flagged in this document.</div>';
    }
    // Tier-2 clause list (compact) + stop note.
    if(pipe.tier2){
      var clauses = pipe.tier2.clauses || [];
      if(clauses.length){
        h += '<div class="fin-pipe-clauses"><div class="fin-pipe-clauses-lbl">clauses extracted:</div>';
        clauses.forEach(function(c){
          var ref = c.clause_ref ? _esc(c.clause_ref) : '—';
          h += '<div class="fin-pipe-clause">'
             + '<span class="fin-pipe-clause-term">' + _esc(c.term) + '</span>'
             + '<span class="fin-pipe-clause-ref">' + ref + '</span>';
          if(c.no_clause){
            h += '<span class="fin-pipe-clause-none">no clause found</span>';
          } else {
            h += '<span class="fin-pipe-clause-quote"' + (c.quoted_text ? ' title="' + _esc(c.quoted_text) + '"' : '') + '>&ldquo;' + _esc(_clip(c.quoted_text, 120)) + '&rdquo;</span>'
               + (c.unverified_quote
                    ? '<span class="fin-pipe-clause-flag">unverified quote</span>'
                    : '<span class="fin-pipe-clause-ok">&#10003; verbatim' + (c.loose_match ? ' (joined)' : '') + '</span>');
          }
          h += '</div>';
        });
        h += '</div>';
      } else {
        h += '<div class="fin-pipe-chips fin-pipe-none">No clauses were extracted.</div>';
      }
    }
    return h;
  }
  // Live-run timer — measured wall-clock time only. M:SS from whole seconds.
  function _fmtMSS(sec){ sec = Math.max(0, sec | 0); var s = sec % 60; return Math.floor(sec / 60) + ':' + (s < 10 ? '0' : '') + s; }
  function _runTimerSecs(p){ return Math.round(((p.endedAt || Date.now()) - p.startedAt) / 1000); }
  function _runTimerClass(p){ return 'fin-run-timer' + ((p && p.startedAt) ? (' ' + (p.timerState || 'running')) : ''); }
  function _runTimerText(p){ return (p && p.startedAt) ? ('⏱ ' + _fmtMSS(_runTimerSecs(p))) : ''; }
  // Paint the timer into its own span (never into #fin-live-status, which _pipePaint rewrites).
  function _runTimerPaint(){
    var el = document.getElementById('fin-run-timer'); if(!el) return;
    el.className = _runTimerClass(_pipe); el.textContent = _runTimerText(_pipe);
  }
  function _runTimerStop(state){
    if(_runTick){ clearInterval(_runTick); _runTick = null; }
    if(_pipe && _pipe.startedAt && (!_pipe.timerState || _pipe.timerState === 'running')){
      _pipe.endedAt = Date.now(); _pipe.timerState = state;
    }
    _runTimerPaint();
  }
  // Repaint strip + extra block from current _pipe state (during a run, between full _renderReport calls).
  function _pipePaint(){
    var statusEl = document.getElementById('fin-live-status');
    var extraEl  = document.getElementById('fin-pipe-extra');
    if(statusEl){ statusEl.className = 'fin-live-status'; statusEl.innerHTML = _pipeStripHtml(_pipe); }
    if(extraEl){ extraEl.innerHTML = _pipeExtraHtml(_pipe); }
  }
  // TIER 1 — scan the document for Islamic-finance terms. Stores terms + token usage on _pipe.
  function _pipeTier1(key, model){
    var cands = (_pipe && _pipe.scan && _pipe.scan.candidates) || [];
    var promptText = _pipelineRecipe.tier1((_liveDoc && _liveDoc.text) || '', cands);
    return _pipeApiCall(key, model, promptText, 2000).then(function(res){
      if(res.status !== 200){
        throw { reason: (res.j && res.j.error && res.j.error.message) ? res.j.error.message : ('HTTP ' + res.status) };
      }
      if(res.j && res.j.stop_reason === 'max_tokens'){ throw { reason: 'the term scan was truncated — try a shorter document' }; }
      var txt = '';
      try{ txt = (res.j.content || []).map(function(c){ return c.text || ''; }).join(''); }catch(e){ txt = ''; }
      var parsed = _parseLiveJson(txt);   // tolerant JSON extraction — same helper as the single-pass path
      if(!parsed || !Array.isArray(parsed.terms)){
        console.error('Tier 1 — raw AI response (could not be parsed as JSON):\n', txt);   // console only, never the UI
        throw { reason: 'the term-scan response could not be read' };
      }
      // CODE GATE — the model may only select from the pre-scan list; extras never reach Tier 2.
      var gated = _tsFilterModelTerms(parsed.terms, cands);
      _pipe.tier1 = { terms: gated.kept, dropped: gated.dropped };
      var u = (res.j && res.j.usage) || {};
      _pipe.usage.push({ tier: 'tier1', model: model, input_tokens: u.input_tokens || 0, output_tokens: u.output_tokens || 0 });
      _pipePaint();
    }).catch(function(err){ throw { tier: 1, reason: _pipeReason(err) }; });
  }
  // TIER 2 — verbatim clause extraction, chained on Tier 1's terms. Stores clauses + usage on _pipe.
  function _pipeTier2(key, model, tight){
    var terms = (_pipe && _pipe.tier1 && _pipe.tier1.terms) || [];
    var promptText = _pipelineRecipe.tier2((_liveDoc && _liveDoc.text) || '', terms, !!tight);
    return _pipeApiCall(key, model, promptText, 50000).then(function(res){
      var stop   = res.j && res.j.stop_reason;
      var outTok = (res.j && res.j.usage && res.j.usage.output_tokens) || 0;
      console.info('Tier 2 attempt' + (tight ? ' (tight retry)' : '') + ' — status: ' + res.status + ', stop_reason: ' + stop + ', output_tokens: ' + outTok);   // diagnosable
      if(res.status !== 200){
        throw { reason: (res.j && res.j.error && res.j.error.message) ? res.j.error.message : ('HTTP ' + res.status) };
      }
      // Truncation → do NOT fail. First time: amber notice + one automatic retry with the tighter brief.
      if(stop === 'max_tokens'){
        if(!tight){
          if(_pipe) _pipe.tier2Notice = 'TIER 2 — response cut off, retrying with a tighter brief…';
          _pipePaint();
          return _pipeTier2(key, model, true);
        }
        throw { reason: 'the clause pass was truncated even after the tighter retry — try a shorter document' };
      }
      if(_pipe) _pipe.tier2Notice = null;   // full response arrived — clear any retry notice
      var txt = '';
      try{ txt = (res.j.content || []).map(function(c){ return c.text || ''; }).join(''); }catch(e){ txt = ''; }
      var parsed = _parseLiveJson(txt);   // tolerant JSON extraction — same helper as the other passes
      if(!parsed || !Array.isArray(parsed.clauses)){
        console.error('Tier 2 — raw AI response (could not be parsed as JSON):\n', txt);   // console only, never the UI
        throw { reason: 'the clause response could not be read' };
      }
      var normDoc = _normText((_liveDoc && _liveDoc.text) || '');
      // Second, looser pass (only when the verbatim pass fails): _loosePrep / _looseStrip above. `map` points back into
      // the prepared document text so the console can show what was matched.
      var _looseDocText = null, _looseDoc = null;
      var _looseFind = function(rawQuote){
        var q = _looseStrip(_loosePrep(rawQuote)).s;
        if(q.length < 20) return null;
        if(!_looseDoc){ _looseDocText = _loosePrep((_liveDoc && _liveDoc.text) || ''); _looseDoc = _looseStrip(_looseDocText); }
        var at = _looseDoc.s.indexOf(q);
        if(at === -1) return null;
        return _looseDocText.slice(_looseDoc.map[at], _looseDoc.map[at + q.length - 1] + 1);
      };
      var clauses = parsed.clauses
        .filter(function(c){ return c && (String(c.term || '').trim() || String(c.quoted_text || '').trim()); })
        .slice(0, 15)
        .map(function(c){
          var cleanQuote = _normQuote(c.quoted_text || '');   // straighten quotes, collapse whitespace, strip stray ellipsis/quote marks
          var noClause    = (c.no_clause === true) || !cleanQuote;
          // VERBATIM GUARD — code-side, not trust: the cleaned quote must actually appear in the document.
          var verified = (!noClause && cleanQuote) ? (normDoc.indexOf(cleanQuote) !== -1) : false;
          var loose = false;
          if(!verified && !noClause && cleanQuote){
            var hit = _looseFind(c.quoted_text);
            if(hit != null){
              verified = true; loose = true;
              console.info('Tier 2 loose match — quote: "' + cleanQuote.slice(0, 120) + '" · document: "' + _normText(hit).slice(0, 120) + '"');
            }
          }
          var out = {
            term: String(c.term || '').trim(),
            clause_ref: String(c.clause_ref || '').trim(),
            quoted_text: cleanQuote,
            function: String(c.function || '').trim(),
            no_clause: noClause,
            unverified_quote: (!noClause && cleanQuote) ? !verified : false
          };
          if(loose) out.loose_match = true;
          return out;
        });
      var verbatimN = clauses.filter(function(c){ return !c.no_clause && c.quoted_text && !c.unverified_quote; }).length;
      _pipe.tier2 = { clauses: clauses, verbatim_ok: verbatimN };
      var u = (res.j && res.j.usage) || {};
      _pipe.usage.push({ tier: 'tier2', model: model, input_tokens: u.input_tokens || 0, output_tokens: u.output_tokens || 0 });
      _pipePaint();
    }).catch(function(err){ throw { tier: 2, reason: _pipeReason(err) }; });
  }
  // Guarantee quote fidelity: overwrite each open item's from_document.quoted_text with the matching
  // Tier-2 verbatim text (matched by clause_ref first, then by quote containment). Tier-2 text always wins.
  function _t3EnforceQuotes(report, clauses){
    var items = (report && Array.isArray(report.open_items)) ? report.open_items : [];
    var pool  = (clauses || []).filter(function(c){ return !c.no_clause && c.quoted_text; });
    if(!pool.length) return;
    items.forEach(function(it){
      if(!it || !it.from_document) return;
      var fd = it.from_document;
      var ref = _normText(fd.clause_ref || '');
      var q   = _normQuote(fd.quoted_text || '');
      var match = null;
      var byRef = ref ? pool.filter(function(c){ return _normText(c.clause_ref) === ref; }) : [];
      if(byRef.length === 1){ match = byRef[0]; }
      else if(byRef.length > 1){ match = byRef.filter(function(c){ return _normQuote(c.quoted_text) === q; })[0] || byRef[0]; }
      if(!match && q){
        match = pool.filter(function(c){ var cq = _normQuote(c.quoted_text); return cq === q || cq.indexOf(q) !== -1 || q.indexOf(cq) !== -1; })[0];
      }
      if(match){
        fd.quoted_text = match.quoted_text;                                  // fidelity — Tier-2 verbatim wins
        if(!String(fd.clause_ref || '').trim() && match.clause_ref) fd.clause_ref = match.clause_ref;
      }
    });
  }

  // ══ FIX-3 — CITATION GROUNDING GUARD ═══════════════════════════════════════════════
  //    A CODE check that runs AFTER Tier 3 has been parsed and BEFORE the case is installed,
  //    so nothing unverified can reach the render or the archive. It is a post-check only:
  //    it never edits an item, never rewrites a citation, and never touches the prompts,
  //    the tiers, or any scoring. An item either survives untouched or is dropped whole.
  //      PASS — cites at least one standard code that EXISTS in the loaded standards, and
  //             every long quoted span it attributes to a standard is found in the loaded
  //             standard content (whitespace/case normalised).
  //      FAIL — no standard citation at all; or every cited code is unknown to the loaded
  //             standards; or a quoted span appears nowhere in the loaded standard content.
  //    Zero failures → the surviving list is the parsed list, unchanged.
  var _cgCorpus = null;   // built once per session from the loaded standards; null until first use

  // Normalise a code for matching: upper-case, drop everything that is not A–Z/0–9 ("SS 27" → "SS27").
  function _cgNormCode(s){ return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  // Normalise prose for containment testing: shared quote/whitespace normalisation, then lower-case
  // and reduce every run of non-alphanumerics to ONE space, so punctuation can never decide a match.
  function _cgNormProse(s){ return _normText(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); }
  // Walk any nested note value and collect its strings — deep notes hold arrays of prose.
  function _cgCollect(v, out){
    if(v == null) return;
    if(typeof v === 'string'){ out.push(v); return; }
    if(Array.isArray(v)){ v.forEach(function(x){ _cgCollect(x, out); }); return; }
    if(typeof v === 'object'){ Object.keys(v).forEach(function(k){ _cgCollect(v[k], out); }); }
  }
  // Index of what is ACTUALLY loaded: every tracker standard code, the normalised content of every
  // deep note matched to its code, and one all-notes corpus for the "appears nowhere" test.
  function _cgBuildCorpus(){
    if(_cgCorpus) return _cgCorpus;
    var codes = {}, content = {}, allParts = [];
    Object.keys(_idx.standard || {}).forEach(function(code){
      var norm = _cgNormCode(code);
      if(!norm) return;
      codes[norm] = code;
      var r = _idx.standard[code] || {};
      content[norm] = _cgNormProse(r.title || '');   // title always available; note text appended below
    });
    (D.kb || []).forEach(function(note){
      if(!note) return;
      var parts = []; _cgCollect(note, parts);
      var text = _cgNormProse(parts.join(' '));
      if(text) allParts.push(text);
      // Tie the note to its code: note ids read KB-GS1 / KB-AAOIFI-SS36 / KB-IFSB-28, so a note
      // belongs to a code when its normalised id ENDS WITH the normalised code on a non-digit boundary.
      var idNorm = _cgNormCode(note.id || '');
      if(!idNorm) return;
      Object.keys(codes).forEach(function(norm){
        if(idNorm.length < norm.length || idNorm.slice(-norm.length) !== norm) return;
        var prev = idNorm.charAt(idNorm.length - norm.length - 1);
        if(prev && /[0-9]/.test(prev)) return;      // "SS5" must not claim the note for "SS35"
        content[norm] = ((content[norm] || '') + ' ' + text).trim();
      });
    });
    _cgCorpus = { codes: codes, content: content, all: allParts.join(' ') };
    return _cgCorpus;
  }
  // Every standard code an item cites: the affected_standards codes plus any code written into the
  // principle's own clause_ref / text (the saved reports cite there too, e.g. "SS 27 (Indices…)").
  // One pattern for every written form: "AAOIFI SS 8 2/2/8", "SS-8", "ss8 clause 3/1" → "SS 8" (clause suffix dropped);
  // "IFSB-28" → "IFSB 28"; "SG Std" stays "SG Std". A bare "SG" / "CBUAE-SG" maps through _STD_ALIAS.
  var _CG_CODE_RE = /\b(?:(AAOIFI|CBUAE|IFSB)\s*)?(SS|FAS|GS|SOAA|IFSB|SG)\s*[-–]?\s*(Std|\d+)/gi;
  function _cgCodesIn(s){
    s = _normText(s || ''); if(!s) return [];
    if(/^(?:CBUAE\s*[-–]?\s*)?SG$/i.test(s)) return [_stdCode('CBUAE-SG')];
    var out = [], m; _CG_CODE_RE.lastIndex = 0;
    while((m = _CG_CODE_RE.exec(s))){ out.push(m[2].toUpperCase() + ' ' + (/^std$/i.test(m[3]) ? 'Std' : m[3])); }
    return out;
  }
  function _cgItemCodes(it){
    var out = [], seen = {};
    function add(c){
      var code = _normText(c || '');
      if(!code) return;
      var norm = _cgNormCode(code);
      if(!norm || seen[norm]) return;
      seen[norm] = 1; out.push(code);
    }
    // affected_standards entries: an object (code || standard || id) or a plain string
    ((it && it.affected_standards) || []).forEach(function(a){
      if(!a) return;
      var raw = (typeof a === 'string') ? a : (a.code || a.standard || a.id || '');
      _cgCodesIn(raw).forEach(add);
    });
    var p = (it && it.principle) || {};
    [p.clause_ref, p.text, it && it.issue_summary].forEach(function(s){ _cgCodesIn(s).forEach(add); });
    return out;
  }
  // Quoted spans the item attributes to a standard: straight/smart double-quoted runs inside
  // principle.text. Short spans (< 6 words) are ordinary terminology ("gharar", "riba") rather than
  // a quotation of standard text, so only longer spans are treated as quoted standard text.
  function _cgItemQuotes(it){
    var p = (it && it.principle) || {};
    var src = _normText(p.text || '');
    var out = [];
    (src.match(/"[^"]{12,}"/g) || []).forEach(function(q){
      var span = _cgNormProse(q);
      if(span && span.split(' ').length >= 6) out.push({ raw: q, norm: span });
    });
    return out;
  }
  // The guard itself. Returns { kept: [...], dropped: [{ item, title, reason }] } and mutates nothing.
  function _cgGuard(items){
    var C = _cgBuildCorpus();
    var kept = [], dropped = [];
    // Diagnostics (console only): what the guard compares against, and what each item cites.
    console.info('FIX-3 diagnostics — ' + Object.keys(C.codes).length + ' loaded standard codes; first 20 of _idx.standard:',
                 Object.keys(_idx.standard || {}).slice(0, 20));
    (items || []).forEach(function(it){
      var cited = _cgItemCodes(it);
      var title = _normText((it && it.title) || '(untitled finding)');
      var rawAS = ''; try{ rawAS = JSON.stringify(it && it.affected_standards); }catch(e){ rawAS = String(it && it.affected_standards); }
      console.info('FIX-3 item "' + title + '" · affected_standards = ' + rawAS + ' · codes: ' +
                   (cited.length ? cited.map(function(c){ return c + ' ' + (C.codes[_cgNormCode(c)] ? 'KNOWN' : 'UNKNOWN'); }).join(', ') : '(none)'));
      if(!cited.length){ dropped.push({ item: it, title: title, reason: 'no standard citation at all' }); return; }
      var known = cited.filter(function(c){ return !!C.codes[_cgNormCode(c)]; });
      if(!known.length){
        dropped.push({ item: it, title: title, reason: 'cited standard not in the loaded standards: ' + cited.join(', ') });
        return;
      }
      // Quoted standard text must be findable — first in the cited standards' own loaded content,
      // then anywhere in the loaded standards. Only text found NOWHERE fails the item.
      var citedText = known.map(function(c){ return C.content[_cgNormCode(c)] || ''; }).join(' ');
      var bad = null;
      _cgItemQuotes(it).forEach(function(q){
        if(bad) return;
        if(citedText.indexOf(q.norm) !== -1) return;
        if(C.all.indexOf(q.norm) !== -1) return;
        bad = q.raw;
      });
      if(bad){
        dropped.push({ item: it, title: title, reason: 'quoted standard text found nowhere in the loaded standards: ' + bad });
        return;
      }
      kept.push(it);
    });
    return { kept: kept, dropped: dropped };
  }
  // Never silent: every dropped finding is named in the console with the citation that failed.
  function _cgReport(res){
    (res.dropped || []).forEach(function(d){
      console.warn('FIX-3 citation grounding — DROPPED "' + d.title + '" — ' + d.reason);
    });
    if(res.dropped && res.dropped.length){
      console.warn('FIX-3 citation grounding — ' + res.dropped.length + ' of ' + (res.kept.length + res.dropped.length)
                 + ' finding(s) dropped before render/archive; ' + res.kept.length + ' kept.');
    }
  }
  // TIER 3 — test the Tier-2 clauses against the standards → the live-report schema, then install the case.
  // Shrink the Tier-2 clause pool for Tier 3: all verbatim-confirmed clauses + at most 3 flagged unverified ones.
  function _t3SendClauses(){
    var full = (_pipe && _pipe.tier2 && _pipe.tier2.clauses) || [];
    var usable = full.filter(function(c){ return !c.no_clause && c.quoted_text; });
    var confirmed  = usable.filter(function(c){ return !c.unverified_quote; });
    var unverified = usable.filter(function(c){ return c.unverified_quote; }).slice(0, 3);
    return confirmed.concat(unverified);
  }
  // FIX-2 — run the remaining in-scope rules in rounds of FIX4_MAX_RULES. Each round retries
  // up to 2 more times. Resolves { raw: [verdicts...], untested: [rules whose round failed] }.
  // A failed round never stops the report; its rules are counted as NOT tested, never guessed.
  function _fix4ExtraRounds(key, model, clauses, rest){
    var raw = [], untested = [], batches = [];
    for(var i = 0; i < rest.length; i += FIX4_MAX_RULES) batches.push(rest.slice(i, i + FIX4_MAX_RULES));
    var tool = [{ name:'emit_rule_verdicts', description:'Return the rule verdicts as structured JSON.', input_schema:{ type:'object', properties:{
      rules_verdicts:{ type:'array', minItems:0, items:{ type:'object', properties:{
        rule_id:{ type:'string' },
        verdict:{ type:'string', enum:['COMPLIANT','NON_COMPLIANT','UNCERTAIN','NOT_APPLICABLE'] },
        document_quote:{ type:'string' },
        note:{ type:'string' }
      }, required:['rule_id','verdict'] } }
    }, required:['rules_verdicts'] } }];
    function oneRound(b, attempt){
      if(_pipe && attempt > 1){ _pipe.tier3Notice = 'TIER 3 — retrying a rule round (attempt ' + attempt + ' of 3)…'; _pipePaint(); }
      var prompt = _pipelineRecipe.rulesOnly(clauses, batches[b]);
      return _pipeApiCall(key, model, prompt, 16000, tool, { type:'tool', name:'emit_rule_verdicts' }).then(function(res){
        if(res.status !== 200 || (res.j && res.j.stop_reason === 'max_tokens')) throw { reason: 'round failed' };
        var out = null;
        try{ var tu = (res.j.content || []).filter(function(c){ return c && c.type === 'tool_use'; })[0]; if(tu) out = tu.input; }catch(e){}
        if(!out){ var txt = ''; try{ txt = (res.j.content || []).map(function(c){ return c.text || ''; }).join(''); }catch(e){} out = _parseTier3Json(txt); }
        if(!out || !Array.isArray(out.rules_verdicts)) throw { reason: 'unreadable round' };
        var u = (res.j && res.j.usage) || {};
        if(_pipe) _pipe.usage.push({ tier: 'tier3-rules', model: model, input_tokens: u.input_tokens || 0, output_tokens: u.output_tokens || 0 });
        raw = raw.concat(out.rules_verdicts);
      }).catch(function(err){
        if(err && err.reason === 'network blocked') throw err;
        if(attempt < 3) return oneRound(b, attempt + 1);
        console.warn('FIX-2 — rule round ' + (b + 2) + ' failed after 3 attempts; ' + batches[b].length + ' rule(s) NOT tested.');
        untested = untested.concat(batches[b]);
      });
    }
    // FIX-5 — up to 3 rounds run at the same time (each still retries on its own), so a document
    // that touches many standards does not wait for every round one after another.
    var next = 0, done = 0, PAR = 3;
    function worker(){
      if(next >= batches.length) return Promise.resolve();
      var b = next++;
      return oneRound(b, 1).then(function(){
        done++;
        if(_pipe){ _pipe.tier3Notice = 'TIER 3 — checking more rules: ' + done + ' of ' + batches.length + ' extra rounds done…'; _pipePaint(); }
        return worker();
      });
    }
    var workers = [];
    for(var w = 0; w < Math.min(PAR, batches.length); w++) workers.push(worker());
    return Promise.all(workers).then(function(){ if(_pipe) _pipe.tier3Notice = null; return { raw: raw, untested: untested }; });
  }

  function _pipeTier3(key, model, tight, attempt){
    attempt = attempt || 1;                             // demo-proofing: up to 3 automatic attempts before failing
    var sendClauses = _t3SendClauses();                 // fewer, better-grounded clauses (item 2)
    var fullPool    = (_pipe && _pipe.tier2 && _pipe.tier2.clauses) || [];   // match quotes against the whole pool
    // FIX-4 — the fixed rule list is chosen by CODE from the loaded clause-verified notes.
    // No rules in scope → rulesFor is empty, the prompt and the tool schema stay exactly as before.
    var fix4Rules   = _fix4RulesFor((_liveDoc && _liveDoc.text) || '');
    var promptText  = _pipelineRecipe.tier3(sendClauses, !!tight, fix4Rules);
    if(fix4Rules.length) console.info('FIX-4 — ' + fix4Rules.length + ' fixed rule(s) sent for verdict.');
    // One retry path for every recoverable Tier-3 outcome (empty items / unreadable response):
    // silently re-ask with the tighter brief instead of failing the whole run.
    function _t3RetryOrFail(msg){
      if(attempt < 3){
        if(_pipe) _pipe.tier3Notice = 'TIER 3 — ' + msg + ' Retrying automatically (attempt ' + (attempt + 1) + ' of 3)…';
        _pipePaint();
        return _pipeTier3(key, model, true, attempt + 1);
      }
      throw { reason: msg + ' (3 attempts made). Run again or pick a saved case' };
    }
    var _t3Tool = [{ name:'emit_review', description:'Return the Tier-3 Shari\'ah review as structured JSON.', input_schema:{ type:'object', properties:{ report_id:{type:'string'}, case:{type:'string'}, provenance_statement:{type:'string'}, open_items:{ type:'array', minItems:0, items:{ type:'object', properties:{
      // Full open-item shape (same keys as _liveExample). A forced tool call returns only what the schema lists,
      // so title / severity / affected_standards / principle must be here or FIX-3 drops every finding as uncited.
      id:{type:'string'}, severity:{ type:'string', enum:['high','medium','low'] }, title:{type:'string'},
      from_document:{ type:'object', properties:{ case:{type:'string'}, clause_ref:{type:'string'}, quoted_text:{type:'string'} }, required:['quoted_text'] },
      affected_standards:{ type:'array', items:{ type:'object', properties:{ code:{type:'string'}, name:{type:'string'}, status:{type:'string'} }, required:['code'] } },
      principle:{ type:'object', properties:{ text:{type:'string'}, clause_ref:{type:'string'}, tag:{type:'string'} } },
      issue_summary:{type:'string'}
    }, required:['from_document','title','severity','affected_standards','principle'] } } }, required:['open_items'] } }];
    // FIX-4 — rules_verdicts is added to the schema ONLY when rules are in scope, so a run with no
    // rules sends byte-identical tool JSON to before.
    if(fix4Rules.length){
      _t3Tool[0].input_schema.properties.rules_verdicts = { type:'array', minItems:0, items:{ type:'object', properties:{
        rule_id:{ type:'string' },
        verdict:{ type:'string', enum:['COMPLIANT','NON_COMPLIANT','UNCERTAIN','NOT_APPLICABLE'] },
        document_quote:{ type:'string' },
        note:{ type:'string' }
      }, required:['rule_id','verdict'] } };
      _t3Tool[0].input_schema.required = ['open_items','rules_verdicts'];
    }
    return _pipeApiCall(key, model, promptText, 50000, _t3Tool, { type:'tool', name:'emit_review' }).then(function(res){
      var stop   = res.j && res.j.stop_reason;
      var outTok = (res.j && res.j.usage && res.j.usage.output_tokens) || 0;
      console.info('Tier 3 attempt' + (tight ? ' (tight retry)' : '') + ' — status: ' + res.status + ', stop_reason: ' + stop + ', output_tokens: ' + outTok);   // diagnosable (item 4)
      if(res.status !== 200){
        throw { reason: (res.j && res.j.error && res.j.error.message) ? res.j.error.message : ('HTTP ' + res.status) };
      }
      // Truncation → do NOT parse. First time: transient red notice + one automatic retry with the tighter brief.
      if(stop === 'max_tokens'){
        return _t3RetryOrFail('response too long and was cut off.');
      }
      if(_pipe) _pipe.tier3Notice = null;   // full response arrived — clear any retry notice
      var report = null;
      try{ var tu = (res.j.content || []).filter(function(c){ return c && c.type === 'tool_use'; })[0]; if(tu) report = tu.input; }catch(e){}
      if(!report || typeof report !== 'object'){
        var txt = ''; try{ txt = (res.j.content || []).map(function(c){ return c.text || ''; }).join(''); }catch(e){ txt = ''; }
        report = _parseTier3Json(txt);
      }
      if(!report || typeof report !== 'object'){
        console.error('Tier 3 — could not read the AI response. Raw:', res.j);
        return _t3RetryOrFail('could not read the AI response.');
      }
      // Raw Tier-3 items, as the model returned them, kept for diagnosis before any filter or guard runs.
      var _t3Raw = []; try{ _t3Raw = JSON.parse(JSON.stringify(Array.isArray(report.open_items) ? report.open_items : [])); }catch(e){ _t3Raw = []; }
      if(_pipe) _pipe.tier3 = { rawItems: _t3Raw };
      _t3EnforceQuotes(report, fullPool);   // overwrite each quote with the Tier-2 verbatim text
      var rawItems = Array.isArray(report.open_items) ? report.open_items : [];
      var items = rawItems.filter(function(it){ return it && it.from_document && String(it.from_document.quoted_text || '').trim(); });
      // Zero items is now a VALID result — a fully compliant document, matching the Tier-3 brief.
      // But if the model DID return items and none survived the quote check, that is still a real
      // failure (invented or unquotable clauses) and must retry exactly as before.
      if(rawItems.length && !items.length){ return _t3RetryOrFail('no quotable open items were returned.'); }
      report.open_items = items;   // keep only quote-backed items — drop any stragglers without a clause quote
      // FIX-3 — citation grounding guard. Runs on the parsed Tier-3 result, before _installLiveCase
      // (the only path to the render and the archive). Zero failures → open_items is untouched.
      var _cgRes = _cgGuard(report.open_items);
      _cgReport(_cgRes);
      report.open_items      = _cgRes.kept;
      report._citationDropped = _cgRes.dropped.length;
      // Dropped findings stay visible: listed under the open items as NEEDS MANUAL REFERENCE (no determination box).
      report._manualRef = _cgRes.dropped.map(function(d){
        var fd = (d.item && d.item.from_document) || {};
        return { title: d.title, quoted_text: fd.quoted_text || '', clause_ref: fd.clause_ref || '', cited: _cgItemCodes(d.item), reason: d.reason };
      });
      // FIX-4 — reconcile the rule verdicts against the fixed list built in code. Unknown rule ids
      // are dropped, skipped rules are filled in as UNCERTAIN. No rules in scope → nothing attached
      // and the report object is exactly what it was before FIX-4.
      var u = (res.j && res.j.usage) || {};
      _pipe.usage.push({ tier: 'tier3', model: model, input_tokens: u.input_tokens || 0, output_tokens: u.output_tokens || 0 });
      // FIX-2 — no more 40-rule cap: every in-scope rule beyond the first 40 is tested in extra rounds.
      var _firstIds = {}; fix4Rules.forEach(function(r){ _firstIds[r.rule_id] = 1; });
      var _rest = fix4Rules.length ? _fix4AllInScope((_liveDoc && _liveDoc.text) || '').filter(function(r){ return !_firstIds[r.rule_id]; }) : [];
      var _extra = _rest.length ? _fix4ExtraRounds(key, model, sendClauses, _rest) : Promise.resolve({ raw: [], untested: [] });
      return _extra.then(function(ex){
      if(fix4Rules.length){
        var _untestedIds = {}; ex.untested.forEach(function(r){ _untestedIds[r.rule_id] = 1; });
        var _tested = fix4Rules.concat(_rest.filter(function(r){ return !_untestedIds[r.rule_id]; }));
        var _rv = _fix4Reconcile(_tested, [].concat(report.rules_verdicts || [], ex.raw));
        report.rules_verdicts  = _rv.verdicts;
        report._rulesDropped   = _rv.dropped;
        report._rulesNotTested = ex.untested.length;
      } else {
        delete report.rules_verdicts;
      }
      _pipe.tier3 = { report: report, rawItems: _t3Raw };
      // Combined cost line — sum usage across all three tiers, carried into the live case + its archive.
      var totalIn = 0, totalOut = 0;
      _pipe.usage.forEach(function(x){ totalIn += x.input_tokens || 0; totalOut += x.output_tokens || 0; });
      report._liveModel = model;
      report._liveProvider = _apiProviderGet();
      report._liveUsage = { input_tokens: totalIn, output_tokens: totalOut };
      report._liveTiers = 3;
      report._scope = _liveScope();   // FIX-3 — what the run actually used, shown on the report
      return _t3Deliver(report, key, model);   // FIX-5 aware; with the flag off this installs immediately
      });   // FIX-2 — end of extra rule rounds
    }).catch(function(err){ throw { tier: 3, reason: _pipeReason(err) }; });
  }

  // ══ FIX-5 — CONSENSUS VOTING (BUILT, OFF BY DEFAULT) ═══════════════════════════════
  //    RELI_CONSENSUS === false (the default) → _t3Deliver installs the single Tier-3 report
  //    immediately, so behaviour, token cost and output are EXACTLY as before FIX-5.
  //    RELI_CONSENSUS === true  → Tier 3 runs 3 times and CODE keeps only what appears in at
  //    least 2 of the 3 runs: rule verdicts matched by rule_id, free-form findings matched with
  //    the existing quote-similarity matcher used by the reliability scorer. 3x the API cost —
  //    do not enable without deciding to pay for it.
  var RELI_CONSENSUS = false;
  var RELI_CONSENSUS_RUNS = 3;

  function _t3Deliver(report, key, model){
    if(!RELI_CONSENSUS){ _installLiveCase(report); return; }
    if(!_pipe._consensus) _pipe._consensus = [];
    _pipe._consensus.push(report);
    var done = _pipe._consensus.length;
    if(done < RELI_CONSENSUS_RUNS){
      if(_pipe) _pipe.tier3Notice = 'TIER 3 — consensus run ' + (done + 1) + ' of ' + RELI_CONSENSUS_RUNS + '…';
      _pipePaint();
      return _pipeTier3(key, model, false, 1);
    }
    if(_pipe) _pipe.tier3Notice = null;
    _installLiveCase(_t3Consensus(_pipe._consensus));
  }

  // Majority merge across the collected runs. Returns a report object shaped exactly like a
  // single-run report, so every downstream consumer (render, guard, archive) is unchanged.
  function _t3Consensus(runs){
    var need = Math.floor(runs.length / 2) + 1;          // 2 of 3
    var base = runs[0];
    // ── rule verdicts: same rule_id must carry the same verdict in >= need runs, else UNCERTAIN.
    var seenIds = {}, merged = [];
    runs.forEach(function(r){
      (r.rules_verdicts || []).forEach(function(v){ if(v && v.rule_id) seenIds[v.rule_id] = 1; });
    });
    Object.keys(seenIds).forEach(function(id){
      var votes = {}, sample = null;
      runs.forEach(function(r){
        var v = (r.rules_verdicts || []).filter(function(x){ return x && x.rule_id === id; })[0];
        if(!v) return;
        votes[v.verdict] = (votes[v.verdict] || 0) + 1;
        if(v.verdict === 'NON_COMPLIANT' && v.document_quote && !sample) sample = v;
        if(!sample) sample = v;
      });
      var win = null;
      Object.keys(votes).forEach(function(k){ if(votes[k] >= need && (!win || votes[k] > votes[win])) win = k; });
      var out = sample ? JSON.parse(JSON.stringify(sample)) : { rule_id: id };
      if(!win){ out.verdict = 'UNCERTAIN'; out.note = 'No 2-of-' + runs.length + ' agreement across consensus runs.'; }
      else out.verdict = win;
      merged.push(out);
    });
    merged.sort(function(a, b){ return String(a.rule_id).localeCompare(String(b.rule_id), undefined, { numeric: true }); });
    // ── free-form findings: keep an item only when >= need runs contain a matching finding.
    //    Matching reuses the reliability scorer's own quote/title similarity pair-scorer.
    var keep = [];
    (base.open_items || []).forEach(function(it, i){
      var a = _reliPrep(it, i), hits = 1;
      for(var r = 1; r < runs.length; r++){
        var other = (runs[r].open_items || []).map(_reliPrep);
        var found = other.some(function(b){ var s = _reliPairScore(a, b); return s && s.ok; });
        if(found) hits++;
      }
      if(hits >= need) keep.push(it);
    });
    var dropped = (base.open_items || []).length - keep.length;
    console.warn('FIX-5 consensus — ' + runs.length + ' runs; kept ' + keep.length + ' of '
               + (base.open_items || []).length + ' findings (' + dropped + ' without ' + need + '-of-'
               + runs.length + ' agreement); ' + merged.length + ' rule verdict(s) merged.');
    var out = base;
    out.open_items = keep;
    if(merged.length) out.rules_verdicts = merged;
    out._consensusRuns = runs.length;
    out._consensusDropped = dropped;
    return out;
  }
  // RUN → tiered pipeline: Tier 1 → Tier 2 → Tier 3, then the assembled live case.
  function _runPipeline(){
    var key = _apiKeyGet();
    if(!key || !_liveDoc || !_liveDoc.text) return;
    var model = _apiModelGet();   // captured at request time so the cost line matches what was sent
    var btn = document.getElementById('fin-live-run');
    _pipe = { doc: _liveDoc, tier1: null, tier2: null, tier3: null, usage: [], error: null, errorTier: 0, tier2Notice: null, tier3Notice: null, scan: null };
    _pipe.startedAt = Date.now(); _pipe.timerState = 'running';
    if(_runTick) clearInterval(_runTick);
    _runTick = setInterval(_runTimerPaint, 1000);
    _runTimerPaint();
    // FIX-2 — deterministic code scan runs BEFORE any API call; it fixes the term universe.
    _pipe.scan = { candidates: _tsScanDocument(_liveDoc.text || '') };
    console.info('FIX-2 term pre-scan — ' + _pipe.scan.candidates.length + ' candidate term(s) found by code scan:',
                 _pipe.scan.candidates.map(function(c){ return c.term_id + ':' + c.matched_variant + '×' + c.count; }));
    if(btn) btn.disabled = true;
    _pipePaint();   // TIER 1 — scanning terms… (amber)
    _pipeTier1(key, model)
      .then(function(){ return _pipeTier2(key, model); })   // Tier 2 chains on Tier 1's terms
      .then(function(){ return _pipeTier3(key, model); })   // Tier 3 chains on Tier 2's clauses → installs the case
      .then(function(){ _runTimerStop('done'); if(btn) btn.disabled = false; })
      .catch(function(err){
        if(_pipe){ _pipe.error = _pipeReason(err); _pipe.errorTier = (err && err.tier) || 1; }
        _pipePaint();
        _runTimerStop('failed');
        if(btn) btn.disabled = false;
      });
  }

  function _renderReport(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var ql = (D.qlayer && D.qlayer.rows) || [];
    var c08 = (D.lineage_v4 || []).filter(function(r){ return r.contract === 'C08'; });   // v4/kafalah — has crosstag + hadith_meta
    function qword(id){ return ql.filter(function(w){ return w.id === id; })[0] || null; }
    function krow(id){ return c08.filter(function(r){ return r.id === id; })[0] || null; }
    function trow(code){ return _idx.standard[code] || null; }
    function kbn(id){ return _idx.kbnote[id] || null; }

    _repSel = null;   // fresh report → no open item drilled yet

    // Blank-start state: a live document is loaded but no live review has run and no case is chosen yet.
    var liveBlank = (_repFabIdx === null && _liveDoc && !_liveCase);
    // Default the selection to 10.50 when none is chosen yet — EXCEPT in the blank-start state.
    if(_repFabIdx === null && !liveBlank && (D.compliance_reports || []).length) _repFabIdx = 0;

    var h = '<div class="fin-report">';

    // Report actions — ONE flex row: SIGN OFF & ARCHIVE, EXPORT, PRINT. These used to be three
    // separately absolute-positioned elements pinned to the same corner, so adding EXPORT made them
    // land on top of each other. The row now lays them out with real spacing and wraps to a second
    // line when the sheet is narrow, instead of overlapping. All three are print-hidden as before.
    // Shown for every selected case (saved + live); hidden only in the blank-start state.
    // SIGN OFF stays disabled (with a grey hint) until name, stances and reasons are in (_signState).
    var _actH = '', _cselH = '';
    if(_repFabIdx !== null){
      var isLiveRep  = (_repFabIdx === 'live');
      var _signSt = _signState();
      _actH += '<div class="fin-rep-actions">';
      _actH += '<button type="button" id="fin-rep-archive" class="fin-rep-print"'
         + (_signSt.missing.length ? ' disabled' : '') + '>SIGN OFF &amp; ARCHIVE</button>';
      // FIX-6 — EXPORT: opens the report ALONE in a clean window and calls the print dialog,
      // so the user can "Save as PDF". Self-contained: no server, no library, no network.
      _actH += '<button type="button" id="fin-rep-export" class="fin-rep-print">EXPORT</button>';
      _actH += '<button type="button" id="fin-rep-print" class="fin-rep-print">PRINT</button>';
      // Hint / confirmation lines take their own full-width line beneath the buttons.
      if(!((_fabActiveReport() || {}).open_items || []).length)
        _actH += '<input type="text" class="fin-fab-name" data-rep-name placeholder="Scholar name" value="'+_esc((_schGet(SCH_REPORT) || {}).scholar_name || '')+'">';
      _actH += '<span class="fin-rep-signoff-hint"'+(_signSt.missing.length ? '' : ' style="display:none"')+'>'+_esc(_signHintText(_signSt))+'</span>';
      if(isLiveRep){
        _actH += '<span id="fin-rep-signedoff" class="fin-rep-signedoff" style="display:none">Signed off — stored in ARCHIVE</span>';
      } else {
        _actH += '<span id="fin-rep-archived" class="fin-rep-archived" style="display:none">Archived &#10003;</span>';
      }
      _actH += '</div>';
    }
    // Header row (CASE dropdown left, buttons right) is filled in at this spot once the dropdown is built below.
    // ZONE 1 — APP (header row, live strip, red banner, run summary); closed after the run summary below.
    h += '<section class="fin-zone fin-zone-app"><span class="fin-zone-tag">App</span>';
    h += '<!--fin-rep-head-->';

    var ac = _activeCase();
    // LIVE-REVIEW strip — shown whenever an extracted PDF is loaded; sits above the CASE dropdown.
    if(_liveDoc){
      var hasKey = !!_apiKeyGet();
      h += '<div class="fin-live-strip" id="fin-live-strip">'
         + '<span class="fin-live-doc">Live document loaded: <strong>'+_esc(_liveDoc.name)+'</strong></span>'
         + '<button type="button" id="fin-live-run" class="fin-live-run"'+(hasKey ? '' : ' disabled')+'>RUN LIVE REVIEW →</button>'
         + (hasKey ? '' : '<span class="fin-live-hint">Connect your API key in SETTINGS first</span>')
         + '<span class="fin-live-status" id="fin-live-status">'+_pipeStripHtml(_pipe)+'</span>'
         + '<span id="fin-run-timer" class="'+_runTimerClass(_pipe)+'">'+_esc(_runTimerText(_pipe))+'</span>'
         + (_repFabIdx === 'live' ? '' : _longDocNote((_liveDoc.text || '').length))
         + '</div>';
      // Tiered-pipeline extra block — Tier-1 term chips + "next build step" note, painted from _pipe.
      h += '<div class="fin-pipe-extra" id="fin-pipe-extra">'+_pipeExtraHtml(_pipe)+'</div>';
      // Cost/usage line for the completed live run — grey, small; sits directly under the strip.
      // Only on the LIVE report view, so it stays with the live case (and its archive), not saved cases.
      // Runs with a measured time get the RUN SUMMARY card under the red banner instead of this grey line.
      var costLine = (_repFabIdx === 'live' && !(_liveCase && typeof _liveCase._liveSeconds === 'number')) ? _liveCostLine(_liveCase) : '';
      if(costLine) h += '<div class="fin-live-cost" id="fin-live-cost">'+_esc(costLine)+'</div>';
    }
    // CASE selector — REPORT lists ONLY the three rich compliance reports (the five demo cases are unreachable here).
    // Fixed labels for the 3 FAB per-document compliance reports (order matches D.compliance_reports).
    var fabLabels = [
      'Demo 1 · Facility Offer Letter — LME Murabaha',
      'Demo 2 · Murabaha Agreement — Sale & Purchase of Commodities',
      'Demo 3 · Indemnity Undertaking (bank as Investment Agent)'
    ];
    var freports = D.compliance_reports || [];
    if(freports.length || _liveCase || liveBlank){
      var csel = '<div class="fin-rep-caseselect-wrap">CASE: <select id="fin-rep-caseselect" class="fin-rep-caseselect">';
      // Blank-start placeholder — selected so the dropdown shows the live document, never auto-defaulting to 10.50.
      if(liveBlank){
        csel += '<option value="blank" selected>'+_esc((_liveDoc && _liveDoc.name) || 'Live document')+'</option>';
      }
      freports.forEach(function(rep, i){
        var label = fabLabels[i] || (rep.exhibit ? (rep.exhibit + ' · ' + (rep.case || '')) : ('Report ' + (i+1)));
        csel += '<option value="fab'+i+'"'+((_repFabIdx === i) ? ' selected' : '')+'>'+_esc(label)+'</option>';
      });
      if(_liveCase){
        csel += '<option value="live"'+((_repFabIdx === 'live') ? ' selected' : '')+'>'+_esc(_liveLabel())+'</option>';
      }
      csel += '</select></div>';
      _cselH = csel;
    }
    // ONE header row: CASE + dropdown on the left, SIGN OFF / EXPORT / PRINT (+ hint line) on the right; wraps, never overlaps.
    h = h.replace('<!--fin-rep-head-->', (_cselH || _actH) ? ('<div class="fin-rep-head">' + _cselH + _actH + '</div>') : '');

    // ── Blank-start state — live doc loaded, nothing run/selected yet: empty body, just a grey prompt line. ──
    if(_repFabIdx === null){
      h += '</section>';   // close ZONE 1
      h += '<div class="fin-live-blank" style="color:#5A5A5A;font-size:13px;margin:18px 0 0">Run the live review, or pick a saved case from the dropdown.</div>';
      h += '</div>';   // close .fin-report
      canvas.style.height = '';
      canvas.innerHTML = h;
      _wireReport(canvas);
      _renderHub();
      if(ro) ro.textContent = '';
      return;
    }

    // ── FAB / LIVE per-document compliance report — own shell (banner, header, 1 Provenance, 2 Open items, 3 Checklist, sign-off) ──
    if(_repFabIdx !== null && _fabActiveReport()){
      var fab = _fabActiveReport(), fmeta = D.compliance_reports_meta || {}, isLive = (_repFabIdx === 'live');
      var fdateStr = ''; try { fdateStr = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' }); } catch(e){ fdateStr = ''; }
      var fitems = fab.open_items || [];
      // Applied standards for the checklist. Saved cases use their applied_standards array.
      // LIVE cases derive their own list from the union of affected_standards codes across open items
      // (the AI often echoes the example's applied_standards, so that array is not trusted for live).
      var applied;
      if(isLive){
        var _liveSeen = {}; applied = [];
        fitems.forEach(function(it){
          (it.affected_standards || []).forEach(function(a){
            var c = a && a.code;
            if(c && !_liveSeen[c]){ _liveSeen[c] = 1; applied.push(c); }
          });
        });
        // Fallback ONLY when the run actually raised items. With zero items there is nothing to
        // attribute, so echoing the AI's applied_standards would show standards as if they had
        // raised findings — the list stays empty and the Standard cell prints "—".
        if(fitems.length && !applied.length && Array.isArray(fab.applied_standards)) applied = fab.applied_standards.slice();
      } else {
        applied = fab.applied_standards || [];
      }
      // Severity counts computed from open_items (NOT from any counts object in the file).
      var sevC = { high:0, medium:0, low:0 };
      fitems.forEach(function(oi){ if(sevC[oi.severity] != null) sevC[oi.severity]++; });

      // ONE guardrail banner (red) for every case — live names the provider, saved cases say demonstration mapping.
      h += '<div class="fin-live-banner">AI-GENERATED — UNVERIFIED. '
         + (isLive ? ('Produced live by ' + _esc(_apiProviderLabel(fab._liveProvider || 'anthropic')) + '.') : 'Demonstration mapping.')
         + ' Not reviewed, not a ruling, not scholar-certified.</div>';
      h += _repKeyHtml();
      // RUN SUMMARY — measured values stored on the live report (time, provider-reported tokens, price-table cost, pages).
      if(isLive && typeof fab._liveSeconds === 'number'){
        var _n = function(x){ return Number(x || 0).toLocaleString('en-US'); };
        var _u = fab._liveUsage || {}, _tin = _u.input_tokens || 0, _tout = _u.output_tokens || 0;
        var _tok = (typeof fab._liveTokens === 'number') ? fab._liveTokens : (_tin + _tout);
        var _pr = LIVE_MODEL_PRICING[fab._liveModel || ''];
        var _cost = _pr ? ('≈ $' + ((_tin / 1e6) * _pr.in + (_tout / 1e6) * _pr.out).toFixed(2) + ' USD') : 'see provider account';
        var _fig = function(k, v){ return '<div><div class="k">' + k + '</div><div class="v">' + _esc(v) + '</div></div>'; };
        h += '<div class="fin-run-summary">'
           + _fig('Time', _fmtMSS(fab._liveSeconds))
           + _fig('Tokens', 'about ' + _n(_tok))
           + _fig('Cost', _cost)
           + _fig('Document', (fab._livePages != null ? _n(fab._livePages) : '—') + ' pages')
           + '<div class="line">' + _esc((fab._liveName || 'document') + ' · ' + _n(fab._liveChars) + ' characters · '
             + _modelLabel(fab._liveModel || '') + ' (' + _apiProviderLabel(fab._liveProvider || 'anthropic') + ') · '
             + (fab._liveTiers || 3) + ' tiers · ' + _n(_tin) + ' in + ' + _n(_tout) + ' out tokens') + '</div>'
           + '</div>';
      }
      if(isLive) h += _longDocNote(fab._liveChars, true);
      h += '</section>';   // close ZONE 1 — APP
      // ZONE 2 — COMPLIANCE FRAMEWORK (case box, title, Provenance)
      h += '<section class="fin-zone fin-zone-fw"><span class="fin-zone-tag">Compliance framework</span>';
      // Business-case header — case, exhibit reference, institution (— when unnamed). source_url on its own line.
      h += '<div class="fin-rep-casebox">'
         + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Business case</span><span class="fin-rep-casev">'+_esc(_repCaseName(fab))+'</span></div>'
         + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Case reference</span><span class="fin-rep-casev">'+_esc(fab.exhibit || '—')+'</span></div>'
         + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Institution</span><span class="fin-rep-casev">'+_esc(fab.institution || '—')+'</span></div>'
         + '</div>';
      if(fab.source_url){
        h += '<div class="fin-rep-source">Source: <a href="'+_esc(fab.source_url)+'" target="_blank" rel="noopener" data-rep-source="1">'+_esc(fab.source_url)+'</a></div>';
      }
      h += '<h1 class="fin-rep-h1">Shari\'ah Compliance Review — '+_esc(isLive ? _liveLabel() : (fab.case || ''))+'</h1>';
      // Counts line under the title (severities computed above).
      // FIX-3 — a live run shows the scope it actually used; saved cases keep their locked UAE scope.
      var _sc = (isLive && fab._scope) ? fab._scope : { frameworks:'AAOIFI + CBUAE', jurisdiction:'United Arab Emirates', tradition:'Sunni', school:'Maliki' };
      h += '<div class="fin-rep-meta">'+fitems.length+' open items · '+sevC.high+' high · '+sevC.medium+' medium · '+sevC.low+' low · scope: '+_esc(_sc.frameworks)+' ('+_esc(_sc.jurisdiction)+')</div>';
      // Header strip: reviewer role (fixed short label) + scope line.
      h += '<div class="fin-rep-meta">Reviewer acting as: <strong>Financier / Bank</strong> &nbsp;·&nbsp; Scope: '+_esc(_sc.frameworks)+' ('+_esc(_sc.jurisdiction)+') &nbsp;·&nbsp; '+_esc(fdateStr)+'</div>';

      // Section 1 — Provenance (built from variables; key values in the gold-tint fin-prov-hl highlight, print-safe).
      // Locked madhab mapping for the FAB/UAE documents — same across all three reports.
      var pvFrameworks = _sc.frameworks, pvJurisdiction = _sc.jurisdiction, pvTradition = _sc.tradition, pvSchool = _sc.school;
      function pvHl(v){ return '<span class="fin-prov-hl">'+_esc(v)+'</span>'; }
      h += '<h2 class="fin-rep-h2">1 · Provenance</h2>';
      h += '<p class="fin-rep-prov">This review was prepared under the following vetting scope: '
         + pvHl(pvFrameworks)+' standards as adopted for the jurisdiction of '
         + pvHl(pvJurisdiction)+', applying the '
         + pvHl(pvTradition)+' tradition, '
         + pvHl(pvSchool)+' school, reviewer acting as the financing bank. '
         + 'Each open item ties a clause in this document to a specific standard parameter and states the potential issue. '
         + 'Standards not yet processed are flagged for manual reference.</p>';

      h += '</section>';   // close ZONE 2
      // ZONE 3 — FOR THE SCHOLAR (open items + Needs manual reference)
      h += '<section class="fin-zone fin-zone-sch"><span class="fin-zone-tag">For the scholar</span>';
      // Section 2 — Open items (all rows: OI-n — title + severity chip + saved-stance dot).
      h += '<h2 class="fin-rep-h2">2 · Open items for the scholar</h2>';
      if(fitems.length){
        h += '<ul class="fin-rep-open">';
        fitems.forEach(function(item, i){
          var det = _schGet(item.id), st = det && det.stance;
          var tone = (st === 'accept') ? 'green' : (st === 'hold') ? 'orange' : (st === 'refer') ? 'red' : 'hollow';
          h += '<li class="fin-fab-item'+((_fabSel === i) ? ' sel' : '')+'" data-fabidx="'+i+'" data-fabid="'+_esc(item.id)+'">'
             + '<span class="fin-rep-oinum">'+_esc(item.id)+'</span> — <span class="fin-fab-title">'+_esc(item.title)+'</span> '
             + '<span class="fin-oi-marks">' + _unvTag((item.from_document || {}).unverified_quote) + _fabSevChip(item.severity)
             + '<span class="fin-oi-dot '+tone+'" title="Scholar stance"></span></span>'
             + '</li>';
        });
        h += '</ul>';
      } else {
        // Zero open items is a real result, not a blank section — say so plainly, and keep the
        // same UNVERIFIED caveat that applies to every other live finding.
        h += '<div class="fin-rep-open-none">AI review found no open items — not a ruling. A scholar must still read the document; the review itself is unverified.</div>';
      }
      // FIX-3 — dropping is never silent: findings the citation guard removed are listed for manual reference.
      // Not open items: no determination box, not counted in "N open items". Inside .fin-report, so the archive keeps it.
      // Rule checklist ↔ open items: each NON-COMPLIANT rule is matched to an open item by clause ref
      // (_normText equal) or by quote (_normQuote, either contains the other). Unmatched rules are listed for
      // manual reference — never turned into open items (only a scholar raises those).
      var _ruleOI = {};
      var _rv = Array.isArray(fab.rules_verdicts) ? fab.rules_verdicts : [];
      if(_rv.some(function(r){ return r && r.verdict === 'NON_COMPLIANT'; })){
        var _fixedById = {}; _fix4AllRules().forEach(function(fr){ _fixedById[fr.rule_id] = fr; });
        if(!Array.isArray(fab._manualRef)) fab._manualRef = [];
        _rv.forEach(function(r){
          if(!r || r.verdict !== 'NON_COMPLIANT') return;
          var hit = _ruleMatchItem(r, fitems);
          _ruleOI[r.rule_id] = hit;
          if(hit === -1 && !fab._manualRef.some(function(m){ return m.rule_id === r.rule_id; })){
            var fr = _fixedById[r.rule_id] || {};
            fab._manualRef.push({ rule_id: r.rule_id, title: r.rule_id + ' — ' + (fr.gloss || fr.standard || r.code || ''),
                                  quoted_text: r.document_quote || '', clause_ref: '', cited: r.code ? [r.code] : [], unverified_quote: !!r.unverified_quote,
                                  reason: 'the AI read this rule as "appears not to meet"; no open item raised' });
          }
        });
      }
      var _mr = Array.isArray(fab._manualRef) ? fab._manualRef : [];
      if(_mr.length){
        var _mrWhy = function(r){
          r = String(r || '');
          if(/^no standard citation/i.test(r)) return 'no standard cited';
          if(/^cited standard not in the loaded standards/i.test(r)) return 'standard not loaded in this app';
          if(/^quoted standard text found nowhere/i.test(r)) return 'quoted standard text not found in the loaded standards';
          if(/^rule marked NON-COMPLIANT/i.test(r)) return 'the AI read this rule as "appears not to meet"; no open item raised';   // reports kept from before 26 Dec
          return r;
        };
        h += '<div class="fin-rep-manual"><h2 class="fin-rep-h2 fin-rep-manual-title">Needs manual reference ('+_mr.length+')</h2>'
           + '<div class="fin-rep-meta">A scholar must look these up by hand. Each one either cites a standard this app has not loaded, or is a rule the AI read as "appears not to meet" without raising an open item.</div>';
        _mr.forEach(function(m){
          h += '<div class="fin-rep-manual-row"><div class="fin-fab-title">'+_esc(m.title || '(untitled finding)')+'</div>'
             + (m.quoted_text ? '<div class="fin-rep-quote">'+_esc(m.quoted_text)+'</div>' + _unvTag(m.unverified_quote, true) : '')
             + '<div class="fin-fab-sub">'+(m.clause_ref ? _esc(m.clause_ref)+' · ' : '')+'cites: '+_esc((m.cited && m.cited.length) ? m.cited.join(', ') : 'none')+' · '+_esc(_mrWhy(m.reason))+'</div></div>';
        });
        h += '</div>';
      }

      h += '</section>';   // close ZONE 3
      // ZONE 2 (continued) — COMPLIANCE FRAMEWORK (Rule checklist + 3 · Checklist)
      h += '<section class="fin-zone fin-zone-fw"><span class="fin-zone-tag">Compliance framework</span>';
      // FIX-4 — Rule checklist: one row per fixed rule, verdict badge, clause ref, and the document
      // quote where the model gave one. Absent for saved cases and for any run with no rules in scope,
      // so the existing sections render exactly as before.
      var _rules = Array.isArray(fab.rules_verdicts) ? fab.rules_verdicts : [];
      if(_rules.length){
        var _rc = { COMPLIANT:0, NON_COMPLIANT:0, UNCERTAIN:0, NOT_APPLICABLE:0 };
        _rules.forEach(function(r){ if(_rc[r.verdict] != null) _rc[r.verdict]++; });
        h += '<div class="fin-rep-sec-rules"><h2 class="fin-rep-h2">Rule checklist</h2>';
        h += '<div class="fin-rep-meta">'+_rules.length+' fixed rules tested · '
           + _rc.COMPLIANT+' appear to meet · '+_rc.NON_COMPLIANT+' appear not to meet · '+_rc.UNCERTAIN+' unclear'
           + (_rc.NOT_APPLICABLE ? ' · '+_rc.NOT_APPLICABLE+' not applicable' : '')
           + ' · rules built in code from clause-verified standards</div>'
           + '<div class="fin-rep-rule-note">'+AI_READING+'</div>';
        var _nt = Number(fab._rulesNotTested || 0), _rd = Number(fab._rulesDropped || 0);
        if(_nt > 0) h += '<div class="fin-rep-rule-note">'+_nt+' further rule'+(_nt === 1 ? '' : 's')+' in scope were not tested this run (the AI did not answer for them — run again).</div>';
        if(_rd > 0) h += '<div class="fin-rep-rule-note">'+_rd+' verdict'+(_rd === 1 ? '' : 's')+' dropped — cited a rule id that is not in the fixed list.</div>';
        // RULE | STANDARD | RESULT — each row opens its detail (rule text, document quote, open-item link) in the panel.
        h += '<table class="fin-rep-table fin-rep-rules"><thead><tr><th>Rule</th><th>Standard</th><th>Result</th></tr></thead><tbody>';
        _rules.forEach(function(r){
          var rv = _ruleVerdictChip(r.verdict);
          h += '<tr class="fin-rep-row fin-rule-row'+(_ruleSel === r.rule_id ? ' sel' : '')+'" data-rule-id="'+_esc(r.rule_id)+'"><td class="fin-rep-num">'+_esc(r.rule_id)+'</td>'
             + '<td class="fin-rep-check">'+_esc(_stdLoadedId(r.code))+'</td>'
             + '<td class="fin-rep-stat"><span class="fin-rep-status '+rv.cls+'">'+rv.word+'</span></td></tr>';
        });
        h += '</tbody></table></div>';
      }

      // Section 3 — Checklist: applied → amber "REVIEWED"; remaining in-scope by status; out-of-scope families greyed.
      h += '<div class="fin-rep-sec3"><h2 class="fin-rep-h2">3 · Checklist</h2>';
      h += '<table class="fin-rep-table"><thead><tr><th>#</th><th>Standard</th><th>Result</th></tr></thead><tbody>';
      var fabAllRows = (D.tracker && D.tracker.rows) || [];
      // In scope = the regulators this report was run against (live: SETTINGS at run time; saved cases: AAOIFI + CBUAE).
      // Was keyed by regulator name but tested against r.family ('SS', 'GS'…), so every family showed out of scope.
      var inRegs = {}; String(_sc.frameworks || '').split(/\s*\+\s*/).forEach(function(x){ if(x) inRegs[x] = 1; });
      var appliedSet = {}; applied.forEach(function(c){ appliedSet[c] = 1; });
      var fRow = 0;
      // 1) Applied standards — the RESULT reports the FINAL open-item count (fitems is the list
      //    after the FIX-3 grounding guard), never a fixed phrase. Zero is a real, green result.
      fRow++;
      var _oiN = fitems.length;
      var _oiBadge = _oiN
        ? '<span class="fin-rep-status fin-fab-badge-amber">REVIEWED — '+_oiN+' OPEN ITEM'+(_oiN === 1 ? '' : 'S')+' RAISED</span>'
        : '<span class="fin-rep-status fin-rep-ok">AI REVIEW FOUND NO OPEN ITEMS — NOT A RULING</span>';
      h += '<tr class="fin-rep-row"><td class="fin-rep-num">'+fRow+'</td>'
         + '<td class="fin-rep-check">'+(applied.length ? applied.map(function(c){ return _esc(c); }).join(', ') : '—')+'</td>'
         + '<td class="fin-rep-stat">'+_oiBadge+'</td></tr>';
      // 2) Remaining in-scope (AAOIFI + CBUAE, not applied) grouped by data status — existing badges.
      var remOrder = [], remMap = {};
      fabAllRows.forEach(function(r){
        if(inRegs[r.regulator] && !appliedSet[r.code]){
          var s = r.status_in_project;
          if(!remMap[s]){ remMap[s] = 0; remOrder.push(s); }
          remMap[s]++;
        }
      });
      remOrder.forEach(function(s){
        fRow++;
        var ok = (s === 'processed_deep_note');
        var word = ok ? 'Text held, not shown' : _stdStatus(s).word;
        h += '<tr class="fin-rep-row"><td class="fin-rep-num">'+fRow+'</td>'
           + '<td class="fin-rep-check"><strong>'+_esc(_sc.frameworks)+'</strong> — '+remMap[s]+' standard'+(remMap[s] === 1 ? '' : 's')+'</td>'
           + '<td class="fin-rep-stat"><span class="fin-rep-status'+(ok ? ' fin-rep-ok' : '')+'">'+_esc(word)+'</span></td></tr>';
      });
      // 3) Out-of-scope families (IFSB / BNM / SAMA / SC) — greyed row per family.
      var outOrder = [], outMap = {};
      fabAllRows.forEach(function(r){
        if(r.family && !inRegs[r.regulator]){
          if(!outMap[r.family]){ outMap[r.family] = 0; outOrder.push(r.family); }
          outMap[r.family]++;
        }
      });
      outOrder.forEach(function(fam){
        fRow++;
        h += '<tr class="fin-rep-row fin-fab-greyrow"><td class="fin-rep-num">'+fRow+'</td>'
           + '<td class="fin-rep-check"><strong>'+_esc(fam)+'</strong> — '+outMap[fam]+' standard'+(outMap[fam] === 1 ? '' : 's')+'</td>'
           + '<td class="fin-rep-stat"><span class="fin-rep-status fin-fab-badge-grey">NOT IN THIS RUN\'S SCOPE</span></td></tr>';
      });
      h += '</tbody></table>';
      h += '</section>';   // close ZONE 2 (continued)
      // Sign-off + footer.
      h += '<div class="fin-rep-signoff">'
         + '<div class="fin-rep-sig"><div class="fin-rep-sigline"></div><div class="fin-rep-siglabel">Scholar 1</div></div>'
         + '<div class="fin-rep-sig"><div class="fin-rep-sigline"></div><div class="fin-rep-siglabel">Scholar 2</div></div></div>';
      h += '<div class="fin-rep-signote">AAOIFI governance requires qualified Shari\'ah board approval before any certification.</div>';
      h += '</div></div>';

      canvas.style.height = '';
      canvas.innerHTML = h;
      _wireReport(canvas);
      _renderHub();
      if(ro) ro.textContent = (fab.exhibit ? (fab.exhibit + ' · ') : '') + fitems.length + ' open items';
      return;
    }

    h += '</section>';   // close ZONE 1 (older demo-case layout below is not zoned)
    // Report head — banner shows the case's real-world notice when present, else the demonstration line.
    // ONE guardrail banner (red), same wording as the saved compliance reports.
    h += '<div class="fin-live-banner">AI-GENERATED — UNVERIFIED. Demonstration mapping. Not reviewed, not a ruling, not scholar-certified.</div>';
    var dateStr = ''; try { dateStr = new Date().toLocaleDateString('en-GB', { day:'numeric', month:'long', year:'numeric' }); } catch(e){ dateStr = ''; }
    // Business-case header — identifies which case this report covers; fields read from the active case.
    var caseTitle = (ac && ac.title)       ? ac.title       : 'Letter of Guarantee (Kafalah) facility';
    var caseInst  = (ac && ac.institution) ? ac.institution : '—';   // em dash when no institution named
    var caseRef   = (ac && ac.reference)   ? ac.reference   : 'DEMO-KAFALAH-001';
    h += '<div class="fin-rep-casebox">'
       + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Business case</span><span class="fin-rep-casev">'+_esc(caseTitle)+'</span></div>'
       + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Institution</span><span class="fin-rep-casev">'+_esc(caseInst)+'</span></div>'
       + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Product type</span><span class="fin-rep-casev">Guarantee / surety (kafalah)</span></div>'
       + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Reference</span><span class="fin-rep-casev">'+_esc(caseRef)+'</span></div>'
       + '<div class="fin-rep-caserow"><span class="fin-rep-casek">Prepared</span><span class="fin-rep-casev">'+_esc(dateStr)+'</span></div>'
       + '</div>';
    // Source link — only when the active case carries a non-empty source_url. No fetching.
    if(ac && ac.source_url){
      h += '<div class="fin-rep-source">Source: <a href="'+_esc(ac.source_url)+'" target="_blank" rel="noopener" data-rep-source="1">'+_esc(ac.source_url)+'</a></div>';
    }
    h += '<h1 class="fin-rep-h1">Shari\'ah Compliance Review — Letter of Guarantee (Kafalah)</h1>';
    // Standards in scope for THIS report = VET selection, further narrowed by the case's families_in_scope (when set).
    var allRows = (D.tracker && D.tracker.rows) || [];
    var caseFams = (ac && Array.isArray(ac.families_in_scope) && ac.families_in_scope.length) ? ac.families_in_scope : null;
    function _inCaseFam(r){ return !caseFams || caseFams.indexOf(r.family) !== -1; }
    var scopeRows = allRows.filter(function(r){ return VET.standards.has(r.code) && _inCaseFam(r); });
    var scopeN = scopeRows.length;
    var totalStd = allRows.length;   // TOTAL stays the full tracker length
    // Meta "Traditions:" shows the case's single tradition when present, else the VET traditions list.
    var tradNames = (ac && ac.tradition) ? ac.tradition : (VET.traditions.size ? Array.from(VET.traditions).join(', ') : 'All');
    h += '<div class="fin-rep-meta">Ruleset: '+scopeN+' of '+totalStd+' standards &nbsp;·&nbsp; Traditions: '+_esc(tradNames)
       + ' &nbsp;·&nbsp; Our entries: '+_esc(_confLabel())+' &nbsp;·&nbsp; '+_esc(dateStr)+' &nbsp;·&nbsp; Prepared for scholar review</div>';

    // Section 1 — Provenance (a written paragraph built ONLY from runtime scope values; no chips, no links)
    h += '<h2 class="fin-rep-h2">1 · Provenance</h2>';
    var provTotal = totalStd;
    var provN = scopeN;
    var famSeen = {}, famList = [];
    scopeRows.forEach(function(r){ if(r.family && !famSeen[r.family]){ famSeen[r.family] = 1; famList.push(r.family); } });
    var provFam = famList.length ? famList.join(', ') : 'not selected';
    var evidenceTail = '. Evidence was traced through Qur\'an, hadith, tafsir, classical law schools and modern codification layers where records exist in the loaded data.</p>';
    if(ac && ac.tradition){
      // Per-case: single tradition + jurisdiction, four highlighted values.
      h += '<p class="fin-rep-prov">This review was prepared under the following vetting scope: '
         + '<span class="fin-prov-hl">' + provN + ' of ' + provTotal + ' standards</span> across '
         + '<span class="fin-prov-hl">' + _esc(provFam) + '</span>, for the jurisdiction of '
         + '<span class="fin-prov-hl">' + _esc(ac.jurisdiction || 'not stated') + '</span>, applying the '
         + '<span class="fin-prov-hl">' + _esc(ac.tradition) + '</span> tradition'
         + evidenceTail;
    } else {
      var provTrad = VET.traditions.size ? Array.from(VET.traditions).join(', ') : 'not selected';
      h += '<p class="fin-rep-prov">This review was prepared under the following vetting scope: '
         + provN + ' of ' + provTotal + ' standards across ' + _esc(provFam)
         + ', with the following traditions enabled: ' + _esc(provTrad)
         + evidenceTail;
    }

    // Section 2 — Open items for the scholar
    h += '<h2 class="fin-rep-h2">2 · Open items for the scholar</h2>';
    var open = _reportOpenListView();
    if(open.length){
      h += '<ul class="fin-rep-open">';
      open.forEach(function(u, i){
        var act = _repActions[u.id];
        // ONE non-clickable status dot reflecting the decision made in the Details hub (hollow when undecided).
        var tone = (act === 'accept') ? 'green' : (act === 'hold') ? 'orange' : (act === 'refer') ? 'red' : 'hollow';
        h += '<li class="fin-rep-open-item'+((_repSel && _repSel.idx === i) ? ' sel' : '')+(act === 'accept' ? ' oi-accepted' : '')+'" data-oi="'+i+'" data-oiid="'+_esc(u.id)+'">'
           + '<span class="fin-rep-oinum">OI-'+(i+1)+'</span> '
           + '<span class="fin-rep-openid">'+_esc(u.id)+'</span> — '+_esc(u.label)+' — <span class="fin-rep-openstatus">'+_esc(u.honest)+'</span>'
           + '<span class="fin-oi-check">✓</span>'
           + '<span class="fin-oi-dot '+tone+'" title="Decision status"></span>'
           + '</li>';
      });
      h += '</ul>';
    } else { h += '<div class="fin-rep-open-none">No open items.</div>'; }

    // Section 3 — Checklist (fin-rep-sec3 → starts on a fresh page in print); sign-off at the very end.
    h += '<div class="fin-rep-sec3"><h2 class="fin-rep-h2">3 · Checklist</h2>';
    h += '<table class="fin-rep-table"><thead><tr><th>#</th><th>Standard</th><th>Result</th></tr></thead><tbody>';
    if(scopeRows.length){
      // Result string for a row — same logic as before (deep-note phrase, else honest status word).
      function _rowResult(r){ return (r.status_in_project === 'processed_deep_note') ? 'Checked — deep note applied' : _stdStatus(r.status_in_project).word; }
      var deepResult = 'Checked — deep note applied';
      // Group by family (first-seen order); within each family, group by result string (first-seen order).
      var famOrder = [], famBuckets = {};
      scopeRows.forEach(function(r){
        var fam = r.family || '';
        if(!famBuckets[fam]){ famBuckets[fam] = { order:[], byResult:{}, count:0 }; famOrder.push(fam); }
        var b = famBuckets[fam], res = _rowResult(r);
        if(!b.byResult[res]){ b.byResult[res] = []; b.order.push(res); }
        b.byResult[res].push(r);
        b.count++;
      });
      var rowNum = 0;
      famOrder.forEach(function(fam){
        var b = famBuckets[fam];
        if(b.order.length === 1){
          // All in-scope rows in this family share one result → single ALL row.
          var res = b.order[0], ok = (res === deepResult);
          rowNum++;
          h += '<tr class="fin-rep-row"><td class="fin-rep-num">'+rowNum+'</td>'
             + '<td class="fin-rep-check"><strong>'+_esc(fam)+'</strong> — ALL ('+b.count+')</td>'
             + '<td class="fin-rep-stat"><span class="fin-rep-status'+(ok ? ' fin-rep-ok' : '')+'">'+_esc(res)+'</span></td></tr>';
        } else {
          // Mixed results → one row per (family, result) pair, listing the codes in that group.
          b.order.forEach(function(res){
            var ok = (res === deepResult);
            var codes = b.byResult[res].map(function(r){ return r.code; }).join(', ');
            rowNum++;
            h += '<tr class="fin-rep-row"><td class="fin-rep-num">'+rowNum+'</td>'
               + '<td class="fin-rep-check"><strong>'+_esc(fam)+'</strong> — '+_esc(codes)+'</td>'
               + '<td class="fin-rep-stat"><span class="fin-rep-status'+(ok ? ' fin-rep-ok' : '')+'">'+_esc(res)+'</span></td></tr>';
          });
        }
      });
    } else {
      h += '<tr class="fin-rep-row"><td class="fin-rep-num">—</td><td class="fin-rep-check">No standards selected in the current vetting scope.</td><td class="fin-rep-stat"></td></tr>';
    }
    h += '</tbody></table><div class="fin-rep-checkfoot">'+scopeRows.length+' standard'+(scopeRows.length === 1 ? '' : 's')+' in scope.</div>';

    // Sign-off — at the very end, after the checklist.
    h += '<div class="fin-rep-signoff">'
       + '<div class="fin-rep-sig"><div class="fin-rep-sigline"></div><div class="fin-rep-siglabel">Scholar 1</div></div>'
       + '<div class="fin-rep-sig"><div class="fin-rep-sigline"></div><div class="fin-rep-siglabel">Scholar 2</div></div></div>';
    h += '<div class="fin-rep-signote">AAOIFI governance requires qualified Shari\'ah board approval before any certification.</div>';
    h += '</div></div>';

    canvas.style.height = '';
    canvas.innerHTML = h;
    _wireReport(canvas);
    _renderHub();
    if(ro) ro.textContent = 'Demonstration report · Kafalah';
  }

  // ── UPLOAD mode — static placeholder (no file input, no fetch, nothing stored) ──
  // ── pdf.js — loaded lazily from cdnjs on first use (UPLOAD mode only). No bundling; nothing preloaded. ──
  var PDFJS_VER = '3.11.174';
  var PDFJS_BASE = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/' + PDFJS_VER + '/';
  var _pdfjsPromise = null;
  function _ensurePdfJs(){
    if(window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if(_pdfjsPromise) return _pdfjsPromise;
    _pdfjsPromise = new Promise(function(resolve, reject){
      var s = document.createElement('script');
      s.src = PDFJS_BASE + 'pdf.min.js';
      s.onload = function(){
        if(window.pdfjsLib){
          try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_BASE + 'pdf.worker.min.js'; }catch(e){}
          resolve(window.pdfjsLib);
        } else { _pdfjsPromise = null; reject(new Error('could not load PDF reader')); }
      };
      s.onerror = function(){ _pdfjsPromise = null; reject(new Error('could not load PDF reader')); };
      document.head.appendChild(s);
    });
    return _pdfjsPromise;
  }
  // Extract ALL text from a PDF File in the browser → { pages, text }. Pages read in order.
  function _extractPdf(file){
    var lib;
    return _ensurePdfJs().then(function(l){ lib = l; return file.arrayBuffer(); })
      .then(function(buf){ return lib.getDocument({ data: buf }).promise; })
      .then(function(pdf){
        var pages = pdf.numPages, out = [], p = 0;
        function next(){
          if(p >= pages) return Promise.resolve();
          p++;
          var pn = p;
          return pdf.getPage(pn)
            .then(function(page){ return page.getTextContent(); })
            .then(function(tc){ out.push((tc.items || []).map(function(it){ return it.str; }).join(' ')); return next(); });
        }
        return next().then(function(){ return { pages: pages, text: out.join('\n\n') }; });
      });
  }
  function _setUploadStatus(el, cls, txt){ if(el){ el.className = 'fin-upload-status ' + cls; el.textContent = txt; } }
  // Handle a chosen/dropped file: validate PDF, extract, store in _liveDoc (session only), re-render on success.
  function _handlePdfFile(file, statusEl){
    if(!file) return;
    var nm = (file.name || '').toLowerCase();
    var isPdf = (file.type === 'application/pdf') || /\.pdf$/.test(nm);
    if(!isPdf){ _setUploadStatus(statusEl, 'red', 'Please choose a PDF file'); return; }
    _setUploadStatus(statusEl, 'amber', 'extracting...');
    _extractPdf(file).then(function(res){
      var text = res.text || '';
      if(!text.replace(/\s/g, '').length){
        _setUploadStatus(statusEl, 'red', 'This PDF has no selectable text — it may be a scan');
        return;
      }
      _liveDoc = { name: file.name, pages: res.pages, text: text };   // session only — never stored or sent
      // New live document → drop ALL previous live/report state so REPORT opens in the blank-start state:
      // no stale live report, no old case entry selected, no drilled open item, no leftover "reviewing..." status.
      _liveCase  = null;   // previous live report object — gone
      _pipe      = null;   // previous tiered-pipeline state (Tier-1 terms, usage) — gone
      _repFabIdx = null;   // clear the selected case entry → blank-start (not old live, not 10.50)
      _fabSel    = null;   // clear the drilled open item in the right-hand panel (FAB/live)
      _repSel    = null;   // clear any demo-case open-item selection too
      _renderUpload();
    }).catch(function(err){
      var m = (err && err.message) || '';
      _setUploadStatus(statusEl, 'red', m === 'could not load PDF reader' ? m : 'could not read this PDF — it may be damaged or not a valid PDF');
    });
  }

  // Find a quote inside the document text, tolerant of whitespace differences. Returns {start,end} or null.
  function _docNormStr(q){
    return String(q||'')
      .replace(/[‘’‛′`]/g,"'")
      .replace(/[“”″]/g,'"')
      .replace(/\s+/g,' ').trim();
  }
  function _docNormMap(txt){
    var s='', map=[], prev=false;
    for(var i=0;i<txt.length;i++){
      var c=txt.charAt(i);
      if(/\s/.test(c)){ if(prev) continue; s+=' '; map.push(i); prev=true; continue; }
      prev=false;
      if(c==='‘'||c==='’'||c==='‛'||c==='′'||c==='`') c="'";
      else if(c==='“'||c==='”'||c==='″') c='"';
      s+=c; map.push(i);
    }
    return { s:s, map:map };
  }
  function _docFindRange(txt, quote){
    if(!txt || !quote) return null;
    var nq = _docNormStr(quote); if(!nq) return null;
    var nd = _docNormMap(txt);
    var i = nd.s.indexOf(nq);
    if(i === -1){ var raw = txt.indexOf(quote); return raw === -1 ? null : { start:raw, end:raw+quote.length }; }
    return { start: nd.map[i], end: nd.map[i + nq.length - 1] + 1 };
  }
  // Build the document preview HTML, wrapping the highlighted quote (if any) in a marker.
  function _docPreviewHtml(txt){
    var r = _docHighlight ? _docFindRange(txt, _docHighlight) : null;
    if(!r) return _esc(txt);
    return _esc(txt.slice(0, r.start)) + '<mark class="fin-doc-hit">' + _esc(txt.slice(r.start, r.end)) + '</mark>' + _esc(txt.slice(r.end));
  }
  // Jump from a report quote to the document viewer, highlighting that quote.
  function _jumpToDocQuote(q){
    if(!q || !_liveDoc) return;
    _docHighlight = q;
    _setMode('upload');
  }
  function _renderUpload(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var doc = _liveDoc;
    var h = '<div class="fin-upload">'
      + '<h1 class="fin-upload-h1">UPLOAD A BUSINESS CASE</h1>'
      + '<div class="fin-upload-drop" id="fin-upload-drop">'
      +   '<div class="fin-upload-drop-main">Drop a PDF here, or click to choose a file</div>'
      +   '<div class="fin-upload-drop-sub">PDF only — read in your browser. Text is sent to your chosen AI provider only when you run a live review.</div>'
      + '</div>'
      + '<input type="file" id="fin-upload-file" accept="application/pdf,.pdf" style="display:none">'
      + '<div class="fin-upload-status '+(doc ? 'green' : 'grey')+'" id="fin-upload-status">'
      +   (doc ? 'Text extracted — ready for live review' : 'no file selected') + '</div>';
    if(doc){
      var chars = doc.text.length;
      h += '<div class="fin-upload-meta">'
         +   '<span class="fin-upload-metak">File</span> '+_esc(doc.name)
         +   ' &nbsp;·&nbsp; <span class="fin-upload-metak">Pages</span> '+doc.pages
         +   ' &nbsp;·&nbsp; <span class="fin-upload-metak">Characters</span> '+chars
         + '</div>'
         + _longDocNote(chars)
         + '<div class="fin-upload-prevlbl">FULL DOCUMENT — extracted text (scroll to read all)</div>'
         + '<div class="fin-upload-preview">'+_docPreviewHtml(doc.text)+'</div>';
    }
    h += '<div class="fin-upload-note">The document is read on this device only. Nothing is stored or sent until you run the live review.</div>'
      + '<div class="fin-upload-actions">'
      +   '<button class="fin-upload-continue" id="fin-upload-continue" type="button">CONTINUE TO SETTINGS →</button>'
      +   '<button class="fin-upload-continue fin-upload-toreport" id="fin-upload-toreport" type="button"'+(doc ? '' : ' disabled')+'>CONTINUE TO REPORT →</button>'
      + '</div>'
      + '</div>';
    canvas.style.height = '';
    canvas.innerHTML = h;

    var fileInput = canvas.querySelector('#fin-upload-file');
    var dropZone  = canvas.querySelector('#fin-upload-drop');
    var statusEl  = canvas.querySelector('#fin-upload-status');
    if(dropZone && fileInput){
      dropZone.addEventListener('click', function(e){ e.stopPropagation(); fileInput.click(); });
      dropZone.addEventListener('dragover', function(e){ e.preventDefault(); e.stopPropagation(); dropZone.classList.add('drag'); });
      dropZone.addEventListener('dragleave', function(e){ e.preventDefault(); e.stopPropagation(); dropZone.classList.remove('drag'); });
      dropZone.addEventListener('drop', function(e){ e.preventDefault(); e.stopPropagation(); dropZone.classList.remove('drag');
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if(f) _handlePdfFile(f, statusEl);
      });
      fileInput.addEventListener('click', function(e){ e.stopPropagation(); });
      fileInput.addEventListener('change', function(e){ e.stopPropagation(); var f = this.files && this.files[0]; if(f) _handlePdfFile(f, statusEl); });
    }
    var cont = canvas.querySelector('#fin-upload-continue');
    if(cont) cont.addEventListener('click', function(e){ e.stopPropagation(); _setMode('standards'); });
    var toRep = canvas.querySelector('#fin-upload-toreport');
    if(toRep && _liveDoc) toRep.addEventListener('click', function(e){ e.stopPropagation(); _setMode('report'); });

    if(_docHighlight){ var _dhit = canvas.querySelector('.fin-doc-hit'); if(_dhit) _dhit.scrollIntoView({ block:'center' }); }
    _renderHub();   // upload keeps the default hub hint — nothing new
    if(ro) ro.textContent = '';
  }

  // One line per archive entry: who signed, when, and the count of decisions. Entries filed before
  // 26 Dec 2026 hold no such record, and the line says so.
  function _archSignLine(en){
    var s = en.signed, d = en.savedAt || '';
    if(!s) return d + ' · name and decisions not recorded';
    return 'Signed off by ' + ((s.names || []).join(', ') || 'name not recorded') + ' · ' + d + ' · '
         + s.accepted + ' accepted · ' + s.held + ' held · ' + s.referred + ' referred back';
  }
  // ── ARCHIVE mode — signed-off report snapshots stored in localStorage (read-only) ──
  function _renderArchive(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var entry = _archOpen ? _archive.filter(function(x){ return x.id === _archOpen; })[0] : null;
    if(_archOpen && !entry) _archOpen = null;   // opened entry was deleted → fall back to the list

    var h;
    if(entry){
      // OPEN one entry: back + print controls, then the frozen sheet (non-interactive via .fin-arch-view).
      h = '<div class="fin-report fin-arch-open">'
        + '<button type="button" id="fin-arch-back" class="fin-rep-print fin-arch-back">&#8592; ARCHIVE</button>'
        + '<button type="button" id="fin-arch-print" class="fin-rep-print">PRINT</button>'
        + '<div class="fin-arch-view">' + entry.html + '</div>'
        + '</div>';
    } else {
      // LIST all entries.
      h = '<div class="fin-report fin-arch-listpage">'
        + '<h1 class="fin-rep-h1">ARCHIVED REPORTS</h1>';
      if(!_archive.length){
        h += '<div class="fin-arch-empty">No archived reports yet. Sign off a report to store it here.</div>';
      } else {
        h += '<div class="fin-arch-list">';
        _archive.forEach(function(en){
          h += '<div class="fin-arch-row">'
             + '<div class="fin-arch-info">'
             +   '<div class="fin-arch-title">'+_esc(en.title)+'</div>'
             +   '<div class="fin-arch-metaline">'+_esc(en.meta)+'</div>'
             +   '<div class="fin-arch-date">'+_esc(_archSignLine(en))+'</div>'
             + '</div>'
             + '<div class="fin-arch-actions">'
             +   '<button type="button" class="fin-arch-open-btn" data-arch-open="'+_esc(en.id)+'">OPEN</button>'
             +   '<button type="button" class="fin-arch-del" data-arch-del="'+_esc(en.id)+'" title="Delete">&#10005;</button>'
             + '</div>'
             + '</div>';
        });
        h += '</div>';
      }
      h += '</div>';
    }

    canvas.style.height = '';
    canvas.innerHTML = h;

    var back = canvas.querySelector('#fin-arch-back');
    if(back) back.addEventListener('click', function(e){ e.stopPropagation(); _archOpen = null; _renderArchive(); });
    var pr = canvas.querySelector('#fin-arch-print');
    if(pr) pr.addEventListener('click', function(e){ e.stopPropagation(); window.print(); });
    canvas.querySelectorAll('[data-arch-open]').forEach(function(b){
      b.addEventListener('click', function(e){ e.stopPropagation(); _archOpen = this.getAttribute('data-arch-open'); _renderArchive(); });
    });
    canvas.querySelectorAll('[data-arch-del]').forEach(function(b){
      b.addEventListener('click', function(e){ e.stopPropagation();
        if(!window.confirm('Delete this archived report?')) return;
        var id = this.getAttribute('data-arch-del');
        _archSave(_archive.filter(function(x){ return x.id !== id; }));
        if(_archOpen === id) _archOpen = null;
        _renderArchive();
      });
    });

    _renderHub();   // archive keeps the default hub hint
    if(ro) ro.textContent = entry ? 'Archived report' : (_archive.length + ' archived report' + (_archive.length === 1 ? '' : 's'));
  }

  // ── PRISM mode — cross-tradition comparison of where authorities diverge ──
  //    Read-only. Renders ONLY tradition_index.divergences. Positions shown verbatim.
  //    needs_check (unverified) positions render greyed — NEVER filled. standard_refs linkified.
  function _prismTermChip(id){
    var t = _idx.term && _idx.term[id];
    var nm = t ? (t.term_english || t.id) : id;
    var ar = (t && t.term_arabic) ? '  '+t.term_arabic : '';
    return '<span class="fin-prism-term">'+_esc(nm)+_esc(ar)+'</span>';
  }
  function _prismCol(label, list){
    if(!list.length) return '';
    var h = '<div class="fin-prism-col"><div class="fin-prism-collabel">'+_esc(label)+'</div>';
    list.forEach(function(p){
      var pend = (p.tag !== 'verified');
      var notSourceable = (p.sourcing === 'not_sourceable');
      var tagHtml = '';
      if(!pend && !notSourceable){
        tagHtml = '<span class="fin-badge fin-badge-est">source-checked</span>';
      } else if(notSourceable){
        tagHtml = '<span class="fin-tag" style="background:#E5E7EB;color:#374151;border:1px solid #D1D5DB">not sourceable</span>';
      } else {
        tagHtml = '<span class="fin-tag fin-tag-untagged">needs check</span>';
      }
      h += '<div class="fin-prism-pos'+(pend ? ' fin-prism-pending' : '')+'">'
         + '<div class="fin-prism-auth">'+_esc(p.authority || p.tradition || '')
         + tagHtml+'</div>'
         + '<div class="fin-prism-text">'+_esc(p.position || '')+'</div>'
         + (p.basis ? '<div class="fin-prism-basis">'+_esc(_pubClean(p.basis))+'</div>' : '')
         + _paras(p.detail_long)
         + _srcBtns(p.basis, p.internal_ref, p.detail_long)
         + '</div>';
    });
    return h + '</div>';
  }
  function _renderPrism(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var topics = (D.tradIndex && D.tradIndex.divergences) || [];
    var h = '<div class="fin-prism">'
          + '<h1 class="fin-prism-h1">PRISM &#8212; where the traditions differ</h1>'
          + '<p class="fin-prism-intro">One question, seen through every authority and school. '
          + 'Positions are our short summaries, not quotations. Greyed positions are pending a direct citation &#8212; never filled in.</p>';
    if(!topics.length){
      h += '<div class="fin-prism-empty">No comparison topics loaded yet.</div>';
    } else {
      topics.forEach(function(t){
        var regs   = (t.positions||[]).filter(function(p){ return p.authority_type === 'regulator'; });
        var schs   = (t.positions||[]).filter(function(p){ return p.authority_type === 'school'; });
        var others = (t.positions||[]).filter(function(p){ return p.authority_type !== 'regulator' && p.authority_type !== 'school'; });
        var _poss = t.positions || [];
        var _ver = _poss.filter(function(p){ return p.tag === 'verified'; }).length;
        var _cName = (t.contract && _idx.contract[t.contract]) ? _idx.contract[t.contract].name : '';
        h += '<section class="fin-prism-topic" data-prism-topic="'+_esc(t.topic_id||'')+'">'
           + '<div class="fin-prism-q">'+_esc(t.topic || t.topic_id || '')+'</div>'
           + (t.why_it_matters ? '<div class="fin-prism-why">'+_esc(_pubClean(t.why_it_matters))+'</div>' : '')
           + '<div class="fin-prism-summary">'+_poss.length+' positions &#183; '+_ver+' source-checked &#183; '+(_poss.length-_ver)+' not yet checked</div>'
           + '<div class="fin-prism-refs">'
           +   (t.contract ? '<span class="fin-prism-ref fin-prism-cx" data-prism-c="'+_esc(t.contract)+'">&#8594; '+_esc(_cName || t.contract)+'</span>' : '')
           +   (t.standard_refs||[]).map(function(s){ return '<span class="fin-prism-ref">'+_linkifyStandards(s)+'</span>'; }).join('')
           + '</div>'
           + ((t.term_refs && t.term_refs.length) ? '<div class="fin-prism-terms">'+t.term_refs.map(_prismTermChip).join('')+'</div>' : '')
           + _prismCol('Regulators & bodies', regs)
           + _prismCol('Schools', schs)
           + _prismCol('Other', others)
           + '</section>';
      });
    }
    h += '</div>';
    canvas.style.height = '';
    canvas.innerHTML = h;
    _wireStdLinks(canvas);   // standard-code refs (SS/FAS/GS/SOAA) open the STANDARDS reader page
    canvas.querySelectorAll('[data-prism-c]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        F.contract = new Set([this.getAttribute('data-prism-c')]); _syncAllDD(); _setMode('timeline');
      });
    });
    _renderHub();
    if(ro) ro.textContent = topics.length + ' comparison topic' + (topics.length === 1 ? '' : 's');
    // Optional focus from a TRACE "Scholars differ" chip — scroll that topic block into view, then reset.
    if(_prismFocus){
      var _ft = canvas.querySelector('[data-prism-topic="'+_prismFocus+'"]');
      if(_ft && _ft.scrollIntoView) _ft.scrollIntoView({ behavior:'smooth', block:'start' });
      _prismFocus = null;
    }
  }

  // ── PEOPLE + BOOKS pages ─────────────────────────────────────────────────────
  //    PEOPLE = every person USUL names, on one year timeline (century headers, like the Gold Ark timeline).
  //    Sources, joined by exact ids/names only: ladder rows (entity_type 'scholar'), scholars.json (S###),
  //    people_goldark.json (word-for-word Gold Ark records, by app_figure_slug). Nothing is written here.
  //    BOOKS = all books.json rows by year. No images anywhere (Prophets/Companions rule).
  var _plQuery = '', _bkQuery = '', _people = null;
  function _ordinal(n){ var s = ['th','st','nd','rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function _centuryLabel(y){ return (y == null) ? 'Year not known' : (_ordinal(Math.floor((y - 1) / 100) + 1) + ' century CE'); }
  function _yr(v){ var n = parseInt(v, 10); return isNaN(n) ? null : n; }
  // Year in CE from a data value: "1943" -> 1943; "362 AH (972/973 CE)" -> 972; "Not found" -> null; AH-only -> null.
  function _yrCE(v){
    var s = String(v == null ? '' : v), m = s.match(/(\d{3,4})(?:\/\d{1,4})?\s*CE/);
    if(m) return +m[1];
    if(/\bAH\b/.test(s)) return null;
    return _yr(s.replace(/^\s*c\.\s*/i, ''));   // "c. 1949" -> 1949
  }
  // ── Placing people with no birth year (Adam, 26 Nov 2026): no year is shown or guessed. Each is placed
  //    beside the dated person with the SAME kind of dated record closest in time: year of death, else first
  //    degree, master's, doctorate, else a book in our list. Records come only from each person's own
  //    life story / death year / books; for dated people only records inside their own lifetime count.
  var _PL_KINDS = [
    { k:'death',    say:'died' },
    { k:'bachelor', say:'took a first degree', re:/\bbachelor|\bfirst degree|\blaw degree|\bgraduated\b/i },
    { k:'master',   say:'took a master’s degree', re:/\bmaster/i },
    { k:'doctor',   say:'completed a doctorate', re:/\bdoctorate|\bPh\.?D\b/i },
    { k:'book',     say:'wrote a book in our list' }
  ];
  function _plRecords(p){
    var out = {};
    if(p.dod != null && !p.living) out.death = { year:p.dod, text:'' };
    var bio = String((p.gold && (p.gold.bio_full || p.gold.bio)) || (p.fin && p.fin.bio_full) || '');
    bio.split(/(?<=[.!?])\s+/).forEach(function(s){
      if(/\b(born|birth)\b/i.test(s)) return;
      var m = s.match(/\b(1[0-9]{3}|20[0-9]{2})\b(?!\s*AH)/); if(!m) return;
      var y = +m[1];
      if(p.dob != null && y < p.dob + 15) return;
      if(p.dod != null && y > p.dod) return;
      _PL_KINDS.forEach(function(K){
        if(!K.re || !K.re.test(s)) return;
        if(!out[K.k] || y < out[K.k].year) out[K.k] = { year:y, text:s.trim() };
      });
    });
    (p.books || []).forEach(function(b){
      var y = _yr(b.year_ce);
      if(y != null && (!out.book || y < out.book.year)) out.book = { year:y, text:(b.title_english || b.title_original || '') };
    });
    return out;
  }
  function _plPlace(out){
    var dated = out.filter(function(p){ return p.dob != null; }).map(function(p){ return { p:p, r:_plRecords(p) }; });
    out.forEach(function(p){
      p.place = null;
      if(p.dob != null) return;
      var mine = _plRecords(p);
      for(var i = 0; i < _PL_KINDS.length; i++){
        var K = _PL_KINDS[i], r = mine[K.k]; if(!r) continue;
        var best = null;
        dated.forEach(function(d){ var a = d.r[K.k]; if(!a) return; var gap = Math.abs(a.year - r.year); if(!best || gap < best.gap) best = { gap:gap, d:d, a:a }; });
        if(!best) continue;
        p.place = { kind:K, rec:r, anchor:best.d.p, anchorRec:best.a, after:(r.year >= best.a.year) };
        return;
      }
    });
  }
  function _buildPeople(){
    if(_people) return _people;
    var byKey = {}, order = [], nameKey = {};
    function get(key){ if(!byKey[key]){ byKey[key] = { key:key, rows:[], gold:null, fin:null, name:'' }; order.push(key); } return byKey[key]; }
    var lin = (D.lineage || []).filter(function(r){ return r.entity_type === 'scholar' && !/^Classical consensus/i.test(r.name || ''); });
    lin.forEach(function(r){ if(r.app_figure_slug) nameKey[r.name] = 'G:' + r.app_figure_slug; });
    lin.forEach(function(r){
      var key = r.app_figure_slug ? 'G:' + r.app_figure_slug
              : r.finance_scholar_id ? 'S:' + r.finance_scholar_id
              : (nameKey[r.name] || 'N:' + r.name);
      var p = get(key); p.rows.push(r);
      if(!p.name) p.name = r.name;
      if(r.app_figure_slug && D.peopleGold && D.peopleGold[r.app_figure_slug]) p.gold = D.peopleGold[r.app_figure_slug];
    });
    // A scholars.json person joins the ladder person who is the same person: same Gold Ark id, else exactly the same name.
    (D.scholars || []).forEach(function(s){
      var key = (s.figure_id && byKey['G:' + s.figure_id]) ? 'G:' + s.figure_id
              : byKey['N:' + s.name] ? 'N:' + s.name
              : (nameKey[s.name] && byKey[nameKey[s.name]]) ? nameKey[s.name]
              : 'S:' + s.id;
      var p = get(key); p.fin = s; if(!p.name) p.name = s.name;
    });
    var out = order.map(function(k){
      var p = byKey[k], r0 = p.rows[0] || {};
      if(p.gold && p.gold.famous) p.name = p.gold.famous;
      var _fb = p.fin ? _yrCE(p.fin.birth_year) : null, _fd = p.fin ? _yrCE(p.fin.death_year) : null;
      p.dob = p.gold ? _yr(p.gold.dob) : (_fb != null ? _fb : _yr(r0.dob));
      p.dod = p.gold ? _yr(p.gold.dod) : (_fd != null ? _fd : _yr(r0.dod));
      p.living = !!(p.fin && /living/i.test(String(p.fin.death_year || '')));
      p.sort = (p.dob != null) ? p.dob : p.dod;
      var _nf = function(v){ return (v && !/^not found\.?$/i.test(String(v).trim())) ? v : ''; };
      p.sect = r0.sect || _nf(p.fin && p.fin.sect) || '';
      p.school = r0.school || _nf(p.fin && p.fin.madhhab) || '';
      p.movement = r0.movement || '';
      var bk = {}, cs = {};
      p.rows.forEach(function(r){ if(r.contract) cs[r.contract] = 1; _rowBooks(r).forEach(function(b){ bk[b.id] = b; }); });
      if(p.fin) (D.books || []).forEach(function(b){ if(_bookAuthorId(b) === p.fin.id) bk[b.id] = b; });
      var _gid = (k.indexOf('G:') === 0) ? k.slice(2) : (p.fin && p.fin.figure_id) || '';
      if(_gid) (D.books || []).forEach(function(b){ if(b.author_figure_id === _gid) bk[b.id] = b; });
      p.books = Object.keys(bk).map(function(id){ return bk[id]; });
      p.books.forEach(function(b){ (b.contracts_covered || []).forEach(function(c){ cs[c] = 1; }); });
      p.contracts = Object.keys(cs).sort();
      return p;
    });
    out.sort(function(a, b){
      if(a.sort == null && b.sort == null) return a.name.localeCompare(b.name);
      if(a.sort == null) return 1; if(b.sort == null) return -1;
      return (a.sort - b.sort) || a.name.localeCompare(b.name);
    });
    _plPlace(out);
    _people = out;
    return out;
  }
  function _personTradOk(p){
    if(!(F.sect.size || F.school.size || F.movement.size)) return true;
    var st = p.rows.map(function(r){ return _tradState('lineage', r.id); });
    if(p.fin) st.push(_tradState('scholar', p.fin.id));
    return st.some(function(s){ return s !== 'off'; });
  }
  function _contractOk(list){
    if(!F.contract.size) return true;
    return (list || []).some(function(c){ return F.contract.has(c); });
  }
  function _yearsText(p){
    if(p.dob != null && p.living) return p.dob + ' – living';
    if(p.dob != null && p.dod != null) return p.dob + ' – ' + p.dod + ' CE';
    if(p.dod != null) return 'd. ' + p.dod + ' CE';
    if(p.dob != null) return 'b. ' + p.dob + ' CE';
    return 'dates not known';
  }
  function _personRole(p){
    if(p.gold && p.gold.primaryTitle) return p.gold.primaryTitle;
    if(p.fin) return [p.fin.role, p.fin.institution].filter(function(v){ return v && !/^not found\.?$/i.test(String(v).trim()); }).join(' · ');
    var r0 = p.rows[0] || {};
    return [r0.type_app, r0.tradition_app].filter(Boolean).join(' · ');
  }
  function _cChips(list){
    return (list || []).map(function(c){
      if(!_idx.contract[c]) return '<span class="fin-pl-tag">'+_esc(c)+'</span>';   // not a contract id (e.g. 'principle') — plain word, not a link
      return '<span class="fin-pl-chip" data-pl-contract="'+_esc(c)+'" title="Open this contract in LADDER">'+_esc(_idx.contract[c].name || c)+'</span>';
    }).join('');
  }
  // Author for reading: "(classical: Abu Yusuf)" -> "Abu Yusuf"; "(Ottoman commission)" -> "Ottoman commission".
  function _bookAuthorPlain(b){
    var s = String(_bookAuthorLabel(b) || '').replace(/^\(\s*(classical:\s*)?/i, '').replace(/\)\s*$/, '').trim();
    s = s.replace(/\s*[—–-]+\s*not in scholars\.json/i, '');
    if(/^per source doc:/i.test(s)) s = s.replace(/^per source doc:\s*/i, '').replace(/\s*[—–-]+\s*verify\s*$/i, '') + ' (not confirmed)';
    return s;
  }
  function _searchBox(id, val, ph){
    return '<input class="fin-pl-search" id="'+id+'" type="search" placeholder="'+_esc(ph)+'" value="'+_esc(val)+'">';
  }
  function _wirePlCommon(root){
    root.querySelectorAll('[data-pl-contract]').forEach(function(el){
      el.addEventListener('click', function(e){
        e.stopPropagation();
        F.contract = new Set([this.getAttribute('data-pl-contract')]); _syncAllDD(); _setMode('ladder');
      });
    });
    root.querySelectorAll('a[target="_blank"]').forEach(function(a){ a.addEventListener('click', function(e){ e.stopPropagation(); }); });
  }

  // ── Timescale list (PEOPLE + BOOKS) — same idea as the Gold Ark timelines: one row per item, names left,
  //    the year spine (CE · AH) in the middle, tradition lines on the right. A tradition line starts THICK at the
  //    first person of that tradition (birth year) and runs down; every later member joins it with a THIN line.
  //    People with no tradition stated sit on a grey dashed line and stay visible under every tradition filter.
  var TL_ROW = 46, TL_LEFT = 430, TL_LANE0 = 70, TL_LANE_W = 30;
  var _TL_SCHOOL_KEY = { 'Hanafi':'sunni-hanafi', 'Maliki':'sunni-maliki', "Shafi'i":'sunni-shafi', 'Hanbali':'sunni-hanbali' };
  // Tradition of a person for the lines: school first, then Shia, then any other school/movement, then Sunni, else none.
  // Values in the data that say "no tradition" (e.g. "Non-denominational", "N/A (academic)") are not a tradition line.
  var _TL_NONE = /^(n\/a|non-denominational|not found|none|unknown)\b/i;
  function _tlVal(v){ v = String(v || '').trim(); return (v && !_TL_NONE.test(v)) ? v : ''; }
  function _plCat(p){
    var sect = _tlVal(p && p.sect), school = _tlVal(p && p.school), mv = _tlVal(p && p.movement);
    if(_TL_SCHOOL_KEY[school]) return { id:school, label:school, color:TRAD_COLORS[_TL_SCHOOL_KEY[school]] };
    if(sect === 'Shia' || /ja.?fari/i.test(school)) return { id:'Shia', label:'Shia', color:TRAD_COLORS['shia-jafari'] };
    if(school) return { id:school, label:school, color:TRAD_COLORS.other };
    if(mv) return { id:mv, label:mv, color:TRAD_COLORS.other };
    if(sect === 'Sunni') return { id:'Sunni', label:'Sunni (school not stated)', color:TRAD_COLORS.sunni };
    return { id:'', label:'No tradition stated', color:'#9CA3AF', none:true };
  }
  function _plLabels(p){ return [_tlVal(p && p.sect), _tlVal(p && p.school), _tlVal(p && p.movement)].filter(Boolean); }
  // TRADITION filter for these pages: no pick = all; else a person matches any picked sect/school/movement.
  // People with no tradition stated always stay (Adam, 26 Nov 2026).
  function _plTradOk(p){
    var picks = [].concat(Array.from(F.sect), Array.from(F.school), Array.from(F.movement));
    if(!picks.length) return true;
    var L = _plLabels(p);
    if(!L.length) return true;
    return L.some(function(v){ return picks.indexOf(v) !== -1; });
  }
  // Click on a tradition line = pick / unpick that tradition in the TRADITION filter.
  function _plToggleLane(id){
    if(!id) return;
    var set = _tradSet(id);
    if(set.has(id)) set.delete(id); else set.add(id);
    _syncAllDD();
    _renderMode();
  }
  function _tlYears(y){
    if(y == null) return { ce:'', ah:'' };
    return { ce: y + ' CE', ah: (y >= 622) ? (_ceToHijri(y) + ' AH') : '' };
  }
  // items: [{ key, year, html (left label), cat, sel }] in display order. Returns {html, height}.
  function _tlBuild(items, attr, opts){
    opts = opts || {};
    var lanes = [], laneBy = {};
    items.forEach(function(it, i){
      var k = it.cat.none ? '__none' : it.cat.id;
      if(!laneBy[k]){ laneBy[k] = { key:k, cat:it.cat, first:i, rows:[] }; lanes.push(laneBy[k]); }
      laneBy[k].rows.push(i);
    });
    // Named traditions left to right by first appearance; the grey "none" line last.
    lanes.sort(function(a, b){ return (a.key === '__none') - (b.key === '__none') || a.first - b.first; });
    if(opts.noNoneLane) lanes = lanes.filter(function(L){ return L.key !== '__none'; });   // PEOPLE: no grey line (Adam, 26 Nov 2026)
    lanes.forEach(function(L, li){ L.x = TL_LEFT + TL_LANE0 + li * TL_LANE_W; });
    var top = 30, H = top + items.length * TL_ROW + 40, W = TL_LEFT + TL_LANE0 + lanes.length * TL_LANE_W + 40;
    var yOf = function(i){ return top + i * TL_ROW + TL_ROW / 2; };
    var svg = '<svg class="fin-tl-svg" width="'+W+'" height="'+H+'" style="position:absolute;left:0;top:0;overflow:visible">';
    svg += '<line x1="'+TL_LEFT+'" y1="'+(top - 10)+'" x2="'+TL_LEFT+'" y2="'+(H - 20)+'" stroke="#C9A227" stroke-width="5" stroke-linecap="round"/>';
    lanes.forEach(function(L){
      var c = L.cat.color, y0 = yOf(L.first), dash = L.key === '__none' ? ' stroke-dasharray="5 5"' : '';
      var thick = L.key === '__none' ? 2 : 5;
      // first member: thick from the spine, round the corner, down to the end
      svg += '<path d="M '+(TL_LEFT+8)+' '+y0+' L '+(L.x-14)+' '+y0+' Q '+L.x+' '+y0+' '+L.x+' '+(y0+14)+' L '+L.x+' '+(H-20)+'" fill="none" stroke="'+c+'" stroke-width="'+thick+'"'+dash+' stroke-linecap="round"/>';
      L.rows.slice(1).forEach(function(i){
        var y = yOf(i);
        svg += '<path d="M '+(TL_LEFT+8)+' '+y+' L '+(L.x-10)+' '+y+' Q '+L.x+' '+y+' '+L.x+' '+(y+10)+'" fill="none" stroke="'+c+'" stroke-width="1.5" stroke-opacity=".8"/>';
      });
      // wide invisible hit line + rotated name along the thick line
      svg += '<path class="fin-tl-lane" data-tl-lane="'+_esc(L.cat.id)+'" d="M '+L.x+' '+y0+' L '+L.x+' '+(H-20)+'" stroke="transparent" stroke-width="18" fill="none" style="cursor:'+(L.cat.none?'default':'pointer')+'"><title>'+_esc(L.cat.label)+(L.cat.none?'':' — click to show only this tradition')+'</title></path>';
      svg += '<text x="'+(L.x+6)+'" y="'+(y0+22)+'" transform="rotate(90 '+(L.x+6)+' '+(y0+22)+')" fill="'+c+'" font-family="Cinzel,serif" font-size="11" letter-spacing=".08em" font-weight="700" class="fin-tl-lanelbl" data-tl-lane="'+_esc(L.cat.id)+'" style="cursor:'+(L.cat.none?'default':'pointer')+'">'+_esc(L.cat.label.toUpperCase())+' ('+L.rows.length+')</text>';
    });
    svg += '</svg>';
    var rows = '';
    items.forEach(function(it, i){
      var y = top + i * TL_ROW, yr = _tlYears(it.year);
      rows += '<div class="fin-tl-row'+(it.sel ? ' fin-selected' : '')+'" '+attr+'="'+_esc(it.key)+'" style="top:'+y+'px;height:'+TL_ROW+'px;width:'+(TL_LEFT-70)+'px">'+it.html+'</div>'
            + '<div class="fin-tl-yr" style="top:'+y+'px;left:'+(TL_LEFT-66)+'px;height:'+TL_ROW+'px">'+_esc(yr.ce)+(yr.ah ? '<span class="fin-tl-ah">'+_esc(yr.ah)+'</span>' : '')+'</div>'
            + '<span class="fin-tl-dot" style="top:'+(yOf(i)-5)+'px;left:'+(TL_LEFT-5)+'px;background:'+it.cat.color+'"></span>';
    });
    return { html:'<div class="fin-tl" style="position:relative;height:'+H+'px;min-width:'+W+'px">'+svg+rows+'</div>', height:H };
  }
  function _tlWire(canvas){
    canvas.querySelectorAll('[data-tl-lane]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _plToggleLane(this.getAttribute('data-tl-lane')); });
    });
  }
  function _tlPicked(){
    var p = [].concat(Array.from(F.sect), Array.from(F.school), Array.from(F.movement));
    return p.length ? '<div class="fin-pl-count">Showing: '+_esc(p.join(', '))+' + people with no tradition stated. Click a line again, or RESET, to show all.</div>' : '';
  }

  function _renderPeople(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var all = _buildPeople(), q = _plQuery.trim().toLowerCase();
    var list = all.filter(function(p){
      return _plTradOk(p) && (!q || p.name.toLowerCase().indexOf(q) !== -1 || _personRole(p).toLowerCase().indexOf(q) !== -1);
    });
    // Birth year only (Adam). No birth year: placed beside the nearest dated person (_plPlace), no year shown;
    // with no dated record at all: at the end.
    var _k = function(p){
      if(p.dob != null) return [p.dob, 0];
      if(p.place) return [p.place.anchor.dob, p.place.after ? 1 : -1];
      return [Infinity, 0];
    };
    list = list.slice().sort(function(a, b){
      var ka = _k(a), kb = _k(b);
      if(ka[0] === Infinity && kb[0] === Infinity) return a.name.localeCompare(b.name);
      return (ka[0] - kb[0]) || (ka[1] - kb[1]) || a.name.localeCompare(b.name);
    });
    var items = list.map(function(p){
      var role = _personRole(p);
      return { key:p.key, year:p.dob, cat:_plCat(p), sel:!!(_sel && _sel.type==='person' && _sel.id===p.key),
               html:'<div class="fin-tl-name">'+_esc(p.name)+'</div>'+(role ? '<div class="fin-tl-sub">'+_esc(role)+'</div>' : '') };
    });
    var tl = _tlBuild(items, 'data-pl-person', { noNoneLane:true });
    var h = '<div class="fin-pl fin-pl-tl">'
          + '<h1 class="fin-prism-h1">PEOPLE &#8212; who shaped Islamic finance</h1>'
          + _searchBox('fin-pl-q', _plQuery, 'search a name…')
          + '<div class="fin-pl-count">'+list.length+' of '+all.length+' people</div>' + _tlPicked()
          + '</div>' + (list.length ? tl.html : '<div class="fin-prism-empty">No one matches these filters.</div>');
    canvas.style.height = '';
    canvas.innerHTML = h;
    var qi = document.getElementById('fin-pl-q');
    if(qi) qi.addEventListener('input', function(){ _plQuery = this.value; var pos = this.selectionStart; _renderPeople(); var n = document.getElementById('fin-pl-q'); if(n){ n.focus(); n.setSelectionRange(pos, pos); } });
    canvas.querySelectorAll('[data-pl-person]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectPerson(this.getAttribute('data-pl-person')); });
    });
    _tlWire(canvas);
    _wirePlCommon(canvas);
    _renderHub();
    if(ro) ro.textContent = list.length + ' people';
  }
  function _selectPerson(key){
    _sel = { type:'person', id:key };
    document.querySelectorAll('#finance-canvas [data-pl-person]').forEach(function(el){ el.classList.toggle('fin-selected', el.getAttribute('data-pl-person') === key); });
    _renderHub();
  }
  function _personHub(p){
    var trad = [p.sect, p.school, p.movement].filter(Boolean).join(' · ');
    var h = '<div class="fin-hub-head"><span class="fin-hub-title">'+_esc(p.name)+'</span></div>';
    var g = p.gold, f = p.fin;
    // Years as the data words them ("1904 or 1907 (sources disagree)", "362 AH (972/973 CE)"); "Not found" stays visible.
    var _fy = function(v){ return (v == null || v === '') ? '' : String(v); };
    var _pl = function(v){ return v && !/^not found\.?$/i.test(String(v).trim()) ? String(v) : ''; };
    // Only what is known is shown: a "Not found" birth or death year is left out (Adam, 26 Nov 2026).
    var _lp = [];
    if(f && _pl(_fy(f.birth_year))) _lp.push('Born: ' + _fy(f.birth_year));
    if(f && _pl(_fy(f.death_year))) _lp.push(/^living$/i.test(_fy(f.death_year)) ? 'Living' : 'Died: ' + _fy(f.death_year));
    var yrs = g ? [g.dob_s, g.dod_s].filter(Boolean).join(' — ')
            : _lp.length ? _lp.join(' · ')
            : (!f && (p.dob != null || p.dod != null)) ? _yearsText(p) : '';
    if(yrs) h += '<div class="fin-hub-field"><span class="fin-hub-k">Life</span><span class="fin-hub-v">'+_esc(yrs)+'</span></div>';
    if(p.dob == null && p.place){
      var _pr = p.place.rec, _ar = p.place.anchorRec, _K = p.place.kind;
      h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-style:italic;opacity:.85">No year of birth was found in the sources read, so none is shown. '
         + 'Placed on the PEOPLE timeline beside ' + _esc(p.place.anchor.name) + ': both ' + _esc(_K.say) + ' close in time ('
         + _esc(p.place.anchor.name) + ': ' + _ar.year + '; this person: ' + _pr.year
         + (_K.k === 'book' ? ', “' + _esc(_pr.text) + '”' : '') + ').</span></div>';
    } else if(p.dob == null) h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-style:italic;opacity:.8">Listed at the end of the PEOPLE timeline: no year of birth was found in the sources read, and no dated record was found in our data.</span></div>';
    if(f && _pl(f.birth_place)) h += '<div class="fin-hub-field"><span class="fin-hub-k">Born in</span><span class="fin-hub-v">'+_esc(f.birth_place)+'</span></div>';
    if(f && _pl(f.death_place)) h += '<div class="fin-hub-field"><span class="fin-hub-k">Died in</span><span class="fin-hub-v">'+_esc(f.death_place)+'</span></div>';
    var role = _personRole(p);
    if(role) h += '<div class="fin-hub-field"><span class="fin-hub-k">Known as</span><span class="fin-hub-v">'+_esc(role)+'</span></div>';
    if(trad) h += '<div class="fin-hub-field"><span class="fin-hub-k">Tradition</span><span class="fin-hub-v">'+_esc(trad)+'</span></div>';
    if(g && g.city) h += '<div class="fin-hub-field"><span class="fin-hub-k">Place</span><span class="fin-hub-v">'+_esc(g.city)+'</span></div>';
    if(f && _pl(f.nationality)) h += '<div class="fin-hub-field"><span class="fin-hub-k">Country</span><span class="fin-hub-v">'+_esc(f.nationality)+'</span></div>';
    if(f && _pl(f.key_contribution)) h += '<div class="fin-hub-sec">Contribution</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(_pubClean(f.key_contribution))+'</span></div>';
    if(f && _pl(f.controversy)) h += '<div class="fin-hub-sec">Debated</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(_pubClean(f.controversy))+'</span></div>';
    var bio = g ? (g.bio_full || g.bio) : '';
    if(!bio && f && _pl(f.bio_full)){
      bio = f.bio_full;
      h += '<div class="fin-hub-sec">Biography' + (f.figure_id ? ' <span class="fin-pl-tag fin-pl-gold">also in Gold Ark</span>' : '') + '</div>';
      String(bio).split(/\n\s*\n/).forEach(function(par){ if(par.trim()) h += _paras(par.trim(), 'fin-pl-bio'); });
      var _bs = (f.bio_sources || []).filter(function(x){ return x && /^https?:\/\//i.test(x.url || ''); });
      if(!_bs.length && /^https?:\/\//i.test(f.bio_full_url || '')) _bs = [{ url: f.bio_full_url, title: '' }];
      if(_bs.length) h += '<div class="fin-src-row">' + _bs.map(function(x){
        var host = ''; try { host = new URL(x.url).hostname.replace(/^www\./, ''); } catch(e){}
        return '<a class="fin-src-btn" href="'+_esc(x.url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()" title="'+_esc(_pubClean(x.title || ''))+'">Source ↗ '+_esc(host)+'</a>';
      }).join('') + '</div>';
    } else if(bio){
      h += '<div class="fin-hub-sec">Biography</div>';
      String(bio).split(/\n\s*\n/).forEach(function(par){ if(par.trim()) h += '<p class="fin-pl-bio">'+_esc(par.trim())+'</p>'; });
      var src = g.bio_full_url || g.wiki_url || '';
      if(/^https?:\/\//i.test(src)) h += '<div class="fin-hub-field"><a class="fin-pl-src" href="'+_esc(src)+'" target="_blank" rel="noopener">Source ↗</a></div>';
    }
    if(p.rows.length){
      h += '<div class="fin-hub-sec">Where USUL names them</div>';
      p.rows.forEach(function(r){
        var cn = (_idx.contract[r.contract] && _idx.contract[r.contract].name) || r.contract;
        h += '<div class="fin-pl-step" data-pl-contract="'+_esc(r.contract)+'" title="Open this contract in LADDER">'
           + '<div class="fin-pl-step-h">'+_esc(cn)+' · '+_esc(r.stage_label || '')+(r.timeline_year != null ? ' · '+_esc(String(r.timeline_year)) : '')+'</div>'
           + '<div class="fin-pl-step-t">'+_esc(_pubClean(r.detail))+'</div></div>';
      });
    }
    if(p.books.length) h += '<div class="fin-hub-sec">Books</div>' + p.books.map(_bookLineHtml).join('');
    if(!bio && !(f && f.key_contribution) && !p.rows.length) h += '<div class="fin-hub-none">No further information held yet.</div>';
    return h;
  }
  function _bookLineHtml(b){
    var t = (b.title_english && b.title_original && b.title_english !== b.title_original)
          ? _esc(b.title_original) + ' <span style="opacity:.7">(' + _esc(b.title_english) + ')</span>'
          : _esc(b.title_original || b.title_english || '');
    return '<div class="fin-hub-field"><span class="fin-hub-v">' + t + (b.year_ce ? ' <span style="opacity:.7">· '+_esc(b.year_ce)+'</span>' : '') + '</span> '
         + (/^https?:\/\//i.test(b.public_url || '')
            ? '<a class="fin-read-pill" href="'+_esc(b.public_url)+'" target="_blank" rel="noopener">READ</a>'
            : '<span class="fin-hub-chip" style="opacity:.6">no free copy found</span>')
         + '</div>';
  }

  // The PEOPLE entry that wrote a book (exact ids only): USUL person id, else Gold Ark author id.
  function _bookPerson(b){
    var aid = _bookAuthorId(b), ppl = _buildPeople();
    for(var i = 0; i < ppl.length; i++){
      var p = ppl[i];
      if(aid && p.fin && p.fin.id === aid) return p;
      if(b.author_figure_id && (p.key === 'G:' + b.author_figure_id || (p.fin && p.fin.figure_id === b.author_figure_id))) return p;
    }
    return null;
  }
  function _renderBooks(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var all = (D.books || []).slice(), q = _bkQuery.trim().toLowerCase();
    all.sort(function(a, b){
      var ya = _yr(a.year_ce), yb = _yr(b.year_ce);
      if(ya == null && yb == null) return 0; if(ya == null) return 1; if(yb == null) return -1;
      return ya - yb;
    });
    var list = all.filter(function(b){
      var hay = [b.title_original, b.title_english, _bookAuthorPlain(b)].join(' ').toLowerCase();
      var per = _bookPerson(b);
      return _contractOk(b.contracts_covered) && _plTradOk(per || {}) && (!q || hay.indexOf(q) !== -1);
    });
    var free = all.filter(function(b){ return /^https?:\/\//i.test(b.public_url || ''); }).length;
    var items = list.map(function(b){
      var per = _bookPerson(b), t = b.title_original || b.title_english || b.id;
      var sub = (b.title_english && b.title_english !== t) ? b.title_english : '';
      var who = per ? '<span class="fin-pl-link" data-pl-goto="'+_esc(per.key)+'">'+_esc(per.name)+'</span>' : _esc(_bookAuthorPlain(b));
      var read = /^https?:\/\//i.test(b.public_url || '') ? ' <a class="fin-read-pill" href="'+_esc(b.public_url)+'" target="_blank" rel="noopener">READ</a>' : '';
      return { key:b.id, year:_yr(b.year_ce), cat:_plCat(per || {}), sel:!!(_sel && _sel.type==='book' && _sel.id===b.id),
               html:'<div class="fin-tl-name" title="'+_esc(sub)+'">'+_esc(t)+'</div><div class="fin-tl-sub">'+who+read+'</div>' };
    });
    var tl = _tlBuild(items, 'data-bk-book', { noNoneLane:true });
    var h = '<div class="fin-pl fin-pl-tl">'
          + '<h1 class="fin-prism-h1">BOOKS &#8212; the written record of Islamic finance</h1>'
          + '<p class="fin-prism-intro">Classical fiqh works, modern studies and standards, in order of writing. '
          + 'The coloured lines are the tradition of each author. READ opens a free copy in a new tab where one was found ('+free+' of '+all.length+').</p>'
          + _searchBox('fin-bk-q', _bkQuery, 'search a title or author…')
          + '<div class="fin-pl-count">'+list.length+' of '+all.length+' books</div>' + _tlPicked()
          + '</div>' + (list.length ? tl.html : '<div class="fin-prism-empty">No book matches these filters.</div>');
    canvas.style.height = '';
    canvas.innerHTML = h;
    var qi = document.getElementById('fin-bk-q');
    if(qi) qi.addEventListener('input', function(){ _bkQuery = this.value; var pos = this.selectionStart; _renderBooks(); var n = document.getElementById('fin-bk-q'); if(n){ n.focus(); n.setSelectionRange(pos, pos); } });
    canvas.querySelectorAll('[data-bk-book]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectBook(this.getAttribute('data-bk-book')); });
    });
    canvas.querySelectorAll('[data-pl-goto]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); var k = this.getAttribute('data-pl-goto'); _setMode('people'); _selectPerson(k); });
    });
    _tlWire(canvas);
    _wirePlCommon(canvas);
    _renderHub();
    if(ro) ro.textContent = list.length + ' books';
  }
  function _selectBook(id){
    _sel = { type:'book', id:id };
    document.querySelectorAll('#finance-canvas [data-bk-book]').forEach(function(el){ el.classList.toggle('fin-selected', el.getAttribute('data-bk-book') === id); });
    _renderHub();
  }
  function _bookHub(b){
    var h = '<div class="fin-hub-head"><span class="fin-hub-title">'+_esc(b.title_original || b.title_english || b.id)+'</span></div>';
    if(b.title_english && b.title_english !== b.title_original) h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-style:italic">'+_esc(b.title_english)+'</span></div>';
    var aid = _bookAuthorId(b);
    var person = aid ? _buildPeople().filter(function(p){ return p.fin && p.fin.id === aid; })[0] : null;
    if(!person && b.author_figure_id) person = _buildPeople().filter(function(p){
      return p.key === 'G:' + b.author_figure_id || (p.fin && p.fin.figure_id === b.author_figure_id);
    })[0] || null;
    h += '<div class="fin-hub-field"><span class="fin-hub-k">Author</span><span class="fin-hub-v">'
       + (person ? '<span class="fin-pl-link" data-pl-goto="'+_esc(person.key)+'">'+_esc(person.name)+' →</span>' : _esc(_bookAuthorPlain(b)))
       + '</span></div>';
    var when = [b.year_ce ? b.year_ce+' CE' : '', b.year_ah ? b.year_ah+' AH' : ''].filter(Boolean).join(' / ');
    if(when) h += '<div class="fin-hub-field"><span class="fin-hub-k">Written</span><span class="fin-hub-v">'+_esc(when)+'</span></div>';
    if(b.language) h += '<div class="fin-hub-field"><span class="fin-hub-k">Language</span><span class="fin-hub-v">'+_esc(b.language)+'</span></div>';
    if(b.significance) h += '<div class="fin-hub-sec">Why it matters</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(_pubClean(b.significance))+'</span></div>';
    h += _storyHtml(b, 'About this book');
    if(b.contracts_covered && b.contracts_covered.length) h += '<div class="fin-hub-sec">Contracts</div><div class="fin-pl-chips">'+_cChips(b.contracts_covered)+'</div>';
    if(b.quran_refs && b.quran_refs.length){
      h += '<div class="fin-hub-sec">Qur\'an in this book</div>';
      b.quran_refs.forEach(function(qr){
        h += '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(qr.verse)+_finVerseTag(qr.verse)+(qr.where ? '<br><span style="opacity:.75">'+_esc(qr.where)+'</span>' : '')+'</span></div>';
      });
    }
    h += '<div class="fin-hub-sec">Read</div>' + (/^https?:\/\//i.test(b.public_url || '')
          ? '<div class="fin-hub-field"><a class="fin-read-pill" href="'+_esc(b.public_url)+'" target="_blank" rel="noopener">READ</a></div>'
          : '<div class="fin-hub-none">No free copy found yet.</div>');
    var conf = _conf(b.assurance);
    h += '<div class="fin-hub-sec">Our entry</div><div class="fin-hub-chips"><span class="fin-badge fin-badge-'+conf.key+'">'+conf.label+'</span></div>';
    return h;
  }

  // ── TRACE mode — "from today back to the Qur'an" ──────────────────────────
  //    Search any modern term → one vertical journey card, newest first:
  //    TODAY → STANDARDS TODAY → PARENT CONTRACT → DATED HISTORY → QUR'ANIC ORIGIN.
  //    Reuses existing helpers only (_esc, _conf, _linkifyStandards, _selChips,
  //    _termOriginYear/_termLatestYear, _finOpenVerse, _select). No new data, no fetches.
  var _traceQuery = '', _traceSelId = null;
  var _prismFocus = null;   // DV## topic id to scroll to when PRISM next renders (set from TRACE)
  var _traceDocClick = null; // outside-click closer for the TRACE filter dropdowns
  var _traceRowSel = null;   // id of the selected DATED HISTORY lineage row (gold border)

  // Standard codes covered by the currently selected jurisdiction(s) — reuses SETTINGS'
  // JURIS selection and the same _jxCodes regulator/family matching that sets the vetting scope.
  function _traceJurisCodes(){
    var codes = new Set();
    (D.juris || []).forEach(function(j){ if(JURIS.has(j.id)) _jxCodes(j).forEach(function(c){ codes.add(c); }); });
    return codes;
  }
  // Display names of the selected jurisdiction(s), in data order.
  function _traceJurisNames(){
    return (D.juris || []).filter(function(j){ return JURIS.has(j.id); })
      .map(function(j){ return j.name || j.id; }).join(', ');
  }
  // Parse a tracker-style code ("SS 8", "FAS 3", "GS 16") out of a standard display string.
  function _traceStdCode(name){
    var m = String(name||'').match(/\b(SS|FAS|GS|SOAA|ASIFI|IFSB|GN|TN|PD|SG|HSA)\b[\s-]*(\d+)/i);
    return m ? (m[1].toUpperCase() + ' ' + m[2]) : null;
  }

  // A Qur'an-layer row (D.qlayer) by its Q## id — the origin verses come from here.
  function _traceQRow(qid){
    var rows = (D.qlayer && D.qlayer.rows) || [];
    for(var i=0;i<rows.length;i++){ if(rows[i] && rows[i].id === qid) return rows[i]; }
    return null;
  }
  // Up to 12 D.terms matching term_english or term_arabic (case-insensitive substring).
  function _traceMatch(q){
    q = String(q||'').trim().toLowerCase();
    if(!q) return [];
    var out = [];
    (D.terms||[]).forEach(function(t){
      if(out.length >= 12) return;
      var en = String(t.term_english||'').toLowerCase();
      var ar = String(t.term_arabic||'').toLowerCase();
      if(en.indexOf(q) !== -1 || ar.indexOf(q) !== -1) out.push(t);
    });
    return out;
  }
  function _traceResultsHtml(list){
    if(!list.length) return '<div class="fin-trace-none">No matching terms.</div>';
    return list.map(function(t){
      return '<div class="fin-trace-res'+(t.id===_traceSelId?' on':'')+'" data-trace-term="'+_esc(t.id)+'">'
        + '<span class="fin-trace-res-en">'+_esc(t.term_english||t.id)+'</span>'
        + (t.term_arabic ? '<span class="fin-trace-res-ar">'+_esc(t.term_arabic)+'</span>' : '')
        + '<span class="fin-trace-res-yr">'+_esc(t.earliest_date_ce==null?'':t.earliest_date_ce)+'</span>'
        + '</div>';
    }).join('');
  }
  // The journey card for one selected term — full-width layout: a compact top row (TODAY +
  // PARENT CONTRACT + scholars-differ), then STANDARDS grid, DATED HISTORY, QUR'ANIC ORIGIN grid.
  // "source-checked 14 July 2026" — the date only, never our file name.
  function _stdCheckedLine(v){
    var m = String(v || '').match(/(\d{4})-(\d{2})-(\d{2})/);
    if(!m) return 'source-checked (date not recorded)';
    var MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    return 'source-checked ' + Number(m[3]) + ' ' + MON[Number(m[2]) - 1] + ' ' + m[1];
  }
  function _firstRec(v){   // "14th c. (earlier use reported)" -> "14th c. CE (earlier use reported)"
    if(v == null) return '—';
    var m = String(v).match(/^(.*?\d.*?)(\s*\([^)]*\))$/);
    return m ? m[1] + ' CE' + m[2] : v + ' CE';
  }
  function _traceJourneyHtml(t){
    var conf = _conf(t.assurance);
    var pc = String(t.parent_contract||'');
    var cm = pc.match(/C\d{2}/); var cc = cm ? cm[0] : null;

    var h = '<div class="fin-trace-journey">';

    // ── TOP ROW — TODAY (left) + PARENT CONTRACT (beside it on wide screens) ──
    h += '<div class="fin-trace-top">';
    // 1) TODAY — english + arabic + assurance chip + first-recorded line + earliest source.
    h += '<section class="fin-trace-sec fin-trace-today"><div class="fin-trace-sec-h">TODAY</div>'
       + '<div class="fin-trace-term-line">'
       +   '<span class="fin-trace-term-en">'+_esc(t.term_english||t.id)+'</span>'
       +   (t.term_arabic ? '<span class="fin-trace-term-ar">'+_esc(t.term_arabic)+'</span>' : '')
       +   '<span class="fin-badge fin-badge-'+conf.key+'">'+conf.label+'</span>'
       + '</div>'
       + '<div class="fin-trace-first">first recorded: '+(_isUnresolved(t.earliest_date_ce) ? 'not yet verified' : _esc(_firstRec(t.earliest_date_ce)))+'</div>'
       + ((t.earliest_source && !_isUnresolved(t.earliest_source)) ? '<div class="fin-trace-src">'+_esc(_pubClean(t.earliest_source))+'</div>' : '')
       + '</section>';
    // 3) PARENT CONTRACT — parse a C## out of the (messy) parent_contract string.
    h += '<section class="fin-trace-sec fin-trace-parent"><div class="fin-trace-sec-h">PARENT CONTRACT</div>';
    if(cc){
      var cname = (_idx.contract[cc]||{}).name || cc;
      h += '<div class="fin-hub-chips">'+_selChips([{kind:'contract', id:cc, label:cname}])
         + (_idx.contract[cc] ? '<button type="button" class="fin-trace-ladder" data-trace-ladder="'+_esc(cc)+'">OPEN LADDER</button>' : '')+'</div>';
    } else {
      h += '<div class="fin-trace-src">'+_esc(pc||'—')+'</div>';
    }
    h += '</section>';
    h += '</div>';   // .fin-trace-top

    // "Scholars differ" — divergence topics whose term_refs include this term, or whose
    // contract equals its parsed C##. Amber chip → opens PRISM focused on that topic.
    var _divs = (D.tradIndex && D.tradIndex.divergences) || [];
    var _matched = _divs.filter(function(dv){
      return ((dv.term_refs||[]).indexOf(t.id) !== -1) || (cc && dv.contract === cc);
    });
    if(_matched.length){
      h += '<div class="fin-trace-diverge-row">';
      _matched.forEach(function(dv){
        h += '<div class="fin-trace-diverge" data-prism-topic="'+_esc(dv.topic_id||'')+'" title="Open in PRISM">'
           + '⚖ Scholars differ: '+_esc(dv.topic||dv.topic_id||'')+' →</div>';
      });
      h += '</div>';
    }

    // 2) STANDARDS TODAY — each standard a card, laid out in a responsive grid.
    //    Each is tagged in-/out-of-scope for the SETTINGS jurisdiction selection
    //    (JURIS + _jxCodes — the same regulator/family matching the vetting scope uses).
    var srefs = (t.enrichment && t.enrichment.standard_refs) || [];
    h += '<section class="fin-trace-sec"><div class="fin-trace-sec-h">STANDARDS TODAY</div>';
    h += '<div class="fin-trace-juris-note">Jurisdiction scope: '+_esc(_traceJurisNames() || 'none selected')+'</div>';
    if(srefs.length){
      var _jCodes = _traceJurisCodes();
      h += '<div class="fin-trace-std-grid">';
      srefs.forEach(function(sr){
        var _sc = _traceStdCode(sr.standard || '');
        var _inScope = _sc ? _jCodes.has(_sc) : false;
        h += '<div class="fin-trace-std'+(_inScope ? '' : ' fin-trace-std-out')+'">';
        h += '<div class="fin-term-std-name">'+_linkifyStandards(sr.standard||'')
           + (_inScope ? '' : '<span class="fin-tag fin-trace-std-outchip">outside selected jurisdiction</span>')
           + '</div>';
        (sr.clauses||[]).forEach(function(cl){ h += '<div class="fin-term-std-clause">'+_esc(cl)+'</div>'; });
        if(sr.verified) h += '<div class="fin-term-std-ver">'+_esc(_stdCheckedLine(sr.verified))+'</div>';
        h += '</div>';
      });
      h += '</div>';
    } else {
      h += '<div class="fin-hub-none">No modern standard clauses linked yet.</div>';
    }
    h += '</section>';

    // Sections 4 & 5 only exist when a C## resolved.
    if(cc){
      // 4) DATED HISTORY — all lineage rows for this contract, undated/nulls first.
      var oy = _termOriginYear(t); if(oy == null) oy = _termLatestYear(t);
      var rows = (D.lineage||[]).filter(function(r){ return r.contract === cc; }).slice();
      rows.sort(function(a,b){
        var ay = a.timeline_year, by = b.timeline_year;
        if(ay == null && by == null) return 0;
        if(ay == null) return -1;           // nulls / undated first
        if(by == null) return 1;
        return ay - by;
      });
      // Closest recorded step BEFORE the term: the max timeline_year <= the term's origin year.
      var closestYr = null;
      if(oy != null){
        rows.forEach(function(r){
          if(r.timeline_year != null && r.timeline_year <= oy && (closestYr == null || r.timeline_year > closestYr)) closestYr = r.timeline_year;
        });
      }
      h += '<section class="fin-trace-sec"><div class="fin-trace-sec-h">DATED HISTORY</div>';
      // TRADITION filter active → one small line naming the selection (steps not attributed to it are greyed).
      var _tradActive = !!(F.sect.size || F.school.size || F.movement.size);
      if(_tradActive){
        var _tradLabels = [].concat(Array.from(F.sect), Array.from(F.school), Array.from(F.movement));
        h += '<div class="fin-trace-trad-note">Viewing through: '+_esc(_tradLabels.join(', '))
           + ' &#8212; greyed steps are not attributed to this selection.</div>';
      }
      if(!rows.length){
        h += '<div class="fin-hub-none">No dated lineage rows for this contract.</div>';
      } else {
        rows.forEach(function(r){
          var isHit = (closestYr != null && r.timeline_year === closestYr);
          // Reuse TIMELINE's tradition machinery: 'all' | 'match' | 'off' | 'untagged'.
          var ts = _tradState('lineage', r.id);
          var trCls = (ts === 'off') ? ' fin-trace-hrow-off' : (ts === 'match') ? ' fin-trace-hrow-trad' : '';
          // Clickable when the row has an id → opens TIMELINE's lineage hub (_selectRow). Selected → gold border.
          var canClk = !!r.id;
          var clkCls = canClk ? ' clk' : '';
          var selCls = (canClk && _traceRowSel && r.id === _traceRowSel) ? ' fin-trace-hrow-sel' : '';
          var clkAttr = canClk ? ' data-trace-lineage="'+_esc(r.id)+'"' : '';
          var yr = (r.timeline_year != null) ? String(r.timeline_year)
                 : (r.stage === 'quran' ? 'undated by rule' : '—');
          h += '<div class="fin-trace-hrow'+clkCls+(isHit?' fin-trace-hrow-hit':'')+trCls+selCls+'"'+clkAttr+'>'
             + '<span class="fin-trace-hrow-yr">'+_esc(yr)+'</span>'
             + '<span class="fin-trace-hrow-stage">'+_esc(r.stage_label||'')+'</span>'
             + '<span class="fin-trace-hrow-name">'+_esc(r.name||'')+'</span>'
             + (r.sect ? '<span class="fin-trace-hrow-sect">'+_esc(r.sect)+'</span>' : '')
             + ((ts === 'untagged') ? '<span class="fin-tag fin-tag-untagged">untagged</span>' : '')
             + '</div>'
             + (isHit ? '<div class="fin-trace-hrow-flag">closest recorded step before this term</div>' : '');
        });
      }
      h += '</section>';

      // 5) QUR'ANIC ORIGIN — q_to_c_map links for this contract; verses from the Q-layer row.
      var qrow = (D.qToCById && D.qToCById[cc]) || null;
      var links = (qrow && qrow.links) || [];
      h += '<section class="fin-trace-sec fin-trace-origin"><div class="fin-trace-sec-h">QUR\'ANIC ORIGIN</div>';
      if(!links.length){
        h += '<div class="fin-hub-none">No sourced Qur\'anic origin link for this contract.</div>';
      } else {
        links.forEach(function(lk){
          var a = String(lk.assurance||'').toLowerCase();
          var qw = _traceQRow(lk.quran_word_id);
          var lab = qw ? ((qw.arabic ? qw.arabic + ' ' : '') + (qw.english || '')).trim() : lk.quran_word_id;
          var cls = 'fin-hub-chip' + (a === 'plausible' ? ' fin-qc-plausible' : (a === 'illustrative' ? ' fin-qc-illustrative' : ''));
          // Clickable when the word exists in D.qlayer → opens the word's hub card (same as HOME).
          var _estCss = (a === 'established') ? 'color:#2ECC71;border-color:rgba(46,204,113,0.5);background:rgba(46,204,113,0.08);' : '';
          var _css = _estCss + (qw ? 'cursor:pointer;' : '');
          var _qAttr = qw ? ' data-trace-qword="'+_esc(lk.quran_word_id)+'"' : '';
          h += '<div class="fin-hub-chips"><span class="'+cls+'"'+_qAttr+(_css?' style="'+_css+'"':'')+' title="'+_esc(_qcNote(lk.note))+'">'+_esc(lab||lk.quran_word_id)+'</span></div>';
          if((a === 'plausible' || a === 'illustrative') && lk.note){ h += '<div class="fin-qc-note">'+_esc(_qcNote(lk.note))+'</div>'; }
          var _vhtml = '';
          ((qw && qw.verse_refs) || []).forEach(function(v){
            var ref = (v && v.ref != null) ? String(v.ref) : String(v);
            var p = ref.split(':'); var S = p[0], A = p.slice(1).join(':');
            _vhtml += '<div class="fin-q-card"><div class="fin-q-line">'
              + '<span class="fin-q-ref">Qur\'an '+_esc(S)+':'+_esc(A)+'</span>'
              + '<a class="fin-q-read" href="#start?surah='+_esc(S)+'&verse='+_esc(A)+'" data-s="'+_esc(S)+'" data-a="'+_esc(A)+'">READ</a>'
              + '</div></div>';
          });
          if(_vhtml) h += '<div class="fin-trace-q-grid">'+_vhtml+'</div>';
        });
      }
      h += '</section>';
    }

    h += '</div>';
    return h;
  }
  // ── TRACE's own in-page filter row — three compact bv-dd dropdowns (same component as the
  //    toolbar), writing to the SAME shared state: Tradition/School → F.sect / F.school (so
  //    _tradState works unchanged); Jurisdiction → JURIS (+ _applyJuris, the state SETTINGS reads).
  function _traceFiltersHtml(){
    // Only labels actually present in the tradition data (honest — same _tradCount SETTINGS uses). Sorted A–Z.
    var sects   = SECTS.filter(function(s){ return _tradCount(s) > 0; }).slice().sort(function(a,b){ return a.localeCompare(b); });
    var schools = SCHOOLS.filter(function(s){ return _tradCount(s) > 0; }).slice().sort(function(a,b){ return a.localeCompare(b); });
    // Jurisdictions A–Z, with "International (AAOIFI baseline)" pinned first.
    var jopts = (D.juris||[]).map(function(j){ return {val:j.id, label:(j.name||j.id)}; }).sort(function(a,b){
      var pa = (a.label === 'International (AAOIFI baseline)') ? 0 : 1;
      var pb = (b.label === 'International (AAOIFI baseline)') ? 0 : 1;
      return (pa !== pb) ? (pa - pb) : a.label.localeCompare(b.label);
    });
    var h = '';
    h += _ddHtml('tracetrad','TRADITION',  sects.map(function(s){ return {val:s, label:s, count:_tradCount(s)}; }), {});
    h += _ddHtml('traceschool','SCHOOL',   schools.map(function(s){ return {val:s, label:s, count:_tradCount(s)}; }), {});
    h += _ddHtml('tracejuris','JURISDICTION', jopts, {});
    h += '<span class="fin-trace-fclear" data-trace-filter-clear="1">clear filters</span>';
    return h;
  }
  // Which shared set a TRACE dropdown value belongs to (jurisdiction handled via JURIS).
  function _traceDDHas(dd, v){ return dd==='tracejuris' ? JURIS.has(v) : dd==='tracetrad' ? F.sect.has(v) : F.school.has(v); }
  // Mark checked rows + the active-count on the button for one TRACE dropdown (mirrors _syncDD).
  function _traceSyncDD(wrap){
    var dd = wrap.getAttribute('data-dd'), count = 0;
    wrap.querySelectorAll('.bv-ck-row').forEach(function(r){
      var on = _traceDDHas(dd, r.getAttribute('data-val'));
      if(on) count++;
      r.classList.toggle('checked', on);
      var ck = r.querySelector('.bv-ck'); if(ck) ck.classList.toggle('on', on);
    });
    var btn = wrap.querySelector('.bv-dd-btn'), base = btn.getAttribute('data-base');
    btn.innerHTML = _esc(base)+(count?' ('+count+')':'')+' <span style="opacity:.6">▾</span>';
  }
  // After any filter change, re-render only the current journey (dropdowns stay open for multi-select).
  function _traceApplyFilters(){
    if(_traceSelId) _traceRenderJourney(_traceSelId);
    _syncAllDD();   // keep the (hidden) toolbar dropdowns reflecting F.sect / F.school
  }
  function _wireTraceFilters(box){
    if(!box) return;
    box.querySelectorAll('.bv-dd-wrap').forEach(function(wrap){
      var dd = wrap.getAttribute('data-dd');
      var btn = wrap.querySelector('.bv-dd-btn'), panel = wrap.querySelector('.bv-dd-panel');
      _traceSyncDD(wrap);   // initial checked state + count
      btn.addEventListener('click', function(e){ e.stopPropagation();
        var open = panel.classList.contains('open');
        box.querySelectorAll('.bv-dd-panel.open').forEach(function(p){ p.classList.remove('open'); });
        if(!open) panel.classList.add('open');
      });
      panel.addEventListener('click', function(e){ e.stopPropagation(); });
      wrap.querySelectorAll('.bv-ck-row').forEach(function(row){
        row.addEventListener('click', function(){
          var v = this.getAttribute('data-val');
          if(dd === 'tracejuris'){ if(JURIS.has(v)) JURIS.delete(v); else JURIS.add(v); _applyJuris(); }
          else { var set = (dd==='tracetrad') ? F.sect : F.school; if(set.has(v)) set.delete(v); else set.add(v); }
          _traceSyncDD(wrap);
          _traceApplyFilters();
        });
      });
    });
    box.querySelectorAll('[data-trace-filter-clear]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        F.sect.clear(); F.school.clear(); JURIS.clear(); _applyJuris();
        box.querySelectorAll('.bv-dd-wrap').forEach(_traceSyncDD);
        _traceApplyFilters();
      });
    });
    // Outside-click closes any open TRACE dropdown (the toolbar's _docClick only covers the toolbar).
    if(_traceDocClick) document.removeEventListener('click', _traceDocClick);
    _traceDocClick = function(){ var fb = document.getElementById('fin-trace-filters');
      if(fb) fb.querySelectorAll('.bv-dd-panel.open').forEach(function(p){ p.classList.remove('open'); }); };
    document.addEventListener('click', _traceDocClick);
  }

  // The small gold "selected" chip shown under the search box once a term is picked
  // (term_english + arabic + an "×" to clear). Inline-styled so no CSS file changes.
  function _traceSelChipHtml(){
    var t = _traceSelId && _idx.term[_traceSelId];
    if(!t) return '';
    return '<span class="fin-trace-selchip" style="display:inline-flex;align-items:center;gap:8px;padding:5px 6px 5px 12px;border:1px solid var(--gold,#D4AF37);border-radius:16px;background:rgba(212,175,55,.12);">'
      + '<span style="font-family:\'Source Sans 3\',sans-serif;font-weight:600;font-size:13px;color:#E8C977;">'+_esc(t.term_english||t.id)+'</span>'
      + (t.term_arabic ? '<span style="font-family:\'Crimson Pro\',serif;font-size:13px;color:#C9BFA8;direction:rtl;">'+_esc(t.term_arabic)+'</span>' : '')
      + '<span class="fin-trace-selchip-x" data-trace-clear="1" title="Clear" style="cursor:pointer;display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:50%;background:rgba(201,162,74,.28);color:#E8C977;font-size:13px;line-height:1;">×</span>'
      + '</span>';
  }
  function _traceRenderResults(){
    var box     = document.getElementById('fin-trace-results');
    var chipBox = document.getElementById('fin-trace-selchip');
    // Selection active → collapse the results list, show only the selected-term chip.
    if(chipBox) chipBox.innerHTML = _traceSelId ? _traceSelChipHtml() : '';
    if(box){
      if(_traceSelId){
        box.innerHTML = '';   // hide all result rows while a term is selected
      } else {
        box.innerHTML = _traceResultsHtml(_traceMatch(_traceQuery));
        box.querySelectorAll('[data-trace-term]').forEach(function(el){
          el.addEventListener('click', function(e){ e.stopPropagation();
            _traceSelId = el.getAttribute('data-trace-term'); _traceRowSel = null;
            _traceRenderResults(); _traceRenderJourney(_traceSelId);
            _selectTerm(_traceSelId);   // CHANGE 2 — term's own details card appears in the hub immediately
          });
        });
      }
    }
    // "×" on the chip → clear the selection and bring the live results back.
    if(chipBox){
      chipBox.querySelectorAll('[data-trace-clear]').forEach(function(el){
        el.addEventListener('click', function(e){ e.stopPropagation(); _traceSelId = null; _traceRenderResults(); });
      });
    }
  }
  function _traceRenderJourney(tid){
    var box = document.getElementById('fin-trace-journey'); if(!box) return;
    var t = _idx.term[tid]; if(!t){ box.innerHTML = ''; return; }
    box.innerHTML = _traceJourneyHtml(t);
    _wireStdLinks(box);   // SS/FAS/GS/SOAA refs open the STANDARDS reader
    _wireFinJumps(box);   // verse/hadith jump affordances (if any)
    // Contract chip → open the contract's details in the hub (same wiring the hub uses).
    box.querySelectorAll('[data-sel-kind]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _select(el.getAttribute('data-sel-kind'), el.getAttribute('data-sel-id')); });
    });
    // OPEN LADDER → the LADDER page with this contract selected.
    box.querySelectorAll('[data-trace-ladder]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        F.contract = new Set([el.getAttribute('data-trace-ladder')]); _syncAllDD(); _setMode('ladder');
      });
    });
    // READ pills → open the verse in START (mirrors the contract panel's behaviour).
    box.querySelectorAll('.fin-q-read').forEach(function(a){
      if(!a.hasAttribute('data-s')) return;
      a.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); _finOpenVerse(a.getAttribute('data-s')+':'+a.getAttribute('data-a')); });
    });
    // "Scholars differ" chip → open PRISM, focused on the topic (scrolled into view there).
    box.querySelectorAll('[data-prism-topic]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        _prismFocus = el.getAttribute('data-prism-topic'); _setMode('prism');
      });
    });
    // DATED HISTORY row → the SAME lineage hub TIMELINE shows (_selectRow → _renderLadderHub). Gold selected border.
    _traceEnsureRowStyle();
    box.querySelectorAll('[data-trace-lineage]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        var id = el.getAttribute('data-trace-lineage');
        box.querySelectorAll('.fin-trace-hrow-sel').forEach(function(r){ r.classList.remove('fin-trace-hrow-sel'); });
        el.classList.add('fin-trace-hrow-sel');
        _traceRowSel = id;
        _selectRow('lineage', id);   // reuse TIMELINE's lineage hub renderer + wiring
        _traceAddHubBack();          // "← back to term" restores the term's own card
      });
    });
    // QUR'ANIC ORIGIN word chip → that word's hub card (same as HOME's word selection).
    box.querySelectorAll('[data-trace-qword]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectQWord(el.getAttribute('data-trace-qword')); _traceAddHubBack(); });
    });
  }
  // After a row/word drill-down replaces the hub, prepend a "← back to term" link that restores
  // the selected term's own details card (_selectTerm → _hubTerm). TRACE-only; TIMELINE/HOME untouched.
  function _traceAddHubBack(){
    var hub = document.getElementById('finance-hub'); if(!hub || !_traceSelId) return;
    var t = _idx.term[_traceSelId]; if(!t) return;
    var bar = document.createElement('div');
    bar.className = 'fin-trace-hubback';
    bar.innerHTML = '<span class="fin-trace-hubback-link">&#8592; back to '+_esc(t.term_english||t.id)+'</span>';
    bar.querySelector('.fin-trace-hubback-link').addEventListener('click', function(e){ e.stopPropagation(); _selectTerm(_traceSelId); });
    hub.insertBefore(bar, hub.firstChild);
  }
  // Hover + selected styling for clickable DATED HISTORY rows (injected once — no finance.css change).
  function _traceEnsureRowStyle(){
    if(document.getElementById('fin-trace-hrow-style')) return;
    var st = document.createElement('style');
    st.id = 'fin-trace-hrow-style';
    st.textContent =
        '.fin-trace-hrow.clk{cursor:pointer;transition:background .12s;}'
      + '.fin-trace-hrow.clk:hover{background:rgba(212,175,55,.08);}'
      + '.fin-trace-hrow.fin-trace-hrow-sel{border-left-color:var(--gold,#D4AF37);background:rgba(212,175,55,.12);}';
    document.head.appendChild(st);
  }
  function _renderTrace(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var h = '<div class="fin-trace-page">'
          + '<div class="fin-trace-head">'
          +   '<h1 class="fin-trace-h1">TRACE &#8212; from today back to the Qur\'an</h1>'
          +   '<p class="fin-trace-sub">Search any modern term and follow it to its origin.</p>'
          + '</div>'
          + '<input type="text" id="fin-trace-search" class="fin-trace-search" placeholder="Search a term (e.g. murabaha, guarantee, ijara)…" autocomplete="off">'
          + '<div class="fin-trace-filters" id="fin-trace-filters"></div>'
          + '<div class="fin-trace-selchip-wrap" id="fin-trace-selchip"></div>'
          + '<div class="fin-trace-results" id="fin-trace-results"></div>'
          + '<div class="fin-trace-journey-wrap" id="fin-trace-journey"></div>'
          + '</div>';
    canvas.style.height = '';
    canvas.innerHTML = h;
    var input = canvas.querySelector('#fin-trace-search');
    if(input){
      input.value = _traceQuery || '';
      // Typing again clears the selection chip and brings the live results back.
      input.addEventListener('input', function(){ _traceQuery = this.value; _traceSelId = null; _traceRenderResults(); });
    }
    var fbar = canvas.querySelector('#fin-trace-filters');
    if(fbar){ fbar.innerHTML = _traceFiltersHtml(); _wireTraceFilters(fbar); }
    _traceRenderResults();
    if(_traceSelId && _idx.term[_traceSelId]){ _traceRenderJourney(_traceSelId); _selectTerm(_traceSelId); }  // term card in the hub by default
    else { _renderHub(); }   // no term picked → the TRACE hint
    if(ro) ro.textContent = (D.terms||[]).length + ' terms searchable';
  }

  // ── HOME mode — "Financial words of the Qur'an" (the undated ceiling) ──
  //    A scrolling page of the Qur'an-word layer, three tier shelves. No years anywhere.
  // trace_status chip: capitalise first letter; traced → green tone, anything else → amber tone.
  function _traceChip(ts){
    var s = String(ts || ''); if(!s) return '';
    var MAP = { traced:'Traced', partial:'Partial', traced_from_hadith:'From hadith', origin_clear_no_modern_standard:'Origin clear' };
    var lbl = MAP[s] || (s.charAt(0).toUpperCase() + s.slice(1).replace(/_/g,' '));
    var cls = (s === 'traced') ? 'fin-trace-traced' : 'fin-trace-partial';
    return '<span class="fin-q-trace '+cls+'" title="'+_esc(s)+'">'+_esc(lbl)+'</span>';
  }
  function _renderHome(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    _qSel = null;
    var ql = D && D.qlayer;
    var words = (ql && ql.rows) || [], tiers = (ql && ql.tiers) || {};

    if(!words.length){
      canvas.style.height = '';
      if(ro) ro.textContent = '';
      canvas.innerHTML = '<div class="fin-empty">The Qur\'an-word layer is empty.</div>';
      _renderHub();
      return;
    }

    var _nQ = words.filter(function(w){ return (w.verse_refs || []).length; }).length, _nH = words.length - _nQ;   // words with no verse come from hadith
    var h = '<div class="fin-home">';
    // Page header — no years, ever, on this page.
    h += '<div class="fin-home-head">'
       + '<div class="fin-home-title">Financial words of the Qur\'an and hadith</div>'
       + '<div class="fin-home-sub">The undated ceiling — every trace starts here.</div>'
       + '</div>';
    var _nC = (D.contracts||[]).length, _nT = (D.terms||[]).length, _nS = (D.tracker && D.tracker.counts && D.tracker.counts.total_rows) || 0;
    h += '<div class="fin-home-stats">'
       + '<span class="fin-home-stat"><b>'+_nQ+'</b> Qur\'an words</span>'
       + '<span class="fin-home-stat"><b>'+_nH+'</b> hadith words</span>'
       + '<span class="fin-home-stat"><b>'+_nC+'</b> contracts</span>'
       + '<span class="fin-home-stat"><b>'+_nT+'</b> fiqh terms</span>'
       + '<span class="fin-home-stat"><b>'+_nS+'</b> standards mapped</span>'
       + '</div>';

    // Three shelves in tier order A, B, C.
    ['A','B','C'].forEach(function(tier){
      var tw = words.filter(function(w){ return w.tier === tier; });
      if(!tw.length) return;
      h += '<div class="fin-home-shelf"><div class="fin-shelf-head">'
         + '<span class="fin-shelf-title">Tier '+_esc(tier)+'</span>'
         + (tiers[tier] ? '<span class="fin-shelf-desc">'+_esc(tiers[tier])+'</span>' : '')
         + '</div><div class="fin-home-grid">';
      tw.forEach(function(w){
        var n = (w.verse_refs || []).length;
        // READ pill: ON (glowing, opens the first verse) when a cited verse root exists;
        // OFF (pale, inert) when 0 verses. State carried by the .fin-read-off class only.
        var readPill = n
          ? '<span class="fin-word-read" data-fin-verse="'+_esc(w.verse_refs[0].ref)+'">READ</span>'
          : '<span class="fin-word-read fin-read-off" title="No direct Qur\'an verse — this concept is traced via hadith / standards">no verse</span>';
        h += '<div class="fin-q-card fin-word-card'+(_qSel === w.id ? ' sel' : '')+'" data-qid="'+_esc(w.id)+'">'
           + '<div class="fin-word-ar">'+_esc(w.arabic)+'</div>'
           + '<div class="fin-word-en">'+_esc(w.english)+'</div>'
           + '<div class="fin-word-count">'+n+' verse'+(n === 1 ? '' : 's')+'</div>'
           + readPill
           + _traceChip(w.trace_status)
           + '</div>';   // word code (Q01…) no longer shown to readers (Adam, 27 Nov 2026)
      });
      h += '</div></div>';
    });

    // CONTRACTS shelf — a front-door card per root contract (id order C01..C10). Term counts come
    // straight from the data (_termContracts over D.terms); the 4px left border is the contract colour.
    if(D.contracts && D.contracts.length){
      h += '<div class="fin-home-shelf"><div class="fin-shelf-head">'
         + '<span class="fin-shelf-title">Contracts</span>'
         + '<span class="fin-shelf-desc">The ten root contracts — every term descends from one.</span>'
         + '</div><div class="fin-home-grid">';
      D.contracts.slice().sort(function(a,b){ return String(a.id).localeCompare(String(b.id)); }).forEach(function(cn){
        var col = CONTRACT_COLORS[cn.id] || '#D4AF37';
        var nterms = D.terms.filter(function(t){ return _termContracts(t).indexOf(cn.id) !== -1; }).length;
        var ar = cn.name_arabic || cn.arabic || cn.arabic_name || cn.name_ar || '';
        h += '<div class="fin-c-card" data-cid="'+_esc(cn.id)+'" style="border-left-color:'+col+'">'
           + '<div class="fin-c-name">'+_esc(cn.name || cn.id)+'</div>'
           + (ar ? '<div class="fin-c-ar">'+_esc(ar)+'</div>' : '')
           + '<div class="fin-c-terms">'+nterms+' term'+(nterms === 1 ? '' : 's')+'</div>'
           + '</div>';
      });
      h += '</div></div>';
    }
    h += '</div>';

    canvas.style.height = '';
    canvas.innerHTML = h;

    // Card click → select the word into the Details hub + highlight the card.
    canvas.querySelectorAll('[data-qid]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectQWord(this.getAttribute('data-qid')); });
    });
    // Contract card click → land on TIMELINE with that contract selected + its details panel open
    // (same state as ticking it in the CONTRACT dropdown). stopPropagation so the bg click can't clear it.
    canvas.querySelectorAll('[data-cid]').forEach(function(el){
      el.addEventListener('click', function(e){
        e.stopPropagation();
        var cid = this.getAttribute('data-cid');
        F.contract = new Set([cid]);
        _syncAllDD();
        _setMode('timeline');
        _selectContract(cid, true);
      });
    });
    _wireFinJumps(canvas);   // glowing READ pill → open its first cited verse (stopPropagation built in)
    canvas.addEventListener('click', function(){
      _qSel = null;
      canvas.querySelectorAll('.fin-word-card.sel').forEach(function(el){ el.classList.remove('sel'); });
      _renderHub();
    });

    _renderHub();
    if(ro) ro.textContent = _nQ + ' Qur\'an words · ' + _nH + ' hadith words';
  }
  function _selectQWord(qid){
    _qSel = qid;
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    canvas.querySelectorAll('.fin-word-card').forEach(function(el){
      el.classList.toggle('sel', el.getAttribute('data-qid') === qid);
    });
    var word = ((D.qlayer && D.qlayer.rows) || []).filter(function(w){ return w.id === qid; })[0];
    if(word) _selectQWordHub(word);
  }
  function _selectQWordHub(w){
    var hub = document.getElementById('finance-hub'); if(!hub) return;

    // Header: arabic — english, tier letter chip.
    var h = '<div class="fin-hub-head">'
          + '<span class="fin-hub-title">'+_esc(w.arabic)+' — '+_esc(w.english)+'</span>'
          + '<span class="fin-tier-chip">Tier '+_esc(w.tier)+'</span></div>';

    // Verses (undated) — bold ref, gist under, tag via the existing CONF mapping.
    var vr = w.verse_refs || [];
    h += '<div class="fin-hub-sec">Verses (undated)</div>';
    if(vr.length){
      vr.forEach(function(v){
        h += '<div class="fin-q-card">'
           + '<div class="fin-q-ref">'+_esc(v.ref)+_linkBadge(v.tag)+_finVerseTag(v.ref)+'</div>'
           + '<div class="fin-q-cited">'+_esc(_pubLong(v.gist))+'</div></div>';
      });
    } else {
      h += '<div class="fin-hub-none">No Qur\'an verse in this layer — see the origin note below.</div>';
    }

    // LECTURE button + one-line promise of what the lecture holds (27 Nov 2026).
    h += '<div class="fin-hub-lecbox"><button type="button" class="fin-hub-lecbtn" data-hub-lecture="'+_esc(w.id)+'">LECTURE →</button>'
       + '<div class="fin-hub-lectag">'+_esc(_wlTagline(w))+'</div></div>';

    // Meaning.
    if(w.meaning_summary && w.meaning_summary.text){
      var mcf = _conf(w.meaning_summary.tag);
      h += '<div class="fin-hub-sec">Meaning</div><div class="fin-hub-field"><span class="fin-hub-v">'
         + _esc(_pubLong(w.meaning_summary.text))+' <span class="fin-badge fin-badge-'+mcf.key+'">'+mcf.label+'</span></span></div>';
    }

    // Developed into.
    if(w.developed_into){
      h += '<div class="fin-hub-sec">Developed into</div><div class="fin-hub-field"><span class="fin-hub-v">'
         + _esc(_pubLong(w.developed_into))+'</span></div>';
    }

    // Where it lands in the standards.
    var sl = w.standard_landing || [];
    if(sl.length){
      h += '<div class="fin-hub-sec">Where it lands in the standards</div>';
      sl.forEach(function(s){
        var scf = _conf(s.tag);
        h += '<div class="fin-hub-field"><span class="fin-hub-v">'+_linkifyStandards(_wlText(s.ref))
           + ' <span class="fin-badge fin-badge-'+scf.key+'">'+scf.label+'</span></span></div>';
      });
    }

    // Covered by terms — chips of existing_term_ids resolved via _idx.term (skip unresolved).
    var termChips = (w.existing_term_ids || []).map(function(tid){
      var t = _idx.term[tid]; if(!t) return '';
      return '<span class="fin-hub-chip fin-ladder-link" title="'+_esc(tid)+'">'+_esc(t.term_english || t.term_arabic || tid)+'</span>';
    }).filter(Boolean);
    if(termChips.length){
      h += '<div class="fin-hub-sec">Covered by terms</div><div class="fin-hub-chips">'+termChips.join('')+'</div>';
    }

    // Honesty box (amber) — gap.note and/or a non-Qur'an origin flag, both verbatim. Nothing invented.
    var honesty = '';
    var _gn = (w.gap && w.gap.note) ? _wlText(w.gap.note) : '';   // catalogue notes (proposed term codes) are not reader text
    if(_gn)           honesty += '<div class="fin-honesty-line">'+_esc(_gn)+'</div>';
    if(w.origin_flag) honesty += '<div class="fin-honesty-line">'+_esc(_pubLong(w.origin_flag))+'</div>';
    if(honesty) h += '<div class="fin-honesty">'+honesty+'</div>';
    h += _storyHtml(w, 'In depth');

    // trace_status chip at the bottom.
    if(w.trace_status) h += '<div class="fin-hub-chips" style="padding-top:8px">'+_traceChip(w.trace_status)+'</div>';

    h += _reportBackTag(w.id);
    hub.innerHTML = h;
    _wireStdLinks(hub);
    _wireFinJumps(hub);   // HOME word verse "→ read"
    var _lb = hub.querySelector('[data-hub-lecture]');
    if(_lb) _lb.addEventListener('click', function(e){ e.stopPropagation(); _goLecture({ kind:'word', id:this.getAttribute('data-hub-lecture') }); });
  }

  // ── LADDER mode — a real vertical timeline for one contract ──
  //    Reuses TIMELINE's stem / year-axis / era-band look, but on an ADAPTIVE
  //    piecewise scale (empty centuries squeeze). Row text lives in the hub.
  var LAD_TODAY_YR = 2024;
  var LAD_MIN_GAP = 64, LAD_MAX_GAP = 110;   // px between consecutive dated nodes (compress empty centuries; 64 fits a 3-line label)
  var LAD_BASE_X = 520, LAD_SWAY = 22;       // lifeline sway amplitude
  var LAD_STEM_X = 500, LAD_GAP_X = 512;     // stem centre / dashed-connector x

  // Resolve a links[] id to its display name (T/S/B/E); fallback to the raw id.
  function _linkName(id){
    if(!id) return id;
    var p = String(id).charAt(0);
    if(p === 'T' && _idx.term[id])    return _idx.term[id].term_english || _idx.term[id].term_arabic || id;
    if(p === 'S' && _idx.scholar[id]) return _idx.scholar[id].name || id;
    if(p === 'B' && _idx.book[id])    return _idx.book[id].title_english || _idx.book[id].title_original || id;
    if(p === 'E' && _idx.event[id])   return _idx.event[id].event || id;
    return id;
  }
  // Entity-type → on-screen label (v4). 'revelation' (and anything else) → no label.
  function _entityLabel(et){ return et === 'scholar' ? 'Scholar' : et === 'institution' ? 'Institution' : ''; }
  // Contract "family colour": first concept family whose contracts include cid; fallback gold.
  function _contractColor(cid){
    var fams = _famsForContracts(new Set([cid]));
    for(var i=0;i<fams.length;i++){ var fm = _idx.family[fams[i]]; if(fm && fm.color) return fm.color; }
    return '#D4AF37';
  }
  function _ladderNodeHtml(r, labelStyle){
    var sc = STAGE_COLORS[r.stage] || '#D4AF37', conf = _conf(r.assurance);
    var lbl = _stageLbl(r);   // plain-language label, never the raw key
    var title = (r.name && String(r.name).trim()) ? r.name : lbl;
    var etag = _entityLabel(r.entity_type);
    var selCls = (_ladSel === r.id) ? ' sel' : '';
    var nx = (r.__x != null) ? r.__x : LAD_BASE_X;
    var _cchip = r.__cchip ? '<span class="fin-tag" style="color:'+r.__cchip.color+';border:1px solid '+r.__cchip.color+'">'+_esc(r.__cchip.label)+'</span>' : '';
    var tradCat = _tradCategory(r);
    var tradColor = TRAD_COLORS[tradCat] || TRAD_COLORS.revelation;
    // Add tradition-category class and color (left border on label)
    var h = '<div class="fin-ladder-node'+selCls+' fin-trad-'+tradCat+'" data-lid="'+_esc(r.id)+'" style="left:'+nx+'px;top:'+r.__y+'px;background:'+sc+'"></div>';
    h += '<div class="fin-ladder-node-label'+selCls+' fin-trad-'+tradCat+'" data-lid="'+_esc(r.id)+'" style="top:'+r.__y+'px;border-left:4px solid '+tradColor+';'+(labelStyle||'')+'">';
    h += '<div class="fin-ladder-node-title">'+_esc(title) + _cchip
       + (etag ? '<span class="fin-tag">'+etag+'</span>' : '')
       + (r.display_note === 'attribution disputed' ? '<span class="fin-tag">attribution disputed</span>' : '')
       + (r.stage === 'quran' ? '' : '<span class="fin-badge fin-badge-'+conf.key+'">'+conf.label+'</span>')
       + (r.stage === 'hadith' ? '<span class="fin-read-pill" data-read-hadith="'+_esc(r.id)+'">READ</span>' : '')
       + '</div>';
    var meta = [r.stage === 'quran' ? (r.evidence_display ? _esc(r.evidence_display) + ' ' : '') + _linkBadge(r.assurance) : _esc(lbl)];
    if(r.timeline_year != null && r.stage !== 'current_status') meta.push(_esc(String(r.timeline_year)));
    var trad = [r.sect, r.school, r.movement].filter(Boolean).join(' · ');
    if(trad) meta.push(_esc(trad));
    h += '<div class="fin-ladder-node-meta">'+meta.join(' • ')+'</div></div>';
    return h;
  }
  function _renderLadderHub(r){
    var hub = document.getElementById('finance-hub'); if(!hub) return;
    var conf = _conf(r.assurance), sc = STAGE_COLORS[r.stage] || '#D4AF37';
    var lbl = _stageLbl(r);
    var title = _esc(lbl) + (r.timeline_year != null && r.stage !== 'current_status' ? ' · '+_esc(String(r.timeline_year)) : '');

    // Header (no badge here — confidence badge is placed near the end per spec order).
    var h = '<div class="fin-hub-head"><span class="fin-hub-swatch" style="background:'+sc+'"></span>'
          + '<span class="fin-hub-title">'+title+'</span></div>';

    // Cross-mode hook → read the same contract as a lecture.
    if(r.contract) h += '<div class="fin-hub-lecline"><a class="fin-lec-cross" data-lad-lecture="'+_esc(r.contract)+'">Read as lecture →</a></div>';

    // Detail — the short line, then the longer description already in the data (cleaned of our record notes).
    var _dShort = _pubClean(r.detail), _dLong = _pubLong(r.detail_long);
    h += '<div class="fin-hub-sec">Detail</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(_dShort)+'</span></div>';
    if(_dLong && _dLong !== _dShort) h += _paras(r.detail_long);
    h += _srcBtns(r.internal_ref, r.detail, r.detail_long, r.evidence_display);

    // Substantive note (display_note, e.g. "Da'eef — supporting only") as a small chip — NOT dating text.
    if(r.display_note) h += '<div class="fin-hub-chips"><span class="fin-hub-chip">'+_esc(r.display_note)+'</span></div>';

    // Work (v4 work_title)
    if(r.work_title && !_rowBooks(r).length) h += '<div class="fin-hub-field"><span class="fin-hub-k">Work</span><span class="fin-hub-v">'+_esc(r.work_title)+'</span></div>';

    // Citation from v4 hadith_meta (collection_label · number + grading chip)
    if(r.hadith_meta && (r.hadith_meta.collection_label || r.hadith_meta.number)){
      var hm = r.hadith_meta;
      var refTxt = _esc(hm.collection_label || '') + (hm.number ? ' · '+_esc(hm.number) : '');
      var grade  = hm.grading_app ? ' <span class="fin-lec-grade">'+_esc(hm.grading_app)+'</span>' : '';
      h += '<div class="fin-hub-sec">Citation</div><div class="fin-hub-field"><span class="fin-cite">'+refTxt+'</span>'+grade
         + _finHadithTag(hm.collection_label, hm.number)+'</div>';
    }

    // Dating (hadith_meta.dating_app) — earliest–latest + confidence, moved off the spine into DETAILS
    if(r.hadith_meta && r.hadith_meta.dating_app && r.hadith_meta.dating_app.range){
      var _dr = r.hadith_meta.dating_app.range;
      if(_dr.earliest != null || _dr.latest != null){
        var _dc = r.hadith_meta.dating_app.confidence ? ' · ' + r.hadith_meta.dating_app.confidence + ' confidence' : '';
        var _dt = (_dr.earliest != null ? _dr.earliest : '?') + '–' + (_dr.latest != null ? _dr.latest : '?') + ' CE' + _dc;
        h += '<div class="fin-hub-field"><span class="fin-hub-k">Dating</span><span class="fin-hub-v">'+_esc(_dt)+'</span></div>';
      }
    }

    // Person (name) with its entity-type label; tradition from sect/school/movement
    if(r.name){
      var el = _entityLabel(r.entity_type);
      h += '<div class="fin-hub-field">' + (el ? '<span class="fin-hub-k">'+el+'</span>' : '') + '<span class="fin-hub-v">'+_esc(r.name)+'</span></div>';
    }
    var trad = [r.sect, r.school, r.movement].filter(Boolean).join(' · ');
    if(trad) h += '<div class="fin-hub-field"><span class="fin-hub-k">Tradition</span><span class="fin-hub-v">'+_esc(trad)+'</span></div>';

    // Position chip
    if(r.position) h += '<div class="fin-hub-chips"><span class="fin-ladder-pos">'+_esc(r.position)+'</span></div>';

    // Date basis (timeline_year_basis) is our own record note — not shown to readers.

    // Evidence — hidden when it only repeats the Work or the hadith Citation already shown above.
    var _ev = _pubClean(r.evidence_display), _evL = _ev.toLowerCase();
    var _evRepeat = (r.work_title && _evL.indexOf(String(r.work_title).toLowerCase()) === 0)
                 || (r.hadith_meta && r.hadith_meta.collection_label && _evL.indexOf(String(r.hadith_meta.collection_label).toLowerCase()) === 0);
    if(_ev && !_evRepeat) h += '<div class="fin-hub-field"><span class="fin-hub-k">Evidence</span><span class="fin-hub-v" style="font-style:italic">'+_linkifyStandards(_ev)+'</span></div>';

    // Confidence — assurance badge + the raw confidence grade (high/medium/low/period_only)
    h += '<div class="fin-hub-sec">'+(r.stage === 'quran' ? 'Our link to the Qur\'an' : 'Our entry')+'</div><div class="fin-hub-chips">'
       + (r.stage === 'quran' ? _linkBadge(r.assurance) : '<span class="fin-badge fin-badge-'+conf.key+'">'+conf.label+'</span>')
       + (r.confidence && r.stage !== 'quran' ? ' <span class="fin-hub-chip">'+_esc(r.confidence)+'</span>' : '') + '</div>';

    // Links — v4 sources only: crosstag.quran_verses, finance_scholar_id, source_link.
    var linkChips = [];
    ((r.crosstag && r.crosstag.quran_verses) || []).forEach(function(v){ linkChips.push('<span class="fin-hub-chip fin-ladder-link">'+_esc(v)+_finVerseTag(v)+'</span>'); });
    if(r.finance_scholar_id && _idx.scholar[r.finance_scholar_id]) linkChips.push('<span class="fin-hub-chip fin-ladder-link">'+_esc(_idx.scholar[r.finance_scholar_id].name)+'</span>');
    if(/^https?:\/\//i.test(r.source_link || '')) linkChips.push('<a class="fin-hub-chip fin-ladder-link" href="'+_esc(r.source_link)+'" target="_blank" rel="noopener">Source ↗</a>');
    if(linkChips.length) h += '<div class="fin-hub-sec">Links</div><div class="fin-hub-chips">'+linkChips.join('')+'</div>';

    // This scholar's own book(s) — exact matches only (see _rowBooks). READ opens the free copy in a new tab.
    var _own = _rowBooks(r);
    if(_own.length){
      h += '<div class="fin-hub-sec">Book</div>' + _own.map(function(b){
        var t = b.title_english && b.title_original && b.title_english !== b.title_original
              ? _esc(b.title_original) + ' <span style="opacity:.7">(' + _esc(b.title_english) + ')</span>'
              : _esc(b.title_original || b.title_english || '');
        var row = '<div class="fin-hub-field"><span class="fin-hub-v">' + t + '</span> ';
        if(/^https?:\/\//i.test(b.public_url || ''))
          row += '<a class="fin-read-pill" href="'+_esc(b.public_url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">READ</a>';
        else
          row += '<span class="fin-hub-chip" style="opacity:.6">no free copy found</span>';
        row += '</div>';
        if(b.quran_refs && b.quran_refs.length)
          row += '<div class="fin-hub-field"><span class="fin-hub-k">Qur\'an in this book</span><span class="fin-hub-v">'
               + b.quran_refs.map(function(q){ return _esc(q.verse) + (q.where ? ' <span style="opacity:.7">— '+_esc(q.where)+'</span>' : ''); }).join('<br>')
               + '</span></div>';
        return row;
      }).join('');
    }

    h += _reportBackTag(r.id, r.contract);
    hub.innerHTML = h;
    var lecLink = hub.querySelector('[data-lad-lecture]');
    if(lecLink) lecLink.addEventListener('click', function(e){
      e.stopPropagation();
      _goLecture({ kind:'contract', id:this.getAttribute('data-lad-lecture') });
    });
    _wireStdLinks(hub);
    _wireFinJumps(hub);   // verse "→ read" chips + hadith "→ open in Monastic" link
  }
  function _selectLadderNode(lid, rows){
    _ladSel = lid;
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    canvas.querySelectorAll('[data-lid]').forEach(function(el){
      el.classList.toggle('sel', el.getAttribute('data-lid') === lid);
    });
    var r = rows.filter(function(x){ return x.id === lid; })[0];
    if(r) _renderLadderHub(r);
  }
  // First quran_finance_layer verse_refs entry {ref,gist,tag} that matches this ref, or null.
  function _qlayerVerse(ref){
    var ql = (D.qlayer && D.qlayer.rows) || [];
    for(var i=0;i<ql.length;i++){
      var vrs = ql[i].verse_refs || [];
      for(var j=0;j<vrs.length;j++){ if(vrs[j].ref === ref) return vrs[j]; }
    }
    return null;
  }
  // READ · Qur'an → Verses panel: each ref bold; gist + badge from the QFL when present; then the row's story once.
  function _renderQuranVersesHub(r){
    var hub = document.getElementById('finance-hub'); if(!hub) return;
    var sc = STAGE_COLORS[r.stage] || '#D4AF37', lbl = r.stage_label || _stageName(r.stage);
    var h = '<div class="fin-hub-head"><span class="fin-hub-swatch" style="background:'+sc+'"></span>'
          + '<span class="fin-hub-title">'+_esc(lbl)+' · Verses</span></div>';
    var verses = (r.crosstag && r.crosstag.quran_verses) || [];
    h += '<div class="fin-hub-sec">Verses</div>';
    if(verses.length){
      verses.forEach(function(v){
        h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-weight:600">'+_esc(v)+_finVerseTag(v)+'</span></div>';
        var g = _qlayerVerse(v);
        if(g && g.gist) h += '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(g.gist)+' '+_linkBadge(g.tag)+'</span></div>';
      });
    } else {
      h += '<div class="fin-hub-none">No verses recorded for this row.</div>';
    }
    var story = _pubLong(r.detail_long) || _pubClean(r.detail);
    if(story) h += (r.detail_long && _pubLong(r.detail_long)) ? _paras(r.detail_long) : '<div class="fin-hub-field" style="padding-top:8px"><span class="fin-hub-v" style="font-style:italic">'+_esc(story)+'</span></div>';
    h += _srcBtns(r.internal_ref, r.detail, r.detail_long, r.evidence_display);
    hub.innerHTML = h;
    _wireFinJumps(hub);   // verse "→ read" affordances in the ladder Qur'an-pill Verses panel
  }

  // ── QUR'AN WORDS filter (D.quranWordMap = quran_word_filter_map.json) ──
  function _qwordById(wid){
    var rows = (D.quranWordMap && D.quranWordMap.rows) || [];
    for(var i=0;i<rows.length;i++){ if(rows[i].word_id === wid) return rows[i]; }
    return null;
  }
  // Rows to KEEP lit for a selected word: rows whose contract is in highlight_contract_ids, plus rows
  // whose contract belongs to any highlight_term_ids term; plus the Q17 special L095–L103 chain.
  function _qwordKeepIds(w){
    var keepC = {};
    (w.highlight_contract_ids || []).forEach(function(c){ keepC[c] = true; });
    (w.highlight_term_ids || []).forEach(function(tid){
      var t = _idx.term[tid]; if(!t) return;
      _termContracts(t).forEach(function(c){ keepC[c] = true; });
    });
    var keep = new Set();
    (_entries || []).forEach(function(en){
      var cs;
      if(en.kind === 'lineage'){ var lr = _idx.lineage[en.id]; cs = (lr && lr.contract) ? [lr.contract] : []; }
      else { cs = Array.from(_rowContracts(en.kind, en.id)); }
      if(cs.some(function(c){ return keepC[c]; })) keep.add(en.id);
    });
    // Q17 special (exact ids from the map's special field): also light the wadiah lineage chain L095–L103.
    if((w.special || '').indexOf('L095') >= 0){
      for(var n = 95; n <= 103; n++){ keep.add('L' + (n < 100 ? '0' + n : n)); }
    }
    return keep;
  }
  function _applyQwordDim(wid){
    var w = _qwordById(wid); if(!w) return;
    var keep = _qwordKeepIds(w);
    if(!keep.size) return;               // word maps to no timeline rows (e.g. a principle-only word) → don't grey the whole spine
    _applyDim(keep, null);               // otherwise dim non-matching rows, same pattern as the other selections
  }
  function _selectQword(wid){
    _sel = wid ? { type:'qword', id:wid } : null;
    _renderMode();               // rebuild so the READ pill reflects the word; reapply block dims + fills DETAILS
    if(!wid) _renderHub();        // deselected → DETAILS back to its hint
  }
  // DETAILS on word select: arabic — english, tier, origin, verse list (or origin-hadith badge), mapping_tag note.
  function _renderQwordHub(w){
    var hub = document.getElementById('finance-hub'); if(!hub) return;
    var h = '<div class="fin-hub-head"><span class="fin-hub-swatch" style="background:'+(w.glow ? '#D4AF37' : '#8B95A5')+'"></span>'
          + '<span class="fin-hub-title">'+_esc(w.arabic || '')+' — '+_esc(w.english || '')+'</span></div>';
    h += '<div class="fin-hub-chips">'
       + (w.tier ? '<span class="fin-hub-chip">tier '+_esc(w.tier)+'</span>' : '')
       + '<span class="fin-hub-chip">origin: '+_esc(w.origin || '')+'</span></div>';
    h += '<div class="fin-hub-sec">Verses</div>';
    if(w.glow && w.verses && w.verses.length){
      w.verses.forEach(function(v){ h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-weight:600">'+_esc(v)+_finVerseTag(v)+'</span></div>'; });
    } else {
      h += '<div class="fin-hub-none">origin: '+_esc(w.origin || 'hadith')+' — no verse cited (never fabricated)</div>';
    }
    if(w.mapping_tag) h += '<div class="fin-hub-anchor">'+_esc(w.mapping_tag)+'</div>';
    hub.innerHTML = h;
    _wireFinJumps(hub);   // verse "→ read" affordances
  }
  // READ · Hadith → Hadith panel from hadith_meta; story from detail_long/detail; fixed closing line.
  function _renderHadithHub(r){
    var hub = document.getElementById('finance-hub'); if(!hub) return;
    var hm = r.hadith_meta || {}, sc = STAGE_COLORS[r.stage] || '#D4AF37';
    var heading = _esc(hm.collection_label || '') + (hm.number ? ' · '+_esc(hm.number) : '');
    var h = '<div class="fin-hub-head"><span class="fin-hub-swatch" style="background:'+sc+'"></span>'
          + '<span class="fin-hub-title">'+(heading || _esc(r.name || 'Hadith'))+'</span></div>';
    if(IN_APP) h += '<div class="fin-hub-field">'+_finHadithTag(hm.collection_label, hm.number)+'</div>';   // → open in Monastic (IN_APP only)
    if(hm.grading_app){
      var da = /da/i.test(hm.grading_app);
      h += '<div class="fin-hub-chips"><span class="fin-lec-grade'+(da ? ' fin-lec-dim' : '')+'">'+_esc(hm.grading_app)+'</span>'
         + (da ? ' <span class="fin-hub-none" style="font-style:normal">Supporting narration only</span>' : '') + '</div>';
    }
    if(hm.narrator) h += '<div class="fin-hub-field"><span class="fin-hub-v">Narrator: '+_esc(hm.narrator)+'</span></div>';
    var topics = (hm.topics_app || []).join(' · ');
    if(topics) h += '<div class="fin-hub-field"><span class="fin-hub-v" style="color:#8B95A5">'+_esc(topics)+'</span></div>';
    var story = _pubLong(r.detail_long) || _pubClean(r.detail);
    if(story) h += '<div class="fin-hub-sec">Story</div>' + ((r.detail_long && _pubLong(r.detail_long)) ? _paras(r.detail_long) : '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(story)+'</span></div>');
    h += _srcBtns(r.internal_ref, r.detail, r.detail_long, r.evidence_display);
    h += '<div class="fin-hub-anchor" style="margin-top:8px">Citation reference — full text is not stored in this prototype.</div>';
    hub.innerHTML = h;
    _wireFinJumps(hub);   // "→ open in Monastic" link (IN_APP)
  }
  function _renderLadder(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    var lin = (D && D.lineage) || [];
    _ladSel = null;

    // CONTRACT dropdown is the selector — one or MORE contracts. ONE shared
    // timescale (Adam, 2026-08-05): each ticked contract weaves its OWN
    // coloured lifeline down the single fixed scale, so the user follows a
    // colour down to its origin. No duplicated timescale per contract.
    var chosenList = Array.from(F.contract).filter(function(id){ return /^C\d{2}$/.test(id); }).sort();
    if(!chosenList.length){
      canvas.style.height = '';
      if(ro) ro.textContent = '';
      canvas.innerHTML = '<div class="fin-empty">Tick one or more contracts above to see their evidence ladders.</div>';
      _renderHub();
      return;
    }

    var n = chosenList.length, LANE = 26;
    var _cw   = canvas.clientWidth || 0;
    var stemX = _cw ? Math.round(_cw * 0.46) : LAD_STEM_X;
    var DX    = stemX - LAD_STEM_X;
    var baseX = LAD_BASE_X + DX, noteXbase = 458 + DX;
    var yrX   = 470 + DX;
    var hijX  = 582 + DX + (n - 1) * LANE;      // AH column clears the extra lanes
    var eraX  = 506 + DX + (n - 1) * LANE;      // era tint/labels clear the lanes
    var labelW = Math.max(160, stemX - 48);
    var _labelStyle = 'width:' + labelW + 'px;';

    var rulerY = 60, pillY = 118;

    // Per-contract buckets on the SHARED scale.
    var per = chosenList.map(function(cid, ci){
      var c = _idx.contract[cid] || {};
      // Tradition filter (26 Nov 2026): LADDER read every row for the contract, unlike TIMELINE
      // (fixed 2026-08-05), so ticking Sect/School/Movement here visibly did nothing. Same rule
      // as TIMELINE: 'off' rows are hidden, 'untagged' rows always stay (never hidden).
      var rowsC = lin.filter(function(r){ return r.contract === cid && _tradState('lineage', r.id) !== 'off'; });
      var notes = [], dated = [], undated = [], quranTops = [];
      rowsC.forEach(function(r){
        r.__lane = ci;
        if(r.stage === 'quran'){ quranTops.push(r); return; }
        if(r.position === 'no_direct_verse' || r.position === 'no_direct_hadith'){ notes.push(r); return; }
        var yr = (r.stage === 'current_status') ? LAD_TODAY_YR : (r.timeline_year != null ? r.timeline_year : null);
        if(yr == null){ undated.push(r); } else { r.__yr = yr; dated.push(r); }
      });
      dated.sort(function(a, b){ return a.__yr - b.__yr; });
      var color = CONTRACT_COLORS[cid] || _contractColor(cid);
      return { cid: cid, ci: ci, c: c, rows: rowsC, notes: notes, dated: dated, undated: undated, quranTops: quranTops, color: color };
    });
    // Contract chip on every node label (n>1) so interleaved rows stay attributable.
    per.forEach(function(p){
      p.rows.forEach(function(r){ r.__cchip = (n > 1) ? { label: p.c.name || p.cid, color: p.color } : null; });
    });

    var allDated = [];
    per.forEach(function(p){ allDated = allDated.concat(p.dated); });
    allDated.sort(function(a, b){ return (a.__yr - b.__yr) || (a.__lane - b.__lane); });
    var allQuran = [];
    per.forEach(function(p){ allQuran = allQuran.concat(p.quranTops); });

    var quranTopY  = pillY + 44;
    var quranSlotH = allQuran.length ? (allQuran.length * 48 + 12) : 0;
    var firstNodeY = pillY + 62 + quranSlotH;

    // ── ONE adaptive piecewise scale over the merged years ──
    var years = [];
    allDated.forEach(function(r){ if(years.indexOf(r.__yr) < 0) years.push(r.__yr); });
    years.sort(function(a, b){ return a - b; });
    var anchorY = {}, yacc = firstNodeY;
    years.forEach(function(yr, i){
      if(i === 0){ anchorY[yr] = yacc; }
      else { var g = yr - years[i-1]; yacc += Math.max(LAD_MIN_GAP, Math.min(LAD_MAX_GAP, g)); anchorY[yr] = yacc; }
    });
    function mapYear(q){
      if(!years.length) return firstNodeY;
      if(years.length === 1) return anchorY[years[0]];
      var m = years.length;
      if(q <= years[0]){
        var s0 = (anchorY[years[1]] - anchorY[years[0]]) / (years[1] - years[0]);
        return anchorY[years[0]] + s0 * (q - years[0]);
      }
      if(q >= years[m-1]){
        var s1 = (anchorY[years[m-1]] - anchorY[years[m-2]]) / (years[m-1] - years[m-2]);
        return anchorY[years[m-1]] + s1 * (q - years[m-1]);
      }
      for(var i=1;i<m;i++){
        if(years[i] >= q){ var a = years[i-1], b = years[i];
          return anchorY[a] + (anchorY[b] - anchorY[a]) * (q - a) / (b - a); }
      }
      return anchorY[years[m-1]];
    }

    // Node Y from the shared year anchor, then ONE global collision nudge
    // across all contracts (labels are up to 3 lines — 58px minimum).
    allDated.forEach(function(r){ r.__y = anchorY[r.__yr]; });
    var prevY = -1e9;
    var _minGap = (n > 1) ? 92 : 58;   // multi-contract labels carry an extra chip line
    allDated.forEach(function(r){ if(r.__y < prevY + _minGap) r.__y = prevY + _minGap; prevY = r.__y; });

    // Lane X per contract; gentle alternate sway inside the lane.
    per.forEach(function(p){
      var lx = baseX + p.ci * LANE;
      p.dated.forEach(function(r, i){ r.__x = lx + (i % 2 ? 8 : 0); });
      p.notes.forEach(function(r, i){ r.__x = noteXbase - p.ci * 14; r.__y = pillY + (i - (p.notes.length - 1) / 2) * 16; });
    });
    allQuran.forEach(function(r, i){ r.__y = quranTopY + i * 48; r.__x = baseX + (r.__lane || 0) * LANE; });
    var lastQuranY = allQuran.length ? allQuran[allQuran.length-1].__y : 0;

    var lastDatedY = allDated.length ? allDated[allDated.length-1].__y : (pillY + 30);
    var shelfTop = lastDatedY + 90;
    var allUndated = [];
    per.forEach(function(p){ allUndated = allUndated.concat(p.undated); });
    allUndated.forEach(function(r, i){ r.__y = shelfTop + i * 32; r.__x = baseX + (r.__lane || 0) * LANE; });

    var stemTop = pillY - 16;
    var stemBot = allDated.length ? lastDatedY : Math.max(pillY + 30, lastQuranY + 12);
    var lowest  = Math.max(stemBot, lastQuranY, allUndated.length ? (shelfTop + (allUndated.length - 1) * 32) : 0);
    var totalH  = lowest + 120;

    var html = '';
    // Sticky header: every ticked contract, each in its lifeline colour.
    html += '<div class="fin-ladder-header">' + per.map(function(p){
      return '<span class="fin-ladder-contract" style="color:' + p.color + '">' + _esc(p.c.name || p.cid) + '</span>';
    }).join('') + '</div>';

    // Era bands (once, on the shared scale).
    FIN_ERAS.forEach(function(era){
      var y1 = Math.max(0, mapYear(era.start));
      var y2 = Math.min(stemBot, mapYear(era.end));
      var bandH = y2 - y1; if(bandH <= 0) return;
      html += '<div class="fin-era-band fin-era-band-lad" style="left:'+eraX+'px;top:'+y1+'px;height:'+bandH+'px;background:linear-gradient(to right,transparent 15%,rgba('+era.glow+',0.04) 50%,rgba('+era.glow+',0.10) 100%)">';
      if(bandH >= 20){
        html += '<span class="fin-era-band-label" style="color:rgba('+era.glow+',0.85)">'+_esc(era.name)+'</span>';
        html += '<span class="fin-era-band-dates" style="color:rgba('+era.glow+',0.7)">'+_esc(era.dates)+'</span>';
      }
      html += '</div>';
    });

    html += '<div class="fin-stem" style="left:'+stemX+'px;top:'+stemTop+'px;height:'+(stemBot - stemTop)+'px"></div>';
    html += '<div class="fin-ruler-toggle" style="left:'+stemX+'px;top:'+rulerY+'px">'
          + '<span class="fin-ruler-btn'+(_showCE?' on':'')+'" data-ruler="ce">CE</span>'
          + '<span class="fin-ruler-sep">│</span>'
          + '<span class="fin-ruler-btn'+(_showHijri?' on':'')+'" data-ruler="hij">هـ</span></div>';

    // Lifelines — one coloured curve per contract, all starting at the QUR'AN pill.
    per.forEach(function(p){
      var pts = [{ x: stemX, y: pillY }];
      p.quranTops.forEach(function(r){ pts.push({ x: r.__x, y: r.__y }); });
      p.dated.forEach(function(r){ pts.push({ x: r.__x, y: r.__y }); });
      if(pts.length < 2) return;
      var d = 'M ' + pts[0].x + ' ' + pts[0].y.toFixed(1);
      for(var pi = 1; pi < pts.length; pi++){
        var p0 = pts[pi-1], p1 = pts[pi], cy = ((p0.y + p1.y) / 2).toFixed(1);
        d += ' C ' + p0.x + ' ' + cy + ', ' + p1.x + ' ' + cy + ', ' + p1.x + ' ' + p1.y.toFixed(1);
      }
      html += '<svg class="fin-ladder-life-svg" width="' + Math.max(720, stemX + 260 + n * LANE) + '" height="' + totalH + '" '
            + 'style="position:absolute;left:0;top:0;pointer-events:none;z-index:2;overflow:visible">'
            + '<path d="' + d + '" fill="none" stroke="' + p.color + '" stroke-width="3" stroke-linecap="round"/></svg>';
    });

    // Spine header — gold QUR'AN pill + READ (first quran row that cites verses).
    var quranRow = null;
    per.forEach(function(p){
      if(quranRow) return;
      quranRow = p.rows.filter(function(r){ return r.stage === 'quran' && r.crosstag && r.crosstag.quran_verses && r.crosstag.quran_verses.length; })[0] || null;
    });
    var _ladRead = quranRow
      ? '<span class="fin-qread" data-read-quran="'+_esc(quranRow.id)+'">READ</span>'
      : '<span class="fin-qread fin-qread-off">READ</span>';
    html += '<div class="fin-qpill-wrap" style="left:'+stemX+'px;top:'+pillY+'px"><span class="fin-qpill">QUR\'AN</span>'+_ladRead+'</div>';

    // Year marks — ONE label per merged year group across all contracts.
    var _lastYrLabel = null;
    allDated.forEach(function(r){
      if(r.__yr === _lastYrLabel) return;
      _lastYrLabel = r.__yr;
      var yv = r.__yr, hij = _rowsHijri(allDated.filter(function(x){ return x.__yr === yv; }), yv);
      html += '<div class="fin-yr-mark" style="left:'+yrX+'px;top:'+r.__y+'px;'+(_showCE?'':'display:none')+'">'+Math.abs(yv)+'<span class="year-era">'+(yv<0?'BCE':'CE')+'</span></div>';
      html += '<div class="fin-hij-mark fin-ladder-hij" style="left:'+hijX+'px;top:'+r.__y+'px;'+(_showHijri?'':'display:none')+'">'+(hij<0?Math.abs(hij)+'<span class="year-era">ق.هـ</span>':hij+'<span class="year-era">هـ</span>')+'</div>';
    });

    // Nodes.
    allDated.forEach(function(r){ html += _ladderNodeHtml(r, _labelStyle); });
    allQuran.forEach(function(r){ html += _ladderNodeHtml(r, _labelStyle); });

    // Note-dots (no direct verse/hadith) pinned beside the pill, clickable.
    per.forEach(function(p){
      p.notes.forEach(function(r){
        html += '<div class="fin-ladder-note'+(_ladSel === r.id ? ' sel' : '')+'" data-lid="'+_esc(r.id)+'" '
              + 'style="left:'+r.__x+'px;top:'+r.__y+'px" title="'+_esc(r.stage_label || r.stage)+'"></div>';
      });
    });

    // Undated shelf (merged).
    if(allUndated.length){
      html += '<div class="fin-ladder-shelf" style="width:'+labelW+'px;top:'+(shelfTop - 26)+'px">Undated</div>';
      allUndated.forEach(function(r){ html += _ladderNodeHtml(r, _labelStyle); });
    }

    canvas.style.height = totalH + 'px';
    canvas.innerHTML = html;

    var rows = [];
    per.forEach(function(p){ rows = rows.concat(p.rows); });

    // CE/هـ ruler toggle → show/hide the year marks (same behaviour as TIMELINE).
    canvas.querySelectorAll('.fin-ruler-btn').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var w = this.getAttribute('data-ruler');
        if(w==='ce'){ _showCE=!_showCE; this.classList.toggle('on',_showCE); canvas.querySelectorAll('.fin-yr-mark').forEach(function(m){ m.style.display=_showCE?'':'none'; }); }
        if(w==='hij'){ _showHijri=!_showHijri; this.classList.toggle('on',_showHijri); canvas.querySelectorAll('.fin-hij-mark').forEach(function(m){ m.style.display=_showHijri?'':'none'; }); }
      });
    });

    // Wire node selection → Details hub.
    canvas.querySelectorAll('[data-lid]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectLadderNode(this.getAttribute('data-lid'), rows); });
    });
    // READ pills → dedicated panels (stopPropagation so the node isn't selected).
    canvas.querySelectorAll('[data-read-quran]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        var row = rows.filter(function(x){ return x.id === el.getAttribute('data-read-quran'); })[0];
        if(row) _renderQuranVersesHub(row);
      });
    });
    canvas.querySelectorAll('[data-read-hadith]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation();
        var row = rows.filter(function(x){ return x.id === el.getAttribute('data-read-hadith'); })[0];
        if(!row) return;
        var hm = row.hadith_meta || {};
        if(IN_APP) _finOpenHadith(hm.collection_label, hm.number);   // in-app → MONASTIC, filtered
        else _renderHadithHub(row);                                  // standalone → local story panel
      });
    });
    canvas.addEventListener('click', function(){
      _ladSel = null;
      canvas.querySelectorAll('.sel').forEach(function(el){ el.classList.remove('sel'); });
      _renderHub();
    });

    _renderHub();
    if(ro) ro.textContent = rows.length + ' lineage rows';
  }

  // ── Canvas interactions ──
  function _wireCanvas(canvas){
    canvas.querySelectorAll('.fin-ruler-btn').forEach(function(btn){
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var w = this.getAttribute('data-ruler');
        if(w==='ce'){ _showCE=!_showCE; this.classList.toggle('on',_showCE); canvas.querySelectorAll('.fin-yr-mark').forEach(function(m){ m.style.display=_showCE?'':'none'; }); }
        if(w==='hij'){ _showHijri=!_showHijri; this.classList.toggle('on',_showHijri); canvas.querySelectorAll('.fin-hij-mark').forEach(function(m){ m.style.display=_showHijri?'':'none'; }); }
      });
    });
    canvas.querySelectorAll('.fin-row').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectRow(el.getAttribute('data-kind'), el.getAttribute('data-id')); });
    });
    canvas.querySelectorAll('[data-fam]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectFamily(el.getAttribute('data-fam')); });
    });
    canvas.querySelectorAll('.fin-start-read').forEach(function(a){
      a.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        var fm = _idx.family[this.getAttribute('data-fam')];
        var S = parseInt(this.getAttribute('data-s'),10), A = parseInt(this.getAttribute('data-a'),10);
        if(fm) _openConceptInStart(fm.family_name, _familyVerses(fm), S, A);
        else _openVerse(S, A);
      });
    });
    // Term origin markers + undated chips → select the term in the details panel. stopPropagation so the
    // canvas-background click (which clears the selection) and other row handlers never fire.
    canvas.querySelectorAll('[data-term-origin]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectTerm(el.getAttribute('data-term-origin')); });
    });
    canvas.querySelectorAll('[data-term-chip]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectTerm(el.getAttribute('data-term-chip')); });
    });
    // Family-tree name tags on the lifelines → that step in the details panel (same as its row on the left).
    canvas.querySelectorAll('[data-br-tag]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectRow('branch', el.getAttribute('data-br-tag')); });
    });
    canvas.addEventListener('click', function(){ _clearSelection(); });
  }

  function _rowLinkedIds(kind, id){
    var ids = new Set();
    if(kind==='scholar'){
      _eventsForScholar(id).forEach(function(e){ ids.add(e); });
      _booksForScholar(id).forEach(function(b){ ids.add(b); });
    } else if(kind==='book'){
      var b = _idx.book[id]; if(b){ var a=_bookAuthorId(b); if(a) ids.add(a); }
    } else if(kind==='event'){
      var e = _idx.event[id];
      if(e) (e.linked_scholars||[]).forEach(function(s){ ids.add(s); });
      var m = D.crosslinks.events_to_scholars || {};
      (m[id]||[]).forEach(function(s){ ids.add(s); });
    }
    return ids;
  }
  function _rowTouchedFams(kind, id){
    var cs = _rowContracts(kind, id);
    var fams = new Set();
    D.families.forEach(function(fm){
      if(!F.concepts.has(fm.id)) return;
      var fc = _familyContracts(fm), hit = false;
      cs.forEach(function(c){ if(fc.has(c)) hit = true; });
      if(hit) fams.add(fm.id);
    });
    return fams;
  }
  function _applyDim(keepIds, keepFams){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    canvas.querySelectorAll('.fin-row').forEach(function(el){
      var on = keepIds.has(el.getAttribute('data-id'));
      el.classList.toggle('fin-dimmed', !on);
      el.classList.toggle('fin-selected', !!(_sel && el.getAttribute('data-id')===_sel.id && _sel.type==='row'));
    });
    canvas.querySelectorAll('.fin-conf-dot').forEach(function(el){ el.classList.toggle('fin-dimmed', !keepIds.has(el.getAttribute('data-id'))); });
    canvas.querySelectorAll('[data-br-tag]').forEach(function(el){
      el.classList.toggle('fin-selected', !!(_sel && _sel.type==='row' && _sel.kind==='branch' && el.getAttribute('data-br-tag')===_sel.id));
    });
    canvas.querySelectorAll('[data-fam]').forEach(function(el){
      if(!keepFams){ el.classList.remove('fin-dimmed'); return; }
      el.classList.toggle('fin-dimmed', !keepFams.has(el.getAttribute('data-fam')));
    });
  }
  function _select(kind, id){
    if(kind==='family') _selectFamily(id);
    else if(kind==='contract') _selectContract(id);
    else _selectRow(kind, id);
  }
  function _selectRow(kind, id){
    _sel = { type:'row', kind:kind, id:id };
    var linked = _rowLinkedIds(kind, id); linked.add(id);
    var keepFams = F.concepts.size ? _rowTouchedFams(kind, id) : null;
    _applyDim(linked, keepFams);
    _renderHub();
  }
  function _selectFamily(fid){
    var fm = _idx.family[fid]; if(!fm) return;
    _sel = { type:'family', id:fid };
    _applyDim(_familyLinkedIds(fm), new Set([fid]));
    _renderHub();
  }
  // noDim: filter-driven selection (a single contract picked in the CONTRACT filter). Show the
  // contract's details panel, but keep EVERY filter-passed row at full opacity — no spine dim.
  // Dimming is reserved for click-selection (contract chip / row / family clicks) where noDim is falsy.
  function _selectContract(cid, noDim){
    var c = _idx.contract[cid]; if(!c) return;
    _sel = { type:'contract', id:cid, noDim:!!noDim };
    if(noDim){
      var canvas = document.getElementById('finance-canvas');
      if(canvas){
        canvas.querySelectorAll('.fin-dimmed').forEach(function(el){ el.classList.remove('fin-dimmed'); });
        canvas.querySelectorAll('.fin-selected').forEach(function(el){ el.classList.remove('fin-selected'); });
      }
      _renderHub();
      return;
    }
    var keepIds = new Set();
    D.books.forEach(function(b){ if((b.contracts_covered||[]).indexOf(cid)!==-1){ keepIds.add(b.id); var a=_bookAuthorId(b); if(a) keepIds.add(a); } });
    D.events.forEach(function(e){ if((e.linked_contracts||[]).indexOf(cid)!==-1){ keepIds.add(e.id); (e.linked_scholars||[]).forEach(function(s){ keepIds.add(s); }); } });
    var keepFams = new Set();
    D.families.forEach(function(fm){ if(F.concepts.has(fm.id) && _familyContracts(fm).has(cid)) keepFams.add(fm.id); });
    _applyDim(keepIds, F.concepts.size ? keepFams : null);
    _renderHub();
  }
  // Select a finance term → its details panel. No spine dim; clear any prior dim so the panel is the focus.
  function _selectTerm(id){
    if(!_idx.term[id]) return;
    _sel = { type:'term', id:id };
    var canvas = document.getElementById('finance-canvas');
    if(canvas){
      canvas.querySelectorAll('.fin-dimmed').forEach(function(el){ el.classList.remove('fin-dimmed'); });
      canvas.querySelectorAll('.fin-selected').forEach(function(el){ el.classList.remove('fin-selected'); });
    }
    _renderHub();
  }
  function _clearSelection(){
    _sel = null;
    var canvas = document.getElementById('finance-canvas');
    if(canvas){
      canvas.querySelectorAll('.fin-dimmed').forEach(function(el){ el.classList.remove('fin-dimmed'); });
      canvas.querySelectorAll('.fin-selected').forEach(function(el){ el.classList.remove('fin-selected'); });
    }
    _renderHub();
  }

  // ── Info hub (right column) — shows EVERYTHING tagged to the selection ──
  function _label(k){ return k.charAt(0).toUpperCase() + k.slice(1).replace(/_/g,' '); }
  // Unresolved-status value? (case-insensitive, ignoring spaces/underscores) — the Assurance chip carries this signal.
  function _isUnresolved(v){
    var s = String(v == null ? '' : v).toLowerCase().replace(/[\s_]+/g, '');
    return s === 'needsverification' || s === 'needscheck' || s === 'unverified';
  }
  function _fmtField(k, v){
    if(k==='assurance') return _esc(_conf(v).label);   // map — never print the raw word
    if(Array.isArray(v)) return v.map(function(x){ return _esc(String(x)); }).join(', ');
    if(v && typeof v==='object') return _esc(JSON.stringify(v));
    return _esc(String(v));
  }
  function _allFieldsHtml(rec, skip){
    var h = '';
    Object.keys(rec).forEach(function(k){
      if(skip && skip.indexOf(k)!==-1) return;
      if(/verified/i.test(k) || /needs[\s_]*(?:check|verification)/i.test(k)) return;  // key's label would carry a banned word
      var v = rec[k];
      if(v==null) return;
      if(typeof v==='string' && v.trim()==='') return;
      if(typeof v==='string' && _isUnresolved(v)) return;   // skip unresolved-status values (badge carries the signal)
      if(Array.isArray(v) && !v.length) return;
      h += '<div class="fin-hub-field"><span class="fin-hub-k">'+_esc(_label(k))+'</span><span class="fin-hub-v">'+_fmtField(k,v)+'</span></div>';
    });
    return h;
  }
  // Reader panel fields — ONLY these, with plain names. Ids, codes, true/false, check notes and
  // internal notes are never shown (they were, via _allFieldsHtml, until 26 Nov 2026).
  var _READER_FIELDS = {
    book:     [['title_original','Original title'],['year_ce','Written (CE)'],['year_ah','Written (AH)'],['language','Language'],['significance','Why it matters']],
    scholar:  [['birth_year','Born'],['death_year','Died'],['nationality','Country'],['madhhab','School'],['institution','Institution'],['role','Role'],['key_contribution','Contribution'],['controversy','Debated']],
    event:    [['year','Year'],['type','Kind'],['country','Country'],['description','What happened']],
    contract: [['type','Type'],['description','What it is']],
    term:     [['category','Category'],['definition','Meaning'],['earliest_source','Earliest source'],['earliest_date_ce','Earliest date'],['modern_usage','Today']],
    family:   [['origin_period','Origin'],['current_status','Today']]
  };
  function _readerFields(kind, rec){
    var h = '';
    (_READER_FIELDS[kind] || []).forEach(function(f){
      var v = rec[f[0]];
      if(v == null || typeof v === 'object' || typeof v === 'boolean') return;
      v = _pubClean(String(v)).replace(/_/g, ' ');
      if(!v || _isUnresolved(v) || _PUB_CODE.test(v) || /https?:\/\//i.test(v)) return;
      if(/^not found\.?$/i.test(v) && !/year/.test(f[0])) return;
      h += '<div class="fin-hub-field"><span class="fin-hub-k">'+_esc(f[1])+'</span><span class="fin-hub-v">'+_esc(v)+'</span></div>';
    });
    return h + _storyHtml(rec, 'Story');
  }
  function _selChips(items){
    if(!items.length) return '<span class="fin-hub-none">none</span>';
    return items.map(function(it){
      return '<span class="fin-hub-chip" data-sel-kind="'+_esc(it.kind)+'" data-sel-id="'+_esc(it.id)+'"'
        + (it.color?' style="border-color:'+it.color+';color:'+it.color+'"':'') + '>'+_esc(it.label)+'</span>';
    }).join('');
  }
  function _termCardHtml(t){
    var en = t.enrichment;
    var hasEn = !!(en && typeof en === 'object');
    return '<div class="fin-term-card">'
      + '<div class="fin-term-ar">'+_esc(t.term_arabic||'')+'</div>'
      + '<div class="fin-term-en">'+_esc(t.term_english||'')+' <span class="fin-badge fin-badge-'+_conf(t.assurance).key+'">'+_conf(t.assurance).label+'</span></div>'
      + ((t.earliest_source && !_isUnresolved(t.earliest_source))?'<div class="fin-term-src">'+_esc(_pubClean(t.earliest_source))+'</div>':'')
      + (hasEn ? ('<span class="fin-term-links-toggle" data-term-enrich-toggle="1">▸ links</span>'
                 + '<div class="fin-term-enrich">' + _termEnrichHtml(en) + '</div>') : '')
      + '</div>';
  }
  // Look up a Qur'an-word row by its word_id in the filter map (used for enrichment word chips).
  function _qWordById(id){
    var rows = (D.quranWordMap && D.quranWordMap.rows) || [];
    for(var i=0;i<rows.length;i++){ if(rows[i] && rows[i].word_id === id) return rows[i]; }
    return null;
  }
  // Expandable enrichment body for a term card. Sections in order: Qur'an words → Contracts → Concept
  // family → Standards; each skipped when empty. If none of the four link kinds exist, one muted line.
  // lineage_refs and the internal *_link_tag strings are intentionally NOT shown.
  function _termEnrichHtml(en){
    var qids  = (en.quran_word_ids   || []);
    var qvers = (en.quran_word_verses|| []);
    var cids  = (en.contract_ids     || []);
    var fids  = (en.family_ids       || []);
    var srefs = (en.standard_refs    || []);
    if(!qids.length && !cids.length && !fids.length && !srefs.length){
      return '<div class="fin-hub-none">No approved links yet for this term.</div>';
    }
    var h = '';
    // a) Qur'an words — word chips, then verse cards (same markup as _versesHtml).
    if(qids.length || qvers.length){
      h += '<div class="fin-term-enrich-sec">Qur\'an words</div>';
      if(qids.length){
        h += '<div class="fin-hub-chips">' + qids.map(function(id){
          var w = _qWordById(id); var lab = w ? (w.arabic || w.english || id) : id;
          return '<span class="fin-hub-chip">'+_esc(lab)+'</span>';
        }).join('') + '</div>';
      }
      qvers.forEach(function(vs){
        var p = String(vs).split(':'); var S = p[0]; var A = p.slice(1).join(':');
        h += '<div class="fin-q-card"><div class="fin-q-line">'
          + '<span class="fin-q-ref">Qur\'an '+_esc(S)+':'+_esc(A)+'</span>'
          + '<a class="fin-q-read" href="#start?surah='+_esc(S)+'&verse='+_esc(A)+'" data-s="'+_esc(S)+'" data-a="'+_esc(A)+'">READ</a>'
          + '</div></div>';
      });
    }
    // b) Contracts — clickable selection chips.
    if(cids.length){
      h += '<div class="fin-term-enrich-sec">Contracts</div><div class="fin-hub-chips">'
         + _selChips(cids.map(function(c){ return {kind:'contract', id:c, label:(_idx.contract[c]||{}).name||c}; })) + '</div>';
    }
    // c) Concept family — clickable selection chips with family colour.
    if(fids.length){
      h += '<div class="fin-term-enrich-sec">Concept family</div><div class="fin-hub-chips">'
         + _selChips(fids.map(function(f){ var fm=_idx.family[f]||{}; return {kind:'family', id:f, label:fm.family_name||f, color:fm.color}; })) + '</div>';
    }
    // d) Standards (clause-verified) — name, then each clause row, then a muted verified tag.
    if(srefs.length){
      h += '<div class="fin-term-enrich-sec">Standards (clause-verified)</div>';
      srefs.forEach(function(sr){
        h += '<div class="fin-term-std-name">'+_esc(sr.standard||'')+'</div>';
        (sr.clauses||[]).forEach(function(cl){ h += '<div class="fin-term-std-clause">'+_esc(cl)+'</div>'; });
        if(sr.verified) h += '<div class="fin-term-std-ver">'+_esc(_stdCheckedLine(sr.verified))+'</div>';
      });
    }
    return h;
  }
  function _versesHtml(verses){
    var h = '<div class="fin-hub-sec">Qur\'an references ('+verses.length+')<span class="fin-hub-sub"> · from dataset citations — pending vetting</span></div>';
    if(!verses.length){
      h += '<div class="fin-hub-none">No Qur\'an verse cited in the dataset for this — needs sourcing.</div>';
    } else {
      verses.forEach(function(v){
        h += '<div class="fin-q-card"><div class="fin-q-line">'
          + '<span class="fin-q-ref">Qur\'an '+v.surah+':'+v.ayah+'</span>'
          + '<a class="fin-q-read" href="#start?surah='+v.surah+'&verse='+v.ayah+'" data-s="'+v.surah+'" data-a="'+v.ayah+'">READ</a></div>'
          + '<div class="fin-q-cited">cited for '+_esc(v.cited_for||'')+'</div></div>';
      });
    }
    return h;
  }
  function _hubHeader(title, conf, color){
    var badge = conf ? '<span class="fin-badge fin-badge-'+conf.key+'">'+conf.label+'</span>' : '';
    var sw = color ? '<span class="fin-hub-swatch" style="background:'+color+'"></span>' : '';
    return '<div class="fin-hub-head">'+sw+'<span class="fin-hub-title">'+title+'</span>'+badge+'</div>';
  }
  function _hubRow(kind, id){
    var rec = _idx[kind][id]; if(!rec) return '';
    var title = (kind==='scholar') ? rec.name : (kind==='book') ? (rec.title_english||rec.title_original||rec.id) : rec.event;
    var h = _hubHeader(_esc(title), _conf(rec.assurance), null);
    h += '<div class="fin-hub-sec">About</div>';
    h += _readerFields(kind, (kind==='book' && rec.title_original === title) ? Object.assign({}, rec, {title_original: null}) : rec);

    var cs = Array.from(_rowContracts(kind, id));
    if(kind==='scholar'){
      var bks = Array.from(_booksForScholar(id)).map(function(b){ return {kind:'book', id:b, label:(_idx.book[b]||{}).title_english||b}; });
      var evs = Array.from(_eventsForScholar(id)).map(function(e){ return {kind:'event', id:e, label:(_idx.event[e]||{}).event||e}; });
      h += '<div class="fin-hub-sec">Linked books</div><div class="fin-hub-chips">'+_selChips(bks)+'</div>';
      h += '<div class="fin-hub-sec">Linked events</div><div class="fin-hub-chips">'+_selChips(evs)+'</div>';
    } else if(kind==='book'){
      var a = _bookAuthorId(rec);
      var authHtml = (a && _idx.scholar[a]) ? _selChips([{kind:'scholar', id:a, label:_idx.scholar[a].name}]) : '<span class="fin-hub-none">'+_esc(_bookAuthorPlain(rec))+'</span>';
      h += '<div class="fin-hub-sec">Author</div><div class="fin-hub-chips">'+authHtml+'</div>';
      if(rec.public_url) h += '<div class="fin-hub-sec">Read</div><a class="fin-q-read" href="'+_esc(rec.public_url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">READ ↗</a>';
    } else {
      var scs = (rec.linked_scholars||[]).map(function(s){ return {kind:'scholar', id:s, label:(_idx.scholar[s]||{}).name||s}; });
      var m = D.crosslinks.events_to_scholars || {};
      (m[id]||[]).forEach(function(s){ if(!scs.some(function(x){ return x.id===s; })) scs.push({kind:'scholar', id:s, label:(_idx.scholar[s]||{}).name||s}); });
      h += '<div class="fin-hub-sec">Linked scholars</div><div class="fin-hub-chips">'+_selChips(scs)+'</div>';
    }
    h += '<div class="fin-hub-sec">Contracts touched</div><div class="fin-hub-chips">'
       + _selChips(cs.map(function(c){ return {kind:'contract', id:c, label:(_idx.contract[c]||{}).name||c}; })) + '</div>';
    h += '<div class="fin-hub-sec">Concepts touched</div><div class="fin-hub-chips">'
       + _selChips(_famsForContracts(new Set(cs)).map(function(fid){ var fm=_idx.family[fid]; return {kind:'family', id:fid, label:fm.family_name, color:fm.color}; })) + '</div>';
    h += _versesHtml(_rowVerses(kind, id));
    return h;
  }
  // Qur'anic origin section from q_to_c_map.json (D.qToCById) for a contract. SOLE authority for Q→C;
  // nothing here is derived by verse matching. Assurance drives chip weight: established (green) >
  // plausible (amber) > illustrative (muted, dashed). Juristic-derivation notes (plausible/illustrative)
  // show as a visible muted line, not hover-only.
  // Reader text of a Qur'an-to-contract note: drop internal wording and row codes (board US-009, 28 Nov 2026).
  function _qcNote(s){
    return String(s || '').replace(/^\s*HARD CASE,?\s*carried honestly:\s*/i, '')
      .replace(/\s*\(\s*[A-Z]{1,3}\d{2,4}(?:\s*[-\u2013+,]\s*[A-Z]{1,3}\d{2,4})*\s*\)/g, '')
      .replace(/\s*[\u2014\u2013\uFFFD-]\s*recorded without stretching\.?/i, '.')
      .replace(/^./, function(c){ return c.toUpperCase(); }).trim();
  }
  function _qcOriginHtml(cid){
    var row = (D.qToCById && D.qToCById[cid]) || null;
    if(!row) return '';   // no Q→C data (or file not loaded) → no section
    var h = '<div class="fin-hub-sec">Qur\'anic origin</div>';
    var links = row.links || [];
    if(!links.length){
      return h + '<div class="fin-hub-none">No sourced Qur\'anic origin link — juristic development only.</div>';
    }
    links.forEach(function(lk){
      var a = String(lk.assurance || '').toLowerCase();
      var w = _qWordById(lk.quran_word_id);
      var lab = w ? (w.arabic || w.english || lk.quran_word_id) : lk.quran_word_id;
      var cls = 'fin-hub-chip' + (a === 'plausible' ? ' fin-qc-plausible' : (a === 'illustrative' ? ' fin-qc-illustrative' : ''));
      // 'established' → existing green treatment (matches the Established assurance colour used across the view).
      var est = (a === 'established') ? ' style="color:#2ECC71;border-color:rgba(46,204,113,0.5);background:rgba(46,204,113,0.08)"' : '';
      h += '<div class="fin-hub-chips"><span class="'+cls+'"'+est+' title="'+_esc(_qcNote(lk.note))+'">'+_esc(lab)+'</span></div>';
      // Juristic-derivation caveat visible (not hover-only) for the softer assurances.
      if((a === 'plausible' || a === 'illustrative') && lk.note){
        h += '<div class="fin-qc-note">'+_esc(_qcNote(lk.note))+'</div>';
      }
      // verse_refs → the existing fin-q-card READ pattern (wired by the hub's .fin-q-read handler, which stopPropagation()s).
      (lk.verse_refs || []).forEach(function(vs){
        var p = String(vs).split(':'); var S = p[0], A = p.slice(1).join(':');
        h += '<div class="fin-q-card"><div class="fin-q-line">'
          + '<span class="fin-q-ref">Qur\'an '+_esc(S)+':'+_esc(A)+'</span>'
          + '<a class="fin-q-read" href="#start?surah='+_esc(S)+'&verse='+_esc(A)+'" data-s="'+_esc(S)+'" data-a="'+_esc(A)+'">READ</a>'
          + '</div></div>';
      });
      // lk.evidence is not shown: it holds only internal file names and row codes (board US-009, 28 Nov 2026).
    });
    return h;
  }
  // ── Family tree of a contract (usul_branches). Root = <cid>-B00; children by from_version,
  //    dated first by year_ce, undated after in file order. Never shows ids, traces, trace_audit or short_note.
  function _nfv(v){ return v == null || v === '' || /^not found/i.test(String(v)); }
  function _ftTrad(t){
    if(!t || typeof t !== 'object') return '';
    var p = [t.sect, t.school].filter(function(x){ return !_nfv(x); });
    if(p.length === 2 && p[0] === 'all' && p[1] === 'all') return 'All schools';
    return p.filter(function(x, i){ return p.indexOf(x) === i; }).join(' · ');
  }
  function _ftWho(v){
    if(v === 'all') return 'All schools';
    if(Array.isArray(v)) return v.filter(function(x){ return !_nfv(x); }).join('; ');
    return _nfv(v) ? '' : String(v);
  }
  function _ftSources(list){
    var h = '';
    (list || []).forEach(function(s){
      if(!s) return;
      h += '<div class="fin-ft-src">'
         + (s.url ? '<a class="fin-ft-link" href="'+_esc(s.url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">'+_esc(s.title || s.url)+' ↗</a>' : _esc(s.title || ''))
         + (s.quote ? '<div class="fin-ft-quote">&#8220;'+_esc(s.quote)+'&#8221;</div>' : '')
         + '</div>';
    });
    return h ? '<div class="fin-ft-k">Sources</div>' + h : '';
  }
  function _ftKids(cid){
    var kids = {};
    D.branches.forEach(function(r, i){
      if(r.contract_id !== cid || !r.from_version || r.from_version === 'none') return;
      (kids[r.from_version] = kids[r.from_version] || []).push({ r:r, i:i });
    });
    Object.keys(kids).forEach(function(k){
      kids[k].sort(function(a, b){
        var ay = typeof a.r.year_ce === 'number', by = typeof b.r.year_ce === 'number';
        if(ay && by) return a.r.year_ce - b.r.year_ce || a.i - b.i;
        if(ay !== by) return ay ? -1 : 1;
        return a.i - b.i;
      });
    });
    return kids;
  }
  function _ftNode(r, kids){
    var yr = (typeof r.year_ce === 'number') ? (r.year_ce + ' CE') : 'year not known';
    var tr = _ftTrad(r.tradition);
    var h = '<li class="fin-ft-li"><details class="fin-ft-node" data-ft-node="'+_esc(r.id)+'">'
          + '<summary class="fin-ft-sum"><span class="fin-ft-yr">'+_esc(yr)+'</span>'
          + '<span class="fin-ft-name">'+_esc(r.new_version_name || '')+'</span>'
          + (_nfv(r.scholar) ? '' : '<span class="fin-ft-who">'+_esc(r.scholar)+'</span>')
          + (tr ? '<span class="fin-ft-trad">'+_esc(tr)+'</span>' : '')
          + '</summary><div class="fin-ft-body">';
    if(!_nfv(r.what_changed)) h += '<div class="fin-ft-k">What changed</div>' + _paras(r.what_changed);
    if(!_nfv(r.why)) h += '<div class="fin-ft-k">Why</div>' + _paras(r.why);
    var ac = _ftWho(r.accepted_by), rj = _ftWho(r.rejected_by);
    if(ac) h += '<div class="fin-ft-k">Accepted by</div><div class="fin-ft-v">'+_esc(ac)+'</div>';
    if(rj) h += '<div class="fin-ft-k">Rejected by</div><div class="fin-ft-v">'+_esc(rj)+'</div>';
    h += _ftSources(r.sources) + '</div></details>';
    var ch = kids[r.id] || [];
    if(ch.length){ h += '<ul class="fin-ft-ul">'; ch.forEach(function(k){ h += _ftNode(k.r, kids); }); h += '</ul>'; }
    return h + '</li>';
  }
  // One family-tree step in the details panel (timeline row or name tag clicked). 28 Nov 2026.
  // Same fields as the tree (never ids, traces, trace_audit or short_note), plus where it came from and what it became.
  function _hubBranch(r){
    var col = CONTRACT_COLORS[r.contract_id] || null;
    var yr = (typeof r.year_ce === 'number') ? r.year_ce + ' CE' : 'Year not known';
    var h = _hubHeader(_esc(r.new_version_name || ''), _brIsSplit(r) ? BR_SPLIT : BR_CHANGE, col);
    h += '<div class="fin-ft-v"><b>'+_esc(yr)+'</b>'+(_nfv(r.year_how_known) ? '' : ' — '+_esc(r.year_how_known))+'</div>';
    if(!_nfv(r.scholar)) h += '<div class="fin-ft-k">Who</div><div class="fin-ft-v">'+_esc(r.scholar)+'</div>';
    var tr = _ftTrad(r.tradition);
    if(tr) h += '<div class="fin-ft-k">School</div><div class="fin-ft-v">'+_esc(tr)+'</div>';
    var link = function(x){ return '<span class="fin-ft-goto" data-br-goto="'+_esc(x.id)+'">'+_esc(_brShort(x))+(typeof x.year_ce === 'number' ? ' ('+x.year_ce+' CE)' : '')+' ›</span>'; };
    var par = (r.from_version && r.from_version !== 'none') ? D.branchById[r.from_version] : null;
    if(par) h += '<div class="fin-ft-k">Grew out of</div><div class="fin-ft-v">'+link(par)+'</div>';
    var ch = (_ftKids(r.contract_id)[r.id] || []).map(function(k){ return k.r; });
    if(ch.length) h += '<div class="fin-ft-k">'+(ch.length > 1 ? 'Split into' : 'Became')+'</div>'
                     + ch.map(function(x){ return '<div class="fin-ft-v">'+link(x)+'</div>'; }).join('');
    if(!_nfv(r.what_changed)) h += '<div class="fin-hub-sec">What changed</div>' + _paras(r.what_changed);
    if(!_nfv(r.why)) h += '<div class="fin-hub-sec">Why</div>' + _paras(r.why);
    var ac = _ftWho(r.accepted_by), rj = _ftWho(r.rejected_by);
    if(ac) h += '<div class="fin-ft-k">Accepted by</div><div class="fin-ft-v">'+_esc(ac)+'</div>';
    if(rj) h += '<div class="fin-ft-k">Rejected by</div><div class="fin-ft-v">'+_esc(rj)+'</div>';
    h += _ftSources(r.sources);
    var cn = (_idx.contract[r.contract_id] || {}).name || r.contract || '';
    if(cn) h += '<div class="fin-hub-sec">Whole family tree</div><div class="fin-hub-chips">'+_selChips([{ kind:'contract', id:r.contract_id, label:cn }])+'</div>';
    return h;
  }
  function _familyTreeHtml(cid){
    var root = D.branchById && D.branchById[cid + '-B00'];
    if(!root) return '';
    var n = D.branches.filter(function(r){ return r.contract_id === cid; }).length;
    return '<div class="fin-hub-sec">Family tree ('+n+' steps)</div>'
         + '<div class="fin-ft-hint">From the Qur\'an word to today\'s forms. Open a step to see what changed and the sources.</div>'
         + '<ul class="fin-ft-ul fin-ft-root">' + _ftNode(root, _ftKids(cid)) + '</ul>';
  }
  // ── Origin of a term (usul_term_origins).
  function _termOriginHtml(tid){
    var o = D.termOrigin && D.termOrigin[tid];
    if(!o) return '';
    var h = '<div class="fin-hub-sec">Origin</div><div class="fin-ft-origin">';
    if(!_nfv(o.plain_meaning)) h += _paras(o.plain_meaning);
    var fy = (typeof o.first_year_ce === 'number')
      ? 'First seen: ' + o.first_year_ce + ' CE' + (_nfv(o.year_how_known) ? '' : ' (' + o.year_how_known + ')')
      : 'First seen: not found';
    h += '<div class="fin-ft-v">'+_esc(fy)+'</div>';
    var cb = o.created_by || {};
    h += '<div class="fin-ft-v">'+(_nfv(cb.name) ? 'Created by: not found' : 'Created by: '+_esc(cb.name)+(_nfv(cb.kind) ? '' : ' ('+_esc(cb.kind)+')'))+'</div>';
    var br = (o.branch_id && o.branch_id !== 'none') ? D.branchById[o.branch_id] : null;
    if(br){
      var cn = (_idx.contract[br.contract_id] || {}).name || br.contract || '';
      h += '<div class="fin-ft-v">In the family tree: <span class="fin-ft-goto" data-ft-goto="'+_esc(br.id)+'">'+_esc(cn)+' — '+_esc(br.new_version_name || '')+' ›</span></div>';
    }
    h += _ftSources(o.sources);
    return h + '</div>';
  }
  // Open one tree step: select its contract, then open + scroll to the step.
  function _ftGoto(bid){
    var br = D.branchById[bid]; if(!br) return;
    _selectContract(br.contract_id);
    var el = document.querySelector('[data-ft-node="'+bid+'"]');
    if(!el) return;
    var p = el; while(p){ if(p.tagName === 'DETAILS') p.open = true; p = p.parentElement; }
    el.classList.add('fin-ft-flash');
    el.scrollIntoView({ block:'center' });
  }
  function _hubContract(c){
    if(!c) return '';
    var h = _hubHeader(_esc(c.name), _conf(c.assurance), null);
    h += '<div class="fin-hub-sec">About</div>' + _readerFields('contract', c);
    h += _qcOriginHtml(c.id);   // Qur'anic origin — after Details, before Terms
    h += _familyTreeHtml(c.id);   // Family tree — how the contract split into versions
    var terms = D.terms.filter(function(t){ return _termContracts(t).indexOf(c.id)!==-1; });
    h += '<div class="fin-hub-sec">Terms under this contract ('+terms.length+')</div>';
    terms.forEach(function(t){ h += _termCardHtml(t); });
    var bks = D.books.filter(function(b){ return (b.contracts_covered||[]).indexOf(c.id)!==-1; }).map(function(b){ return {kind:'book', id:b.id, label:((b.title_english && !/^not found/i.test(b.title_english)) ? b.title_english : (b.title_original || b.id))}; });
    var evs = D.events.filter(function(e){ return (e.linked_contracts||[]).indexOf(c.id)!==-1; }).map(function(e){ return {kind:'event', id:e.id, label:e.event}; });
    h += '<div class="fin-hub-sec">Books</div><div class="fin-hub-chips">'+_selChips(bks)+'</div>';
    h += '<div class="fin-hub-sec">Events</div><div class="fin-hub-chips">'+_selChips(evs)+'</div>';
    h += _versesHtml(_contractVerses(c.id));
    h += _reportBackTag(c.id);
    return h;
  }
  // Details panel for a single term (from a term origin marker or an undated chip).
  // Plain-language heading for a spine relation; unknown relations show the raw name (underscores → spaces).
  function _spineRelLabel(rel){
    return rel === 'descends_from' ? 'Comes from'
         : rel === 'revealed_in'   ? "Qur'an word"
         : rel === 'governed_by'   ? 'Governed by'
         : String(rel || '').replace(/_/g, ' ');
  }
  function _spineTagColor(tag){ return tag === 'verified' ? '#2ECC71' : tag === 'plausible' ? '#F59E0B' : '#8A94A2'; }
  // Connections section for a term: every crosslinks_spine edge it touches, grouped by relation, each
  // edge a tag-coloured chip for the OTHER endpoint. C##/T### clickable; Q## shows the word; else plain.
  // Returns '' when the term has no edges (caller then renders no section). Never drops an edge.
  function _spineConnectionsHtml(termId){
    var edges = _spineById[termId] || [];
    if(!edges.length) return '';
    var order = [], groups = {};
    edges.forEach(function(e){
      var rel = e.relation || 'related';
      if(!groups[rel]){ groups[rel] = []; order.push(rel); }
      groups[rel].push(e);
    });
    var h = '<div class="fin-hub-sec">Connections</div>';
    order.forEach(function(rel){
      h += '<div class="fin-spine-rel">'+_esc(_spineRelLabel(rel))+'</div><div class="fin-hub-chips">';
      groups[rel].forEach(function(e){
        var other = (e.from_id === termId) ? e.to_id : e.from_id;
        var col = _spineTagColor(e.tag);
        var titleAttr = e.evidence ? ' title="'+_esc(e.evidence)+'"' : '';
        var label, clickAttr = '', clk = '';
        if(/^C\d{2}$/.test(other)){
          label = (_idx.contract[other] || {}).name || other;
          clickAttr = ' data-sel-kind="contract" data-sel-id="'+_esc(other)+'"'; clk = ' clk';
        } else if(/^T\d+$/.test(other)){
          label = (_idx.term[other] || {}).term_english || other;
          clickAttr = ' data-spine-term="'+_esc(other)+'"'; clk = ' clk';
        } else if(/^Q\d+$/.test(other)){
          var qw = ((D.qlayer && D.qlayer.rows) || []).filter(function(w){ return w.id === other; })[0];
          label = qw ? ((qw.arabic ? qw.arabic + ' ' : '') + (qw.english || '')).trim() : other;
        } else {
          label = other;   // standards text / lineage row ids → plain, verbatim
        }
        h += '<span class="fin-spine-chip'+clk+'" style="border-color:'+col+'"'+clickAttr+titleAttr+'>'+_esc(label)+'</span>';
      });
      h += '</div>';
    });
    return h;
  }
  function _hubTerm(t){
    if(!t) return '';
    var h = _hubHeader(_esc(t.term_english || t.id), _conf(t.assurance), null);
    if(t.term_arabic) h += '<div class="fin-hub-field"><span class="fin-hub-k">Arabic</span><span class="fin-hub-v" style="direction:rtl;text-align:right">'+_esc(t.term_arabic)+'</span></div>';
    // Details — every field except the ones already shown (english/arabic/assurance) and the enrichment object.
    h += '<div class="fin-hub-sec">About</div>' + _readerFields('term', t);
    h += _termOriginHtml(t.id);   // Origin — first seen, created by, its step in the family tree
    var en = t.enrichment;
    if(en && typeof en === 'object'){
      h += '<div class="fin-hub-sec">Links</div>' + _termEnrichHtml(en);   // reuse existing enrichment renderer
    }
    // Lineage birth-row (RV term_lineage_links) — rendered verbatim from the data file; no composed claims.
    var _ll = (D.lineageLinks || {})[t.id];
    if(_ll){
      h += '<div class="fin-hub-sec">Lineage</div>';
      if(_ll.status === 'CITED' && _ll.born_at_row){
        h += '<div class="fin-hub-field"><span class="fin-hub-k">Born at row</span><span class="fin-hub-v">'+_esc(_ll.born_at_row)+' <span style="color:#7BD88F;border:1px solid #7BD88F;border-radius:3px;padding:0 4px;font-size:10px;letter-spacing:.5px">CITED</span></span></div>';
        if(_ll.evidence_quote) h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-style:italic">&#8220;'+_esc(_ll.evidence_quote)+'&#8221;</span></div>';
        if(_ll.source) h += '<div class="fin-hub-field"><span class="fin-hub-v" style="color:#8B95A5;font-size:11px">'+_esc(_ll.source)+'</span></div>';
      } else {
        h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-style:italic;color:#8B95A5">No cited birth row yet &#8212; needs verification.</span></div>';
      }
    }
    h += _spineConnectionsHtml(t.id);   // Connections — crosslinks_spine edges (skipped when there are none)
    h += '<div class="fin-hub-sec">Parent contract</div><div class="fin-hub-chips">'
       + _selChips(_termContracts(t).map(function(c){ return {kind:'contract', id:c, label:(_idx.contract[c]||{}).name||c}; })) + '</div>';
    return h;
  }
  function _hubFamily(fm){
    if(!fm) return '';
    var orig = _familyOrigin(fm);
    var h = _hubHeader(_esc(fm.family_name), null, fm.color);
    h += '<div class="fin-hub-sec">About</div>' + _readerFields('family', fm);
    h += '<div class="fin-hub-field"><span class="fin-hub-k">Origin (year)</span><span class="fin-hub-v">'+(orig.approx?'c.':'')+orig.year+' CE</span></div>';
    var terms = (fm.member_terms||[]).map(function(tid){ return _idx.term[tid]; }).filter(Boolean);
    h += '<div class="fin-hub-sec">Member terms ('+terms.length+')</div>';
    terms.forEach(function(t){ h += _termCardHtml(t); });
    h += '<div class="fin-hub-sec">Contracts</div><div class="fin-hub-chips">'
       + _selChips(Array.from(_familyContracts(fm)).map(function(c){ return {kind:'contract', id:c, label:(_idx.contract[c]||{}).name||c}; })) + '</div>';
    var pl=[], bl=[], evl=[];
    Array.from(_familyLinkedIds(fm)).forEach(function(idv){
      if(_idx.scholar[idv]) pl.push({kind:'scholar', id:idv, label:_idx.scholar[idv].name});
      else if(_idx.book[idv]) bl.push({kind:'book', id:idv, label:_idx.book[idv].title_english||idv});
      else if(_idx.event[idv]) evl.push({kind:'event', id:idv, label:_idx.event[idv].event});
    });
    h += '<div class="fin-hub-sec">Linked scholars</div><div class="fin-hub-chips">'+_selChips(pl)+'</div>';
    h += '<div class="fin-hub-sec">Linked books</div><div class="fin-hub-chips">'+_selChips(bl)+'</div>';
    h += '<div class="fin-hub-sec">Linked events</div><div class="fin-hub-chips">'+_selChips(evl)+'</div>';
    h += _versesHtml(_familyVerses(fm));
    return h;
  }
  // Banner label + verse list for the current selection (used when opening START).
  function _selVerses(){
    if(!_sel) return { label:'', verses:[] };
    if(_sel.type==='family'){ var fm=_idx.family[_sel.id]; return { label:(fm?fm.family_name:''), verses:(fm?_familyVerses(fm):[]) }; }
    if(_sel.type==='contract'){ var c=_idx.contract[_sel.id]; return { label:(c?c.name:''), verses:_contractVerses(_sel.id) }; }
    var rec=_idx[_sel.kind][_sel.id];
    var title = !rec ? '' : (_sel.kind==='scholar') ? rec.name : (_sel.kind==='book') ? (rec.title_english||rec.title_original||rec.id) : rec.event;
    return { label:title, verses:_rowVerses(_sel.kind, _sel.id) };
  }
  // REPORT Details card — built ONLY from fields already in the record's data. Never composes new sentences.
  function _repHubCard(sel){
    var u = sel.rec || {}, id = u.id || '';
    var h = '<div class="fin-hub-head"><span class="fin-hub-title">OI-'+(sel.idx + 1)+' · '+_esc(id)+'</span></div>';

    // 1 — From the document: verbatim clause texts mapped to this item in the active case's excerpt_map.
    h += '<div class="fin-hub-sec">From the document</div>';
    var dc = _activeCase();
    if(!dc){
      h += '<div class="fin-hub-none">demo case file not loaded</div>';
    } else {
      var refs = (dc.excerpt_map && dc.excerpt_map[id]) || null;
      var clauses = dc.clauses || [];
      if(refs && refs.length){
        refs.forEach(function(no){
          var cl = clauses.filter(function(c){ return c.no === no; })[0];
          if(cl) h += '<div class="fin-rep-quote">Clause '+_esc(no)+': '+_esc(cl.text)+'</div>';
        });
      } else {
        h += '<div class="fin-hub-none">No excerpt mapped for this item.</div>';
      }
    }

    // 2 — Possibly affected standards: the name + honest status already linked to this item.
    h += '<div class="fin-hub-sec">Possibly affected standards</div>';
    if(u.label)  h += '<div class="fin-hub-field"><span class="fin-hub-v" style="font-weight:600">'+_esc(u.label)+'</span></div>';
    if(u.honest) h += '<div class="fin-hub-field"><span class="fin-hub-k">Status</span><span class="fin-hub-v">'+_esc(u.honest)+'</span></div>';

    // 3 — Cross-reference pill (kept here in the hub only) + 4 — existing evidence fields, ladder order.
    var pill = '';
    if(/^K\d/.test(id)){                                   // K-id → its C08 ladder record's own fields
      var kr = (D.lineage_v4 || []).filter(function(r){ return r.contract === 'C08' && r.id === id; })[0];
      if(kr){
        if(kr.detail)           h += '<div class="fin-hub-sec">Detail</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(kr.detail)+'</span></div>';
        if(kr.evidence_display) h += '<div class="fin-hub-field"><span class="fin-hub-k">Evidence</span><span class="fin-hub-v">'+_esc(kr.evidence_display)+'</span></div>';
        if(id === 'K020' && kr.position) h += '<div class="fin-hub-field"><span class="fin-hub-k">Position</span><span class="fin-hub-v">'+_esc(kr.position)+'</span></div>';
      }
      pill = '<span class="fin-hub-chip fin-rep-chip" data-report-kl="'+_esc(id)+'">Open in LADDER →</span>';
    } else if(/^Q\d/.test(id)){                            // Q-id → cited verse ref + gist, or the standard_landing ref used
      var w = ((D.qlayer && D.qlayer.rows) || []).filter(function(x){ return x.id === id; })[0];
      if(w){
        if(u.code){
          var land = (w.standard_landing || []).filter(function(s){ return String(s.ref || '').indexOf(u.code) === 0; })[0];
          if(land && land.ref) h += '<div class="fin-hub-sec">Cited landing</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(land.ref)+'</span></div>';
        } else {
          var v = (w.verse_refs || [])[0];
          if(v){
            if(v.ref)  h += '<div class="fin-hub-sec">Cited verse</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(v.ref)+_finVerseTag(v.ref)+'</span></div>';
            if(v.gist) h += '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(v.gist)+'</span></div>';
          }
        }
      }
      pill = '<span class="fin-hub-chip fin-rep-chip" data-report-q="'+_esc(id)+'">Open word →</span>';
    } else {                                               // standard code / KB-GS1 → name+status (already above) + KB implication line
      if(id === 'KB-GS1'){
        var note = _idx.kbnote['KB-GS1'];
        if(note && note.implications && note.implications.length)
          h += '<div class="fin-hub-sec">Implication</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(_kbFlat(note.implications[0]))+'</span></div>';
      }
      if(u.code && _idx.standard[u.code]) pill = '<span class="fin-std-link fin-hub-chip" data-std="'+_esc(u.code)+'">Open '+_esc(u.code)+' card →</span>';
    }
    if(pill) h += '<div class="fin-hub-chips" style="padding-top:8px">'+pill+'</div>';

    // Scholar decision — ACCEPT / HOLD / REFER BACK. Session-only; click the chosen one again to clear.
    var act = _repActions[id];
    h += '<div class="fin-hub-sec">Scholar decision</div>'
       + '<div class="fin-oi-decide" data-oiid="'+_esc(id)+'">'
       + '<button type="button" class="fin-oi-dbtn green'+(act === 'accept' ? ' chosen' : '')+'" data-oi-act="accept">ACCEPT</button>'
       + '<button type="button" class="fin-oi-dbtn orange'+(act === 'hold' ? ' chosen' : '')+'" data-oi-act="hold">HOLD</button>'
       + '<button type="button" class="fin-oi-dbtn red'+(act === 'refer' ? ' chosen' : '')+'" data-oi-act="refer">REFER BACK</button>'
       + '</div>'
       + '<div class="fin-accept-note">'+ACCEPT_MEANS+'</div>';
    return h;
  }
  // FAB severity chip (high=red, medium=amber, low=grey) and principle confidence chip (verified=green, plausible=amber).
  function _fabSevChip(sev){
    var c = (sev === 'high') ? 'high' : (sev === 'medium') ? 'med' : 'low';
    return '<span class="fin-fab-sev '+c+'">'+_esc(sev || '')+'</span>';
  }
  var ACCEPT_MEANS = '<b>ACCEPT</b> = you agree with the point the software raised. It does not approve the clause.';
  function _repKeyHtml(){
    return '<div class="fin-rep-key"><div class="fin-rep-key-h">What the tags mean</div><ul>'
      + '<li><b>HIGH / MEDIUM / LOW</b> = the order the software suggests for review. Not a ruling.</li>'
      + '<li><b>SOURCE-CHECKED</b> = our team compared the clause named on the card with the text of the standard. No scholar has checked it, and the finding itself is still unverified.</li>'
      + '<li><b>PLAUSIBLE</b> = the clause has not been source-checked.</li>'
      + '<li>' + ACCEPT_MEANS + '</li></ul></div>';
  }
  function _fabConfChip(tag){
    var c = (tag === 'verified') ? 'green' : (tag === 'plausible') ? 'amber' : 'grey';
    return '<span class="fin-fab-conf '+c+'">'+_esc(tag === 'verified' ? 'source-checked' : (tag || ''))+'</span>';
  }
  // FAB open-item panel — three labelled blocks, affected-standards chips, then the persisted scholar box.
  function _fabHubCard(item, idx){
    item = item || {};
    var h = '<div class="fin-hub-head"><span class="fin-hub-title">'+_esc(item.id || '')+' · '+_esc(item.title || '')+'</span></div>';

    // a) FROM THE DOCUMENT — quoted text + "case · clause_ref" sub-line.
    var fd = item.from_document || {};
    h += '<div class="fin-hub-sec">From the document</div>';
    if(fd.quoted_text){
      var _qr = (_liveDoc && _liveDoc.text) ? _docFindRange(_liveDoc.text, fd.quoted_text) : null;
      if(_liveDoc && _liveDoc.text) h += '<div class="fin-rep-quote fin-rep-quote-jump" data-q="'+_esc(fd.quoted_text)+'">'+_esc(fd.quoted_text)+'<span class="fin-doc-jump-tag">→ open in document</span></div>';
      else    h += '<div class="fin-rep-quote">'+_esc(fd.quoted_text)+'</div>';
    }
    h += _unvTag(fd.unverified_quote, true);
    h += '<div class="fin-fab-sub">'+_esc((fd.case || '') + ' · ' + (fd.clause_ref || ''))+'</div>';

    // b) THE STANDARD SAYS — principle text, clause_ref bold tag, confidence chip.
    var pr = item.principle || {};
    h += '<div class="fin-hub-sec">Standard referred to</div>';
    if(pr.text)       h += '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(pr.text)+'</span></div>';
    if(pr.clause_ref) h += '<div class="fin-fab-clausetag">'+_esc(pr.clause_ref)+'</div>';
    // Guardrail: live (AI-generated) items always show PLAUSIBLE, never a stronger tag.
    var chipTag = (_repFabIdx === 'live') ? 'plausible' : pr.tag;
    if(chipTag)       h += _fabConfChip(chipTag);

    // c) POTENTIAL ISSUE — issue summary + repeated severity chip.
    h += '<div class="fin-hub-sec">Potential issue</div>';
    if(item.issue_summary) h += '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(item.issue_summary)+'</span></div>';
    h += '<div style="margin-top:6px">'+_fabSevChip(item.severity)+'</div>';

    // AFFECTED STANDARDS — clickable to the standards card when processed_deep_note; else a status label.
    h += '<div class="fin-hub-sec">Affected standards</div><div class="fin-hub-chips">';
    (item.affected_standards || []).forEach(function(a){
      var code  = _stdCode(a.code || '');
      var label = _esc(a.code || '') + ' — ' + _esc(a.name || '');
      if(a.status === 'processed_deep_note' && _idx.standard[code]){
        h += '<span class="fin-std-link fin-hub-chip" data-std="'+_esc(code)+'">'+label+'</span>';
      } else {
        // SOURCE-CHECKED covers only the clause named with it, so the chip says so for that standard.
        var _chk = pr.tag === 'verified' && String(pr.clause_ref || '').split(';').some(function(s){ return /SOURCE-CHECKED/.test(s) && (s + ' ').indexOf((a.code || '?') + ',') !== -1; });
        var stlabel = (a.status === 'pdf_on_disk_unprocessed') ? (_chk ? 'named clause checked, rest not yet processed' : 'not yet processed') : _esc(a.status || '');
        h += '<span class="fin-hub-chip fin-fab-stdchip fin-std-link" data-std="'+_esc(code)+'">'+label+' <span class="fin-fab-stdstatus">'+stlabel+'</span></span>';
      }
    });
    h += '</div>';

    // SCHOLAR DETERMINATION — persisted box (stance / rationale / signed name + auto date).
    var det = _schGet(item.id) || { stance:'', rationale:'', scholar_name:'', date:'' };
    h += '<div class="fin-hub-sec">Scholar determination</div>';
    h += '<div class="fin-fab-det" data-fabid="'+_esc(item.id || '')+'">'
       + '<div class="fin-oi-decide">'
       +   '<button type="button" class="fin-oi-dbtn green'+(det.stance === 'accept' ? ' chosen' : '')+'" data-fab-stance="accept">ACCEPT</button>'
       +   '<button type="button" class="fin-oi-dbtn orange'+(det.stance === 'hold' ? ' chosen' : '')+'" data-fab-stance="hold">HOLD</button>'
       +   '<button type="button" class="fin-oi-dbtn red'+(det.stance === 'refer' ? ' chosen' : '')+'" data-fab-stance="refer">REFER BACK</button>'
       + '</div>'
       + '<div class="fin-accept-note">'+ACCEPT_MEANS+'</div>'
       + '<textarea class="fin-fab-rationale" data-fab-rationale rows="4" placeholder="Scholar\'s reasoning, conditions, or required amendment...">'+_esc(det.rationale || '')+'</textarea>'
       + '<div class="fin-fab-signrow"><span class="fin-fab-signk">Signed:</span>'
       +   '<input type="text" class="fin-fab-name" data-fab-name placeholder="Scholar name" value="'+_esc(det.scholar_name || '')+'">'
       +   '<span class="fin-fab-date">'+(det.date ? ('Date: ' + _esc(det.date)) : '')+'</span></div>'
       + '</div>';
    return h;
  }
  // ── Rule checklist helpers ──
  var AI_READING = 'These results are an AI reading. The scholar decides. Not a ruling.';
  function _ruleVerdictChip(v){
    return (v === 'COMPLIANT') ? { cls:'fin-rep-ok', word:'APPEARS TO MEET' }
         : (v === 'NON_COMPLIANT') ? { cls:'fin-fab-badge-amber', word:'APPEARS NOT TO MEET' }
         : (v === 'NOT_APPLICABLE') ? { cls:'fin-fab-badge-grey', word:'NOT APPLICABLE' } : { cls:'fin-fab-badge-grey', word:'UNCLEAR' };
  }
  // A rule's standard code written exactly as the loaded standard id reads ("SS3" → "SS 3"); unchanged when not loaded.
  function _stdLoadedId(code){
    var n = _cgNormCode(code || ''); if(!n) return code || '';
    var keys = Object.keys(_idx.standard || {});
    for(var i = 0; i < keys.length; i++){ if(_cgNormCode(keys[i]) === n) return keys[i]; }
    return code || '';
  }
  // The open item a rule points at: same clause ref (_normText) or quotes that contain one another (_normQuote). -1 = none.
  function _ruleMatchItem(r, items){
    var rc = _normText(r.clause_ref || r.clause || ''), rq = _normQuote(r.document_quote || '');
    var hit = -1;
    (items || []).forEach(function(it, i){
      if(hit !== -1) return;
      var fd = (it && it.from_document) || {};
      var ic = _normText(fd.clause_ref || ''), iq = _normQuote(fd.quoted_text || '');
      if((rc && ic && rc === ic) || (rq && iq && (iq.indexOf(rq) !== -1 || rq.indexOf(iq) !== -1))) hit = i;
    });
    return hit;
  }
  // Panel card for one rule-checklist row (same section styling as an open item's card).
  function _ruleHubCard(r, items){
    var rv = _ruleVerdictChip(r.verdict);
    var fixed = null; _fix4AllRules().forEach(function(fr){ if(!fixed && fr.rule_id === r.rule_id) fixed = fr; });
    var sid = _stdLoadedId(r.code), srow = _idx.standard[sid] || {};
    var stdTitle = srow.title || srow.name || (fixed && fixed.standard) || '';
    var h = '<div class="fin-hub-head"><span class="fin-hub-title">RULE '+_esc(r.rule_id)+' · <span class="fin-rep-status '+rv.cls+'">'+rv.word+'</span></span></div>';
    h += '<div class="fin-accept-note">'+AI_READING+'</div>';
    h += '<div class="fin-hub-sec">Standard</div><div class="fin-hub-field"><span class="fin-hub-v">'+_esc(sid)+(stdTitle ? ' — '+_esc(stdTitle) : '')+'</span></div>';
    h += '<div class="fin-hub-sec">Standard referred to</div>';
    var rt = r.rule_text || (fixed && fixed.quote) || '';
    h += rt ? '<div class="fin-hub-field"><span class="fin-hub-v">'+_esc(rt)+'</span></div>' : '<div class="fin-hub-hint">No rule text in the fixed rule list.</div>';
    if(r.clause) h += '<div class="fin-fab-clausetag">'+_esc(sid)+' clause '+_esc(r.clause)+'</div>';
    h += '<div class="fin-hub-sec">From the document</div>';
    if(r.document_quote){
      var found = (_liveDoc && _liveDoc.text) ? _docFindRange(_liveDoc.text, r.document_quote) : null;
      if(found) h += '<div class="fin-rep-quote fin-rep-quote-jump" data-q="'+_esc(r.document_quote)+'">'+_esc(r.document_quote)+'<span class="fin-doc-jump-tag">→ open in document</span></div>';
      else      h += '<div class="fin-rep-quote">'+_esc(r.document_quote)+'</div>';
      h += _unvTag(r.unverified_quote, true);
    } else h += '<div class="fin-hub-hint">No document quote for this rule</div>';
    var oi = _ruleMatchItem(r, items);
    if(oi !== -1) h += '<div style="margin-top:10px"><span class="fin-rule-oi-link" data-goto-oi="'+oi+'">→ open item '+_esc((items[oi] && items[oi].id) || ('OI-' + (oi + 1)))+'</span></div>';
    else h += '<div class="fin-rule-oi-none" style="margin-top:10px">No open item raised for this clause'+(r.verdict === 'NON_COMPLIANT' ? ' — listed under Needs manual reference' : '')+'</div>';
    return h;
  }
  function _renderHub(){
    if(!_mounted) return;
    var hub = document.getElementById('finance-hub'); if(!hub) return;
    if(_mode === 'report'){
      // FAB compliance report → its own panel (separate from the 5 demo cases' hub).
      if(_repFabIdx !== null){
        var frep = _fabActiveReport();
        var fitems = (frep && frep.open_items) || [];
        var flabel = (_repFabIdx === 'live') ? ((frep && frep._liveNum) ? frep._liveNum : 'LIVE') : ((frep && frep.exhibit) || 'Demo report');
        var frh;
        var _selRule = _ruleSel ? (((frep && frep.rules_verdicts) || []).filter(function(r){ return r && r.rule_id === _ruleSel; })[0] || null) : null;
        if(_selRule){
          frh = _ruleHubCard(_selRule, fitems);
        } else if(_fabSel === null || !fitems[_fabSel]){
          frh = '<div class="fin-rep-hub-count">'+fitems.length+' open item'+(fitems.length === 1 ? '' : 's')+' — '+_esc(flabel)+'</div>'
              + '<div class="fin-hub-hint">Select an open item to inspect it.</div>';
        } else {
          frh = _fabHubCard(fitems[_fabSel], _fabSel);
        }
        hub.innerHTML = frh;
        _wireReport(hub);
        return;
      }
      // Blank-start state (live doc loaded, no case selected yet) — neutral hint, no saved-case count.
      if(_repFabIdx === null){
        hub.innerHTML = '<div class="fin-hub-hint">Run the live review, or pick a saved case, to see its open items here.</div>';
        return;
      }
      // Permanent first line: the open-item count = items with no green (accept) action yet.
      var n = _openReviewCount();
      var rh = '<div class="fin-rep-hub-count">'+n+' open item'+(n === 1 ? '' : 's')+' for scholar review</div>';
      if(!_repSel || !_repSel.rec){
        rh += '<div class="fin-hub-hint">Select Details → on an open item to inspect it.</div>';
      } else {
        rh += _repHubCard(_repSel);
      }
      hub.innerHTML = rh;
      _wireReport(hub);   // reuse the exact report jump wiring (data-report-kl / data-report-q / .fin-std-link)
      _wireFinJumps(hub);   // verse "→ read" pill on Cited verse
      return;
    }
    if(!_sel){
      var lead = (_mode === 'ladder') ? _coverageStripHtml() : '';
      var _hint = (_mode === 'trace') ? 'Pick a term — its full definition appears here.'
                                      : 'Select any person, book, event or concept to see everything tagged to it.';
      hub.innerHTML = lead
        + '<div class="fin-hub-head"><span class="fin-hub-title">Details</span></div>'
        + '<div class="fin-hub-hint">'+_hint+'</div>';
      if(_mode === 'ladder') _wireCoverageStrip(hub);
      return;
    }
    // lineage rows → the same rich lineage panel LADDER uses (sets hub.innerHTML + wires itself).
    if(_sel.type==='qword'){ var _qw = _qwordById(_sel.id); if(_qw){ _renderQwordHub(_qw); return; } }
    if(_sel.type==='person' || _sel.type==='book'){
      var _pb = (_sel.type==='person')
        ? _buildPeople().filter(function(p){ return p.key === _sel.id; })[0]
        : (D.books || []).filter(function(b){ return b.id === _sel.id; })[0];
      if(_pb){
        hub.innerHTML = (_sel.type==='person') ? _personHub(_pb) : _bookHub(_pb);
        _wirePlCommon(hub);
        _wireFinJumps(hub);
        hub.querySelectorAll('[data-pl-goto]').forEach(function(el){
          el.addEventListener('click', function(e){ e.stopPropagation(); var k = this.getAttribute('data-pl-goto'); _setMode('people'); _selectPerson(k); });
        });
        return;
      }
    }
    if(_sel.type==='row' && _sel.kind==='branch'){
      var _brr = D.branchById && D.branchById[_sel.id];
      if(_brr){
        hub.innerHTML = _hubBranch(_brr);
        hub.querySelectorAll('[data-br-goto]').forEach(function(el){
          el.addEventListener('click', function(e){ e.stopPropagation(); _selectRow('branch', el.getAttribute('data-br-goto')); });
        });
        hub.querySelectorAll('[data-sel-kind]').forEach(function(el){
          el.addEventListener('click', function(e){ e.stopPropagation(); _select(el.getAttribute('data-sel-kind'), el.getAttribute('data-sel-id')); });
        });
        return;
      }
    }
    if(_sel.type==='row' && _sel.kind==='lineage'){
      var _lr = _idx.lineage[_sel.id];
      if(_lr){ _renderLadderHub(_lr); return; }
    }
    var h = (_sel.type==='family') ? _hubFamily(_idx.family[_sel.id])
          : (_sel.type==='contract') ? _hubContract(_idx.contract[_sel.id])
          : (_sel.type==='term') ? _hubTerm(_idx.term[_sel.id])
          : _hubRow(_sel.kind, _sel.id);
    hub.innerHTML = h;
    hub.querySelectorAll('[data-sel-kind]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _select(el.getAttribute('data-sel-kind'), el.getAttribute('data-sel-id')); });
    });
    // Connections T### chips → open that term's details (contract chips use the [data-sel-kind] wiring above).
    hub.querySelectorAll('[data-spine-term]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _selectTerm(el.getAttribute('data-spine-term')); });
    });
    // Term Origin → its step in the contract family tree.
    hub.querySelectorAll('[data-ft-goto]').forEach(function(el){
      el.addEventListener('click', function(e){ e.stopPropagation(); _ftGoto(el.getAttribute('data-ft-goto')); });
    });
    hub.querySelectorAll('.fin-q-read').forEach(function(a){
      if(!a.hasAttribute('data-s')) return;   // skip the external book "READ ↗" link
      a.addEventListener('click', function(e){
        e.preventDefault(); e.stopPropagation();
        var sv = _selVerses();
        _openConceptInStart(sv.label, sv.verses, parseInt(this.getAttribute('data-s'),10), parseInt(this.getAttribute('data-a'),10));
      });
    });
    // Term-card enrichment toggle — expand/collapse the "▸ links" section; stopPropagation so the card/hub is not re-selected.
    hub.querySelectorAll('[data-term-enrich-toggle]').forEach(function(el){
      el.addEventListener('click', function(e){
        e.stopPropagation();
        var card = el.closest('.fin-term-card');
        var sec = card && card.querySelector('.fin-term-enrich');
        if(sec){ var open = sec.classList.toggle('open'); el.textContent = (open ? '▾ links' : '▸ links'); }
      });
    });
    _wireStdLinks(hub);   // standard-code links + report back-tag chips inside timeline hubs
  }

  // ── Toolbar (all multi-select .bv-dd-* dropdowns) ──
  function _ddHtml(id, label, opts, cfg){
    cfg = cfg || {};
    var h = '<div class="bv-dd-wrap" data-dd="'+id+'"><button class="bv-dd-btn" type="button" data-base="'+_esc(label)+'">'+_esc(label)+' <span style="opacity:.6">▾</span></button>';
    h += '<div class="bv-dd-panel">';
    if(cfg.search) h += '<input class="bv-dd-search" placeholder="search…">';
    if(cfg.allnone) h += '<div class="bv-dd-allnone"><span data-all="1">All</span><span data-none="1">None</span></div>';
    h += '<div class="bv-dd-scroll">';
    opts.forEach(function(o){
      h += '<div class="bv-ck-row'+(o.cls?' '+_esc(o.cls):'')+'" data-val="'+_esc(o.val)+'"><span class="bv-ck"></span>'
         + (o.color?'<span class="bv-ck-swatch" style="background:'+_esc(o.color)+'"></span>':'')
         + (o.prefix?'<span class="bv-ck-prefix">'+_esc(o.prefix)+'</span> ':'')
         + '<span class="bv-ck-label">'+_esc(o.label)+'</span>'
         + (o.badge?'<span class="fin-qword-badge">'+_esc(o.badge)+'</span>':'')
         + (o.count!=null?'<span class="bv-ck-count">'+o.count+'</span>':'')+'</div>';
    });
    h += '</div></div></div>';
    return h;
  }
  function _buildToolbar(){
    var tb = document.getElementById('finance-toolbar'); if(!tb) return;
    var mv = _movementOptions();
    var h = '';
    // Leftmost: view-mode switch (styled like the .fin-ruler-btn ruler toggle),
    // regrouped into SOURCE (gold) + a lone LECTURE; USER (green) is appended far-right below.
    function _modeBtn(mode, label){
      return '<span class="fin-ruler-btn fin-mode-btn'+(_mode===mode?' on':'')+'" data-mode="'+mode+'">'+label+'</span>';
    }
    h += '<div class="fin-mode-switch fin-group-source">'
       + _modeBtn('home','HOME')
       + '<span class="fin-pages-wrap">'
       +   '<span class="fin-ruler-btn" id="fin-pages-btn">PAGES ▾</span>'
       +   '<div class="bv-dd-panel fin-pages-panel" id="fin-pages-panel">'
       +     _modeBtn('trace','TRACE') + _modeBtn('timeline','TIMELINE') + _modeBtn('ladder','LADDER') + _modeBtn('prism','PRISM') + _modeBtn('people','PEOPLE') + _modeBtn('books','BOOKS') + _modeBtn('reader','STANDARDS') + _modeBtn('lecture','LECTURE') + '<div class="fin-pages-div"></div>' + '<span class="fin-ruler-btn fin-mode-btn fin-pages-htw" data-mode="htw">How this works</span>'
       +   '</div>'
       + '</span>'
       + '<span id="fin-cur-page">' + _pageLabel(_mode) + '</span>'
       + '</div>';
    // TRADITION = SECT + SCHOOL + MOVEMENT merged. Options carry a muted group prefix;
    // clicks route into F.sect / F.school / F.movement by SECTS/SCHOOLS membership (see _tradSet).
    var tradOpts = SECTS.map(function(s){ return {val:s, prefix:'Sect ·', label:s, count:_tradCount(s)}; })
      .concat(SCHOOLS.map(function(s){ return {val:s, prefix:'School ·', label:s, count:_tradCount(s)}; }))
      .concat(mv.map(function(m){ return {val:m.val, prefix:'Movement ·', label:m.val, count:_tradCount(m.val)}; }));
    h += _ddHtml('tradition','TRADITION', tradOpts, {search:true});
    h += _ddHtml('show','SHOW', [{val:'scholars',label:'Scholars'},{val:'books',label:'Books'},{val:'events',label:'Events'},{val:'lineage',label:'Lineage'}], {});
    h += _ddHtml('contract','CONTRACT', D.contracts.map(function(c){ return {val:c.id,label:c.id+' · '+c.name}; }), {search:true});
    h += _ddHtml('concepts','CONCEPTS', D.families.map(function(fm){ return {val:fm.id,label:fm.family_name,color:fm.color}; }), {allnone:true,search:true});
    // QUR'AN WORDS filter removed (did nothing for the user). D.quranWordMap still loads for word tiles.
    // STANDARD FAMILY — regulator families (AAOIFI / IFSB / …) discovered from the data at runtime.
    // Visible only in standards mode via CSS; empty = all families.
    var _fams = [];
    ((D.tracker && D.tracker.rows) || []).forEach(function(r){ if(r.family && _fams.indexOf(r.family) === -1) _fams.push(r.family); });
    h += _ddHtml('family','FAMILY', _fams.map(function(f){ return {val:f,label:f}; }), {});
    // STANDARD PILLAR — narrows the columns shown on the standards board (visible only in standards mode via CSS).
    h += _ddHtml('pillar','PILLAR', ['SS','FAS','GS','SOAA','Ethics'].map(function(p){ return {val:p,label:p}; }), {});
    h += '<button class="fin-reset-btn" id="fin-reset" type="button">RESET</button>';
    h += '<button class="fin-reset-btn" id="fin-fullscreen-btn" type="button">FULLSCREEN</button>';
    // USER group (green) sits at the far right, after RESET, before the row-count readout.
    h += '<div class="fin-mode-switch fin-group-user">'
       + '<button class="fin-back-btn" id="fin-back-btn" type="button" disabled>← BACK</button>'
       + _modeBtn('upload','UPLOAD') + _modeBtn('standards','SETTINGS') + _modeBtn('report','REPORT') + _modeBtn('archive','ARCHIVE')
       + '</div>';
    h += '<span id="finance-readout"></span>';
    // HOW THIS WORKS now lives in the PAGES dropdown as a static page (see _renderHtwPage).
    tb.innerHTML = h;
    _wireToolbar(tb);
    var _bb = tb.querySelector('#fin-back-btn'); if(_bb) _bb.addEventListener('click', function(e){ e.stopPropagation(); _goBack(); });
    // (HOW THIS WORKS button removed — now a PAGES entry.)
    var _fsb = document.getElementById('fin-fullscreen-btn');
    if(_fsb) _fsb.addEventListener('click', _toggleFinFullscreen);
    var _pb = document.getElementById('fin-pages-btn');
    var _pp = document.getElementById('fin-pages-panel');
    if(_pb && _pp){
      _pb.addEventListener('click', function(e){ e.stopPropagation(); _pp.classList.toggle('open'); });
      _pp.querySelectorAll('.fin-mode-btn').forEach(function(b){
        b.addEventListener('click', function(){ _pp.classList.remove('open'); });
      });
    }
    _syncFullBtn();
    _syncAllDD();
  }
  // TRADITION routing: a value belongs to F.sect, F.school, or (else) F.movement.
  // ── FINANCE demo fullscreen — toggles a body class; shell.css hides the library
  //    top/bottom frame. Scoped to the FINANCE tab so it auto-restores on tab change. ──
  function _finIsFull(){ return document.body.classList.contains('fin-fullscreen'); }
  function _syncFullBtn(){ var b = document.getElementById('fin-fullscreen-btn'); if(b) b.textContent = _finIsFull() ? 'EXIT FULLSCREEN' : 'FULLSCREEN'; }
  function _finFsEsc(e){ if(e.key === 'Escape' && _finIsFull()){ document.body.classList.remove('fin-fullscreen'); document.removeEventListener('keydown', _finFsEsc); _syncFullBtn(); } }
  function _toggleFinFullscreen(){
    var on = document.body.classList.toggle('fin-fullscreen');
    if(on) document.addEventListener('keydown', _finFsEsc); else document.removeEventListener('keydown', _finFsEsc);
    _syncFullBtn();
  }

  function _tradSet(v){ return (SECTS.indexOf(v) !== -1) ? F.sect : (SCHOOLS.indexOf(v) !== -1) ? F.school : F.movement; }
  // Honest coverage: how many tradition-index rows are assigned this label (lineage + scholars).
  function _tradCount(v){
    var n = 0, m = D.tradById || {};
    for(var k in m){ var L = m[k].labels; if(L && L.indexOf(v) !== -1) n++; }
    return n;
  }
  function _syncDD(wrap){
    var setName = wrap.getAttribute('data-dd');
    if(setName === 'tradition'){
      wrap.querySelectorAll('.bv-ck-row').forEach(function(r){
        var v = r.getAttribute('data-val'), on = _tradSet(v).has(v);
        r.classList.toggle('checked', on);
        r.querySelector('.bv-ck').classList.toggle('on', on);
      });
      var tbtn = wrap.querySelector('.bv-dd-btn'), tbase = tbtn.getAttribute('data-base');
      var tn = F.sect.size + F.school.size + F.movement.size;   // total across all three sets
      tbtn.innerHTML = _esc(tbase)+(tn?' ('+tn+')':'')+' <span style="opacity:.6">▾</span>';
      return;
    }
    var set = F[setName];
    wrap.querySelectorAll('.bv-ck-row').forEach(function(r){
      var on = set.has(r.getAttribute('data-val'));
      r.classList.toggle('checked', on);
      r.querySelector('.bv-ck').classList.toggle('on', on);
    });
    var btn = wrap.querySelector('.bv-dd-btn'), base = btn.getAttribute('data-base'), n = set.size;
    btn.innerHTML = _esc(base)+(n?' ('+n+')':'')+' <span style="opacity:.6">▾</span>';
  }
  function _syncAllDD(){ var tb=document.getElementById('finance-toolbar'); if(!tb) return; tb.querySelectorAll('.bv-dd-wrap').forEach(_syncDD); }
  function _wireToolbar(tb){
    tb.querySelectorAll('.fin-mode-btn').forEach(function(btn){
      btn.addEventListener('click', function(e){ e.stopPropagation(); _setMode(this.getAttribute('data-mode')); });
    });
    tb.querySelectorAll('.bv-dd-wrap').forEach(function(wrap){
      var btn = wrap.querySelector('.bv-dd-btn'), panel = wrap.querySelector('.bv-dd-panel'), setName = wrap.getAttribute('data-dd');
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var open = panel.classList.contains('open');
        tb.querySelectorAll('.bv-dd-panel.open').forEach(function(p){ p.classList.remove('open'); });
        if(!open) panel.classList.add('open');
      });
      panel.addEventListener('click', function(e){ e.stopPropagation(); });
      var search = wrap.querySelector('.bv-dd-search');
      if(search) search.addEventListener('input', function(){
        var q = this.value.toLowerCase();
        wrap.querySelectorAll('.bv-ck-row').forEach(function(r){ r.style.display = (r.querySelector('.bv-ck-label').textContent.toLowerCase().indexOf(q)>=0)?'':'none'; });
      });
      wrap.querySelectorAll('.bv-ck-row').forEach(function(row){
        row.addEventListener('click', function(){
          var v = this.getAttribute('data-val');
          if(setName === 'qwords'){                       // QUR'AN WORDS is single-select (toggle off if re-clicked)
            var had = F.qwords.has(v); F.qwords.clear(); if(!had) F.qwords.add(v);
            _syncDD(wrap); _selectQword(had ? null : v); return;
          }
          var set = (setName === 'tradition') ? _tradSet(v) : F[setName];
          if(set.has(v)) set.delete(v); else set.add(v);
          _syncDD(wrap);
          if(setName === 'contract'){
            // Discoverability: the timeline still re-filters exactly as before, but the details panel is
            // driven by the contract count. Exactly ONE contract selected → open its details (the SAME
            // selection state as clicking a contract chip → _hubContract). 2+ or 0 selected → leave
            // whatever panel is shown; never clear it.
            if(F.contract.size === 1){ _postFilter(); _selectContract(Array.from(F.contract)[0], true); }
            else { _renderMode(); }
            return;
          }
          _postFilter();
        });
      });
      var allEl = wrap.querySelector('[data-all]'), noneEl = wrap.querySelector('[data-none]');
      if(allEl) allEl.addEventListener('click', function(e){ e.stopPropagation(); wrap.querySelectorAll('.bv-ck-row').forEach(function(r){ F[setName].add(r.getAttribute('data-val')); }); _syncDD(wrap); _postFilter(); });
      if(noneEl) noneEl.addEventListener('click', function(e){ e.stopPropagation(); F[setName].clear(); _syncDD(wrap); _postFilter(); });
    });
    var reset = tb.querySelector('#fin-reset');
    if(reset) reset.addEventListener('click', function(){
      F.conf.clear(); F.sect.clear(); F.school.clear(); F.movement.clear(); F.contract.clear(); F.concepts.clear(); F.pillar.clear(); F.family.clear(); F.qwords.clear();
      F.show = new Set(['scholars','books','events','lineage']);
      _showCE = true; _showHijri = true;
      _clearSelection(); _buildToolbar(); _renderMode();
    });
  }
  function _postFilter(){ _clearSelection(); _renderMode(); }

  // ── "How this works" overlay ──
  function _showHtw(){ _setMode('htw'); }
  function _renderHtwPage(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var box = document.createElement('div');
    box.style.cssText = 'max-width:820px;margin:0 auto;padding:24px 28px;font-family:\'Source Sans 3\',system-ui,sans-serif;';
    function badge(cls, txt){ return '<span class="fin-badge fin-badge-'+cls+'" style="margin-left:0">'+txt+'</span>'; }
    box.innerHTML =
        '<h2 style="color:#D4AF37;font-family:\'Cinzel\',serif;font-size:20px;margin:0 0 6px;letter-spacing:.06em">How this works</h2>'
      + '<p style="color:#C9A961;font-size:12px;margin:0 0 18px;font-style:italic">'+_esc(NOTICE)+'</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">DISCLOSURE — HOW THIS REVIEW WAS PRODUCED</h3>'
      + '<ul style="color:#ccc;font-size:13px;line-height:1.6;padding-left:0;margin:6px 0 10px;list-style:none">'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>AI models used: Claude Fable 5 (saved case processing) · live demo runs use the model selected in SETTINGS.</li>'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>LIVE demo runs execute the three-tier pipeline in real time: Tier 1 scans the document\'s finance terms, Tier 2 extracts the operative clauses verbatim (each quote machine-checked against the document), Tier 3 tests them against the stated scope and assembles the report. If a response comes back unusable, the pipeline retries itself automatically (up to 3 attempts) before reporting a failure. Findings are marked PLAUSIBLE — the model reasons from the stated scope, not yet from the loaded standard texts — and remain unverified until scholar review.</li>'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>Tier 1 — Word-level vetting: individual contract terms checked against the loaded standards vocabulary.</li>'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>Tier 2 — Sentence-level vetting: each clause sentence read against the applicable standard\'s parameters.</li>'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>Tier 3 — Concept/standard-level vetting: main terms and structures tested against each in-scope standard (live runs use the standards chosen in SETTINGS; the three saved demo reports use AAOIFI + CBUAE).</li>'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>Reviewer role declared: the review reads the document from the financier/bank side.</li>'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>Human scholar layer: every open item carries an empty SCHOLAR DETERMINATION box — no stance is pre-filled; certification requires a qualified Shari\'ah board.</li>'
      + '<li style="margin:0 0 7px"><span style="color:#2ECC71;font-weight:700;margin-right:8px">✓</span>Nothing here is a ruling. Demonstration mapping only.</li>'
      + '</ul>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:6px 0 10px">'+_esc('Family trees of the contracts: AI readers (Claude by Anthropic) traced how each of the ten contracts split into versions, from the Qur\'an word to today\'s banking forms. Every sentence comes from a web page that was opened and quoted word for word; the quote and link are shown under each step. Where no page gave an answer we write "not found". A second AI reader opened the pages again: all 80 quotes it checked were on their pages, and after a full sentence-by-sentence re-check, 59 of 60 sampled sentences were fully backed by their quotes (the last one was corrected). Compliance standards (such as AAOIFI) are not part of these trees.')+'</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">THE PAGES</h3>'
      + '<ul style="color:#ccc;font-size:13px;line-height:1.7;padding-left:18px;margin:6px 0 10px">'
      + '<li><b>HOME</b> — 24 financial words, 22 from the Qur\'an and 2 from hadith, in three tiers; every trace starts here. READ opens the verses.</li>'
      + '<li><b>TRACE</b> — search any of the 214 modern terms and follow it back to its Qur\'anic origin: today\'s usage, parent contract, standards, dated history, and (where cited) the exact row where the term was born. 164 terms link to the 24 words directly; the others are followed through their parent contract, where they have one.</li>'
      + '<li><b>TIMELINE</b> — the full evidence spine per contract: Qur\'an at top, hadith, tafsir, law schools, modern standards; term tiles and lifelines to the right.</li>'
      + '<li><b>LADDER</b> — one contract\'s chain as a single climbing lifeline with READ links into Gold Ark.</li>'
      + '<li><b>PRISM</b> — where the traditions differ: 18 comparison topics, each showing every authority\'s and school\'s position in our own summary, tagged source-checked / plausible / not yet checked. Amber ⚖ chips elsewhere jump here.</li>'
      + '<li><b>STANDARDS</b> — each standard\'s code, title and short clause extracts. Full texts are not shown. Every standard code shown anywhere opens this page.</li>'
      + '<li><b>LECTURE</b> — the master course: read a topic top-to-bottom as a document.</li>'
      + '<li><b>UPLOAD</b> — load your own PDF for a live three-tier review.</li>'
      + '<li><b>SETTINGS</b> — API key + model for live runs, and the report vetting scope: jurisdiction, tradition, our entries, and the standards board (✓ ALL chips select or clear a whole group; filled = fully selected).</li>'
      + '<li><b>REPORT</b> — the assembled review: provenance, open items ranked HIGH / MEDIUM / LOW, checklist, scholar boxes.</li>'
      + '<li><b>ARCHIVE</b> — signed-off reports, read-only, reopenable and printable.</li>'
      + '</ul>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">The teal chip in the toolbar always names the page you are on. The dark ← BACK button retraces your steps inside USUL (pale when there is nowhere to go back to).</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">BASIC USER FLOW</h3>'
      + '<ol style="color:#ccc;font-size:13px;line-height:1.7;padding-left:20px;margin:6px 0 10px">'
      + '<li>UPLOAD a document (or pick a saved case in REPORT\'s CASE dropdown).</li>'
      + '<li>SETTINGS — confirm the vetting scope: jurisdiction, tradition, standards.</li>'
      + '<li>RUN LIVE REVIEW — Tier 1 → Tier 2 → Tier 3; progress shows per tier.</li>'
      + '<li>REPORT — read Provenance, the standards applied, and the open items.</li>'
      + '<li>Click an open item — see three blocks: what the document says, what the standard says, the potential issue. Standard codes open the title and short extracts; cited verses open the Qur\'an reader.</li>'
      + '<li>SCHOLAR DETERMINATION — a scholar records ACCEPT / HOLD / REFER BACK with reasoning; inputs are saved on this device. ACCEPT = the scholar agrees with the point the software raised; it does not approve the clause.</li>'
      + '<li>SIGN OFF &amp; ARCHIVE — the report is stored read-only and can be reopened or printed.</li>'
      + '</ol>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">THE COLOUR CODE</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px"><b>Gold is reserved for the Qur\'an</b> — the spine, the Qur\'an pill and verse READ controls, and nothing else. Amber with the ⚖ symbol always means "scholars differ" and opens PRISM. Teal marks things you can press. Green tags mean source-checked; grey/amber tags mean pending.</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">What this is</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">An open test version of a research timeline tracing Islamic-finance contracts, terms, scholars, books and events back toward their classical origins. It is an investor/scholar demonstration and a seed for a later compliance tool. It is <b>not certified</b>.</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">The data</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">The rows are real finance vocabulary, people, books and events that were assembled for this demo. They are loaded exactly as delivered — nothing here has been independently checked. Treat every row as a starting point, not settled fact. A qualified Shariah scholar has not signed any of it off.</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">Tags on our entries</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 6px">Every fact-bearing row carries one tag. It rates our entry, never the person, the body or the book. Beside the Qur\'an it says "Our link" and rates only the link we made to the verse:</p>'
      + '<ul style="color:#ccc;font-size:13px;line-height:1.7;padding-left:18px;margin:6px 0 10px">'
      + '<li>'+badge('est','Our entry: firm')+' — strongest of the three tiers in this demo set.</li>'
      + '<li>'+badge('ill','Our entry: not re-checked')+' — a real, well-known entity, shown for illustration and not individually re-checked.</li>'
      + '<li>'+badge('plc','Our entry: incomplete')+' — condensed or incomplete; must look provisional, never settled.</li>'
      + '</ul>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">Other tags you will meet: <b>CITED</b> (green, on a TRACE lineage row) — the exact source clause is quoted; <b>needs verification</b> — no source states the link yet, said plainly. PRISM positions carry <b>SOURCE-CHECKED</b> (the team read the cited clause or source; it does not mean a scholar verified it), <b>plausible</b> (reliable secondary source, upgrade path noted), or <b>needs check</b> (no source read — never silently filled). On HOME, <b>TRACED / PARTIAL</b> shows how far a Qur\'anic word\'s chain to today is complete.</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">Tracing a term (TRACE)</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">Type any modern term — tawarruq, sukuk, urf. The page shows: TODAY (what the term is now, with its first-recorded date and source), an amber ⚖ bar if scholars differ on it (click → PRISM), STANDARDS TODAY (the clauses that govern it, jurisdiction-scoped, each source-checked date shown), the DATED HISTORY down the page, and QUR\'ANIC ORIGIN at the bottom — the gold READ pill opens the verses. The right panel holds the term\'s full details: its Qur\'an words, contracts, concept family, clause-verified standards, connections, and — where a source states it — the cited row where the term was born. Narrow everything with the TRADITION, SCHOOL and JURISDICTION dropdowns.</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">Tradition tags</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">Scholars carry tradition tags (sect, school of law, and movements such as Deobandi or Azhari). On TIMELINE, the single TRADITION dropdown merges sect + school + movement, with coverage counts per option; rows that do not match are greyed — never hidden — and untagged rows are marked as untagged. Standards are never filtered by madhhab (locked rule): jurisdiction and regulator only.</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">Concept families</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">The CONCEPTS dropdown turns on any of 18 editorial concept families. Each selected family draws a coloured arc off the stem, from its origin year up to the present, labelled with that origin year (a leading “c.” means the year is approximate). Click an arc to highlight the people, books and events its contracts touch.</p>'
      + '<h3 style="color:#D4AF37;font-size:13px;margin:18px 0 6px;font-family:\'Cinzel\',serif;letter-spacing:.04em">Reading the timeline</h3>'
      + '<p style="color:#ccc;font-size:13px;line-height:1.6;margin:0 0 10px">The gold stem runs oldest (top) to present (bottom). CE years sit to the left of the stem and Hijri years to the right — toggle either with the CE│هـ control. Rows to the left are scholars, books and events anchored to their year. Click a row to highlight everything it links to and open a detail panel; click empty space to clear.</p>'
      + '<p style="color:#999;font-size:12px;margin-top:16px">Demonstration data · unverified · not certified</p>';
    canvas.innerHTML = '';
    canvas.appendChild(box);
    _renderHub();
  }

  // ── RELIABILITY MONITOR page (mode=reliability) ──
  //    Temporary testing dashboard. EVERY value is read from D.reliability; a metric
  //    that was not measured is never printed as a number. Renders safely when the
  //    log is absent (D.reliability == null) — see the guard in _renderReliability.
  //    Five numeric/status bricks in fixed order + the ultimate-target brick.
  //    reliability_log.json keys carry the _pct suffix (finding_overlap_pct, …) in
  //    BOTH targets and brick_status; the bare key is accepted as a fallback.
  var _RELI_BRICKS = [
    { key:'finding_overlap',       label:'Finding overlap',      runField:'finding_overlap_pct' },
    { key:'severity_agreement',    label:'Severity agreement',   runField:'severity_agreement_pct' },
    { key:'quote_verification',    label:'Quote verification' },
    { key:'citation_grounding',    label:'Citation grounding' },
    { key:'term_scan_determinism', label:'Term-scan determinism' }
  ];
  function _reliLookup(obj, key){
    if(!obj) return null;
    return (obj[key + '_pct'] != null) ? obj[key + '_pct'] : obj[key];
  }
  function _reliStatus(R, key){ return _reliLookup((R && R.brick_status) || null, key); }
  // targets values may be a number (90) or already-worded text ("90%+").
  // A numeric target below 100 is a floor, so it reads "90%+"; 100 is absolute.
  function _reliTarget(v){
    if(v == null || v === '') return '';
    if(typeof v === 'number') return 'target ' + v + '%' + (v < 100 ? '+' : '');
    var s = String(v);
    return /^target/i.test(s) ? s : 'target ' + s;
  }
  // A run cell: missing / empty → em dash. Never invents a value.
  function _reliCell(v){ return (v == null || v === '') ? '—' : String(v); }
  function _reliPct(v){
    if(v == null || v === '') return '—';
    var n = Number(v);
    return isNaN(n) ? String(v) : (Math.round(n * 10) / 10) + '%';
  }
  // Trend of the NEWEST run against the one before it — deliberately separate from the
  // big number, which is an average. Green ▲ higher, red ▼ lower, grey ▬ when equal,
  // when there is only one run, or when either value is unusable.
  function _reliArrow(cur, prev){
    var flat = ' <span class="fin-reli-arrow flat">▬</span>';
    if(cur == null || prev == null || cur === '' || prev === '') return flat;
    var a = Number(cur), b = Number(prev);
    if(isNaN(a) || isNaN(b)) return flat;
    if(a > b) return ' <span class="fin-reli-arrow up">▲</span>';
    if(a < b) return ' <span class="fin-reli-arrow down">▼</span>';
    return flat;
  }
  // Simple average of a numeric run field across the last up-to-maxN rows (all rows when
  // fewer). Rows whose field is missing or non-numeric are SKIPPED, never counted as zero,
  // so n is the real number of runs behind the figure. Returns { avg, n }.
  function _reliAvgLastN(runs, field, maxN){
    var vals = [];
    (runs || []).slice(-maxN).forEach(function(r){
      var v = r && r[field];
      if(v == null || v === '') return;
      var n = Number(v);
      if(!isNaN(n)) vals.push(n);
    });
    if(!vals.length) return { avg: null, n: 0 };
    var sum = 0;
    vals.forEach(function(v){ sum += v; });
    return { avg: Math.round(sum / vals.length), n: vals.length };
  }
  // ── COMPARE TWO REPORTS — deterministic, pure-JS scorer. No API calls. ──
  //    Reads the EXISTING archive store (_archive) read-only; archiving is unchanged.
  //    Archive entries hold a frozen HTML snapshot ({id,savedAt,title,meta,html}), so the
  //    structured open_items are resolved back from data already in memory:
  //      1. entry.open_items / entry.report.open_items  (if a writer ever stores them)
  //      2. the saved compliance report whose label matches entry.title
  //      3. the current session's live case, when its label matches
  //    Anything else is unscoreable → the "(old format)" line. Never throws.
  var _reliSelA = null, _reliSelB = null;

  function _reliNorm(s){
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[^a-z0-9\s]+/g, ' ')     // strip punctuation
      .replace(/\s+/g, ' ').trim();      // collapse spaces
  }
  // Words longer than 2 characters, de-duplicated.
  function _reliToks(s){
    var out = {}, w = _reliNorm(s).split(' ');
    for(var i = 0; i < w.length; i++) if(w[i].length > 2) out[w[i]] = 1;
    return Object.keys(out);
  }
  function _reliJaccard(a, b){
    if(!a.length || !b.length) return 0;
    var setB = {}, inter = 0, i;
    for(i = 0; i < b.length; i++) setB[b[i]] = 1;
    for(i = 0; i < a.length; i++) if(setB[a[i]]) inter++;
    var uni = a.length + b.length - inter;
    return uni ? inter / uni : 0;
  }
  function _reliCodes(it){
    var out = [], arr = (it && it.affected_standards) || [];
    if(!Array.isArray(arr)) return out;
    arr.forEach(function(s){
      var c = _reliNorm(s && (s.code != null ? s.code : s));
      if(c && out.indexOf(c) === -1) out.push(c);
    });
    return out;
  }
  function _reliQuote(it){ return (it && it.from_document && it.from_document.quoted_text) || ''; }
  function _reliTitle(it){ return (it && it.title) || ''; }
  function _reliSev(it){ var s = _reliNorm(it && it.severity); return s || '—'; }
  // Precompute the comparable shape once per item.
  function _reliPrep(it, i){
    return { i:i, raw:it, id:(it && it.id) || ('#' + (i + 1)),
             title:_reliTitle(it), sev:_reliSev(it),
             qt:_reliToks(_reliQuote(it)), tt:_reliToks(_reliTitle(it)), codes:_reliCodes(it) };
  }
  function _reliShareCode(a, b){
    for(var i = 0; i < a.codes.length; i++) if(b.codes.indexOf(a.codes[i]) !== -1) return true;
    return false;
  }
  // MATCH when: quote>=0.35 AND a shared standard code; OR quote>=0.7 alone;
  //             OR a shared code AND title>=0.5.
  function _reliPairScore(a, b){
    var q = _reliJaccard(a.qt, b.qt), t = _reliJaccard(a.tt, b.tt), sc = _reliShareCode(a, b);
    var ok = (q >= 0.35 && sc) || (q >= 0.7) || (sc && t >= 0.5);
    return { ok:ok, q:q, t:t, code:sc, score:(q * 0.7) + (t * 0.3) + (sc ? 0.05 : 0) };
  }
  // Greedy one-to-one pairing: best score first, each item used once. Deterministic —
  // ties break on the original A index then B index, so the same input always pairs the same way.
  function _reliPairAll(A, B){
    var cand = [];
    A.forEach(function(a){
      B.forEach(function(b){
        var s = _reliPairScore(a, b);
        if(s.ok) cand.push({ a:a, b:b, s:s });
      });
    });
    cand.sort(function(x, y){
      if(y.s.score !== x.s.score) return y.s.score - x.s.score;
      if(x.a.i !== y.a.i) return x.a.i - y.a.i;
      return x.b.i - y.b.i;
    });
    var usedA = {}, usedB = {}, pairs = [];
    cand.forEach(function(c){
      if(usedA[c.a.i] || usedB[c.b.i]) return;
      usedA[c.a.i] = 1; usedB[c.b.i] = 1;
      pairs.push(c);
    });
    return { pairs:pairs, usedA:usedA, usedB:usedB };
  }

  // ── Archive access (read-only) ──
  function _reliArchList(){ return (Array.isArray(_archive) ? _archive : []).concat(_runHistAll()); }   // archived reports + automatic run history
  function _reliArchById(id){
    var L = _reliArchList();
    for(var i = 0; i < L.length; i++) if(String(L[i].id) === String(id)) return L[i];
    return null;
  }
  // Resolve an archive entry to ITS OWN stored open_items, or null.
  // Deliberately no title/_liveCase fallback: two entries sharing a title must never
  // resolve to the same live object, which would score a report against itself.
  // An EMPTY array is a valid present result — a run that found nothing is scoreable.
  // Only a genuinely MISSING (or non-array) open_items means "saved before the fix".
  function _reliArchItems(e){
    if(!e) return null;
    var own = e.open_items;
    return Array.isArray(own) ? own : null;
  }
  // The model this entry recorded at archive time, when known.
  function _reliArchModel(e){
    var m = e && e.model;
    return m ? String(m) : '(not stated)';
  }
  // The document/case this entry recorded, falling back to its display title.
  // "<UNKNOWN>" is a PLACEHOLDER some entries stored, not a real document name. It is
  // truthy, so a plain `e.document || e.title` let it beat a perfectly good title and
  // wrote <UNKNOWN> into reliability_log.json. Treat it as absent, like '' or missing.
  function _tsIsRealDoc(v){
    var s = String(v == null ? '' : v).trim();
    return !!s && s.toUpperCase() !== '<UNKNOWN>';
  }
  function _reliArchDoc(e){
    if(!e) return '';
    if(_tsIsRealDoc(e.document)) return String(e.document).trim();
    if(_tsIsRealDoc(e.title))    return String(e.title).trim();
    return '';
  }
  function _reliArchLabel(e){
    var parts = [];
    if(e.savedAt) parts.push(String(e.savedAt));
    if(e.title)   parts.push(String(e.title));
    var m = _reliArchModel(e);
    if(m !== '(not stated)') parts.push(m);
    return parts.join(' · ') || ('report ' + e.id);
  }
  // Archive-time epoch for ordering. entry.id is String(Date.now()) at archive time, so it
  // is the reliable key; savedAt is a locale display string and only a fallback.
  function _reliArchTime(e){
    var n = Number(e && e.id);
    if(isFinite(n) && n > 0) return n;
    var t = Date.parse((e && e.savedAt) || '');
    return isNaN(t) ? 0 : t;
  }
  // Newest-first COPY of the archive for the compare dropdowns. Never sorts _archive in
  // place — the ARCHIVE list and every other dropdown keep their existing order.
  function _reliArchSorted(){
    return _reliArchList().slice().sort(function(a, b){ return _reliArchTime(b) - _reliArchTime(a); });
  }

  // ── "Log prompt copied" set — persisted so the tick survives a reload ──
  // HONEST LABEL: this records only that COPY LOG PROMPT was pressed for an entry. It does
  // NOT verify the row reached reliability_log.json. Never present it as proof of filing.
  var RELI_LOGGED_KEY = 'fin_reli_logged';   // JSON array of archive-entry ids
  var _reliLogged = null;                    // id → 1, lazily loaded
  function _reliLoggedAll(){
    if(_reliLogged) return _reliLogged;
    _reliLogged = {};
    try{
      var a = JSON.parse(localStorage.getItem(RELI_LOGGED_KEY) || '[]');
      if(Array.isArray(a)) a.forEach(function(id){ _reliLogged[String(id)] = 1; });
    }catch(e){ _reliLogged = {}; }           // missing / corrupt → empty set
    return _reliLogged;
  }
  function _reliIsLogged(id){ return !!_reliLoggedAll()[String(id)]; }
  function _reliMarkLogged(ids){
    var m = _reliLoggedAll();
    (ids || []).forEach(function(id){ if(id != null) m[String(id)] = 1; });
    try{ localStorage.setItem(RELI_LOGGED_KEY, JSON.stringify(Object.keys(m))); }catch(e){}
  }
  // Dropdown label + the tick suffix when this entry's log prompt has been copied.
  function _reliSelLabel(e){
    return _reliArchLabel(e) + (_reliIsLogged(e.id) ? ' ✓ logged' : '');
  }
  // Repaint option labels in place so a fresh tick shows without re-rendering the page.
  function _reliRefreshSelLabels(){
    try{
      document.querySelectorAll('[data-reli-sel] option').forEach(function(o){
        var e = _reliArchById(o.value);
        if(e) o.textContent = _reliSelLabel(e);
      });
    }catch(e){}
  }

  function _reliScorePair(eA, eB, rawA, rawB){
    var A = rawA.map(_reliPrep), B = rawB.map(_reliPrep);
    var res = _reliPairAll(A, B);
    var matched = res.pairs.length;
    var union = A.length + B.length - matched;
    // Empty-case rules. Two clean reports AGREE completely, so that is 100% overlap — not the
    // 0% a bare matched/union would give (union is 0 there). One clean + one with findings is
    // total disagreement, 0%. Severity agreement is only meaningful over matched findings, so
    // with nothing matched it is null ("not applicable"), never a flattering 100.
    var bothEmpty = (A.length === 0 && B.length === 0);
    var overlap = bothEmpty ? 100 : (union > 0 ? (matched / union) * 100 : 0);
    var agree = 0;
    res.pairs.forEach(function(p){ if(p.a.sev === p.b.sev) agree++; });
    var sevPct = matched ? (agree / matched) * 100 : null;
    return {
      entryA:eA, entryB:eB,
      countA:A.length, countB:B.length, matched:matched,
      overlap:Math.round(overlap * 10) / 10,
      severity:(sevPct == null) ? null : Math.round(sevPct * 10) / 10,
      pairs:res.pairs,
      onlyA:A.filter(function(a){ return !res.usedA[a.i]; }),
      onlyB:B.filter(function(b){ return !res.usedB[b.i]; })
    };
  }
  // >= target → green; within 15 points → amber; else red. No target → neutral.
  function _reliTone(v, target){
    if(target == null || isNaN(Number(target))) return 'neutral';
    var t = Number(target);
    if(v >= t) return 'good';
    if(v >= t - 15) return 'warn';
    return 'bad';
  }
  function _reliToday(){
    try{
      var d = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; };
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
    }catch(e){ return ''; }
  }
  // The Claude Code prompt that appends this run to reliability_log.json.
  function _reliLogPrompt(res){
    var row = {
      date: _reliToday(), test: 'consistency_pair',
      document: _reliArchDoc(res.entryA),
      model_a: _reliArchModel(res.entryA), model_b: _reliArchModel(res.entryB),
      findings_a: res.countA, findings_b: res.countB, matched: res.matched,
      finding_overlap_pct: res.overlap, severity_agreement_pct: res.severity,
      fixes_live: ['temperature_0', 'system_slot_rules', 'tool_use_structured_output', 'deterministic_term_scan', 'finding_cap_removed']
        .concat((res.entryA && res.entryA.kind === 'run' && res.entryB && res.entryB.kind === 'run') ? ['all_rules_tested', 'not_applicable_verdict', 'settings_scope', 'fix5_rule_lists'] : []),
      cost_usd: 0
    };
    return 'Run without pausing for confirmations. In '
      + 'the app folder\'s data\\Finance\\reliability_log.json append this object to the END of the "runs" array, '
      + 'changing nothing else in the file, then print the last 3 entries of runs:\n'
      + JSON.stringify(row) + '\n'
      + 'DO NOT CHANGE ANYTHING ELSE';
  }
  function _reliCopy(text, btn){
    function done(){
      var n = document.getElementById('fin-reli-copied');
      if(n){ n.textContent = 'Copied.'; n.style.display = ''; }
    }
    try{
      if(navigator.clipboard && navigator.clipboard.writeText){
        navigator.clipboard.writeText(text).then(done, function(){ _reliCopyFallback(text, done); });
      } else _reliCopyFallback(text, done);
    }catch(e){ _reliCopyFallback(text, done); }
  }
  function _reliCopyFallback(text, done){
    try{
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0';
      document.body.appendChild(ta); ta.select(); document.execCommand('copy');
      document.body.removeChild(ta); done();
    }catch(e){}
  }

  // ── Section markup ──
  function _reliCompareHtml(){
    var L = _reliArchSorted();   // newest first
    var h = '<div class="fin-reli-cmp">'
          + '<h2 class="fin-reli-h2">COMPARE TWO REPORTS</h2>';
    if(L.length < 2){
      h += '<p class="fin-reli-note">Need at least two runs (or archived reports) of the same document to compare. Every live run is now kept automatically.</p></div>';
      return h;
    }
    if(_reliSelA == null || !_reliArchById(_reliSelA)) _reliSelA = L[0].id;
    if(_reliSelB == null || !_reliArchById(_reliSelB)) _reliSelB = L[1].id;
    function sel(which, cur){
      var s = '<label class="fin-reli-cmp-lbl">Report ' + which
            + '<select class="fin-reli-sel" data-reli-sel="' + which + '">';
      L.forEach(function(e){
        s += '<option value="' + _esc(e.id) + '"' + (String(e.id) === String(cur) ? ' selected' : '') + '>'
           + _esc(_reliSelLabel(e)) + '</option>';
      });
      return s + '</select></label>';
    }
    h += '<div class="fin-reli-cmp-row">' + sel('A', _reliSelA) + sel('B', _reliSelB)
       + '<button type="button" class="fin-reli-scorebtn" id="fin-reli-score">SCORE</button>'
       + '</div>'
       + '<div class="fin-reli-result" id="fin-reli-result"></div>'
       + '</div>';
    return h;
  }
  function _reliListHtml(cls, title, items, fmt){
    var h = '<div class="fin-reli-col"><div class="fin-reli-col-h ' + cls + '">' + _esc(title)
          + ' (' + items.length + ')</div>';
    if(!items.length) h += '<div class="fin-reli-col-none">none</div>';
    else {
      h += '<ul class="fin-reli-col-list">';
      items.forEach(function(x){ h += '<li>' + fmt(x) + '</li>'; });
      h += '</ul>';
    }
    return h + '</div>';
  }
  function _reliResultHtml(res){
    var T = (D && D.reliability && D.reliability.targets) || {};
    var tO = _reliLookup(T, 'finding_overlap'), tS = _reliLookup(T, 'severity_agreement');
    var h = '<div class="fin-reli-scores">'
          + '<div class="fin-reli-score ' + _reliTone(res.overlap, tO) + '">'
          +   '<div class="fin-reli-score-n">' + res.overlap + '%</div>'
          +   '<div class="fin-reli-score-l">Finding overlap</div></div>'
          // null severity = not applicable (nothing matched) — show an em dash, and stay neutral
          // rather than scoring it red against the target.
          + '<div class="fin-reli-score ' + (res.severity == null ? 'neutral' : _reliTone(res.severity, tS)) + '">'
          +   '<div class="fin-reli-score-n">' + _reliPct(res.severity) + '</div>'
          +   '<div class="fin-reli-score-l">Severity agreement</div></div>'
          + '<div class="fin-reli-counts">findings A ' + res.countA
          +   ' / B ' + res.countB + ' / matched ' + res.matched + '</div>'
          + '</div>';
    h += '<div class="fin-reli-cols">'
       + _reliListHtml('m', 'Matched', res.pairs, function(p){
           var ag = (p.a.sev === p.b.sev);
           return '<span class="fin-reli-pt">' + _esc(p.a.title || p.a.id) + '</span>'
                + ' <span class="fin-reli-arrow2">&#8596;</span> '
                + '<span class="fin-reli-pt">' + _esc(p.b.title || p.b.id) + '</span>'
                + '<span class="fin-reli-sev">' + _esc(p.a.sev) + ' / ' + _esc(p.b.sev) + '</span>'
                + '<span class="fin-reli-agree ' + (ag ? 'yes' : 'no') + '">' + (ag ? 'agree yes' : 'agree no') + '</span>';
         })
       + _reliListHtml('a', 'Only in A', res.onlyA, function(x){
           return '<span class="fin-reli-pt">' + _esc(x.title || x.id) + '</span>'
                + '<span class="fin-reli-sev">' + _esc(x.sev) + '</span>'; })
       + _reliListHtml('b', 'Only in B', res.onlyB, function(x){
           return '<span class="fin-reli-pt">' + _esc(x.title || x.id) + '</span>'
                + '<span class="fin-reli-sev">' + _esc(x.sev) + '</span>'; })
       + '</div>';
    h += '<div class="fin-reli-copyrow">'
       + '<button type="button" class="fin-reli-copybtn" id="fin-reli-copy">COPY LOG PROMPT</button>'
       + '<span class="fin-reli-copied" id="fin-reli-copied" style="display:none"></span>'
       + '</div>'
       // Says "copied", never "filed" — the row only lands once the prompt is actually run.
       + '<div class="fin-reli-loggednote" id="fin-reli-loggednote" style="display:none"></div>';
    return h;
  }
  var _reliLastRes = null;
  function _reliRunScore(){
    var out = document.getElementById('fin-reli-result'); if(!out) return;
    try{
      var eA = _reliArchById(_reliSelA), eB = _reliArchById(_reliSelB);
      if(!eA || !eB){ out.innerHTML = '<p class="fin-reli-note">Pick two archived reports.</p>'; return; }
      var IA = _reliArchItems(eA), IB = _reliArchItems(eB);
      if(!IA || !IB){
        out.innerHTML = '<p class="fin-reli-note">This archived report can\'t be scored (saved before the fix).</p>'; return;
      }
      // Self-compare guard — same entry, or two entries backed by the SAME items object.
      if(eA === eB || String(eA.id) === String(eB.id) || IA === IB){
        out.innerHTML = '<p class="fin-reli-note">Same report selected twice &#8212; pick two different runs.</p>'; return;
      }
      _reliLastRes = _reliScorePair(eA, eB, IA, IB);
      out.innerHTML = _reliResultHtml(_reliLastRes);
      var cb = document.getElementById('fin-reli-copy');
      if(cb) cb.addEventListener('click', function(e){
        e.stopPropagation();
        if(!_reliLastRes) return;
        _reliCopy(_reliLogPrompt(_reliLastRes), this);
        // Tick both entries of the scored pair, then repaint labels and the honest note.
        _reliMarkLogged([_reliLastRes.entryA && _reliLastRes.entryA.id,
                         _reliLastRes.entryB && _reliLastRes.entryB.id]);
        _reliRefreshSelLabels();
        var ln = document.getElementById('fin-reli-loggednote');
        if(ln){
          ln.textContent = 'Marked as logged — paste the prompt into Claude Code to file it.';
          ln.style.display = '';
        }
      });
    }catch(err){
      out.innerHTML = '<p class="fin-reli-note">This archived report can\'t be scored (saved before the fix).</p>';
    }
  }
  function _wireReliability(canvas){
    canvas.querySelectorAll('[data-reli-sel]').forEach(function(s){
      s.addEventListener('change', function(){
        if(this.getAttribute('data-reli-sel') === 'A') _reliSelA = this.value; else _reliSelB = this.value;
        var n = document.getElementById('fin-reli-copied'); if(n) n.style.display = 'none';
      });
    });
    var b = canvas.querySelector('#fin-reli-score');
    if(b) b.addEventListener('click', function(e){ e.stopPropagation(); _reliRunScore(); });
  }

  function _renderReliability(){
    var canvas = document.getElementById('finance-canvas'); if(!canvas) return;
    var ro = document.getElementById('finance-readout');
    canvas.style.height = '';
    var R = (D && D.reliability) || null;
    var h = '<div class="fin-reli-page">'
          + '<div class="fin-reli-banner">TESTING DASHBOARD &#8212; internal reliability monitoring. Not part of the final app.</div>'
          + '<div class="fin-reli-body">'
          + '<h1 class="fin-reli-h1">RELIABILITY MONITOR</h1>'
          + '<p class="fin-reli-sub">Temporary monitoring dashboard &#8212; measuring report consistency during testing. Not a certification.</p>';

    // Log absent → title + subtitle + one honest line. Never an error, never a number.
    if(!R){
      h += '<p class="fin-reli-empty">Reliability log not loaded.</p></div></div>';
      canvas.innerHTML = h;
      if(ro) ro.textContent = '';
      _renderHub();
      return;
    }

    var T    = R.targets || {};
    var runs = Array.isArray(R.runs) ? R.runs : [];
    var last = runs.length     ? runs[runs.length - 1] : null;
    var prev = runs.length > 1 ? runs[runs.length - 2] : null;

    // ── TOP ROW — six cards (flex-wrap). Card order: name → BIG value (+arrow) → target. ──
    h += '<div class="fin-reli-cards">';
    _RELI_BRICKS.forEach(function(b){
      var val, sub = '';
      if(b.runField){
        // Measured metric — BIG number is the average of the last up-to-10 runs; the arrow
        // is the newest run vs the one before it. Average and trend are different things
        // and are labelled as such, so neither can be read as the other.
        var av = runs.length ? _reliAvgLastN(runs, b.runField, 10) : { avg: null, n: 0 };
        if(!runs.length || !av.n){
          val = '<span class="fin-reli-cval fin-reli-none">no runs yet</span>';
        } else {
          val = '<span class="fin-reli-cval">' + av.avg + '%</span>'
              + _reliArrow(last[b.runField], prev ? prev[b.runField] : null);
          sub = '<div class="fin-reli-cavg">avg of last ' + av.n + ' run' + (av.n === 1 ? '' : 's') + '</div>';
          // Severity only: a 100% built on one matched finding must not read as strong.
          if(b.key === 'severity_agreement'){
            var mt = last && last.matched;
            if(mt != null && mt !== '' && !isNaN(Number(mt))){
              var mn = Number(mt);
              sub += '<div class="fin-reli-cavg">latest run matched ' + mn + ' finding' + (mn === 1 ? '' : 's') + '</div>';
            }
          }
        }
      } else {
        // Status-only card — print the declared status, never an unmeasured number.
        var st = _reliStatus(R, b.key);
        if(st === 'enforced_in_pipeline')
          val = '<span class="fin-reli-cval fin-reli-ok">ENFORCED</span>';
        else if(st === 'not_built_yet')
          val = '<span class="fin-reli-cval fin-reli-none">NOT BUILT YET</span>';
        else
          val = '<span class="fin-reli-cval fin-reli-none">NOT MEASURED</span>';
      }
      h += '<div class="fin-reli-card">'
         + '<div class="fin-reli-cname">' + _esc(b.label) + '</div>'
         + '<div class="fin-reli-cvalrow">' + val + '</div>'
         + sub
         + '<div class="fin-reli-ctarget">' + _esc(_reliTarget(_reliLookup(T, b.key))) + '</div>'
         + '</div>';
    });
    // Sixth card — the ultimate target: wider, sentence in small italic text.
    h += '<div class="fin-reli-card fin-reli-card-ult">'
       + '<div class="fin-reli-cname">Ultimate</div>'
       + '<div class="fin-reli-cult">' + _esc(T.ultimate == null || T.ultimate === '' ? '—' : String(T.ultimate)) + '</div>'
       + '</div>';
    h += '</div>';

    // ── Plain-language definitions — fixed editorial copy, not data-driven. ──
    h += '<div class="fin-reli-defs">'
       + '<h2 class="fin-reli-defs-h">What these mean</h2>'
       + '<ul class="fin-reli-defs-list">'
       + '<li><b>Finding overlap</b> &#8212; when the same document is checked twice, how many findings the two reports share.</li>'
       + '<li><b>Severity agreement</b> &#8212; of the shared findings, how many received the same high / medium / low rating.</li>'
       + '<li><b>Quote verification</b> &#8212; fixed code looks for every quote in the document; a quote it cannot find is marked "unverified quote" on the report.</li>'
       + '<li><b>Citation grounding</b> &#8212; every finding must point to a real paragraph in the loaded standards, or it is dropped.</li>'
       + '<li><b>Term-scan determinism</b> &#8212; the term search is done by fixed code, not AI, so it finds the same terms every time.</li>'
       + '<li><b>Ultimate goal</b> &#8212; same document + same standards + same AI model = the same report, every run.</li>'
       + '</ul></div>';

    // ── COMPARE TWO REPORTS — the deterministic scorer (archive-driven) ──
    h += _reliCompareHtml();

    // ── RUN HISTORY — every live run kept in this browser (measured values only) ──
    (function(){
      var RH = _runHistAll().slice().reverse();
      h += '<h2 class="fin-reli-h2">Run history (this browser)</h2>';
      if(!RH.length){ h += '<p class="fin-reli-empty">No live runs kept yet. Every live run from now on is saved here automatically.</p>'; return; }
      var fmt = function(n){ return (n == null) ? '—' : Number(n).toLocaleString('en-US'); };
      h += '<div class="fin-reli-tablewrap"><table class="fin-reli-table"><thead><tr>'
         + '<th>date</th><th>document</th><th>model</th><th>time</th><th>tokens</th><th>cost</th>'
         + '<th>rules tested</th><th>appears to meet / not to meet / unclear / n.a.</th><th>open items (H/M/L)</th><th>scope</th>'
         + '</tr></thead><tbody>';
      RH.forEach(function(r){
        var d = new Date(r.savedAt); var ds = isNaN(d) ? String(r.savedAt) : d.toLocaleString();
        var R2 = r.rules || {};
        h += '<tr><td>' + _esc(ds) + '</td><td>' + _esc(r.document) + '</td><td>' + _esc(r.model || '—') + '</td>'
           + '<td>' + (r.seconds != null ? _esc(_fmtMSS(r.seconds)) : '—') + '</td>'
           + '<td>' + fmt((r.tokens_in || 0) + (r.tokens_out || 0)) + '</td>'
           + '<td>' + (r.cost_usd != null ? '$' + r.cost_usd.toFixed(2) : '—') + '</td>'
           + '<td>' + fmt(R2.total) + (r.rules_not_tested ? ' (+' + r.rules_not_tested + ' not tested)' : '') + '</td>'
           + '<td>' + fmt(R2.COMPLIANT) + ' / ' + fmt(R2.NON_COMPLIANT) + ' / ' + fmt(R2.UNCERTAIN) + ' / ' + fmt(R2.NOT_APPLICABLE) + '</td>'
           + '<td>' + r.open_count + ' (' + (r.severity ? r.severity.high + '/' + r.severity.medium + '/' + r.severity.low : '—') + ')</td>'
           + '<td>' + _esc(r.scope ? (r.scope.frameworks + ' · ' + r.scope.jurisdiction) : '—') + '</td></tr>';
      });
      h += '</tbody></table></div>';
    })();

    // ── BELOW — comparison history, first run = #1, newest last ──
    h += '<h2 class="fin-reli-h2">Comparison history</h2>';
    if(!runs.length){
      h += '<p class="fin-reli-empty">No comparison runs recorded yet.</p>';
    } else {
      h += '<div class="fin-reli-tablewrap"><table class="fin-reli-table"><thead><tr>'
         + '<th>#</th><th>date</th><th>document</th><th>model A</th><th>model B</th>'
         + '<th>findings A/B</th><th>matched</th><th>overlap %</th><th>severity %</th><th>fixes live</th>'
         + '</tr></thead><tbody>';
      runs.forEach(function(r, i){
        r = r || {};
        var fa = r.findings_a, fb = r.findings_b, fx = r.fixes_live;
        h += '<tr>'
           + '<td class="fin-reli-num">' + (i + 1) + '</td>'
           + '<td>' + _esc(_reliCell(r.date)) + '</td>'
           + '<td>' + _esc(/\bPJSC\b|Murahab/i.test(String(r.document || '')) ? 'Bank document (name removed)' : _reliCell(r.document)) + '</td>'
           + '<td>' + _esc(_reliCell(r.model_a)) + '</td>'
           + '<td>' + _esc(_reliCell(r.model_b)) + '</td>'
           + '<td class="fin-reli-num">' + _esc(_reliCell(fa) + ' / ' + _reliCell(fb)) + '</td>'
           + '<td class="fin-reli-num">' + _esc(_reliCell(r.matched)) + '</td>'
           + '<td class="fin-reli-num">' + _esc(_reliPct(r.finding_overlap_pct)) + '</td>'
           + '<td class="fin-reli-num">' + _esc(_reliPct(r.severity_agreement_pct)) + '</td>'
           + '<td>' + _esc(Array.isArray(fx) ? (fx.length ? fx.join(', ') : '—') : _reliCell(fx)) + '</td>'
           + '</tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</div></div>';
    canvas.innerHTML = h;
    _wireReliability(canvas);
    if(ro) ro.textContent = runs.length + (runs.length === 1 ? ' comparison run' : ' comparison runs');
    _renderHub();
  }

  function _renderError(errs){
    var c = document.getElementById('finance-canvas'); if(!c) return;
    c.innerHTML = '<div class="fin-error">'
      + '<b>Some reference data didn\'t load.</b><br>'
      + 'To keep everything accurate, the view paused instead of showing partial data.<br><br>'
      + 'Please refresh the page. If it keeps happening, check your connection and try again.'
      + '<details style="margin-top:14px;opacity:.65"><summary style="cursor:pointer;font-size:12px">Technical details</summary>'
      + '<div style="font-size:12px;margin-top:6px">Missing or unreadable: ' + errs.map(_esc).join(', ')
      + '<br>Expected under <code>bv-app/data/Finance/</code>.</div></details>'
      + '</div>';
  }

  // ── Mount / unmount ──
  function mount(zoneCEl, zoneBEl){
    if(_mounted) return;
    _mounted = true;
    zoneCEl.innerHTML =
        '<div id="finance-view">'
      +   '<div id="finance-notice"></div>'
      +   '<div id="finance-toolbar"></div>'
      +   '<div id="finance-main">'
      +     '<div id="finance-canvas-wrap" class="fin-canvas"><div id="finance-canvas"><div class="fin-empty">Loading finance provenance data…</div></div></div>'
      +     '<div id="finance-hub" class="fin-hub"></div>'
      +   '</div>'
      + '</div>';

    var notice = document.getElementById('finance-notice');
    // Slim one-line banner. Long NOTICE string stays for the How-this-works overlay only.
    notice.innerHTML = '<img id="usul-fs-logo" src="assets/Usul-Eng-Logo.png" alt="Usul" onerror="this.style.display=\'none\'">'
      + '<span class="fin-notice-text">Open test version — demonstration data. Not certified.</span>';
    // HOW THIS WORKS now lives in the mode row (see _buildToolbar), not the banner.

    // Info hub starts in its "nothing selected" state.
    _renderHub();

    // Close any open filter panel when clicking outside the toolbar.
    _docClick = function(){ var tb=document.getElementById('finance-toolbar'); if(tb) tb.querySelectorAll('.bv-dd-panel.open').forEach(function(p){ p.classList.remove('open'); }); };
    document.addEventListener('click', _docClick);
    _docKey = function(e){ if(e.key === 'Escape'){
      document.querySelectorAll('.bv-dd-panel.open').forEach(function(p){ p.classList.remove('open'); });
      if(_mode === 'report' && _ruleSel){   // close a rule card → back to the open-items count
        _ruleSel = null;
        document.querySelectorAll('#finance-canvas .fin-rule-row.sel').forEach(function(x){ x.classList.remove('sel'); });
        _renderHub();
      }
    } };
    document.addEventListener('keydown', _docKey);
    // Browser back / forward walk USUL's own page history (see _pushNav).
    if(_histOK()){ try{ history.replaceState({ usulDepth:0 }, ''); }catch(e){} }
    window.addEventListener('popstate', _onPop);

    _load().then(function(res){
      if(!_mounted) return;
      if(res.error){ _renderError(res.error); return; }
      _ingest(res.data);
      _vetInit();               // restore report-vetting scope from localStorage (or default: all standards)
      _archInit();              // restore signed-off report archive from localStorage (or empty)
      _liveRestore();           // restore the last live case (until archived; 7-day limit) — no document text
      _schInit();               // restore FAB scholar determinations from localStorage (or empty)
      _buildToolbar();
      _applyModeAttr();
      _renderMode();
    });
  }

  function unmount(){
    if(!_mounted) return;
    _mounted = false;
    if(_runTick){ clearInterval(_runTick); _runTick = null; }
    if(_docClick){ document.removeEventListener('click', _docClick); _docClick = null; }
    if(_docKey){ document.removeEventListener('keydown', _docKey); _docKey = null; }
    window.removeEventListener('popstate', _onPop);
    // The hub lives inside zoneC and is cleared with it below; no floating nodes remain.
    var ov = document.getElementById('fin-htw-overlay'); if(ov) ov.remove();
    _sel = null;
    var zc = document.getElementById('zoneC'); if(zc) zc.innerHTML = '';
    var zb = document.getElementById('zoneB'); if(zb) zb.innerHTML = '';
  }

  return { mount: mount, unmount: unmount, showHtw: _showHtw };
})();
