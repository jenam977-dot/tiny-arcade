/* Rung Shift — a word ladder climb. Change the word one letter at a time,
   every rung a real word, until it matches the goal at the top. Par is the
   fewest steps possible (found by a breadth-first search over the game's own
   word list), and fewer steps score more. Six stages go from three to five
   letter words, with hints that cost points, gold rungs worth a detour, a
   clock from stage 5, and the Long Ladder as the final climb. After it, Sky
   ladders go on for score. Today's run gives everyone the same ladders.
   Every ladder is built from the word graph itself, so it always has a
   solution and its par is exact. Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, C = TA.clamp, TAU = Math.PI * 2;
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F6FF', dim: '#8C94BC', faint: '#4A5278' };

  /* ---------- the word list (common, family friendly words only) ---------- */
  var RAW = {
    3: 'ace act add age ago aid ail aim air all and ant any ape apt arc arm art ash ask ate awe awl axe ' +
      'bad bag ban bar bat bay bed bee beg bet bib bid big bin bit bog bop bow box boy bud bug bun bus but buy bye ' +
      'cab cam can cap car cat cob cod cog cop cot cow cry cub cud cue cup cut dab dad dam day den dew did dig dim din dip doe dog don dot dry dub dug due dye ' +
      'ear eat ebb eel egg ego elf elk elm emu end eon era eve ewe eye fad fan far fat fax fed fee fen few fib fig fin fir fit fix fly fob foe fog for fox fry fun fur ' +
      'gal gap gas gel gem get gig gnu got gum gut guy gym had ham has hat hay hem hen her hew hex hey hid him hip his hit hob hog hop hot how hub hue hug hum hut ' +
      'ice icy ill imp ink inn ion irk its ivy jab jam jar jaw jay jet jig job jog jot joy jug jut keg key kid kin kit ' +
      'lab lad lag lap law lay led leg let lid lie lip lit lob log lot low lug mad man map mar mat may men met mid mix mob mom mop mow mud mug ' +
      'nag nap net new nib nil nip nod nor not now nun nut oaf oak oar oat odd ode off oft ohm oil old one opt orb ore our out owe owl own ' +
      'pad pal pan pat paw pay pea peg pen pep per pet pew pie pig pin pip pit ply pod pop pot pow pro pry pug pun pup put ' +
      'rag ram ran rap rat raw ray red rev rib rid rig rim rip rob rod roe rot row rub rue rug run rut rye ' +
      'sad sag sap sat saw say sea see set sew shy sip sir sit six ski sky sly sob sod son sow soy spa spy sub sum sun ' +
      'tab tad tag tan tap tar tax tea ten the thy tie tin tip toe ton too top tot tow toy try tub tug two urn use ' +
      'van vat vet vex vie vow wad wag was wax way web wed wet who why wig win wit woe wok won woo wow wry yak yam yap yaw yen yes yet yew you zap zip zoo',
    4: 'able ache acid acre aged aide aims airs airy ajar akin alas ally also alto amid ants apex arch area arms army arts atom aunt aura auto avid away awed axes axis axle ' +
      'baby back bail bait bake bald bale ball balm band bang bank bare bark barn base bash bask bass bath bats bead beak beam bean bear beat beds beef been beep bees bell belt bend bent best bets bias bike bill bind bird bite bits blew blob blot blow blue blur boar boat body boil bold bolt bond bone book boom boon boot bore born boss both bout bowl bows boys brag bran brew brim brow buck buds buff bugs bulb bulk bull bump bunk buns buoy burn bury bush busy buys buzz ' +
      'cafe cage cake calf call calm came camp cane cans cape caps card care cart case cash cast cats cave cell cent chap chat chef chew chin chip chop cite city clad clam clan clap claw clay clip clod clog clot club clue coal coat code coil coin cola cold colt comb come cone cook cool cope copy cord core cork corn cost cozy cots coup cove cows crab crew crib crop crow cube cubs cuff cups curb curd cure curl cute cuts ' +
      'dads dame damp dams dare dark darn dart dash data date dawn days daze dead deaf deal dear debt deck deed deem deep deer dent deny desk dial dice died diet digs dime dine ding dips dire dirt disc dish disk dive dock does dogs doll dome done doom door dose dots dove down doze drab drag draw drew drip drop drum dual duck duct dude dues duet dull duly dune dunk dusk dust duty dyed ' +
      'each earl earn ears ease east easy eats echo edge edgy edit eels eggs else emit ends envy epic even ever evil exam exit eyed eyes ' +
      'face fact fade fail fair fake fall fame fans fare farm fast fate fawn fear feat feed feel fees feet fell felt fend fern feud fibs figs file fill film find fine fins fire firm fish fist fits five fizz flag flap flat flaw flea fled flee flew flex flip flit flop flow flue foal foam foes fold folk fond font food fool foot ford fore fork form fort foul four fowl foxy fray free fret frog from fuel full fume fund fuse fuss fuzz ' +
      'gain gait gala gale game gang gape gaps garb gate gave gaze gear gems gene gift gild gill gilt girl gist give glad glee glen glow glue glum gnat gnaw goad goal goat goes gold golf gone gong good goof gown grab gram gray grew grey grid grim grin grip grit grow grub gulf gull gulp gums gust guts gyms ' +
      'hail hair half hall halo halt hams hand hang hard hare harm harp hash hate hats haul have hawk haze hazy head heal heap hear heat heed heel heir held helm help hems hens herb herd here hero hers hide high hike hill hilt hind hint hips hire hiss hits hive hoax hold hole holy home hone honk hood hoof hook hoop hoot hope hops horn hose host hour howl hubs huge hull hung hunt hurl hurt hush husk huts hymn ' +
      'icon idea idle idly idol inch info inks inns into ions iris iron isle itch item ' +
      'jabs jade jail jams jars jaws jazz jeep jeer jell jest jets jigs jobs jogs join joke jolt jots joys judo jugs jump junk jury just jute ' +
      'keel keen keep kegs kelp kept keys kick kids kind king kiss kite kits knee knew knit knob knot know ' +
      'labs lace lack lacy lads lady laid lake lamb lamp land lane laps lard lark lash last late lava lawn laws lazy lead leaf leak lean leap left legs lend lens lent less lest liar lice lick lids lied lies life lift like lily limb lime limp line link lint lion lips list live load loaf loam loan lobe lock loft logo logs lone long look loom loop loot lord lore lose loss lost lots loud love lows luck lull lump lung lure lurk lush ' +
      'mace made maid mail main make male mall malt mane many maps mare mark mash mask mass mast mate math mats maze meal mean meat meek meet meld melt memo mend menu meow mere mesh mess mice mild mile milk mill mime mind mine mint miss mist mite mitt moan moat mock mode mold mole monk mood moon moor mops more moss most moth move mown much muck mugs mule mush musk must mute myth ' +
      'nail name naps navy near neat neck need neon nest nets news newt next nice nine node nods none nook noon norm nose note noun nuts ' +
      'oaks oars oath oats obey odds odor oils oily okay omen omit once ones only onto ooze open opts oral orbs ores ouch ours oust outs oval oven over owed owes owls owns ' +
      'pace pack pact pads page paid pail pain pair pale palm pals pane pang pans pant park part pass past path pats pave pawn paws pays peak peal pear peas peat peck peek peel peep peer pegs pelt pens perk pest pets pick pier pies pigs pike pile pill pine ping pink pins pint pipe pits pity plan play plea plod plot plow ploy plug plum plus pods poem poet poke pole poll pond pony pool poor pops pore port pose posh post pots pour pout pray prey prim prod prom prop pros prow puff pull pulp puma pump puns pups pure purr push puts ' +
      'quay quit quiz ' +
      'race rack raft rage rags raid rail rain rake ramp rams rang rank rant rare rash rate rats rave rays read real ream reap rear reed reef reel rely rent rest ribs rice rich ride rife rift rigs rind ring rink riot ripe rise risk rite road roam roar robe rock rode role roll roof rook room root rope rose rosy rote rows rubs ruby rude rugs ruin rule rung runs rush rust ruts ' +
      'sack safe saga sage said sail sake sale salt same sand sane sang sank save saws says scan scar seal seam seas seat sect seed seek seem seen seep self sell send sent sets sewn shed shin ship shoe shoo shop shot show shut sick side sift sigh sign silk sill silo sing sink sips site sits size skid skin skip skis slab slam slap sled slew slid slim slip slit slot slow slug slum smog snag snap snip snob snow snug soak soap soar sobs sock soda sofa soft soil sold sole solo some song soon soot sore sort soul soup sour sown span spar spin spit spot spun spur stag star stay stem step stew stir stop stub stud stun such suds suit sulk sums sung sunk suns sure surf swam swan swap sway swim ' +
      'tabs tack tact tags tail take tale talk tall tame tank tape taps tarp tart task taxi teak teal team tear teas teem tees tell tend tent term tern test text than that thaw them then they thin this thud thus tick tide tidy tied tier ties tile till tilt time tint tiny tips tire toad toes tofu toga told toll tomb tone tons took tool toot tops tore torn toss tote tour tout town toys tram trap tray tree trek trim trio trip trod trot true tuba tube tubs tuck tuft tugs tuna tune turf turn tusk twig twin twos type ' +
      'ugly undo unit unto upon urge used user uses vain vale vane vary vase vast veal vein vent verb very vest veto vets vial view vile vine visa void vole vote vows ' +
      'wade wads waft wage wags wail wait wake walk wall wand want ward warm warn warp wart wary wash wasp wave wavy waxy ways weak wear weed week weep weld well went wept were west wets what when whim whip whiz whom wick wide wife wigs wild will wilt wily wind wing wink wins wipe wire wise wish wisp with wits woke wolf wood woof wool word wore work worm worn wove wrap wren ' +
      'yaks yams yank yard yarn yawn year yell yelp yoga yoke yolk your yowl zany zaps zeal zero zest zinc zone zoom zoos',
    5: 'abide abode about above acorn acres actor acute adapt adept admit adobe adopt adult afoot after again agent agile aging agree ahead aided aimed aisle alarm album alert algae alien align alike alive alley allow alloy aloft alone along aloof aloud alpha altar alter amaze amber amble amend ample amuse angel anger angle angry ankle annex apart apple apply apron aptly arena argue arise armor aroma arose array arrow ashen ashes aside asked asset atlas attic audio audit avoid await awake award aware awful ' +
      'bacon badge badly bagel baker bakes banjo banks barge barks barns baron basic basil basin basis batch bathe baton beach beads beams beans beard bears beast beats beech beefy began begin begun being belly below belts bench berry bikes bills bingo birch birds birth black blade blame bland blank blare blast blaze bleak bleat blend bless blimp blind blink bliss block blond blood bloom blown blows bluff blunt blurt blush board boast boats bolts bones bonus books boost booth boots bored bound bowls boxer brace braid brain brake brand brass brave bread break breed brick bride brief brine bring brink brisk broad broil broke brook broom broth brown brush buddy budge build built bulbs bulky bully bumps bunch bunny burns burnt burst buses bushy buyer ' +
      'cabin cable cadet camel cameo camps canal candy canoe caper cards cargo carol carry carve cases catch cater cause caves cease cedar cells chain chair chalk champ chant chaos charm chart chase cheap cheat check cheek cheer chess chest chick chief child chili chill chime chimp china chips chirp choir choke chord chore chose chunk churn cider cinch circa civic civil claim clamp clang clank clash clasp class clean clear clerk click cliff climb cling cloak clock clone close cloth cloud clove clown clubs cluck clued clump clung coach coals coast coats cobra cocoa coils coins colon color comet comic comma conch coral cords cores corny costs couch cough could count coupe court cover covet crack craft cramp crane crank crash crate crawl craze crazy creak cream creek creep crepe crest crews cribs cried cries crisp croak crops cross crowd crown crows crude cruel crumb crush crust cubes cubic cured curls curly curry curve cycle ' +
      'daily dairy daisy dance dandy dared dares dated dates deals dealt dears debit debut decay decks decor decoy delay delta dense dents depot depth derby desks diary dicey digit diner dingy dirty disco ditch ditto dived diver dizzy dodge doing dolls dolly donor donut doors dough doves dowdy downs dozen draft drain drake drama drank drape drawl drawn draws dread dream dress dried drier dries drift drill drink drive droll drone drool droop drops drove drown drums dryer dryly ducks dully dunes dusky dusty duvet dwarf dwell dwelt ' +
      'eager eagle early earns earth easel eaten eater eaves ebony edged edges eerie eight elbow elder elect elite elope elves email embed ember empty ended enemy enjoy enter entry envoy equal equip erase erode error erupt essay evade event every exact exalt excel exert exile exist extra ' +
      'fable faced faces facet facts faded fades fails faint fairy faith falls false famed fancy fangs farms fault fauna favor feast feats feeds feels fence ferns ferry fetch fever fewer fiber field fiery fifth fifty fight filed files fills filly films final finch finds fined fines fired fires firms first fishy fists fixed fizzy flags flair flake flaky flame flank flaps flare flash flask fleet flick flies fling flint flips float flock flood floor flora floss flour flown flows fluff fluid fluke flung flush flute foamy focal focus foggy folds folks fonts foods fools force forge forgo forks forms forth forty forum found foxes foyer frail frame frank freed fresh fried fries frill frisk frock frogs frond front frost froth frown froze fruit fudge fuels fully fumes funds fungi funny furry fussy fuzzy ' +
      'gains gales games gamer gauge gaunt gauze gavel gears geese genie genre ghost giant gifts giddy girls given giver gives gizmo glade gland glare glass glaze gleam glean glide glint globe gloom glory gloss glove glows glued gnome goals goats going goods goody gooey goose gorge gouge gourd grace grade grain grand grant grape graph grasp grass grate grave gravy graze great greed green greet grief grill grime grimy grind grins gripe grips grits groan groom gross group grove growl grown grows grubs gruel gruff grunt guard guava guess guest guide guild guilt guise gulch gulls gully gumbo gummy gusto gusty ' +
      'habit hairs hairy halls halve hands handy hangs happy hardy harms harps harsh haste hasty hatch hated hates hauls haunt haven havoc hawks hazel heads heady heals heaps heard hears heart heath heats heave heavy hedge heels hefty heirs hello helps hence herbs herds heron hides highs hikes hills hilly hinge hints hippo hired hitch hives hoard hobby hoist holds holes holly homes honey honks honor hoods hoofs hooks hoops hoped hopes horns horse hoses hosts hotel hound hours house hover howls hulls human humid humor hunch hunts hurry hurts husky hutch hymns ' +
      'icily icing icons ideal ideas idiom idler idols igloo image imply inbox index inert infer inlet inner input irons irony issue itchy items ivory ' +
      'jacks jaunt jazzy jeans jelly jewel jiffy joins joint joker jokes jolly joust judge juice juicy jumbo jumps jumpy ' +
      'kayak kebab keeps kicks kinds kings kiosk kites kitty knack knead kneel knees knelt knife knits knobs knock knoll knots known knows koala ' +
      'label labor laced laces lacks laden ladle lakes lambs lamps lance lands lanes lanky lapel lapse large larva laser lasso latch later latte laugh layer leads leafy leaks leaky leans leant leaps leapt learn lease leash least leave ledge leech leeks legal lemon lemur lends level lever liars light liked likes lilac limbs limes limit lined linen liner lines lingo links lions lists liter lived liver lives livid llama loads loafs loamy loans lobby local locks lodge lofty logic login looks looms loops loose loots lords lorry loses lotus loved loves lower lowly loyal lucid lucky lumps lumpy lunar lunch lunge lungs lurch lured lures lurks lying lyric ' +
      'macaw madam magic magma maids mails maize major maker makes males malls mango mangy manor maple march mares marks marsh masks match mates mauve maxim maybe mayor meals mealy means meant meats medal media melon melts mends menus mercy merge merit merry messy metal meter midst might miles milky mills mimic mince minds mined miner mines minor mints minus mirth misty mitts mixed mixer mixes moans moats mocha model modem moist molar molds moldy moles money monks month moods moody moons moose moped moral mossy motel moths motif motor motto mound mount mourn mouse mouth moved mover moves movie mower mucky muddy mulch mules mummy munch mural murky mushy music musty muted myths ' +
      'nacho nails naive named names nanny nasal naval necks needs needy nerve nests never newer newly nicer niche niece night ninja nines ninth noble nobly nodes noise noisy nomad nooks north nosed noses notch noted notes novel nudge nurse nutty nylon ' +
      'oaken oasis oaths ocean octet odder oddly offer often oiled olden older olive omega onion onset opens opera opted optic orbit order organ other otter ought ounce outdo outer ovals ovens owing owned owner oxide ozone ' +
      'paced paces packs pages pails pains paint pairs palms panda panel panes panic pants paper parks parts party pasta paste pasty patch paths patio pause paved paves pawns peace peach peaks pearl pears pecan pecks pedal peels peeps peers penny perch peril perks perky pesky pesto petal phase phone photo piano picks picky piece piers piggy piled piles pills pilot pinch pines pings pinks pints pipes pitch pithy pivot pixel pizza place plaid plain plane plank plans plant plate plays plaza plead pleat plied plods plots plows pluck plugs plumb plume plump plums plush poach poems poets point poise poked poker pokes polar poles polka polls ponds pools poppy porch pores ports posed poses posts pouch pound pours power prank prawn prays press price pride pried prime print prior prism prize probe prone prong proof props prose proud prove prowl proxy prune pulls pulse pumps punch pupil puppy purer purge purse pushy putty ' +
      'quack quail quake qualm quart queen query quest queue quick quiet quill quilt quirk quite quota quote ' +
      'racer races racks radar radio rafts rails rains rainy raise rally ramen ranch range ranks rapid rated rates ratio raven razor reach react reads ready realm reaps rebel recap reeds reefs reels refer reign relax relay relic remit renew rents repay reply rests retro rhino rhyme rider rides ridge right rigid rinds rings rinse ripen risen rises risky rites rival river roads roams roars roast robes robin robot rocks rocky rodeo rogue roles rolls roofs rooms roomy roost roots roped ropes roses rotor rouge rough round route rover rowdy royal rugby ruins ruled ruler rules rumor rungs rural rusty ' +
      'sable sadly safer saint salad sales salon salsa salty salve sandy sauce saucy sauna saved saves savor savvy scale scald scalp scaly scamp scant scare scarf scary scene scent scold scone scoop scoot scope score scorn scout scowl scram scrap screw scrub seals seams seats sedan seeds seeks seems seize sells sends sense serve setup seven sever sewed shack shade shady shaft shake shaky shall shame shape share shark sharp shave shawl shear sheen sheep sheer sheet shelf shell shift shine shiny ships shire shirt shoal shock shoes shone shook shoot shops shore short shout shove shown shows showy shred shrub shrug shuck shunt sides siege sieve sight signs silky silly since sings sinks siren sixth sixty sized sizes skate skier skies skill skimp skins skips skirt skunk slabs slack slang slant slaps slash slate sleek sleep sleet slept slice slide slime slimy sling slink slips slope slosh sloth slots slows slugs slump slurp slush small smart smash smear smell smelt smile smirk smock smoke smoky snack snags snail snake snaps snare snarl sneak sneer sniff snore snort snout snowy snuck snuff soapy sober socks sofas soggy solar solid solve sonar songs sonic sorry sorts sound soups south space spade spans spare spark spawn speak spear speck speed spell spend spent spice spicy spied spike spiky spill spine spiny spite splat split spoil spoke spoof spool spoon sport spots spout spray spree sprig spuds spunk squad squat squid stack staff stage stain stair stake stale stalk stall stamp stand stare stark stars start stash state stays steak steal steam steel steep steer stems steps stern stews stick stiff still sting stint stock stoke stole stomp stone stony stood stool stoop stops store stork storm story stout stove straw stray strip strut stuck studs study stuff stump stung stunt style suave sugar suite suits sulky sunny super surge sushi swamp swans swaps swarm sways swear sweat sweep sweet swell swept swift swims swine swing swirl swish swoop sword swore sworn swung syrup ' +
      'table tacit tacky tacos taffy tails taken takes tales talks tally talon tamed tames tango tangy tanks taped taper tapes tardy tarts taste tasty taunt teach teams tears teary tease teddy teeth tempo tends tenor tense tenth tents tepid terms tests texts thank theft their theme there these thick thief thigh thing think third thorn those three threw throw thumb thump tiara ticks tidal tides tiger tight tiled tiles tilts timer times timid tints tired title toads toast today token tolls tombs tonal toned tones tongs tonic tools tooth topaz topic torch total totem touch tough tours towel tower towns trace track trade trail train trait traps trash tread treat trees trend trial tribe trick tried tries trims trips trite troll troop trout truce truck truly trunk trust truth tubas tubes tulip tummy tunas tuned tunes tunic turns tusks tutor twang tweak tweed twice twigs twine twins twirl twist tying types ' +
      'udder ultra uncle under undid undue unfit unify union unite units unity unlit untie until upper upset urban urged urges usage users usher using usual utter ' +
      'vague valid value valve vapor vault vegan veins vents venue verbs verse video views vigil vinyl viola viral virus visit visor vista vital vivid vocal vogue voice voter votes vowel ' +
      'wacky wafer waged wager wages wagon waist waits waive waken walks walls waltz wands wants wards wares warms warns warts waste watch water waved waver waves waxed weary weave wedge weeds weedy weeks weigh weird wells whale wharf wheat wheel where which whiff while whine whiny whirl whisk white whole whose widen wider widow width wield wilds wince winch winds windy wings winks wiped wiper wipes wired wires wiser wisps witch witty wives woken woman women woods woody wools woozy words wordy works world worms worry worse worst worth would wound woven wreck wrens wrest wring wrist write wrong wrote ' +
      'yacht yards yarns yawns yearn years yeast yells yelps yield yodel young yours youth yummy zebra zeros zesty zones'
  };
  /* real words that are less common: accepted as rungs, never used as a start
     or goal, and avoided by hints and in the early stages' ladders */
  var RARE = {};
  ('ail awl bop cam cob cod cud dab din doe don dub ebb eon ewe fen fib fob gal gel gnu hew hex hob hub hue imp irk jig jot jut kin lob lug mar nib nil nip oaf ode oft ohm ply pew pip pro pry pug rev roe rue rut rye sod sow tad thy vat vex vie wad wok woo wry yap yaw yen yew ' +
    'bask bale balm boon brim buoy chap cite clad clod coup curd dame deem dire duly earl fawn fend feud flit flue foal fowl gait gala garb gild gilt gist glen gnat goad gong hilt hind hone husk jell jest jute keel kelp lard lark loam lobe lore lull malt mane meld mere mite moor musk newt nook oust peal peat pelt plod ploy prim prod prow ream rife rift rind rite rook rote sect sewn shin sift silo slew smog snob sulk tact tarp teak teal teem tern thud tier toga tote tout tram trod tuft vale vane veal vole waft wade wily wisp wove wren yowl zany ' +
    'cinch circa conch coupe covet dandy dowdy drawl droll dryly dully envoy exalt facet filly flora fauna forgo gaunt gauze gavel glean gruel guise gulch gusto heath hence idler inert infer knoll laden lingo livid lucid mealy mauve mirth nobly octet odder olden pithy plied qualm rouge sable salve scald scamp scant scram shoal shuck shunt skimp slink spunk spree sprig stoke suave tacit tepid trite twang udder undue unify usher vigil wrest hate hated hates screw').split(' ').forEach(function (w) { RARE[w.toUpperCase()] = 1; });
  var DICT = {}, LIST = {}, NB = {};
  function prep(L) {
    if (LIST[L]) return;
    var seen = {}, arr = [], buckets = {}, nb = {};
    RAW[L].split(/\s+/).forEach(function (w) {
      w = w.toUpperCase();
      if (w.length === L && /^[A-Z]+$/.test(w) && !seen[w]) { seen[w] = 1; arr.push(w); }
    });
    arr.sort();
    arr.forEach(function (w) { for (var i = 0; i < L; i++) { var k = w.slice(0, i) + '_' + w.slice(i + 1); (buckets[k] || (buckets[k] = [])).push(w); } });
    arr.forEach(function (w) {
      var out = [];
      for (var i = 0; i < L; i++) { var b = buckets[w.slice(0, i) + '_' + w.slice(i + 1)]; for (var j = 0; j < b.length; j++) if (b[j] !== w) out.push(b[j]); }
      out.sort(); nb[w] = out;
    });
    LIST[L] = arr; DICT[L] = seen; NB[L] = nb;
  }
  [3, 4, 5].forEach(prep);
  function isWord(w) { return !!(DICT[w.length] && DICT[w.length][w]); }
  /* breadth-first search: distance from one word to every word it can reach */
  function bfs(L, from) {
    var nb = NB[L], d = {}, q = [from], h = 0;
    d[from] = 0;
    while (h < q.length) {
      var w = q[h++], n = nb[w], dw = d[w] + 1;
      for (var i = 0; i < n.length; i++) if (d[n[i]] === undefined) { d[n[i]] = dw; q.push(n[i]); }
    }
    d.__order = q;
    return d;
  }
  function plural(w) { return /[^S]S$/.test(w); }
  /* number of different shortest ladders from start to target */
  function pathCount(lad) {
    var dS = lad.dS, dT = lad.dT, par = lad.par, cnt = {}, ord = dS.__order, nb = NB[lad.L];
    cnt[lad.start] = 1;
    for (var i = 0; i < ord.length; i++) {
      var w = ord[i];
      if (dS[w] >= par || !cnt[w]) continue;
      var n = nb[w];
      for (var j = 0; j < n.length; j++) if (dS[n[j]] === dS[w] + 1 && dT[n[j]] === par - dS[n[j]]) cnt[n[j]] = (cnt[n[j]] || 0) + cnt[w];
    }
    return cnt[lad.target] || 0;
  }
  /* one step closer to the goal from word w (the hint, and the shown answer) */
  function nextStep(lad, w) {
    var n = NB[lad.L][w], d = lad.dT[w], best = null;
    for (var i = 0; i < n.length; i++) if (lad.dT[n[i]] === d - 1) {
      if (lad.gold && n[i] === lad.gold && !lad.goldHit) return n[i];
      if (!best || (RARE[best] && !RARE[n[i]])) best = n[i];
    }
    return best;
  }
  function pathFrom(lad, w) { var p = [w], g = 0; while (w !== lad.target && g++ < 40) { w = nextStep(lad, w); if (!w) break; p.push(w); } return p; }
  function makeLadder(spec, seed, used) {
    var L = spec.L, list = LIST[L], nb = NB[L], r = TA.rng(seed >>> 0), par, s, t, k, lad;
    for (var a = 0; a < 900; a++) {
      par = spec.par;
      if (a > 500) par = Math.max(2, spec.par - 1);
      s = list[Math.floor(r() * list.length)];
      if (used[s] || plural(s) || RARE[s] || nb[s].length < 2) continue;
      var dS = bfs(L, s), cands = [], ord = dS.__order;
      for (k = 0; k < ord.length; k++) { var w = ord[k]; if (dS[w] === par && !plural(w) && !RARE[w] && !used[w]) cands.push(w); }
      if (!cands.length) continue;
      t = cands[Math.floor(r() * cands.length)];
      lad = { L: L, start: s, target: t, par: par, dS: dS, dT: bfs(L, t), gold: null, goldHit: false };
      lad.paths = pathCount(lad);
      if (spec.easy && a < 600) {
        if (lad.paths < 2) continue;
        var pw = pathFrom(lad, s), rare = false;
        for (k = 0; k < pw.length; k++) if (RARE[pw[k]]) rare = true;
        if (rare) continue;
      }
      if (spec.gold) {
        var gc = [], gc2 = [];
        for (k = 0; k < ord.length; k++) {
          var x = ord[k], tot = dS[x] + lad.dT[x];
          if (x === s || x === t || plural(x) || RARE[x] || dS[x] < 1 || lad.dT[x] < 1) continue;
          if (tot === par + 1) gc.push(x); else if (tot === par + 2) gc2.push(x);
        }
        var pool = gc.length ? gc : (spec.goldMax == null || spec.goldMax >= 2 ? gc2 : []); // a detour must fit in the spare moves
        if (!pool.length && a < 700) continue;
        if (pool.length) { lad.gold = pool[Math.floor(r() * pool.length)]; lad.goldCost = dS[lad.gold] + lad.dT[lad.gold] - par; }
      }
      return lad;
    }
    // never seen in testing: fall back to any reachable pair
    s = list[0]; var d0 = bfs(L, s), o = d0.__order; t = o[o.length - 1];
    lad = { L: L, start: s, target: t, par: d0[t], dS: d0, dT: bfs(L, t), gold: null, goldHit: false };
    lad.paths = pathCount(lad);
    return lad;
  }

  /* ---------- stages ---------- */
  var STAGES = [
    { name: 'First Rungs', L: 3, pars: [2, 2, 3], slack: 5, easy: true },
    { name: 'Three Letters', L: 3, pars: [3, 4], slack: 5, easy: true, tip: 'streak' },
    { name: 'Four Letters', L: 4, pars: [3, 3, 4], slack: 4, easy: true, tip: 'four' },
    { name: 'Gold Rungs', L: 4, pars: [4, 4, 5], slack: 4, gold: 1, tip: 'gold' },
    { name: 'Against the Clock', L: 4, pars: [4, 5, 5], slack: 4, gold: 0.5, timer: 1, tip: 'timer' },
    { name: 'Five Letters', L: 5, pars: [3, 4, 4], slack: 4, gold: 0.4, timer: 1, tip: 'five' },
    { name: 'The Long Ladder', L: 4, pars: [7], slack: 5, timer: 1, long: true, tip: 'long' }
  ];
  var FINAL = STAGES.length - 1;
  function skyStage(k) { // k = 1, 2, 3 ...
    var five = k % 2 === 0, hard = k >= 3;
    // fewer spare moves, longer climbs and less time as you go higher
    return { name: 'Sky ' + k, L: five ? 5 : 4, pars: five ? (hard ? [5, 5, 6] : [4, 5, 5]) : (hard ? [6, 6, 7] : [5, 6, 6]), slack: k === 1 ? 2 : 1, gold: 0.5, timer: Math.pow(0.9, k), sky: k, tip: k === 1 ? 'sky' : null };
  }
  function stageOf(i) { return i <= FINAL ? STAGES[i] : skyStage(i - FINAL); }
  function stageLabel(i) { return i <= FINAL ? (i === FINAL ? 'FINAL' : 'STAGE ' + (i + 1)) : 'SKY ' + (i - FINAL); }
  var BASE = { 3: 100, 4: 150, 5: 220 };
  var TIPS = {
    how: { t: 'HOW TO CLIMB', s: 'Change one letter at a time until your word matches the GOAL. Every rung must be a real word. Tap a letter, then a new letter.' },
    hint: { t: 'NEW: HINTS', s: 'Stuck? HINT shows the next best step. It costs points, so use it when you need it.' },
    streak: { t: 'NEW: PAR STREAK', s: 'Par is the fewest steps possible. Hit par ladder after ladder, with no hints, for a growing streak bonus.' },
    four: { t: 'NEW: FOUR LETTERS', s: 'Longer words, longer climbs. Green letters already match the goal.' },
    gold: { t: 'NEW: GOLD RUNG', s: 'Step on the gold word for a big bonus. It takes extra steps, so you lose par and your streak. Worth it?' },
    timer: { t: 'NEW: THE CLOCK', s: 'Every ladder has a timer now. Time left pays a bonus. Run out and you lose a heart.' },
    five: { t: 'NEW: FIVE LETTERS', s: 'Five letter words have fewer links. Think a step ahead.' },
    long: { t: 'FINAL: THE LONG LADDER', s: 'One long climb, par 7. Reach the goal to beat the game.' },
    sky: { t: 'BEYOND THE TOP', s: 'Sky ladders go on and on: one spare move, less time each stage, and no hearts back. How high can you climb?' }
  };

  /* ---------- layout ---------- */
  var BAND = 48, GOAL_Y = 76, ACT_Y = 184, ACT_H = 68, PIP_Y = 268, HIST_Y = 288, ROW_H = 29, BTN_Y = 406, BTN_H = 42, KEY_Y = 456;
  function tileGeom(L) {
    var w = L === 3 ? 78 : L === 4 ? 70 : 60, gap = L === 3 ? 12 : L === 4 ? 10 : 8, tot = L * w + (L - 1) * gap;
    return { w: w, gap: gap, x0: (W - tot) / 2, y: ACT_Y, h: ACT_H, tot: tot };
  }
  var KEYS = [];
  (function () {
    var rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'], kw = 35.2, gap = 4, kh = 56, vg = 5;
    rows.forEach(function (row, ri) {
      var tot = row.length * kw + (row.length - 1) * gap, x0 = (W - tot) / 2;
      for (var i = 0; i < row.length; i++) KEYS.push({ ch: row[i], x: x0 + i * (kw + gap), y: KEY_Y + ri * (kh + vg), w: kw, h: kh, row: ri });
    });
  })();
  var BTNS = [{ id: 'undo', x: 12, y: BTN_Y, w: 118, h: BTN_H }, { id: 'hint', x: 141, y: BTN_Y, w: 118, h: BTN_H }, { id: 'skip', x: 270, y: BTN_Y, w: 118, h: BTN_H }];
  var END_BTNS = [{ id: 'more', x: 50, y: 452, w: 300, h: 58 }, { id: 'finish', x: 90, y: 524, w: 220, h: 48 }];
  function keyAt(x, y) {
    if (y < KEY_Y - 6 || y > H) return null;
    var row = y < KEY_Y + 58.5 ? 0 : y < KEY_Y + 119.5 ? 1 : 2, best = null, bd = 1e9;
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i];
      if (k.row !== row) continue;
      var d = Math.abs(k.x + k.w / 2 - x);
      if (d < bd) { bd = d; best = k; }
    }
    return bd <= best.w / 2 + 14 ? best : null;
  }
  function tileAt(x, y, L) {
    if (y < ACT_Y - 18 || y > ACT_Y + ACT_H + 14) return -1;
    var tg = tileGeom(L);
    if (x < tg.x0 - 18 || x > tg.x0 + tg.tot + 18) return -1;
    return C(Math.floor((x - tg.x0 + tg.gap / 2) / (tg.w + tg.gap)), 0, L - 1);
  }
  function btnAt(list, x, y) {
    for (var i = 0; i < list.length; i++) { var b = list[i]; if (x >= b.x - 4 && x <= b.x + b.w + 4 && y >= b.y - 5 && y <= b.y + b.h + 5) return b.id; }
    return null;
  }
  function histRows() { return Math.min(4, S.chain.length - 1); }

  /* ---------- sound ---------- */
  function sndSelect(i) { TA.tone({ f: 620 + i * 90, d: 0.05, type: 'square', v: 0.07 }); TA.tone({ f: 1240 + i * 180, d: 0.04, type: 'sine', v: 0.04, at: 0.02 }); }
  function sndStep(n) {
    var f = TA.note(Math.min(13, n), 330);
    TA.tone({ f: f, d: 0.22, type: 'triangle', v: 0.18 });
    TA.tone({ f: f * 2, d: 0.12, type: 'sine', v: 0.07, at: 0.01 });
    TA.tone({ noise: true, f: 5200, f2: 1600, d: 0.05, v: 0.05, hp: true });
  }
  function sndBad() { TA.tone({ f: 180, f2: 110, d: 0.16, type: 'square', v: 0.11 }); TA.tone({ f: 120, f2: 90, d: 0.14, type: 'sawtooth', v: 0.06, at: 0.05 }); }
  function sndUndo() { TA.tone({ f: 760, f2: 360, d: 0.12, type: 'triangle', v: 0.13 }); }
  function sndHint() { [7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.16, type: 'sine', v: 0.13, at: i * 0.05 }); }); }
  function sndGold() { TA.sfx('coin', 4); TA.tone({ f: 1568, d: 0.3, type: 'sine', v: 0.08, at: 0.12 }); }
  function sndSolve(par) {
    var steps = par ? [0, 4, 7, 9, 12] : [0, 2, 4, 7];
    steps.forEach(function (s, i) { TA.tone({ f: TA.note(s, 523), d: 0.22, type: 'square', v: 0.09, at: i * 0.07 }); TA.tone({ f: TA.note(s, 262), d: 0.3, type: 'triangle', v: 0.1, at: i * 0.07 }); });
    if (par) TA.tone({ noise: true, f: 7000, d: 0.3, v: 0.05, hp: true, at: 0.3 });
  }
  function sndStage() { [0, 4, 7, 12, 16].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.4, type: 'triangle', v: 0.13, at: i * 0.09 }); }); TA.tone({ f: 98, d: 0.9, type: 'sine', v: 0.2 }); }
  function sndEnding() { TA.sfx('boom'); [0, 2, 4, 7, 9, 12, 14, 16].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.5, type: 'triangle', v: 0.12, at: 0.1 + i * 0.08 }); }); }
  var MUS = { t: 0, beat: -1 }, CHORDS = [[130.81, 164.81, 196], [110, 130.81, 164.81], [87.31, 110, 130.81], [98, 123.47, 146.83]];
  function music(raw) {
    MUS.t += raw;
    var b = Math.floor(MUS.t / 0.6);
    if (b === MUS.beat) return;
    MUS.beat = b;
    if (TA.isMuted && TA.isMuted()) return;
    var ch = CHORDS[Math.floor(b / 4) % 4], beat = b % 4, urgent = S.timed && S.timeLeft < 8 && S.phase === 'play';
    if (beat === 0) { TA.tone({ f: ch[0], d: 2.3, type: 'sine', v: 0.035 }); TA.tone({ f: ch[2], d: 2.3, type: 'sine', v: 0.02, at: 0.02 }); }
    TA.tone({ f: ch[beat % 3] * 2, d: 0.28, type: 'triangle', v: urgent ? 0.03 : 0.014 });
  }

  /* ---------- run state ---------- */
  var S = null, taught = TA.store.get('tinyarcade_word-ladder_taught', false) === true;
  var BG = { t: 0, letters: [] };
  (function () { var r = TA.rng(91); for (var i = 0; i < 16; i++) BG.letters.push({ x: r() * W, y: r() * H, s: 14 + r() * 26, v: 6 + r() * 10, ch: String.fromCharCode(65 + Math.floor(r() * 26)), a: 0.04 + r() * 0.06, rot: (r() - 0.5) * 0.6 }); })();

  function newRun(g) {
    S = {
      t: 0, si: 0, li: 0, solvedIn: 0, attempt: 0, hearts: 3, lad: null, chain: [], moves: 0, limit: 0, hints: 0,
      sel: -1, cursor: 0, kb: false, phase: 'play', phaseT: 0, timed: false, timeLeft: 0, timeMax: 0, grace: 0,
      streak: 0, bestStreak: 0, parCount: 0, solved: 0, used: {}, seedBase: Math.floor(g.rng() * 1e9) >>> 0,
      tip: null, tipT: 0, tipShown: {}, banner: null, bannerT: 0, msg: '', msgT: 0, skipArm: 0, hintOn: false,
      hintShow: null, pop: [0, 0, 0, 0, 0], wob: 0, hop: 0, mood: 0, climb: 0, climbV: 0, scrollA: 0,
      tally: null, failWhy: '', failPath: null, ending: false, beat: false, over: false, totalTime: 0, keyFlash: {}, guide: !taught
    };
    MUS.t = 0; MUS.beat = -1;
    startLadder(g);
    g.stat('lvl', 1); g.stat('lives', S.hearts);
  }
  function ladderSeed() { return (S.seedBase + (S.si + 1) * 7919 + S.li * 104729 + S.attempt * 15485863) >>> 0; }
  function startLadder(g) {
    var st = stageOf(S.si), par = st.pars[Math.min(S.solvedIn, st.pars.length - 1)];
    var r = TA.rng(ladderSeed() ^ 0x5bd1e995);
    var spec = { L: st.L, par: par, easy: st.easy, gold: st.gold && r() < st.gold, goldMax: st.slack };
    var lad = makeLadder(spec, ladderSeed(), S.used);
    S.used[lad.start] = 1; S.used[lad.target] = 1;
    S.lad = lad; S.chain = [lad.start]; S.moves = 0; S.hints = 0; S.limit = lad.par + st.slack;
    S.sel = -1; S.msgT = 0; S.badT = 0; S.cursor = C(S.cursor, 0, st.L - 1); S.phase = 'play'; S.phaseT = 0; S.hintShow = null; S.skipArm = 0; S.tally = null; S.failPath = null;
    S.timed = !!st.timer;
    if (S.timed) {
      var base = st.long ? 30 + 10 * lad.par : st.L === 5 ? 14 + 9 * lad.par : 12 + 8 * lad.par;
      if (st.sky) base = Math.max(4 * lad.par + 5, base * st.timer);
      S.timeMax = S.timeLeft = Math.round(base); S.grace = 1.4;
    }
    if (S.si === 0 && S.solvedIn === 1) S.hintOn = true;
    if (S.si > 0) S.hintOn = true;
    // one callout per new thing, the first time it shows up in a run
    var tip = null;
    if (S.si === 0 && S.solvedIn === 0 && !S.tipShown.how) tip = 'how';
    else if (S.si === 0 && S.solvedIn === 1 && !S.tipShown.hint) tip = 'hint';
    else if (S.solvedIn === 0 && st.tip && !S.tipShown[st.tip]) tip = st.tip;
    if (tip) { S.tipShown[tip] = 1; S.tip = TIPS[tip]; S.tipT = tip === 'how' ? 9 : 6.5; g.sfx('power'); }
    else S.tip = null;
    S.banner = { k: stageLabel(S.si) + ' · ' + st.name.toUpperCase(), t: (st.long ? 'The final climb' : 'Ladder ' + (S.solvedIn + 1) + ' of ' + st.pars.length) + ' · Par ' + lad.par };
    S.bannerT = tip ? 0 : 1.8;
    g.stat('lvl', S.si <= FINAL ? S.si + 1 : 'Sky ' + (S.si - FINAL));
  }
  function stageMult() { return 1 + 0.15 * S.si; }
  function curWord() { return S.chain[S.chain.length - 1]; }

  function select(g, i) {
    if (S.phase !== 'play') return;
    if (S.sel === i) { S.sel = -1; g.sfx('click'); return; }
    S.sel = i; S.cursor = i; sndSelect(i);
    S.pop[i] = Math.max(S.pop[i], 0.5);
  }
  function tileX(i) { var tg = tileGeom(S.lad.L); return tg.x0 + i * (tg.w + tg.gap) + tg.w / 2; }
  function applyLetter(g, ch) {
    if (S.phase !== 'play') return false;
    var slot = S.sel >= 0 ? S.sel : (S.kb ? S.cursor : -1);
    S.keyFlash[ch] = 0.25;
    if (slot < 0) { g.sfx('click'); say('Tap a letter in the word first'); S.wob = 0.35; return false; }
    var cur = curWord();
    if (cur[slot] === ch) { g.sfx('click'); S.pop[slot] = 0.4; return false; }
    var w = cur.slice(0, slot) + ch + cur.slice(slot + 1), tx = tileX(slot), ty = ACT_Y + ACT_H / 2;
    if (!isWord(w)) {
      sndBad(); g.buzz(25); S.wob = 0.45; S.badSlot = slot; S.badCh = ch; S.badT = 0.55;
      say(w + ' is not in the word list');
      return false;
    }
    S.moves++;
    var at = S.chain.indexOf(w);
    if (at >= 0) S.chain.length = at + 1; else S.chain.push(w);
    S.sel = -1; S.hintShow = null; S.scrollA = 1; S.hop = 1; S.climb += 1;
    S.pop[slot] = 1;
    sndStep(S.chain.length);
    g.fx.burst(tx, ty, w[slot] === S.lad.target[slot] ? COL.green : COL.cyan, 14, 170, 2.6, 0.5);
    g.fx.ring(tx, ty, COL.cyan, 46, 0.3);
    if (S.lad.gold && w === S.lad.gold && !S.lad.goldHit) {
      S.lad.goldHit = true; sndGold();
      g.fx.burst(W / 2, ty, COL.gold, 34, 260, 3.2, 0.8); g.fx.flash(COL.gold, 0.18);
      g.fx.text(W / 2, ty - 50, 'GOLD RUNG!', COL.gold, 26);
    }
    if (w === S.lad.target) solved(g);
    else if (S.moves >= S.limit) fail(g, 'moves');
    return true;
  }
  function say(m) { S.msg = m; S.msgT = 1.6; }
  function undo(g, toIndex) {
    if (S.phase !== 'play' || S.chain.length < 2) { g.sfx('click'); return; }
    var n = toIndex == null ? S.chain.length - 2 : toIndex;
    S.chain.length = n + 1; S.sel = -1; S.hintShow = null; S.climb = Math.max(0, S.climb - 0.5);
    sndUndo(); S.pop = S.pop.map(function () { return 0.5; });
  }
  function hintCost() { return Math.round(BASE[S.lad.L] * stageMult() * 0.3 / 5) * 5; }
  function hint(g) {
    if (S.phase !== 'play' || !S.hintOn) return;
    var cur = curWord(), nx = nextStep(S.lad, cur);
    if (!nx) return;
    for (var i = 0; i < cur.length; i++) if (cur[i] !== nx[i]) break;
    var cost = hintCost();
    if (g.score < cost) { g.sfx('miss'); say('A hint costs ' + cost + ' pts. Climb for points first'); S.wob = 0.2; return; }
    S.hints++;
    g.addScore(-cost);
    S.hintShow = { slot: i, ch: nx[i] }; S.sel = i; S.cursor = i;
    sndHint();
    g.fx.text(W - 70, BTN_Y - 8, '-' + cost, COL.pink, 18);
    g.fx.ring(tileX(i), ACT_Y + ACT_H / 2, COL.gold, 52, 0.4);
  }
  function skip(g) {
    if (S.phase !== 'play') return;
    if (S.skipArm <= 0) { S.skipArm = 2.2; g.sfx('click'); say('Tap SKIP again to give up this ladder'); return; }
    fail(g, 'skip');
  }

  function solved(g) {
    var lad = S.lad, st = stageOf(S.si), base = Math.round(BASE[lad.L] * stageMult() * (st.long ? 2 : 1) / 5) * 5;
    var over = S.moves - lad.par, mult = over <= 0 ? 2 : over === 1 ? 1.5 : over === 2 ? 1.2 : 1;
    var lines = [], pts = Math.round(base * mult);
    lines.push([over <= 0 ? 'PAR!' : 'Solved in ' + S.moves + ' (par ' + lad.par + ')', pts]);
    var clean = over <= 0 && S.hints === 0;
    if (clean) { S.streak++; S.parCount++; } else S.streak = 0;
    S.bestStreak = Math.max(S.bestStreak, S.streak);
    if (S.streak >= 2) { var sb = Math.round(base * 0.25 * Math.min(4, S.streak - 1)); lines.push(['Par streak x' + S.streak, sb]); pts += sb; }
    if (lad.goldHit) { var gb = Math.round(base * 0.8); lines.push(['Gold rung', gb]); pts += gb; }
    if (S.timed) { var tb = Math.round(S.timeLeft * 4 * (lad.L - 2)); if (tb > 0) { lines.push(['Time left ' + Math.ceil(S.timeLeft) + 's', tb]); pts += tb; } }
    g.addScore(pts);
    S.solved++; S.phase = 'solved'; S.phaseT = 0; S.tally = { lines: lines, total: pts, par: over <= 0 };
    S.mood = 1; S.sel = -1;
    sndSolve(over <= 0);
    var cy = GOAL_Y + 20;
    g.fx.burst(W / 2, cy, over <= 0 ? COL.gold : COL.green, 40, 300, 3.4, 0.9);
    g.fx.burst(W / 2, ACT_Y + 34, COL.cyan, 24, 220, 2.6, 0.7);
    g.fx.text(W / 2, ACT_Y - 18, over <= 0 ? 'PAR!' : 'CLIMBED!', over <= 0 ? COL.gold : COL.green, 34);
    g.fx.shake(4, 0.2);
    if (S.guide) { S.guide = false; taught = true; TA.store.set('tinyarcade_word-ladder_taught', true); }
  }
  function fail(g, why) {
    S.hearts--; S.streak = 0;
    S.phase = 'failed'; S.phaseT = 0; S.failWhy = why; S.sel = -1; S.mood = -1; S.skipArm = 0;
    S.failPath = pathFrom(S.lad, S.lad.start);
    g.stat('lives', Math.max(0, S.hearts));
    TA.sfx('hurt'); g.buzz(80);
    g.fx.shake(9, 0.35); g.fx.flash(COL.pink, 0.22);
  }
  function afterFail(g) {
    if (S.hearts <= 0) { finish(g, false); return; }
    S.attempt++;
    startLadder(g);
  }
  function advance(g) {
    S.solvedIn++; S.li++;
    var st = stageOf(S.si);
    if (S.solvedIn >= st.pars.length) {
      var wasFinal = S.si === FINAL;
      S.si++; S.solvedIn = 0; S.attempt = 0;
      var sky = S.si > FINAL + 1, gained = !sky && S.hearts < 3; // no hearts back above the Long Ladder
      if (!sky) S.hearts = Math.min(3, S.hearts + 1);
      g.stat('lives', S.hearts);
      if (wasFinal) { S.beat = true; S.phase = 'ending'; S.phaseT = 0; sndEnding(); g.fx.flash(COL.gold, 0.4); g.fx.shake(10, 0.5); return; }
      S.phase = 'stage'; S.phaseT = 0; S.stageMsg = { k: stageLabel(S.si - 1) + ' CLEAR', s: sky ? 'No hearts back up here' : gained ? '+1 heart' : 'Hearts full' };
      sndStage(); g.fx.burst(W / 2, 330, COL.violet, 50, 320, 3.4, 1);
      return;
    }
    S.attempt = 0;
    startLadder(g);
  }
  function finish(g, climbed) {
    if (S.over) return;
    S.over = true;
    var st = stageOf(Math.min(S.si, FINAL + 50));
    var where = S.beat ? (S.si > FINAL + 1 ? 'You climbed the Long Ladder and reached ' + stageLabel(S.si).toLowerCase().replace('sky', 'Sky') + '.' : 'You climbed the Long Ladder!') : 'You reached ' + stageLabel(S.si).replace('STAGE', 'stage').replace('FINAL', 'the Long Ladder') + (S.si < FINAL ? ': ' + st.name + '.' : '.');
    g.over({
      title: climbed ? 'Ladder climbed!' : S.beat ? 'Sky high!' : 'Out of hearts',
      message: where,
      stats: [['Ladders', S.solved], ['At par', S.parCount], ['Best streak', S.bestStreak]],
      delay: 500
    });
  }
  function keepClimbing(g) { S.phase = 'play'; startLadder(g); }

  /* ---------- update ---------- */
  function update(g, dt, raw) {
    S.t += dt; S.phaseT += dt; S.totalTime += dt; BG.t += dt;
    music(raw);
    if (S.tipT > 0) { S.tipT -= dt; if (S.chain.length > 1 && S.tipT > 0.5 && S.phaseT > 1.5) S.tipT = 0.5; } // the callout steps aside once the climb starts
    if (S.bannerT > 0) S.bannerT -= dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.skipArm > 0) S.skipArm -= dt;
    if (S.badT > 0) S.badT -= dt;
    for (var i = 0; i < 5; i++) S.pop[i] = Math.max(0, S.pop[i] - dt * 3);
    for (var k in S.keyFlash) { S.keyFlash[k] -= dt; if (S.keyFlash[k] <= 0) delete S.keyFlash[k]; }
    S.wob = Math.max(0, S.wob - dt); S.hop = Math.max(0, S.hop - dt * 3.2); S.scrollA = Math.max(0, S.scrollA - dt * 5);
    S.climbV += (S.climb - S.climbV) * Math.min(1, dt * 3);
    if (S.mood !== 0 && S.phase === 'play') S.mood = 0;
    if (S.phase === 'play') {
      if (S.timed) {
        if (S.grace > 0) S.grace -= dt;
        else {
          var prev = S.timeLeft;
          S.timeLeft -= dt;
          if (S.timeLeft <= 5 && Math.ceil(prev) !== Math.ceil(S.timeLeft) && S.timeLeft > 0) g.sfx('tick');
          if (S.timeLeft <= 0) { S.timeLeft = 0; fail(g, 'time'); }
        }
      }
    } else if (S.phase === 'solved') { if (S.phaseT > 2.3) advance(g); }
    else if (S.phase === 'failed') { if (S.phaseT > 3.4) afterFail(g); }
    else if (S.phase === 'stage') { if (S.phaseT > 2.2) startLadder(g); }
  }
  function cont(g) {
    if (S.phase === 'solved' && S.phaseT > 0.5) advance(g);
    else if (S.phase === 'failed' && S.phaseT > 1.3) afterFail(g);
    else if (S.phase === 'stage' && S.phaseT > 0.6) startLadder(g);
  }

  /* ---------- drawing ---------- */
  var bgBase = null, starL = null;
  function base() {
    if (bgBase) return bgBase;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#111522'); gr.addColorStop(0.55, '#0b0d1a'); gr.addColorStop(1, '#080A12');
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    var blob = function (cx, cy, r, col) { var g2 = x.createRadialGradient(cx, cy, 4, cx, cy, r); g2.addColorStop(0, col); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, H); };
    blob(W * 0.5, 40, 280, 'rgba(139,92,246,0.22)');
    blob(W * 0.1, 420, 240, 'rgba(77,141,255,0.12)');
    blob(W * 0.95, 300, 220, 'rgba(244,114,182,0.10)');
    bgBase = c; return c;
  }
  function stars() {
    if (starL) return starL;
    var r = TA.rng(7);
    starL = [0, 1].map(function (layer) {
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var x = c.getContext('2d'), n = layer ? 24 : 70;
      for (var i = 0; i < n; i++) {
        var sx = r() * W, sy = r() * H, sr = layer ? 0.9 + r() * 1.2 : 0.3 + r() * 0.8;
        x.globalAlpha = layer ? 0.4 + r() * 0.4 : 0.15 + r() * 0.35; x.fillStyle = r() < 0.25 ? '#ffd9f0' : '#d4e2ff';
        x.beginPath(); x.arc(sx, sy, sr, 0, TAU); x.fill();
      }
      return c;
    });
    return starL;
  }
  function font(sz, wt) { return (wt || '800') + ' ' + sz + 'px ' + FONT; }
  function rr(ctx, x, y, w, h, r) { TA.rrect(ctx, x, y, w, h, r); }
  function drawBg(g, ctx) {
    ctx.drawImage(base(), 0, 0);
    var climbPx = (S ? S.climbV : 0) * 26, L = stars();
    for (var i = 0; i < 2; i++) {
      var off = ((climbPx * (i ? 0.6 : 0.25)) + BG.t * (i ? 6 : 2)) % H;
      ctx.drawImage(L[i], 0, off - H); ctx.drawImage(L[i], 0, off);
    }
    // far ladders drifting down as you climb
    ctx.save();
    ctx.strokeStyle = 'rgba(139,92,246,0.10)'; ctx.lineWidth = 3;
    var far = [[70, 0.35], [330, 0.5], [205, 0.2]];
    for (var f = 0; f < far.length; f++) {
      var fx = far[f][0], sp = far[f][1], oy = (climbPx * sp + BG.t * 3) % 40;
      ctx.beginPath(); ctx.moveTo(fx - 16, 0); ctx.lineTo(fx - 16, H); ctx.moveTo(fx + 16, 0); ctx.lineTo(fx + 16, H); ctx.stroke();
      ctx.lineWidth = 2;
      for (var yy = oy - 40; yy < H; yy += 40) { ctx.beginPath(); ctx.moveTo(fx - 16, yy); ctx.lineTo(fx + 16, yy); ctx.stroke(); }
      ctx.lineWidth = 3;
    }
    ctx.restore();
    // floating letters
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (var j = 0; j < BG.letters.length; j++) {
      var b = BG.letters[j], y = ((b.y - BG.t * b.v + climbPx * 0.4) % H + H) % H;
      ctx.globalAlpha = b.a; ctx.fillStyle = j % 3 === 0 ? COL.pink : j % 3 === 1 ? COL.cyan : COL.violet;
      ctx.font = font(b.s, '900');
      ctx.save(); ctx.translate(b.x, y); ctx.rotate(b.rot + Math.sin(BG.t * 0.3 + j) * 0.1); ctx.fillText(b.ch, 0, 0); ctx.restore();
    }
    ctx.restore();
  }
  function glowStroke(ctx, color, blur) { ctx.shadowColor = color; ctx.shadowBlur = blur; }
  function drawRails(ctx) {
    var top = GOAL_Y - 10, bot = BTN_Y - 8, lx = 16, rx = W - 16;
    ctx.save();
    var gr = ctx.createLinearGradient(0, top, 0, bot);
    gr.addColorStop(0, 'rgba(255,209,102,0.85)'); gr.addColorStop(0.35, 'rgba(139,92,246,0.9)'); gr.addColorStop(1, 'rgba(77,141,255,0.25)');
    ctx.strokeStyle = gr; ctx.lineWidth = 4; ctx.lineCap = 'round';
    glowStroke(ctx, COL.violet, 10);
    ctx.beginPath(); ctx.moveTo(lx, top); ctx.lineTo(lx, bot); ctx.moveTo(rx, top); ctx.lineTo(rx, bot); ctx.stroke();
    ctx.shadowBlur = 0;
    // ghost rungs between the active word and the goal: one per step left to par
    var left = S.lad ? Math.max(0, S.lad.par - S.moves) : 0, gy0 = GOAL_Y + 50, gy1 = ACT_Y - 10;
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
    var n = Math.min(left, 4);
    for (var i = 0; i < n; i++) { var y = gy1 - (i + 0.5) * (gy1 - gy0) / Math.max(1, n); ctx.beginPath(); ctx.moveTo(lx + 4, y); ctx.lineTo(rx - 4, y); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.restore();
  }
  function tile(ctx, x, y, w, h, ch, o) {
    o = o || {};
    var lift = o.lift || 0, sc = 1 + (o.pop || 0) * 0.12;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2 - lift); ctx.scale(sc, sc);
    var stroke = o.stroke || COL.violet;
    var gr = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    gr.addColorStop(0, o.fillTop || '#2a2350'); gr.addColorStop(1, o.fillBot || '#151735');
    if (o.glow) { glowStroke(ctx, stroke, o.glow); }
    rr(ctx, -w / 2, -h / 2, w, h, Math.min(14, w * 0.2)); ctx.fillStyle = gr; ctx.fill();
    ctx.lineWidth = o.lw || 2.5; ctx.strokeStyle = stroke; ctx.stroke();
    ctx.shadowBlur = 0;
    // top shine
    ctx.globalAlpha = 0.07; rr(ctx, -w / 2 + 5, -h / 2 + 4, w - 10, h * 0.26, 6); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.globalAlpha = 1;
    if (ch) { ctx.font = font(o.size || Math.round(h * 0.56), '900'); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = o.color || COL.white; ctx.fillText(ch, 0, 2); }
    ctx.restore();
  }
  function wordRow(ctx, word, cx, y, tw, th, gap, o) {
    var tot = word.length * tw + (word.length - 1) * gap, x0 = cx - tot / 2;
    for (var i = 0; i < word.length; i++) {
      var match = o.target && word[i] === o.target[i];
      tile(ctx, x0 + i * (tw + gap), y, tw, th, word[i], { stroke: o.stroke ? o.stroke : match ? COL.green : COL.violet, color: o.color ? o.color : match ? '#d9ff9e' : COL.white, size: o.size, lw: o.lw || 1.8, fillTop: o.fillTop, fillBot: o.fillBot, glow: o.glow });
    }
  }
  function drawGoal(g, ctx) {
    var lad = S.lad, L = lad.L, tw = 40, gap = 6, cur = curWord();
    var tot = L * tw + (L - 1) * gap, x0 = (W - tot) / 2, done = S.phase === 'solved' || S.phase === 'ending';
    // plate
    ctx.save();
    var px = x0 - 52, pw = tot + 104;
    rr(ctx, px, GOAL_Y - 22, pw, 70, 16);
    var gr = ctx.createLinearGradient(0, GOAL_Y - 22, 0, GOAL_Y + 48); gr.addColorStop(0, 'rgba(255,209,102,0.16)'); gr.addColorStop(1, 'rgba(139,92,246,0.10)');
    ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    TA.text(ctx, 'GOAL', W / 2, GOAL_Y - 10, 11, COL.gold, 'center', '900');
    for (var i = 0; i < L; i++) {
      var m = cur[i] === lad.target[i];
      tile(ctx, x0 + i * (tw + gap), GOAL_Y, tw, 40, lad.target[i], { stroke: done ? COL.gold : m ? COL.green : 'rgba(255,209,102,0.7)', color: done ? '#fff3c4' : m ? '#d9ff9e' : '#ffe9b0', size: 24, lw: 2, fillTop: '#2e2742', fillBot: '#1a1830', glow: done ? 14 : 0 });
    }
    if (S.timed) drawTimer(g, ctx);
    // gold rung pill
    if (lad.gold) {
      var gy = GOAL_Y + 52, txt = lad.goldHit ? 'GOLD RUNG ' + lad.gold + ' ✓' : 'GOLD RUNG: ' + lad.gold + '  +BONUS';
      ctx.save(); ctx.font = font(13, '900'); var tw2 = ctx.measureText(txt).width + 26;
      rr(ctx, W / 2 - tw2 / 2, gy, tw2, 22, 11);
      ctx.fillStyle = lad.goldHit ? 'rgba(255,209,102,0.35)' : 'rgba(255,209,102,0.14)'; ctx.fill();
      ctx.strokeStyle = COL.gold; ctx.lineWidth = 1.5; ctx.globalAlpha = lad.goldHit ? 1 : 0.7 + 0.3 * Math.sin(S.t * 4); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.restore();
      TA.text(ctx, txt, W / 2, gy + 11.5, 13, COL.gold, 'center', '900');
    }
  }
  function drawTimer(g, ctx) {
    var f = C(S.timeLeft / Math.max(1, S.timeMax), 0, 1), low = S.timeLeft < 8, x = 40, w = W - 80, y = BAND + 4;
    ctx.save();
    rr(ctx, x, y, w, 6, 3); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill();
    if (f > 0) { rr(ctx, x, y, Math.max(6, w * f), 6, 3); ctx.fillStyle = low ? COL.pink : COL.cyan; if (low) { ctx.shadowColor = COL.pink; ctx.shadowBlur = 10; } ctx.fill(); }
    ctx.restore();
    TA.text(ctx, Math.ceil(S.timeLeft) + 's', W - 36, y + 3, 12, low ? COL.pink : COL.cyan, 'left', '900');
  }
  function drawActive(g, ctx) {
    var lad = S.lad, L = lad.L, tg = tileGeom(L), cur = curWord();
    var wob = S.wob > 0 ? Math.sin(S.wob * 60) * 6 * (S.wob / 0.45) : 0;
    for (var i = 0; i < L; i++) {
      var x = tg.x0 + i * (tg.w + tg.gap) + wob, sel = i === S.sel || (S.kb && S.sel < 0 && i === S.cursor && S.phase === 'play');
      var m = cur[i] === lad.target[i], ch = cur[i], col = COL.white;
      var stroke = sel ? COL.cyan : m ? COL.green : COL.violet;
      if (S.badT > 0 && S.badSlot === i) { ch = S.badCh; col = COL.pink; stroke = COL.pink; }
      else if (m) col = '#e3ffb0';
      tile(ctx, x, tg.y, tg.w, tg.h, ch, { stroke: stroke, color: col, lift: sel ? 6 : S.hop * 4, pop: S.pop[i], glow: sel ? 18 : m ? 8 : 6, lw: sel ? 3.5 : 2.5, fillTop: sel ? '#2f3a6e' : '#2a2350' });
      if (sel) {
        var cx = x + tg.w / 2, cy = tg.y + tg.h + 6 + Math.sin(S.t * 8) * 2;
        ctx.save(); ctx.fillStyle = COL.cyan; ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx - 7, cy + 5); ctx.lineTo(cx + 7, cy + 5); ctx.closePath(); ctx.fill(); ctx.restore();
      }
      if (S.hintShow && S.hintShow.slot === i) {
        ctx.save(); ctx.globalAlpha = 0.7 + 0.3 * Math.sin(S.t * 6);
        rr(ctx, x + tg.w - 22, tg.y - 10, 26, 26, 8); ctx.fillStyle = COL.gold; ctx.fill();
        ctx.restore();
        TA.text(ctx, S.hintShow.ch, x + tg.w - 9, tg.y + 3.5, 16, '#2a1a00', 'center', '900');
      }
    }
  }
  /* first ladder of a new player's first run: point at the next tap */
  function drawGuide(g, ctx) {
    var lad = S.lad, L = lad.L, tg = tileGeom(L), cur = curWord();
    if (S.guide && S.phase === 'play' && g.begun !== false) {
      var nx = nextStep(lad, cur);
      if (nx) {
        for (var j = 0; j < L; j++) if (cur[j] !== nx[j]) break;
        var pulse = 0.5 + 0.5 * Math.sin(S.t * 6), gx, gyy;
        if (S.sel !== j) { gx = tg.x0 + j * (tg.w + tg.gap) + tg.w / 2; gyy = tg.y + tg.h / 2; }
        else { var kk = KEYS.filter(function (q) { return q.ch === nx[j]; })[0]; gx = kk.x + kk.w / 2; gyy = kk.y + kk.h / 2; }
        ctx.save(); ctx.strokeStyle = COL.gold; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + 0.5 * pulse;
        ctx.beginPath(); ctx.arc(gx, gyy, 30 + pulse * 6, 0, TAU); ctx.stroke();
        // a little pointing hand: a dot with a tail
        ctx.fillStyle = COL.gold; ctx.beginPath(); ctx.arc(gx + 20, gyy - 24 - pulse * 4, 6, 0, TAU); ctx.fill();
        ctx.restore();
      }
    }
  }
  function drawPips(ctx) {
    var lim = S.limit, par = S.lad.par, n = lim, sp = Math.min(16, 220 / n), x0 = W / 2 - (n - 1) * sp / 2, y = PIP_Y;
    TA.text(ctx, 'MOVES ' + S.moves, x0 - 16, y, 12, COL.dim, 'right', '800');
    TA.text(ctx, 'PAR ' + par, x0 + (n - 1) * sp + 16, y, 12, COL.cyan, 'left', '800');
    for (var i = 0; i < n; i++) {
      var x = x0 + i * sp, used = i < S.moves, isPar = i < par;
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, 4.5, 0, TAU);
      ctx.strokeStyle = isPar ? COL.cyan : COL.pink; ctx.lineWidth = 1.6;
      if (used) { ctx.fillStyle = isPar ? COL.cyan : COL.pink; ctx.fill(); } else { ctx.globalAlpha = 0.6; ctx.stroke(); }
      ctx.restore();
    }
  }
  function drawHistory(g, ctx) {
    var ch = S.chain, n = ch.length - 1;
    if (n <= 0) return;
    var L = S.lad.L, tw = L === 5 ? 24 : 26, th = 24, gap = 4;
    var rows = [], i;
    if (n <= 4) for (i = n - 1; i >= 0; i--) rows.push({ w: ch[i], idx: i });
    else { for (i = n - 1; i >= n - 3; i--) rows.push({ w: ch[i], idx: i }); rows.push({ w: ch[0], idx: 0, gapAbove: true }); }
    var off = -S.scrollA * ROW_H;
    for (var r = 0; r < rows.length; r++) {
      var y = HIST_Y + r * ROW_H + (r === 0 ? 0 : 0) + off * (r === 0 ? 1 : 0.4), a = 1 - r * 0.16;
      ctx.save(); ctx.globalAlpha = C(a, 0.3, 1) * (r === 0 ? 1 - S.scrollA * 0.6 : 1);
      // rung across the rails
      ctx.strokeStyle = 'rgba(139,92,246,0.45)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(18, y + th / 2); ctx.lineTo(W - 18, y + th / 2); ctx.stroke();
      wordRow(ctx, rows[r].w, W / 2, y, tw, th, gap, { target: S.lad.target, size: 15, lw: 1.4, fillTop: '#1d1b3d', fillBot: '#121430' });
      if (rows[r].idx === 0) TA.text(ctx, 'START', W / 2 - (L * (tw + gap)) / 2 - 30, y + th / 2, 10, COL.dim, 'center', '900');
      if (S.lad.gold && rows[r].w === S.lad.gold) TA.text(ctx, '★', W / 2 + (L * (tw + gap)) / 2 + 16, y + th / 2, 14, COL.gold, 'center', '900');
      if (rows[r].gapAbove) TA.text(ctx, '⋯', W / 2 + (L * (tw + gap)) / 2 + 30, y - 3, 14, COL.dim, 'center', '900');
      ctx.restore();
    }
  }
  function drawButtons(g, ctx) {
    for (var i = 0; i < BTNS.length; i++) {
      var b = BTNS[i], on = S.phase === 'play', label, sub = '', col;
      if (b.id === 'undo') { label = 'UNDO'; col = COL.blue; on = on && S.chain.length > 1; sub = 'free'; }
      else if (b.id === 'hint') { label = 'HINT'; col = COL.gold; on = on && S.hintOn && g.score >= hintCost(); sub = S.hintOn ? '-' + hintCost() + ' pts' : 'soon'; }
      else { label = S.skipArm > 0 ? 'SURE?' : 'SKIP'; col = COL.pink; sub = '-1 heart'; }
      ctx.save(); ctx.globalAlpha = on ? 1 : 0.35;
      rr(ctx, b.x, b.y, b.w, b.h, 12);
      ctx.fillStyle = b.id === 'skip' && S.skipArm > 0 ? 'rgba(244,114,182,0.3)' : 'rgba(20,22,48,0.9)'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.stroke();
      ctx.restore();
      ctx.save(); ctx.globalAlpha = on ? 1 : 0.4;
      // tiny icons
      var ix = b.x + 20, iy = b.y + b.h / 2;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
      if (b.id === 'undo') { ctx.beginPath(); ctx.arc(ix + 2, iy + 1, 7, Math.PI * 1.1, Math.PI * 2.4); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ix - 8, iy - 4); ctx.lineTo(ix - 4, iy + 2); ctx.lineTo(ix + 1, iy - 3); ctx.stroke(); }
      else if (b.id === 'hint') { ctx.beginPath(); ctx.arc(ix, iy - 3, 6.5, 0, TAU); ctx.stroke(); ctx.fillRect(ix - 3, iy + 5, 6, 3); }
      else { ctx.beginPath(); ctx.moveTo(ix - 5, iy + 9); ctx.lineTo(ix - 5, iy - 9); ctx.lineTo(ix + 7, iy - 5); ctx.lineTo(ix - 5, iy - 1); ctx.stroke(); }
      TA.text(ctx, label, b.x + b.w / 2 + 12, b.y + 15, 15, COL.white, 'center', '900');
      TA.text(ctx, sub, b.x + b.w / 2 + 12, b.y + 31, 10, col, 'center', '800');
      ctx.restore();
    }
  }
  function drawKeys(g, ctx) {
    var hk = S.hintShow ? S.hintShow.ch : null, active = S.phase === 'play' && (S.sel >= 0 || S.kb);
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i], fl = S.keyFlash[k.ch] || 0, isH = hk === k.ch;
      ctx.save();
      rr(ctx, k.x, k.y, k.w, k.h, 9);
      var gr = ctx.createLinearGradient(0, k.y, 0, k.y + k.h);
      gr.addColorStop(0, fl > 0 ? '#4a4f9a' : '#23264a'); gr.addColorStop(1, fl > 0 ? '#2b2f6e' : '#161935');
      ctx.fillStyle = gr; ctx.fill();
      ctx.lineWidth = isH ? 2.6 : 1.4;
      ctx.strokeStyle = isH ? COL.gold : active ? 'rgba(53,217,242,0.55)' : 'rgba(139,92,246,0.4)';
      if (isH) { ctx.shadowColor = COL.gold; ctx.shadowBlur = 12 + 6 * Math.sin(S.t * 6); }
      ctx.stroke();
      ctx.restore();
      TA.text(ctx, k.ch, k.x + k.w / 2, k.y + k.h / 2 + 1, 21, isH ? COL.gold : active ? COL.white : '#b9bfe0', 'center', '800');
    }
  }
  function drawClimber(g, ctx) {
    var x = 16, y = ACT_Y + ACT_H / 2 - S.hop * 14 * Math.sin(S.hop * Math.PI), t = S.t;
    if (S.phase === 'solved' || S.phase === 'ending') y -= Math.abs(Math.sin(t * 9)) * 8;
    ctx.save(); ctx.translate(x, y);
    TA.glow(ctx, 0, 0, 26, COL.pink, 0.35);
    // arms gripping the rail
    ctx.strokeStyle = '#ffb3dc'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    var cheer = S.phase === 'solved' || S.phase === 'ending';
    ctx.beginPath();
    if (cheer) { ctx.moveTo(-6, -6); ctx.lineTo(-12, -18); ctx.moveTo(6, -6); ctx.lineTo(12, -18); }
    else { ctx.moveTo(-7, -4); ctx.lineTo(-2, -12); ctx.moveTo(7, -4); ctx.lineTo(2, -12); }
    ctx.moveTo(-5, 10); ctx.lineTo(-7, 17); ctx.moveTo(5, 10); ctx.lineTo(7, 17);
    ctx.stroke();
    // body
    var gr = ctx.createRadialGradient(-3, -4, 2, 0, 0, 13);
    gr.addColorStop(0, '#ffd1ea'); gr.addColorStop(1, COL.pink);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(0, 0, 11, 12 + Math.sin(t * 3) * 0.6, 0, 0, TAU); ctx.fill();
    // eyes look at the selected letter
    var look = S.sel >= 0 ? 1.6 : 0.6 * Math.sin(t * 0.7);
    ctx.fillStyle = '#fff';
    if (S.mood < 0 && S.phase === 'failed') { ctx.strokeStyle = '#3a1030'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-2, -2); ctx.moveTo(2, -2); ctx.lineTo(6, -2); ctx.stroke(); }
    else {
      var blink = (t % 3.7) < 0.12 ? 0.2 : 1;
      ctx.beginPath(); ctx.ellipse(-4, -2, 3.2, 3.6 * blink, 0, 0, TAU); ctx.ellipse(4, -2, 3.2, 3.6 * blink, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#1b1035'; ctx.beginPath(); ctx.arc(-4 + look, -1.5, 1.6, 0, TAU); ctx.arc(4 + look, -1.5, 1.6, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = '#7a1f52'; ctx.lineWidth = 1.6; ctx.beginPath();
    if (cheer) ctx.arc(0, 4, 3.5, 0, Math.PI); else if (S.phase === 'failed') ctx.arc(0, 8, 3, Math.PI * 1.15, Math.PI * 1.85); else { ctx.moveTo(-2, 5); ctx.lineTo(2, 5); }
    ctx.stroke();
    ctx.restore();
  }
  function drawBand(g, ctx) {
    ctx.save();
    var gr = ctx.createLinearGradient(0, 0, 0, BAND); gr.addColorStop(0, 'rgba(17,21,34,0.95)'); gr.addColorStop(1, 'rgba(17,21,34,0.6)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, BAND);
    ctx.strokeStyle = 'rgba(139,92,246,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, BAND); ctx.lineTo(W, BAND); ctx.stroke();
    ctx.restore();
    var st = stageOf(S.si);
    TA.text(ctx, stageLabel(S.si), 14, 17, 13, S.si >= FINAL ? COL.gold : COL.cyan, 'left', '900');
    TA.text(ctx, st.name + (st.long ? '' : ' · ' + Math.min(st.pars.length, S.solvedIn + 1) + '/' + st.pars.length), 14, 34, 11, COL.dim, 'left', '800');
    TA.text(ctx, String(g.score), W / 2, 20, 22, COL.white, 'center', '900');
    if (S.streak >= 2) TA.text(ctx, 'PAR STREAK x' + S.streak, W / 2, 39, 10, COL.gold, 'center', '900');
    for (var i = 0; i < 3; i++) heart(ctx, W - 22 - i * 24, 24, i < S.hearts);
  }
  function heart(ctx, x, y, on) {
    ctx.save(); ctx.translate(x, y); ctx.scale(0.9, 0.9);
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.bezierCurveTo(-12, -1, -8, -11, 0, -5); ctx.bezierCurveTo(8, -11, 12, -1, 0, 8); ctx.closePath();
    if (on) { ctx.fillStyle = COL.pink; ctx.shadowColor = COL.pink; ctx.shadowBlur = 8; ctx.fill(); }
    else { ctx.strokeStyle = 'rgba(244,114,182,0.45)'; ctx.lineWidth = 1.6; ctx.stroke(); }
    ctx.restore();
  }
  function wrapLines(ctx, str, maxW, sz, wt) {
    ctx.font = font(sz, wt || '700');
    var words = str.split(' '), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var tryS = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(tryS).width > maxW && cur) { lines.push(cur); cur = words[i]; } else cur = tryS;
    }
    if (cur) lines.push(cur);
    return lines;
  }
  function panel(ctx, y, h, col, a) {
    ctx.save(); ctx.globalAlpha = a == null ? 1 : a;
    rr(ctx, 30, y, W - 60, h, 16);
    ctx.fillStyle = 'rgba(12,14,32,0.94)'; ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.stroke();
    ctx.restore();
  }
  function drawTip(ctx) {
    var a = C(S.tipT / 0.5, 0, 1) * C((S.phase === 'play' ? 1 : 0), 0, 1);
    if (a <= 0 || !S.tip) return;
    var lines = wrapLines(ctx, S.tip.s, W - 100, 14, '700'), h = 48 + lines.length * 19;
    panel(ctx, HIST_Y - 6, h, COL.gold, a);
    ctx.save(); ctx.globalAlpha = a;
    TA.text(ctx, S.tip.t, W / 2, HIST_Y + 14, 15, COL.gold, 'center', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], W / 2, HIST_Y + 38 + i * 19, 14, COL.white, 'center', '700');
    ctx.restore();
  }
  function drawBanner(ctx) {
    if (S.bannerT <= 0 || !S.banner || S.phase !== 'play') return;
    var a = C(S.bannerT / 0.4, 0, 1) * C((1.8 - S.bannerT) / 0.2 + 0.3, 0, 1);
    panel(ctx, HIST_Y + 8, 66, COL.violet, a);
    ctx.save(); ctx.globalAlpha = a;
    TA.text(ctx, S.banner.k, W / 2, HIST_Y + 30, 14, COL.cyan, 'center', '900');
    TA.text(ctx, S.banner.t, W / 2, HIST_Y + 53, 15, COL.white, 'center', '800');
    ctx.restore();
  }
  function drawMsg(ctx) {
    if (S.msgT <= 0 || S.phase !== 'play') return;
    var a = C(S.msgT / 0.4, 0, 1);
    ctx.save(); ctx.globalAlpha = a; ctx.font = font(13, '800');
    var w = ctx.measureText(S.msg).width + 28, y = ACT_Y - 17;
    rr(ctx, W / 2 - w / 2, y - 12, w, 24, 12); ctx.fillStyle = 'rgba(40,14,40,0.92)'; ctx.fill(); ctx.strokeStyle = COL.pink; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.globalAlpha = a; TA.text(ctx, S.msg, W / 2, y + 0.5, 13, '#ffd1ea', 'center', '800'); ctx.restore();
  }
  function drawSolved(g, ctx) {
    var T = S.tally, h = 52 + T.lines.length * 22, y = HIST_Y - 8, a = C(S.phaseT / 0.25, 0, 1);
    panel(ctx, y, h, T.par ? COL.gold : COL.green, a);
    ctx.save(); ctx.globalAlpha = a;
    for (var i = 0; i < T.lines.length; i++) {
      var show = S.phaseT > 0.15 + i * 0.18; if (!show) continue;
      TA.text(ctx, T.lines[i][0], 52, y + 22 + i * 22, 14, i === 0 && T.par ? COL.gold : COL.white, 'left', '800');
      TA.text(ctx, '+' + T.lines[i][1], W - 52, y + 22 + i * 22, 14, COL.green, 'right', '900');
    }
    if (S.phaseT > 0.2 + T.lines.length * 0.18) TA.text(ctx, 'Tap to go on', W / 2, y + h - 14, 11, COL.dim, 'center', '800');
    ctx.restore();
  }
  function drawFailed(g, ctx) {
    var why = S.failWhy === 'time' ? 'TIME UP' : S.failWhy === 'moves' ? 'OUT OF MOVES' : 'LADDER SKIPPED';
    var p = S.failPath || [], shown = Math.min(p.length, 1 + Math.floor(S.phaseT / 0.25));
    var txt = p.slice(0, shown).join(' › ');
    var lines = wrapLines(ctx, txt, W - 90, 15, '900'), h = 66 + lines.length * 20, y = HIST_Y - 8;
    panel(ctx, y, h, COL.pink, C(S.phaseT / 0.2, 0, 1));
    TA.text(ctx, why + ' · -1 heart', W / 2, y + 20, 15, COL.pink, 'center', '900');
    TA.text(ctx, 'One way up (par ' + S.lad.par + '):', W / 2, y + 40, 11, COL.dim, 'center', '800');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], W / 2, y + 60 + i * 20, 15, COL.white, 'center', '900');
  }
  function drawStage(g, ctx) {
    var a = C(S.phaseT / 0.25, 0, 1);
    panel(ctx, HIST_Y - 8, 92, COL.violet, a);
    ctx.save(); ctx.globalAlpha = a;
    TA.text(ctx, S.stageMsg.k, W / 2, HIST_Y + 22, 24, COL.gold, 'center', '900');
    TA.text(ctx, S.stageMsg.s + ' · next: ' + stageOf(S.si).name, W / 2, HIST_Y + 52, 14, COL.white, 'center', '800');
    ctx.restore();
  }
  function drawEnding(g, ctx) {
    var a = C(S.phaseT / 0.5, 0, 1);
    ctx.save(); ctx.globalAlpha = 0.82 * a; ctx.fillStyle = '#080A12'; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, 220);
    for (var i = 0; i < 14; i++) { ctx.rotate(TAU / 14); ctx.fillStyle = i % 2 ? 'rgba(255,209,102,0.10)' : 'rgba(139,92,246,0.10)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30, -320); ctx.lineTo(30, -320); ctx.closePath(); ctx.fill(); }
    ctx.restore();
    ctx.save(); ctx.globalAlpha = a;
    TA.glow(ctx, W / 2, 210, 140, COL.gold, 0.4);
    TA.text(ctx, 'YOU CLIMBED', W / 2, 150, 34, COL.white, 'center', '900');
    TA.text(ctx, 'THE LONG LADDER', W / 2, 192, 34, COL.gold, 'center', '900');
    TA.text(ctx, S.solved + (S.solved === 1 ? ' ladder · ' : ' ladders · ') + S.parCount + ' at par · best streak ' + S.bestStreak, W / 2, 240, 14, COL.white, 'center', '800');
    TA.text(ctx, 'Score ' + g.score, W / 2, 272, 22, COL.cyan, 'center', '900');
    TA.text(ctx, 'Sky ladders go on above the clouds,', W / 2, 330, 14, COL.dim, 'center', '700');
    TA.text(ctx, 'with one spare move and no hearts back.', W / 2, 350, 14, COL.dim, 'center', '700');
    for (var j = 0; j < END_BTNS.length; j++) {
      var b = END_BTNS[j], prim = b.id === 'more';
      rr(ctx, b.x, b.y, b.w, b.h, 16); ctx.fillStyle = prim ? 'rgba(139,92,246,0.5)' : 'rgba(20,22,48,0.9)'; ctx.fill();
      ctx.strokeStyle = prim ? COL.gold : COL.cyan; ctx.lineWidth = 2.5; ctx.stroke();
      TA.text(ctx, prim ? 'KEEP CLIMBING' : 'FINISH RUN', W / 2, b.y + b.h / 2 + 1, prim ? 22 : 17, COL.white, 'center', '900');
    }
    TA.text(ctx, 'Keys: Space keeps climbing, F finishes', W / 2, 600, 11, COL.dim, 'center', '700');
    ctx.restore();
  }
  function draw(g, ctx) {
    drawBg(g, ctx);
    if (!S || !S.lad) return;
    drawRails(ctx);
    drawGoal(g, ctx);
    drawActive(g, ctx);
    drawPips(ctx);
    drawHistory(g, ctx);
    drawButtons(g, ctx);
    drawKeys(g, ctx);
    drawClimber(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S || !S.lad) return;
    drawBand(g, ctx);
    drawBanner(ctx);
    if (!g.coachUp) drawTip(ctx); /* the kit's coach tip takes this spot for its first seconds */
    drawMsg(ctx);
    drawGuide(g, ctx);
    if (S.phase === 'solved') drawSolved(g, ctx);
    else if (S.phase === 'failed') drawFailed(g, ctx);
    else if (S.phase === 'stage') drawStage(g, ctx);
    else if (S.phase === 'ending') drawEnding(g, ctx);
  }

  /* ---------- input ---------- */
  function down(g, p) {
    if (S.phase === 'ending') {
      if (S.phaseT < 0.8) return;
      var id = btnAt(END_BTNS, p.x, p.y);
      if (id === 'more') { g.sfx('select'); keepClimbing(g); } else if (id === 'finish') finish(g, true);
      return;
    }
    if (S.phase !== 'play') { cont(g); return; }
    var k = keyAt(p.x, p.y);
    if (k) { applyLetter(g, k.ch); return; }
    var b = btnAt(BTNS, p.x, p.y);
    if (b) { if (b === 'undo') undo(g); else if (b === 'hint') hint(g); else skip(g); return; }
    var t = tileAt(p.x, p.y, S.lad.L);
    if (t >= 0) { S.kb = false; select(g, t); return; }
    // tap a lower rung to climb back down to it
    if (p.y >= HIST_Y - 4 && p.y < HIST_Y + 4 * ROW_H && S.chain.length > 1) {
      var row = Math.floor((p.y - HIST_Y + 4) / ROW_H), n = S.chain.length - 1, idx;
      if (n <= 4) idx = n - 1 - row; else idx = row < 3 ? n - 1 - row : 0;
      if (idx >= 0 && idx < n) { undo(g, idx); return; }
    }
  }
  function key(g, code) {
    if (S.phase === 'ending') { if (S.phaseT > 0.8) { if (code === 'Space' || code === 'Enter') keepClimbing(g); else if (code === 'KeyF') finish(g, true); } return; }
    if (S.phase !== 'play') { if (code === 'Space' || code === 'Enter') cont(g); return; }
    var L = S.lad.L;
    if (code === 'ArrowLeft' || code === 'ArrowRight') {
      var from = S.sel >= 0 ? S.sel : S.cursor;
      if (!S.kb && S.sel < 0) from = code === 'ArrowLeft' ? 1 : -1;
      S.kb = true; S.cursor = (from + (code === 'ArrowLeft' ? -1 : 1) + L) % L; S.sel = S.cursor; sndSelect(S.cursor);
      return;
    }
    if (code === 'Backspace') { undo(g); return; }
    if (code === 'Digit1' || code === 'Slash') { hint(g); return; }
    if (code === 'Digit2') { skip(g); return; }
    var m = /^Key([A-Z])$/.exec(code);
    if (m) {
      if (S.sel < 0) { S.kb = true; S.sel = S.cursor; }
      var ok = applyLetter(g, m[1]);
      if (ok) { S.sel = S.cursor; S.kb = true; }
    }
  }

  /* P is a letter here, so while a ladder is being climbed it types P instead of pausing
     (the kit pauses on P or Esc; Esc still pauses). Runs before the kit's own key handler. */
  window.addEventListener('keydown', function (e) {
    if ((e.code || e.key) !== 'KeyP' || !S || S.phase !== 'play') return;
    var g = TA.current;
    if (!g || g.state() !== 'play' || !g.begun) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!e.repeat) key(g, 'KeyP');
  }, true);

  if (/[?&]debug\b/.test(location.search)) window.__wordLadder = function () {
    return { S: S, STAGES: STAGES, FINAL: FINAL, stageOf: stageOf, LIST: LIST, NB: NB, bfs: bfs, isWord: isWord, makeLadder: makeLadder, nextStep: nextStep, pathCount: pathCount,
      geom: { tile: tileGeom, keys: KEYS, btns: BTNS, end: END_BTNS, HIST_Y: HIST_Y, ROW_H: ROW_H },
      jump: function (si) { S.si = si; S.solvedIn = 0; S.attempt = 0; S.phase = 'play'; S.over = false; startLadder(TA.current); } };
  };

  TA.run({
    slug: 'word-ladder', width: W, height: H, maxScale: 1.25,
    coachDelay: 'begin',
    waitAt: 0.24,
    coachAt: 0.523,
    waitForInput: true,
    coach: 'Tap a letter in the word, then a new letter. Every rung must be a real word.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Six stages from 3 to 5 letters, then the Long Ladder. Sky ladders go on after it.' },
      { id: 'daily', label: "Today's run", hint: 'The same ladders for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 61,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: function (g, dt) { BG.t += dt; if (S) { S.t += dt; S.pop = S.pop.map(function (v) { return Math.max(0, v - dt * 3); }); } },
    down: down,
    key: key
  });
})();
