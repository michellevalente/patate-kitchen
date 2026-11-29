(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var PLACES = { fridge: 'Fridge', freezer: 'Freezer', pantry: 'Pantry' };

  var cfg = window.KITCHEN_CONFIG || {};
  var sb = null;
  var items = [];
  var filter = 'all';
  var editing = null;      // item being edited, or null for a new one
  var draft = {};          // product info for a new item
  var scanner = null;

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
    return '<span class="tag ok">' + d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + '</span>';
  }
  function nsBadge(g) { g = String(g || '').toLowerCase(); return /^[a-e]$/.test(g) ? '<span class="ns ns-' + g + '" title="Nutri-Score ' + g.toUpperCase() + '">' + g.toUpperCase() + '</span>' : ''; }
  function thumb(it) { return it.image_url ? '<img src="' + esc(it.image_url) + '" alt="" loading="lazy">' : '<span>' + esc((it.name || '?').charAt(0).toUpperCase()) + '</span>'; }

  /* ---------- start ---------- */
  function configured() { return cfg.SUPABASE_URL && cfg.SUPABASE_URL.indexOf('http') === 0 && cfg.SUPABASE_ANON_KEY && cfg.SUPABASE_ANON_KEY.indexOf('PASTE') < 0; }
  async function start() {
    if (!configured() || !window.supabase) { show('setup'); return; }
    sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    var res = await sb.auth.getSession();
    if (res.data && res.data.session) enterApp(); else show('login');
    sb.auth.onAuthStateChange(function (ev, session) { if (ev === 'SIGNED_OUT') show('login'); });
  }

  $('#login-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    $('#login-error').textContent = '';
    var btn = e.submitter || $('#login-form button'); btn.disabled = true;
    var r = await sb.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
    btn.disabled = false;
    if (r.error) { $('#login-error').textContent = 'That email and password did not work. Check them and try again.'; return; }
    enterApp();
  });
  $('#signout').addEventListener('click', async function () { await sb.auth.signOut(); });

  var channel = null;
  async function enterApp() {
    show('main');
    await load();
    if (!channel) {
      channel = sb.channel('items-changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'items' }, function () { load(); })
        .subscribe();
    }
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && sb && !$('#main').hidden) load(); });

  async function load() {
    var r = await sb.from('items').select('*');
    if (r.error) { toast('Could not load your kitchen. Check your connection.'); console.error(r.error); return; }
    items = r.data || [];
    render();
  }

  /* ---------- list ---------- */
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      var x = a.expiry || '9999-12-31', y = b.expiry || '9999-12-31';
      return x < y ? -1 : x > y ? 1 : String(a.name).localeCompare(String(b.name));
    });
  }
  function render() {
    var counts = { all: items.length, fridge: 0, freezer: 0, pantry: 0 };
    items.forEach(function (i) { if (counts[i.place] != null) counts[i.place]++; });
    $('#filters').innerHTML = [['all', 'All']].concat(Object.keys(PLACES).map(function (k) { return [k, PLACES[k]]; }))
      .map(function (p) { return '<button data-filter="' + p[0] + '" aria-pressed="' + (filter === p[0]) + '">' + p[1] + ' ' + counts[p[0]] + '</button>'; }).join('');
    var soon = items.filter(function (i) { var n = daysLeft(i.expiry); return n !== null && n <= 3; }).length;
    $('#summary').textContent = items.length ? items.length + ' item' + (items.length === 1 ? '' : 's') + (soon ? ' · ' + soon + ' to eat soon' : '') : '';
    var list = sorted(filter === 'all' ? items : items.filter(function (i) { return i.place === filter; }));
    $('#empty').hidden = items.length > 0;
    $('#list').innerHTML = list.map(function (it) {
      return '<li class="item">' +
        '<div class="thumb">' + thumb(it) + '</div>' +
        '<button class="item-main" data-edit="' + it.id + '"><span class="item-name">' + esc(it.name) + '</span>' +
        '<span class="item-meta">' + expiryTag(it.expiry) + nsBadge(it.nutriscore) + (filter === 'all' ? '<span class="tag">' + (PLACES[it.place] || '') + '</span>' : '') + '</span></button>' +
        '<div class="stepper"><button data-dec="' + it.id + '" aria-label="One less ' + esc(it.name) + '">−</button><span>' + (+it.quantity) + '</span><button data-inc="' + it.id + '" aria-label="One more ' + esc(it.name) + '">+</button></div>' +
        '</li>';
    }).join('');
  }
  $('#filters').addEventListener('click', function (e) { var b = e.target.closest('[data-filter]'); if (!b) return; filter = b.dataset.filter; render(); });
  $('#list').addEventListener('click', async function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var id = b.dataset.inc || b.dataset.dec || b.dataset.edit;
    var it = items.find(function (x) { return x.id === id; }); if (!it) return;
    if (b.dataset.edit) { openSheet(it); return; }
    var q = Math.max(0, (+it.quantity) + (b.dataset.inc ? 1 : -1));
    if (q === 0) {
      items = items.filter(function (x) { return x.id !== id; }); render();
      var d = await sb.from('items').delete().eq('id', id);
      if (d.error) { toast('Could not remove it.'); load(); } else toast(it.name + ' finished');
      return;
    }
    it.quantity = q; render();
    var u = await sb.from('items').update({ quantity: q }).eq('id', id);
    if (u.error) { toast('Could not save.'); load(); }
  });

  /* ---------- scanner ---------- */
  $('#scan').addEventListener('click', openScanner);
  $('#scan-close').addEventListener('click', closeScanner);
  $('#scan-type').addEventListener('click', function () {
    closeScanner();
    openSheet(null, { manualBarcode: true });
  });
  async function openScanner() {
    $('#scan-error').textContent = '';
    $('#scanner').hidden = false;
    try {
      var F = window.Html5QrcodeSupportedFormats;
      scanner = new window.Html5Qrcode('reader', { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E], verbose: false, useBarCodeDetectorIfSupported: true });
      await scanner.start({ facingMode: 'environment' },
        { fps: 12, qrbox: function (w, h) { var bw = Math.min(w * 0.85, 360); return { width: bw, height: Math.round(bw * 0.5) }; } },
        onCode, function () {});
    } catch (err) {
      console.error(err);
      $('#scan-error').textContent = 'The camera could not start. Allow camera access for this app in your phone settings, or type the barcode instead.';
    }
  }
  async function closeScanner() {
    $('#scanner').hidden = true;
    if (scanner) { try { if (scanner.isScanning) await scanner.stop(); scanner.clear(); } catch (e) {} scanner = null; }
  }
  var busy = false;
  async function onCode(code) {
    if (busy) return; busy = true;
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
      var r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=product_name,product_name_fr,product_name_en,brands,image_front_small_url,image_front_url,nutriscore_grade,quantity&lc=fr');
      var j = await r.json();
      if (j && j.status === 1 && j.product) {
        var p = j.product;
        draft.name = p.product_name_fr || p.product_name || p.product_name_en || '';
        draft.brand = (p.brands || '').split(',')[0].trim();
        draft.image_url = p.image_front_small_url || p.image_front_url || '';
        draft.nutriscore = p.nutriscore_grade || '';
        draft.size = p.quantity || '';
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
  function openSheet(it, opts) {
    opts = opts || {};
    editing = it || null;
    if (it) draft = { barcode: it.barcode, name: it.name, brand: it.brand, image_url: it.image_url, nutriscore: it.nutriscore };
    else if (!opts.loading) draft = {};
    $('#sheet').hidden = false;
    $('#save').textContent = it ? 'Save' : 'Add to kitchen';
    $('#delete').hidden = !it;
    $('#f-qty').value = it ? +it.quantity : 1;
    $('#f-place').value = it ? it.place : 'fridge';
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
  }
  function closeSheet() { $('#sheet').hidden = true; editing = null; }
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
  $('#add-manual').addEventListener('click', function () { openSheet(null); });

  $('#item-form').addEventListener('submit', async function (e) {
    e.preventDefault();
    var name = $('#f-name').value.trim(); if (!name) return;
    var row = {
      name: name, quantity: Math.max(0, +$('#f-qty').value || 1), place: $('#f-place').value, expiry: $('#f-expiry').value || null,
      barcode: draft.barcode || null, brand: draft.brand || null, image_url: draft.image_url || null, nutriscore: draft.nutriscore || null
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
    if (r.error) { console.error(r.error); toast('Could not save. Check your connection.'); return; }
    toast(editing ? 'Saved' : 'Added ' + name);
    closeSheet(); load();
  });
  $('#delete').addEventListener('click', async function () {
    if (!editing) return;
    var id = editing.id, name = editing.name;
    var r = await sb.from('items').delete().eq('id', id);
    if (r.error) { toast('Could not remove it.'); return; }
    toast(name + ' removed'); closeSheet(); load();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { if (!$('#scanner').hidden) closeScanner(); else if (!$('#sheet').hidden) closeSheet(); } });

  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('sw.js').catch(function () {}); }
  start();
})();
