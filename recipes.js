/* Recipes tab: real recipes (Spoonacular) matched against what is in the kitchen.
   Food that expires soon counts most. No meat (Michelle); cheese is flagged (Antoine). */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var PER_LEVEL = 2;

  /* ---------- words ---------- */
  function norm(s) {
    return ' ' + String(s || '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae')
      .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }
  function hasWord(n, kw) {
    // n is normalised with surrounding spaces; allow simple plurals
    var k = kw.trim();
    return n.indexOf(' ' + k + ' ') !== -1 || n.indexOf(' ' + k + 's ') !== -1 || n.indexOf(' ' + k + 'es ') !== -1 || n.indexOf(' ' + k + 'x ') !== -1;
  }
  function any(n, list) { for (var i = 0; i < list.length; i++) if (hasWord(n, list[i])) return true; return false; }
  function contains(n, list) { for (var i = 0; i < list.length; i++) if (n.indexOf(list[i]) !== -1) return true; return false; }

  // Always in the cupboard: never counted as missing.
  var STAPLES = ['salt', 'sea salt', 'kosher salt', 'coarse salt', 'table salt', 'pepper', 'black pepper', 'ground black pepper', 'white pepper',
    'water', 'warm water', 'cold water', 'boiling water', 'hot water', 'ice water',
    'oil', 'olive oil', 'extra virgin olive oil', 'vegetable oil', 'sunflower oil', 'rapeseed oil', 'canola oil', 'cooking oil',
    'sugar', 'caster sugar', 'granulated sugar', 'white sugar', 'brown sugar',
    'flour', 'plain flour', 'all purpose flour', 'all-purpose flour'];
  var STAPLE_SET = {}; STAPLES.forEach(function (s) { STAPLE_SET[norm(s)] = 1; });

  // Spices and small condiments: probably in the cupboard, shown as "check".
  var SPICES = ['paprika', 'smoked paprika', 'cumin', 'ground cumin', 'cumin seeds', 'turmeric', 'ground turmeric', 'cinnamon', 'ground cinnamon', 'cinnamon stick',
    'nutmeg', 'oregano', 'dried oregano', 'bay leaf', 'bay leaves', 'chilli powder', 'chili powder', 'hot chilli powder', 'red chilli powder', 'curry powder',
    'garam masala', 'cayenne pepper', 'ground coriander', 'coriander seeds', 'allspice', 'ground allspice', 'saffron', 'chilli flakes', 'red chilli flakes',
    'red pepper flakes', 'dried mint', 'baking powder', 'baking soda', 'bicarbonate of soda', 'yeast', 'instant yeast', 'dried yeast', 'cornstarch', 'corn flour', 'cornflour',
    'vanilla', 'vanilla extract', 'vinegar', 'white wine vinegar', 'red wine vinegar', 'balsamic vinegar', 'cider vinegar', 'apple cider vinegar', 'white vinegar',
    'sherry vinegar', 'rice vinegar', 'malt vinegar', 'garlic powder', 'onion powder', 'mustard seeds', 'caraway seed', 'fennel seeds', 'star anise', 'cardamom',
    'ground ginger', 'cloves', 'dried thyme', 'mixed herbs', 'herbes de provence', 'italian seasoning', 'all-purpose seasoning', 'seasoning', 'cajun',
    'garlic', 'garlic clove', 'garlic cloves', 'minced garlic', 'sesame seed', 'sesame seeds', 'poppy seeds', 'ras el hanout', 'sumac', 'stock cube', 'worcestershire sauce', 'hotsauce', 'tabasco sauce', 'tobasco sauce'];
  var SPICE_SET = {}; SPICES.forEach(function (s) { SPICE_SET[norm(s)] = 1; });

  // [label, English words (recipes), French words (your products), words that cancel the match]
  var CONCEPTS = [
    ['eggs', ['egg', 'egg yolk', 'egg white'], ['oeuf'], ['plant', 'roll', 'noodle']],
    ['milk', ['milk', 'whole milk', 'semi skimmed milk'], ['lait'], ['coconut', 'coco', 'almond', 'amande', 'soy', 'soja', 'oat', 'avoine', 'evaporated', 'condensed', 'concentre', 'chocolat', 'riz ', 'buttermilk']],
    ['butter', ['butter', 'unsalted butter', 'melted butter', 'salted butter'], ['beurre'], ['peanut', 'cacahuete', 'beans', 'nut butter']],
    ['cream', ['cream', 'double cream', 'heavy cream', 'single cream', 'whipping cream', 'sour cream', 'creme fraiche'], ['creme fraiche', 'creme', 'creme liquide', 'creme epaisse', 'creme entiere'], ['cheese', 'coconut', 'coco', 'ice', 'clotted', 'glace', 'dessert', 'caramel', 'chocolat', 'brulee', 'vanille']],
    ['yogurt', ['yogurt', 'yoghurt', 'greek yogurt', 'natural yoghurt', 'strained yoghurt'], ['yaourt', 'yogourt', 'fromage blanc', 'skyr'], []],
    ['cream cheese', ['cream cheese', 'soft cheese'], ['philadelphia', 'st moret', 'fromage a tartiner', 'carre frais'], []],
    ['parmesan', ['parmesan', 'parmesan cheese', 'parmigiano', 'pecorino', 'grana padano'], ['parmesan', 'parmigiano', 'grana padano', 'pecorino'], []],
    ['mozzarella', ['mozzarella', 'mozzarella balls'], ['mozzarella', 'burrata'], []],
    ['feta', ['feta', 'cubed feta cheese'], ['feta'], []],
    ['goat cheese', ['goats cheese', 'goat cheese'], ['chevre', 'buche de chevre'], []],
    ['cheese', ['cheese', 'cheddar', 'cheddar cheese', 'gruyere', 'emmental', 'emmentaler', 'emmentaler cheese', 'swiss cheese', 'gouda', 'gouda cheese', 'monterey jack cheese'], ['fromage', 'emmental', 'gruyere', 'comte', 'cheddar', 'gouda', 'raclette', 'rape'], ['fromage blanc', 'cream cheese', 'goat', 'tartiner']],
    ['onion', ['onion', 'red onion', 'chopped onion', 'white onion', 'brown onion', 'yellow onion'], ['oignon', 'oignon rouge', 'oignon jaune'], ['spring', 'powder', 'green onion', 'nouveau', 'nouveaux', 'frit']],
    ['spring onion', ['spring onion', 'scallion', 'green onion'], ['oignon nouveau', 'oignons nouveaux', 'cebette', 'ciboule'], []],
    ['shallot', ['shallot'], ['echalote'], []],
    ['garlic', ['garlic', 'garlic clove', 'minced garlic', 'garlic cloves'], ['ail', 'gousse d ail'], ['powder', 'semoule']],
    ['leek', ['leek'], ['poireau'], []],
    ['potato', ['potato', 'potatoes', 'new potatoes', 'floury potatoes', 'baby new potatoes'], ['pomme de terre', 'pommes de terre', 'patate', 'grenaille'], ['sweet', 'douce', 'chips']],
    ['sweet potato', ['sweet potato', 'sweet potatoes'], ['patate douce', 'patates douces'], []],
    ['carrot', ['carrot'], ['carotte'], ['cake']],
    ['tomato', ['tomato', 'tomatoes', 'cherry tomatoes', 'plum tomatoes', 'chopped tomatoes', 'tinned tomatos', 'diced tomatoes', 'canned tomatoes'], ['tomate', 'tomates cerises', 'pulpe de tomate', 'tomates concassees'], ['puree', 'paste', 'sauce', 'ketchup', 'concentre', 'passata', 'coulis', 'sechee', 'sundried', 'sun dried', 'soupe']],
    ['tomato sauce', ['tomato puree', 'tomato paste', 'passata', 'tomato sauce'], ['concentre de tomate', 'coulis de tomate', 'passata', 'sauce tomate', 'puree de tomate', 'tomate frito'], []],
    ['bell pepper', ['red pepper', 'green pepper', 'yellow pepper', 'bell pepper', 'romano pepper', 'red peppers', 'green peppers'], ['poivron'], ['flakes', 'paste', 'sauce', 'powder']],
    ['chilli', ['chilli', 'red chilli', 'green chilli', 'chili', 'jalapeno', 'birds eye chillies', 'scotch bonnet', 'habanero pepper'], ['piment'], ['powder', 'flakes', 'sauce', 'poudre', 'espelette']],
    ['cucumber', ['cucumber'], ['concombre'], ['pickle']],
    ['courgette', ['courgette', 'zucchini'], ['courgette'], []],
    ['aubergine', ['aubergine', 'eggplant', 'egg plants'], ['aubergine'], []],
    ['mushrooms', ['mushroom', 'mushrooms', 'oyster mushrooms', 'shiitake mushrooms', 'button mushrooms'], ['champignon', 'champignons de paris', 'shiitake', 'girolle', 'cepe'], []],
    ['spinach', ['spinach'], ['epinard', 'pousses d epinard'], []],
    ['salad leaves', ['lettuce', 'little gem lettuce', 'rocket', 'arugula', 'salad leaves', 'mixed salad'], ['salade', 'laitue', 'roquette', 'mache', 'batavia', 'sucrine', 'mesclun'], ['fruit', 'pomme de terre', 'composee', 'cesar']],
    ['cabbage', ['cabbage', 'red cabbage', 'napa cabbage', 'savoy cabbage', 'pak choi', 'bok choy', 'hispi sweetheart cabbage'], ['chou', 'chou rouge', 'chou blanc', 'pak choi'], ['fleur', 'bruxelles', 'creme', 'kale']],
    ['cauliflower', ['cauliflower'], ['chou fleur'], []],
    ['broccoli', ['broccoli'], ['brocoli'], []],
    ['green beans', ['green beans', 'french beans'], ['haricots verts', 'haricot vert'], []],
    ['peas', ['peas', 'frozen peas', 'garden peas'], ['petits pois', 'petit pois'], ['eyed', 'snap']],
    ['sweetcorn', ['sweetcorn', 'corn on the cob', 'sweet corn'], ['mais doux', 'mais'], ['flour', 'starch', 'tortilla', 'farine', 'galette']],
    ['celery', ['celery'], ['celeri'], ['salt', 'sel']],
    ['fennel', ['fennel', 'fennel bulb'], ['fenouil'], ['seed', 'graine']],
    ['asparagus', ['asparagus'], ['asperge'], []],
    ['squash', ['pumpkin', 'butternut squash', 'squash'], ['potiron', 'courge', 'butternut', 'citrouille', 'potimarron'], []],
    ['beetroot', ['beetroot', 'beets'], ['betterave'], []],
    ['avocado', ['avocado'], ['avocat'], []],
    ['lemon', ['lemon', 'lemon juice', 'lemon zest'], ['citron', 'jus de citron'], ['lime', 'vert', 'grass', 'citronnelle', 'curd']],
    ['lime', ['lime', 'lime juice'], ['citron vert', 'lime'], ['leaves', 'leaf']],
    ['orange', ['orange', 'orange juice', 'orange zest'], ['orange', 'jus d orange'], []],
    ['apple', ['apple', 'apples'], ['pomme'], ['de terre', 'cider', 'cidre', 'compote']],
    ['banana', ['banana'], ['banane'], ['leaves']],
    ['mango', ['mango'], ['mangue'], []],
    ['ginger', ['ginger', 'fresh ginger'], ['gingembre'], ['ground']],
    ['parsley', ['parsley', 'chopped parsley', 'freshly chopped parsley'], ['persil'], []],
    ['coriander', ['coriander', 'coriander leaves', 'cilantro'], ['coriandre'], ['ground', 'seeds', 'graine']],
    ['basil', ['basil', 'basil leaves'], ['basilic'], []],
    ['mint', ['mint', 'fresh mint'], ['menthe'], ['dried']],
    ['dill', ['dill'], ['aneth'], ['pickle']],
    ['chives', ['chives'], ['ciboulette'], []],
    ['thyme', ['thyme'], ['thym'], []],
    ['rosemary', ['rosemary'], ['romarin'], []],
    ['salmon', ['salmon', 'smoked salmon', 'salmon fillet'], ['saumon'], []],
    ['tuna', ['tuna'], ['thon'], []],
    ['white fish', ['cod', 'white fish', 'white fish fillets', 'fish fillet', 'haddock', 'smoked haddock', 'salt cod', 'barramundi', 'red snapper', 'sea bass', 'hake', 'pollock', 'codfish bulljaw'], ['cabillaud', 'colin', 'merlu', 'lieu', 'eglefin', 'haddock', 'morue', 'poisson blanc', 'dorade', 'bar', 'lotte', 'filet de poisson'], []],
    ['prawns', ['prawns', 'king prawns', 'tiger prawns', 'raw king prawns', 'raw tiger prawns', 'shrimp', 'jumbo shrimp'], ['crevette', 'gambas'], ['stock', 'paste', 'dried']],
    ['mussels', ['mussels'], ['moule'], []],
    ['squid', ['squid'], ['calamar', 'encornet'], []],
    ['clams', ['clams'], ['palourde', 'coque'], []],
    ['sardines', ['sardines'], ['sardine'], []],
    ['anchovies', ['anchovy', 'anchovy fillet', 'anchovies'], ['anchois'], []],
    ['crab', ['crab', 'crab meat', 'crab meay'], ['crabe', 'surimi'], []],
    ['seafood', ['frozen seafood mix', 'seafood mix'], ['fruits de mer'], []],
    ['tofu', ['tofu'], ['tofu'], []],
    ['rice', ['rice', 'basmati rice', 'jasmine rice', 'paella rice', 'sushi rice', 'long grain rice', 'arborio rice', 'risotto rice'], ['riz'], ['noodle', 'vinegar', 'wine', 'paper', 'flour', 'vermicelli', 'galette', 'lait', 'gateau', 'souffle']],
    ['pasta', ['pasta', 'spaghetti', 'linguine', 'linguine pasta', 'fettuccine', 'macaroni', 'penne', 'lasagne sheets', 'tagliatelle', 'fusilli', 'farfalle', 'rigatoni', 'vermicelli pasta'], ['pates', 'spaghetti', 'linguine', 'tagliatelle', 'penne', 'macaroni', 'fusilli', 'coquillettes', 'lasagne', 'farfalle', 'rigatoni'], ['feuilletee', 'brisee', 'sablee', 'pizza', 'tartiner', 'filo']],
    ['noodles', ['noodles', 'rice noodles', 'udon noodles', 'egg noodles', 'vermicelli rice noodles'], ['nouilles', 'vermicelle', 'ramen'], []],
    ['bread', ['bread', 'baguette', 'crusty bread', 'white bread', 'pita bread', 'naan bread', 'rye bread', 'sourdough'], ['pain', 'baguette', 'pain de mie', 'pita'], ['breadcrumbs', 'epice', 'chapelure', 'flour', 'fruit']],
    ['breadcrumbs', ['breadcrumbs', 'panko'], ['chapelure', 'panko'], []],
    ['tortillas', ['tortillas', 'flour tortilla', 'corn tortillas'], ['tortilla', 'wrap'], ['chips']],
    ['pizza dough', ['pizza dough', 'pizza crust', 'pizza base'], ['pate a pizza', 'pate pizza'], []],
    ['hummus', ['hummus'], ['houmous', 'hummus', 'houmos'], []],
    ['pastry', ['puff pastry', 'filo pastry', 'phyllo dough', 'shortcrust pastry'], ['pate feuilletee', 'pate brisee', 'pate filo', 'pate sablee'], []],
    ['couscous', ['couscous'], ['couscous', 'semoule'], []],
    ['lentils', ['lentils', 'brown lentils', 'french lentils', 'red lentils'], ['lentille'], []],
    ['chickpeas', ['chickpeas'], ['pois chiche', 'pois chiches'], ['flour', 'farine']],
    ['beans', ['kidney beans', 'black beans', 'cannellini beans', 'butter beans', 'white beans', 'dried white beans', 'canned beans', 'borlotti beans'], ['haricots rouges', 'haricots blancs', 'haricots noirs', 'flageolet', 'haricot rouge', 'haricot blanc'], []],
    ['coconut milk', ['coconut milk', 'coconut cream', 'unsweetened coconut milk'], ['lait de coco', 'creme de coco'], []],
    ['stock', ['vegetable stock', 'vegetable stock cube', 'chicken stock', 'chicken stock cube', 'fish stock', 'stock', 'chicken bouillon powder', 'seafood stock'], ['bouillon', 'fond de volaille', 'fumet'], []],
    ['soy sauce', ['soy sauce', 'light soy sauce', 'dark soy sauce'], ['sauce soja', 'soja sale'], []],
    ['mustard', ['mustard', 'dijon mustard', 'english mustard', 'wholegrain mustard'], ['moutarde'], ['seeds', 'powder']],
    ['mayonnaise', ['mayonnaise'], ['mayonnaise'], []],
    ['honey', ['honey', 'clear honey'], ['miel'], []],
    ['olives', ['olives', 'black olives', 'green olives'], ['olive'], ['oil', 'huile']],
    ['capers', ['capers'], ['capre'], []],
    ['white wine', ['white wine', 'dry white wine'], ['vin blanc'], ['vinegar', 'vinaigre']],
    ['nuts', ['peanuts', 'roasted peanut', 'almonds', 'walnuts', 'pine nuts', 'cashew nuts', 'pistachio'], ['cacahuete', 'amande', 'noix', 'pignon', 'cajou', 'pistache'], ['coco', 'muscade', 'lait', 'butter']]
  ].map(function (c) {
    return { label: c[0], en: c[1].map(function (w) { return norm(w).trim(); }), fr: c[2].map(function (w) { return norm(w).trim(); }), not: c[3].map(function (w) { return norm(w).trim(); }) };
  });

  function conceptsOf(n, english) {
    var out = [];
    CONCEPTS.forEach(function (c, i) {
      if (c.not.length && contains(n, c.not.map(function (w) { return w; }))) return;
      if (any(n, c.en) || (!english && any(n, c.fr))) out.push(i);
    });
    return out;
  }

  var MEAT = ['chicken', 'beef', 'pork', 'bacon', 'ham', 'lamb', 'mince', 'minced beef', 'ground beef', 'ground pork', 'sausage', 'sausages', 'chorizo', 'prosciutto',
    'pancetta', 'turkey', 'duck', 'duck legs', 'veal', 'goat meat', 'lard', 'gelatine', 'gelatin', 'frogs legs', 'kidney', 'liver', 'salami', 'pepperoni', 'oxtail',
    'venison', 'rabbit', 'lamb mince', 'black pudding', 'suet', 'beef fillet', 'pork belly', 'steak', 'meat'];
  var MEAT_OK = ['stock', 'bouillon', 'cube', 'powder', 'beans', 'sauce', 'crab'];
  var CHEESE = ['cheese', 'parmesan', 'mozzarella', 'feta', 'cheddar', 'gruyere', 'emmental', 'emmentaler', 'brie', 'ricotta', 'mascarpone', 'paneer', 'queso',
    'halloumi', 'stilton', 'gouda', 'pecorino', 'fromage frais', 'goats cheese', 'cottage cheese', 'farmers cheese', 'parmigiano', 'burrata', 'manchego'];

  function isMeat(n) { return any(n, MEAT) && !contains(n, MEAT_OK.map(function (w) { return ' ' + w; })); }
  function isCheese(n) { return any(n, CHEESE); }

  /* ---------- data: Spoonacular, through our private Supabase function ---------- */
  // How each kind of food is named when we ask Spoonacular
  var QUERY_NAME = { 'white fish': 'cod', 'salad leaves': 'lettuce', 'spring onion': 'green onions', 'chilli': 'chili pepper',
    'pastry': 'puff pastry', 'cheese': 'cheese', 'stock': '', 'nuts': '', 'seafood': 'seafood' };
  var NOT_A_MEAL = /cake|cookie|muffin|smoothie|pancake|brownie|dessert|ice cream|cocktail|shake|frosting|pudding|cupcake|fudge|biscuit|scone|crepe|waffle|granola|oatmeal|porridge|latte|juice|lemonade|dressing|\bdip\b|bread|\bjam\b|syrup|sorbet|parfait|truffle|candy|\bbars?\b|\btea\b|coffee|punch|mousse|custard|sangria|margarita|mojito|breakfast|french toast|sauce\b|marinade|vinaigrette|spread|butter\b|icing|glaze|cereal|toast\b/i;
  var FIND_CACHE = 'spoon_find_v1', FIND_HOURS = 12;

  function call(payload) {
    var sb = window.kitchenSb;
    if (!sb) return Promise.reject(new Error('Please sign in again.'));
    return sb.functions.invoke('recipes', { body: payload }).then(async function (r) {
      if (!r.error) return r.data;
      var msg = 'Could not load recipes. Check your internet and try again.';
      try { var j = await r.error.context.json(); if (j && j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    });
  }

  function queryNames(stock) {
    var best = {};
    stock.forEach(function (s) {
      s.concepts.forEach(function (ci) {
        var label = CONCEPTS[ci].label;
        var q = QUERY_NAME.hasOwnProperty(label) ? QUERY_NAME[label] : label;
        if (!q) return;
        if (!best[q] || best[q] < s.w) best[q] = s.w;
      });
    });
    return Object.keys(best).sort(function (x, y) { return best[y] - best[x] || (x < y ? -1 : 1); }).slice(0, 20);
  }

  var pool = null, poolKey = '', pending = null;
  function loadPool(stock) {
    var names = queryNames(stock);
    var key = names.slice().sort().join(',');
    if (!names.length) return Promise.resolve([]);
    if (pool && poolKey === key) return Promise.resolve(pool);
    try {
      var c = JSON.parse(localStorage.getItem(FIND_CACHE) || 'null');
      if (c && c.key === key && Date.now() - c.t < FIND_HOURS * 36e5) { pool = c.data; poolKey = key; return Promise.resolve(pool); }
    } catch (e) {}
    if (pending && pending.key === key) return pending.p;
    var p = call({ action: 'find', ingredients: names }).then(function (data) {
      pool = Array.isArray(data) ? data : []; poolKey = key; pending = null;
      try { localStorage.setItem(FIND_CACHE, JSON.stringify({ key: key, t: Date.now(), data: pool })); } catch (e) {}
      return pool;
    }, function (e) { pending = null; throw e; });
    pending = { key: key, p: p };
    return p;
  }

  function loadInfo(id) {
    var k = 'spoon_info_' + id;
    try { var c = JSON.parse(localStorage.getItem(k) || 'null'); if (c) return Promise.resolve(c); } catch (e) {}
    return call({ action: 'info', id: id }).then(function (d) {
      var slim = { id: d.id, title: d.title, image: d.image, minutes: d.readyInMinutes, servings: d.servings, source: d.sourceUrl,
        ings: (d.extendedIngredients || []).map(function (x) { return { id: x.id, name: x.name, text: x.original }; }),
        steps: ((d.analyzedInstructions || [])[0] || { steps: [] }).steps.map(function (st) { return st.step; }),
        text: d.instructions || '' };
      try { localStorage.setItem(k, JSON.stringify(slim)); } catch (e) {}
      return slim;
    });
  }

  /* ---------- matching ---------- */
  function daysLeft(s) {
    if (!s) return null;
    var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 864e5);
  }
  function weight(days) {
    if (days === null) return 1;
    if (days < 0) return 1;
    if (days <= 1) return 8;
    if (days <= 3) return 5;
    if (days <= 7) return 3;
    return 1;
  }
  function whenText(days) {
    if (days === null || days > 7 || days < 0) return '';
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    return days + ' days';
  }

  // Ready-made dishes are meals, not ingredients
  var READY_MADE = /brandade|parmentier|gratin|hachis|lasagne|quiche|pizza|nugget|pane|panee|cordon bleu|rillette|terrine|sandwich|salade composee|taboule|soupe|veloute|plat cuisine|tartiflette|risotto|paella|couscous royal|sushi|wrap garni|croque|feuillete|tourte|nems|samoussa|cake sale|surgele cuisine/;
  function kitchen() {
    return (window.kitchenItems || []).filter(function (it) { return Number(it.quantity) > 0; }).map(function (it) {
      var n = norm(it.name);
      if (READY_MADE.test(n) && !/ rape | pate a pizza | pate pizza /.test(n)) return { item: it, n: n, concepts: [], days: daysLeft(it.expiry), w: 0, ready: true };
      var d = daysLeft(it.expiry);
      return { item: it, n: n, concepts: conceptsOf(n, false), days: d, w: weight(d) };
    });
  }

  function stockFor(name, stock) {
    var cs = conceptsOf(norm(name), true);
    for (var i = 0; i < stock.length; i++) for (var j = 0; j < cs.length; j++) if (stock[i].concepts.indexOf(cs[j]) !== -1) return stock[i];
    return null;
  }

  function evaluate(r, stock) {
    var used = r.usedIngredients || [], missed = r.missedIngredients || [];
    var names = used.concat(missed).map(function (x) { return norm(x.name); });
    if (names.some(isMeat) || NOT_A_MEAL.test(r.title)) return null;
    var items = [], ids = {}, score = 0, from = {};
    used.forEach(function (u) {
      var s = stockFor(u.name, stock);
      if (s) { from[u.id] = s; if (!ids[s.item.id]) { ids[s.item.id] = 1; items.push(s); score += s.w; } }
    });
    if (!items.length) items = [], score = used.length * 0.5;
    var cheese = names.some(isCheese);
    score -= missed.length * 0.6 + (cheese ? 0.5 : 0);
    return { id: r.id, title: r.title, image: r.image, used: used, missed: missed, items: items, from: from, cheese: cheese,
      size: used.length + missed.length, score: score };
  }

  /* ---------- view ---------- */
  var seen = {}, lastPicked = [], results = {};
  var LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'More effort' };

  function setLevels(list) {
    var sizes = list.map(function (r) { return r.size; }).sort(function (a, b) { return a - b; });
    var e1 = sizes[Math.floor(sizes.length * 0.4)] || 0, e2 = sizes[Math.floor(sizes.length * 0.75)] || 0;
    list.forEach(function (r) { r.level = r.size <= e1 ? 'easy' : r.size <= e2 ? 'medium' : 'hard'; });
  }

  function pick(list, n) {
    var levels = { easy: [], medium: [], hard: [] };
    list.forEach(function (r) { levels[r.level].push(r); });
    var out = {};
    Object.keys(levels).forEach(function (lv) {
      var fresh = levels[lv].filter(function (r) { return !seen[r.id]; });
      if (fresh.length < n) { levels[lv].forEach(function (r) { delete seen[r.id]; }); fresh = levels[lv]; }
      out[lv] = fresh.slice(0, n);
    });
    return out;
  }

  function short(s) { s = String(s || ''); return s.length > 24 ? s.slice(0, 22) + '…' : s; }

  function card(r) {
    var usedTxt = r.items.slice().sort(function (a, b) { return b.w - a.w; }).slice(0, 3).map(function (s) {
      var w = whenText(s.days);
      return w ? '<b>' + esc(short(s.item.name)) + ' (' + w + ')</b>' : esc(short(s.item.name));
    }).join(', ');
    var buy = r.missed.length ? '<span class="r-miss">Buy: <b>' + esc(r.missed.slice(0, 4).map(function (m) { return m.name; }).join(', ')) + (r.missed.length > 4 ? '…' : '') + '</b></span>' : '';
    return '<button class="r-card" data-id="' + r.id + '" type="button">' +
      '<img src="' + esc(r.image) + '" alt="" loading="lazy">' +
      '<span class="r-info"><span class="r-name">' + esc(r.title) + '</span>' +
      (usedTxt ? '<span class="r-meta">Uses ' + usedTxt + '</span>' : '') + buy +
      (r.cheese ? '<span class="tag warn" style="justify-self:start">Cheese</span>' : '') +
      '</span></button>';
  }

  function groups(byLevel) {
    return ['easy', 'medium', 'hard'].filter(function (lv) { return byLevel[lv].length; }).map(function (lv) {
      return '<div><p class="r-level">' + LEVEL_NAMES[lv] + '</p><div class="r-row">' + byLevel[lv].map(card).join('') + '</div></div>';
    }).join('');
  }

  var renderToken = 0;
  function render() {
    if ($('#tab-recipes').hidden) return;
    var token = ++renderToken;
    var stock = kitchen();
    var soon = stock.filter(function (s) { return s.days !== null && s.days >= 0 && s.days <= 3; }).sort(function (a, b) { return a.days - b.days; });
    $('#r-soon').hidden = !soon.length;
    $('#r-soon').innerHTML = '<b>Use soon:</b> ' + soon.map(function (s) { return esc(short(s.item.name)) + ' (' + whenText(s.days) + ')'; }).join(', ');

    if (!queryNames(stock).length) {
      $('#r-status').textContent = 'Add some food to your kitchen first (vegetables, fish, eggs, pasta…), then come back here for ideas.';
      $('#r-ready-wrap').hidden = $('#r-buy-wrap').hidden = true;
      return;
    }
    if (!pool || poolKey !== queryNames(stock).slice().sort().join(',')) $('#r-status').textContent = 'Finding recipes…';
    loadPool(stock).then(function (list) {
      if (token !== renderToken) return;
      $('#r-status').textContent = '';
      var all = list.map(function (r) { return evaluate(r, stock); }).filter(Boolean);
      all.forEach(function (r) { results[r.id] = r; });
      var byScore = function (a, b) { return b.score - a.score; };
      var ready = all.filter(function (r) { return !r.missed.length && r.used.length >= 2; }).sort(byScore);
      var buy = all.filter(function (r) { return r.missed.length && r.missed.length <= 6; }).sort(byScore);
      setLevels(ready); setLevels(buy);
      var pr = pick(ready, PER_LEVEL), pb = pick(buy, PER_LEVEL);
      lastPicked = [];
      [pr, pb].forEach(function (g) { Object.keys(g).forEach(function (lv) { g[lv].forEach(function (r) { lastPicked.push(r.id); }); }); });
      var readyHtml = groups(pr), buyHtml = groups(pb);
      $('#r-ready-wrap').hidden = !readyHtml; $('#r-ready').innerHTML = readyHtml;
      $('#r-buy-wrap').hidden = !buyHtml; $('#r-buy').innerHTML = buyHtml;
      if (!readyHtml && !buyHtml) $('#r-status').textContent = 'No match yet. Add a few more things to your kitchen.';
    }, function (e) {
      if (token !== renderToken) return;
      $('#r-status').textContent = e.message;
      $('#r-ready-wrap').hidden = $('#r-buy-wrap').hidden = true;
    });
  }

  $('#r-more').addEventListener('click', function () {
    lastPicked.forEach(function (id) { seen[id] = 1; });
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- recipe sheet ---------- */
  function ingRows(list, r) {
    var usedIds = {}, missedIds = {};
    r.used.forEach(function (u) { usedIds[u.id] = u; });
    r.missed.forEach(function (m) { missedIds[m.id] = m; });
    return list.map(function (x) {
      var st, label;
      if (usedIds[x.id]) {
        st = 'have'; var s = r.from[x.id];
        label = '<span class="from">' + (s ? 'You have: ' + esc(s.item.name) + (whenText(s.days) ? ' · ' + whenText(s.days) : '') : 'You have it') + '</span>';
      } else if (missedIds[x.id]) { st = 'buy'; label = '<span class="lbl">To buy</span>'; }
      else { st = 'staple'; label = '<span class="from">Cupboard</span>'; }
      return '<li class="' + st + '"><span class="dot"></span><span>' + esc(x.text || x.name) + label + '</span><span class="qty"></span></li>';
    }).join('');
  }

  function openRecipe(id) {
    var r = results[id]; if (!r) return;
    $('#rc-img').src = r.image;
    $('#rc-title').textContent = r.title;
    var tags = function (minutes) {
      return '<span class="tag ok">' + LEVEL_NAMES[r.level] + '</span>' + (minutes ? '<span class="tag">' + minutes + ' min</span>' : '') +
        (r.missed.length ? '<span class="tag warn">Buy ' + r.missed.length + '</span>' : '<span class="tag ok">You have everything</span>');
    };
    $('#rc-tags').innerHTML = tags();
    $('#rc-note').hidden = !r.cheese; $('#rc-note').textContent = r.cheese ? 'Has cheese: leave it out of Antoine’s plate.' : '';
    $('#rc-ings').innerHTML = ingRows(r.used.concat(r.missed).map(function (x) { return { id: x.id, name: x.name, text: x.original }; }), r);
    $('#rc-steps').innerHTML = '<li class="muted">Loading the steps…</li>';
    $('#rc-links').innerHTML = '';
    $('#recipe').hidden = false;
    $('#recipe .recipe-card').scrollTop = 0;
    loadInfo(id).then(function (d) {
      if ($('#recipe').hidden || $('#rc-title').textContent !== r.title) return;
      if (d.image) $('#rc-img').src = d.image;
      $('#rc-tags').innerHTML = tags(d.minutes);
      if (d.ings.length) $('#rc-ings').innerHTML = ingRows(d.ings, r);
      var steps = d.steps.length ? d.steps : String(d.text).replace(/<[^>]+>/g, '\n').split(/\n+/).map(function (x) { return x.trim(); }).filter(Boolean);
      $('#rc-steps').innerHTML = steps.length ? steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') : '<li>See the original recipe for the steps.</li>';
      $('#rc-links').innerHTML = d.source ? '<a href="' + esc(d.source) + '" target="_blank" rel="noopener">Original recipe</a>' : '';
    }, function (e) {
      $('#rc-steps').innerHTML = '<li>' + esc(e.message) + '</li>';
    });
  }
  function closeRecipe() { $('#recipe').hidden = true; }

  document.addEventListener('click', function (e) {
    var cEl = e.target.closest && e.target.closest('.r-card');
    if (cEl) openRecipe(cEl.getAttribute('data-id'));
  });
  $('#recipe-close').addEventListener('click', closeRecipe);
  $('#recipe').addEventListener('click', function (e) { if (e.target.id === 'recipe') closeRecipe(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#recipe').hidden) closeRecipe(); });

  /* ---------- tabs ---------- */
  function setTab(name) {
    $('#tab-kitchen').hidden = name !== 'kitchen';
    $('#tab-recipes').hidden = name !== 'recipes';
    document.querySelectorAll('.tabbar button').forEach(function (b) {
      if (b.getAttribute('data-tab') === name) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
    if (name === 'recipes') render();
  }
  document.querySelectorAll('.tabbar button').forEach(function (b) {
    b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
  });
  document.addEventListener('kitchen:changed', render);

  // for testing
  window.__recipes = { kitchen: kitchen, queryNames: queryNames, evaluate: evaluate, conceptsOf: conceptsOf, norm: norm };
})();
