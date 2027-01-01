/* ─────────────────────────────────────────────────────────────
   ONE view — verbatim lift from bv-app/one.js
   IIFE exposes window.OneView = { mount, unmount }
   Hash routing: #one/<famous-name> deep-links a figure on mount.
   ───────────────────────────────────────────────────────────── */
window.OneView = (function(){
  'use strict';

  // ═══════════════════════════════════════════════════════════
  // STUBBED EXTERNALS (mirror timeline.js stub style)
  // ═══════════════════════════════════════════════════════════
  // stub: VIEW global
  var VIEW = 'one';
  window.VIEW = 'one';
  var _oneStudyMarks = null;  // figure_badges.json: slug -> ['S','F','B','T']
  // stub: APP namespace + Favorites
  var APP = window.APP || { Favorites:null, filterFavsOnly:false, _lang:'en',
    getDisplayName: function(p){ return p ? (p.famous || '') : ''; } };
  window.APP = APP;
  // stub: requireTester — auth gate skipped in sandbox; star toggle still works
  if(typeof window.requireTester !== 'function') window.requireTester = function(action, cb){ if(typeof cb === 'function') cb(); };
  // stub: _updateFavFilterBtn — header SAVED toggle in bv-app; no-op
  if(typeof window._updateFavFilterBtn !== 'function') window._updateFavFilterBtn = function(){};
  // stub: setView — sandbox shell uses setActiveTab. Cross-view jumps inside ONE
  // call setView('relations'/'books'/'events'/'map'/'follow'); we provide a stub
  // that logs so the inline onclicks don't throw.
  if(typeof window.setView !== 'function') window.setView = function(v){ console.log('[one] setView (stub):', v); };
  // stub: Cross-view targets used by inline onclicks inside section render.
  if(typeof window.relationsLocate !== 'function') window.relationsLocate = function(name){ console.log('[one] relationsLocate (stub):', name); };
  if(typeof window.openStudyRoom !== 'function') window.openStudyRoom = function(slug){ console.log('[one] openStudyRoom (stub):', slug); };
  if(typeof window.selectStudyTab !== 'function') window.selectStudyTab = function(tab){ console.log('[one] selectStudyTab (stub):', tab); };
  if(typeof window.focusPersonInTimeline !== 'function') window.focusPersonInTimeline = function(name){ console.log('[one] focusPersonInTimeline (stub):', name); };
  if(typeof window._followShowFigure !== 'function') window._followShowFigure = function(slug){ console.log('[one] _followShowFigure (stub):', slug); };
  // stub: renderQuranRef
  if(typeof window.renderQuranRef !== 'function') window.renderQuranRef = function(s){
    return (s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  };
  // Linkify "Quran 2:30-37" / "Quran 2:30" / "(7:23)" / "Al-Baqarah 2:31" mentions
  // inside an already-escaped HTML string into <button class="quran-chip"> chips.
  if(true){
    window._linkifyQuranRefs = function(html){
      if(!html) return html;
      var SURAH_NAMES = "Al-Baqarah|Al-Imran|Al-Nisa|Al-Ma'idah|Al-Maidah|Al-An'am|Al-Anam|Al-A'raf|Al-Araf|Al-Anfal|At-Tawbah|Yunus|Hud|Yusuf|Ar-Ra'd|Ar-Rad|Ibrahim|Al-Hijr|An-Nahl|Al-Isra|Al-Kahf|Maryam|Ta-Ha|Al-Anbiya|Al-Hajj|Al-Mu'minun|Al-Muminun|An-Nur|Al-Furqan|Ash-Shu'ara|Ash-Shuara|An-Naml|Al-Qasas|Al-Ankabut|Ar-Rum|Luqman|As-Sajdah|Al-Ahzab|Saba|Fatir|Ya-Sin|Yasin|As-Saffat|Sad|Az-Zumar|Ghafir|Fussilat|Ash-Shura|Az-Zukhruf|Ad-Dukhan|Al-Jathiyah|Al-Ahqaf|Muhammad|Al-Fath|Al-Hujurat|Qaf|Adh-Dhariyat|At-Tur|An-Najm|Al-Qamar|Ar-Rahman|Al-Waqi'ah|Al-Waqiah|Al-Hadid|Al-Mujadilah|Al-Hashr|Al-Mumtahanah|As-Saff|Al-Jumu'ah|Al-Jumuah|Al-Munafiqun|At-Taghabun|At-Talaq|At-Tahrim|Al-Mulk|Al-Qalam|Al-Haqqah|Al-Ma'arij|Al-Maarij|Nuh|Al-Jinn|Al-Muzzammil|Al-Muddaththir|Al-Qiyamah|Al-Insan|Al-Mursalat|An-Naba|An-Nazi'at|An-Naziat|Abasa|At-Takwir|Al-Infitar|Al-Mutaffifin|Al-Inshiqaq|Al-Buruj|At-Tariq|Al-A'la|Al-Ala|Al-Ghashiyah|Al-Fajr|Al-Balad|Ash-Shams|Al-Layl|Ad-Duha|Ash-Sharh|At-Tin|Al-Alaq|Al-Qadr|Al-Bayyinah|Az-Zalzalah|Al-Adiyat|Al-Qari'ah|Al-Qariah|At-Takathur|Al-Asr|Al-Humazah|Al-Fil|Quraysh|Al-Ma'un|Al-Maun|Al-Kawthar|Al-Kafirun|An-Nasr|Al-Masad|Al-Ikhlas|Al-Falaq|An-Nas|Al-Fatihah";
      function makeChip(surah, vstart, vend, label){
        var s = parseInt(surah,10);
        if(s < 1 || s > 114) return null;
        var ve = vend || vstart;
        return '<button class="quran-chip" data-surah="'+surah+'" data-vstart="'+vstart+'" data-vend="'+ve+'" style="display:inline;padding:1px 6px;margin:0 2px;font-size:inherit;line-height:inherit;background:rgba(212,175,55,.08);border:1px solid rgba(212,175,55,.4);border-radius:3px;color:#D4AF37;cursor:pointer;font-family:inherit">'+label+'</button>';
      }
      // Pattern A: "Quran X:Y" or "Quran X:Y-Z"
      html = html.replace(/\bQuran\s+(\()?(\d{1,3}):(\d{1,3})(?:[–—-](\d{1,3}))?(\))?/g, function(m, open, surah, vstart, vend, close){
        var chip = makeChip(surah, vstart, vend, 'Quran '+surah+':'+vstart+(vend?'-'+vend:''));
        return chip ? ((open && !close) ? '(' + chip : (!open && close) ? chip + ')' : chip) : m;   // a lone bracket stays with the text
      });
      // Pattern B: bare "(X:Y)" or "(X:Y-Z)"
      html = html.replace(/\((\d{1,3}):(\d{1,3})(?:[–—\-](\d{1,3}))?\)/g, function(m, surah, vstart, vend){
        var chip = makeChip(surah, vstart, vend, surah+':'+vstart+(vend?'-'+vend:''));
        return chip || m;   // Adam, 19 Dec 2026: no brackets round a verse chip
      });
      // Pattern C: "Surah-Name X:Y"
      var reC = new RegExp('\\b('+SURAH_NAMES+')\\s+(\\d{1,3}):(\\d{1,3})(?:[\\u2013\\u2014-](\\d{1,3}))?', 'g');
      html = html.replace(reC, function(m, name, surah, vstart, vend){
        var chip = makeChip(surah, vstart, vend, name+' '+surah+':'+vstart+(vend?'-'+vend:''));
        return chip || m;
      });
      html = html.replace(/\(\s*((?:<button class="quran-chip"[^>]*>[^<]*<\/button>)(?:\s*(?:;|,|and|&amp;)\s*<button class="quran-chip"[^>]*>[^<]*<\/button>)*)\s*\)/g, '$1');   // Adam, 19 Dec 2026: brackets that held only verse chips go; the chips stay
      return html;
    };
  }
  // stub: _markerTypeColor (MAP-injected); _typeColor falls back if absent.
  // stub: _renderBadgesHtml — TIMELINE row badges (S/W/F/B/T); skipped in sandbox.
  if(typeof window._renderBadgesHtml !== 'function') window._renderBadgesHtml = function(){ return ''; };
  // stub: _ensureDetails — TIMELINE-injected detail merger; resolve to identity.
  if(typeof window._ensureDetails !== 'function') window._ensureDetails = function(p){ return Promise.resolve(p); };
  // stub: _getContemporaries — used by Section 8; no-op returns empty buckets.
  if(typeof window._getContemporaries !== 'function') window._getContemporaries = function(){ return { west:[], islamic:[], east:[] }; };
  // stub: _journeyFigures (FOLLOW-injected Set of slug strings).
  if(typeof window._journeyFigures === 'undefined') window._journeyFigures = null;
  // stub: _preloadJourneyIndex — must SET window._journeyFigures to a real Set
  // (not return one and discard it) so subsequent calls see truthy state.
  // Also must not call _renderMain on resolve — the caller in _renderPerson is
  // already inside a render path; re-rendering would loop forever.
  if(typeof window._preloadJourneyIndex !== 'function') window._preloadJourneyIndex = function(){
    if(window._journeyFigures && typeof window._journeyFigures.size !== 'undefined'){
      return Promise.resolve(window._journeyFigures);
    }
    window._journeyFigures = new Set();
    return Promise.resolve(window._journeyFigures);
  };
  // stub: _SR_SLUG_MAP (STUDY-injected name→slug map).
  if(typeof window._SR_SLUG_MAP === 'undefined') window._SR_SLUG_MAP = {};
  // stub: _BOOKS_DATA (BOOKS-injected)
  if(typeof window._BOOKS_DATA === 'undefined') window._BOOKS_DATA = null;
  // stub: eventsData (EVENTS-injected)
  if(typeof window.eventsData === 'undefined') window.eventsData = [];
  // stub: GoldArkAuth — Suggest Correction button gate. Sandbox: contributor=false.
  if(typeof window.GoldArkAuth === 'undefined') window.GoldArkAuth = { isContributor: function(){ return false; } };

  // PEOPLE — populated by core.json fetch in mount(). Lifted code reads the global.
  var PEOPLE = window.PEOPLE || [];

  // ═══════════════════════════════════════════════════════════
  // ▼▼▼ VERBATIM LIFTED CODE FROM bv-app/one.js ▼▼▼
  // (outer IIFE wrapper unwrapped — we already wrap above)
  // ═══════════════════════════════════════════════════════════

var _inited = false;
var _selected = [];
var _addMode = false;
// One-shot guards so deferred loaders inside _renderPerson don't trigger
// re-render storms when their data fails to land on window in the sandbox.
var _journeyFiguresLoaded = false;
var _booksDataLoaded = false;
var _ctBiosCache = null;
var _ctSlugMapCache = null;
var _ctLoading = false;

var _wikidata = null;
var _wdLoading = false;
var _WD_OCC_LABELS = {"Q215536":"Merchant","Q372436":"Statesperson","Q82955":"Politician","Q132050":"Governor","Q65997":"Caliph","Q49757":"Poet","Q4991371":"Soldier","Q42759":"Mujahid","Q901":"Scientist","Q1397808":"Resistance fighter","Q36180":"Writer","Q189459":"Ulema","Q1172458":"Muhaddith","Q16031530":"Music theorist","Q4964182":"Philosopher","Q1234713":"Theologian","Q2369218":"Murshid","Q201788":"Historian","Q1999841":"Islamic jurist","Q12912932":"Mufassir","Q12859263":"Orator","Q17638669":"Rawi","Q42603":"Priest","Q188711":"Companion","Q1402561":"Military leader","Q185992":"Mufti","Q1622272":"University teacher","Q2892720":"Sufi","Q2304859":"Sovereign","Q193391":"Diplomat","Q217029":"Qadi","Q13570226":"Literary historian","Q1930187":"Journalist","Q432386":"Preacher","Q6673651":"Literary scholar","Q639669":"Musician","Q779458":"Ascetic","Q12328016":"Mystic","Q20826540":"Scholar","Q11063":"Astronomer","Q170790":"Mathematician","Q155647":"Astrologer","Q3595924":"Qari","Q16012028":"Legal scholar","Q185166":"Sheikh","Q974144":"Educator","Q37226":"Teacher","Q673566":"Mujtahid","Q15995642":"Religious leader","Q4231368":"Wali","Q125482":"Imam","Q18814623":"Autobiographer","Q12307965":"Debater","Q1097498":"Ruler","Q116":"Monarch","Q47064":"Military personnel","Q916292":"Scribe","Q12270170":"Mutakallim","Q901402":"Geographer","Q2374149":"Botanist","Q593644":"Chemist","Q270141":"Polymath","Q1734662":"Cartographer","Q333634":"Translator","Q4773904":"Anthropologist","Q169470":"Physicist","Q14467526":"Linguist","Q18524037":"Indologist","Q105186":"Pharmacist","Q10527030":"Humanist","Q18805":"Naturalist","Q350979":"Zoologist","Q124634459":"Journal editor","Q15991187":"Grammarian","Q1350189":"Egyptologist","Q12356615":"Traveler","Q864503":"Biologist","Q205375":"Inventor","Q81096":"Engineer","Q3109488":"Gnomonist","Q39631":"Physician","Q16390131":"Cryptologist","Q2306091":"Sociologist","Q1238570":"Political scientist","Q16533":"Judge","Q864380":"Biographer","Q10873124":"Chess player","Q2627699":"Chess composer","Q774306":"Surgeon","Q10872101":"Anatomist","Q2700922":"Clockmaker","Q185351":"Jurist","Q40348":"Lawyer","Q11774202":"Essayist","Q11499147":"Political activist","Q3155377":"Islamicist","Q19641":"Marji","Q4853732":"Children's writer","Q12087689":"Wali","Q3133901":"Herbalist","Q2632248":"Akhoond","Q2259532":"Cleric","Q36834":"Composer","Q7311283":"Religious","Q599151":"Official","Q20474860":"Divan poet","Q11545923":"Military commander","Q482980":"Author","Q119982309":"Islamic revisionist","Q1028181":"Painter","Q998628":"Illuminator","Q3303330":"Calligrapher","Q12059906":"Herder","Q220098":"Warlord","Q1278335":"Instrumentalist","Q42857":"Prophet","Q168827":"Prophet of Islam","Q3621491":"Archaeologist","Q11900058":"Explorer","Q15472169":"Patron of the arts","Q620573":"Arabist","Q8359428":"Social activist","Q58968":"Intellectual","Q6051619":"Opinion journalist","Q2911636":"Islamic leader","Q822146":"Lyricist","Q3400985":"Academic","Q1714828":"Hunter","Q967769":"Dai","Q2114605":"Pharmacologist","Q137733929":"Arithmetician","Q998550":"Bookseller","Q10429346":"Bibliographer","Q21185790":"Exegete","Q188094":"Economist","Q3813950":"Katib","Q5403434":"Ethicist","Q109920757":"Dream interpreter","Q137351830":"Islamic theologian","Q842811":"Dietitian","Q1349880":"Thaumaturge","Q15954519":"Alchemist","Q189290":"Military officer","Q43845":"Businessperson","Q29051324":"Wholesale merchant","Q1250916":"Warrior","Q132851":"Admiral","Q201559":"Privateer","Q10729326":"Pirate","Q14972848":"Lexicographer","Q16880249":"Dialectologist","Q12097":"King","Q1476215":"Human rights defender","Q107637527":"Muslim minister","Q182436":"Librarian","Q47740":"Muslim","Q205766":"Ummah","Q2624172":"Sage","Q12144794":"Prose writer","Q18663593":"Seerah writer","Q1759959":"Color guard","Q3282637":"Film producer","Q2526255":"Film director","Q15958642":"Political writer","Q184299":"Shah","Q11573099":"Royalty","Q214917":"Playwright","Q4479442":"Founder","Q42973":"Architect","Q2248623":"Scholar","Q24885626":"Thinker","Q175240":"Vizier","Q719039":"Queen consort","Q1162909":"Power behind the throne","Q177220":"Singer","Q877558":"Consignor","Q28692502":"Women's rights activist","Q763779":"Reformer","Q662729":"Public figure","Q124985058":"Reformer","Q11085831":"Interpreter","Q16743941":"Metaphysician","Q1731155":"Orientalist","Q6090396":"Quranic exegete","Q21512362":"Jihadist","Q102083":"Knight","Q15980158":"Non-fiction writer","Q3242115":"Revolutionary","Q48352":"Head of state","Q1251441":"Leader","Q4175034":"Legislator","Q30242234":"Freedom fighter","Q38126150":"Housewife","Q110007257":"Livestock worker","Q188830":"Wife","Q186360":"Nurse","Q254651":"Navigator","Q179294":"Eunuch","Q33999":"Actor","Q131524":"Entrepreneur","Q932945":"Khatib","Q3745071":"Science writer","Q7492880":"Shaykh","Q6625963":"Novelist","Q4263842":"Literary critic","Q28389":"Screenwriter","Q219477":"Missionary","Q14565331":"Logician","Q4594605":"Magistrate","Q4504549":"Religious figure","Q2732142":"Statistician","Q3362826":"Papermaker","Q24262584":"Bible translator","Q6430706":"Critic","Q80687":"Secretary"};
var _WD_PORTRAIT_BLOCKED_SLUGS = {'F1132':1,'F0114':1,'F1433':1,'F1629':1,'F0366':1,'F0863':1,'F0199':1,'F0599':1,'F0667':1,'F0708':1};
var _WD_BLOCKED_TYPES = {'Prophet':1,'Sahaba':1,'Sahabiyya':1};

function _ensureWikidata(){
  if(_wikidata) return Promise.resolve(_wikidata);
  if(_wdLoading) return _wdLoading;
  _wdLoading=fetch(dataUrl('data/islamic/wikidata.json')).then(function(r){return r.json();}).then(function(d){
    _wikidata=d; window._wikidata=d; return d;
  }).catch(function(){ _wikidata={}; return {}; });
  return _wdLoading;
}
window._ensureWikidata=_ensureWikidata;
window._WD_OCC_LABELS=_WD_OCC_LABELS;

var _oneSearch = '';
var _oneTypes = new Set();
var _oneTrads = new Set();
var _oneEras = new Set();
var _oneCents = new Set();
var _oneCities = new Set();

var _ERA_DEFS=[
  {label:'Prophetic Era (pre-632)',   min:-Infinity, max:632},
  {label:'Rashidun (632–661)',   min:632, max:661},
  {label:'Umayyad (661–750)',    min:661, max:750},
  {label:'Abbasid Golden Age (750–1258)', min:750, max:1258},
  {label:'Post-Mongol (1258–1501)',       min:1258, max:1501},
  {label:'Gunpowder Empires (1501–1800)', min:1501, max:1800},
  {label:'Colonial & Reform (1800–1950)', min:1800, max:1950},
  {label:'Contemporary (1950–2025)',      min:1950, max:2025}
];
var _CENT_OPTIONS=[];
(function(){for(var i=6;i<=21;i++) _CENT_OPTIONS.push(i);})();

function _e(s){return(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

function _typeColor(p){
  if(typeof _markerTypeColor==='function') return _markerTypeColor(p);
  var t=p.type||'';
  if(t==='Prophet'||t==='Genealogy'||t==='Founder') return '#D4AF37';
  if(typeof gaIsGoldException==='function'&&gaIsGoldException(p)) return '#D4AF37';   // Hawwa F2077, Adam 18 Dec 2026
  if(t==='Sahaba'||t==='Sahabiyya') return '#d4784a';
  if(t==="Tabi'un") return '#c08850';
  if(t==='Mystic') return '#a855f7';
  if(t==='Ruler'||t==='Caliph'||t==='Warrior') return '#e05040';
  if(t==='Scientist'||t==='Philosopher') return '#38bdf8';
  if(t==='Poet') return '#e07090';
  return '#2ecc9b';
}

function _safe(s){ return (s||'').replace(/'/g,"\\'"); }

// _pTypesV2_MARKER — multi-tag fix Prompt 6. Read list-first, fall back to string.
function _onePTypes(p){ if(Array.isArray(p.types)&&p.types.length) return p.types; return p.type ? [p.type] : []; }
function _onePTrads(p){ if(Array.isArray(p.traditions)&&p.traditions.length) return p.traditions; return p.tradition ? [p.tradition] : []; }
function _oneClassifStr(p){ if(Array.isArray(p.classif)) return p.classif.join(', '); return p.classif || ''; }

// A10 — tradition chip colour. Reads the shared window.TRAD_COLORS map (config.js).
// Returns null for a tradition with no entry so the chip keeps the plain gold
// 'one-tag hi' styling it has always had. Never invent an entry here.
function _tradColor(t){
  if(!t) return null;
  var M=window.TRAD_COLORS;
  return (M && M[t]) ? M[t] : null;
}

// Tradition chip markup: coloured when known, unchanged plain gold otherwise.
function _oneTradChip(t){
  if(!t) return '';
  var c=_tradColor(t);
  return c
    ? '<span class="one-tag one-trad-chip" style="--tc:'+c+'">'+_e(t)+'</span>'
    : '<span class="one-tag hi">'+_e(t)+'</span>';
}

function _getUniqueTypes(){ var s=new Set(); PEOPLE.forEach(function(p){ _onePTypes(p).forEach(function(t){if(t)s.add(t);}); }); return Array.from(s).sort(); }
function _getUniqueTrads(){ var s=new Set(); PEOPLE.forEach(function(p){ _onePTrads(p).forEach(function(t){if(t)s.add(t);}); }); return Array.from(s).sort(); }
function _getUniqueCities(){ var s=new Set(); PEOPLE.forEach(function(p){ if(p.city) s.add(p.city); }); return Array.from(s).sort(); }
function _dobInEra(dob,era){ return dob>=era.min && dob<era.max; }
function _dobInCent(dob,c){ return dob>=(c-1)*100 && dob<c*100; }

function _getFilteredPeople(){
  var arr=PEOPLE.slice();
  if(_oneTypes.size>0) arr=arr.filter(function(p){ return _onePTypes(p).some(function(t){return _oneTypes.has(t);}); });
  if(_oneTrads.size>0) arr=arr.filter(function(p){ return _onePTrads(p).some(function(t){return _oneTrads.has(t);}); });
  if(_oneCities.size>0) arr=arr.filter(function(p){ return _oneCities.has(p.city); });
  if(_oneEras.size>0) arr=arr.filter(function(p){
    if(p.dob==null) return false;
    for(var i=0;i<_ERA_DEFS.length;i++){
      if(_oneEras.has(_ERA_DEFS[i].label)&&_dobInEra(p.dob,_ERA_DEFS[i])) return true;
    }
    return false;
  });
  if(_oneCents.size>0) arr=arr.filter(function(p){
    if(p.dob==null) return false;
    var found=false;
    _oneCents.forEach(function(c){ if(_dobInCent(p.dob,c)) found=true; });
    return found;
  });
  if(_oneSearch){
    var q=_oneSearch.toLowerCase();
    arr=arr.filter(function(p){
      var vars=p.slug?GA_nameVariants.getSpellings(p.slug):[];
      var hay=[p.famous,p.full,p.primaryTitle,p.titles||'',p.city,_oneClassifStr(p),p.tradition,p.type].concat(p.tags||[]).concat(vars).join(' ').toLowerCase();
      return hay.indexOf(q)!==-1;
    });
  }
  arr.sort(function(a,b){
    if(_oneSearch){
      var q=_oneSearch.toLowerCase();
      var muhTerms=['muhammad','mohammed','mohamed','muhammed','mohamad','mohammad','prophet','nabi','rasul','mustafa'];
      var isMuhQ=muhTerms.some(function(t){ return q.indexOf(t)!==-1 || t.indexOf(q)!==-1; });
      if(isMuhQ){
        if(a.slug==='F1132') return -1;
        if(b.slug==='F1132') return 1;
      }
    }
    return (a.famous||'').localeCompare(b.famous||'');
  });
  return arr;
}

function initOne(){
  if(_inited){ return; }
  _inited=true;

  var container=document.getElementById('one-view');
  if(!container) return;

  var erasHtml=_ERA_DEFS.map(function(e){
    return '<div class="one-dd-item" data-val="'+_e(e.label)+'" onclick="window._oneToggleEra(\''+_safe(e.label)+'\')"><div class="one-dd-ck"></div><span>'+_e(e.label)+'</span></div>';
  }).join('');
  var centsHtml=_CENT_OPTIONS.map(function(c){
    return '<div class="one-dd-item" data-val="'+c+'" onclick="window._oneToggleCent('+c+')"><div class="one-dd-ck"></div><span>'+_centStr(c)+' Century</span></div>';
  }).join('');
  var citiesHtml=_getUniqueCities().map(function(c){
    return '<div class="one-dd-item" data-val="'+_e(c)+'" onclick="window._oneToggleCity(\''+_safe(c)+'\')"><div class="one-dd-ck"></div><span>'+_e(c)+'</span></div>';
  }).join('');
  var typesHtml=_getUniqueTypes().map(function(t){
    return '<div class="one-dd-item" data-val="'+_e(t)+'" onclick="window._oneToggleType(\''+_safe(t)+'\')"><div class="one-dd-ck"></div><span>'+_e(t)+'</span></div>';
  }).join('');
  var tradsHtml=_getUniqueTrads().map(function(t){
    return '<div class="one-dd-item" data-val="'+_e(t)+'" onclick="window._oneToggleTrad(\''+_safe(t)+'\')"><div class="one-dd-ck"></div><span>'+_e(t)+'</span></div>';
  }).join('');

  container.innerHTML=
    '<div id="one-topbar" style="display:flex;justify-content:flex-end;padding:8px 16px;border-bottom:1px solid rgba(45,55,72,0.5)">'+
      '<div class="one-tb-right" style="display:flex;align-items:center;gap:10px">'+
        '<span id="oneSelectedCount"></span>'+
        '<button class="one-dd-btn" id="oneClearBtn" style="display:none" onclick="window._oneClearAll()">✕ CLEAR</button>'+
      '</div>'+
    '</div>'+
    '<div id="one-alpha-row"></div>'+
    '<div id="one-main" class="content-body"></div>';

  // Outside-click handler for dropdowns; track on window so unmount can detach.
  if(!window._oneOutsideClickBound){
    window._oneOutsideClickBound = true;
    window._oneOutsideClickHandler = function(e){
      if(!e.target.closest('.one-dd-wrap') && !e.target.closest('.one-letter-dd-wrap')){
        document.querySelectorAll('.one-dd-panel.open').forEach(function(p){ p.classList.remove('open'); });
        _closeLetterDD();
      }
    };
    document.addEventListener('click', window._oneOutsideClickHandler);
  }

  _renderAlpha();
}
window.initOne=initOne;

function _ddWrap(panelId,label,itemsHtml,clearFn,btnId){
  return '<div class="one-dd-wrap">'+
    '<button class="one-dd-btn" id="'+btnId+'" data-label="'+_e(label)+'" onclick="window._oneToggleDD(\''+panelId+'\')"><span class="one-dd-btn-text">'+label+'</span> <span class="dd-caret">▾</span></button>'+
    '<div class="one-dd-panel" id="'+panelId+'">'+
      '<div class="one-dd-item one-dd-all" onclick="'+clearFn+'"><div class="one-dd-ck">✓</div><span>All</span></div>'+
      itemsHtml+
    '</div>'+
  '</div>';
}

var _openLetter=null;

function _renderAlpha(){
  var people=_getFilteredPeople();
  _cachedFiltered=people;

  var groups={};
  people.forEach(function(p){
    var l=(p.famous||'A')[0].toUpperCase();
    if(!groups[l]) groups[l]=[];
    groups[l].push(p);
    if(p.slug==='F1132' && l!=='M'){
      if(!groups['M']) groups['M']=[];
      groups['M'].unshift(p);
    }
  });

  var row=document.getElementById('one-alpha-row');
  if(!row) return;
  var letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  var html='';
  letters.forEach(function(l){
    var n=(groups[l]||[]).length;
    var cls='one-letter'+(n===0?' empty':'');
    html+='<span class="one-letter-dd-wrap"><span class="'+cls+'" data-letter="'+l+'" onclick="window._oneToggleLetter(\''+l+'\')">'+l+' <span class="one-letter-n">('+n+')</span></span></span>';
  });
  html+='<span class="one-alpha-total">'+people.length+' figures</span>';
  row.innerHTML=html;

  if(_openLetter && groups[_openLetter]) _showLetterDD(_openLetter);
  else _openLetter=null;

  _syncUI();
  _syncFilterBtns();
}
var _cachedFiltered=[];

function _closeLetterDD(){
  _openLetter=null;
  document.querySelectorAll('.one-letter-dd-panel').forEach(function(p){ p.remove(); });
  document.querySelectorAll('.one-letter.active').forEach(function(l){ l.classList.remove('active'); });
}

function _showLetterDD(letter){
  document.querySelectorAll('.one-letter-dd-panel').forEach(function(p){ p.remove(); });
  document.querySelectorAll('.one-letter.active').forEach(function(l){ l.classList.remove('active'); });

  var people=_cachedFiltered.filter(function(p){ return (p.famous||'A')[0].toUpperCase()===letter; });
  if(letter==='M'){
    var hasProphet=people.some(function(p){ return p.slug==='F1132'; });
    if(!hasProphet){
      var pm=_cachedFiltered.filter(function(p){ return p.slug==='F1132'; })[0];
      if(pm) people.unshift(pm);
    }
  }
  if(!people.length) return;

  var wraps=document.querySelectorAll('.one-letter-dd-wrap');
  var wrap=null;
  wraps.forEach(function(w){ if(w.querySelector('[data-letter="'+letter+'"]')) wrap=w; });
  if(!wrap) return;
  wrap.querySelector('.one-letter').classList.add('active');

  var panel=document.createElement('div');
  panel.className='one-letter-dd-panel';
  panel.innerHTML='<input class="one-letter-dd-search" type="text" placeholder="Filter '+letter+'..." oninput="window._oneFilterLetterDD(this)">';
  people.forEach(function(p){
    var col=_typeColor(p);
    var sel=_selected.indexOf(p.famous)!==-1;
    var div=document.createElement('div');
    div.className='one-dd-name-row'+(sel?' sel':'');
    div.dataset.name=p.famous;
    div.style.borderLeftColor=col;
    div.innerHTML='<span class="one-dd-name-text">'+_e(p.famous)+'</span><span class="one-dd-name-type">'+_e(p.type||'')+'</span>';
    div.addEventListener('click',function(e){
      if(e.shiftKey){
        var idx=_selected.indexOf(p.famous);
        if(idx!==-1) _selected.splice(idx,1);
        else if(_selected.length<3) _selected.push(p.famous);
      } else {
        window._oneClickName(p.famous);
      }
      _closeLetterDD();
      _syncUI(); _renderMain();
    });
    panel.appendChild(div);
  });

  wrap.appendChild(panel);
  var rect=panel.getBoundingClientRect();
  if(rect.right>window.innerWidth){
    panel.style.left='auto';
    panel.style.right='0';
  }
  _openLetter=letter;
}

function _syncFilterBtns(){
  var clearFns={
    oneEraBtn:window._oneClearEras,
    oneCentBtn:window._oneClearCents,
    oneCityBtn:window._oneClearCities,
    oneTypeBtn:window._oneClearTypes,
    oneTradBtn:window._oneClearTrads
  };
  var map=[
    {btnId:'oneEraBtn',set:_oneEras},
    {btnId:'oneCentBtn',set:_oneCents},
    {btnId:'oneCityBtn',set:_oneCities},
    {btnId:'oneTypeBtn',set:_oneTypes},
    {btnId:'oneTradBtn',set:_oneTrads}
  ];
  map.forEach(function(m){
    var btn=document.getElementById(m.btnId);
    if(!btn) return;
    var label=btn.dataset.label||'';
    var n=m.set.size;
    var textEl=btn.querySelector('.one-dd-btn-text');
    if(n>0){
      btn.classList.add('filtered');
      if(textEl) textEl.innerHTML=label+' <span class="one-dd-dot">●</span> ('+n+')';
    } else {
      btn.classList.remove('filtered');
      if(textEl) textEl.textContent=label;
    }
    var oldX=btn.querySelector('.dd-clear-x');
    if(oldX) oldX.remove();
    if(n>0){
      var xEl=document.createElement('span');
      xEl.className='dd-clear-x';
      xEl.textContent='×';
      xEl.onclick=function(e){e.stopPropagation();if(clearFns[m.btnId]) clearFns[m.btnId]();};
      btn.appendChild(xEl);
    }
  });
}

function _syncUI(){
  var cnt=document.getElementById('oneSelectedCount');
  if(cnt){
    if(_selected.length===0) cnt.innerHTML='<span class="one-hint">click a name to begin</span>';
    else if(_selected.length===1) cnt.innerHTML='1 SELECTED <span class="one-hint">· to compare, click +</span>';
    else if(_selected.length===2) cnt.innerHTML='2 SELECTED · <span class="one-sel-note">comparing</span>';
    else cnt.innerHTML='3 SELECTED · <span class="one-sel-note">max reached</span>';
  }
  var clr=document.getElementById('oneClearBtn');
  if(clr) clr.style.display=_selected.length>=1?'':'none';
  var addBtn=document.getElementById('oneAddBtn');
  if(addBtn){
    addBtn.classList.toggle('filtered',_addMode);
    addBtn.style.display=_selected.length>=3?'none':'';
  }
  document.querySelectorAll('.one-dd-name-row').forEach(function(r){
    r.classList.toggle('sel',_selected.indexOf(r.dataset.name)!==-1);
  });
}

window._oneClickName=function(name){
  if(!PEOPLE.find(function(p){return p.famous===name;})) return;
  if(_addMode){
    var idx=_selected.indexOf(name);
    if(idx!==-1){ _selected.splice(idx,1); }
    else if(_selected.length<3){ _selected.push(name); }
    if(_selected.length>=3) _addMode=false;
  } else {
    _selected=[name];
  }
  _closeLetterDD();
  _syncUI();
  _renderMain();
};

function _loadCrossTraditionBios(){
  if(_ctBiosCache && _ctSlugMapCache) return Promise.resolve({bios:_ctBiosCache, map:_ctSlugMapCache});
  if(_ctLoading) return Promise.resolve({bios:null, map:null});
  _ctLoading = true;
  return Promise.all([
    fetch(dataUrl('data/islamic/cross_tradition_bios.json')).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
    fetch(dataUrl('data/islamic/prophet_slug_map.json')).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
  ]).then(function(res){
    _ctBiosCache = res[0] || {};
    _ctSlugMapCache = res[1] || {};
    _ctLoading = false;
    return {bios:_ctBiosCache, map:_ctSlugMapCache};
  });
}

var _oneNavLast = '', _oneNavSnap = null;
function _renderMain(){
  var main=document.getElementById('one-main');
  if(!main) return;
  // NAV: a different figure (or set of figures) is a step the Back button must return to.
  try {
    var _key = _selected.join('|');
    if(_oneNavLast && _key !== _oneNavLast && window._navCaptureCurrent) window._navCaptureCurrent(_oneNavSnap);
    _oneNavLast = _key;
    _oneNavSnap = (typeof captureState === 'function') ? captureState() : null;
    if(_selected.length === 1 && window._navSetHash) window._navSetHash('#one/' + encodeURIComponent(_selected[0]));
  } catch(e){}

  if(!_selected.length){
    main.className='';
    main.innerHTML='<div class="one-empty"><div class="one-empty-icon">☽</div><div>Select a figure from the strip above</div></div>';
    return;
  }

  var n=Math.min(_selected.length,3);
  main.className='one-cols-'+n;
  main.innerHTML='<div class="one-loading">Loading…</div>';

  var promises=_selected.map(function(name){
    var p=PEOPLE.find(function(pp){return pp.famous===name;});
    if(!p) return Promise.resolve(null);
    if(typeof window._ensureDetails==='function') return window._ensureDetails(p).then(function(){return p;});
    return Promise.resolve(p);
  });

  Promise.all(promises).then(function(persons){
    main.innerHTML='';
    persons.forEach(function(p){
      if(!p) return;
      var col=document.createElement('div');
      col.className='one-col';
      main.appendChild(col);
      _renderPerson(p,col);
    });
  });
}

async function _renderPerson(p,container){
  if(typeof window._ensureDetails==='function') await window._ensureDetails(p);

  var col=_typeColor(p);
  var _realDob = (p.dob_academic!=null) ? p.dob_academic : null;
  var _realDod = (p.dod_academic!=null) ? p.dod_academic : null;
  var dob_s = p.born_text ? _e(p.born_text) : (_realDob!=null) ? (_realDob<0?Math.abs(_realDob)+' BCE':_realDob+' CE') : (p.dob_s || '—');
  var _dodSL = (p.dod_s||'').toLowerCase(), _isLiving = _dodSL==='living', _isDisap = _dodSL.indexOf('disappeared')===0;
  var _disY = (_realDod!=null) ? _realDod : p.dod;
  var dod_s = p.died_text ? _e(p.died_text) : _isLiving ? '—' : _isDisap ? ((_disY!=null ? (_disY<0?Math.abs(_disY)+' BCE':_disY+' CE') : '—')+' · fate unknown') : (_realDod!=null) ? (_realDod<0?Math.abs(_realDod)+' BCE':_realDod+' CE') : (p.dod_s || '—');
  var age = (_realDob!=null && _realDod!=null && !_isLiving && !_isDisap && !p.end_lines) ? (_realDod - _realDob) : null;
  var cent = (_realDob!=null) ? _centStr(Math.ceil(_realDob/100)) : (p.dob!=null ? _centStr(Math.ceil(p.dob/100)) : '');
  var isFav=APP.Favorites?APP.Favorites.has(p.famous):false;

  var h='';

  if(_selected.length===1){
    var _fp=_getFilteredPeople();
    var _ci=_fp.findIndex(function(x){return x.famous===p.famous;});
    var _prevN=_ci>0?_fp[_ci-1].famous:null;
    var _nextN=_ci>=0&&_ci<_fp.length-1?_fp[_ci+1].famous:null;
    h+='<div class="one-nav-bar">';
    if(_prevN) h+='<span class="one-nav-arrow" onclick="window._oneClickName(\''+_safe(_prevN)+'\')">← '+_e(_prevN)+'</span>';
    else h+='<span class="one-nav-arrow disabled"></span>';
    h+='<span class="one-nav-pos">'+(_ci+1)+' / '+_fp.length+'</span>';
    if(_nextN) h+='<span class="one-nav-arrow" onclick="window._oneClickName(\''+_safe(_nextN)+'\')">'+_e(_nextN)+' →</span>';
    else h+='<span class="one-nav-arrow disabled"></span>';
    h+='</div>';
  }

  h+='<div class="one-hero">';
  h+='<div id="one-portrait"></div>';
  h+='<div class="one-hero-text">';
  h+='<div class="one-famous" style="color:'+col+'">'+_e(p.famous);
  h+=' <button class="one-fav-btn" data-name="'+_e(p.famous)+'" onclick="window._oneToggleFav(this)" style="color:'+(isFav?'#D4AF37':'rgba(160,174,192,0.25)')+'">'+(isFav?'★':'☆')+'</button>';
  if(typeof window._renderBadgesHtml==='function') h+=('<span class="one-badges">'+window._renderBadgesHtml(p.slug,p.famous,'one')+'</span>');
  h+='</div>';
  if(p.full&&p.full!==p.famous) h+='<div class="one-full">'+_e(p.full)+'</div>';
  if(p.primaryTitle) h+='<div class="one-primary">'+_e(p.primaryTitle)+'</div>';
  h+='<div class="one-chips-row">';
  if(p.type) h+='<span class="one-tag hi">'+_e(p.type)+'</span>';
  if(p.tradition) h+=_oneTradChip(p.tradition);
  if(p.city) h+='<span class="one-tag">📍 '+_e(p.city)+'</span>';
  if(p.lang) h+='<span class="one-tag">🌐 '+_e(p.lang)+'</span>';
  if(_oneClassifStr(p)) h+='<span class="one-tag">'+_e(_oneClassifStr(p))+'</span>';
  if(p.tags&&p.tags.length) p.tags.forEach(function(t){ h+='<span class="one-tag gold">'+_e(t)+'</span>'; });
  h+='</div>';
  h+='<div id="one-occupations"></div>';
  if(window._journeyFigures&&window._journeyFigures.has&&window._journeyFigures.has(p.slug)){
    h+='<a class="one-follow-link" href="#follow" onclick="event.preventDefault();if(typeof window._followShowFigure===\'function\')window._followShowFigure(\''+_safe(p.slug)+'\');return false;">▶ Follow their life on the map</a>';
  }
  h+='<div class="one-dates">';
  h+='<span class="one-date"><span class="one-dl">BORN</span><span class="one-dv" style="color:'+col+'">'+dob_s+'</span></span>';
  if(p.end_lines) p.end_lines.forEach(function(l){ h+='<span class="one-date"><span class="one-dl">'+_e(l.label)+'</span><span class="one-dv" style="color:'+col+'">'+_e(l.text)+'</span></span>'; });
  else h+='<span class="one-date"><span class="one-dl">'+(_isLiving?'LIVING':_isDisap?'DISAPPEARED':'DIED')+'</span><span class="one-dv" style="color:'+col+'">'+dod_s+'</span></span>';
  if(age!==null) h+='<span class="one-date"><span class="one-dl">AGE</span><span class="one-dv">'+age+'</span></span>';
  if(cent) h+='<span class="one-date"><span class="one-dl">CENTURY</span><span class="one-dv">'+cent+'</span></span>';
  h+='</div>';
  if(p.end_note) h+='<div style="font-size:var(--fs-3);opacity:.8;margin:4px 0 8px">'+_e(p.end_note)+'</div>';
  h+='</div></div>';

  if(p.hadith_narrations_count && p.hadith_narrations_count > 0){
    var _hnCount = p.hadith_narrations_count.toLocaleString();
    var _hnColls = p.hadith_source_collections || [];
    var _hnJoined = '';
    if(_hnColls.length === 1) _hnJoined = _e(_hnColls[0]);
    else if(_hnColls.length === 2) _hnJoined = _e(_hnColls[0]) + ' and ' + _e(_hnColls[1]);
    else if(_hnColls.length > 2) _hnJoined = _hnColls.slice(0,-1).map(_e).join(', ') + ', and ' + _e(_hnColls[_hnColls.length-1]);
    h+='<div class="one-hadith-block" onclick="window._oneJumpToHadiths(\''+_safe(p.famous)+'\')" style="margin:10px 0;padding:10px 12px;background:rgba(212,175,55,0.06);border-left:2px solid rgba(212,175,55,0.4);border-radius:2px;cursor:pointer;transition:background .2s">';
    h+='<div style="font-family:\'Cinzel\',serif;font-size:var(--fs-3);letter-spacing:.08em;text-transform:uppercase;color:rgba(212,175,55,0.85);margin-bottom:4px">Hadith Narrations  →</div>';
    h+='<div style="font-size:var(--fs-3);color:#E5E7EB;line-height:1.4">Narrator of <strong>'+_hnCount+'</strong> hadiths across '+_hnJoined+'</div>';
    h+='<div style="font-size:var(--fs-3);color:#6B7280;margin-top:6px;font-style:normal">Click to view all narrations in MONASTIC</div>';
    h+='</div>';
  }

  var oneTfList = (_oneTafsirByFig && p.slug) ? (_oneTafsirByFig[p.slug] || []) : [];
  if(oneTfList.length){
    h+='<div class="one-hadith-block" onclick="window._oneShowTafsirs(\''+_safe(p.slug)+'\')" style="margin:10px 0;padding:10px 12px;background:rgba(192,132,252,0.06);border-left:2px solid rgba(192,132,252,0.4);border-radius:2px;cursor:pointer;transition:background .2s">';
    h+='<div style="font-family:\'Cinzel\',serif;font-size:var(--fs-3);letter-spacing:.08em;text-transform:uppercase;color:rgba(192,132,252,0.85);margin-bottom:4px">Mentioned in Tafsir  →</div>';
    h+='<div style="font-size:var(--fs-3);color:#E5E7EB;line-height:1.4">Referenced in <strong>'+oneTfList.length+'</strong> tafsir entr'+(oneTfList.length===1?'y':'ies')+'</div>';
    h+='<div style="font-size:var(--fs-3);color:#6B7280;margin-top:6px">Click to view all in EXPLAIN</div>';
    h+='</div>';
  }

  var oneCcList = (_oneConceptsByFig && p.slug) ? (_oneConceptsByFig[p.slug] || []) : [];
  if(oneCcList.length){
    h+='<div class="one-hadith-block" onclick="window._oneShowConcepts(\''+_safe(p.slug)+'\',\''+_safe(p.famous||'')+'\')" style="margin:10px 0;padding:10px 12px;background:rgba(120,200,180,0.06);border-left:2px solid rgba(120,200,180,0.4);border-radius:2px;cursor:pointer;transition:background .2s">';
    h+='<div style="font-family:\'Cinzel\',serif;font-size:var(--fs-3);letter-spacing:.08em;text-transform:uppercase;color:rgba(120,200,180,0.85);margin-bottom:4px">Linked Concepts  →</div>';
    h+='<div style="font-size:var(--fs-3);color:#E5E7EB;line-height:1.4">Associated with <strong>'+oneCcList.length+'</strong> concept'+(oneCcList.length===1?'':'s')+'</div>';
    h+='<div style="font-size:var(--fs-3);color:#6B7280;margin-top:6px">Click to explore in THINK</div>';
    h+='</div>';
  }

  // Bio rendering — prefer bio_full (R2 elite-figure data) over the legacy
  // p.school field, with a Prophet-Muhammad fallback. When bio_full is
  // present and a bio_full_source citation is set, emit a citation chip
  // linking to bio_full_url.
  var _bf = p.bio_full;
  if(_bf && /\bmay refer to:/i.test(_bf.slice(0,120))) _bf = null;
  var _ctKey = (_ctSlugMapCache && p.slug) ? _ctSlugMapCache[p.slug] : null;
  var _ctEntry = (_ctKey && _ctBiosCache) ? _ctBiosCache[_ctKey] : null;
  var bio = _bf || ((p.famous==='Prophet Muhammad') ? (p.school||'The Last Prophet') : (p.bio || p.school));

  if(_ctEntry && _ctEntry.traditions){
    var DEFAULT_ORDER = ['islamic','christian','jewish','bahai'];
    var order = (Array.isArray(_ctEntry.tradition_order) && _ctEntry.tradition_order.length) ? _ctEntry.tradition_order : DEFAULT_ORDER;
    var avail = order.filter(function(k){
      var t = _ctEntry.traditions[k];
      if(!t) return false;
      var txt = (typeof t === 'string') ? t : (t.text || '');
      return txt && txt.trim().length > 0;
    });
    if(avail.length){
      var LABELS = {islamic:'Islamic', christian:'Christian', jewish:'Jewish', bahai:"Bahá'í"};
      var ctId = 'one-ct-' + (p.slug || Math.random().toString(36).slice(2,8));
      var tabsHtml = '<div class="one-ct-tabs" id="'+ctId+'" style="margin-top:4px">';
      tabsHtml += '<div class="one-ct-tabbar" style="display:flex;gap:6px;border-bottom:1px solid rgba(212,175,55,0.25);margin-bottom:10px;flex-wrap:wrap">';
      avail.forEach(function(k, i){
        var active = (i===0) ? ' one-ct-tab-active' : '';
        tabsHtml += '<button class="one-ct-tab'+active+'" data-tab="'+k+'" style="background:none;border:none;color:'+(i===0?'#D4AF37':'#9aa3b2')+';font-family:Cinzel,serif;font-size:11px;letter-spacing:.08em;text-transform:uppercase;padding:8px 12px;cursor:pointer;border-bottom:2px solid '+(i===0?'#D4AF37':'transparent')+';margin-bottom:-1px">'+_e(LABELS[k]||k)+'</button>';
      });
      tabsHtml += '</div>';
      avail.forEach(function(k, i){
        var t = _ctEntry.traditions[k];
        var txt = (typeof t === 'string') ? t : (t.text || '');
        var srcs = (typeof t === 'object' && Array.isArray(t.sources)) ? t.sources : [];
        var disp = (i===0) ? 'block' : 'none';
        var paneHtml = '<div class="one-ct-pane" data-tab="'+k+'" style="display:'+disp+'">';
        paneHtml += '<div class="one-bio">'+window._linkifyQuranRefs(_e(txt).replace(/\n+/g,'<br>'))+'</div>';
        if(srcs.length){
          paneHtml += '<div class="one-ct-sources" style="margin-top:8px;font-size:11px;color:#6B7280;font-style:italic">Sources: '+srcs.map(_e).join(' · ')+'</div>';
        }
        paneHtml += '<div style="margin-top:6px;font-size:10px;color:#6B7280">AI-generated · independently verify</div>';
        paneHtml += '</div>';
        tabsHtml += paneHtml;
      });
      tabsHtml += '</div>';
      h += _sec('📜','Biography',0,tabsHtml,true);
    } else if(bio){
      var bioBody = '<div class="one-bio">'+window._linkifyQuranRefs(bio)+'</div>';
      h += _sec('📜','Biography',0,bioBody,true);
    }
  } else if(bio){
    var bioBody2 = '<div class="one-bio">'+window._linkifyQuranRefs(bio)+'</div>';
    if(Array.isArray(p.bio_sources) && p.bio_sources.length){
      bioBody2 += '<div style="margin-top:8px;font-size:11px;color:#6B7280">Sources: '+p.bio_sources.map(function(s){
        var t = _e((s && s.title) || (s && s.url) || '');
        return (s && s.url) ? '<a href="'+_e(s.url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">'+t+'</a>' : t;
      }).join(' · ')+'</div>';
    } else if(_bf && p.bio_full_source){
      var srcLbl2 = _e(p.bio_full_source);
      if(p.bio_full_url){
        bioBody2 += '<a class="one-bio-cite" href="'+_e(p.bio_full_url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">'+srcLbl2+' ↗</a>';
      } else {
        bioBody2 += '<span class="one-bio-cite">'+srcLbl2+'</span>';
      }
    }
    if(p.bio_full_limited === true){
      bioBody2 += '<div style="margin-top:6px;font-size:11px;color:#6B7280">Sources limited — biography is as long as the sources allow.</div>';
    }
    if(p.bio_note && !p.bio_full){
      bioBody2 += '<div style="margin-top:6px;font-size:11px;color:#6B7280">'+_e(p.bio_note)+'</div>';
    }
    h+=_sec('📜','Biography',0,bioBody2,true);
  }

  // Quranic References — verified xref data wins; legacy strings only
  // render when no xref entries exist for this figure (Phase-1 prophets
  // have xref; companions still on legacy data until Phase 2).
  var _xrefs = (window.QURAN_XREF_BY_SLUG && window.QURAN_XREF_BY_SLUG[p.slug]) || null;
  if(_xrefs && _xrefs.length){
    var _chipStyle = 'display:inline-block;padding:2px 8px;margin:2px 3px;font-size:13px;line-height:1.5;background:rgba(212,175,55,.08);border:1px solid rgba(212,175,55,.4);border-radius:3px;color:#D4AF37;cursor:pointer;font-family:inherit';
    var _chips = _xrefs.map(function(r){
      return '<button class="quran-chip" data-surah="'+r.surah+'" data-vstart="'+r.verse_start+'" data-vend="'+r.verse_end+'" style="'+_chipStyle+'">'+_e(r.ref_text)+'</button>';
    }).join('');
    h += _sec('🕌','Quranic References',_xrefs.length,'<div style="line-height:1.9">'+_chips+'</div>',false);
  } else if(p.quranRef||p.quran_refs){
    var qh='';
    if(p.quranRef){
      var qr=p.quranRef;
      if(typeof qr==='object'&&qr.count!=null){
        qh+='<div class="one-quran-count">'+qr.count+'×</div>';
        qh+='<div class="one-quran-sub">mentioned in the Quran</div>';
        if(qr.firstVerse) qh+='<div class="one-quran-link">'+(typeof renderQuranRef==="function"?renderQuranRef(qr.firstVerse):_e(qr.firstVerse))+'</div>';
        if(qr.epithet) qh+='<div class="one-quran-epithet">'+_e(qr.epithet)+'</div>';
      } else if(p.type==='Prophet'){
        qh+='<div>'+(typeof renderQuranRef==="function"?renderQuranRef(String(qr)):_e(String(qr)))+'</div>';
      } else {
        qh+='<div>'+(typeof renderQuranRef==="function"?renderQuranRef(String(qr)):_e(String(qr)))+'</div>';
      }
    } else if(p.quran_refs){
      qh+='<div>'+(typeof renderQuranRef==="function"?renderQuranRef(p.quran_refs):_e(p.quran_refs))+'</div>';
    }
    qh = window._linkifyQuranRefs(qh);
    if(p.quranDetail) qh+='<div class="one-quran-detail">'+_e(p.quranDetail)+'</div>';
    h+=_sec('🕌','Quranic References',0,qh,false);
  }

  if(p.quotes&&p.quotes.length){
    var quotesH=p.quotes.map(function(q){ return '<div class="one-quote">'+_e(q)+'</div>'; }).join('');
    h+=_sec('💬','In Their Own Words',p.quotes.length,quotesH,false);
  }

  var teachers=(p.famous!=='Prophet Muhammad'&&p.teachers&&p.teachers.length)?p.teachers:[];
  var studentsOf=PEOPLE.filter(function(s){return s.teachers&&s.teachers.indexOf(p.famous)!==-1;});
  if(teachers.length||studentsOf.length){
    var tsH='';
    if(teachers.length){
      tsH+='<div class="one-sub-label">TEACHERS ('+teachers.length+')</div><div class="one-chip-wrap">';
      teachers.forEach(function(t){
        var tp=PEOPLE.find(function(pp){return pp.famous===t;});
        var tc=tp?_typeColor(tp):'#888';
        tsH+='<span class="one-link-chip" style="border-left-color:'+tc+'" onclick="window._oneClickName(\''+_safe(t)+'\')">⟵ '+_e(t)+'</span>';
      });
      tsH+='</div>';
    }
    if(studentsOf.length){
      tsH+='<div class="one-sub-label">STUDENTS ('+studentsOf.length+')</div><div class="one-chip-wrap">';
      studentsOf.forEach(function(s){
        var sc=_typeColor(s);
        tsH+='<span class="one-link-chip" style="border-left-color:'+sc+'" onclick="window._oneClickName(\''+_safe(s.famous)+'\')">▶ '+_e(s.famous)+'</span>';
      });
      tsH+='</div>';
    }
    tsH+='<div class="one-section-jump"><a href="#relations" onclick="event.preventDefault();if(typeof setView===\'function\')setView(\'relations\');setTimeout(function(){if(typeof relationsLocate===\'function\')relationsLocate(\''+_safe(p.famous)+'\');},300);return false;">View in RELATIONS →</a></div>';
    h+=_sec('🔗','Teachers & Students',teachers.length+studentsOf.length,tsH,false);
  }

  if(p.relations&&p.relations.length){
    var relH='<div class="one-chip-wrap">';
    p.relations.forEach(function(r){
      var inData=PEOPLE.find(function(pp){return pp.famous===r.person;});
      var relLabel='<span class="one-rel-type">'+_e(r.relation)+'</span> ';
      if(inData){
        var rc=_typeColor(inData);
        relH+='<span class="one-link-chip" style="border-left-color:'+rc+'" onclick="window._oneClickName(\''+_safe(r.person)+'\')">'+relLabel+_e(r.person)+'</span>';
      } else {
        relH+='<span class="one-link-chip noclick">'+relLabel+_e(r.person)+'</span>';
      }
    });
    relH+='</div>';
    h+=_sec('👥','Family Relations',p.relations.length,relH,false);
  }

  if(p.books&&p.books.length){
    var bkH='<div class="one-books-list">';
    p.books.forEach(function(b){
      bkH+='<div class="one-book"><span class="one-book-bullet" style="color:'+col+'">▸</span><div>';
      if(b.url) bkH+='<a href="'+_e(b.url)+'" target="_blank" rel="noopener" class="one-book-link">'+_e(b.title)+'</a>';
      else bkH+='<span>'+_e(b.title)+'</span>';
      if(b.magnum) bkH+=' <span class="one-magnum">✦ Magnum Opus</span>';
      if(b.note) bkH+='<div class="one-book-note">'+_e(b.note)+'</div>';
      bkH+='</div></div>';
    });
    bkH+='</div>';
    h+=_sec('📚','Works & Free Books',p.books.length,bkH,false);
  }

  var _catBooks=[];
  if(window._BOOKS_DATA&&window._BOOKS_DATA.books&&p.slug){
    var _cbAll=window._BOOKS_DATA.books, _cbSlug={}; _cbAll.forEach(function(b){ _cbSlug[b.id]=b.slug; });
    // another edition of a book already listed here is not listed twice (23 Dec 2026)
    _catBooks=_cbAll.filter(function(b){return b.slug===p.slug && !(b.edition_of && _cbSlug[b.edition_of]===p.slug);});
  }
  if(!window._BOOKS_DATA && p.slug && !_booksDataLoaded){
    _booksDataLoaded = true;
    fetch(dataUrl('data/islamic/books.json'))
      .then(function(r){ return r.json(); })
      .then(function(d){ window._BOOKS_DATA = d; })
      .catch(function(){});
    // Do NOT call _renderMain here — that would loop. The catalog row
    // simply stays empty until the next user-driven figure click, which
    // will re-enter _renderPerson and pick up window._BOOKS_DATA.
  }
  if(_catBooks.length){
    var cbH='<div class="one-catalog-list">';
    _catBooks.forEach(function(b){
      cbH+='<div class="one-catalog-row">';
      cbH+='<div class="one-catalog-title">'+_e(b.title)+'</div>';
      var cmeta=[];
      if(b.author_line) cmeta.push(b.author_line.split('\n').join(' · '));
      if(b.book_kind) cmeta.push(b.book_kind);
      if(b.date_text) cmeta.push(b.date_text);
      else if(b.year!=null) cmeta.push(b.year<0?Math.abs(b.year)+' BCE':b.year+' CE');
      else cmeta.push('Year not known');
      if(b.topics&&b.topics.length) cmeta.push(b.topics.slice(0,3).join(' · '));
      if(cmeta.length) cbH+='<div class="one-catalog-meta">'+_e(cmeta.join(' — '))+'</div>';
      if(b.url) cbH+='<a class="one-catalog-link" href="'+_e(b.url)+'" target="_blank" rel="noopener" onclick="event.stopPropagation()">READ ↗</a>';
      cbH+='</div>';
    });
    cbH+='</div>';
    cbH+='<div class="one-section-jump"><a href="#books" onclick="event.preventDefault();if(typeof setView===\'function\')setView(\'books\');return false;">View in BOOKS →</a></div>';
    h+=_sec('📖','Books in Catalog',_catBooks.length,cbH,false);
  }

  var events=(window.eventsData||[]).filter(function(ev){
    if(!ev.figures) return false;
    return ev.figures.some(function(f){
      if(typeof f==='string') return f===p.famous;
      return f.name===p.famous;
    });
  });
  if(events.length){
    var evH=events.map(function(ev){
      var role='';
      ev.figures.forEach(function(f){
        if(typeof f==='object'&&f.name===p.famous) role=f.role||'';
      });
      return '<div class="one-event">'+
        '<span class="one-ev-year">'+ev.year+'</span>'+
        '<span class="one-ev-cat">'+_e(ev.category||'')+'</span>'+
        '<span class="one-ev-title">'+_e(ev.title || (window._eventNameLookup && window._eventNameLookup[ev.id]) || ev.id || '')+'</span>'+
        (role?'<span class="one-ev-role">('+_e(role)+')</span>':'')+
        (ev.description?'<div class="one-ev-desc">'+_e(ev.description)+'</div>':'')+
      '</div>';
    }).join('');
    evH+='<div class="one-section-jump"><a href="#events" onclick="event.preventDefault();if(typeof setView===\'function\')setView(\'events\');return false;">View in EVENTS →</a></div>';
    h+=_sec('⏳','Historical Events',events.length,evH,false);
  }

  var _hasJourney=false;
  if(p.slug && window._journeyFigures && window._journeyFigures.has && window._journeyFigures.has(p.slug)) _hasJourney=true;
  // One-shot preload — do NOT call _renderMain on resolve. The caller is
  // already inside _renderPerson's render path; re-rendering would loop.
  // Subsequent figure clicks pick up the now-truthy _journeyFigures.
  if(!window._journeyFigures && p.slug && !_journeyFiguresLoaded){
    _journeyFiguresLoaded = true;
    if(typeof window._preloadJourneyIndex === 'function'){
      window._preloadJourneyIndex();
    }
  }
  if(_hasJourney){
    var jH='<div class="one-journey-card">';
    jH+='<div class="one-journey-text">This figure has a researched life journey with mapped locations and chronological events.</div>';
    jH+='<a class="one-journey-btn" href="#follow" onclick="event.preventDefault();if(typeof window._followShowFigure===\'function\')window._followShowFigure(\''+_safe(p.slug)+'\');return false;">▶ FOLLOW THEIR LIFE</a>';
    jH+='</div>';
    h+=_sec('🗺️','Life Journey',0,jH,false);
  }

  if(typeof window._getContemporaries==='function'){
    var contemp=window._getContemporaries(p);
    if(contemp.west.length||contemp.islamic.length||contemp.east.length){
      var cH='<div class="one-contemp-grid">';
      [{key:'west',label:'WEST'},{key:'islamic',label:'ISLAMIC WORLD'},{key:'east',label:'EAST'}].forEach(function(r){
        if(!contemp[r.key].length) return;
        cH+='<div class="one-contemp-col"><div class="one-contemp-label">'+r.label+'</div>';
        contemp[r.key].forEach(function(q){
          var qc=_typeColor(q);
          cH+='<span class="one-link-chip" style="border-left-color:'+qc+'" onclick="window._oneClickName(\''+_safe(q.famous)+'\')">'+_e(q.famous)+'</span>';
        });
        cH+='</div>';
      });
      cH+='</div>';
      h+=_sec('🌍','Contemporaries',0,cH,false);
    }
  }

  if(p.lat&&p.lng){
    var mH='';
    if(p.city) mH+='<div class="one-place">'+_e(p.city)+'</div>';
    mH+='<div class="one-place-coords">'+p.lat.toFixed(2)+', '+p.lng.toFixed(2)+'</div>';
    mH+='<iframe class="one-map-iframe" src="https://www.openstreetmap.org/export/embed.html?bbox='+
      (p.lng-2)+','+(p.lat-2)+','+(p.lng+2)+','+(p.lat+2)+
      '&layer=mapnik&marker='+p.lat+','+p.lng+'" loading="lazy"></iframe>';
    mH+='<div class="one-section-jump"><a href="#map" onclick="event.preventDefault();if(typeof setView===\'function\')setView(\'map\');return false;">View in MAP →</a></div>';
    h+=_sec('📍','Map & Place',0,mH,false);
  }

  // 1 Jan 2027: also read the Study mark ('S') from figure_badges.json, so this block
  // shows even when STUDY has not been opened yet.
  var _srSlug=(window._SR_SLUG_MAP&&window._SR_SLUG_MAP[p.famous])||((_oneStudyMarks&&(_oneStudyMarks[p.slug]||[]).indexOf('S')!==-1)?p.slug:null);
  if(_srSlug){
    var slug=_srSlug;
    var srH='<div class="one-study-cards">'+
      '<div class="one-study-card" onclick="_oneOpenStudy(\''+_e(slug)+'\',\'slides\');">📖 Slides</div>'+
      '<div class="one-study-card" onclick="_oneOpenStudy(\''+_e(slug)+'\',\'summary\');">📄 Summary</div>'+
      '<div class="one-study-card" onclick="_oneOpenStudy(\''+_e(slug)+'\',\'video\');">🎥 Video</div>'+
    '</div>';
    h+=_sec('📖','Study Room',0,srH,false);
  }

  var plH='<div class="one-links-row">';
  if(p.source&&/^https?:\/\//.test(p.source)){
    plH+='<a href="'+_e(p.source)+'" target="_blank" rel="noopener" class="one-ext-link">Wikipedia ↗</a>';
  }
  if(p.archive_org_url&&/^https?:\/\//.test(p.archive_org_url)){
    plH+='<a href="'+_e(p.archive_org_url)+'" target="_blank" rel="noopener" class="one-ext-link">Browse on Archive.org ↗</a>';
  }
  plH+='<a href="https://scholar.google.com/scholar?q='+encodeURIComponent(p.famous)+'" target="_blank" rel="noopener" class="one-ext-link">𝒮 Google Scholar</a>';
  plH+='<span class="one-ext-link" onclick="if(typeof window._gaGoTimeline===\'function\')window._gaGoTimeline(\''+_safe(p.famous)+'\');else if(typeof focusPersonInTimeline===\'function\')focusPersonInTimeline(\''+_safe(p.famous)+'\')">VIEW IN TIMELINE →</span>';
  plH+='</div>';
  h+=_sec('🔗','Public Links',0,plH,false);

  var vars=p.slug?GA_nameVariants.getAllForResolve(p.slug):null;
  var vH='';
  if(vars&&vars.length) vH+='<div class="one-variants">'+vars.join(' · ')+'</div>';
  vH+='<table class="one-facts"><tbody>';
  [['Slug',p.slug],['Type',p.type],['Tradition',p.tradition],
   ['Born (text)',p.dob_s],[p.end_lines?'End of life (text)':'Died (text)',p.dod_s],
   ['Language',p.lang],['Source',p.source],['Date Note',p.dateNote]
  ].forEach(function(f){
    if(f[1]) vH+='<tr><td class="one-fact-key">'+_e(f[0])+'</td><td>'+_e(String(f[1]))+'</td></tr>';
  });
  vH+='</tbody></table>';
  h+=_sec('🔤','Name Variants & Data',0,vH,false);

  h+='<div id="one-wikilinks"></div>';

  container.innerHTML=h;

  // Wire ALL quran-chip buttons inside the ONE profile to jump to START at
  // the referenced verse. Idempotent — _wired flag prevents double-binding.
  container.querySelectorAll('button.quran-chip').forEach(function(btn){
    if(btn.dataset._wired === '1') return;
    btn.dataset._wired = '1';
    btn.addEventListener('click', function(ev){
      ev.stopPropagation();
      ev.preventDefault();
      var surah = parseInt(btn.getAttribute('data-surah'), 10);
      var vstart = parseInt(btn.getAttribute('data-vstart'), 10);
      var vend = parseInt(btn.getAttribute('data-vend'), 10) || vstart;
      if(!surah || !vstart) return;
      if(typeof window.openStartAtVerse === 'function'){
        window.openStartAtVerse(surah, vstart, vend);
      }
    });
  });

  // Wire cross-tradition tabs (if present)
  var _ctRoot = container.querySelector('.one-ct-tabs');
  if(_ctRoot){
    _ctRoot.querySelectorAll('.one-ct-tab').forEach(function(btn){
      btn.addEventListener('click', function(){
        var tk = btn.getAttribute('data-tab');
        _ctRoot.querySelectorAll('.one-ct-tab').forEach(function(b){
          var on = b.getAttribute('data-tab') === tk;
          b.style.color = on ? '#D4AF37' : '#9aa3b2';
          b.style.borderBottomColor = on ? '#D4AF37' : 'transparent';
          b.classList.toggle('one-ct-tab-active', on);
        });
        _ctRoot.querySelectorAll('.one-ct-pane').forEach(function(pane){
          pane.style.display = (pane.getAttribute('data-tab') === tk) ? 'block' : 'none';
        });
      });
    });
  }

  // Suggest Correction button — role-gated via stubbed GoldArkAuth.isContributor()
  if (window.GoldArkAuth && typeof window.GoldArkAuth.isContributor === 'function'
      && window.GoldArkAuth.isContributor() && typeof window._gaOpenCorrectionModal === 'function') {
    var corrBtn = document.createElement('button');
    corrBtn.className = 'one-correction-btn';
    corrBtn.textContent = '✎ Suggest Correction';
    corrBtn.addEventListener('click', function(){
      window._gaOpenCorrectionModal({
        figureSlug: p.slug || '',
        figureName: p.famous || p.full || ''
      });
    });
    container.insertBefore(corrBtn, container.firstChild);
  }

  _ensureWikidata().then(function(wd){
    if(!wd||!p.slug) return;
    var entry=wd[p.slug];
    if(!entry) return;

    if(entry.image && !_WD_BLOCKED_TYPES[p.type] && !_WD_PORTRAIT_BLOCKED_SLUGS[p.slug]){
      var portraitDiv=container.querySelector('#one-portrait');
      if(portraitDiv){
        var img=document.createElement('img');
        img.className='one-wd-portrait';
        img.alt=p.famous;
        img.src=entry.image;
        img.onerror=function(){ this.style.display='none'; };
        portraitDiv.appendChild(img);
      }
    }

    if(entry.occupations&&entry.occupations.length){
      var occDiv=container.querySelector('#one-occupations');
      if(occDiv){
        var shown=entry.occupations.slice(0,5);
        shown.forEach(function(qid){
          var label=_WD_OCC_LABELS[qid]||null;
          if(!label) return;
          var chip=document.createElement('span');
          chip.className='one-wd-occ';
          chip.textContent=label;
          occDiv.appendChild(chip);
        });
      }
    }

    if(entry.wikipedia){
      var langs=[['en','EN'],['ar','AR'],['fa','FA'],['ur','UR'],['tr','TR']];
      var wlDiv=container.querySelector('#one-wikilinks');
      if(wlDiv){
        var any=false;
        langs.forEach(function(pair){
          var code=pair[0], lbl=pair[1];
          var article=entry.wikipedia[code];
          if(!article) return;
          any=true;
          var a=document.createElement('a');
          a.className='one-wd-wikilink';
          a.href='https://'+code+'.wikipedia.org/wiki/'+encodeURIComponent(article.replace(/ /g,'_'));
          a.target='_blank';
          a.rel='noopener';
          a.textContent=lbl;
          wlDiv.appendChild(a);
        });
        if(any){
          var label=document.createElement('span');
          label.className='one-wd-wikilink-label';
          label.textContent='Wikipedia:';
          wlDiv.insertBefore(label,wlDiv.firstChild);
        }
      }
    }
  });
}

function _sec(icon,title,count,bodyHtml,openByDefault){
  var badge=count?'<span class="one-sec-badge">'+count+'</span>':'';
  var cls=openByDefault?' open':'';
  return '<div class="one-section'+cls+'">'+
    '<div class="one-sec-header" onclick="this.parentElement.classList.toggle(\'open\')">'+
      '<span class="one-sec-icon">'+icon+'</span>'+
      '<span class="one-sec-title">'+_e(title)+'</span>'+
      badge+
      '<span class="one-sec-chev">▸</span>'+
    '</div>'+
    '<div class="one-sec-body">'+bodyHtml+'</div>'+
  '</div>';
}

function _centStr(c){
  if(c<=0) return '';
  if(c===1) return '1st';
  if(c===2) return '2nd';
  if(c===3) return '3rd';
  return c+'th';
}

window.openOneView=function(name){
  _selected=[name];
  _addMode=false;
};

window._oneToggleLetter=function(letter){
  document.querySelectorAll('.one-dd-panel.open').forEach(function(p){ p.classList.remove('open'); });
  if(_openLetter===letter){ _closeLetterDD(); return; }
  _closeLetterDD();
  _showLetterDD(letter);
};

window._oneFilterLetterDD=function(input){
  var q=(input.value||'').toLowerCase();
  var panel=input.closest('.one-letter-dd-panel');
  if(!panel) return;
  panel.querySelectorAll('.one-dd-name-row').forEach(function(r){
    r.style.display=r.dataset.name.toLowerCase().indexOf(q)!==-1?'':'none';
  });
};

window._oneSearchChanged=function(val){
  _oneSearch=(val||'').trim();
  _renderAlpha();
};

window._oneToggleDD=function(panelId){
  _closeLetterDD();
  var panel=document.getElementById(panelId);
  if(!panel) return;
  var wasOpen=panel.classList.contains('open');
  document.querySelectorAll('.one-dd-panel.open').forEach(function(p){p.classList.remove('open');});
  if(!wasOpen) panel.classList.add('open');
};

window._oneToggleEra=function(val){
  if(_oneEras.has(val)) _oneEras.delete(val); else _oneEras.add(val);
  _syncDD('oneEraPanel',_oneEras);
  _renderAlpha();
};
window._oneClearEras=function(){ _oneEras.clear(); _syncDD('oneEraPanel',_oneEras); _renderAlpha(); };

window._oneToggleCent=function(val){
  if(_oneCents.has(val)) _oneCents.delete(val); else _oneCents.add(val);
  _syncDDNum('oneCentPanel',_oneCents);
  _renderAlpha();
};
window._oneClearCents=function(){ _oneCents.clear(); _syncDDNum('oneCentPanel',_oneCents); _renderAlpha(); };

window._oneToggleCity=function(val){
  if(_oneCities.has(val)) _oneCities.delete(val); else _oneCities.add(val);
  _syncDD('oneCityPanel',_oneCities);
  _renderAlpha();
};
window._oneClearCities=function(){ _oneCities.clear(); _syncDD('oneCityPanel',_oneCities); _renderAlpha(); };

window._oneToggleType=function(val){
  if(_oneTypes.has(val)) _oneTypes.delete(val); else _oneTypes.add(val);
  _syncDD('oneTypePanel',_oneTypes);
  _renderAlpha();
};
window._oneClearTypes=function(){ _oneTypes.clear(); _syncDD('oneTypePanel',_oneTypes); _renderAlpha(); };

window._oneToggleTrad=function(val){
  if(_oneTrads.has(val)) _oneTrads.delete(val); else _oneTrads.add(val);
  _syncDD('oneTradPanel',_oneTrads);
  _renderAlpha();
};
window._oneClearTrads=function(){ _oneTrads.clear(); _syncDD('oneTradPanel',_oneTrads); _renderAlpha(); };

function _syncDD(panelId,filterSet){
  var panel=document.getElementById(panelId);
  if(!panel) return;
  panel.querySelectorAll('.one-dd-item:not(.one-dd-all)').forEach(function(item){
    var on=filterSet.has(item.dataset.val);
    item.classList.toggle('selected',on);
    item.querySelector('.one-dd-ck').textContent=on?'✓':'';
  });
  var allCk=panel.querySelector('.one-dd-all .one-dd-ck');
  if(allCk) allCk.textContent=filterSet.size===0?'✓':'';
  _syncFilterBtns();
}
function _syncDDNum(panelId,filterSet){
  var panel=document.getElementById(panelId);
  if(!panel) return;
  panel.querySelectorAll('.one-dd-item:not(.one-dd-all)').forEach(function(item){
    var on=filterSet.has(Number(item.dataset.val));
    item.classList.toggle('selected',on);
    item.querySelector('.one-dd-ck').textContent=on?'✓':'';
  });
  var allCk=panel.querySelector('.one-dd-all .one-dd-ck');
  if(allCk) allCk.textContent=filterSet.size===0?'✓':'';
  _syncFilterBtns();
}

window._oneToggleAdd=function(){ _addMode=!_addMode; _syncUI(); };
window._oneClearAll=function(){ _selected=[]; _addMode=false; _syncUI(); _renderMain(); };
window._oneGetSelected=function(){ return _selected.slice(); };

window._oneToggleFav=function(btn){
  if(!APP.Favorites) return;
  window.requireTester('save', function(){
    var name=btn.dataset.name;
    var nowFav=APP.Favorites.toggle(name);
    btn.textContent=nowFav?'★':'☆';
    btn.style.color=nowFav?'#D4AF37':'rgba(160,174,192,0.25)';
    if(typeof window._updateFavFilterBtn==='function') window._updateFavFilterBtn();
  });
};

function _oneInfoHtml(){
  return ''
    +'<p style="color:#ccc;font-size:var(--fs-3);line-height:1.6">A detailed profile for a single historical figure — lifespan, location, tradition, teachers, students, relations, books, events, and Quranic references for prophets. Compare up to 3 figures side by side.</p>'
    +'<p style="color:#999;font-size:var(--fs-3);font-style:normal;margin-top:16px">AI-generated · independently verify</p>';
}

  // ═══════════════════════════════════════════════════════════
  // ▲▲▲ END VERBATIM LIFTED CODE ▲▲▲
  // The bv-app trailing setView IIFE was dropped — sandbox shell
  // (setActiveTab) handles view switching. The pushState routing
  // inside _oneClickName was also dropped — sandbox shell owns
  // the URL hash and routes by tab name only.
  // ═══════════════════════════════════════════════════════════

  // Wire shell's Zone B controls — ONE spec:
  // { search:true, filters:[Figure select], actions:[], htw:true }
  function _wireZoneB(zoneBEl){
    var searchInp = document.getElementById('search');
    if(searchInp){
      searchInp.placeholder = 'Search figures…';
      searchInp.addEventListener('input', function(){
        _oneSearch = (searchInp.value || '').trim();
        _renderAlpha();
      });
    }
    if(!zoneBEl) return;
    var row2 = zoneBEl.querySelector('.zb-row2');
    if(!row2) return;
    var selects = row2.querySelectorAll('.zb-select');
    function _eraItems(){
      var s = new Set();
      (window.PEOPLE||[]).forEach(function(p){ if(p.dod){ var c = Math.floor((+p.dod-1)/100)+1; if(c<=7) s.add('Pre-Islamic'); else if(c<=11) s.add('Classical'); else if(c<=15) s.add('Medieval'); else s.add('Modern'); }});
      return Array.from(s);
    }
    function _centItems(){
      var s = new Set();
      (window.PEOPLE||[]).forEach(function(p){ if(p.dod){ s.add(Math.floor((+p.dod-1)/100)+1); }});
      return Array.from(s).sort(function(a,b){return a-b;});
    }
    var FILTERS = [
      { label:'ERA',       items: _eraItems,                     set: _oneEras,   toggle: window._oneToggleEra,  fmt:function(v){return v;} },
      { label:'CENTURY',   items: _centItems,                    set: _oneCents,  toggle: window._oneToggleCent, fmt:function(v){return v+'th'; } },
      { label:'CITY',      items: _getUniqueCities,              set: _oneCities, toggle: window._oneToggleCity, fmt:function(v){return v;} },
      { label:'TYPE',      items: _getUniqueTypes,               set: _oneTypes,  toggle: window._oneToggleType, fmt:function(v){return v;} },
      { label:'TRADITION', items: _getUniqueTrads,               set: _oneTrads,  toggle: window._oneToggleTrad, fmt:function(v){return v;} }
    ];
    function _ensurePanel(spec, btn){
      var pid = 'one-shell-'+spec.label.toLowerCase()+'-panel';
      var p = document.getElementById(pid);
      if(!p){
        p = document.createElement('div');
        p.className = 'dd-panel';
        p.id = pid;
        p.style.position = 'fixed';
        p.style.display = 'none';
        document.body.appendChild(p);
      }
      function _build(){
        var items = spec.items() || [];
        var allOn = spec.set.size === 0;
        var html = '<div class="dd-item dd-all'+(allOn?' selected':'')+'" data-val="__all__"><div class="dd-checkbox">'+(allOn?'✓':'')+'</div><span>All</span></div>';
        items.forEach(function(v){
          var on = spec.set.has(v);
          html += '<div class="dd-item'+(on?' selected':'')+'" data-val="'+v+'"><div class="dd-checkbox">'+(on?'✓':'')+'</div><span>'+spec.fmt(v)+'</span></div>';
        });
        p.innerHTML = html;
        p.querySelectorAll('.dd-item').forEach(function(el){
          el.addEventListener('click', function(){
            var v = this.getAttribute('data-val');
            if(v === '__all__') spec.set.clear();
            else if(typeof spec.toggle === 'function') spec.toggle(isNaN(+v) ? v : +v);
            _build();
            _renderAlpha();
          });
        });
      }
      _build();
      btn.addEventListener('click', function(e){
        e.stopPropagation();
        var open = p.classList.toggle('open');
        if(open){
          var r = btn.getBoundingClientRect();
          p.style.top = (r.bottom+4)+'px';
          p.style.left = r.left+'px';
          p.style.zIndex = 10000;
          p.style.display = 'block';
        } else { p.style.display = 'none'; }
      });
      return p;
    }
    selects.forEach(function(b){
      var t = (b.textContent||'').trim().toUpperCase();
      var spec = FILTERS.find(function(f){ return f.label === t; });
      if(spec) _ensurePanel(spec, b);
    });
    document.addEventListener('click', function(e){
      document.querySelectorAll('.dd-panel[id^="one-shell-"]').forEach(function(p){
        if(p.classList.contains('open') && !p.contains(e.target)){
          var match = false;
          selects.forEach(function(s){ if(s.contains(e.target)) match = true; });
          if(!match){ p.classList.remove('open'); p.style.display='none'; }
        }
      });
    });
    var pills = row2.querySelectorAll('.zb-pill');
    pills.forEach(function(p){
      var t = (p.textContent||'').trim().toUpperCase();
      if(t.indexOf('COMPARE') !== -1 || t.indexOf('+') !== -1){
        p.addEventListener('click', function(){
          if(typeof window._oneToggleAdd === 'function') window._oneToggleAdd();
          p.classList.toggle('zb-active', _addMode);
        });
      }
    });
  }

  // Hash routing: #one/<famous-name> deep-links a figure on mount.
  function _hashFigure(){
    var h = (window.location.hash || '').replace(/^#/, '');
    if(h.toLowerCase().indexOf('one/') !== 0) return null;
    try { return decodeURIComponent(h.slice(4)); } catch(e){ return h.slice(4); }
  }

  // ═══════════════════════════════════════════════════════════
  // MOUNT / UNMOUNT
  // ═══════════════════════════════════════════════════════════
  var _mounted = false;

  var _oneTafsirByFig = null;       // {"<F-id>": [{tafsir, surah, verse}]}
  var _oneTafsirLoading = false;
  var _oneConceptsByFig = null;
  var _oneConceptsLoading = false;
  var _oneConceptCanon = null;
  function _ensureOneConceptsXref(){
    if(_oneConceptsByFig || _oneConceptsLoading) return;
    _oneConceptsLoading = true;
    Promise.all([
      fetch(dataUrl('data/islamic/concepts/concept_reverse_figures.json')).then(function(r){ return r.ok?r.json():null; }).catch(function(){return null;}),
      fetch(dataUrl('data/islamic/concepts/concept-canon.json')).then(function(r){ return r.ok?r.json():null; }).catch(function(){return null;})
    ]).then(function(res){
      _oneConceptsByFig = res[0] || {};
      _oneConceptCanon = res[1] || {};
      console.log('[ONE] concepts: loaded', Object.keys(_oneConceptsByFig).length, 'figures;', Object.keys(_oneConceptCanon).length, 'canon entries');
      _oneConceptsLoading = false;
      if(typeof _renderMain === 'function') _renderMain();
    });
  }
  function _ensureOneTafsirXref(){
    if(_oneTafsirByFig || _oneTafsirLoading) return;
    _oneTafsirLoading = true;
    fetch(dataUrl('data/islamic/xref/tafsir_xref_figures.json'))
      .then(function(r){ return r.ok ? r.json() : null; })
      .then(function(j){
        _oneTafsirByFig = j || {};
        console.log('[ONE] tafsir xref figures: loaded', Object.keys(_oneTafsirByFig).length);
        _oneTafsirLoading = false;
        if(typeof _renderMain === 'function') _renderMain();
      })
      .catch(function(e){ console.warn('[ONE] tafsir xref load failed', e); _oneTafsirLoading = false; });
  }

  function captureState(){
    var open = [];
    try {
      document.querySelectorAll('#one-main .one-col, #one-main').forEach(function(col, ci){
        col.querySelectorAll(':scope > .one-section.open, :scope .one-section.open').forEach(function(sec){
          var t = sec.querySelector('.one-sec-title');
          if(t) open.push(ci + ':' + t.textContent.trim());
        });
      });
    } catch(e){}
    return { selected: _selected.slice(), open: open };
  }
  function restoreState(s){
    if(!s || !s.selected || !s.selected.length || !window._navWhen) return;
    window._navWhen(function(){ return PEOPLE && PEOPLE.length && document.getElementById('one-main'); }, function(){
      if(_selected.join('|') !== s.selected.join('|')){
        _selected = s.selected.slice();
        _oneNavLast = _selected.join('|');
        _oneNavSnap = { selected: _selected.slice(), open: s.open || [] };
        _syncUI();
        _renderMain();
      }
      window._navWhen(function(){ return document.querySelector('#one-main .one-section'); }, function(){
        try {
          var cols = document.querySelectorAll('#one-main .one-col');
          var scope = cols.length ? cols : [document.getElementById('one-main')];
          (s.open || []).forEach(function(k){
            var ci = parseInt(k.split(':')[0], 10) || 0, title = k.slice(k.indexOf(':') + 1);
            var col = scope[ci] || scope[0]; if(!col) return;
            col.querySelectorAll('.one-section').forEach(function(sec){
              var t = sec.querySelector('.one-sec-title');
              if(t && t.textContent.trim() === title) sec.classList.add('open');
            });
          });
        } catch(e){}
      }, 6000);
    }, 8000);
  }

  // Opens STUDY on a scholar, then on slides / summary / video. Waits for the
  // STUDY list to be on screen: the view may still be loading.
  window._oneOpenStudy = function(slug, type){
    window.setView('studyroom');
    var t = 0;
    var iv = setInterval(function(){
      t++;
      var card = document.querySelector('#sr-left .sr-card[data-slug="'+slug+'"]');
      if(card && typeof window.selectStudyScholar === 'function'){
        clearInterval(iv);
        window.selectStudyScholar(slug);
        if(type && type !== 'slides') setTimeout(function(){ window.selectStudyTab(type); }, 100);
        return;
      }
      if(t > 100) clearInterval(iv);
    }, 80);
  };

  function mount(zoneCEl, zoneBEl){
    if(_mounted) return;
    _mounted = true;
    _oneNavLast = '';

    document.body.classList.add('on-mounted');
    _ensureOneTafsirXref();
    _ensureOneConceptsXref();
    zoneCEl.innerHTML = '<div id="one-view"></div>';

    var p1 = (window.PEOPLE && window.PEOPLE.length)
      ? Promise.resolve(window.PEOPLE)
      : fetch(dataUrl('data/islamic/core.json'))
          .then(function(r){ return r.ok ? r.json() : []; })
          .catch(function(){ return []; })
          .then(function(arr){ window.PEOPLE = arr || []; return arr; });
    var p2 = (window._NAME_VARIANTS)
      ? Promise.resolve(window._NAME_VARIANTS)
      : fetch(dataUrl('data/islamic/name_variants.json'))
          .then(function(r){ return r.ok ? r.json() : {}; })
          .catch(function(){ return {}; })
          .then(function(obj){ window._NAME_VARIANTS = obj || {}; return obj; });
    // Pull any details chunks already cached by TIMELINE/STUDY/etc.; otherwise
    // ONE's _ensureDetails stub resolves to identity (TIMELINE will rehydrate
    // when the user navigates there). We don't refetch here — keep mount cheap.

    var p3 = _oneStudyMarks
      ? Promise.resolve(_oneStudyMarks)
      : fetch(dataUrl('data/islamic/figure_badges.json'))
          .then(function(r){ return r.ok ? r.json() : null; })
          .catch(function(){ return null; })
          .then(function(obj){ _oneStudyMarks = obj; return obj; });

    Promise.all([p1, p2, p3]).then(function(){
      PEOPLE = window.PEOPLE || [];
      initOne();

      // Deep-link via hash, else default to first filtered figure (Adam if present).
      var deepName = _hashFigure();
      var target = null;
      if(deepName) target = PEOPLE.find(function(p){ return p.famous === deepName; });
      if(!target){
        var def = PEOPLE.find(function(p){ return p.famous === 'Adam'; });
        target = def || PEOPLE[0] || null;
      }
      if(target){
        _selected = [target.famous];
        _syncUI();
        _renderMain();
      }

      _wireZoneB(zoneBEl);

      _loadCrossTraditionBios().then(function(){
        if(typeof _renderMain === 'function') _renderMain();
      });
    });
  }

  function unmount(){
    if(!_mounted) return;
    _mounted = false;

    document.body.classList.remove('on-mounted');

    // Drop methodology overlay if open.
    var ov = document.getElementById('one-method-overlay'); if(ov) ov.remove();

    // Detach document-level click listener.
    if(window._oneOutsideClickBound && window._oneOutsideClickHandler){
      document.removeEventListener('click', window._oneOutsideClickHandler);
      window._oneOutsideClickBound = false;
      window._oneOutsideClickHandler = null;
    }

    // Reset transient state.
    _selected = [];
    _addMode = false;
    _openLetter = null;
    _inited = false;
    _journeyFiguresLoaded = false;
    _booksDataLoaded = false;
    _oneSearch = '';
    _oneTypes.clear(); _oneTrads.clear(); _oneEras.clear(); _oneCents.clear(); _oneCities.clear();

    var zb = document.getElementById('zoneB');
    var zc = document.getElementById('zoneC');
    if(zb) zb.innerHTML = '';
    if(zc) zc.innerHTML = '';
  }

  return { mount: mount, unmount: unmount, infoHtml: _oneInfoHtml, captureState: captureState, restoreState: restoreState };
})();

// Click handler for "Hadith Narrations" block — opens MONASTIC filtered by narrator
window._oneJumpToHadiths = function(name){
  if(!name) return;
  window._stPendingNarrator = name;
  var candidates = document.querySelectorAll(
    '#tabRow1 button, #tabRow1 a, #tabRow2 button, #tabRow2 a, [data-view="monastic"], .tab-monastic'
  );
  for(var i=0;i<candidates.length;i++){
    var el = candidates[i];
    var txt = (el.textContent||'').trim().toUpperCase();
    var dv = el.getAttribute('data-view')||'';
    if(txt === 'MONASTIC' || dv === 'monastic'){ el.click(); return; }
  }
  if(typeof setView==='function') setView('monastic');
};

window._oneShowTafsirs = function(slug){
  if(!slug || !window.OneView) return;
  var ppl = (typeof PEOPLE !== 'undefined' && PEOPLE.length) ? PEOPLE : (window.PEOPLE || []);
  slug = (window.OLD_SLUGS || {})[slug] || slug;
  var person = ppl.find(function(x){ return x.slug === slug; });
  var label = person ? (person.famous || slug) : slug;
  // Re-fetch (one.js IIFE-private cache may be inaccessible from here in some bundlings) —
  // safe + cheap because R2 caches at edge
  fetch(dataUrl('data/islamic/xref/tafsir_xref_figures.json'))
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(j){
      var entries = (j && j[slug]) ? j[slug] : [];
      if(!entries.length){ console.warn('[ONE] no tafsir entries for', slug); return; }
      window._stPendingPinnedTafsir = { entries: entries.slice(), label: label };
      var candidates = document.querySelectorAll('#tabRow1 button, #tabRow1 a, #tabRow2 button, #tabRow2 a, [data-view="explain"], .tab-explain');
      for(var i=0;i<candidates.length;i++){
        var el = candidates[i];
        var txt = (el.textContent||'').trim().toUpperCase();
        var dv = el.getAttribute('data-view')||'';
        if(txt === 'EXPLAIN' || dv === 'explain'){ el.click(); return; }
      }
      if(typeof setView==='function') setView('explain');
    })
    .catch(function(e){ console.warn('[ONE] tafsir fetch failed', e); });
};

window._oneShowConcepts = function(slug, famous){
  if(!slug) return;
  function _ocpEsc(s){ return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  Promise.all([
    fetch(dataUrl('data/islamic/concepts/concept_reverse_figures.json')).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;}),
    fetch(dataUrl('data/islamic/concepts/concept-canon.json')).then(function(r){return r.ok?r.json():null;}).catch(function(){return null;})
  ]).then(function(res){
    var byFig = res[0] || {};
    var canon = res[1] || {};
    var entries = byFig[slug] || [];
    if(!entries.length){ console.warn('[ONE] no concepts for', slug); return; }
    entries = entries.slice().sort(function(a,b){ return (b.count||b.score||0) - (a.count||a.score||0); });
    var old = document.getElementById('one-concepts-popup'); if(old) old.remove();
    var ov = document.createElement('div');
    ov.id = 'one-concepts-popup';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.78);z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px';
    var box = document.createElement('div');
    box.style.cssText = 'background:#1a1a2e;border:1px solid rgba(120,200,180,0.6);border-radius:8px;max-width:480px;width:92%;max-height:78vh;overflow-y:auto;padding:24px;position:relative;font-family:Lato,sans-serif;color:#E5E7EB;font-size:13px';
    var h = '<button id="ocp-close" style="position:absolute;top:10px;right:14px;background:none;border:none;color:#888;font-size:22px;cursor:pointer;line-height:1">×</button>';
    h += '<div style="font-family:Cinzel,serif;font-size:14px;letter-spacing:.08em;color:rgba(120,200,180,0.95);text-transform:uppercase;margin-bottom:6px">Linked Concepts</div>';
    h += '<div style="font-size:15px;color:#E5E7EB;margin-bottom:14px">' + _ocpEsc(famous || slug) + ' — ' + entries.length + ' concept' + (entries.length===1?'':'s') + '</div>';
    entries.forEach(function(c){
      var cid = c.concept_id || c.concept || c.id || '';
      if(!cid) return;
      var cMeta = canon[cid] || null;
      var label = cMeta ? (cMeta.name || cMeta.english_name || cMeta.display_name || cMeta.label || cid) : cid;
      var count = c.count != null ? c.count : (c.score != null ? c.score : 0);
      h += '<div class="ocp-row" data-cid="'+_ocpEsc(cid)+'" style="display:flex;align-items:center;gap:10px;padding:8px 10px;cursor:pointer;border-radius:3px;border-bottom:1px solid rgba(255,255,255,.04)">';
      h += '<span style="flex:1;color:#E5E7EB">' + _ocpEsc(label) + ' →</span>';
      h += '<span style="color:rgba(120,200,180,0.85);font-size:11px">' + count + '</span>';
      h += '</div>';
    });
    box.innerHTML = h;
    ov.appendChild(box);
    document.body.appendChild(ov);
    document.getElementById('ocp-close').addEventListener('click', function(){ ov.remove(); });
    ov.addEventListener('click', function(e){ if(e.target === ov) ov.remove(); });
    box.querySelectorAll('.ocp-row').forEach(function(row){
      row.addEventListener('mouseenter', function(){ row.style.background='rgba(120,200,180,0.08)'; });
      row.addEventListener('mouseleave', function(){ row.style.background=''; });
      row.addEventListener('click', function(){
        var cid = row.getAttribute('data-cid');
        if(!cid) return;
        ov.remove();
        if(typeof window._stConceptJump === 'function'){
          window._stConceptJump(cid);
        } else {
          var c2 = document.querySelectorAll('#tabRow1 button, #tabRow1 a, #tabRow2 button, #tabRow2 a, [data-view="think"], .tab-think');
          for(var i=0;i<c2.length;i++){
            var el=c2[i];
            var txt=(el.textContent||'').trim().toUpperCase();
            var dv=el.getAttribute('data-view')||'';
            if(txt==='THINK'||dv==='think'){ el.click(); break; }
          }
          var tries=0;
          var iv=setInterval(function(){
            tries++;
            if(typeof window.thinkSelectConceptBySlug === 'function'){
              try{ window.thinkSelectConceptBySlug(cid); }catch(e){}
              clearInterval(iv); return;
            }
            if(tries>50) clearInterval(iv);
          },80);
        }
      });
    });
  });
};
