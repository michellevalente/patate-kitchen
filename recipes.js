/* Recipes tab: real recipes (TheMealDB) matched against what is in the kitchen.
   Food that expires soon counts most. No meat (Michelle); cheese is flagged (Antoine). */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  var API = 'https://www.themealdb.com/api/json/v1/1/search.php?f=';
  var CACHE_KEY = 'mealdb_v1', CACHE_DAYS = 14;
  var SKIP_CATEGORIES = ['Beef', 'Chicken', 'Lamb', 'Pork', 'Goat', 'Breakfast', 'Dessert'];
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

  /* ---------- data ---------- */
  var meals = null, loading = null;

  function trim(m) {
    var ings = [];
    for (var i = 1; i <= 20; i++) {
      var name = (m['strIngredient' + i] || '').trim();
      if (name) ings.push([name, (m['strMeasure' + i] || '').trim()]);
    }
    return { id: m.idMeal, name: m.strMeal, cat: m.strCategory, area: m.strArea, img: m.strMealThumb, yt: m.strYoutube, src: m.strSource, instr: m.strInstructions || '', ings: ings };
  }

  var BREADY = /bread|bakes|lefse|flatbread|roti|chapati|naan|biscuit|scone|\bbuns?\b|pudding|dobladitas|feteer|tendir|chorey|fried dumpling|bannock|damper|arepa|pita|focaccia|crumpet|muffin|pancake/i;
  function prepare(list) {
    var out = list.filter(function (m) { return SKIP_CATEGORIES.indexOf(m.cat) === -1; }).map(function (m) {
      var hasMeat = false, cheese = false;
      m.ings.forEach(function (g) { var n = norm(g[0]); if (isMeat(n)) hasMeat = true; if (isCheese(n)) cheese = true; });
      m.meat = hasMeat; m.cheese = cheese;
      m.parsed = m.ings.map(function (g) {
        var n = norm(g[0]);
        return { name: g[0], qty: g[1], n: n, staple: !!STAPLE_SET[n], spice: !!SPICE_SET[n], concepts: conceptsOf(n, true), chickenStock: /chicken|beef/.test(n) && /stock|bouillon|cube|powder/.test(n) };
      });
      m.effort = m.ings.length + m.instr.length / 250 + splitSteps(m.instr).length * 0.3;
      m.main = ['Side', 'Starter', 'Miscellaneous'].indexOf(m.cat) === -1;
      m.bready = !m.main && BREADY.test(m.name);
      return m;
    }).filter(function (m) { return !m.meat && !m.bready; });
    // Split into three levels by effort: easiest 40%, middle 35%, hardest 25%
    var sorted = out.map(function (m) { return m.effort; }).sort(function (a, b) { return a - b; });
    var e1 = sorted[Math.floor(sorted.length * 0.40)], e2 = sorted[Math.floor(sorted.length * 0.75)];
    out.forEach(function (m) { m.level = m.effort <= e1 ? 'easy' : m.effort <= e2 ? 'medium' : 'hard'; });
    return out;
  }

  function load() {
    if (meals) return Promise.resolve(meals);
    if (loading) return loading;
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.t && Date.now() - c.t < CACHE_DAYS * 864e5 && c.meals && c.meals.length) { meals = prepare(c.meals); return Promise.resolve(meals); }
    } catch (e) {}
    var letters = 'abcdefghijklmnopqrstuvwxyz'.split('');
    loading = Promise.all(letters.map(function (l) {
      return fetch(API + l).then(function (r) { return r.json(); }).then(function (j) { return j.meals || []; }).catch(function () { return []; });
    })).then(function (res) {
      var raw = [].concat.apply([], res).map(trim).filter(function (m) { return SKIP_CATEGORIES.indexOf(m.cat) === -1; });
      if (!raw.length) throw new Error('no recipes');
      try { localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), meals: raw })); } catch (e) {}
      meals = prepare(raw);
      loading = null;
      return meals;
    }, function (e) { loading = null; throw e; });
    return loading;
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
      if (READY_MADE.test(n) && !/ rape /.test(n)) return { item: it, n: n, concepts: [], days: daysLeft(it.expiry), w: 0, ready: true };
      var d = daysLeft(it.expiry);
      return { item: it, n: n, concepts: conceptsOf(n, false), days: d, w: weight(d) };
    });
  }

  function findHave(ing, stock) {
    if (ing.concepts.length) {
      for (var i = 0; i < stock.length; i++) {
        var s = stock[i];
        for (var j = 0; j < ing.concepts.length; j++) if (s.concepts.indexOf(ing.concepts[j]) !== -1) return s;
      }
      return null;
    }
    // No known concept: try the plain words (for products named in English)
    var key = ing.n.trim();
    if (key.length < 3) return null;
    for (var k = 0; k < stock.length; k++) if (!stock[k].ready && hasWord(stock[k].n, key)) return stock[k];
    return null;
  }

  function evaluate(m, stock) {
    var used = [], usedIds = {}, buy = [], check = [], score = 0;
    var rows = m.parsed.map(function (ing) {
      if (ing.staple) return { ing: ing, st: 'staple' };
      var s = findHave(ing, stock);
      if (s) {
        if (!usedIds[s.item.id]) { usedIds[s.item.id] = 1; used.push(s); score += s.w; }
        return { ing: ing, st: 'have', from: s };
      }
      if (ing.spice) { check.push(ing.name); return { ing: ing, st: 'check' }; }
      buy.push(ing.name);
      return { ing: ing, st: 'buy' };
    });
    score -= buy.length * 0.7 + check.length * 0.1;
    if (m.cheese) score -= 0.5;
    if (m.main) score += 1;
    return { meal: m, rows: rows, used: used, buy: buy, check: check, score: score };
  }

  /* ---------- view ---------- */
  var seen = {}, lastPicked = [];

  function pick(list, n) {
    var levels = { easy: [], medium: [], hard: [] };
    list.forEach(function (r) { levels[r.meal.level].push(r); });
    var out = {};
    Object.keys(levels).forEach(function (lv) {
      var fresh = levels[lv].filter(function (r) { return !seen[r.meal.id]; });
      if (fresh.length < n) { levels[lv].forEach(function (r) { delete seen[r.meal.id]; }); fresh = levels[lv]; }
      out[lv] = fresh.slice(0, n);
    });
    return out;
  }

  function card(r) {
    var m = r.meal;
    var usedTxt = r.used.slice().sort(function (a, b) { return b.w - a.w; }).slice(0, 3).map(function (s) {
      var w = whenText(s.days);
      return w ? '<b>' + esc(short(s.item.name)) + ' (' + w + ')</b>' : esc(short(s.item.name));
    }).join(', ');
    var extra = r.buy.length ? '<p class="r-miss">Buy: <b>' + esc(r.buy.slice(0, 4).join(', ')) + '</b></p>' : '';
    return '<button class="r-card" data-id="' + esc(m.id) + '" type="button">' +
      '<img src="' + esc(m.img) + '/medium" alt="" loading="lazy">' +
      '<span class="r-info"><span class="r-name">' + esc(m.name) + '</span>' +
      (usedTxt ? '<span class="r-meta">Uses ' + usedTxt + '</span>' : '') +
      extra + (m.cheese ? '<span class="tag warn" style="justify-self:start">Cheese</span>' : '') +
      '</span></button>';
  }
  function short(s) { s = String(s || ''); return s.length > 24 ? s.slice(0, 22) + '…' : s; }

  function groups(byLevel) {
    var names = { easy: 'Easy', medium: 'Medium', hard: 'More effort' };
    return ['easy', 'medium', 'hard'].filter(function (lv) { return byLevel[lv].length; }).map(function (lv) {
      return '<div><p class="r-level">' + names[lv] + '</p><div class="r-row">' + byLevel[lv].map(card).join('') + '</div></div>';
    }).join('');
  }

  var results = {};

  function render() {
    if ($('#tab-recipes').hidden) return;
    var stock = kitchen();
    var soon = stock.filter(function (s) { return s.days !== null && s.days >= 0 && s.days <= 3; }).sort(function (a, b) { return a.days - b.days; });
    $('#r-soon').hidden = !soon.length;
    $('#r-soon').innerHTML = '<b>Use soon:</b> ' + soon.map(function (s) { return esc(short(s.item.name)) + ' (' + whenText(s.days) + ')'; }).join(', ');

    if (!stock.length) {
      $('#r-status').textContent = 'Add food to your kitchen first, then come back here for ideas.';
      $('#r-ready-wrap').hidden = $('#r-buy-wrap').hidden = true;
      return;
    }
    if (!meals) {
      $('#r-status').textContent = 'Finding recipes…';
      load().then(render, function () { $('#r-status').textContent = 'Could not load recipes. Check your internet and try again.'; });
      return;
    }
    $('#r-status').textContent = '';
    var all = meals.map(function (m) { return evaluate(m, stock); }).filter(function (r) { return r.used.length; });
    all.forEach(function (r) { results[r.meal.id] = r; });
    var byScore = function (a, b) { return b.score - a.score; };
    var ready = all.filter(function (r) { return !r.buy.length && r.used.length >= 2; }).sort(byScore);
    var buy = all.filter(function (r) { return r.buy.length && r.buy.length <= 4; }).sort(byScore);

    var pr = pick(ready, PER_LEVEL), pb = pick(buy, PER_LEVEL);
    lastPicked = [];
    [pr, pb].forEach(function (g) { Object.keys(g).forEach(function (lv) { g[lv].forEach(function (r) { lastPicked.push(r.meal.id); }); }); });

    var readyHtml = groups(pr), buyHtml = groups(pb);
    $('#r-ready-wrap').hidden = !readyHtml; $('#r-ready').innerHTML = readyHtml;
    $('#r-buy-wrap').hidden = !buyHtml; $('#r-buy').innerHTML = buyHtml;
    if (!readyHtml && !buyHtml) $('#r-status').textContent = 'No match yet. Add a few more things to your kitchen.';
  }

  $('#r-more').addEventListener('click', function () {
    lastPicked.forEach(function (id) { seen[id] = 1; });
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- recipe sheet ---------- */
  function splitSteps(t) {
    return String(t || '').split(/\r?\n+/).map(function (s) { return s.replace(/^\s*(step\s*\d+[:.)]?|\d+[.)])\s*/i, '').trim(); })
      .filter(function (s) { return s.length > 2 && !/^step\s*\d*$/i.test(s); });
  }

  function openRecipe(id) {
    var r = results[id]; if (!r) return;
    var m = r.meal;
    $('#rc-img').src = m.img;
    $('#rc-title').textContent = m.name;
    var lvl = { easy: 'Easy', medium: 'Medium', hard: 'More effort' }[m.level];
    $('#rc-tags').innerHTML = '<span class="tag ok">' + lvl + '</span>' +
      (m.area && m.area !== 'Unknown' ? '<span class="tag">' + esc(m.area) + '</span>' : '') +
      '<span class="tag">' + esc(m.cat) + '</span>' +
      (r.buy.length ? '<span class="tag warn">Buy ' + r.buy.length + '</span>' : '<span class="tag ok">You have everything</span>');
    var notes = [];
    if (m.cheese) notes.push('Has cheese: leave it out of Antoine’s plate.');
    if (r.rows.some(function (x) { return x.ing.chickenStock; })) notes.push('Uses meat stock: vegetable stock works instead.');
    $('#rc-note').hidden = !notes.length; $('#rc-note').textContent = notes.join(' ');
    $('#rc-ings').innerHTML = r.rows.map(function (x) {
      var label = '', cls = x.st;
      if (x.st === 'have') label = '<span class="from">You have: ' + esc(x.from.item.name) + (whenText(x.from.days) ? ' · ' + whenText(x.from.days) : '') + '</span>';
      else if (x.st === 'staple') label = '<span class="from">Cupboard</span>';
      else if (x.st === 'check') label = '<span class="from">Check the cupboard</span>';
      else label = '<span class="lbl">To buy</span>';
      return '<li class="' + cls + '"><span class="dot"></span><span>' + esc(x.ing.name) + label + '</span><span class="qty">' + esc(x.ing.qty) + '</span></li>';
    }).join('');
    $('#rc-steps').innerHTML = splitSteps(m.instr).map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var links = [];
    if (m.yt) links.push('<a href="' + esc(m.yt) + '" target="_blank" rel="noopener">Watch the video</a>');
    if (m.src) links.push('<a href="' + esc(m.src) + '" target="_blank" rel="noopener">Original recipe</a>');
    $('#rc-links').innerHTML = links.join('');
    $('#recipe').hidden = false;
    $('#recipe .recipe-card').scrollTop = 0;
  }
  function closeRecipe() { $('#recipe').hidden = true; }

  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('.r-card');
    if (c) openRecipe(c.getAttribute('data-id'));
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

  // Start loading recipes in the background once signed in
  document.addEventListener('kitchen:changed', function once() { document.removeEventListener('kitchen:changed', once); load().catch(function () {}); });

  // for testing
  window.__recipes = { load: load, evaluate: evaluate, kitchen: kitchen, conceptsOf: conceptsOf, norm: norm, get meals() { return meals; } };
})();
