// SPDX-License-Identifier: AGPL-3.0-or-later
// Scottish Mines: blocks, things, recipes, creatures and the castle's levels.
// Copyright (C) 2026 Carol and Josh (jhdrummer3).
// All names, places and creatures of the game are original.
"use strict";
var TKW = (function () {
var VERSION = "1.1.1", APP_NAME = "Scottish Mines";
var W = 32, H = 16, G = 5;   // the land is 32 by 32 blocks, 16 high; the grass is at height 5
// ---- Blocks: [key, name, color, digging tool (0 hand, 1 wooden pick, 2 stone pick, 3 iron pick, 9 never), what you get, flags, material]
// Flags: s = solid, o = you cannot see through it, p = a small thing you can walk through. Never change the order: saved games use it.
var LIST = [
  ["air", "air", [0, 0, 0], 9, null, "", ""],
  ["oldrock", "old rock", [52, 50, 58], 9, null, "so", "stone"],
  ["grass", "grass", [92, 158, 62], 0, "dirt", "so", "grass"],
  ["dirt", "dirt", [128, 92, 60], 0, "dirt", "so", "dirt"],
  ["stone", "stone", [128, 130, 134], 1, "stone", "so", "stone"],
  ["castle", "castle stone", [168, 160, 146], 1, "castle", "so", "stone"],
  ["mossy", "mossy castle stone", [128, 146, 112], 1, "castle", "so", "stone"],
  ["wall", "enchanted wall", [112, 102, 130], 9, null, "so", "stone"],
  ["gate", "castle gate", [92, 66, 48], 9, null, "so", "wood"],
  ["log", "pine log", [116, 82, 50], 0, "log", "so", "wood"],
  ["leaves", "pine branches", [48, 112, 56], 0, "sapling?", "so", "grass"],
  ["planks", "planks", [186, 144, 88], 0, "planks", "so", "wood"],
  ["sand", "sand", [222, 206, 150], 0, "sand", "so", "sand"],
  ["water", "water", [48, 112, 184], 9, null, "", "water"],
  ["coal", "coal in the rock", [70, 70, 74], 1, "coal", "so", "stone"],
  ["iron", "iron in the rock", [176, 140, 118], 2, "iron", "so", "stone"],
  ["gold", "gold in the rock", [226, 190, 70], 3, "gold", "so", "stone"],
  ["crystal", "purple crystal", [168, 96, 214], 3, "crystal", "so", "glass"],
  ["glass", "glass", [196, 228, 238], 0, "glass", "s", "glass"],
  ["torch", "torch", [255, 190, 70], 0, "torch", "p", "wood"],
  ["lantern", "lantern", [255, 214, 120], 0, "lantern", "p", "stone"],
  ["wool", "wool block", [236, 232, 222], 0, "wool", "so", "grass"],
  ["tartan", "tartan block", [168, 40, 52], 0, "tartan", "so", "grass"],
  ["banner", "tartan banner", [168, 40, 52], 0, "banner", "p", "grass"],
  ["thatch", "thatch", [204, 176, 92], 0, "thatch", "so", "grass"],
  ["heather", "heather", [164, 92, 176], 0, "heather", "p", "grass"],
  ["thistle", "thistle", [142, 78, 188], 0, "thistle", "p", "grass"],
  ["bush", "berry bush", [70, 130, 60], 0, "berries", "p", "grass"],
  ["oats", "ripe oats", [214, 190, 98], 0, "oats", "p", "grass"],
  ["sprout", "young oats", [120, 176, 80], 0, "oats", "p", "grass"],
  ["sapling", "young pine", [60, 128, 62], 0, "sapling", "p", "grass"],
  ["door", "closed door", [150, 104, 60], 0, "door", "so", "wood"],
  ["dooropen", "open door", [150, 104, 60], 0, "door", "p", "wood"],
  ["ladder", "ladder", [176, 134, 80], 0, "ladder", "p", "wood"],
  ["chest", "treasure chest", [170, 112, 48], 9, null, "so", "wood"],
  ["emptychest", "empty chest", [150, 106, 62], 0, "planks", "so", "wood"],
  ["qstone", "question stone", [92, 72, 168], 9, null, "so", "stone"],
  ["donestone", "sleeping question stone", [96, 98, 118], 9, null, "so", "stone"],
  ["bench", "workbench", [158, 110, 66], 0, "bench", "so", "wood"],
  ["hearth", "hearth", [126, 84, 72], 1, "hearth", "so", "stone"],
  ["bed", "bed", [186, 60, 70], 0, "bed", "so", "wood"],
  ["shelf", "bookshelf", [146, 92, 54], 0, "shelf", "so", "wood"],
  ["bell", "castle bell", [212, 166, 60], 0, "bell", "so", "bell"],
  ["slate", "slate", [84, 94, 112], 1, "slate", "so", "stone"]
];
var B = {}, BLOCKS = LIST.map(function (a, i) {
  B[a[0]] = i;
  return { id: i, key: a[0], name: a[1], c: a[2], tier: a[3], drop: a[4], solid: a[5].indexOf("s") >= 0, opaque: a[5].indexOf("o") >= 0, plant: a[5].indexOf("p") >= 0, mat: a[6] };
});
// ---- Things in the pack. Blocks you can carry have the same key as the block.
var ITEMS = {
  log: "pine log", planks: "planks", stick: "stick", dirt: "dirt", stone: "stone", castle: "castle stone", slate: "slate", sand: "sand", glass: "glass", coal: "coal", iron: "iron ore", gold: "gold ore",
  ironbar: "iron bar", goldbar: "gold bar", crystal: "purple crystal", torch: "torch", lantern: "lantern", wool: "wool", tartan: "tartan block", banner: "tartan banner", thatch: "thatch",
  heather: "heather", thistle: "thistle", berries: "berries", oats: "oats", sapling: "young pine", nut: "hazelnut", egg: "egg", milk: "jug of milk", bannock: "bannock", porridge: "bowl of porridge", cake: "berry cake",
  paper: "paper", door: "door", ladder: "ladder", bench: "workbench", hearth: "hearth", bed: "bed", shelf: "bookshelf", bell: "castle bell", moondust: "moon dust",
  pick1: "wooden pick", pick2: "stone pick", pick3: "iron pick", pick4: "crystal pick", sword1: "wooden sword", sword2: "iron sword", axe: "woodcutter's axe", crown: "Crown of Thistle Keep"
};
var PLURAL = { berries: "berries", planks: "planks", oats: "oats", sand: "sand", dirt: "dirt", stone: "stone", castle: "castle stone", slate: "slate", glass: "glass", coal: "coal", iron: "iron ore", gold: "gold ore", wool: "wool", heather: "heather", thatch: "thatch", paper: "paper",
  moondust: "moon dust", torch: "torches", bench: "workbenches", milk: "jugs of milk", porridge: "bowls of porridge", bookshelf: "bookshelves", shelf: "bookshelves" };
// Placing one of these puts the block down. "oats" plants young oats.
var PLACE = {}; ["log", "planks", "dirt", "stone", "castle", "slate", "sand", "glass", "torch", "lantern", "wool", "tartan", "banner", "thatch", "heather", "thistle", "sapling", "door", "ladder", "bench", "hearth", "bed", "shelf", "bell"].forEach(function (k) { PLACE[k] = B[k]; });
PLACE.oats = B.sprout; PLACE.berries = B.bush;
var FOOD = { berries: 2, nut: 2, egg: 1, milk: 3, bannock: 5, porridge: 6, cake: 9 };
var TOOLS = ["pick1", "pick2", "pick3", "pick4", "sword1", "sword2", "axe", "crown"];
// ---- Recipes: [what, how many, needs, where (bench, hearth or nothing), sound]
var RECIPES = [
  ["planks", 4, { log: 1 }, ""], ["stick", 4, { planks: 2 }, ""], ["bench", 1, { planks: 4 }, ""],
  ["torch", 4, { stick: 1, coal: 1 }, ""],
  ["pick1", 1, { planks: 3, stick: 2 }, "bench"], ["pick2", 1, { stone: 3, stick: 2 }, "bench"], ["pick3", 1, { ironbar: 3, stick: 2 }, "bench"], ["pick4", 1, { crystal: 3, stick: 2 }, "bench"],
  ["axe", 1, { stone: 2, stick: 2 }, "bench"], ["sword1", 1, { planks: 2, stick: 1 }, "bench"], ["sword2", 1, { ironbar: 2, stick: 1 }, "bench"],
  ["hearth", 1, { stone: 6 }, "bench"], ["castle", 4, { stone: 4 }, ""], ["door", 1, { planks: 4 }, "bench"], ["ladder", 4, { stick: 5 }, "bench"],
  ["bed", 1, { wool: 3, planks: 3 }, "bench"], ["tartan", 2, { wool: 1, heather: 1 }, ""], ["banner", 1, { tartan: 1, stick: 1 }, "bench"], ["thatch", 2, { oats: 2 }, ""],
  ["paper", 2, { oats: 1 }, ""], ["shelf", 1, { planks: 4, paper: 2 }, "bench"],
  ["ironbar", 1, { iron: 1, coal: 1 }, "hearth"], ["goldbar", 1, { gold: 1, coal: 1 }, "hearth"], ["glass", 2, { sand: 2, coal: 1 }, "hearth"], ["lantern", 1, { ironbar: 1, torch: 1 }, "bench"],
  ["bannock", 2, { oats: 3 }, "hearth"], ["porridge", 1, { oats: 2, milk: 1 }, "hearth"], ["cake", 1, { oats: 3, egg: 1, milk: 1, berries: 2 }, "hearth"],
  ["bell", 1, { ironbar: 2, goldbar: 1 }, "bench"], ["crown", 1, { goldbar: 3, crystal: 3, thistle: 1 }, "bench"]
].map(function (r) { return { id: r[0], n: r[1], need: r[2], at: r[3] }; });
// ---- Creatures
var MOBS = {
  sheep: { name: "sheep", sound: "sheep", c: "farm" }, cow: { name: "Highland cow", sound: "cow", c: "farm" }, hen: { name: "hen", sound: "hen", c: "farm" }, squirrel: { name: "red squirrel", sound: "squirrel", c: "wild" },
  puffin: { name: "puffin", sound: "puffin", c: "wild" }, bogle: { name: "bogle", sound: "bogle", c: "bogle" }, piper: { name: "Hamish the ghost piper", sound: "piper", c: "friend" }, nessa: { name: "Nessa the loch monster", sound: "nessa", c: "friend" }
};
// ---- Goals: k is what is counted (see count() in keep.js).
function goal(k, n, text, tip) { return { k: k, n: n, text: text, tip: tip }; }
var LEVELS = [
  { id: 0, name: "The Practice Meadow", topic: "castles", ask: 1, need: 1, goals: [], story: "", end: "" },
  { id: 1, name: "The Glen", topic: "nature", ask: 5, need: 4,
    story: "Long ago, Thistle Keep was the grandest castle in the Highlands. Then the bogles, who are cheeky little night spirits, tumbled its walls and hid its crown. Now you, a young builder, have come to put it right. You stand in a green glen. Pines sigh in the wind, and sheep call from the hill. The first gate is to the north.",
    goals: [goal("get:log", 4, "Gather 4 pine logs", "Find a pine log with N, walk there with J, and dig with X."), goal("make:bench", 1, "Make a workbench", "Press C to craft. Turn logs into planks, then 4 planks into a workbench."), goal("make:pick1", 1, "Make a wooden pick", "Put your workbench down with P. Then craft sticks from planks, and the pick next to the workbench."), goal("stone", 1, "Answer 1 question stone", "Find a question stone with N, walk there with J, and press Enter.")],
    end: "The first gate groans open. A small black terrier trots through it, sits down on your foot, and will not leave. His tag says Biscuit. From now on, Biscuit barks when a bogle is near." },
  { id: 2, name: "The Moat", topic: "castles", ask: 5, need: 4,
    story: "Dark water glitters in front of you: the old moat. The drawbridge is gone, so you will have to build your own way across. Ducks grumble in the reeds. Beyond the water stands the gatehouse, with one tower on each side.",
    goals: [goal("get:stone", 8, "Dig 8 stone", "Boulders stand in the grass. You need a wooden pick to dig stone."), goal("make:pick2", 1, "Make a stone pick", "It takes 3 stone and 2 sticks, next to a workbench."), goal("bridge", 3, "Put 3 blocks in the water to make a bridge", "Face the moat. Press Page Down once to look at the ground ahead, then P to put a block in the water. Cross between the two towers, where the gate is straight ahead of you."), goal("stone", 2, "Answer 2 question stones", "Find them with N.")],
    end: "You step off your own bridge and through the gatehouse. High above, a rusty chain swings and claps against the stone, like slow applause." },
  { id: 3, name: "The Courtyard", topic: "clans", ask: 5, need: 4,
    story: "Weeds push between the stones of the great courtyard. There is a well, a tumbledown stable and a flock of very confused sheep. Clans once met here in all their colors. It gets dark in the courtyard, so you will want light, and a bed.",
    goals: [goal("get:wool", 3, "Gather 3 wool", "Walk up to a sheep and press Enter to shear it. It does not hurt, and the wool grows back."), goal("make:bed", 1, "Make a bed", "It takes 3 wool and 3 planks, next to a workbench. Put it down and press Enter on it to sleep."), goal("place:torch", 4, "Light 4 torches", "Craft torches from a stick and coal. Dark boulders hold coal. Put the torches down with P."), goal("stone", 2, "Answer 2 question stones", "Find them with N.")],
    end: "Warm torchlight fills the courtyard for the first time in a hundred years. Somewhere inside the walls, a set of bagpipes answers." },
  { id: 4, name: "The Great Hall", topic: "music", ask: 5, need: 4,
    story: "You walk into the Great Hall. The roof is long gone, and clouds sail where the beams used to be. A long table still stands in the middle. There are gaps in the walls, and the hooks where the banners hung are empty.",
    goals: [goal("place:castle", 8, "Set 8 castle stones", "Craft castle stone from 4 stone. Then put 8 of them down, in the gaps or wherever you like."), goal("place:banner", 2, "Hang 2 tartan banners", "Wool and heather make tartan. A tartan block and a stick make a banner."), goal("stone", 3, "Answer 3 question stones", "Find them with N.")],
    end: "The banners stir, though there is no wind. For a moment you hear a hundred feet dancing, a fiddle, and somebody laughing. Then the inner door opens." },
  { id: 5, name: "The Kitchen Garden", topic: "food", ask: 5, need: 4,
    story: "Something smells of thyme and wet earth. The kitchen garden has gone wild, but the oats still grow in rows and the hens still boss everybody about. The old kitchen has a cold hearth. You are hungry, and so are the ghosts.",
    goals: [goal("get:oats", 5, "Pick 5 oats", "Walk to the ripe oats and press X."), goal("get:milk", 1, "Milk a Highland cow", "Walk up to a cow and press Enter."), goal("make:porridge", 1, "Cook a bowl of porridge", "It takes 2 oats and 1 jug of milk, next to a hearth. There is one in the kitchen."), goal("make:bannock", 2, "Bake 2 bannocks", "It takes 3 oats, next to a hearth."), goal("stone", 2, "Answer 2 question stones", "Find them with N.")],
    end: "The smell of baking drifts down the hall. A row of empty bowls that you did not put there is waiting by the door. You fill them. When you look again, they have been licked clean." },
  { id: 6, name: "The Dungeon", topic: "history", ask: 5, need: 4, dark: true,
    story: "Down the steps it is cool and dark, and water drips. The dungeon is a maze of rooms cut in the rock. Iron glints in the walls. And from every corner comes giggling: the bogles live here. They pinch, but one good tap makes them vanish in a puff of moon dust.",
    goals: [goal("get:iron", 5, "Dig 5 iron ore", "Iron needs a stone pick. Find it with N."), goal("make:pick3", 1, "Make an iron pick", "Melt iron with coal into iron bars, next to a hearth. Then 3 bars and 2 sticks make the pick, next to a workbench."), goal("shoo", 3, "Shoo 3 bogles", "Face a bogle and press X until it vanishes."), goal("stone", 2, "Answer 2 question stones", "Find them with N.")],
    end: "The last giggle fades. Fresh air pours down a stair you had not noticed, and it smells of water and wide open sky." },
  { id: 7, name: "The Loch", topic: "lochs", ask: 5, need: 4,
    story: "Mist lies on a silver loch behind the castle. There is a small island in the middle, and something on it sparkles. Puffins waddle on the sand. Then a ring spreads on the still water, and a long neck rises near the shore. She looks shy. She also looks hungry.",
    goals: [goal("get:sand", 4, "Gather 4 sand", "Sand lies all around the loch."), goal("make:glass", 2, "Make 2 glass", "It takes 2 sand and 1 coal, next to a hearth."), goal("feed", 1, "Feed Nessa the loch monster", "Find Nessa with N and walk to the shore with J. Press Enter with some food in your pack."), goal("stone", 2, "Answer 2 question stones", "One of them may need a bridge.")],
    end: "Nessa hums, a sound so low that you feel it in your boots. She swims to the far shore, looks back once, and the mist opens like a curtain. There is the gate." },
  { id: 8, name: "The Secret Library", topic: "books", ask: 5, need: 4,
    story: "Behind the gate is a room that no map shows. Shelf after shelf climbs into the dark, and the air smells of paper and candle wax. Some shelves have fallen. The question stones here hum softly, as if they are reading to themselves.",
    goals: [goal("get:slate", 4, "Dig 4 slate", "Slate lies in blue-gray boulders outside the library."), goal("place:shelf", 2, "Put up 2 bookshelves", "Make paper from oats. A bookshelf takes 4 planks and 2 paper, next to a workbench."), goal("place:lantern", 1, "Light 1 lantern", "It takes 1 iron bar and 1 torch, next to a workbench."), goal("stone", 4, "Answer 4 question stones", "Find them with N.")],
    end: "One book slides itself off the shelf and opens at your feet. It is empty, except for a title in fresh ink. The title is your name." },
  { id: 9, name: "The Battlements", topic: "places", ask: 5, need: 4,
    story: "You come out into wind and light. The battlements! Two watchtowers rise over the wall. From up there people could once see the whole Highlands, and a great bell called everybody home. The bell is gone, but there is gold in the rock.",
    goals: [goal("high", 1, "Climb to height 11 or more", "Find the ladder with N. Walk into it, then press Space to climb. You can also build a stair of blocks."), goal("make:bell", 1, "Make a castle bell", "It takes 2 iron bars and 1 gold bar. Gold needs an iron pick."), goal("ring", 1, "Ring the bell", "Put the bell down with P, then press Enter on it."), goal("stone", 2, "Answer 2 question stones", "Find them with N.")],
    end: "The bell rolls out over glen and loch. Far below, one light answers, and then ten, and then more than you can count. People are coming home." },
  { id: 10, name: "The Crown Chamber", topic: "treasure", ask: 8, need: 6, dark: true,
    story: "This is the heart of the mountain, under the keep. Purple crystals light the walls, and every step you take rings like a glass. This is where the bogles hid the crown. They broke it, of course. So you will make a new one.",
    goals: [goal("get:crystal", 3, "Dig 3 purple crystals", "Crystals need an iron pick."), goal("get:gold", 3, "Dig 3 gold ore", "Gold needs an iron pick."), goal("make:crown", 1, "Make the Crown of Thistle Keep", "It takes 3 gold bars, 3 crystals and 1 thistle, next to a workbench. Thistles grow here in the dark."), goal("stone", 3, "Answer 3 question stones", "Find them with N.")],
    end: "The last gate opens on the throne room. The hall is full: neighbors, ghosts, sheep, and even the bogles, scrubbed clean and trying to look sorry. You set the crown on the empty throne, and Hamish the piper plays. Then everybody turns to you. A castle does not need a king, says Hamish. It needs a keeper. Thistle Keep is yours." }
];
var FREE = { id: 99, name: "Free Build", topic: null, ask: 0, need: 0, goals: [], free: true, story: "This land is yours. Every block is free, nothing can hurt you, and you can fly.", end: "" };
function levelOf(id) { return id === 99 ? FREE : LEVELS[id]; }

// ---- Making the land. The same seed always makes the same land, so only your changes are saved.
function makeRng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function at(x, y, z) { return x + z * W + y * W * W; }
function inside(x, y, z) { return x >= 0 && z >= 0 && y >= 0 && x < W && z < W && y < H; }
function build(id, seed) {
  var L = levelOf(id), r = makeRng(seed), C = new Uint8Array(W * W * H), ents = [], regions = [];
  var keep = {};   // columns that must stay clear
  var ri = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
  var set = function (x, y, z, b) { if (inside(x, y, z)) C[at(x, y, z)] = b; };
  var get = function (x, y, z) { return inside(x, y, z) ? C[at(x, y, z)] : B.oldrock; };
  var box = function (x0, y0, z0, x1, y1, z1, b) { for (var y = y0; y <= y1; y++) for (var z = z0; z <= z1; z++) for (var x = x0; x <= x1; x++) set(x, y, z, b); };
  var rim = function (x0, y0, z0, x1, y1, z1, b) { box(x0, y0, z0, x1, y1, z0, b); box(x0, y0, z1, x1, y1, z1, b); box(x0, y0, z0, x0, y1, z1, b); box(x1, y0, z0, x1, y1, z1, b); };
  var top = function (x, z) { for (var y = H - 1; y > 0; y--) if (BLOCKS[get(x, y, z)].solid || get(x, y, z) === B.water) return y; return 0; };
  // Under a rock roof, the floor is what counts (a wall counts as too high).
  var floor = function (x, z) { return L.dark ? (get(x, G + 1, z) === B.air || BLOCKS[get(x, G + 1, z)].plant ? G : 12) : top(x, z); };
  var region = function (name, x0, z0, x1, z1) { regions.push({ name: name, x0: x0, z0: z0, x1: x1, z1: z1 }); };
  var reserve = function (x0, z0, x1, z1) { for (var z = z0; z <= z1; z++) for (var x = x0; x <= x1; x++) keep[x + "," + z] = 1; };
  // A free place on open ground, away from other things.
  var spot = function (area, gap) {
    for (var t = 0; t < 900; t++) {
      var x = ri(area[0], area[2]), z = ri(area[1], area[3]), ok = true, g = floor(x, z);
      if (keep[x + "," + z] || (get(x, g, z) !== B.grass && get(x, g, z) !== B.sand && get(x, g, z) !== B.stone && get(x, g, z) !== B.slate && get(x, g, z) !== B.castle) || g > 9) continue;
      for (var dz = -gap; dz <= gap && ok; dz++) for (var dx = -gap; dx <= gap && ok; dx++) { var xx = x + dx, zz = z + dz; if (xx < 1 || zz < 3 || xx > W - 2 || zz > W - 2 || keep[xx + "," + zz] || Math.abs(floor(xx, zz) - g) > 1 || get(xx, floor(xx, zz) + 1, zz) !== B.air) ok = false; }
      if (ok) return [x, g + 1, z];
    }
    return null;
  };
  var ALL = [2, 5, W - 3, W - 3];
  var scatter = function (n, area, gap, fn) { var done = 0; for (var i = 0; i < n; i++) { var p = spot(area || ALL, gap); if (p) { fn(p[0], p[1], p[2]); done++; } } return done; };
  var put = function (b) { return function (x, y, z) { set(x, y, z, b); }; };
  var tree = function (x, y, z) {
    var h = ri(3, 4);
    for (var dy = 2; dy <= h; dy++) for (var dz = -1; dz <= 1; dz++) for (var dx = -1; dx <= 1; dx++) if (dy < h || !(dx && dz)) if (get(x + dx, y + dy, z + dz) === B.air) set(x + dx, y + dy, z + dz, B.leaves);
    for (var i = 0; i < h; i++) set(x, y + i, z, B.log);
    set(x, y + h, z, B.leaves); set(x, y + h + 1, z, B.leaves);
    reserve(x - 1, z - 1, x + 1, z + 1);
  };
  var boulder = function (b, other) { return function (x, y, z) { set(x, y, z, b); set(x + 1, y, z, b); set(x, y, z + 1, other || b); set(x + 1, y, z + 1, b); set(x, y + 1, z, b); reserve(x - 1, z - 1, x + 2, z + 2); }; };
  var mob = function (k) { return function (x, y, z) { ents.push({ k: k, x: x, y: y, z: z }); }; };
  // The ground
  var x, y, z, a1 = r() * 6, a2 = r() * 6, hilly = id === 1 || id === 7 || id === 99;
  for (z = 0; z < W; z++) for (x = 0; x < W; x++) {
    var g = G;
    if (hilly && z > 7 && z < 27) { var n = Math.sin(x * 0.33 + a1) + Math.cos(z * 0.37 + a2); if (n > 1.0) g = G + 1; if (n > 1.55) g = G + 2; }
    set(x, 0, z, B.oldrock);
    for (y = 1; y < g; y++) set(x, y, z, y < g - 1 ? B.stone : B.dirt);
    set(x, g, z, B.grass);
  }
  for (var o = 0; o < 26; o++) { var oy = ri(1, 3), ox = ri(1, W - 3), oz = ri(1, W - 3), ob = [B.coal, B.coal, B.iron, B.iron, B.gold, B.crystal, B.slate][o % 7]; for (var q = 0; q < 4; q++) set(ox + ri(0, 1), oy, oz + ri(0, 1), ob); }
  // The gate wall, to the north
  if (id !== 99) {
    box(0, G + 1, 0, W - 1, G + 6, 2, B.wall); for (x = 0; x < W; x += 2) set(x, G + 7, 2, B.wall);
    box(15, G + 1, 2, 16, G + 2, 2, B.gate); reserve(13, 3, 18, 4); region("the castle gate", 12, 3, 19, 5);
  }
  var start = { x: 15, z: 27, f: 0 };
  reserve(14, 25, 18, 28);
  var piperAt = [17, 26];
  // ---- Each level
  if (id === 0) {
    region("the practice meadow", 0, 6, W - 1, W - 1);
    [[15, 22], [12, 23], [18, 23], [11, 19], [20, 20]].forEach(function (t) { tree(t[0], G + 1, t[1]); });
    set(16, G + 1, 12, B.qstone); reserve(15, 11, 17, 13); scatter(6, null, 0, put(B.heather)); scatter(3, null, 0, put(B.bush)); scatter(2, null, 1, mob("sheep"));
    piperAt = null;
  } else if (id === 1) {
    region("the pine wood", 0, 8, 12, 20); region("the sheep hill", 20, 8, 31, 20); region("the glen", 0, 5, 31, 31);
    scatter(9, [2, 6, 13, 24], 1, tree); scatter(3, [16, 8, 29, 24], 1, tree); scatter(3, null, 2, boulder(B.stone)); scatter(1, null, 2, boulder(B.coal, B.stone));
    scatter(3, [18, 8, 29, 22], 0, mob("sheep")); scatter(2, null, 0, mob("cow")); scatter(1, null, 0, mob("squirrel"));
  } else if (id === 2) {
    region("the gatehouse", 0, 3, 31, 6); region("the moat", 0, 7, 31, 9); region("the meadow by the moat", 0, 10, 31, 31);
    box(0, G - 1, 7, W - 1, G, 9, B.water); reserve(0, 3, 31, 10);
    [8, 20].forEach(function (tx) { box(tx, G + 1, 3, tx + 3, G + 5, 6, B.castle); box(tx + 1, G + 1, 4, tx + 2, G + 5, 5, B.air); box(tx + 1, G + 1, 6, tx + 1, G + 2, 6, B.air); set(tx + 3, G + 3, 6, B.mossy); });
    scatter(7, null, 1, tree); scatter(4, null, 2, boulder(B.stone, B.coal)); scatter(2, null, 0, mob("cow")); scatter(2, null, 0, mob("hen"));
  } else if (id === 3) {
    region("the stable", 22, 9, 28, 14); region("the old well", 13, 14, 18, 19); region("the courtyard", 0, 3, 31, 31);
    for (z = 6; z < 30; z++) for (x = 13; x < 19; x++) set(x, G, z, (x * 7 + z * 3) % 5 ? B.castle : B.mossy);
    rim(14, G + 1, 15, 17, G + 1, 18, B.mossy); box(15, G - 1, 16, 16, G, 17, B.water); reserve(13, 14, 18, 19);
    rim(22, G + 1, 9, 28, G + 3, 14, B.planks); box(24, G + 1, 14, 25, G + 2, 14, B.air); box(22, G + 4, 9, 28, G + 4, 14, B.thatch); box(26, G + 4, 11, 27, G + 4, 12, B.air); reserve(21, 8, 29, 16);
    set(27, G + 1, 10, B.chest);
    scatter(5, null, 1, tree); scatter(3, null, 2, boulder(B.stone, B.coal)); scatter(2, null, 2, boulder(B.coal, B.stone)); scatter(6, null, 0, mob("sheep")); scatter(2, null, 0, mob("hen"));
  } else if (id === 4) {
    region("the Great Hall", 6, 6, 25, 21); region("the hall yard", 0, 3, 31, 31);
    box(6, G, 6, 25, G, 21, B.castle); rim(6, G + 1, 6, 25, G + 4, 21, B.castle); box(15, G + 1, 21, 16, G + 3, 21, B.air); box(15, G + 1, 6, 16, G + 3, 6, B.air);
    box(9, G + 3, 21, 11, G + 4, 21, B.air); box(6, G + 1, 10, 6, G + 4, 12, B.air); box(25, G + 2, 15, 25, G + 4, 17, B.air); set(20, G + 4, 6, B.mossy); set(10, G + 2, 6, B.mossy);
    box(12, G + 1, 11, 19, G + 1, 12, B.planks); set(8, G + 1, 7, B.hearth); set(24, G + 1, 7, B.chest); reserve(6, 6, 25, 21); reserve(14, 22, 17, 24);
    set(9, G + 1, 17, B.qstone); set(22, G + 1, 17, B.qstone);
    scatter(4, [1, 22, 30, 30], 1, tree); scatter(3, [1, 6, 4, 29], 1, tree); scatter(4, null, 2, boulder(B.stone, B.coal)); scatter(5, [1, 22, 30, 30], 0, mob("sheep"));
  } else if (id === 5) {
    region("the kitchen", 21, 8, 29, 15); region("the oat field", 3, 9, 12, 18); region("the kitchen garden", 0, 3, 31, 31);
    for (z = 9; z < 19; z += 2) for (x = 3; x < 13; x++) if (r() < 0.8) { set(x, G, z, B.dirt); set(x, G + 1, z, B.oats); } reserve(2, 8, 13, 19);
    box(21, G, 8, 29, G, 15, B.castle); rim(21, G + 1, 8, 29, G + 3, 15, B.castle); box(25, G + 1, 15, 25, G + 2, 15, B.air); set(22, G + 1, 9, B.hearth); set(23, G + 1, 9, B.hearth); set(28, G + 1, 9, B.bench); set(28, G + 1, 14, B.chest); reserve(20, 7, 30, 17);
    scatter(5, null, 1, tree); scatter(7, null, 0, put(B.bush)); scatter(3, null, 2, boulder(B.stone, B.coal)); scatter(3, null, 0, mob("cow")); scatter(5, null, 0, mob("hen"));
  } else if (id === 7) {
    region("the island", 14, 12, 17, 15); region("the loch shore", 5, 6, 26, 23); region("the loch side", 0, 3, 31, 31);
    for (z = 5; z < 25; z++) for (x = 4; x < 28; x++) {
      var d = Math.hypot((x - 15.5) / 10.5, (z - 14) / 8.5), isle = Math.hypot(x - 15.5, z - 13.5);
      if (d < 1.12) { box(x, G, z, x, H - 1, z, B.air); set(x, G - 1, z, B.sand); set(x, G, z, B.sand); if (d < 0.9 && isle > 2.6) { set(x, G, z, B.water); set(x, G - 1, z, B.water); } keep[x + "," + z] = d < 0.95 ? 1 : 0; }
    }
    set(15, G + 1, 13, B.qstone); set(16, G + 1, 14, B.chest);
    for (x = 25; x > 16; x--) if (get(x, G, 14) === B.water) break;
    ents.push({ k: "nessa", x: x, y: G, z: 14 });
    scatter(5, null, 1, tree); scatter(3, [1, 6, 5, 29], 1, tree); scatter(4, null, 2, boulder(B.stone, B.coal)); scatter(4, [4, 6, 27, 25], 0, mob("puffin")); scatter(2, null, 0, mob("sheep")); scatter(6, null, 0, put(B.bush)); scatter(5, null, 0, put(B.oats));
  } else if (id === 8) {
    region("the Secret Library", 7, 6, 24, 20); region("the library garden", 0, 3, 31, 31);
    box(7, G, 6, 24, G, 20, B.planks); rim(7, G + 1, 6, 24, G + 5, 20, B.castle); box(15, G + 1, 20, 16, G + 3, 20, B.air); box(15, G + 1, 6, 16, G + 3, 6, B.air);
    [9, 12, 18, 21].forEach(function (sx) { box(sx, G + 1, 8, sx, G + 3, 11, B.shelf); box(sx, G + 1, 14, sx, G + 3, 17, B.shelf); }); box(12, G + 2, 15, 12, G + 3, 16, B.air); box(18, G + 1, 9, 18, G + 3, 9, B.air);
    for (x = 9; x < 24; x += 7) { set(x, G + 4, 6, B.glass); set(x, G + 4, 20, B.glass); }
    set(10, G + 1, 12, B.qstone); set(23, G + 1, 7, B.qstone); set(8, G + 1, 19, B.qstone); set(23, G + 1, 19, B.chest); set(8, G + 1, 7, B.lantern); reserve(6, 5, 25, 21); reserve(14, 21, 17, 24);
    scatter(4, [1, 21, 30, 30], 1, tree); scatter(3, [1, 6, 5, 29], 1, tree); scatter(3, null, 2, boulder(B.slate)); scatter(3, null, 2, boulder(B.stone, B.coal)); scatter(2, null, 2, boulder(B.iron, B.stone)); scatter(12, null, 0, put(B.oats)); scatter(2, null, 0, mob("squirrel"));
  } else if (id === 9) {
    region("the west watchtower", 4, 9, 8, 13); region("the east watchtower", 23, 9, 27, 13); region("the battlements", 0, 3, 31, 31);
    for (z = 6; z < 30; z++) for (x = 1; x < 31; x++) if ((x * 5 + z * 3) % 4 === 0) set(x, G, z, B.castle);
    [4, 23].forEach(function (tx) {
      rim(tx, G + 1, 9, tx + 4, G + 6, 13, B.castle); box(tx + 2, G + 1, 13, tx + 2, G + 2, 13, B.air); box(tx + 1, G + 6, 10, tx + 3, G + 6, 12, B.planks); box(tx, G + 7, 9, tx + 4, G + 7, 13, B.air);
      for (var i = 0; i <= 4; i += 2) { set(tx + i, G + 7, 9, B.castle); set(tx + i, G + 7, 13, B.castle); } set(tx, G + 7, 11, B.castle); set(tx + 4, G + 7, 11, B.castle);
      box(tx + 2, G + 1, 10, tx + 2, G + 6, 10, B.ladder); reserve(tx - 1, 8, tx + 5, 15);
    });
    set(5, G + 7, 12, B.chest); set(26, G + 7, 12, B.qstone);
    scatter(6, null, 1, tree); scatter(3, null, 2, boulder(B.stone, B.coal)); scatter(3, null, 2, boulder(B.iron, B.coal)); scatter(3, null, 2, boulder(B.gold, B.stone)); scatter(2, null, 0, mob("puffin")); scatter(2, null, 0, mob("sheep"));
  } else if (id === 99) {
    region("the castle ruin", 9, 5, 22, 14); region("the open land", 0, 0, 31, 31);
    box(9, G + 1, 5, 22, H - 1, 14, B.air); box(9, G, 5, 22, G, 14, B.castle); rim(9, G + 1, 5, 22, G + 3, 14, B.castle); box(15, G + 1, 14, 16, G + 3, 14, B.air); for (x = 9; x < 23; x += 3) set(x, G + 4, 5, B.mossy); reserve(9, 5, 22, 16);
    scatter(8, null, 1, tree); scatter(3, null, 2, boulder(B.stone)); scatter(3, null, 0, mob("sheep")); scatter(2, null, 0, mob("cow")); scatter(2, null, 0, mob("hen")); scatter(1, null, 0, mob("squirrel"));
  }
  if (id === 6 || id === 10) {
    // Rooms cut into the rock, joined by passages, with a rock roof.
    var rock = id === 6 ? B.stone : B.slate;
    box(0, 1, 3, W - 1, H - 2, W - 1, rock); keep = {}; regions.length = 0; region("the last gate", 12, 3, 19, 5); if (id === 6) regions[0].name = "the dungeon gate";
    var names = id === 6 ? ["the guard room", "the cold cell", "the armory", "the dripping cave", "the great dungeon", "the bone cellar", "the long gallery", "the stair hall", "the store room"] : ["the singing cave", "the mirror cave", "the bogles' den", "the crystal garden", "the Crown Chamber", "the golden cave", "the fox hole", "the entrance cave", "the quiet cave"];
    for (var c = 0; c < 9; c++) { var cx = c % 3, cz = (c / 3) | 0, x0 = 2 + cx * 10, z0 = 5 + cz * 9, x1 = x0 + 7, z1 = z0 + 6; box(x0, G + 1, z0, x1, G + 4, z1, B.air); region(names[c], x0, z0, x1, z1);
      if (cx < 2) box(x1 + 1, G + 1, z0 + 3, x1 + 2, G + 2, z0 + 4, B.air);
      if (cz < 2) box(x0 + 3, G + 1, z1 + 1, x0 + 4, G + 2, z1 + 2, B.air); }
    box(13, G + 1, 3, 18, G + 3, 5, B.air); region("a passage", 0, 0, 31, 31);
    box(0, G, 3, W - 1, G, W - 1, id === 6 ? B.castle : B.slate); box(0, 0, 0, W - 1, 0, W - 1, B.oldrock);
    // Ore on the walls: beside a floor you can stand on.
    var ore = function (b, n) { for (var i = 0, t = 0; i < n && t < 4000; t++) { var ex = ri(1, W - 2), ez = ri(5, W - 2); if (get(ex, G + 1, ez) !== rock) continue; var open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(function (v) { return get(ex + v[0], G + 1, ez + v[1]) === B.air; }).length; if (!open) continue; set(ex, G + 1, ez, b); if (r() < 0.4) set(ex, G + 2, ez, b); i++; } };
    ore(B.coal, 16); ore(B.iron, 18); if (id === 10) { ore(B.gold, 14); ore(B.crystal, 20); } else ore(B.stone, 1);
    start = { x: 15, z: 27, f: 0 }; reserve(14, 25, 17, 28); reserve(12, 3, 19, 6);
    var RALL = [2, 5, 29, 29];
    if (id === 6) { [[3, 6], [8, 6], [23, 24], [28, 24]].forEach(function (p) { box(p[0], G + 1, p[1], p[0], G + 3, p[1], B.log); }); set(18, G + 1, 24, B.bench); set(13, G + 1, 24, B.hearth); set(28, G + 1, 7, B.chest); scatter(5, RALL, 1, mob("bogle")); }
    else { [[3, 24], [8, 24], [23, 24], [28, 24]].forEach(function (p) { box(p[0], G + 1, p[1], p[0], G + 3, p[1], B.log); }); set(18, G + 1, 24, B.bench); set(13, G + 1, 24, B.hearth); scatter(5, RALL, 0, put(B.thistle)); set(8, G + 1, 6, B.chest); scatter(3, RALL, 1, mob("bogle")); }
    set(14, G + 2, 24, B.air); [[12, 23], [19, 23], [12, 14], [19, 6]].forEach(function (p) { if (get(p[0], G + 1, p[1]) === B.air) set(p[0], G + 1, p[1], B.torch); });
    piperAt = [17, 26];
  }
  // Things every level has
  if (id && id !== 99) {
    var goalStones = (L.goals.filter(function (g) { return g.k === "stone"; })[0] || { n: 1 }).n, have = 0;
    for (var i = 0; i < C.length; i++) if (C[i] === B.qstone) have++;
    var area = id === 2 ? [2, 11, 29, 29] : ALL;
    scatter(Math.max(2, goalStones + 1 - (id === 7 || id === 9 ? 0 : have)), area, 1, put(B.qstone));
    scatter(id === 1 ? 2 : 1, area, 1, put(B.chest));
    if (!L.dark) { scatter(6, null, 0, put(B.heather)); scatter(3, null, 0, put(B.thistle)); scatter(4, null, 0, put(B.bush)); }
  }
  if (id === 99) { scatter(6, null, 1, put(B.qstone)); scatter(8, null, 0, put(B.heather)); scatter(5, null, 0, put(B.thistle)); scatter(4, null, 0, put(B.oats)); }
  if (piperAt) ents.push({ k: "piper", x: piperAt[0], y: top(piperAt[0], piperAt[1]) + 1, z: piperAt[1] });
  start.y = L.dark ? G + 1 : top(start.x, start.z) + 1;
  if (L.dark) ents[ents.length - 1].y = G + 1;
  return { cells: C, ents: ents, regions: regions, start: start };
}
// ---- Ready-made buildings for Free Build. Each gives a list of [right, up, ahead, block key].
var PLANS = [
  { id: "wall", name: "A castle wall, 9 long and 4 high", make: function () { var o = []; for (var x = -4; x <= 4; x++) { for (var y = 0; y < 3; y++) o.push([x, y, 0, "castle"]); o.push([x, 3, 0, x % 2 ? "air" : "castle"]); } return o; } },
  { id: "tower", name: "A round-the-corner watchtower with a ladder", make: function () { var o = []; for (var y = 0; y < 7; y++) for (var x = -2; x <= 2; x++) for (var z = 0; z < 5; z++) { var edge = Math.abs(x) === 2 || z === 0 || z === 4; if (y === 6) { if (edge && (x + z) % 2 === 0) o.push([x, y, z, "castle"]); else o.push([x, y, z, "air"]); } else if (x === 0 && z === 3) o.push([x, y, z, "ladder"]); else if (y === 5) o.push([x, y, z, edge ? "castle" : "planks"]); else if (edge) o.push([x, y, z, x === 0 && z === 0 && y < 2 ? "air" : "castle"]); else o.push([x, y, z, "air"]); } return o; } },
  { id: "cottage", name: "A cottage with a door, a bed and a thatched roof", make: function () { var o = []; for (var y = 0; y < 4; y++) for (var x = -3; x <= 3; x++) for (var z = 0; z < 6; z++) { var edge = Math.abs(x) === 3 || z === 0 || z === 5; if (y === 3) o.push([x, y, z, "thatch"]); else if (edge) o.push([x, y, z, x === 0 && z === 0 && y < 2 ? "door" : y === 1 && (Math.abs(x) === 2 || z === 3) && z !== 5 ? "glass" : "stone"]); else o.push([x, y, z, "air"]); } o.push([-2, 0, 4, "bed"], [2, 0, 4, "hearth"], [2, 0, 2, "bench"], [-2, 1, 2, "air"], [0, 0, 4, "lantern"]); return o; } },
  { id: "stairs", name: "A stone stair, 5 steps up", make: function () { var o = []; for (var i = 0; i < 5; i++) for (var y = 0; y <= i; y++) for (var x = 0; x < 2; x++) o.push([x, y, i, "castle"]); return o; } },
  { id: "bridge", name: "A plank bridge, 10 long", make: function () { var o = []; for (var i = 0; i < 10; i++) for (var x = 0; x < 2; x++) o.push([x, -1, i, "planks"]); return o; } },
  { id: "keep", name: "A great square keep with four corner towers", make: function () { var o = []; for (var y = 0; y < 6; y++) for (var x = -5; x <= 5; x++) for (var z = 0; z < 11; z++) { var cx = Math.abs(x) >= 4, cz = z <= 1 || z >= 9, edge = Math.abs(x) === 5 || z === 0 || z === 10; if (y >= 4) { if (cx && cz) o.push([x, y, z, y === 5 && (x + z) % 2 ? "air" : "castle"]); } else if (edge) o.push([x, y, z, Math.abs(x) < 1 && z === 0 && y < 3 ? "air" : (y === 2 && (x + z) % 4 === 0 ? "glass" : "castle")]); else o.push([x, y, z, "air"]); } o.push([-1, 3, 0, "tartan"], [1, 3, 0, "tartan"], [0, 0, 8, "tartan"], [-2, 0, 8, "lantern"], [2, 0, 8, "lantern"]); return o; } }
];
var RANKS = [[0, "Newcomer"], [100, "Stone Carrier"], [300, "Apprentice Builder"], [600, "Builder"], [1000, "Mason"], [1500, "Master Mason"], [2200, "Castle Guard"], [3000, "Castle Steward"], [4200, "Keeper of the Keys"], [6000, "Keeper of Thistle Keep"]];
var BADGES = {
  tutorial: ["Quick Learner", "finish the tutorial"], bench: ["First Workbench", "make a workbench"], stone10: ["Stone Whisperer", "answer 10 question stones"], q50: ["Bright Spark", "answer 50 questions right"], q100: ["Walking Library", "answer 100 questions right"],
  perfect: ["Gate Crasher", "answer every question right at a gate"], shoo10: ["Bogle Tickler", "shoo 10 bogles"], chest5: ["Treasure Hunter", "open 5 treasure chests"], nessa: ["Friend of the Loch", "feed Nessa"], bell: ["Bell Ringer", "ring the castle bell"],
  cook: ["Castle Cook", "cook porridge, bannocks and berry cake"], build200: ["Great Builder", "put down 200 blocks"], sleep: ["Sweet Dreams", "sleep in a bed"], farm: ["Green Thumb", "pick oats that you planted yourself"], pick4: ["Crystal Digger", "make a crystal pick"], keeper: ["Keeper of Thistle Keep", "finish all ten levels"]
};
return { VERSION: VERSION, APP_NAME: APP_NAME, W: W, H: H, G: G, B: B, BLOCKS: BLOCKS, ITEMS: ITEMS, PLURAL: PLURAL, PLACE: PLACE, FOOD: FOOD, TOOLS: TOOLS, RECIPES: RECIPES, MOBS: MOBS, LEVELS: LEVELS, levelOf: levelOf, PLANS: PLANS, RANKS: RANKS, BADGES: BADGES, makeRng: makeRng, at: at, inside: inside, build: build };
})();
