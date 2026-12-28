// Each sprite is used as both a card icon and an extruded model on the island.
// Dots are transparent. Each other character maps to a colour in the palette.
const sprites = {
  dirtBike:[
    '............kkkkk...........',
    '...........kllwwlkkk........',
    '..........kllgkkkkkkk.......',
    '..........kgkkooykk.........',
    '...........kgwkklll.........',
    '.........kkkkggkkk..........',
    '........kllwwk..kk..kk......',
    '.......klkgkwkkkkkkkk.......',
    '...kk.klkkllggwkkkykk.......',
    '.kllkkkkkkkwwkk..kyklkkkk...',
    '..kkllggggkllgkk.kykllllkk..',
    '....kkwwwwlllkkk..kykkkkkk..',
    '...kkkkkkkwwkkkk..kyk...k...',
    '..kkgggkkkkywwkk..kkkkkkk...',
    '.kkgkkkgkkkkwkk..kkgkykgkk..',
    '.kgk..kkkkkkk....kgk.kkygk..',
    '.kkgkkkgkk.......kkgkkkgkk..',
    '..kkgggkk.........kkgggkk...',
    '...kkkkk...........kkkkk....'
  ],
  moto:[
    "..............kkkkk.....",
    ".............kyyywwk....",
    "............kyoocccck...",
    ".........kkkkookkkkk....",
    ".......krrwwrkkyyyk.....",
    "......krwwrrrkkk.k..ck..",
    ".kk..krkkkrwwrrrkkkcck..",
    "krrrkkkk.kkkwwwkkrrrwwk.",
    ".krrrrkkkkrrrrrrrrrrryk.",
    "..kkkrrrkkwwwwwrrrkrkk..",
    "..kkkkkrrrkkrrrrkkkokkk.",
    ".kkpppkkrrrkkrrk.kkokpkk",
    "kkpkkkppkkkkkrkkkpkokkpk",
    "kpk.kkkkkwkkkk.kpk.kykpk",
    "kkpkkkpk.kkkk..kkpkkkppk",
    ".kkpppkk........kkpppkk.",
    "..kkkkk..........kkkkk.."
  ],
  coupe:[
    '.....rrrrrrrr.....','....rwwwwwwwwr....','...rccbbbbbbccr...',
    'kk.rcbbkkkkbbcr.kk','.krrrrrrrrrrrrrrk.','rrprrrrrrrrrrrrprr',
    'rwwwprrrrrrrrpwwwr','ryyywkkkkkkkkyyyyr','rrrrkkkkkkkkkkrrrr',
    'kkrkkkwwwwwwkkkrkk','kkkkkkkkkkkkkkkkkk','kkk............kkk'
  ],
  cross: [
    'rrr.....rrr','rprr...rrrr','rrrrr.rrrrr','.rrrrrrrrr.',
    '..rrrrrrr..','...rrrrr...','..rrrrrrr..','.rrrrrrrrr.',
    'rrrrr.rrrrr','rrrr...rrrr','rrr.....rrr'
  ],
  ring: [
    '...bbbbb...','.bbcbbbbbb.','.bcbbbbbbb.','bbb.....bbb',
    'bbb.....bbb','bbb.....bbb','bbb.....bbb','bbb.....bbb',
    '.bbbbbbbbb.','.bbbbbbbbb.','...bbbbb...'
  ],
  snake: [
    '....ggggggg..','...gllgggggg.','..glggggggggg','..gggggwwggww',
    '..gggggwkggwk','..gggggkkggkk','..ggggggggggg','..gggyyyyyyy.',
    '..gggyy..r...','..gggyy..rrr.','g.ggggyyy....','gggggggggy...',
    '.dddddddd....'
  ],
  apple:['...dgg','...dg.','.rr.rr','rprrrr','rrrrrr','rrrrrr','.rr.r.'],
  card:['.vvvvvvv.','vuuuuuuuv','vuuuuuuuv','vuwuwuwuv','vuwryrwuv','vuwrrrwuv','vuuwrwuuv','vuuuwuuuv','vuuuuuuuv','vuuuuuuuv','.vvvvvvv.'],
  gem:['...w...','..www..','.wwcww.','wwcccww','.wbcww.','..wbw..','...w...'],
  bricks:['rrrr.yyyy.gggg','rrrr.yyyy.gggg','..............','uu.bbbb.rrrr.u','uu.bbbb.rrrr.u','..............','yyyy.gggg.bbbb','yyyy.gggg.bbbb'],
  ball:['.ww.','wwww','wwww','.ww.'],
  bat:['.bbbbbbbb.','rccccccccr','rbbbbbbbbr','.vvvvvvvv.'],
  coin:['..yyy..','.ywwwy.','ywyyyoy','ywyoyoy','ywyoyoy','ywyoyoy','yyyyyoy','.yyyyy.','..yyy..']
};
const palette={r:'#ff4051',p:'#ff9a8b',b:'#2386fa',c:'#63d7ff',y:'#ffdb35',o:'#ff9b13',g:'#60d537',l:'#b0f64e',d:'#269742',w:'#fffdf5',k:'#1a2038',v:'#6848c4',u:'#ad7aff'};

// Parts use [sprite, horizontal centre, height above grass at centre, pixel size, roll, depth, turn].
const games = [
  {id:'mud-rider',name:'Mud Rider',players:'1 Player',genre:'Off-road',three:true,
    description:'Steer through muddy bends, dodge deep ruts and land big jumps on three dirt-bike trails.',
    art:[['dirtBike',0,1.99,.19,.13,0,-.15]],poster:'./assets/mud-rider.svg'},
  {id:'apex-moto',name:'Apex Moto',players:'1 Player',genre:'Racing',three:true,
    description:'Lean through alpine bends and catch a slipstream to beat five riders to the summit.',
    art:[['moto',0,1.98,.214,.09,0,-.13]],poster:'./assets/moto.svg'},
  {id:'sunset-rush',three:true,name:'Sunset Rush',players:'1 Player',genre:'Racing',
    description:'Race five rivals along the coast. Drift through bends and hit the nitro to take the lead.',
    art:[['coupe',0,1.79,.255,.015,.04,-.22]],poster:'./assets/rush/car.svg'},
  {id:'tic-tac-toe',name:'Tic Tac Toe',players:'1–2 Players',genre:'Strategy',
    description:'Get three in a row to win. Challenge a friend or play against the computer.',
    art:[['cross',-1.39,2.03,.237,.13,.36,-.27],['ring',1.4,1.84,.228,-.13,.08,.27]]},
  {id:'snake',name:'Snake',players:'1 Player',genre:'Arcade',
    description:'Chase the apples and grow your snake. Keep clear of the walls and your own tail.',
    art:[['snake',-.65,1.82,.25,.04,.05,.12],['apple',1.96,1.56,.25,-.12,.57,-.24]]},
  {id:'memory',name:'Memory Flip',players:'1 Player',genre:'Puzzle',
    description:'Flip two cards at a time. Find every matching pair in as few moves as you can.',
    art:[['card',-1.03,1.98,.265,.22,-.56,-.08],['card',.98,1.84,.265,-.21,.25,.12]]},
  {id:'brick-smash',name:'Brick Smash',players:'1 Player',genre:'Arcade',
    description:'Bounce the ball off your paddle and break every brick before you run out of lives.',
    art:[['bricks',0,2.65,.313,0,0,.08],['ball',.64,1.11,.152,0,.28,0],['bat',-.25,.5,.19,0,.37,.05]]}
];
