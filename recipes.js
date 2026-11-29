/* Recipes tab: simple everyday plates built from what is in the kitchen.
   Food that expires soon is used first. Michelle: fish/eggs/veggie; Antoine: meat, no cheese.
   Photos of similar dishes come from Spoonacular through our private Supabase function. */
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

  // [label, English words (recipes), French words (your products), words that cancel the match]
  var CONCEPTS = [
    ['turkey', ['turkey'], ['dinde', 'escalope de dinde', 'filet de dinde'], []],
    ['chicken', ['chicken'], ['poulet', 'blanc de poulet', 'filet de poulet', 'cuisse de poulet'], ['bouillon', 'pane', 'nugget']],
    ['minced beef', ['minced beef', 'ground beef'], ['steak hache', 'viande hachee', 'hache'], []],
    ['beef', ['beef', 'steak'], ['boeuf', 'steak', 'bavette', 'entrecote', 'rumsteck'], ['hache', 'bouillon']],
    ['pork', ['pork'], ['porc', 'cote de porc', 'filet mignon', 'echine'], []],
    ['ham', ['ham'], ['jambon'], []],
    ['sausage', ['sausage'], ['saucisse', 'chipolata', 'merguez'], []],
    ['lardons', ['bacon', 'lardons'], ['lardon', 'bacon'], []],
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


  /* ---------- what kind of food each thing is ---------- */
  var TYPE = {
    eggs: 'egg', milk: 'milk', butter: 'butter', cream: 'cream', yogurt: 'dairy', 'cream cheese': 'cheese', parmesan: 'cheese', mozzarella: 'cheese',
    feta: 'cheese', 'goat cheese': 'cheese', cheese: 'cheese',
    onion: 'aroma', 'spring onion': 'aroma', shallot: 'aroma', garlic: 'aroma', chilli: 'aroma', ginger: 'aroma', lemon: 'lemon', lime: 'lemon',
    leek: 'veg', carrot: 'veg', tomato: 'tomato', 'bell pepper': 'veg', courgette: 'veg', aubergine: 'veg', mushrooms: 'veg', spinach: 'veg',
    cabbage: 'veg', cauliflower: 'veg', broccoli: 'veg', 'green beans': 'veg', peas: 'veg', sweetcorn: 'veg', celery: 'veg', fennel: 'veg',
    asparagus: 'veg', squash: 'veg',
    cucumber: 'salad', 'salad leaves': 'salad', beetroot: 'salad', avocado: 'salad',
    potato: 'potato', 'sweet potato': 'potato', rice: 'rice', pasta: 'pasta', noodles: 'noodles', couscous: 'couscous', bread: 'bread',
    tortillas: 'tortilla', 'pizza dough': 'pizza', pastry: 'pastry',
    'tomato sauce': 'tomsauce', 'coconut milk': 'coconut', 'soy sauce': 'soy', hummus: 'hummus',
    salmon: 'fish', tuna: 'fish', 'white fish': 'fish', prawns: 'fish', mussels: 'fish', squid: 'fish', clams: 'fish', sardines: 'fish',
    anchovies: 'fish', crab: 'fish', seafood: 'fish',
    tofu: 'veggie', lentils: 'veggie', chickpeas: 'veggie', beans: 'veggie',
    turkey: 'meat', chicken: 'meat', 'minced beef': 'meat', beef: 'meat', pork: 'meat', ham: 'meat', sausage: 'meat', lardons: 'meat'
  };
  var NICE = { 'white fish': 'fish', 'salad leaves': 'salad', 'minced beef': 'minced beef', 'bell pepper': 'peppers', 'pizza dough': 'pizza dough',
    potato: 'potatoes', carrot: 'carrots', mushrooms: 'mushrooms', 'green beans': 'green beans', eggs: 'eggs', courgette: 'courgettes', tomato: 'tomatoes' };
  function nice(label) { return NICE[label] || label; }
  var SING = { potatoes: 'potato', carrots: 'carrot', mushrooms: 'mushroom', courgettes: 'courgette', tomatoes: 'tomato', peppers: 'pepper', 'green beans': 'green bean', eggs: 'egg' };
  // words used in front of a dish name: "courgette and tomato soup"
  function adj(xs) {
    var n = xs.map(function (x) { var w = nice(x.label); return SING[w] || w; });
    return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  }
  function cap(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }

  /* ---------- dates ---------- */
  function daysLeft(s) {
    if (!s) return null;
    var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var t = new Date(); t.setHours(0, 0, 0, 0);
    return Math.round((d - t) / 864e5);
  }
  function weight(days) {
    if (days === null || days < 0) return 1;
    if (days <= 1) return 8;
    if (days <= 3) return 5;
    if (days <= 7) return 3;
    return 1.5;
  }
  function whenText(days) {
    if (days === null || days > 7 || days < 0) return '';
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    return days + ' days';
  }

  /* ---------- the kitchen ---------- */
  // Ready-made dishes are meals, not ingredients
  var READY_MADE = /brandade|parmentier|gratin|hachis|lasagne|quiche|pizza|nugget|pane|panee|cordon bleu|rillette|terrine|sandwich|salade composee|taboule|soupe|veloute|plat cuisine|tartiflette|risotto|paella|couscous royal|sushi|wrap garni|croque|feuillete|tourte|nems|samoussa|cake sale|surgele cuisine|dessert|chocolat|biscuit|gateau/;
  function kitchen() {
    return (window.kitchenItems || []).filter(function (it) { return Number(it.quantity) > 0; }).map(function (it) {
      var n = norm(it.name);
      var d = daysLeft(it.expiry);
      if (READY_MADE.test(n) && !/ rape | pate a pizza | pate pizza /.test(n)) return null;
      var cs = conceptsOf(n, false);
      if (!cs.length) return null;
      var label = CONCEPTS[cs[0]].label;
      return { item: it, label: label, type: TYPE[label] || 'other', days: d, w: weight(d) };
    }).filter(Boolean).sort(function (a, b) { return b.w - a.w || (a.days == null) - (b.days == null) || (a.days || 0) - (b.days || 0); });
  }

  /* ---------- how to cook each part ---------- */
  var BASE_COOK = {
    rice: 'Rinse the rice and cook it in salted boiling water for 10–12 minutes, then drain.',
    pasta: 'Cook the pasta in a big pot of salted boiling water as the pack says, then drain.',
    potato: 'Cut the potatoes into wedges, toss with oil, salt and paprika, and cook in the air fryer at 200°C for 20–25 minutes, shaking halfway.',
    couscous: 'Pour the same volume of boiling salted water over the couscous with a drizzle of olive oil, cover for 5 minutes, then fluff with a fork.',
    noodles: 'Cook the noodles as the pack says, then drain.',
    bread: 'Toast the bread.'
  };
  function protCook(p) {
    if (!p) return '';
    var n = nice(p.label);
    if (p.label === 'minced beef') return 'Brown the minced beef in a hot pan for 6–8 minutes, breaking it up, with salt and pepper.';
    if (p.label === 'sausage') return 'Cook the sausages in the air fryer at 190°C for 12–15 minutes, turning once.';
    if (p.label === 'ham') return 'Cut the ham into strips (no cooking needed).';
    if (p.label === 'lardons') return 'Fry the lardons in a dry pan for 5 minutes until golden.';
    if (p.label === 'tuna') return 'Drain the tuna and break it into flakes.';
    if (p.label === 'prawns') return 'Sauté the prawns with a little garlic in a hot pan for 2–3 minutes, until pink.';
    if (p.type === 'meat') return 'Season the ' + n + ' with salt, pepper, garlic and paprika. Cook in a hot pan with a little oil, 4–5 minutes per side, until cooked through.';
    if (p.type === 'fish') return 'Season the ' + n + ' with salt, pepper and lemon. Cook in a hot pan with oil, 3–4 minutes per side (or 12 minutes in the air fryer at 190°C).';
    if (p.type === 'egg') return 'Fry the eggs in a pan, or soft-boil them for 6–7 minutes.';
    if (p.label === 'tofu') return 'Cut the tofu into cubes, toss with soy sauce and a little cornflour, and cook in the air fryer at 200°C for 12 minutes.';
    if (p.type === 'veggie') return 'Warm the ' + n + ' in a pan with garlic, cumin, a little olive oil, salt and pepper.';
    return '';
  }
  function vegCook(vs) {
    if (!vs.length) return '';
    var salad = vs.filter(function (v) { return v.type === 'salad' || v.type === 'tomato'; }), hot = vs.filter(function (v) { return v.type !== 'salad' && v.type !== 'tomato'; });
    var out = [];
    if (hot.length) out.push('Slice the ' + list(hot) + ' and sauté in a pan with olive oil, garlic, salt and pepper for 6–8 minutes.');
    if (salad.length) out.push('Make a quick salad with the ' + list(salad) + ': olive oil, lemon or vinegar, salt and pepper.');
    return out.join(' ');
  }
  function list(xs) {
    var n = xs.map(function (x) { return nice(x.label); });
    return n.length <= 1 ? n.join('') : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1];
  }

  /* ---------- filling a dish from the kitchen ---------- */
  function Filler(stock, offset) {
    var taken = {};
    function grab(types, opts) {
      opts = opts || {};
      var cands = stock.filter(function (s) { return types.indexOf(s.type) !== -1 && !taken[s.item.id] && (!opts.labels || opts.labels.indexOf(s.label) !== -1); });
      var i = Math.min(offset || 0, Math.max(0, cands.length - 1));
      var s = opts.noRotate ? cands[0] : cands[i];
      if (s) { taken[s.item.id] = 1; return { label: s.label, type: s.type, stock: s }; }
      return null;
    }
    function buy(label) { return { label: label, type: TYPE[label] || 'other', buy: true }; }
    return {
      need: function (types, buyLabel, opts) { return grab(types, opts) || (buyLabel ? buy(buyLabel) : null); },
      maybe: function (types, opts) { return grab(types, opts); },
      many: function (types, max, buyLabel) {
        var out = [], x;
        while (out.length < max && (x = grab(types, out.length ? { noRotate: true } : null))) out.push(x);
        if (!out.length && buyLabel) out.push(buy(buyLabel));
        return out;
      },
      // a protein for Michelle (fish/eggs/veggie) and one for Antoine (meat, or the same as Michelle)
      proteins: function (mTypes, mBuy, required) {
        var a = grab(['meat']);
        var m = grab(mTypes || ['fish', 'egg', 'veggie']);
        if (!m && (required || a) && mBuy) m = buy(mBuy);
        return { m: m, a: a };
      }
    };
  }

  // Each dish: level, minutes, build(f) -> { title, photo, parts, steps, versions }
  var DISHES = [
    { id: 'plate', level: 'easy', min: 25, build: function (f) {
      var P = f.proteins(null, 'eggs', true), B = f.need(['rice', 'pasta', 'potato', 'couscous'], 'rice'), V = f.many(['salad', 'tomato', 'veg'], 2, 'salad leaves');
      var main = pickMain(P);
      return { title: cap(nice(main.label)) + ' with ' + nice(B.label) + ' and ' + list(V), photo: nice(main.label) + ' with ' + nice(B.label) + ' and salad',
        parts: [P.m, P.a, B].concat(V), protein: P,
        steps: [BASE_COOK[B.type] || BASE_COOK.rice, protSteps(P), vegCook(V), 'Serve everything together, with a squeeze of lemon or a spoon of mustard on the side.'] };
    } },
    { id: 'omelette', level: 'easy', min: 15, build: function (f) {
      var E = f.need(['egg'], 'eggs', { noRotate: true }), V = f.many(['veg', 'tomato'], 2), O = f.maybe(['aroma'], { labels: ['onion', 'spring onion', 'shallot'] }), C = f.maybe(['cheese']), H = f.maybe(['meat'], { labels: ['ham', 'lardons'] }), S = f.maybe(['salad', 'tomato']);
      return { title: (V.length ? cap(adj(V)) + ' omelette' : 'Omelette') + (S ? ' with ' + nice(S.label) : ''), photo: V.length ? nice(V[0].label) + ' omelette' : 'omelette',
        parts: [E, O, C, H, S].concat(V), cheese: !!C, extraA: H,
        steps: [O || V.length ? 'Slice the ' + list([O].concat(V).filter(Boolean)) + ' and cook in a pan with a little butter or oil for 5–6 minutes.' : '',
          'Beat 2–3 eggs per person with salt and pepper' + (C ? ' (add the ' + nice(C.label) + ' only on Michelle’s half — Antoine doesn’t eat cheese)' : '') + '.',
          H ? 'For Antoine, add the ' + nice(H.label) + ' to his omelette.' : '',
          'Pour the eggs over the vegetables and cook on medium heat for 3–4 minutes, then fold.', S ? vegCook([S]) : ''] };
    } },
    { id: 'pasta', level: 'easy', min: 20, build: function (f) {
      var B = f.need(['pasta'], 'pasta', { noRotate: true }), V = f.many(['veg', 'tomato'], 2, 'courgette'), Sc = f.need(['cream', 'tomsauce'], 'tomato sauce'), P = f.proteins(['fish', 'veggie']);
      var sauce = Sc.type === 'cream' ? 'creamy' : 'tomato';
      var main = P.m;
      return { title: cap(sauce) + ' pasta with ' + list(V) + (main ? ' and ' + nice(main.label) : ''), photo: sauce + ' pasta with ' + nice(V[0].label),
        parts: [B, Sc, P.m, P.a].concat(V), protein: P,
        steps: [BASE_COOK.pasta, 'Meanwhile, cook the ' + list(V) + ' in a pan with olive oil and garlic for 6–8 minutes.',
          protSteps(P), 'Add the ' + (Sc.type === 'cream' ? 'cream' : 'tomato sauce') + ', season and simmer 3 minutes. Mix with the pasta and serve.'] };
    } },
    { id: 'airfryer', level: 'easy', min: 30, build: function (f) {
      var P = f.proteins(['fish', 'veggie'], 'salmon', true), B = f.need(['potato'], 'potato'), S = f.maybe(['salad', 'tomato']);
      var main = pickMain(P);
      return { title: 'Air fryer ' + nice(main.label) + ' with potato wedges' + (S ? ' and ' + nice(S.label) : ''), photo: nice(main.label) + ' with potato wedges',
        parts: [P.m, P.a, B, S], protein: P,
        steps: [BASE_COOK.potato, 'When the potatoes have 12 minutes left, add the seasoned ' + versionsText(P) + ' to the air fryer basket.', S ? vegCook([S]) : '', 'Serve hot.'] };
    } },
    { id: 'bowl', level: 'easy', min: 15, build: function (f) {
      var B = f.need(['couscous', 'rice', 'pasta'], 'couscous'), V = f.many(['salad', 'tomato'], 3, 'tomato'), P = f.proteins(['fish', 'egg', 'veggie'], 'chickpeas', true), L = f.maybe(['lemon']);
      var main = pickMain(P);
      return { title: cap(nice(main.label)) + ' ' + nice(B.label) + ' salad', photo: nice(main.label) + ' ' + nice(B.label) + ' salad',
        parts: [B, P.m, P.a, L].concat(V), protein: P,
        steps: [BASE_COOK[B.type] || BASE_COOK.couscous, 'Let it cool a little. Cut the ' + list(V) + ' into small pieces.', protSteps(P),
          'Mix everything with olive oil, ' + (L ? 'lemon juice' : 'vinegar') + ', salt, pepper and any fresh herbs.'] };
    } },
    { id: 'friedrice', level: 'medium', min: 25, build: function (f) {
      var B = f.need(['rice'], 'rice', { noRotate: true }), V = f.many(['veg'], 2, 'peas'), E = f.need(['egg'], 'eggs', { noRotate: true }), So = f.need(['soy'], 'soy sauce'), P = f.proteins(['fish', 'veggie']);
      return { title: 'Fried rice with ' + list(V) + (P.m && P.m.type !== 'egg' ? ' and ' + nice(P.m.label) : ''), photo: 'vegetable fried rice',
        parts: [B, E, So, P.m, P.a].concat(V), protein: P,
        steps: ['Cook the rice (or use leftover rice — it works even better).', 'In a hot pan or wok with oil, stir-fry the ' + list(V) + ' for 5 minutes.',
          protSteps(P), 'Push to the side, scramble the eggs, then add the rice and the soy sauce. Stir-fry 3–4 minutes and serve.'] };
    } },
    { id: 'curry', level: 'medium', min: 35, build: function (f) {
      var P = f.proteins(['fish', 'veggie'], 'chickpeas', true), C = f.need(['coconut'], 'coconut milk'), V = f.many(['veg', 'tomato'], 2), O = f.maybe(['aroma'], { labels: ['onion', 'shallot'] }), B = f.need(['rice'], 'rice', { noRotate: true });
      var main = pickMain(P);
      return { title: cap(nice(main.label)) + ' coconut curry with rice', photo: nice(main.label) + ' coconut curry',
        parts: [P.m, P.a, C, O, B].concat(V), protein: P,
        steps: [BASE_COOK.rice, 'Fry ' + (O ? 'the ' + nice(O.label) : 'an onion') + ' with garlic and 1–2 teaspoons of curry powder for 3 minutes.',
          V.length ? 'Add the ' + list(V) + ' and cook 5 minutes.' : '', 'Pour in the coconut milk and simmer 10 minutes.',
          P.a && P.m ? 'Split the sauce into two pans: add the ' + nice(P.a.label) + ' (in pieces) to Antoine’s and the ' + nice(P.m.label) + ' to Michelle’s. Simmer until cooked (meat 10 min, fish or chickpeas 5 min).' : 'Add the ' + nice(main.label) + ' and simmer until cooked.',
          'Serve with the rice.'] };
    } },
    { id: 'pizza', level: 'medium', min: 30, build: function (f) {
      var D = f.need(['pizza'], 'pizza dough'), T = f.need(['tomsauce'], 'tomato sauce'), V = f.many(['veg', 'tomato'], 2), C = f.maybe(['cheese']), A = f.maybe(['meat'], { labels: ['ham', 'lardons', 'chicken', 'turkey', 'sausage'] }), M = f.maybe(['fish'], { labels: ['tuna', 'salmon', 'anchovies', 'prawns'] });
      return { title: 'Homemade ' + (V.length ? adj(V) + ' ' : '') + 'pizza', photo: (V.length ? adj([V[0]]) + ' ' : '') + 'pizza',
        parts: [D, T, C, A, M].concat(V), cheese: !!C, extraA: A, extraM: M,
        steps: ['Heat the oven to 230°C. Roll out the dough on its paper on a baking tray.', 'Spread the tomato sauce and add the ' + (V.length ? list(V) : 'vegetables you like') + '.',
          C ? 'Add the ' + nice(C.label) + ' on Michelle’s half only — keep Antoine’s half without cheese.' : '',
          A ? 'Add the ' + nice(A.label) + ' on Antoine’s half.' : '', M ? 'Add the ' + nice(M.label) + ' on Michelle’s half.' : '',
          'Bake 12–15 minutes until the crust is golden.'] };
    } },
    { id: 'soup', level: 'medium', min: 35, build: function (f) {
      var V = f.many(['veg', 'tomato'], 3, 'carrot'), P = f.maybe(['potato']), O = f.maybe(['aroma'], { labels: ['onion', 'leek', 'shallot'] }), C = f.maybe(['cream']), B = f.maybe(['bread']);
      return { title: cap(adj(V)) + ' soup', photo: adj([V[0]]) + ' soup', parts: [O, P, C, B].concat(V),
        steps: ['Chop ' + (O ? 'the ' + nice(O.label) : 'an onion') + ' and soften it in a pot with a little oil for 3 minutes.',
          'Add the ' + list(V) + (P ? ' and the potatoes' : '') + ', cut in pieces. Cover with water (or stock), add salt and pepper.',
          'Simmer 20–25 minutes, then blend with the hand mixer' + (C ? ' and stir in a spoon of cream' : '') + '.', B ? 'Serve with toasted bread.' : 'Serve hot.'] };
    } },
    { id: 'wraps', level: 'medium', min: 20, build: function (f) {
      var T = f.need(['tortilla'], 'tortillas'), P = f.proteins(['fish', 'veggie', 'egg'], 'chickpeas', true), V = f.many(['salad', 'tomato', 'veg'], 2, 'salad leaves'), H = f.maybe(['hummus', 'dairy']);
      var main = pickMain(P);
      return { title: cap(nice(main.label)) + ' wraps with ' + list(V), photo: nice(main.label) + ' wraps', parts: [T, P.m, P.a, H].concat(V), protein: P,
        steps: [protSteps(P), 'Slice the ' + list(V) + '.', 'Warm the tortillas 20 seconds in the microwave.',
          'Spread ' + (H ? 'the ' + nice(H.label) : 'a little mayonnaise or yogurt') + ', add the filling and roll up.'] };
    } },
    { id: 'gratin', level: 'hard', min: 60, build: function (f) {
      var B = f.need(['potato', 'pasta'], 'potato'), C = f.need(['cream', 'milk'], 'cream'), V = f.many(['veg'], 2), Ch = f.maybe(['cheese']), P = f.proteins(['fish']);
      return { title: cap(adj(V.concat([B]))) + ' gratin', photo: (B.type === 'pasta' ? 'pasta' : 'potato') + ' gratin',
        parts: [B, C, Ch, P.m, P.a].concat(V), cheese: !!Ch, protein: P,
        steps: ['Heat the oven to 180°C.', B.type === 'pasta' ? 'Cook the pasta 2 minutes less than the pack says.' : 'Slice the potatoes thinly.',
          V.length ? 'Cook the ' + list(V) + ' in a pan for 5 minutes.' : '', P.a || P.m ? 'Use two small dishes: ' + versionsText(P) + ' (in pieces) go in.' : '',
          'Layer everything in the dish(es), pour over the ' + nice(C.label) + ' seasoned with salt, pepper, garlic and nutmeg.',
          Ch ? 'Top Michelle’s dish with the ' + nice(Ch.label) + ' (none on Antoine’s).' : '', 'Bake 40–45 minutes until golden and tender.'] };
    } },
    { id: 'risotto', level: 'hard', min: 40, build: function (f) {
      var B = f.need(['rice'], 'rice', { noRotate: true }), V = f.many(['veg'], 2, 'mushrooms'), O = f.maybe(['aroma'], { labels: ['onion', 'shallot'] }), Ch = f.maybe(['cheese'], { labels: ['parmesan', 'cheese'] }), Bu = f.maybe(['butter']), P = f.proteins(['fish']);
      return { title: cap(adj(V)) + ' risotto' + (P.m ? ' with ' + nice(P.m.label) : ''), photo: adj([V[0]]) + ' risotto', parts: [B, O, Bu, Ch, P.m, P.a].concat(V), cheese: !!Ch, protein: P,
        steps: ['Heat 1 litre of stock (water + a stock cube) in a pan.', 'Soften ' + (O ? 'the ' + nice(O.label) : 'an onion') + ' in oil, add the rice (about 80 g per person) and stir 1 minute.',
          'Add the stock one ladle at a time, stirring, for 18–20 minutes.', 'Meanwhile cook the ' + list(V) + ' in a pan and add them at the end.', protSteps(P),
          'Finish with ' + (Bu ? 'a knob of butter' : 'a drizzle of olive oil') + (Ch ? ' and the ' + nice(Ch.label) + ' on Michelle’s plate only' : '') + '.'] };
    } },
    { id: 'quiche', level: 'hard', min: 55, build: function (f) {
      var Pa = f.need(['pastry'], 'pastry'), E = f.need(['egg'], 'eggs', { noRotate: true }), C = f.need(['cream', 'milk'], 'cream'), V = f.many(['veg', 'tomato'], 2, 'spinach'), Ch = f.maybe(['cheese']), P = f.proteins(['fish']);
      return { title: cap(adj(V)) + ' quiche' + (P.m ? ' with ' + nice(P.m.label) : ''), photo: adj([V[0]]) + ' quiche', parts: [Pa, E, C, Ch, P.m, P.a].concat(V), cheese: !!Ch, protein: P,
        steps: ['Heat the oven to 180°C. Line a tart tin with the pastry and prick it with a fork.', 'Cook the ' + list(V) + ' in a pan for 5–6 minutes.',
          'Beat 3 eggs with 20 cl of ' + nice(C.label) + ', salt, pepper and nutmeg.', P.a && P.m ? 'Put the ' + nice(P.a.label) + ' on one half (Antoine) and the ' + nice(P.m.label) + ' on the other (Michelle).' : (P.a || P.m ? 'Spread the ' + nice((P.a || P.m).label) + ' over the base.' : ''),
          'Add the vegetables, pour the egg mix' + (Ch ? ', and sprinkle the ' + nice(Ch.label) + ' on Michelle’s half only' : '') + '.', 'Bake 35 minutes until set and golden.'] };
    } },
    { id: 'papillote', level: 'hard', min: 35, build: function (f) {
      var P = f.proteins(['fish'], 'white fish', true), V = f.many(['veg', 'tomato'], 2, 'courgette'), L = f.need(['lemon'], 'lemon'), B = f.maybe(['rice', 'potato', 'couscous']);
      return { title: cap(nice((P.m || P.a).label)) + ' en papillote with ' + list(V), photo: nice((P.m || P.a).label) + ' en papillote', parts: [P.m, P.a, L, B].concat(V), protein: P,
        steps: ['Heat the oven to 200°C.', B ? BASE_COOK[B.type] || '' : '', 'Slice the ' + list(V) + ' thinly and put them on squares of baking paper.',
          'Put ' + versionsText(P) + ' on top, with lemon slices, olive oil, salt, pepper and herbs. Close the parcels tightly.',
          'Bake 15–20 minutes (fish 15, meat 20). Open at the table.'] };
    } },
    { id: 'lasagne', level: 'hard', min: 75, build: function (f) {
      var B = f.need(['pasta'], 'pasta', { noRotate: true }), T = f.need(['tomsauce', 'tomato'], 'tomato sauce'), V = f.many(['veg'], 2, 'spinach'), Mi = f.need(['milk'], 'milk'), Bu = f.maybe(['butter']), P = f.proteins(['veggie', 'fish'], 'lentils');
      return { title: cap(adj(V)) + ' lasagne', photo: adj([V[0]]) + ' lasagne', parts: [B, T, Mi, Bu, P.m, P.a].concat(V), protein: P,
        steps: ['Heat the oven to 180°C.', 'Cook the ' + list(V) + ' with the tomato sauce for 10 minutes.', P.a ? 'In another pan, cook the ' + nice(P.a.label) + ' for Antoine’s side.' : '',
          'White sauce: melt 40 g ' + (Bu ? 'butter' : 'butter or oil') + ', stir in 40 g flour, then whisk in 50 cl of milk until thick. Season with salt, pepper and nutmeg.',
          'Layer pasta sheets, vegetable sauce' + (P.m ? ' (+ ' + nice(P.m.label) + ' on Michelle’s side)' : '') + ' and white sauce, 3 times. End with white sauce.', 'Bake 35–40 minutes.'] };
    } }
  ];
  var LEVEL_NAMES = { easy: 'Easy', medium: 'Medium', hard: 'More effort' };

  function pickMain(P) {
    var c = [P.a, P.m].filter(Boolean);
    c.sort(function (x, y) { return ((y.stock && y.stock.w) || 0) - ((x.stock && x.stock.w) || 0); });
    return c[0] || { label: 'eggs', type: 'egg' };
  }
  function versionsText(P) {
    if (P.a && P.m) return 'the ' + nice(P.a.label) + ' for Antoine and the ' + nice(P.m.label) + ' for Michelle';
    var x = P.m || P.a; return x ? 'the ' + nice(x.label) : 'the protein';
  }
  function protSteps(P) {
    if (!P) return '';
    if (P.a && P.m && P.a.label !== P.m.label) return 'For Antoine: ' + protCook(P.a) + ' For Michelle: ' + protCook(P.m);
    if (P.a && !P.m) return 'For Antoine: ' + protCook(P.a);
    return protCook(P.m || P.a);
  }

  /* ---------- making the ideas ---------- */
  function ideas(stock) {
    var out = [], keys = {};
    DISHES.forEach(function (d) {
      for (var off = 0; off < 3; off++) {
        var f = Filler(stock, off);
        var r; try { r = d.build(f); } catch (e) { console.warn(d.id, e); continue; }
        if (!r) continue;
        var parts = r.parts.filter(Boolean);
        var have = [], buy = [], seenIds = {}, score = 0, main = false;
        parts.forEach(function (p) {
          if (p.buy) { if (buy.indexOf(nice(p.label)) === -1) buy.push(nice(p.label)); return; }
          if (seenIds[p.stock.item.id]) return;
          seenIds[p.stock.item.id] = 1; have.push(p.stock); score += p.stock.w;
          if (['aroma', 'lemon', 'butter', 'milk', 'soy'].indexOf(p.type) === -1) main = true;
        });
        if (!main) continue;
        var key = d.id + '|' + parts.map(function (p) { return p.buy ? 'b:' + p.label : p.stock.item.id; }).sort().join(',');
        if (keys[key]) continue; keys[key] = 1;
        score -= buy.length * 0.9;
        out.push({ id: key, dish: d, level: d.level, min: d.min, title: r.title, photo: r.photo, parts: parts, have: have, buy: buy,
          steps: r.steps.filter(Boolean), protein: r.protein, cheese: !!r.cheese, extraA: r.extraA, extraM: r.extraM, score: score });
      }
    });
    return out;
  }

  /* ---------- photos (Spoonacular, through our private Supabase function) ---------- */
  var PHOTO_KEY = 'plate_photos_v1', photos = {};
  try { photos = JSON.parse(localStorage.getItem(PHOTO_KEY) || '{}') || {}; } catch (e) { photos = {}; }
  var photoWaiting = {};
  function photoFor(q) {
    q = q.toLowerCase();
    if (photos[q] !== undefined) return Promise.resolve(photos[q]);
    if (photoWaiting[q]) return photoWaiting[q];
    var sb = window.kitchenSb;
    if (!sb) return Promise.resolve('');
    photoWaiting[q] = sb.functions.invoke('recipes', { body: { action: 'photo', query: q } }).then(function (r) {
      var url = (r.data && r.data.image) || '';
      if (!r.error) { photos[q] = url; try { localStorage.setItem(PHOTO_KEY, JSON.stringify(photos)); } catch (e) {} }
      delete photoWaiting[q];
      return url;
    }, function () { delete photoWaiting[q]; return ''; });
    return photoWaiting[q];
  }
  function fillPhotos(root) {
    root.querySelectorAll('img[data-q]').forEach(function (img) {
      var q = img.getAttribute('data-q');
      photoFor(q).then(function (url) {
        if (url) { img.src = url; return; }
        var simple = q.split(' with ')[0].split(' ').slice(-2).join(' ');
        if (simple !== q) photoFor(simple).then(function (u2) { if (u2) img.src = u2; else img.classList.add('nophoto'); });
        else img.classList.add('nophoto');
      });
    });
  }

  /* ---------- view ---------- */
  var seen = {}, lastPicked = [], results = {};

  function pick(list, n) {
    var levels = { easy: [], medium: [], hard: [] };
    list.forEach(function (r) { levels[r.level].push(r); });
    var out = {};
    Object.keys(levels).forEach(function (lv) {
      var fresh = levels[lv].filter(function (r) { return !seen[r.id]; });
      if (fresh.length < n) { levels[lv].forEach(function (r) { delete seen[r.id]; }); fresh = levels[lv]; }
      var chosen = [], dishes = {};
      fresh.forEach(function (r) { if (chosen.length < n && !dishes[r.dish.id]) { chosen.push(r); dishes[r.dish.id] = 1; } });
      out[lv] = chosen;
    });
    return out;
  }

  function short(s) { s = String(s || ''); return s.length > 24 ? s.slice(0, 22) + '…' : s; }

  function versionsLine(r) {
    var P = r.protein;
    if (P && P.a && P.m && P.a.label !== P.m.label) return '<span class="r-ver">Antoine: ' + esc(nice(P.a.label)) + ' · Michelle: ' + esc(nice(P.m.label)) + '</span>';
    if (P && P.a && !P.m) return '<span class="r-ver">+ ' + esc(nice(P.a.label)) + ' for Antoine</span>';
    if (r.extraA) return '<span class="r-ver">+ ' + esc(nice(r.extraA.label)) + ' for Antoine</span>';
    return '';
  }

  function card(r) {
    var usedTxt = r.have.slice().sort(function (a, b) { return b.w - a.w; }).slice(0, 3).map(function (s) {
      var w = whenText(s.days);
      return w ? '<b>' + esc(short(s.item.name)) + ' (' + w + ')</b>' : esc(short(s.item.name));
    }).join(', ');
    var buy = r.buy.length ? '<span class="r-miss">Buy: <b>' + esc(r.buy.join(', ')) + '</b></span>' : '';
    return '<button class="r-card" data-id="' + esc(r.id) + '" type="button">' +
      '<img data-q="' + esc(r.photo) + '" alt="" loading="lazy">' +
      '<span class="r-info"><span class="r-name">' + esc(r.title) + '</span>' + versionsLine(r) +
      (usedTxt ? '<span class="r-meta">Uses ' + usedTxt + '</span>' : '') + buy +
      (r.cheese ? '<span class="tag warn" style="justify-self:start">Cheese: not for Antoine</span>' : '') +
      '</span></button>';
  }

  function groups(byLevel) {
    return ['easy', 'medium', 'hard'].filter(function (lv) { return byLevel[lv].length; }).map(function (lv) {
      return '<div><p class="r-level">' + LEVEL_NAMES[lv] + '</p><div class="r-row">' + byLevel[lv].map(card).join('') + '</div></div>';
    }).join('');
  }

  function render() {
    if ($('#tab-recipes').hidden) return;
    var stock = kitchen();
    var all = (window.kitchenItems || []).filter(function (it) { return Number(it.quantity) > 0; });
    var soon = all.map(function (it) { return { it: it, d: daysLeft(it.expiry) }; }).filter(function (x) { return x.d !== null && x.d >= 0 && x.d <= 3; }).sort(function (a, b) { return a.d - b.d; });
    $('#r-soon').hidden = !soon.length;
    $('#r-soon').innerHTML = '<b>Use soon:</b> ' + soon.map(function (x) { return esc(short(x.it.name)) + ' (' + whenText(x.d) + ')'; }).join(', ');

    if (!stock.length) {
      $('#r-status').textContent = 'Add some food to your kitchen first (vegetables, fish, meat, eggs, rice, pasta…), then come back here for ideas.';
      $('#r-ready-wrap').hidden = $('#r-buy-wrap').hidden = true;
      return;
    }
    $('#r-status').textContent = '';
    var list = ideas(stock);
    results = {}; list.forEach(function (r) { results[r.id] = r; });
    var byScore = function (a, b) { return b.score - a.score; };
    var ready = list.filter(function (r) { return !r.buy.length; }).sort(byScore);
    var buy = list.filter(function (r) { return r.buy.length && r.buy.length <= 3; }).sort(byScore);
    var pr = pick(ready, PER_LEVEL), pb = pick(buy, PER_LEVEL);
    lastPicked = [];
    [pr, pb].forEach(function (g) { Object.keys(g).forEach(function (lv) { g[lv].forEach(function (r) { lastPicked.push(r.id); }); }); });
    var readyHtml = groups(pr), buyHtml = groups(pb);
    $('#r-ready-wrap').hidden = !readyHtml; $('#r-ready').innerHTML = readyHtml;
    $('#r-buy-wrap').hidden = !buyHtml; $('#r-buy').innerHTML = buyHtml;
    if (!readyHtml && !buyHtml) $('#r-status').textContent = 'No idea yet. Add a few more things to your kitchen.';
    fillPhotos($('#tab-recipes'));
  }

  $('#r-more').addEventListener('click', function () {
    lastPicked.forEach(function (id) { seen[id] = 1; });
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- recipe sheet ---------- */
  function openRecipe(id) {
    var r = results[id]; if (!r) return;
    var img = $('#rc-img'); img.removeAttribute('src'); img.classList.remove('nophoto');
    img.setAttribute('data-q', r.photo);
    fillPhotos($('#recipe'));
    $('#rc-title').textContent = r.title;
    $('#rc-tags').innerHTML = '<span class="tag ok">' + LEVEL_NAMES[r.level] + '</span><span class="tag">About ' + r.min + ' min</span>' +
      (r.buy.length ? '<span class="tag warn">Buy ' + r.buy.length + '</span>' : '<span class="tag ok">You have everything</span>');
    var notes = [];
    var P = r.protein;
    if (P && P.a && P.m && P.a.label !== P.m.label) notes.push('Two versions: ' + nice(P.a.label) + ' for Antoine, ' + nice(P.m.label) + ' for Michelle.');
    if (r.cheese) notes.push('Has cheese: keep Antoine’s portion without it.');
    $('#rc-note').hidden = !notes.length; $('#rc-note').textContent = notes.join(' ');
    var rows = r.parts.map(function (p) {
      if (p.buy) return '<li class="buy"><span class="dot"></span><span>' + esc(cap(nice(p.label))) + '<span class="lbl">To buy</span></span><span class="qty"></span></li>';
      var w = whenText(p.stock.days);
      return '<li class="have"><span class="dot"></span><span>' + esc(cap(nice(p.label))) + '<span class="from">You have: ' + esc(p.stock.item.name) + (w ? ' · ' + w : '') + '</span></span><span class="qty"></span></li>';
    });
    rows.push('<li class="staple"><span class="dot"></span><span>Oil, salt, pepper, spices<span class="from">Cupboard</span></span><span class="qty"></span></li>');
    $('#rc-ings').innerHTML = rows.join('');
    $('#rc-steps').innerHTML = r.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    $('#rc-links').innerHTML = '';
    $('#recipe').hidden = false;
    $('#recipe .recipe-card').scrollTop = 0;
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
  window.__recipes = { kitchen: kitchen, ideas: ideas, conceptsOf: conceptsOf, norm: norm };
})();
