(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PLACES = { fridge: 'Fridge', freezer: 'Freezer', pantry: 'Pantry', produce: 'Produce' };
  var PLACE_NOUN = { fridge: 'fridge', freezer: 'freezer', pantry: 'pantry', produce: 'fruit and veg drawer' };

  var cfg = window.KITCHEN_CONFIG || {};
  var sb = null;
  var items = [];
  var view = 'home';       // 'home' or a place: fridge / freezer / pantry
  var editing = null;      // item being edited, or null for a new one
  var draft = {};          // product info for a new item

  /* ---------- helpers ---------- */
  function show(id) { ['login', 'setup', 'main'].forEach(function (s) { $('#' + s).hidden = s !== id; }); }
  var toastTimer = 0;
  function toast(t) { var el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.hidden = true; }, 2600); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function isoIn(days) { var d = new Date(); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysLeft(s) {
    if (!s) return null;
    var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 864e5);
  }
  function expiryTag(s) {
    var n = daysLeft(s);
    if (n === null) return '';
    if (n < 0) return '<span class="tag bad">Expired</span>';
    if (n === 0) return '<span class="tag bad">Today</span>';
    if (n === 1) return '<span class="tag warn">Tomorrow</span>';
    if (n <= 3) return '<span class="tag warn">' + n + ' days</span>';
    var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return '<span class="tag">Use by ' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + '</span>';
  }
  function nsBadge(g) { g = String(g || '').toLowerCase(); return /^[a-e]$/.test(g) ? '<span class="ns ns-' + g + '" title="Nutri-Score ' + g.toUpperCase() + '">' + g.toUpperCase() + '</span>' : ''; }
  /* ---------- types of food ---------- */
  var CATS = [
    ['produce', 'Fruit & veg', '<path d="M12 8c-3-3-7-1-7 4s3 9 7 9 7-4 7-9-4-7-7-4z"/><path d="M12 8c0-2 1-4 3-5"/>'],
    ['protein', 'Meat & fish', '<path d="M3 12c3-5 10-6 14 0-4 6-11 5-14 0z"/><path d="M17 12l4-3v6z"/>'],
    ['dairy', 'Dairy & eggs', '<path d="M8 3h8v3l2 3v12H6V9l2-3z"/><path d="M6 9h12"/>'],
    ['meals', 'Ready meals', '<path d="M3 12h18a9 9 0 0 1-18 0z"/><path d="M8 8c0-2 2-2 2-4M14 8c0-2 2-2 2-4"/>'],
    ['pantry', 'Staples', '<path d="M8 3h8v3H8z"/><path d="M7 6h10a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z"/><path d="M6 11h12"/>'],
    ['sweets', 'Sweets & snacks', '<circle cx="12" cy="12" r="8"/><path d="M9 10h.01M14 9h.01M13 14h.01M9 15h.01"/>'],
    ['drinks', 'Drinks', '<path d="M7 4h10l-1.5 16a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1z"/><path d="M7.5 9h9"/>'],
    ['other', 'Other', '<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>']
  ];
  var CAT = {}; CATS.forEach(function (c) { CAT[c[0]] = { label: c[1], icon: c[2] }; });
  function plain(s) { return ' ' + String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim() + ' '; }
  var NAME_RULES = [
    ['pantry', /pate a pizza|pate brisee|pate feuilletee|pate sablee/],
    ['meals', /brandade|parmentier|lasagne|quiche|pizza|plat cuisine|hachis|sandwich|salade composee|soupe|veloute|taboule|nems|samoussa|tourte|croque|panes? de poulet|nugget|cordon bleu|gratin/],
    ['sweets', /chocolat|biscuit|gateau|bonbon|dessert|glace|chips|cookie|madeleine|confiture|nutella|cereale|brownie|compote|tarte/],
    ['drinks', / jus |^ eau | eau |soda|biere|vin |cafe|the |sirop|coca|limonade/],
    ['dairy', /lait|yaourt|yogourt|fromage|beurre|creme|oeuf|mozzarella|emmental|comte|chevre|feta|skyr|kefir|parmesan|raclette|camembert|brie|ricotta/],
    ['protein', /poulet|dinde|boeuf|porc|jambon|saucisse|lardon|steak|viande|saumon|thon|cabillaud|poisson|crevette|moule|colin|merlu|sardine|truite|escalope|merguez|canard|agneau|veau|tofu/],
    ['produce', /pomme|banane|tomate|salade|laitue|carotte|courgette|oignon| ail |poireau|citron|orange|fraise|avocat|concombre|poivron|champignon|epinard|brocoli|chou|haricots? verts?|legume|fruit|raisin|kiwi|mangue|poire|peche|abricot|melon|pasteque|ananas|patate|aubergine|radis|betterave|echalote|persil|basilic|coriandre|menthe|courge|potiron|mache|roquette|clementine|mandarine/],
    ['pantry', /pates|spaghetti|penne|riz|farine|sucre|sel |huile|conserve|sauce|houmous|hummus|semoule|couscous|lentille|pois chiche|haricot|pain|biscotte|vinaigre|epice|moutarde|mayonnaise|ketchup|miel|cafe|the|bouillon|quinoa|flocons|noix|amande/]
  ];
  function catFromName(name) {
    var n = plain(name);
    for (var i = 0; i < NAME_RULES.length; i++) if (NAME_RULES[i][1].test(n)) return NAME_RULES[i][0];
    return 'other';
  }
  var OFF_RULES = [
    ['meals', ['en:meals', 'en:prepared-meals', 'en:pizzas', 'en:sandwiches', 'en:quiches', 'en:soups', 'en:breaded-products']],
    ['sweets', ['en:sweet-snacks', 'en:chocolates', 'en:desserts', 'en:biscuits-and-cakes', 'en:confectioneries', 'en:salty-snacks', 'en:breakfast-cereals', 'en:sweet-spreads']],
    ['drinks', ['en:waters', 'en:sodas', 'en:juices', 'en:alcoholic-beverages', 'en:coffees', 'en:teas', 'en:plant-based-beverages']],
    ['dairy', ['en:dairies', 'en:eggs', 'en:cheeses', 'en:milks', 'en:yogurts', 'en:butters', 'en:creams', 'en:fermented-milk-products']],
    ['protein', ['en:meats', 'en:poultries', 'en:fishes', 'en:seafood', 'en:meat-based-products', 'en:fish-and-seafood', 'en:tofu']],
    ['produce', ['en:fresh-fruits', 'en:fresh-vegetables', 'en:fruits', 'en:vegetables', 'en:fresh-plant-based-foods', 'en:frozen-vegetables', 'en:frozen-fruits']],
    ['pantry', ['en:cereals-and-potatoes', 'en:pastas', 'en:rices', 'en:breads', 'en:legumes', 'en:canned-foods', 'en:condiments', 'en:sauces', 'en:spreads', 'en:groceries', 'en:doughs', 'en:flours', 'en:sugars', 'en:fats', 'en:spices']],
    ['drinks', ['en:beverages']]
  ];
  function catFromOFF(tags, name) {
    tags = tags || [];
    for (var i = 0; i < OFF_RULES.length; i++) for (var j = 0; j < OFF_RULES[i][1].length; j++) if (tags.indexOf(OFF_RULES[i][1][j]) !== -1) return OFF_RULES[i][0];
    return catFromName(name);
  }
  function catOf(it) { return CAT[it.category] ? it.category : catFromName(it.name); }
  function catIcon(key) { return '<span class="cat-icon cat-' + key + '"><svg viewBox="0 0 24 24">' + CAT[key].icon + '</svg></span>'; }
  function thumb(it) { return it.image_url ? '<img src="' + esc(it.image_url) + '" alt="" loading="lazy">' : catIcon(catOf(it)); }

  /* ---------- start ---------- */
  function configured() { return cfg.SUPABASE_URL && cfg.SUPABASE_URL.indexOf('http') === 0 && cfg.SUPABASE_ANON_KEY && cfg.SUPABASE_ANON_KEY.indexOf('PASTE') < 0; }
  async function start() {
    if (!configured() || !window.supabase) { show('setup'); return; }
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    window.kitchenSb = sb;
    var res = await sb.auth.getSession();
    if (res.data && res.data.session) enterApp(); else show('login');
    sb.auth.onAuthStateChange(function (ev, session) { if (ev === 'SIGNED_OUT') show('login'); });
  }

  $('#show-pw').addEventListener('change', function () { $('#password').type = this.checked ? 'text' : 'password'; });
  var HOUSEHOLD = 'michelle.valentes@gmail.com'; // the shared household account; people only type the password
  $('#login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    $('#login-error').textContent = '';
    var btn = e.submitter || $('#login-form button'); btn.disabled = true;
    var r = await sb.auth.signInWithPassword({ email: HOUSEHOLD, password: $('#password').value });
    btn.disabled = false;
    if (r.error) { $('#login-error').textContent = 'That password did not work. Check it and try again.'; return; }
    enterApp();
  });

  var channel = null;
  async function enterApp() {
    show('main');
    var h = location.hash.replace('#', ''); view = PLACES[h] ? h : 'home';
    await load();
    if (!channel) {
      channel = sb.channel('items-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, function () { load(); })
        .subscribe();
    }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && sb && !$('#main').hidden) load(); });

  // Give scanned items without a type their Open Food Facts type (once)
  var backfilling = false;
  async function backfill() {
    if (backfilling) return; backfilling = true;
    var todo = items.filter(function (it) { return !it.category; });
    for (var i = 0; i < todo.length; i++) {
      var it = todo[i], cat = '';
      if (it.barcode) {
        try {
          var r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(it.barcode) + '.json?fields=categories_tags');
          var j = await r.json();
          cat = catFromOFF(j && j.product && j.product.categories_tags, it.name);
        } catch (e) { cat = ''; }
      }
      if (!cat) cat = catFromName(it.name);
      it.category = cat;
      await sb.from('items').update({ category: cat }).eq('id', it.id);
    }
    backfilling = false;
    if (todo.length) render();
  }
  async function load() {
    var r = await sb.from('items').select('*');
    if (r.error) { toast('Could not load your kitchen. Check your connection.'); console.error(r.error); return; }
    items = r.data || [];
    render();
    backfill();
  }

  /* ---------- list ---------- */
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      var x = a.expiry || '9999-12-31', y = b.expiry || '9999-12-31';
      return x < y ? -1 : x > y ? 1 : String(a.name).localeCompare(String(b.name));
    });
  }
  function soonText(n) {
    if (n < -1) return 'Expired ' + (-n) + ' days ago';
    if (n === -1) return 'Expired yesterday';
    if (n === 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    return 'In ' + n + ' days';
  }
  var ART = {
    home: '<img src="mascot.png" alt="">',
    fridge: '<svg viewBox="0 0 56 56"><rect x="14" y="5" width="28" height="46" rx="8" fill="#E4F0F5" stroke="#6F94A8" stroke-width="2.5"/><path d="M14 23H42" stroke="#6F94A8" stroke-width="2.5"/><rect x="34" y="11" width="3" height="8" rx="1.5" fill="#6F94A8"/><rect x="34" y="29" width="3" height="10" rx="1.5" fill="#6F94A8"/><path d="M47 8l3-4M51 14l4-1" stroke="#D4673A" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>',
    freezer: '<svg viewBox="0 0 56 56"><rect x="7" y="12" width="42" height="32" rx="8" fill="#E4F0F5" stroke="#6F94A8" stroke-width="2.5"/><path d="M28 19v18M20 23l16 10M20 33l16-10" stroke="#6F94A8" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg>',
    produce: '<svg viewBox="0 0 56 56"><path d="M28 46V30" stroke="#6E8F3A" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M28 32C16 32 9 24 9 13c12 0 19 7 19 19z" fill="#8DB447" stroke="#5E7F2C" stroke-width="2.5" stroke-linejoin="round"/><path d="M28 36c0-10 6-17 19-17 0 11-7 17-19 17z" fill="#A5C85C" stroke="#5E7F2C" stroke-width="2.5" stroke-linejoin="round"/></svg>',
    pantry: '<svg viewBox="0 0 56 56"><rect x="9" y="20" width="24" height="30" rx="6" fill="#F2B84B" stroke="#C98A1E" stroke-width="2.5"/><rect x="11" y="13" width="20" height="9" rx="3" fill="#C98A1E"/><rect x="31" y="30" width="18" height="20" rx="5" fill="#E4694A" stroke="#B84A2E" stroke-width="2.5"/><rect x="33" y="24" width="14" height="8" rx="3" fill="#B84A2E"/><path d="M46 10l3-4M50 16l4-1" stroke="#D4673A" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>'
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function whenInfo(s) {
    var n = daysLeft(s);
    if (n === null) return { date: 'No date', none: true, pill: '', cls: '' };
    var p = s.split('-'), y = +p[0];
    var date = (+p[2]) + ' ' + MONTHS[+p[1] - 1] + (y !== new Date().getFullYear() ? ' ' + y : '');
    var text, cls;
    if (n < 0) { text = 'expired'; cls = 'bad'; }
    else if (n === 0) { text = 'today'; cls = 'bad'; }
    else if (n === 1) { text = 'tomorrow'; cls = 'warn'; }
    else if (n <= 30) { text = n + ' days'; cls = n <= 3 ? 'warn' : 'ok'; }
    else { var m = Math.round(n / 30); text = 'in ' + m + ' month' + (m === 1 ? '' : 's'); cls = 'ok'; }
    return { date: date, none: false, pill: '<span class="pill ' + cls + '">' + text + '</span>', cls: cls, text: text };
  }
  function itemRow(it) {
    var w = whenInfo(it.expiry);
    return '<li class="item"><button class="item-btn" data-edit="' + it.id + '">' +
      '<span class="thumb">' + thumb(it) + '</span>' +
      '<span class="item-main"><span class="item-name">' + esc(it.name) + '</span>' +
      '<span class="item-sub">× ' + (+it.quantity) + nsBadge(it.nutriscore) + '</span></span>' +
      '<span class="item-when"><span class="item-date' + (w.none ? ' none' : '') + '">' + w.date + '</span>' + w.pill + '</span>' +
      '<svg class="chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>' +
      '</button></li>';
  }
  function soonCount(list) { return list.filter(function (i) { var n = daysLeft(i.expiry); return n !== null && n <= 3; }).length; }
  function render() {
    window.kitchenItems = items.slice();
    var soon = sorted(items.filter(function (i) { var n = daysLeft(i.expiry); return n !== null && n <= 3; }));
    var summary = function (list, s) {
      if (!list.length) return 'Nothing here yet';
      return list.length + ' item' + (list.length === 1 ? '' : 's') + (s ? ', ' + s + ' to eat soon' : '');
    };

    // kitchen drawing
    Object.keys(PLACES).forEach(function (p) {
      var inPlace = items.filter(function (i) { return i.place === p; });
      var n = inPlace.length, s = soonCount(inPlace);
      $('#km-count-' + p).textContent = n;
      var badge = $('#km-badge-' + p);
      badge.style.display = s ? '' : 'none';
      badge.querySelector('text').textContent = s;
    });
    var sn = $('#soon-n'); sn.hidden = !soon.length; sn.textContent = soon.length;
    $('#soon-none').hidden = soon.length > 0;
    $('#soon-list').innerHTML = soon.map(function (it) {
      var w = whenInfo(it.expiry);
      return '<li><button class="soon-item" data-edit="' + it.id + '"><span class="thumb small">' + thumb(it) + '</span>' +
        '<span class="soon-name">' + esc(it.name) + '<span class="soon-place">' + (PLACES[it.place] || '') + '</span></span>' + w.pill + '</button></li>';
    }).join('');
    $('#empty').hidden = items.length > 0;

    // header + inside one place
    var home = view === 'home';
    $('#home').hidden = !home;
    $('#place-view').hidden = home;
    $('#back').hidden = home;
    document.body.dataset.view = view;
    if (home) {
      $('#page-title').textContent = "Patate's Kitchen";
      $('#head-art').innerHTML = ART.home;
      $('#summary').textContent = items.length ? summary(items, soon.length) : '';
      return;
    }
    var list = sorted(items.filter(function (i) { return i.place === view; }));
    $('#page-title').textContent = PLACES[view];
    $('#head-art').innerHTML = ART[view];
    $('#summary').textContent = summary(list, soonCount(list));
    var groups = {};
    list.forEach(function (it) { var c = catOf(it); (groups[c] = groups[c] || []).push(it); });
    $('#list').innerHTML = CATS.filter(function (c) { return groups[c[0]]; }).map(function (c) {
      return '<li class="group"><h3 class="group-title">' + catIcon(c[0]) + '<span>' + c[1] + '</span><span class="group-count">' + groups[c[0]].length + '</span></h3>' +
        '<ul class="group-list">' + groups[c[0]].map(itemRow).join('') + '</ul></li>';
    }).join('') || '<li class="empty-filter"><span class="art empty-art">' + ART[view] + '</span><p class="empty-title">Nothing here yet</p><p class="muted">Add food to keep track of what\'s in your ' + PLACE_NOUN[view] + '.</p></li>';
  }

  /* ---------- moving between the kitchen and a place ---------- */
  var cameFromHome = false;
  function go(place) {
    if (place && PLACES[place] && location.hash !== '#' + place) { cameFromHome = true; location.hash = place; }
  }
  function fromHash() {
    var h = location.hash.replace('#', '');
    view = PLACES[h] ? h : 'home';
    if (view === 'home') cameFromHome = false;
    window.scrollTo(0, 0);
    render();
  }
  window.addEventListener('hashchange', fromHash);
  $('#kitchen-map').addEventListener('click', function (e) { var g = e.target.closest('[data-place]'); if (g) go(g.dataset.place); });
  $('#kitchen-map').addEventListener('keydown', function (e) {
    var g = e.target.closest('[data-place]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); go(g.dataset.place); }
  });
  $('#back').addEventListener('click', function () {
    if (cameFromHome) { cameFromHome = false; history.back(); }
    else history.replaceState(null, '', location.pathname + location.search), fromHash();
  });

  function editFrom(e) {
    var b = e.target.closest('[data-edit]'); if (!b) return;
    var it = items.find(function (x) { return x.id === b.dataset.edit; }); if (it) openSheet(it);
  }
  function closeSoon() { $('#soon-sheet').hidden = true; }
  $('#soon-btn').addEventListener('click', function () { $('#soon-sheet').hidden = false; });
  $('#soon-close').addEventListener('click', closeSoon);
  $('#soon-sheet').addEventListener('click', function (e) { if (e.target.id === 'soon-sheet') closeSoon(); });
  $('#soon-list').addEventListener('click', function (e) {
    var b = e.target.closest('[data-edit]'); if (!b) return;
    var it = items.find(function (x) { return x.id === b.dataset.edit; });
    if (it) { closeSoon(); openSheet(it); }
  });
  $('#list').addEventListener('click', editFrom);


  /* ---------- ask Claude for a dish ---------- */
  function dishPrompt() {
    var order = ['fridge', 'freezer', 'pantry', 'produce'];
    var lines = [];
    order.forEach(function (p) {
      var list = sorted(items.filter(function (i) { return i.place === p; }));
      if (!list.length) return;
      lines.push((p === 'produce' ? 'Fruit and veg' : PLACES[p]) + ':');
      list.forEach(function (it) {
        var n = daysLeft(it.expiry), note = '';
        if (n !== null) note = n < 0 ? ' (expired)' : n <= 3 ? ' (use within ' + (n === 0 ? 'today' : n + ' day' + (n === 1 ? '' : 's')) + ')' : ' (use by ' + it.expiry + ')';
        lines.push('- ' + it.name + ' x' + (+it.quantity) + note);
      });
    });
    return "Suggest 3 dinner ideas for tonight using what I have in my kitchen. Use the items that expire soonest first, keep it simple, and tell me if I need to buy anything small.\n\n" +
      "Who is eating: one of us eats meat but no cheese; the other eats no meat but does eat fish and seafood. Please make dishes that work for both, or give an easy variation for each.\n" +
      "Appliances: oven, hob, air fryer, toaster, croque machine, hand mixer, microwave.\n\n" +
      "What I have:\n" + (lines.join('\n') || '(nothing yet)');
  }
  window.kitchenDishPrompt = dishPrompt;
  $('#ask-claude').addEventListener('click', function () {
    var text = dishPrompt();
    try { if (navigator.clipboard) navigator.clipboard.writeText(text).catch(function () {}); } catch (e) {}
    toast('Opening Claude… if the text is not there, paste it.');
    window.open('https://claude.ai/new?q=' + encodeURIComponent(text), '_blank');
  });

  /* ---------- scanner ---------- */
  $('#scan-close').addEventListener('click', closeScanner);
  $('#scan-type').addEventListener('click', function () {
    closeScanner();
    openSheet(null, { manualBarcode: true });
  });
  var stream = null, detector = null, loopTimer = null, scanning = false;
  var FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

  async function getDetector() {
    if (detector) return detector;
    // Native reader (Android Chrome, recent iPhones) if it knows food barcodes...
    try {
      if ('BarcodeDetector' in window) {
        var ok = await window.BarcodeDetector.getSupportedFormats();
        if (ok.indexOf('ean_13') !== -1) { detector = new window.BarcodeDetector({ formats: FORMATS }); return detector; }
      }
    } catch (e) {}
    // ...otherwise the ZXing engine (WebAssembly), which works everywhere.
    var mod = await import('https://cdn.jsdelivr.net/npm/barcode-detector@2.3.1/pure/+esm');
    detector = new mod.BarcodeDetector({ formats: FORMATS });
    return detector;
  }

  function validCode(c) {
    if (!/^\d{8}$|^\d{12,13}$/.test(c)) return false;
    if (c.length !== 13) return true; // the reader already checks short codes
    var d = c.split('').map(Number), check = d.pop(), sum = 0;
    d.reverse().forEach(function (n, i) { sum += n * (i % 2 === 0 ? 3 : 1); });
    return (10 - (sum % 10)) % 10 === check;
  }

  function setStatus(t) { $('#scan-status').textContent = t; }

  async function openScanner() {
    $('#scan-error').textContent = '';
    $('#scan-torch').hidden = true;
    $('#scanner').hidden = false;
    setStatus('Starting the camera…');
    var detP = getDetector().catch(function (e) { console.error(e); return null; });
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }
      });
    } catch (err) {
      console.error(err);
      setStatus('');
      $('#scan-error').textContent = (err && err.name === 'NotAllowedError')
        ? 'The camera is blocked. Allow camera access for this site in your phone settings, or use "Take a photo".'
        : 'The camera could not start. Use "Take a photo" or "Type it" instead.';
      return;
    }
    var video = $('#scan-video');
    video.srcObject = stream;
    try { await video.play(); } catch (e) {}
    var track = stream.getVideoTracks()[0];
    try {
      var caps = track.getCapabilities ? track.getCapabilities() : {};
      if (caps.focusMode && caps.focusMode.indexOf('continuous') !== -1) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
      if (caps.torch) $('#scan-torch').hidden = false;
    } catch (e) {}
    var det = await detP;
    if (!det) { setStatus(''); $('#scan-error').textContent = 'The barcode reader could not load. Check your internet and try again, or type the barcode.'; return; }
    setStatus('Hold the barcode inside the frame, about 15 cm away');
    scanning = true;
    loop(det, video);
  }

  async function loop(det, video) {
    if (!scanning) return;
    if (video.readyState >= 2 && video.videoWidth) {
      try {
        var found = await det.detect(video);
        var hit = found.map(function (b) { return b.rawValue; }).filter(validCode)[0];
        if (hit) { onCode(hit); return; }
      } catch (e) { console.warn(e); }
    }
    loopTimer = setTimeout(function () { loop(det, video); }, 120);
  }

  var torchOn = false;
  $('#scan-torch').addEventListener('click', async function () {
    if (!stream) return;
    torchOn = !torchOn;
    try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: torchOn }] }); } catch (e) { torchOn = false; }
  });

  $('#scan-photo').addEventListener('change', async function (e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setStatus('Reading the photo…'); $('#scan-error').textContent = '';
    try {
      var det = await getDetector();
      var img = await createImageBitmap(file);
      var found = await det.detect(img);
      var hit = found.map(function (b) { return b.rawValue; }).filter(validCode)[0];
      if (hit) { onCode(hit); return; }
      setStatus('');
      $('#scan-error').textContent = 'No barcode found in that photo. Try closer, sharp and well lit, or type the number.';
    } catch (err) {
      console.error(err);
      setStatus('');
      $('#scan-error').textContent = 'Could not read that photo. Try again or type the number.';
    }
  });

  async function closeScanner() {
    scanning = false;
    clearTimeout(loopTimer);
    $('#scanner').hidden = true;
    torchOn = false;
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    $('#scan-video').srcObject = null;
  }
  var busy = false;
  var fromScan = false;
  async function onCode(code) {
    if (busy) return; busy = true;
    fromScan = true;
    try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {}
    await closeScanner();
    await lookup(code);
    busy = false;
  }

  /* ---------- product lookup (Open Food Facts) ---------- */
  async function lookup(code) {
    var existing = items.find(function (x) { return x.barcode === code; });
    draft = { barcode: code };
    openSheet(null, { loading: true });
    try {
      var r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=product_name,product_name_fr,product_name_en,brands,image_front_small_url,image_front_url,nutriscore_grade,quantity,categories_tags&lc=fr');
      var j = await r.json();
      if (j && j.status === 1 && j.product) {
        var p = j.product;
        draft.name = p.product_name_fr || p.product_name || p.product_name_en || '';
        draft.brand = (p.brands || '').split(',')[0].trim();
        draft.image_url = p.image_front_small_url || p.image_front_url || '';
        draft.nutriscore = p.nutriscore_grade || '';
        draft.size = p.quantity || '';
        draft.category = catFromOFF(p.categories_tags, draft.name);
        fillProduct(existing ? 'You already have this in the kitchen. Adding it again adds to the same item.' : '');
      } else {
        fillProduct('This product is not in the Open Food Facts database yet. Type its name below.');
      }
    } catch (e) {
      console.error(e);
      fillProduct('Could not look the product up. Check your connection, or type its name below.');
    }
  }

  /* ---------- product sheet ---------- */
  $('#f-cat').innerHTML = CATS.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + '</option>'; }).join('');
  var catTouched = false;
  $('#f-cat').addEventListener('change', function () { catTouched = true; });
  $('#f-name').addEventListener('input', function () { if (!catTouched && !editing) $('#f-cat').value = catFromName($('#f-name').value); });
  function openSheet(it, opts) {
    opts = opts || {};
    editing = it || null;
    catTouched = false;
    if (it) { draft = { barcode: it.barcode, name: it.name, brand: it.brand, image_url: it.image_url, nutriscore: it.nutriscore, category: catOf(it) }; fromScan = false; }
    else if (!opts.loading) { draft = {}; if (!opts.keepScan) fromScan = false; }
    $('#f-cat').value = it ? catOf(it) : 'other';
    $('#save-next').hidden = !!it || !fromScan;
    $('#photo-btn').hidden = !!opts.loading || (!!draft.barcode && !!draft.image_url);
    $('#photo-btn').textContent = draft.image_url ? 'Change photo' : 'Add photo';
    $('#sheet').hidden = false;
    $('#save').textContent = it ? 'Save' : 'Add to kitchen';
    $('#delete').hidden = !it;
    $('#f-qty').value = it ? +it.quantity : 1;
    $('#f-place').value = it ? it.place : (PLACES[view] ? view : 'fridge');
    $('#f-expiry').value = it && it.expiry ? it.expiry : '';
    if (opts.loading) {
      $('#p-title').textContent = 'Looking it up…'; $('#p-brand').textContent = 'Barcode ' + draft.barcode;
      $('#p-img').innerHTML = ''; $('#p-tags').innerHTML = ''; $('#p-status').textContent = ''; $('#f-name').value = '';
      return;
    }
    if (opts.manualBarcode) {
      $('#p-status').innerHTML = 'Type the barcode numbers: <input id="f-code" inputmode="numeric" pattern="[0-9]*" style="margin-top:8px"> <button type="button" class="btn" id="f-code-go" style="margin-top:8px">Look up</button>';
      $('#p-title').textContent = 'New product'; $('#p-brand').textContent = ''; $('#p-img').innerHTML = ''; $('#p-tags').innerHTML = ''; $('#f-name').value = '';
      setTimeout(function () { var c = $('#f-code'); if (c) c.focus(); }, 50);
      return;
    }
    fillProduct('');
    if (!it) setTimeout(function () { $('#f-name').focus(); }, 50);
  }
  function fillProduct(status) {
    $('#p-title').textContent = draft.name || (editing ? editing.name : 'New product');
    $('#p-brand').textContent = [draft.brand, draft.size].filter(Boolean).join(' · ');
    $('#p-img').innerHTML = draft.image_url ? '<img src="' + esc(draft.image_url) + '" alt="">' : '';
    $('#p-tags').innerHTML = nsBadge(draft.nutriscore);
    $('#p-status').textContent = status || '';
    $('#f-name').value = draft.name || '';
    $('#f-cat').value = draft.category || (draft.name ? catFromName(draft.name) : (editing ? catOf(editing) : 'other'));
    $('#photo-btn').hidden = !!draft.barcode && !!draft.image_url;
    $('#photo-btn').textContent = draft.image_url ? 'Change photo' : 'Add photo';
  }
  function closeSheet() { $('#sheet').hidden = true; editing = null; fromScan = false; }
  $('#sheet-close').addEventListener('click', closeSheet);
  $('#sheet').addEventListener('click', function (e) {
    if (e.target === $('#sheet')) closeSheet();
    var c = e.target.closest('#f-code-go');
    if (c) { var v = ($('#f-code').value || '').replace(/\D/g, ''); if (v.length >= 8) lookup(v); else toast('A barcode has 8 to 13 numbers.'); }
    var s = e.target.closest('[data-step]');
    if (s) { var q = Math.max(1, (+$('#f-qty').value || 0) + (+s.dataset.step)); $('#f-qty').value = q; }
    var d = e.target.closest('[data-days]');
    if (d) $('#f-expiry').value = d.dataset.days === '' ? '' : isoIn(+d.dataset.days);
  });
  /* ---------- one Add button ---------- */
  function openChoice() {
    $('#choice-place').textContent = view === 'home' ? 'the kitchen' : 'the ' + PLACE_NOUN[view];
    $('#add-choice').hidden = false;
  }
  function closeChoice() { $('#add-choice').hidden = true; }
  $('#add').addEventListener('click', openChoice);
  $('#choice-cancel').addEventListener('click', closeChoice);
  $('#add-choice').addEventListener('click', function (e) { if (e.target.id === 'add-choice') closeChoice(); });
  $('#choose-scan').addEventListener('click', function () { closeChoice(); openScanner(); });
  $('#choose-type').addEventListener('click', function () { closeChoice(); openSheet(null); });

  /* ---------- photo for typed items ---------- */
  function shrinkPhoto(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var max = 360, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  }
  $('#photo-input').addEventListener('change', async function (e) {
    var f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      draft.image_url = await shrinkPhoto(f);
      $('#p-img').innerHTML = '<img src="' + draft.image_url + '" alt="">';
      $('#photo-btn').textContent = 'Change photo';
    } catch (err) { toast('Could not use that photo.'); }
  });

  var scanNext = false;
  $('#save-next').addEventListener('click', function () {
    if (!$('#item-form').reportValidity()) return;
    scanNext = true; $('#item-form').requestSubmit();
  });
  $('#item-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var name = $('#f-name').value.trim(); if (!name) { scanNext = false; return; }
    var row = {
      name: name, quantity: Math.max(0, +$('#f-qty').value || 1), place: $('#f-place').value, expiry: $('#f-expiry').value || null,
      barcode: draft.barcode || null, brand: draft.brand || null, image_url: draft.image_url || null, nutriscore: draft.nutriscore || null,
      category: $('#f-cat').value || catFromName(name)
    };
    $('#save').disabled = true;
    var r;
    if (editing) r = await sb.from('items').update(row).eq('id', editing.id);
    else {
      var same = row.barcode && items.find(function (x) { return x.barcode === row.barcode && x.place === row.place && (x.expiry || null) === row.expiry; });
      if (same) r = await sb.from('items').update({ quantity: (+same.quantity) + row.quantity }).eq('id', same.id);
      else r = await sb.from('items').insert(row);
    }
    $('#save').disabled = false;
    var again = scanNext; scanNext = false;
    if (r.error) { console.error(r.error); toast('Could not save. Check your connection.'); return; }
    toast(editing ? 'Saved' : 'Added ' + name);
    closeSheet(); load();
    if (again) openScanner();
  });
  $('#delete').addEventListener('click', async function () {
    if (!editing) return;
    var id = editing.id, name = editing.name;
    var r = await sb.from('items').delete().eq('id', id);
    if (r.error) { toast('Could not remove it.'); return; }
    toast(name + ' removed'); closeSheet(); load();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!$('#scanner').hidden) closeScanner(); else if (!$('#sheet').hidden) closeSheet(); else if (!$('#soon-sheet').hidden) closeSoon(); else if (!$('#add-choice').hidden) closeChoice(); } });

  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(function () {}); }
  start();
})();
