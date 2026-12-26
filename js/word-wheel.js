/* Letter Bloom — a night-garden word game. Letters sit on the petals of a
   glowing flower around one centre letter. Swipe (or tap, or type) letters to
   spell words of three letters or more; every word must use the centre
   letter and each petal once at most. Every word makes the flower grow.
   Each night asks for a goal before the moon sets, and the word that uses
   every letter is a Full Bloom. New things arrive one night at a time: the
   Full Bloom, a golden petal worth double, hint seeds, a petal whose letter
   swaps after each word, a secret word shown only by its length, and
   moonbeam chains for quick words. Night 8 is the Grand Bloom, an eight
   letter flower. After it, Encore blooms go on for score.
   Every flower is checked against the game's own word list before it is
   shown: its letters must make enough real words for the goal with plenty
   of room to spare. Today's run gives everyone the same flowers.
   Built on js/kit.js. */
(function () {
  'use strict';
  var W = 400, H = 640, C = TA.clamp, TAU = Math.PI * 2;
  var FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
  var COL = { violet: '#8B5CF6', blue: '#4D8DFF', cyan: '#35D9F2', pink: '#F472B6', green: '#A3E635', gold: '#FFD166', white: '#F4F6FF', dim: '#8C94BC', faint: '#4A5278', bg: '#080A12', bg2: '#111522' };
  var GOAL_Y = 104, BAR_Y = 122, FOUND_Y = 140, FOUND_H = 92, WORD_Y = 246, FC = { x: 200, y: 428 };
  var BTN_Y = 588, BTN_H = 46, GROUND = 578;
  var FINAL = 8, CARRY_MAX = 30, SEED_MAX = 5, SEED_BONUS = 20;
  var PTS = { 3: 3, 4: 5, 5: 8, 6: 12, 7: 18, 8: 25 };
  var BLOOM_BONUS = 25, SECRET_BONUS = 20, SECRET_TIME = 8, CHAIN_WINDOW = 5;

  /* ---------- the word list: common family-friendly English words ---------- */
  var COMMON = 'abide able abode about above absent absolute ace ache acid acorn acre acres act action actor actors acute adept admire admit adobe adopt adult after age aged agent agents agile ago aid aide aim aimed aims air airs airy aisle akin album alert alerts alien aliens align alike alive almost aloft alone along aloud alpine also alter alto amber amble amend amid ample amuse and angel angels anger angle angler angry ankle ankles another answer ant anthem antler antlers ants any ape apex apron apt aptly arc arch ardent argue arise arisen arm arms army arose art article arts ash ashen ashore aside ask asked asking ate atom audio audit aunt auto avid avoid awe awed awful axe axes axis axle back bacon bad badge badly bag bagel bail bait bake baker bakery bakes bald ban band bang banjo bank banker banks bar bare barely barge bark barks barn barns baron base bash basic basil basin basket bat batch bath bathe baton bats bay beach bead beads beak beam beams bean beans bear beard beards bearing bears beast beat beating beats beauty bed beds beg began begin begun being belong below belt belts bench bend bent best bestow bet bets beyond bias bid big bike bikes bin bind bingo birch bird birds birth bit bite bits black blade blame blamed bland blank blanket blankets blare blast blaze bleak bleat blend blew blimp blind blink blister block blond blot blouse blow blown blows blue blunt blur blurt blush boar board boarding boards boast boat boater boats bodies body bog boil bold bolder bolt bolts bond bone bones bonus bore bored born both bother bought boulder bound bounds bout bow bowl bowls bows box boxer boy boys brace braces bracket brag braid brain brains brake brakes bran branches brand brands brave bread breads breadth break breaking breaks breath brew brick bride brides bridge bridges brief brine bring brink brisk broad broil broke broth brought brow brown brownies browse bruise brush buck bud budge buds bug bugs build builder built bulk bulky bump bumps bun bunch bunk buns burdens buried burn burned burns burnt burst bury bus bush bushy busy but buy buyer buys bye cab cabin cabinet cable cables cadet cafe cage cake calf calm came camel camels cameo camp camper campfire camps campsite campus can candle candles candy cane canister canoe canoes cans cap cape caper caps capture car carbon card cards care careful cargo caring carol carousel carpet cart carton carve case cash cast castle cat cater cats cause cave cavern caves cedar cent central certain chain chair chairs chalk chamber champ changes chant chaos chapel chapter chapters charge charged chariot chariots charm charms chart chase chat cheap cheat chef chest chew chief child children chime chimp chin china chip chips chirp choir choke chop chord chore chose chosen chunk churn cider cinema city claim claims clam clamp clan clang clank clap clash clasp claw clay clean cleans clear clears clerk client clients climate climb cling clip cloak clog clone close closed closet closing clot cloth clothes cloud clouds clove clown clowns club clubs clue clued clump clung cluster coal coals coarse coast coaster coat coats cobra code cog coil coils coin coins cola cold colder colt comb come comedian comet comets compared cone cop cope copy coral corals cord cords core cores cork corn corny cost costume cot cots cough could count counted counter counters counts courage course court courts cove cover covers cow cows cozy crab cradle craft crafted crafts cramp crane cranes crank crash crate crates crawl crayons craze crazy creak cream credit credits crest crew crews crib cribs cried cries crimes crisp croak crop crops crow crowd crown crowns crows crude cruel cruise crumb crush crust cry crystal cub cube cubes cubs cue cup cups curb cure cured curl curls curly curtains curve custard customer cut cute cuts daily dairy daisy dam damp dams dance dancer dancers danger dangers dare dares daring dark darken darling darn dart dash date dates daughter dawn day days daytime daze deaf deal dealing deals dealt dear dears debit debt debut decay deck decks decor decoy delay delights delta den dent dental dents deny depart deposit depot depth derby design desk despair destroy detail details detour dew dial diary dice dicey diet dig digs dim dime dine diner ding dingy dinosaur dip dips direct dirt dirty disc disco discover dish disk distance ditch dive diver divers dock document does dog dogs doing dome done donut dose dot dots dough dove doves down downs doze dozen dozens drab draft drafts drag dragon dragons drain drains drake drank drape draw drawing drawings drawn draws dream dreaming dreams drew dries drift drink drinks drip drive driven drives driveway drone drop drops drove drown drum drums dry dual duck ducks duct due dues duet dug dune dunes dunk dusk dusky dust dusty duty duvet dwarf dwelt dye each ear early earn earns ears earth east easy eat eats ebony echo edgy edit editor educator ego eight elastic elbow elbows elf elk elm email emit empty emu end ends enjoy entry envy epic equal equip era erupt escort ethics evil exact exam exist exit explain explains export extra extras fable fables face faced faces fact factor factory facts fad fade fades fail failed fails failure faint fair fairy faith fake false fame famed fan fancy fangs fans far fare farm farms fast faster fat fate father fathers fault favor fax fear feast feat feats fed felt fern ferns festival fetch few fiber fibs field fields fiery fig fight fighters figs file filed files film films fin final finch find finds fine fined fines finger fingers fins fir fire fired fires firm firms first fish fishy fist fit fits five fix fixed flag flags flair flake flaky flame flames flank flap flaps flare flash flashing flask flat flaw flea fled flew flex flick flies fling flint flip flips float flock flop flour flow flower flowers flown flows fluid fluke flung flush flute fly foam foamy focal focus foe foes fog fold folder folds folk folks fond font fonts for force ford fore forecast forest forge forget fork forks form formal format forms fort forth fortune fortunes forty forum foster foul found founder four fourth fox foxes foxy foyer fraction fragment frail frame frames frank fray fresh fret fried friend friendly friends fries frighten fringe frisk frock frog frogs from frond front fronts frost frosting frosty froth frown froze fruit fruits fry fudge fuel fuels fume fumes fun fund funds fungi fur fuse gain gains gale gales gamble game gamer games gap gape gaps garden gardens garment gas gate gather gave gaze gear gears gem gems get ghost giant giants gift gifts girl girls give given giver gives gizmo glad glade glance gland glare glaze gleam glide glider glimpse glint globe glory glove gloves glow glows glue glued glum gnaw gnome goal goals goat goats goes gold golden golf gone got gourd gown grab grace grade grades grain grains gram grand granite grant grape grapes graph grasp grate grateful grave gravel gravy gray graze great greatly grew grey grid grief grim grime grimy grin grind grins grip gripe grips grit grits groan groans group grove grow growl grown grows grub grubs grunt guard guest guide guild guilt guitars gulf gulp gum gumbo gums gust gusty gut guts guy gym gyms habit had hail hair hairs hairy half halo halt halve ham hamlet hams hand handle hands handsome handy hang hangs hard harden hardy hare harm harms harp harps harvest has haste hasten hasty hat hats haul hauls haunt have haven havoc hawk hawks hay haze hazel hazy head heads heady heal heals heap heaps hear heard hears heart hearts heat heating heats heavy hefty heir heirs held helm help helps hem hems hen hens her herald herb herbs herd herds hermit hero heron hers hey hid hide hides hike hikes him hinge hint hints hip hips hire hired his hit hits hive hives hoard hoax hog hoist hold holds hole holes holy home homeland homes honest honestly honey honk honks hop hope hoped hopes hops horn hornet hornets horns horse hose hospital host hostel hot hotel hotels hound hour hours house hover how howl howls hubs hug huge hum human humid humor hung hunt hunter hunters hunts hurl hurt hurts husky hut huts hymn hymns ice icon icons icy idea ideal ideas idle idly idol idols ignore image images imply inbox inch index info informed ink inks inlet input insect insert into ion ions iron irons irony island isle isolate isolated itch itchy item items its ivory ivy jab jabs jackets jacks jade jail jam jams jar jars jaunt jaw jaws jay jeans jet jets jigs job jobs jog jogs join joins joint joke joker jokes jolt jots joust joy joys judge judo jug jugs juice juicy jumbo jump jumps jumpy junk jury just keg kegs kept key keyboard keys kid kids kind kinds king kings kit kitchen kite kites kits knead knelt knew knife knights knit knits knob knobs knot knots know knows lab labor labs lace laced laces lack lacks lacy lad lads lady lag laid lake lakes lamb lambs lament lamp lamps lance land lander lands lane lanes lanky lap laps lapse large largest laser lash last latch late later laugh laughs launched law lawn laws lawyer lay layer layers lazy lead leading leads leaf leafy leak leaks leaky lean leans leant leap leaps leapt learn leash least led left leg legs lemon lemons lemur lend lends lens lent leopard lest let liar liars lice lick lid lids lie lied lies life lift lifted light lighten lights like liked likes limb limbs lime limes limp line linear lined liner lines link links lint lion lions lip lips list listen lit liter live lived liver lives load loading loads loaf loafs loamy loan loans lobster locate located lock locks lodge lodges loft lofty log logic login logs loiter lone long longer lord lords lose lost lot lots lotus loud love loved lovers loves low lower lows luck lucky lump lumps lumpy lunar lunch lung lunge lungs lurch lure lured lures lurk lurks lush lying lyric mace mad made magic magnetic maid maids mail mailed mails main maize major make maker makes male males man manger mango mangy manor many map maple maps marble marbles march mare mares marine mark market markets marks marsh mash mask mast master mat match matches mate mates math mats may maybe mayor maze meadow meadows meal meals mean means meant meat meats medal medals media medical melon melons melt melting melts men mend mends mental mentor menu menus meow merchant mercy merit mesh met metal metals method mice mid midst might mild mile miles milk milky mince mind minds mine mined miner mineral minerals mines minor mint mints minus minute minutes miracle mist misty mix mixed mixer mixes moan moans moat moats mob mocha mock mode model modern moist molar mold molds moldy mole moles money monk monks monster month mop moped mops moral more most motel moth mother mothers moths motif mound mount mounts mourn mouse mouth move moved mover moves movie mow mower mown much muck mucky mud mug mugs mulch mule mules munch mural murky mush mushy music must mustache mustard musty mute muted myth myths nacho nag nail nails naive name named names nap naps nature navy near nearly neat neck necks nest net nets network networks new newly news next nice nicer niche night noble nod node nodes nods noise noisy nomad nor norm normal north nose nosed not notch note noted notes notice novel novels now nuclear nudge numerals nurse nut nuts oak oaken oaks oar oars oat oath oaths oats obey obstacle ocean often oil oiled oils oily okay old older olive omega omen omit once one ones only onset open opens opera opt opted optic opts oral orange oranges orb orbit orbits orbs ore ores organ organism orient ornate other others ouch ought ounce our ours out outer outlined outs outshine outside outsider oval ovals oven ovens over overland owe owed owes owing owl owls own owned owner owns oxide oyster pace paced paces pack packet packs pact pad pads page pages paid pail pails pain pains paint painted painter paints pair pairs pal pale palm palms pals pan pane panel panels panes pang panic pans pant panther pantry pants parcel pardon parent parents park parks parole part particle parties parts party past paste pastel pastry pasture pasty pat patch patches path paths patio patrol pats pause pave paved paves paw pawn pawns paws pay pays pea peach peak peaks peanut pear pearl pears peas pecan peck pecks pedal peg pegs pelican pen pencils pens per perch peril perk perks perky person personal pesky pest pesto pet petal petals pets phase phone phones phrase piano pianos pick picks picky pictured pictures pie pier piers pies pig pigs pike pile piled piles pilot pilots pin pinch pine pines ping pings pink pinks pins pint pints pirate pirates pit pitch pits pity pivot pixel place places plaid plain plains plan plane planet planets plank plans plant planted plants plaster plastic plate plates platform play player players plays plea plead pleasing pleat plods plot plots plow plows pluck plug plugs plum plumb plume plums plus plush poach pod pods poem poems poet poetry poets point pointed points poise poke poked poker pokes polar pole poles polish polished polite polka pond ponder ponds pony porch pore pores port portable ports pose posed posh post postage postcard poster pot pots pouch pound pour pours pout pow powder power powers praised prank prawn pray prays precious previous prey price pride pried prime prince print printed prints prism prize prizes probe problems products profiles prom promised prone prong pros prose protein proud prove proven province prowl proxy prune pulse puma pun punch puns pure purge purse push pushy put puts pyramid quack quail quake quart quay query quest question quick quiet quilt quirk quit quite quiz quota quote race races rack racks radio radish raft rafts rag rage rags raid rail rails rain rainbow rainbows rained rains rainy raise raised rake ram ramen ramp rams ran ranch random randomly rang range ranged rank ranks rant rap rapid rash rat rate rated rates ratio ration rats rave raven raw ray rays reach react reaction read reading readings reads ready real realm reap reaps reason recap recast red region regional reign relation relax relay relic relics rely remain remind remit rent rental rents repaid repay reply respond rest result retail retina rhino rhyme rib ribs rice rich rid ride rides ridge rig right rights rigs rim rinds ring rings rink rinse riot rip ripe ripen rise risen risk risky rites rival road roads roam roams roast roasted rob robe robes robin robins rock rocket rockets rocks rocky rod rode rodent rogue role roles romance rope roped ropes rose rosy rot rough round rounds route routes routine row rowdy rows royal rub rubs ruby rude rug rugby rugs ruin ruins rule ruled rules run rung rungs runs rush rust rusty ruts sack sad sadly safe safer sag sage said sail sailor saint sake sale salon salt salty salute same sample sampled sand sandy sane sang sank sap sat sauce saucy save saved savor saw say scale scalp scaly scan scar scare scared scarf scarlet scary scent scold scone scope score scorn scout scowl scrap scrape scream scrub sea seal seam search seat section sector sedan self send senior sent set setup sew shack shade shady shaft shake shaky shame shape shaped share shared shark sharp sharpen shave shawl shear shed shelf shield shift shine shiny ship shire shirt shiver shock shoe shone shop shore short shorten shot shout shouted shove show shown showy shred shrub shrug shut shy sick side sidewalk sigh sight sign silent silk silky silver silvery simple since sing singer single singled sink sip sir siren sit site six sixth sixty size sized skate ski skid skier skin skip skirt sky slab slack slam slang slant slap slate sled slept slice slid slide slider slim slime slimy sling slip slit slogan slope slot sloth slow slug slum slump slurp sly smart smear smelt smile smiled smirk smock smoke smoky snack snag snail snake snap snare snarl sneak snip snore snort snout snow snowy snuck snug soak soap soapy soar sob sober sock soda sofa soft soften softer software soil solar sold soldier sole solid solve solved some son sonar song songbird sonic sore sort soul sound soup sour source south sown soy spa space spade span spar spare spared spark sparkle spawn speak speaking spear special speck spectrum spend spent spice spicy spider spied spike spiky spin spinach spinal spine spiny spiral spit spite splat splinter split spoil spoke spoken sponge sport sporting spot spout spray spread spring sprinkle sprint sprite sprout sprouted spun spur spy squad squarely squat squid stable stack stadium stag stage stain stained stair stake stale stalk stamp stand staple star stare stark starving stay steadily steak steal steam stem step sterling stern stew stick sting stir stock stockade stole stomach stomp stone stony stop store stork storm story stove strain strand strange straw stray stream stride strike string strip stripe stroke stub stuck stud study stumble stumbled stump stun stung style sub such sugar suit suitable suite sulky sum sun sunbeam sung sunk sunlight sunlit super sure surf surface surge swam swamp swan swap swarm sway swear sweat swept swift swim swine swing swirl sword swore sworn swung syrup tab table tables tabs tack tackle tacky tacos tag tags tail tailor tails take taken takes tale tales talk talks talon tame tamed tames tan tangle tango tangy tank tanks tap tape taped taper tapes taps tar tardy task tax taxi tea teach teacups team teams tear tears teary teas tempo ten tend tends tenor term terms than thank thaw the their them then they thick thief thin thing think third this thorn those thousand thread threw throne throw thumb thump thunder thus tick tickles ticks tidal tide tides tidy tie tied ties tiger tigers tile tiled tiles timber time timer times tin tingles tinsel tiny tip tips tire tired toad toads today toe toes tofu token told tomb tombs ton tonal tone toned tones tongs tongues tonic tons top topaz topic tops torch torches tore torn touch touches tough tour tours tow toward towel towels tower towers town towns toy toys trace traced traces tracing track tracking trade trades trading tragedy trail trails train trained trains trap traps trash travel travels tray tread trek trend trends trial trials triangle tribe tribes trick tried tries trim trims trio trip trips tropic tropical trouble troubled truce truck true truly trunk try tub tuba tubas tube tubes tubs tuck tug tugs tulip tulips tumbles tuna tunas tundra tune tuned tunes tunic turf turn turned turnip turns tusk tweak twice twig twigs twin twine twinkle twinkled twins twirl two twos tying type types ugly ultra uncle unclear under undo unfit unit unite united units unity unlit untie until unto update upgrade upon upset upside upstream urban urge urged urges urn usage use used user using utensil vague vain valets valid value values van vapor vary vase vast vault vegan vein veins vent vents verb verbs vertical very vest vet veto vets vial video view views vile vine vineyard vintage vinyl viola violet viral virus visa visor vista vital vocal vogue voice void voltage vote voter votes vow vowel vowels vows wacky wads wafer wafers wag wage waged wager wages wagon wagons wags wail waist wait waiter waits waive wake waken walk walker walks waltz wand wander wands want wanted wants ward warden wards wares warm warms warn warns warp warship wart warts wary was wash washer washing wasp waste watch watched water waters wave waved waver waves wavy wax waxed waxy way ways weak weapon wear weary web wed weigh weights weird weld went wept west wet wets whale whales wharf what wheat when while whim whine whiny whip whirl whisk whisper whistle white whiz who whole whom whose why wick wide widen wider width wield wife wig wigs wild wilds wilt win wince winch wind winds windy wing wings wink winks wins winter winters wipe wiped wiper wipes wire wired wires wise wiser wish wit witch witches with wits wives woe woke woken wolf woman women won wonder wonders word words wordy wore work workable worked works world worm worms worn worse worst worth would wound woven wrap wreck wrens wring wrinkled wrist write writes wrong wrote yacht yachts yak yaks yam yams yank yard yards yarn yarns yawn yawns year yearn years yeast yelp yelps yes yet yield yodel yoga yogurts yoke yolk yonder you young your yours yourself youth zap zaps zeal zebra zero zeros zest zesty zinc zip zone zones';
  var EXTRA = 'abet abled ably abolish abort absolve abuse aced aces ached aches achy acids acne acorns acquire acted acting active acts adjourn adjust admin admits ado adore adores adorn adrift adults advent advice advise adviser aegis aeon aerobic afield afire aft ages aglow agonize agony aider aides aids ail ailed ailment ails aired albums alder ale ales aligns almond alms aloe aloes alp alright alters alum ambient ambled ambles amen amends amino amnesty among amongst amount amp ampler amplify amply amps amulets amused amusing anchor anew angers angled angles angrily angst anguish anise ankh anklets antes anthems antic antics anvil anxiety anxious anyhow anymore apes aphid apricot arced arched arches archive arcs are argon argued argues arid ark armed armies around arson ascend ascent ashy asp aspect aspen aster astern astound asylum atoms atop auction audible audios audits augers augment aunts author autos avert avoids awes awhile awl awls awoke axed axels axiom axles aye ayes azure backed backer backing backlog backs bade badger bagels bags bails baked bakers baking balcony balder bale baler bales balm balmy bandit bands bandy bane banes banged bangs banquet bans banter bards bared bares barest barged barges barked barking barley barons bars based baser bashful bask bast baste batches bated bathing baths bawls bayou beacon beacons beady beaks beaming beastly beau beaus bedpan bedrock befit begat begins begonia begs behalf behind behold beholds beings belch belongs bemoan bends bento berg berth berths beta betas betray bewitch biased bicep bicker bide bides bids bight biker bikers bile bilge binder binders binds bins bio biome biplane birches birdman births bisect bishop bison bistro bites bitsy blames blander blared blares blaring blasted blazed blazer blazers blazes blazing bleach bleary bled blemish blends blight blights blinds bling blinked blinks blip blips blithe blitz blitzes bloat bloated blocked blocks blocs blogs blonde blonder blotch blots blower blowing blued bluer blues bluest blunder blunts blurs blushed boa boars boas boasted boated boating bode bodes bodice bodily bogs boiled boiler boilers boils bolds bole bolster bolted bonds boned bonfire bonsai bony bop bops borax bores boring borne botany botch botched bough bounce bounced bouncer bounces bounty bouts bovine bowed bowel bower bowled bowler bowling boxcars boxed boxers boxes boxing boxy braced brad braids brained braise braised braked branch brandy brash brat brats braved bravely braves bravest braving bravo brawl brawled brawn brawny bray brays brazen breach breakup bream breaths bred brevity brews bricked bricks bridal bridle brie briefly briefs brigade bright brim brings brinks briny briskly bristle broadly brocade broiled broken bromide bronze bronzes broths browned browns brows bruised brunch brunets brunt brushed brutal brute brutish bucket buckets buckle buckled buckles bucks budget budgets bugle bugled bugler bugles builds bulge bulked bulks bumped bumper bumpers bumping bumpy bundle bundles bunker bunkers bunks bunt buoy burden burial burials buries burly burnish burp burps bused bushel busied busier busily bust bustle bustled butler butlers buts buyers buying byes bygone bylaw byline byte cabins cabs cad cadets cads cafes caged cages cagey cagier cairn cajole caked cakes caking caldron calends calibre calmed calmer calmest calming calms cam camped camping cams candies caned canes canopy cant canter canters caped capers capes capful capsize capsule caption captive carbons cared cares carets cargoes cargos caribou carols carp carps cars carted cartel carting cartons carts carved carves carving cased cashed cashew cashier casing casino cask casket caste casting catfish cathode catkins catnip caught caulk caused caution caved caverns caving cavity cavort cedars censor cents century certify chafe chafed chafing chagrin chained chains chaired chalet chalets chalked chalks champed change changed changer chanted chap chapels chaps char chard charges charity charmed chars charted charts chased chaser chasing chasm chats cheaply cheats chefs chemist cherub cherubs chewy chide chides chiefly chiefs chile chimed chimes chimney chimps chined chink chinked chins chintz chirped chirps chisel chit chive choirs choked choker chokes chomp chops chorale chorals chords chorus chow chowder chows chrome chug chum chump chunked chunky chute cigar cinder cipher citadel cite cited cites citrus clad claimed clamber clamor clamped clamps clams clangor clangs clanked clanks clans claps claret clarify clarion clarity clashed clasped clause clawed clawing claws cleanup cleat cleats cleft clergy clerks climax climbed climber climbs clings clink clips clique cloaked cloaks clod clods clogs clones clop closer closure clothe clothed clots cloudy clout clouted cloven clover clovers cloves clowned cloy clueing clues clumped clumps clumsy coated coating coax coaxed coaxing cob cobs cod coda codes codfish coding cods coed coexist cogent cogs coif coiled coinage coined coke colas coldest colds cole colts column columns coma comas combat combats combed combine combing combs comedy comely comer comfy coming company compare compel compile complex comply compute comrade con cones confer confide confirm confuse conifer conjure conk conker conquer cons consult consume convert convey copied copier copiers copies coping cops cordial cored corgi corked corks cornet cornets corps corsage corset costar costing costly cosy coughed coughs counsel country county coup coupe couple couples coups courted courtly cousin coven coves covet coward cowards cowed cower cowhand cowl cowled coy cozier crabs cradles crafty crag crags cram cramped cramps crams cranked cranky crashed crated crave craved craves craving crawled crawls crayon crazed crazes creation credo crept crewman crime crimp crimps crimson cringe cringed cringes crinkle crisped crisply croaked croaks crofts crone crony croquet croup crowds crowed crowned crud crudely crudest cruelty cruised crumble crumbly crumbs crumpet crumple crusade crushed crusted crusty crux crypt cubed cubit cud cudgel cudgels cuds cued cues culprit cult cults culvert cumin cupid cur curable curate curbed curbing curbs curd curdle curdles curds cures curfew curing curio curled curling curs curse cursed cursive curt curtain curtly curtsey curved curves curvy cushion cushy cusp custody custom cutely cuter cutler cutlery cyber cymbal cymbals dab dabs daft dainty dais dale dales dame dames dampen dampens damper dampest damply damps damsel dances dang dangle dangles dank darkens darkest darns darts dashing dating datum daub daubing daubs daunt dawns deacon dean deans dearly death deathly debris debtor debtors debts debug debuts decal decals decant decimal decking declaim declaw decorum decoys decry default defiant defrost deft deftly defunct defy defying deign deity delays deli delight demo demon demos demount denial denials denim dens density departs depict depicts deploy deploys deputy derail desktop despot detain detains detours detox deviant devil devilry devious devour devours devout dews dialect diaper diatom dices dictum die dies dietary digest dilates dilute dilutes dimes dimly dimple dimples dims din dines dinghy dingo dins dint dints diploma dire directs dirge disable disarm discern dishful dishy dismal dismay disobey display dispute disrobe disrupt distal disturb ditches diva divan divert diverts dives divest divorce divulge docile docket docking docks docs doe doer doers dogfish dogma doings dole doles doling dolphin domain domains domes don donate donates donkey donkeys dons dorm dormant dorms dorsal dosage dosing dotage dote dotes double doubles doubly doubt doubter doubts doughty dour douse dousing dowel downers downier downy dowry dozenth dozes dozing dozy drabs drafty dragnet drags drakes dram drapes draping drastic draught drawl drawls dreamy dregs drench drifts drips drivel drones droplet dropsy drought droves drowsy drub drug drugs drying dualism dub dubs ducal duckier ducking ductile ducts duel dueling duelist duels duets dugs duke dukes duly dump dumpier dumping dumps dumpy dunce dung dunks duns duo duos dupe dupes duplex durable durably during duskier dustbin duster dustier dusting dustpan dwarfs dyeing dyer dyes dying dynamic earful earfuls earl earls earplug earshot earthly earths earthy easily easing eating echoing edict editors edits egos egotism eighty elation elfin elks elms eluding embargo embark embody embroil emir emits empathy employ employs emus enact encamps endow enfold engulf enigma enjoys enlist enough enrich entail entails entropy envious envoy envoys eon eons epoch epochal epoxy equals equator equinox eras erasing ergo eroding estuary etch etching ethic ethical ethos evading evasion evict evicts evils exactly exacts exalt exams exclaim exhaust exhort exhorts exits exotic expand exploit expo exports expound extol extols exult eying fab fabled fabric fabrics facet facets facing faction factors faculty fadeout fading fads fain fainted fainter faintly faints fairest fairly fairs faiths faked faker fakers fakes faking falcon falcons falter falters family famine famish famous fancied fancier fancies fang farce fared fares farmed farming fashion fasted fated fates fathom fathoms fatigue fats faucet faucets faulty faun favored favors fawn fawned fawns faxed faxes faze feds feign feint felon felons felts femur fen fend fends fens feral festal feta fetal fetid fetlock fetus feud feuding feuds fiance fiat fib fibers fibre fickle fidget fidgets fidgety fiend fiends fiesta fighter fights figment figure figured figures filbert filch filched filer filers filet filets filmed filmy filter filters filth filthy finale finals finches finder finders finely finer finery finest firebox firebug fireman firmed firmly firs firstly fiscal fished fisher fishery fitly fiver fives fixable fixate fixated fixedly fixer fixes fixture fjord flab flack flagon flairs flak flaked flakes flamed flaming flan flange flanked flanks flans flared flares flaring flashed flasher flashy flatbed flats flaunt flaunts flavor flavors flawed flaws flax flaxen flay fleas fleck flesh flicked flicker flicks flied flier fliers flight flights flighty flimsy flinch flings flints flinty flirt flirted flirts flit floated floater floats flocked flocks floe floes flog flops flora florid florist flounce flours floury flout flouted flowery flowing flu flub flubs flue fluency fluent flues fluids flukes flume flunk flushed fluster fluted flutes fluting flux fluxing flyer flying flyover foal foamed foaming fob fobs foci focused fogs fogy foible foibles foil foiled foils foist folders folding foliage foments fonder fondest fondle fondles fondly fondue forage foraged forages foray forbid forced forces fords foreign foreman foresaw forgave forged forges forgive forked formals formats formed formula forsake forte forts fought fouled fouler foulest fouling fouls foundry fount fours fourths fowl fowls foxiest fragile frailty framed framing franc frankly frantic frat fraud fraught frayed frays freak freaks freight frenzy fresco freshly fridge frigate fright fringed fringes frisked frisky fritz frocks frogman frolic frolics frontal fronted frosted frothed frothy frowned frowns frozen frugal fruity fuchsia fudges fumble fumbled fumbler fumbles fumed fuming fumy funeral fungal funk funky furies furl furled furlong furnace furnish furs furtive fury fused fusible fusing fusion fusty futile futon gab gable gabs gads gaiety gaily gained gainer gainful gait gaiter gaits gal galore gals gambit gambled gambler gambles gamely gamers gamut gander gantry gaped gapes garb garble garbled garbles garcon garish garlic garnet garnets garnish gash gashed gasket gasp gasped gated gates gathers gauche gaudy gaunt gauze gavel gawk gawky gazebo gazebos gazed gazer gazes gearbox gecko geckos gel gelatin gelato gelds gels genial genius gent gently gentry gents genus gerbils germ germs gets gherkin ghostly giblet giblets gifted gild gilds gilt gimlet gin gins gird girdle girt girth girths gist glacier glades glamour glanced glances glands glared glares glazed glazes glazier gleams glean glen glens glib glides glinted glints glisten gloat gloated glob globes globs glop glories glorify gloved glowed glower glucose glues gluey glut gluten gnarl gnarled gnash gnashed gnat gnats gnawed gnaws gnu gnus goad goads goalie gob goblet goblets goblin goblins gobs godlike godly goer goers goldest golds golfer golfers golfs goner goners gopher gore gored gores gory gosh gospel goulash gourmet gout govern governs gowned gowns grabs graced graces grackle grad grads graft grafted grafts grail grainy grams gran grandly grands granted grants granule graphs grasped grated grates gratify gratis graved gravely graven graves gravest gravies gravity grayed grays greasy greats greys grids grimace grimed grimly grinds griped gripes grisly grist gristle groaned groin grope groped gropes grouchy ground grounds grouped groups grouse groused grout grovel groves growled growls grownup growths gruel grumble grump grumped grumpy grunted grunts guards guider guides guilder guilds guile guilty guise guitar gulch gulfs gulped gulps gumdrop gunboat gunfire gunk gush gushed gusher gusted gustier gusto guys gymnast habits hack hacked hacker hackers hacking hacks hags haiku hailed hails haircut hairdo hairdos hairnet hake hale hales halibut halos halted halter halters halting halts halved halves halving hamlets hamper hampers handful handier handily handler handles handout handset hanged hanger hangers hangout hank hankie hanky hardens hardest hardly harems hares hark harked harks harmed harmful harming harmony harped harping harpist harpy hasp hastily hatbox hate hated hateful hater hates hatful hating hatred hauled hauler haulers hauling haunted haunter haunts havens haves hawked hawker hazels hazier haziest hazily heading healing hearing hearty heavily heck heft heinous heist helix helms helping heralds herbal herbals herding hermits heroic heroism herons hertz hew hewn hews hex hexagon hickory hideous hideout hied hies hijack hijacks hiked hiker hikers hilt hilts himself hind hinder hinders hinds hinged hinges hinted hipbone hires history hived hoards hoars hoarse hoary hoaxed hob hobnail hobs hock hockey hockeys hocks hods hoed hogs hoisted holder holders holding holdup holed holiday holier holiest holster homage homages homburg homely homer homers homier hominy hone honed hones honesty honked hopeful horde horned hosed hosiery hospice hostage hosted hostile hosting hotbeds hotcake hotly hots hounds hourly housed housing hove hovel hovels hovers howdy howled howling hows hub hue hued hues hugely hugs hula hulk hulking hulks humane humaner humanly humans humble humbled humbler humbles humbly humidly humored hump humped humps hums hunger hungers hungry hunk hunks hunky hunted hurdle hurdles hurled hurling hurls hurting husband husk huskier huskily hustle hustled hustler hybrid hydra hydrant hydrate hyena hymnal hymnals hype hyped hyper ibex iced ices icky ideals ides idler idles igneous ignored ignores ilk ilks imagery imbed imp impact impacts impale impaled impart impeach impels impetus implant implore import imports impose imposed impound improve imps impulse impure inapt include income incomes incur induce inept inert infect infer infest inflow influx inform ingest inhale inject injure injury inked inky inlay inlays inlets inmate inmost inputs inquest inroad inroads inseam inset insofar insole inspect instead instep insular insult insure insured intake intakes integral inter intro intrude invade invader invades invert inverts invest invoke invoked invokes inward inwards iota irate ire ires irk irked irks ironed islet isobar itched itches itself jack jacket jackpot jades jag jags jailed jailers jails jamb jambs jangle jangled jangles janitor jape jargon jasmine jasper jaunted jaunts jaunty javelin jawbone jawline jays jealous jean jerkily jerking jerky jest jesting jibe jibs jig jigsaw jilt jilts jingle jingled jingles jinks jinx jinxed jive jived jives jock jockey jockeys john joined joiner joiners jointed jointly joints joist joked joking jolted jolting jolts josh jostle jostled jot journal journey jousted jouster jovial jowl jowls joyful joyride judges juicers juices jukebox jumble jumbled jumbles jumped jumper jumpers jumpier jumping jungle jungles junior juniors juniper junked junkets junks juries justice justify justly jut jute juts kaiser kale kelp ken kendo kens kerb ketch ketchup keypad keyword kidnap kidney kidneys kiln kilns kilo kilos kilt kilted kilts kin kindest kindle kindles kindly kingdom kingly kins kips kitbag knave kneads knifed knifes knight knives knower kohl kosher kudos labored labors labour lacier laciest lacing lacked lackey lacking lacquer laden ladies lading ladybug lager lags lain lair laird lairs lambing lame lamed laments lamer lames lamest lamprey lanced lancer lances lank lapdog lapdogs larceny larch lard lards largo largos lark larked larking larks lashed lashing lasted lasting latched latches latency latex lath lathe lather laud laughed launch launder laundry lave lavish lawns lawsuit lawyers lax laying layout layover lays laze lazier laziest lea leafs leaking learnt leas leasing leaving lefts lefty legacy legion legions lei leis lemony length lengths lengthy leotard letdown lets levy liberty lichen lichens licked licks lido lien liens lieu lifer lifter lifts lighted lighter liken liker limber limbers limbo limn limo limped limpet limps linages liners lingers lingo lingoes linkage linked linker linkups lints liquor liquors lisp lisped listed litany lite lithe liven livers lizard lizards loader loaders loafed loafer loafers loafing loam loaned loaner loath loathe loathed loathes loaves lob lobe lobed lobes lobs locates loch lochs loci locked locker lockers locket lockets locking locus lode lodger lodgers lofted loftier lofts loge loin loins loiters loner loners longed longest longish longs lope loped lopes loping lops lording lore loser losing loth louder lounge lounged lounger lounges louse loused lousier lousy lout louts louver lovebug lover loving lowest lowing lube lucent lucid luckier lug luge lugs lumber lumbers lumen lumped lumpier lumping lunched lunches lunged lunges lupine lurched lurches lurid lurked lurking lustre lute lutes lymph lyrics maces machine macho macro madly mads maestro mage magi magnets magnify mahjong maidens mailbox mailer mainly mains majesty making makings malice malt malts mane mangle mangled mangles mangoes mangos manhole manic manlier manly manors mans manse mantel mantels mantis mantle mantles manure manured maples mar marbled marched marches margins marines marked marking marl marlin marlins mars marshy mart marvel marvels mascot mashing masked masker masking mason masonry mastery matched mated matey maths mating matron mature matured matures maudlin maul mauled mauls mauve maw maws mayors mazes mead mealy meanly measly meaty medic megaton meld melding melodic melody menfolk menial mentors meows merits mesa methods metric metrics metro mew mewing mewl mews mica micro midway midyear mien mighty migrant migrate miked milder mildest mildew milked milker milks mils minaret minced mincer minces minder minders mindful miners mingle mink minored minors minted minty minuets mirage mirages mire mired mires mirth miry miser miserly misery mishap mislead misled misread mistake mister mite miter mites mixers mixture moaned moated mobile mobiles mobs mobster mocked mockery mocking mocks mod modal moderns modes modest modesty modify mods modular module modules mogul moil moisten molars molders molding molt molten molts monarch mongers mongrel monies monkey monkeys montage monthly months mope mopeds mopes moping morale morals moray morbid morel morn morns morph morsel mortal mortals mosaic mostly mote motels motes motive motives motley mould moult mounds mounted mourned mourns mouser mousier mousing mousy mouthed mouths movable movers movies moving mowed mowers mowing mows mucked mudflat muds mufti mulched mulches munched munches murals murk murkily muscle muscled muse mused mushed mushier mushing musical musing musk musked musket muskrat musky muslin mustang muster mustier mutable mutely mutes mutiny myna myriads myself mystic nab nabs nadir nags nailed naively naked nakedly namely nape napes nastier nastily nasty native natives natured natures naughty navel nay nays nearby nears neath neatly neb nebula nectar neigh neighs nerd nerds nerdy nervous nervy neural neutral newsy newt newts nib nibs nicely nicest niches nick nicked nickel nicks nifty nigh nightly nil nimble nimbly nip nips nit nits nobler noblest nobly nodal noel noes nomadic nomads nope norms nosebag nosegay nosey nosh nosy notable notably notary notched notches noticed notices notify nougat nourish nova novelty novice novices nowise nubs nudges nuke numb number numbers numbest numeral nursed nutmeg nutmegs nutrias oaf oafish oafs oaring obelisk obesity obeying obeys object objects oblige oblique obscure obtain obtains ocher octal octane octave octaves oculist ode odes oft ogle ogled ogles ogre ogres ohm oilcan oilcans oiler oink oinked okaying okra olden oldest oldie oldies olds oldster omens omits omnibus onrush onside onus onward onwards onyx opacity opal opaline opals opaque openly operas opined opines optical optics optimal opulent opus oracle oracles orality orals orated orating orbital orbited orca orcas orchid orchids ordain ordains ordeal ordeals ordinal organic organs oriental orients orphan orphans osprey ostrich ounces ourself oust ousted outback outbid outbids outcry outed outface outgrew outing outings outlaid outlaw outlaws outlay outlays outline outlive outplay outrage outran outrank outsize outward outwear ova ovary overact overbid overlap overlay overly overpay overs oversaw overt overtly owlet owlets ownable owners oxcarts oxen oxides pacer pacing packed packer packers packets packing pacts padlock padre paged pager pained painful paired paisley paled paler pales paling palmed palming palmist palsy paltry pangs panicky panics pansy par parboil parcels parch parched parches pardons pare pared pares parings parish parity parked parley parodic parody pars parse parsec parsed parsley parted parting partly pastime pasting pastor patched patchy pate paten pater pathos patrols patron patrons paucity paunchy paused pausing paving pawed pawned paying payment peaking peal pealing peals peanuts pearls peat peats pecans pecking pedals pedant pedlars pelt pelting penal penalty pencil pent peon peony perish perking perm permit permits persona pert pertain perusal petrol pew pews phantom phased phobia phoenix phoned phonic phony phrased physic pickaxe picked picker pickers picket pickets pickle pickled pickles picture piebald pied piety pigeon piglet piglets pigment pilfer pilfers piloted pimento pincer pincers pinched pinches pined pinged pinhead pinhole pinked pinkest pinky pinto pious piously piquant pique pirated piston pita pitched pitcher pitches pith piths pithy pivotal pivoted pixels placebo placed placer placid placing placket plague plaice plainer plaints plait plaits planed planer planers planes planked planks planter plaque plaques plated platen platens plaudit playing pleads pleas pleats pleb pled plenary plenty pliancy pliant plied pliers plies plight plinth plod plover plovers plowed plowing ploy ploys plucked plucks plucky plumage plumber plumbs plumed plumes plunder plunge plunged plunger plunges plunk plusher ply poached poacher poaches pock pocket pockets pocking pocks podcast podium poetic poi pointer poised pokers pokier pokiest poking poky polaris polecat poled polemic polenta police policed polices policy politer pomade pong poniard ponies pons porches porcine pored poring pork portage portal portals ported portend portly poser poseur posing posit posited posted posting postman posture postwar posy potable potency potfuls potluck pouched pouches poultry pounce pounced pounces pounds poured pouring pouted pouting pouts poverty powders powdery praline pram prance pranced prances pranked prawned prawns prayed praying preach preachy predict prefix presto prevail priced prices pricey prick prickle prides pries priest prig prim primacy primal primate primed primely primes primula princes prison privacy private privet privy prized pro probate probed probes probing probity problem prod prodigy prods produce product profane profile profit profits profuse progeny project promise proms pronged prongs prosaic proudly proves provide proving prow prowled prowls prows proxies prude prudent prudes prudish pruned prunes pry psalm psalter pub public puck pucker puckish pudgier pudgy puds pug pugs pulsar pulsate pulsed pulsing pumas pumice punched puncher punches punchy pundit punish punk punks punster punt punted punter punters punts puny purely purest purged purges purify purist purl purloin pursed purview pusher pushier pushing pylons pyre python quad quahogs quailed quaint quaked quakes quaking qualify quality qualm qualms quark quarts quartz quash quashed quaver quays queasy quench questor quiche quicken quicker quickly quid quietly quiets quilted quilter quilts quince quinoa quip quips quirky quits quiver quivers quoited quoted quotes quoting rabid raced racing racked racket rackets racking racy radios radiums radius radixes radon rafting raged rages ragtime raids railed raiment raked rakes raking rakish ramble rambled rambles ramekin ramped ramps ranches rancid randy ranges rangy ranked rankest rankle rankled ransom ranted rants rapidly rapids raps rapt rashly rasp rasped rasping ratify rating ratings rations ratline raved ravel ravens raves ravine raving ravings ravish rawhide raws rayon raze razed razes reacts readily readout realign realism realist reality realms ream reaming reams reaping rebound rebuild rebuilt rebus rebut recant recants recital reckon reckons reclaim recoil recoils recount recoup rectify redcaps redial redo redoing reds ref refit refocus refs refund refunds refusal regain regains regal regions rein reins rejoin rejoins relating relays reliant relish reload relying remains remand rematch removal renal rend rends rentals rep repaint repast repays replant replay replays replica repo reps rescind resign resin resold resound restack restful resting restock retails retain retains retch retinal retold retouch rev revolt revolts rewind rewinds rewound rhizome rhymed rhymes rhyming riches richest richly rick rickets rickety ridges rids rife rifle rifled rifles rift rifted rifts righted rightly rile riled riles rime rimed rims rind ringed ringlet rinks rinsed rioted riots ripely ripens ripest rips risked rite ritual rituals ritzy rivaled rivals riven rivet rivets roach roamed roaming roan roans robed robs robust rocked rocking rodents rods roe roes rogues roguish roils roman romp romped romping romps ropy rosebud rote rots rotund rotunda rouge rouged rouges roughen roughly roughs roundly rouse roused rousing rout routing routs rove roved roves roving rowdily rowed rowing rowings rubdown rube rubes rubies ruble rudely rudest rue rued rues ruined ruling rumba rumble rumbled rumbles rump rumple rumpled rumples rumps rums rune runes runt runts runway ruse rushed rushing rusted rustic rusting rustle rustled rut rye saber sable sachet sacked sackful sacking sacred safely safety sager sago sailed saintly salient saline salmon salted saltier salting saluted salve salved salving salvo sampler sanctum sandbox sander sandier sandlot sanely saner sanity sapling sardine sari satchel sate satin satire sauced saucier saucily saucing saunter saute saver saving savior savored savory sawed sawing sawn saying scab scald scaled scalier scaling scalped scam scamp scamper scampi scant scantly scanty scarfed scarify scarily scaring scat scathe schema scholar scored scoring scorned scour scoured scourge scouted scow scowled scram scraped scrawl scrawny scribe script scruple scuba scud sculpt scurvy scythe seabird sealing seaport sear searing seating sect secular seldom semi seminar senator sentry sepia sera serfdom serial sermon serum servant serving setback sewing sewn sexton shacked shackle shad shadier shadily shading shadow shadowy shafted shag shaken shaker shakeup shakier shakily shaking shale shaled shalom sham shamble shamed shaming shank shanked shanty shapely shaping shard sharing sharked sharply shaved shaven shaver shaving shawled shebang sheik shied shifted shifter shifty shim shin shined shiner shingle shirk shirked shiv shivery shoal shocked shocker shoed shoeing shored shoring shorn shortly shorty shotgun should shouter shoved shovel shoving showed shower showery showier showily showing showman shrank shrew shrewd shriek shrift shrimp shrine shrink shrivel shroud shrunk shuck shun shunt shunted shying sickbay sickbed sicken sicker sickle sickled sickly sidebar sidecar sift sifted sifter sighed sighted sightly sigma signal signed signer signet silken silo silt silted simper simpler simplex simply sine sinew sinewy sinful singe singed singlet sinker siphon sire sired sitar sitcom sixfold sizable sizably skated skater skating skein skeptic sketch sketchy skew skied skim skimp skimped skimpy skirted skit skydive skying skyline skyward slacken slacker slag slain slake slaking slander slangy slanted slat slated slather slating slaved slaw slay slayer slaying sleigh sleuth slew sliced slicer slick slicked slicker slight slimed slink slither sliver slob sloe slog slop sloped sloping slouch slouchy slough sloven slowed slower slowing sludge slue sluice sluiced slumber slumped slung slunk slur slurped smack smacked smarted smarten smartly smidgen smirked smite smith smithy smog smoked smoker smokier smoking smolder smote smother smudge smudgy smug smugly snacked snailed snaked snaky snared snarled snatch snatchy sneaky snicker snide snifter snipe sniped sniper snit snivel snob snored snorkel snorted snot snouted snowcap snowed snowier snub snugly soaked soaker soaking soaped soapier soaping soared soaring soberly social society socked socket sod sofabed softly softy soilage soiled solace solaced solder soled solemn solider solvent solver solving somatic somber sombre someday sop sorbet sorely sorghum sorted sortie sorting sought sounder soundly soupier soupy soured souring sourly soviet sow sowable sowed sower sowing soya soybean spaced spacer spacing spackle spam spandex spangle spaniel spank spanked sparely sparing sparked spat spate spawned spay spec specify spectra sped spewing sphinx spiced spidery spiel spigot spiked spilt spindle spindly spinet spire spited splayed splined splint splodge splotch splurge spoiled spoiler sponged sponger spongy spore sported sporty spouted sprain spraint sprang sprawl sprayed sprig springy spruce spruced sprung spry spud spunky spurn spurned spurt spurted squalid square squared squawk squeak squeaky squeal squelch squint squinty squire squired squirm squirmy squirt stab stabled stabler stably stacked staged stager staid staked staled staler staling stalked stamen stamped stance stanch standby stander standup stank staph stapled stapler starch starchy stardom stared staring starkly starve starved staunch stave staved staving stayed staying stead steady steamy stein stench stencil steno sternly steroid steward sticker stickle sticky stifle stifled stigma stile stinger stingy stink stinker stipend stocky stodgy stoic stoical stoke stoked stoker stoking stolen stolid stomped stoned stonier stonily storage stored storey storied storing stormed stormy stow stowage stowing strafe strafed strap strayed streak streaky strep strew strewn strife stringy striped stripey strive striven strobe strode stroked strong strop strophe strove struck strum strung studier studio studly stumped stumpy stunk stupefy stupor sturdy sty stye styled stymied suave suavely suaver subject sublet sublime submit subtle subtler subtype subvert subway suck sue sued suet sugared sugary suited suitor sulfate sulfide sulk sulked sulkier sulking sultan sultry sumac sumo sump sunbath sunbed sunbelt sundae sunder sundial sundry sunlamp sunward sup superb supine surely surfed surfeit surfing surged surgeon surly surname survey swab swag swami swamped swampy swank swanker swanky swarmed swarthy swarty swat swath swathe swathed swayed swaying sweaty swifter swiftly swig swindle swinger swipe swiped swirled switch swivel swum sync synod syntax syringe tabled tabloid tacked tacking tackled tackler tackles tacks taco tad tadpole tads tailed tailors taker takers taking talked talker talkers talkier talking tamely tamer tamers taming tamp tamper tams tandem tang tangier tangled tangles tangos tangs tanked tanker tankers tans tapers taping tapir tardily tare tarn tarnish taro tarp tarps tars tasked tasking tavern taverns tawdry tawnier tawny taxed taxers taxes taxied taxies taxing taxis teacup teak teaks teal teals teaming tearful tearing teasing tedious temblor temp temps tendril tenfold tenors tens tensor tepid termly tern terns thanked thanks thawed thawing thaws theirs theory thermal thermos thicken thicker thickly thimble thine things thinker thinks thinly thins thirds thong thorium thorns thorny thou thrice thrive thrived thrives throb throbs throes thrones throng throngs thrown throws thrum thrums thruway thud thuds thug thugs thumbed thumbs thumped thumps thwack thwacks thy thyme thyself tic ticked ticker tickle tickled tickler tier tiers tilde tiler timbers timbre timbres timed timely timers tinder tine tinge tinged tinges tingle tingled tings tinker tinkers tinkle tinkled tinkles tins tinware tipsy tirade tires toadies toady toecaps toed toenail toga togas togs toil toiled toils tokens tom tombed tome tomes tonearm toner tong tongue tongued tonics tonier topical topsail topside toque tor torched toucan touche touched toucher touchy toughen tougher toughly toughs toured touring tourism tourney tousled towards towed towhead towing towline tows toxic toxin toxins tracked tracks tragic traipse tram tramp tramped trample tramps trams trance trances transom trashy trawl trawled trawls trays treads treks trench trendy triable triad triads triaged triages trialed tribal tribune triced triceps tricked trickle tricks tricky trifle trifled trifles trilogy trimly trios tripe triple triples tripod tripods triumph trod troika tromp trope trophic trophy tropics trough trounce troupe trove trowel truancy truces trucked truckle trucks trudge trudges truism trump trumped trumps trundle trunks trying tsunami tubed tuber tucked tuckers tucking tucks tuesday tumble tumbled tumbler tumbril tumor tunable tuner tuners turban turbans turbid turbine turbo turfs turgid turkey turkeys turmoil turnips turnkey tusked tux tuxedo tuxedos twang twanged twangs tweaks twined twines twinged twinges twirled twirls typed typhoid typical typing typo typos tyre ugh uglier ulcer ulcers umber umbra umbrage umpire umpired umpires umps unable unarmed unasked unbaked unblock unbolt unbolts unbowed uncles uncloak uncoil uncoils uncork uncorks uncover undergo unearth uneasy unfair unfazed unfixed unfold unfolds unfrock unfroze ungodly uniform unify unites unkempt unlace unlaced unlaces unlatch unleash unlike unload unloads unlock unlocks unloved unmade unmaker unmask unmet unmixed unmoved unpack unpacks unpaid unpaved unravel unready unreal unrest unripe unrobed unsafe unsaved unscrew unseal unsold unstrap untamed untidy untied unties untold untried unveil unveils unwaged unwary unwed unwise unwrap unwraps unzip upbeats updates upend upheld uphold upholds upland uplands uplift uplifts upload uploads upraise upright upscale upshot upstage upswing uptake uptakes uptown uptrend upward upwards urbanly urchin urchins urea urgency urgent uric urns usable usher vaguely vaguest vale vales valet valor valued valuers valuing vamp vampire vamps vane vanes vanish vanity vans vapored varied varies variety various varmint varnish varsity varying vaster vastly vat vats vaulted vaulter vaults vaunt vaunted veal vector vectors veil veils veldt venal vend vendor vendors vends venom venous ventral verbal verdant verdict verify verily vermin versing version vertigo vesting vestry vetch vetoing vex via viable viaduct vials vibe vibes vibrant vibrate vibrato vicar vicars vice viceroy vices victor victors victory victual videos vie vied vies vigor vigour viler vilest vim vinegar vinery vines vino vinyls violate violent violets viper viragos virtual virtue virtues visage visaged viscera vise visual vitals vixen vocals voguish voiced voices voids voila vole voles volt volts volume volumes vortex votable voted voters voting vouch vouched voucher vouches vowed voyage voyaged voyager voyages vying wad wade wader waders wades wading wadings waft wafted wafts wagoner waif waifs wailed wails waisted waited waiters waived waiver waivers waked wakeful wakens wakes waking walked walkers walking walkout walnut walnuts walrus waltzed waltzes wan wanders wane waned wanes wangled war warble warbled warbles wardens warding ware wariest warily warlike warlock warmed warmest warming warmish warmly warmth warmths warned warped warping warps wars warthog wartime warty washed washout washtub washy wasted waster wasting watcher watches watery waviest waving waxen waxes waxier waxiest waxing wayside weakly weal wealth wealthy wean weapons wearily wearing weaving webcams webs wedlock weds weighs weight weighty weir weirdly welding welds welt welts wend wends wetland whack whacked whacks whalers whaling wham wharves whelp whet whey whiled whiles whilst whimper whims whimsey whimsy whined whiner whiners whines whips whir whirled whirls whiskey whisky whit whiter whites whoa whorls wicked wicker wicket wickets wicks widely widens widest widgets widths wields wifely wight wildcat wilder wile wiles wilted wilts wily wimp wimple wimpled wimples wimpy winced winces winched winches windbag winder winders windups wine winery wines winged winger winked winker winsome wintery wintry wipeout wipers wiretap wiry wisdom wisely wished wisher wishful wisp wispy wistful witched withal wither withers wizard wizards woeful woes wok woks wolfing wolfish wolfs wolves womanly womb wombat wonkier wont wonted wording workday working workman workup worlds wormed worming wormy worsen worship worsted worthy wounds wove wrack wraith wrangle wraps wrath wreak wreaths wrecks wren wrench wrest wretch wriest wright wrings wrinkle wrinkly writ writhe writhed writhes writs wronged wrongly wrongs wrought wrung wry yachted yack yanked yanks yap yaps yaw yawed yawned yawp yea yeah yearns yelping yen yens yeoman yeti yew yews yields yip yips yodels yogurt yokel yokels yokes yolks yore younger yowl yowled yowls yuck yule yum yurt zag zaniest zany zealot zealots zealous zed zen zenith zeniths zephyr zeroing zestful zilch zincs zing zinged zingers zings zips zircon zircons zither zithers zodiac zombie zombies zonal zoned';
  var SEEDS = {
    6: 'absent:absent actors:actors admire:admire agents:agents alerts:alerts aliens:aliens almost:amost alpine:alpne angels:angels angler:angler ankles:akles answer:answer anthem:ate antler:antler ardent:ardent arisen:arisen ashore:ashore asking:n bakery:a banker:baer barely:arely basket:basket beards:beards blamed:blamed boards:board boater:ater bolder:ode bounds:uns braces:braces brains:a brakes:brakes brands:ba breads:breads breaks:breaks breath:reat brides:rides browse:browse bruise:rus cables:ales camels:camels camper:caper campus:aps candle:candle canoes:cne carbon:ar carpet:carpet carton:a castle:castle cavern:ae chairs:ar chapel:ape charge:a charms:charms chosen:osen claims:am cleans:cleans clears:cears closed:losed closet:lost clouds:od clowns:o coarse:carse colder:ode corals:ora counts:t course:ourse courts:ourts covers:oe cradle:crade crafts:crats cranes:cranes crates:crtes credit:redit crimes:i crowns:o cruise:re dancer:dacer danger:danger daring:daring darken:daren dental:etal depart:depart design:din detail:detail detour:detour direct:diret divers:dier dozens:doens drafts:at dragon:ran drains:drai dreams:dreams drinks:ik driven:ie drives:drie editor:editor elbows:elbows escort:esort ethics:eti extras:etras fables:ales factor:at failed:ailed father:ater faster:faster fields:ield finger:i flames:laes folder:oe forest:forest forget:o format:a foster:foster frames:rames friend:friend fringe:i fronts:ot frosty:o fruits:t gamble:ale garden:garden gather:ater giants:giants glance:lae glider:ide gloves:loe golden:olde grades:grades grains:grains grapes:grapes gravel:rae groans:groan hamlet:alet harden:e hasten:asten hearts:hearts herald:ea hermit:ermit honest:onest hornet:ornet hostel:hostel hotels:hotels ignore:r images:a insect:inset insert:insert island:ila lament:lament lander:lader lawyer:aer layers:layers lemons:eons lifted:lifted lights:it linear:lnear listen:listen locate:a lodges:lodges loiter:er longer:oe lovers:oers mailed:mailed manger:aer marble:marble marine:marne market:aret master:mster medals:medals melons:eons mental:mental mentor:eto metals:metals minute:te modern:ode mother:oe nature:natre nearly:ear notice:n novels:oe orange:orange orbits:r orient:orient ornate:ornate others:others oyster:oster packet:a paints:paints panels:panels pantry:a parcel:parcel parent:paret parole:parle pastel:pstl pastry:pastry patrol:pat peanut:at person:perso petals:ptls phones:ones phrase:phrase pianos:pn pilots:pilots pirate:prate places:places plains:plains planet:planet plants:pats plates:plts player:player poetry:oer points:points ponder:oder poster:poster powder:oer powers:powers prince:ie prints:pits prizes:i radish:as rained:rained raised:raised random:rao ranged:ranged ration:rt reason:reason recast:recst region:r relics:ei remain:reman remind:emind rental:rental repaid:repaid result:resu retail:retail retina:retna rights:it rodent:rodent routes:routes sailor:sailr salute:salte sample:sample scared:scared scrape:scrpe scream:scream search:search sector:setor senior:senior shaped:shape shared:shared shield:sied shiver:ie silent:silent silver:ile simple:simple singer:sinr single:sile slider:slider slogan:sloga smiled:smiled soften:soten softer:softer solved:soled source:soure spared:spared spider:spider spinal:spinal spiral:spiral spoken:e sponge:oe spread:spread spring:sig sprint:spit sprite:sprite sprout:sprout stable:stable staple:stpl strain:strain strand:ta stream:strem stride:stride strike:strie string:sig stripe:stripe stroke:troe sunlit:nit tables:tables tackle:a tangle:tanle thread:thread throne:trone tigers:tiers timber:timer tinsel:tinsel towels:towels towers:towers traced:traced traces:trces trades:trades trails:trails trains:trains travel:trael trends:tends trials:trials tribes:tries tulips:is turned:rne united:nte valets:alets values:e vowels:oels wafers:aers wagons:wns waiter:ater walker:a wander:wander wanted:ane warden:warden washer:aser waters:waters whales:ales winter:ite wonder:wonder writes:writes yachts:a yonder:de',
    7: 'another:anoter antlers:ntlers article:artile bearing:arng blanket:ae blister:iste boulder:older bracket:rae breadth:readt bridges:ride builder:lder burdens:urdens candles:candles capture:captre careful:e central:central certain:certan chamber:ar changes:a chapter:chapter charged:care clients:lients climate:ae closing:oin clothes:lotes cluster:cluster coaster:coaster counter:ounter crafted:crated crayons:ra credits:redits crystal:a dancers:dancers dangers:dangers darling:dari daytime:e dealing:dealing deposit:deposit despair:despair destroy:estro details:dtails dragons:dragons drawing:drain elastic:elasti failure:lre fathers:fathers fingers:iners flowers:oes fortune:ort founder:de friends:friends gardens:gardens garment:arent glimpse:lis granite:granite greatly:rea guitars:ts harvest:harest heating:tn hornets:hornets hunters:unters isolate:slate jackets:ats knights:nits largest:lrgest leading:leading leopard:leopard lighten:it lobster:obster loading:l located:lated marbles:marbles markets:mrkets matches:matches meadows:eds medical:medical melting:e mineral:mineral minutes:minutes miracle:miracle monster:monster mothers:mothers network:o nuclear:nlear oranges:oranges outside:tsde painted:painte painter:painter panther:ater parents:prnts parties:pi pasture:pastre patches:patches pelican:pelan pencils:eis pirates:pi planets:plnts planted:planted plaster:plr plastic:plast players:plyers pointed:nte postage:pstae praised:praised printed:rinted protein:protein reading:reading respond:respond romance:rane roasted:roasted rockets:roets routine:rtne sampled:sampled scarlet:scrlet section:section sharpen:sarpe shorten:shorten shouted:shouted silvery:ie singled:singled soldier:soldier special:special sparkle:sparle stained:stained stomach:stoa strange:strnge stumble:stule sunbeam:e surface:srace teacups:teacps thunder:e tickles:tiles tingles:tingles tongues:tones torches:torhes touches:t tracing:raing trading:raing tragedy:rae trained:trained travels:traels trouble:r tumbles:tules unclear:nlear upgrade:rae utensil:tensil warship:asp washing:sg watched:a weights:i whisper:iser whistle:istle winters:winters witches:ite wonders:wonders yogurts:ut',
    8: 'absolute:abslte blankets:blankets boarding:arn branches:races breaking:ran brownies:rownes campfire:r campsite:ampste canister:canister carousel:carosel chapters:chptrs chariots:charots children:ie comedian:medan compared:compared counters:counters curtains:rtans customer:ustoer daughter:aer delights:delits dinosaur:dnosar discover:disoer distance:distance document:e drawings:drawings dreaming:dreaming driveway:e educator:edcator explains:eplains festival:festial fighters:ihters flashing:a forecast:forecast fortunes:ortunes fraction:t fragment:ae friendly:ie frighten:ie frosting:sti grateful:rael handsome:andsome homeland:ead honestly:oest hospital:ospital informed:inred isolated:isolated keyboard:ear launched:e magnetic:a merchant:ercat minerals:minerals mustache:mstache networks:networs numerals:numerals obstacle:obstacle organism:organs outlined:tned outshine:tsne outsider:outsider overland:oerlad particle:particle personal:personal pictured:ire pictures:pictures platform:a pleasing:pleasing polished:polised portable:portale postcard:postar precious:precos previous:res problems:oes products:routs profiles:proiles promised:promised province:e question:estn rainbows:rns randomly:a reaction:reaction readings:readings regional:regional relation:relation sidewalk:sideal software:software songbird:ni speaking:span spectrum:setru splinter:splinter sporting:sporting sprinkle:sine sprouted:sprouted squarely:e starving:staring steadily:steadil sterling:sterling stockade:stckade stumbled:stube suitable:stable sunlight:snit thousand:ts tracking:ain triangle:triangle tropical:toa troubled:troubed twinkled:ie upstream:upstream vertical:ertial vineyard:ieard workable:e wrinkled:ie yourself:urse'
  };
  var DICT = {}, ISCOMMON = {}, LIST = [];
  function maskOf(w) { var m = 0; for (var i = 0; i < w.length; i++) m |= 1 << (w.charCodeAt(i) - 65); return m; }
  (function () {
    var add = function (str, common) {
      str.split(' ').forEach(function (w) {
        if (!w) return;
        w = w.toUpperCase();
        if (DICT[w]) return;
        DICT[w] = 1; if (common) ISCOMMON[w] = 1;
        LIST.push({ w: w, m: maskOf(w), c: common });
      });
    };
    add(COMMON, true); add(EXTRA, false);
  })();
  var POOLS = {};
  [6, 7, 8].forEach(function (n) {
    POOLS[n] = SEEDS[n].split(' ').map(function (s) { var p = s.split(':'); return { w: p[0].toUpperCase(), cs: p[1].toUpperCase() }; });
  });
  function pts(len) { return PTS[len] || 25; }
  /* every word that the letters in mask can make and that uses the centre letter */
  var poolCache = {};
  function poolFor(mask, centreBit) {
    var k = mask + ':' + centreBit;
    if (poolCache[k]) return poolCache[k];
    var out = [], P = 0;
    for (var i = 0; i < LIST.length; i++) {
      var e = LIST[i];
      if ((e.m & centreBit) && (e.m & ~mask) === 0) { out.push(e); P += pts(e.w.length); }
    }
    out.P = P;
    poolCache[k] = out;
    return out;
  }

  /* ---------- nights ---------- */
  var STAGES = [
    { n: 6, words: 4, time: 75, name: 'First Light' },
    { n: 6, score: 30, time: 75, name: 'Dusk Garden', add: 'bloom' },
    { n: 7, score: 45, time: 80, name: 'Golden Hour', add: 'gold' },
    { n: 7, score: 55, time: 80, name: 'Seed Night', add: 'seed' },
    { n: 7, score: 65, time: 75, name: 'Turning Petal', add: 'swap' },
    { n: 7, score: 80, time: 75, name: 'Secret Night', add: 'secret' },
    { n: 7, score: 90, time: 70, name: 'Moonbeams', add: 'chain' },
    { n: 8, score: 130, time: 100, name: 'The Grand Bloom', add: 'grand' }
  ];
  var FEATURE_AT = { bloom: 1, gold: 2, seed: 3, swap: 4, secret: 5, chain: 6 };
  function stageDef(si) {
    if (si < STAGES.length) return STAGES[si];
    var k = si - STAGES.length + 1;
    return { n: k % 2 ? 7 : 8, score: Math.round((k % 2 ? 100 : 140) + 16 * k), time: Math.max(30, (k % 2 ? 60 : 80) - 8 * k), name: 'Encore bloom ' + k, encore: k };
  }
  function has(si, f) { return si >= FEATURE_AT[f]; }
  var TIPS = {
    bloom: { t: 'NEW: FULL BLOOM', s: 'One word uses every letter. Find it for +' + BLOOM_BONUS + ' and a big bloom.' },
    gold: { t: 'NEW: GOLDEN PETAL', s: 'A word that uses the golden petal scores double.' },
    seed: { t: 'NEW: HINT SEEDS', s: 'Tap the seed button to see part of a word. Each seed you keep is worth +' + SEED_BONUS + ' when the run ends.' },
    swap: { t: 'NEW: TURNING PETAL', s: 'The petal with the pink ring gets a new letter after every word you find.' },
    secret: { t: 'NEW: SECRET WORD', s: 'A secret word hides in the flower. You only see its length. Find it for +' + SECRET_BONUS + ' and more night.' },
    chain: { t: 'NEW: MOONBEAM CHAIN', s: 'Find words within ' + CHAIN_WINDOW + ' seconds of each other to build a chain worth extra points.' },
    grand: { t: 'FINAL NIGHT: THE GRAND BLOOM', s: 'Eight letters and a longer night. Reach the goal to grow the Grand Bloom.' }
  };
  /* colours per part of the run */
  var THEMES = [
    { from: 0, sky: ['#060815', '#111a3a', '#2a1d4f'], petal: ['#8B5CF6', '#F472B6'], ring: '#35D9F2', name: 'dusk' },
    { from: 2, sky: ['#04070f', '#0c1a33', '#123049'], petal: ['#4D8DFF', '#35D9F2'], ring: '#35D9F2', name: 'midnight' },
    { from: 5, sky: ['#07050f', '#1d0f2e', '#3a1640'], petal: ['#F472B6', '#FFD166'], ring: '#A98BFF', name: 'starfall' },
    { from: 7, sky: ['#090610', '#22163a', '#4a2a32'], petal: ['#FFD166', '#F472B6'], ring: '#FFD166', name: 'grand' },
    { from: 8, sky: ['#03100d', '#0b2324', '#163a2a'], petal: ['#A3E635', '#35D9F2'], ring: '#A3E635', name: 'encore' }
  ];
  function themeOf(si) { for (var i = THEMES.length - 1; i >= 0; i--) if (si >= THEMES[i].from) return THEMES[i]; return THEMES[0]; }

  /* ---------- making a flower (always with room to spare) ---------- */
  function shuffleArr(a, r) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function goalOf(def, P, count, Pc, Nc) {
    if (def.words) return { words: Math.min(def.words, Math.floor(Nc / 3)) };
    // encore blooms may ask for more, but common words alone still beat the goal 1.7 times over
    if (def.encore) return { score: Math.min(def.score, Math.round(P * 0.4), Math.round(Pc / 1.7)) };
    return { score: Math.min(def.score, Math.round(P * 0.32), Math.round(Pc / 2.2)) };
  }
  function commonPts(pool) { var p = 0, n = 0; for (var i = 0; i < pool.length; i++) if (pool[i].c) { p += pts(pool[i].w.length); n++; } return { P: p, n: n }; }
  /* pick a seed word and centre whose common words alone beat the goal more than twice over */
  function pickSeed(def, r, avoid) {
    var pool = POOLS[def.n], best = null, bestR = -1;
    for (var tries = 0; tries < 40; tries++) {
      var seed = pool[Math.floor(r() * pool.length)];
      if (avoid && avoid[seed.w] && tries < 30) continue;
      var centre = seed.cs[Math.floor(r() * seed.cs.length)];
      var base = poolFor(maskOf(seed.w), 1 << (centre.charCodeAt(0) - 65)), cp = commonPts(base);
      var room = def.words ? cp.n / (3 * def.words) : cp.P / ((def.encore ? 1.7 : 2.2) * def.score);
      if (room >= 1) return { seed: seed, centre: centre };
      if (room > bestR) { bestR = room; best = { seed: seed, centre: centre }; }
    }
    return best;
  }
  function makeFlower(si, r, avoid) {
    var def = stageDef(si), pk = pickSeed(def, r, avoid), seed = pk.seed;
    var centre = pk.centre;
    var letters = seed.w.split('').filter(function (ch) { return ch !== centre; });
    shuffleArr(letters, r);
    var f = { def: def, si: si, seed: seed.w, centre: centre, petals: letters.map(function (ch, i) { return { ch: ch, alts: null, ai: 0, gold: false, swap: false, flip: 0 }; }) };
    var cbit = 1 << (centre.charCodeAt(0) - 65);
    f.cbit = cbit;
    var base = poolFor(maskOf(seed.w), cbit);
    f.P = base.P; f.count = base.length;
    var cp = commonPts(base);
    f.Pc = cp.P;
    f.goal = goalOf(def, base.P, base.length, cp.P, cp.n);
    if (has(si, 'gold')) f.petals[Math.floor(r() * f.petals.length)].gold = true;
    if (has(si, 'swap')) {
      var cand = f.petals.map(function (p, i) { return i; }).filter(function (i) { return !f.petals[i].gold; });
      var pi = cand[Math.floor(r() * cand.length)], orig = f.petals[pi].ch, others = maskOf(seed.w) & ~(1 << (orig.charCodeAt(0) - 65));
      var opts = [];
      for (var c = 0; c < 26; c++) {
        var b = 1 << c;
        if (others & b) continue;
        var ch = String.fromCharCode(65 + c);
        if (ch === orig || 'QXZJ'.indexOf(ch) >= 0) continue;
        var pl = poolFor(others | b, cbit);
        if (pl.length >= base.length * 0.55 && pl.P >= f.goal.score * 1.8) opts.push({ ch: ch, n: pl.length + r() * 6 });
      }
      opts.sort(function (a, b2) { return b2.n - a.n; });
      opts = opts.slice(0, 4); shuffleArr(opts, r);
      if (opts.length >= 2) { f.petals[pi].swap = true; f.petals[pi].alts = [orig, opts[0].ch, opts[1].ch]; }
    }
    if (has(si, 'secret')) {
      var sc = base.filter(function (e) { return e.c && e.w !== seed.w && e.w.length >= 5 && e.w.length <= 6; });
      if (!sc.length) sc = base.filter(function (e) { return e.c && e.w !== seed.w && e.w.length >= 4; });
      if (sc.length) f.secret = sc[Math.floor(r() * sc.length)].w;
    }
    return f;
  }
  function letterMask(f) { var m = f.cbit; f.petals.forEach(function (p) { m |= 1 << (p.ch.charCodeAt(0) - 65); }); return m; }
  function curPool(f) { return poolFor(letterMask(f), f.cbit); }

  /* ---------- background (drawn once per theme) ---------- */
  var BG = { t: 0, stars: [], flies: [], theme: null, cache: null };
  (function () {
    var r = TA.rng(77);
    for (var i = 0; i < 90; i++) BG.stars.push({ x: r() * W, y: r() * 470, s: r() < 0.12 ? 1.6 : 0.5 + r() * 0.9, p: r() * TAU, k: 0.6 + r() * 2 });
    for (var j = 0; j < 14; j++) BG.flies.push({ x: r() * W, y: 300 + r() * 260, p: r() * TAU, sp: 0.3 + r() * 0.6, c: r() < 0.5 ? COL.green : COL.cyan });
  })();
  function skyCanvas(th) {
    if (BG.theme === th && BG.cache) return BG.cache;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    var gr = x.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.55, th.sky[1]); gr.addColorStop(1, th.sky[2]);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // far hills
    x.fillStyle = 'rgba(10,14,34,0.85)';
    x.beginPath(); x.moveTo(0, 520);
    for (var i = 0; i <= 20; i++) x.lineTo(i * 20, 512 - Math.sin(i * 0.7) * 16 - Math.sin(i * 1.9) * 8);
    x.lineTo(W, H); x.lineTo(0, H); x.closePath(); x.fill();
    x.fillStyle = 'rgba(6,9,22,0.95)';
    x.beginPath(); x.moveTo(0, 560);
    for (var k = 0; k <= 16; k++) x.lineTo(k * 25, 552 - Math.sin(k * 1.1 + 2) * 12);
    x.lineTo(W, H); x.lineTo(0, H); x.closePath(); x.fill();
    // grass tufts
    x.strokeStyle = 'rgba(163,230,53,0.18)'; x.lineWidth = 1.4;
    var rr = TA.rng(5);
    for (var gI = 0; gI < 70; gI++) {
      var gx = rr() * W, gy = GROUND - 4 + rr() * 8, hh = 6 + rr() * 12;
      x.beginPath(); x.moveTo(gx, gy); x.quadraticCurveTo(gx + (rr() - 0.5) * 6, gy - hh * 0.6, gx + (rr() - 0.5) * 8, gy - hh); x.stroke();
    }
    BG.theme = th; BG.cache = c;
    return c;
  }

  /* ---------- state ---------- */
  var S = null;
  function newRun(g) {
    S = {
      si: 0, night: 1, buds: 2, seeds: 0, seedsEarned: 0, totalWords: 0, blooms: 0, longest: '', secretsFound: 0,
      f: null, sel: [], drag: false, moved: false, pendingPop: false, kb: false,
      found: [], foundSet: {}, nScore: 0, nWords: 0, time: 0, timeMax: 0, carry: 0, met: false, metT: 0,
      phase: 'play', phaseT: 0, tip: null, tipQ: [], seen: {}, msg: null, msgT: 0, hint: null, chain: 0, lastWordT: -99,
      grow: 0, growShown: 0, leaves: [], pulse: {}, shake: 0, bubbleShake: 0, centrePulse: 0, ghost: null, ghostT: 0,
      finished: false, encore: false, cleared: 0, lastTick: -1, avoid: {}, banner: 1, btnFlash: {}, wordAnim: 0, lastFound: null, overSoon: 0
    };
    startNight(g, false);
  }
  function startNight(g, retry) {
    var f = makeFlower(S.si, g.rng, S.avoid);
    S.avoid[f.seed] = 1;
    S.f = f;
    S.sel = []; S.drag = false; S.moved = false; S.found = []; S.foundSet = {}; S.nScore = 0; S.nWords = 0;
    S.timeMax = f.def.time + (retry ? 0 : S.carry); S.time = S.timeMax; S.carry = 0;
    S.met = false; S.metT = 0; S.hint = null; S.secretDone = false; S.flashChip = null; S.chain = 0; S.lastWordT = -99; S.grow = 0; S.leaves = []; S.pulse = {};
    S.msg = null; S.msgT = 0;
    S.phase = 'play'; S.phaseT = 0; S.banner = 3.2; S.lastTick = -1; S.ghost = null; S.ghostT = 0; S.lastFound = null;
    if (S.si === FEATURE_AT.seed && !S.seen.seedGift) { S.seen.seedGift = 1; S.seeds = Math.min(SEED_MAX, S.seeds + 1); }
    var add = f.def.add;
    if (add && TIPS[add] && !S.seen[add]) { S.seen[add] = 1; S.tip = TIPS[add]; S.tipKind = add; S.phase = 'tip'; S.phaseT = 0; }
    g.stat('lvl', S.si >= STAGES.length ? 'E' + (S.si - STAGES.length + 1) : (S.si + 1) + '/' + FINAL);
    g.stat('buds', S.buds);
    g.stat('seeds', S.seeds);
  }

  /* ---------- geometry ---------- */
  function geom() {
    var np = S.f.petals.length;
    var R = np >= 7 ? 120 : np === 6 ? 114 : 110;
    var tr = np >= 7 ? 33 : np === 6 ? 36 : 38;
    var chord = 2 * R * Math.sin(Math.PI / np);
    return { np: np, R: R, tr: tr, cr: tr + 6, swipeR: Math.min(tr + 3, chord * 0.44), chord: chord };
  }
  function tilePos(i) {
    var G = geom();
    if (i < 0) return { x: FC.x, y: FC.y };
    var a = -Math.PI / 2 + i * TAU / G.np;
    return { x: FC.x + Math.cos(a) * G.R, y: FC.y + Math.sin(a) * G.R, a: a };
  }
  /* which tile is at a point: -1 is the centre, null is none */
  function tileAt(x, y, swipe) {
    var G = geom(), best = null, bd = 1e9;
    var dc = Math.hypot(x - FC.x, y - FC.y);
    if (dc < (swipe ? G.cr * 0.6 : G.cr + 8)) return -1;
    for (var i = 0; i < G.np; i++) {
      var p = tilePos(i), d = Math.hypot(x - p.x, y - p.y);
      if (d < bd) { bd = d; best = i; }
    }
    if (bd < (swipe ? G.swipeR : G.tr + 12)) return best;
    return null;
  }
  function letterOf(t) { return t < 0 ? S.f.centre : S.f.petals[t].ch; }
  function curWord() { return S.sel.map(letterOf).join(''); }
  var BTNS = ['shuffle', 'back', 'enter', 'seed', 'next'];
  function btnRect(id) {
    var i = BTNS.indexOf(id), bw = (W - 16 - 4 * 6) / 5;
    return { x: 8 + i * (bw + 6), y: BTN_Y, w: bw, h: BTN_H };
  }
  function btnAt(x, y) {
    for (var i = 0; i < BTNS.length; i++) { var b = btnRect(BTNS[i]); if (x >= b.x - 3 && x <= b.x + b.w + 3 && y >= b.y - 6 && y <= b.y + b.h + 8) return BTNS[i]; }
    return null;
  }
  function btnEnabled(id) {
    if (S.phase !== 'play') return false;
    if (id === 'back') return S.sel.length > 0;
    if (id === 'enter') return S.sel.length > 0;
    if (id === 'seed') return S.seeds > 0 && has(S.si, 'seed');
    if (id === 'next') return S.met;
    return true;
  }

  /* ---------- sounds ---------- */
  function sndTile(n) { TA.tone({ f: TA.note(Math.min(12, n), 392), d: 0.09, type: 'triangle', v: 0.16 }); }
  function sndWord(len, gold) {
    for (var i = 0; i < len; i++) TA.tone({ f: TA.note(i + 2, 523), d: 0.14, type: 'triangle', v: 0.12, at: i * 0.045 });
    TA.tone({ f: TA.note(len + 3, 523), d: 0.3, type: 'sine', v: 0.14, at: len * 0.045 });
    if (gold) TA.tone({ f: 1568, d: 0.25, type: 'sine', v: 0.08, at: 0.1 });
  }
  function sndBloom() {
    [0, 2, 4, 5, 7, 9, 12].forEach(function (s, i) { TA.tone({ f: TA.note(s, 392), d: 0.35, type: 'triangle', v: 0.13, at: i * 0.07 }); TA.tone({ f: TA.note(s, 784), d: 0.25, type: 'sine', v: 0.06, at: i * 0.07 + 0.03 }); });
  }

  /* ---------- playing ---------- */
  function say(text, color) { S.msg = { t: text, c: color || COL.white }; S.msgT = 1.6; }
  function addTile(g, t) {
    if (S.sel.indexOf(t) >= 0) return false;
    S.sel.push(t);
    S.pulse[t] = 1;
    sndTile(S.sel.length);
    var p = tilePos(t);
    g.fx.burst(p.x, p.y, t < 0 ? COL.pink : (S.f.petals[t].gold ? COL.gold : themeOf(S.si).ring), 5, 70, 2, 0.35);
    S.ghost = null;
    return true;
  }
  function clearSel() { S.sel = []; S.drag = false; S.moved = false; S.pendingPop = false; }
  function backspace(g) { if (S.sel.length) { S.sel.pop(); g.sfx('click'); } }
  function wordPoints(w, sel) {
    var p = pts(w.length), gold = false;
    for (var i = 0; i < sel.length; i++) if (sel[i] >= 0 && S.f.petals[sel[i]].gold) gold = true;
    return { p: gold ? p * 2 : p, gold: gold };
  }
  function submit(g) {
    if (S.phase !== 'play') return;
    var sel = S.sel.slice(), w = curWord();
    S.drag = false; S.moved = false; S.pendingPop = false;
    if (!w.length) return;
    S.sel = [];
    if (w.length < 3) { S.bubbleShake = 0.3; say('Three letters or more', COL.dim); g.sfx('miss'); S.lastBad = w; return; }
    if (sel.indexOf(-1) < 0) { S.bubbleShake = 0.35; S.centrePulse = 1; say('Use the centre letter ' + S.f.centre, COL.pink); g.sfx('miss'); S.lastBad = w; return; }
    if (S.foundSet[w]) { S.bubbleShake = 0.3; S.flashChip = w; S.flashChipT = 0.8; say('Already found', COL.dim); g.sfx('blip'); return; }
    if (!DICT[w]) { S.bubbleShake = 0.35; say('Not in the word list', COL.dim); g.sfx('miss'); S.lastBad = w; return; }
    found(g, w, sel);
  }
  function found(g, w, sel) {
    var f = S.f, wp = wordPoints(w, sel), gain = wp.p, extras = [];
    var all = w.length === f.petals.length + 1;
    var bloom = all && has(S.si, 'bloom');
    var secret = f.secret && w === f.secret && !S.secretDone;
    // moonbeam chain
    var chainGain = 0;
    if (has(S.si, 'chain')) {
      if (g.t - S.lastWordT <= CHAIN_WINDOW) S.chain++; else S.chain = 1;
      if (S.chain >= 2) { chainGain = Math.min(10, 2 * (S.chain - 1)); extras.push('chain ' + S.chain); }
    }
    S.lastWordT = g.t;
    if (bloom) { gain += BLOOM_BONUS; S.blooms++; }
    if (secret) { gain += SECRET_BONUS; S.secretDone = true; S.secretsFound++; S.time += SECRET_TIME; S.timeMax = Math.max(S.timeMax, S.time); }
    gain += chainGain;
    S.foundSet[w] = 1;
    S.found.push({ w: w, gold: wp.gold, bloom: bloom || all, secret: secret, t: 0 });
    S.lastFound = w;
    S.nWords++; S.totalWords++; S.nScore += gain;
    if (w.length > S.longest.length) S.longest = w;
    g.addScore(gain);
    // seeds: one for every 6 words and one for each full bloom
    if (has(S.si, 'seed')) {
      var earn = 0;
      if (S.totalWordsSeedCount == null) S.totalWordsSeedCount = 0;
      S.totalWordsSeedCount++;
      if (S.totalWordsSeedCount % 6 === 0) earn++;
      if (bloom) earn++;
      if (earn && S.seeds < SEED_MAX) { S.seeds = Math.min(SEED_MAX, S.seeds + earn); S.seedAnim = 1; extras.push('+seed'); g.stat('seeds', S.seeds); }
    }
    // juice
    var last = tilePos(sel[sel.length - 1]);
    sel.forEach(function (t, i) { var p = tilePos(t); g.fx.burst(p.x, p.y, t < 0 ? COL.pink : f.petals[t].gold ? COL.gold : themeOf(S.si).petal[i % 2], 6, 120, 2.4, 0.5); });
    g.fx.text(W / 2, WORD_Y - 30, '+' + gain + (extras.length ? '  ' + extras.join(' · ') : ''), wp.gold ? COL.gold : COL.white, 20);
    S.wordAnim = 1;
    S.leaves.push({ t: 0, side: S.leaves.length % 2 ? 1 : -1 });
    if (bloom) {
      g.fx.flash(COL.pink, 0.25); g.fx.shake(6, 0.35); g.fx.ring(FC.x, FC.y, COL.gold, 190, 0.7); g.fx.ring(FC.x, FC.y, COL.pink, 140, 0.5);
      g.fx.burst(FC.x, FC.y, COL.gold, 40, 320, 3.4, 0.9); g.fx.text(W / 2, FC.y - 150, 'FULL BLOOM +' + BLOOM_BONUS, COL.gold, 26);
      sndBloom(); g.buzz(30);
    } else if (all) {
      g.fx.ring(FC.x, FC.y, COL.gold, 170, 0.6); g.fx.burst(FC.x, FC.y, COL.gold, 26, 260, 3, 0.8); sndBloom();
    } else {
      sndWord(w.length, wp.gold);
      g.fx.ring(FC.x, FC.y, themeOf(S.si).ring, 60 + w.length * 12, 0.45);
      if (w.length >= 5) g.fx.shake(2.5, 0.15);
    }
    if (secret) { g.fx.text(W / 2, FC.y - 120, 'SECRET WORD +' + SECRET_BONUS + ' +' + SECRET_TIME + 's', COL.green, 22); g.fx.burst(W / 2, FOUND_Y + 80, COL.green, 30, 240, 3, 0.8); g.sfx('power'); }
    if (S.hint && S.hint.w === w) S.hint = null;
    // goal
    var wasMet = S.met;
    S.met = goalMet();
    if (S.met && !wasMet) {
      S.metT = 0; g.sfx('win'); g.fx.flash(COL.gold, 0.18); g.fx.burst(FC.x, FC.y, COL.gold, 30, 280, 3, 0.9);
      say(S.si === FINAL - 1 ? 'The Grand Bloom is open!' : 'Goal reached! Next night, or keep going', COL.gold);
    }
    // the turning petal gets its next letter
    f.petals.forEach(function (p) {
      if (!p.swap) return;
      p.ai = (p.ai + 1) % p.alts.length; p.ch = p.alts[p.ai]; p.flip = 1;
    });
    if (S.hint && !validNow(S.hint.w)) S.hint = null;
  }
  function validNow(w) {
    var m = letterMask(S.f), wm = maskOf(w);
    return (wm & ~m) === 0 && (wm & S.f.cbit);
  }
  function goalMet() {
    var gl = S.f.goal;
    return gl.words ? S.nWords >= gl.words : S.nScore >= gl.score;
  }
  function goalText() {
    var gl = S.f.goal;
    if (gl.words) return 'Find ' + gl.words + ' words';
    return 'Score ' + gl.score + ' tonight';
  }
  function progress() {
    var gl = S.f.goal;
    return gl.words ? S.nWords / gl.words : S.nScore / gl.score;
  }
  function shuffle(g) {
    if (S.phase !== 'play') return;
    var keepSel = S.sel.length ? S.sel.map(function (t) { return t; }) : null;
    var r = Math.random, ps = S.f.petals, idx = ps.map(function (p, i) { return i; });
    var order;
    do { order = shuffleArr(idx.slice(), r); } while (ps.length > 1 && order.every(function (v, i) { return v === i; }));
    S.f.petals = order.map(function (i) { return ps[i]; });
    S.f.petals.forEach(function (p) { p.flip = 0.6; });
    clearSel();
    g.sfx('whoosh');
    for (var i = 0; i < S.f.petals.length; i++) { var p = tilePos(i); g.fx.burst(p.x, p.y, themeOf(S.si).ring, 3, 60, 1.6, 0.3); }
  }
  function useSeed(g) {
    if (S.phase !== 'play' || !has(S.si, 'seed')) return;
    if (S.seeds <= 0) { say('No hint seeds yet', COL.dim); g.sfx('miss'); return; }
    var pool = curPool(S.f).filter(function (e) { return !S.foundSet[e.w] && e.w !== S.f.secret; });
    if (!pool.length) { say('You found every word!', COL.gold); return; }
    var common = pool.filter(function (e) { return e.c; });
    var list = common.length ? common : pool;
    // a good long word, but not the full bloom itself unless nothing else is left
    list.sort(function (a, b) { return b.w.length - a.w.length || (a.w < b.w ? -1 : 1); });
    var nb = list.filter(function (e) { return e.w.length <= S.f.petals.length; });
    if (nb.length) list = nb;
    var top = list.slice(0, Math.max(1, Math.ceil(list.length / 3)));
    var pick = top[Math.floor(Math.random() * top.length)];
    S.seeds--; g.stat('seeds', S.seeds);
    var w = pick.w, shown = w.split('').map(function (ch, i) { return i === 0 || i === w.length - 1 || (w.length >= 6 && i === 2) ? ch : '_'; });
    S.hint = { w: w, shown: shown.join(' '), t: 0 };
    g.sfx('spring'); g.fx.burst(btnRect('seed').x + 36, BTN_Y + 20, COL.green, 16, 160, 2.5, 0.6);
  }
  function nextNight(g) {
    if (S.phase !== 'play' || !S.met) return;
    endNight(g, true);
  }
  function endNight(g, early) {
    var success = S.met;
    S.phase = 'result'; S.phaseT = 0;
    clearSel();
    var left = Math.max(0, Math.floor(S.time));
    S.result = { success: success, words: S.nWords, score: S.nScore, early: early, carry: success ? Math.min(CARRY_MAX, Math.floor(left / 2)) : 0, missed: null, final: success && S.si === FINAL - 1 && !S.finished };
    if (success) {
      S.carry = S.result.carry; S.cleared++;
      g.sfx('power');
      g.fx.burst(FC.x, FC.y, COL.gold, 34, 300, 3, 1);
      if (S.result.final) { g.fx.flash(COL.gold, 0.4); g.fx.shake(8, 0.5); sndBloom(); }
    } else {
      var pool = curPool(S.f).filter(function (e) { return !S.foundSet[e.w] && e.c; }).sort(function (a, b) { return b.w.length - a.w.length; });
      S.result.missed = pool.slice(0, 3).map(function (e) { return e.w; });
      S.result.bloomWord = S.f.seed;
      g.sfx('hurt'); g.fx.shake(5, 0.3);
      if (S.buds <= 0 || S.f.def.encore) { S.result.out = true; }
    }
  }
  function continueOn(g) {
    if (S.phase !== 'result' || S.phaseT < 0.45) return;
    var R = S.result;
    if (!R.success) {
      if (R.out) { finishRun(g, false); return; }
      S.buds--; startNight(g, true); return;
    }
    if (R.final) { S.phase = 'ending'; S.phaseT = 0; S.finished = true; g.sfx('win'); return; }
    S.si++; S.night++;
    startNight(g, false);
  }
  function encore(g) { if (S.phase !== 'ending' || S.phaseT < 0.6) return; S.encore = true; S.si++; S.night++; startNight(g, false); }
  function finishRun(g, won) {
    if (S.overSoon) return;
    S.phase = 'over'; S.overSoon = 1;
    var bonus = S.seeds * SEED_BONUS;
    if (bonus > 0) { g.addScore(bonus); g.fx.text(W / 2, 330, '+' + bonus + ' for ' + S.seeds + ' kept seed' + (S.seeds > 1 ? 's' : ''), COL.green, 22); g.sfx('coin', 4); }
    var enc = Math.max(0, S.cleared - FINAL);
    var stats = [['Nights', S.cleared], ['Words', S.totalWords], ['Full blooms', S.blooms]];
    if (S.longest) stats.push(['Longest', S.longest]);
    var msg;
    if (S.finished) msg = enc ? 'You grew the Grand Bloom and ' + enc + ' encore bloom' + (enc === 1 ? '' : 's') + '.' : 'You grew the Grand Bloom!';
    else msg = 'Dawn came on night ' + (S.si + 1) + ' of ' + FINAL + '. Go again?';
    if (bonus > 0) msg += ' Seeds kept: +' + bonus + '.';
    g.over({ title: S.finished ? 'Garden in bloom' : 'Dawn', message: msg, stats: stats, delay: bonus > 0 ? 1300 : 800 });
  }

  /* ---------- update ---------- */
  function update(g, dt) {
    BG.t += dt;
    S.phaseT += dt;
    if (S.msgT > 0) S.msgT -= dt;
    if (S.banner > 0 && S.phase === 'play') S.banner -= dt;
    if (S.bubbleShake > 0) S.bubbleShake -= dt;
    if (S.centrePulse > 0) S.centrePulse -= dt * 1.5;
    if (S.flashChipT > 0) S.flashChipT -= dt;
    if (S.wordAnim > 0) S.wordAnim -= dt * 2;
    if (S.seedAnim > 0) S.seedAnim -= dt * 1.5;
    for (var k in S.pulse) { S.pulse[k] -= dt * 4; if (S.pulse[k] <= 0) delete S.pulse[k]; }
    S.f.petals.forEach(function (p) { if (p.flip > 0) p.flip = Math.max(0, p.flip - dt * 2.5); });
    S.leaves.forEach(function (l) { l.t = Math.min(1, l.t + dt * 2.5); });
    S.found.forEach(function (c) { c.t = Math.min(1, c.t + dt * 3); });
    var target = C(progress(), 0, 1);
    S.grow += (target - S.grow) * Math.min(1, dt * 3);
    if (S.met) S.metT += dt;
    if (S.phase === 'tip') {
      if (S.phaseT > 7) dismissTip();
      return;
    }
    if (S.phase !== 'play') return;
    S.time -= dt;
    var left = Math.ceil(S.time);
    if (S.time < 10 && left !== S.lastTick && S.time > 0) { S.lastTick = left; TA.tone({ f: left <= 3 ? 1320 : 990, d: 0.04, type: 'square', v: 0.06 }); }
    if (S.time <= 0) { S.time = 0; endNight(g, false); return; }
    // the first night: show a real word's path if nothing has been found for a while
    if (S.si === 0 && S.nWords === 0 && S.night === 1) {
      S.ghostT += dt;
      if (!S.ghost && S.ghostT > 7 && !S.sel.length) S.ghost = ghostPath();
    }
  }
  function ghostPath() {
    var pool = curPool(S.f).filter(function (e) { return e.c && e.w.length === 3; });
    if (!pool.length) pool = curPool(S.f).filter(function (e) { return e.w.length <= 4; });
    if (!pool.length) return null;
    var w = pool[Math.floor(Math.random() * pool.length)].w, used = {}, path = [];
    for (var i = 0; i < w.length; i++) {
      var ch = w[i], t = null;
      if (ch === S.f.centre && !used[-1]) t = -1;
      else for (var j = 0; j < S.f.petals.length; j++) if (!used[j] && S.f.petals[j].ch === ch) { t = j; break; }
      if (t === null) return null;
      used[t] = 1; path.push(t);
    }
    return { w: w, path: path, t: 0 };
  }
  function dismissTip() { if (S.phase === 'tip') { S.phase = 'play'; S.phaseT = 0; S.tip = null; S.banner = 2.6; } }
  function idle(g, dt) { BG.t += dt; if (S) { S.phaseT += dt; S.f.petals.forEach(function (p) { if (p.flip > 0) p.flip = Math.max(0, p.flip - dt * 2.5); }); } }

  /* ---------- input ---------- */
  function down(g, p, e) {
    if (S.phase === 'tip') { dismissTip(); g.sfx('click'); return; }
    if (S.phase === 'result') { continueOn(g); return; }
    if (S.phase === 'ending') { var id = endBtnAt(p.x, p.y); if (id === 'encore') encore(g); else if (id === 'finish') finishRun(g, true); return; }
    if (S.phase !== 'play') return;
    S.kb = false;
    var b = btnAt(p.x, p.y);
    if (b) { pressBtn(g, b); return; }
    // the word bubble submits a tapped word
    if (S.sel.length && Math.abs(p.y - WORD_Y) < 26 && Math.abs(p.x - W / 2) < 150) { submit(g); return; }
    var t = tileAt(p.x, p.y, false);
    if (t === null) { if (S.sel.length) { clearSel(); g.sfx('click'); } return; }
    S.drag = true; S.moved = false; S.pendingPop = false;
    var at = S.sel.indexOf(t);
    if (at < 0) addTile(g, t);
    else if (at === S.sel.length - 1) S.pendingPop = true;
    else { S.sel = S.sel.slice(0, at + 1); g.sfx('click'); }
  }
  function move(g, p) {
    if (!S.drag || S.phase !== 'play') return;
    var t = tileAt(p.x, p.y, true);
    if (t === null) return;
    var last = S.sel[S.sel.length - 1];
    if (t === last) return;
    if (S.sel.length >= 2 && t === S.sel[S.sel.length - 2]) { S.sel.pop(); S.moved = true; S.pendingPop = false; g.sfx('click'); return; }
    if (S.sel.indexOf(t) < 0) { addTile(g, t); S.moved = true; S.pendingPop = false; }
  }
  function up(g) {
    if (!S.drag) return;
    S.drag = false;
    if (S.phase !== 'play') return;
    if (S.moved) { submit(g); return; }
    if (S.pendingPop) { S.sel.pop(); S.pendingPop = false; g.sfx('click'); }
  }
  function pressBtn(g, b) {
    S.btnFlash[b] = 0.25;
    if (b === 'shuffle') shuffle(g);
    else if (b === 'back') { if (S.sel.length) backspace(g); }
    else if (b === 'enter') { if (S.sel.length) submit(g); }
    else if (b === 'seed') { if (has(S.si, 'seed')) useSeed(g); else { say('Hint seeds come on night ' + (FEATURE_AT.seed + 1), COL.dim); g.sfx('miss'); } }
    else if (b === 'next') { if (S.met) nextNight(g); else { say('Reach the goal first: ' + goalText(), COL.dim); g.sfx('miss'); } }
  }
  function key(g, code) {
    if (S.phase === 'tip') { dismissTip(); return; }
    if (S.phase === 'result') { if (code === 'Space' || code === 'Enter') continueOn(g); return; }
    if (S.phase === 'ending') { if (code === 'Space' || code === 'Enter') encore(g); else if (code === 'Digit2' || code === 'KeyF') finishRun(g, true); return; }
    if (S.phase !== 'play') return;
    S.kb = true;
    if (code === 'Backspace' || code === 'Delete') { backspace(g); return; }
    if (code === 'Enter' || code === 'NumpadEnter') { if (S.sel.length) submit(g); else if (S.met) nextNight(g); return; }
    if (code === 'Space') { shuffle(g); return; }
    if (code === 'Digit1' || code === 'Slash') { pressBtn(g, 'seed'); return; }
    if (code === 'Digit2') { pressBtn(g, 'next'); return; }
    if (code === 'Escape') return;
    var m = /^Key([A-Z])$/.exec(code);
    if (!m) return;
    var ch = m[1], t = null;
    if (S.f.centre === ch && S.sel.indexOf(-1) < 0) t = -1;
    else for (var i = 0; i < S.f.petals.length; i++) if (S.f.petals[i].ch === ch && S.sel.indexOf(i) < 0) { t = i; break; }
    if (t === null) { S.bubbleShake = 0.25; g.sfx('miss'); say(letterUsed(ch) ? ch + ' is already in the word' : 'No ' + ch + ' in this flower', COL.dim); return; }
    addTile(g, t);
  }
  function letterUsed(ch) { if (S.f.centre === ch) return true; return S.f.petals.some(function (p) { return p.ch === ch; }); }
  function endBtns() { return { encore: { x: 60, y: 452, w: 280, h: 52 }, finish: { x: 100, y: 514, w: 200, h: 42 } }; }
  function endBtnAt(x, y) { var B = endBtns(); for (var k in B) { var b = B[k]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return k; } return null; }

  /* P is a letter here, so during a run it types P (Esc still pauses), and a P typed just as a night ends does not pause. Runs before the kit's own key handler. */
  window.addEventListener('keydown', function (e) {
    if ((e.code || e.key) !== 'KeyP' || !S || S.phase === 'over') return;
    var g = TA.current;
    if (!g || g.state() !== 'play') return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!g.begun) return; // before the first touch a P neither pauses nor types
    if (!e.repeat) key(g, 'KeyP');
  }, true);

  /* ---------- drawing ---------- */
  function glowDot(ctx, x, y, r, color, a) { TA.glow(ctx, x, y, r, color, a); }
  function drawSky(g, ctx) {
    var th = themeOf(S.si);
    ctx.drawImage(skyCanvas(th), 0, 0);
    // dawn creeps in as the night runs out
    var dawn = S.phase === 'play' || S.phase === 'result' ? C(1 - S.time / Math.max(1, S.timeMax), 0, 1) : 0;
    var late = C((dawn - 0.6) / 0.4, 0, 1);
    if (late > 0) {
      var gr = ctx.createLinearGradient(0, 260, 0, H);
      gr.addColorStop(0, 'rgba(244,114,182,0)'); gr.addColorStop(0.7, 'rgba(244,114,182,' + (0.16 * late) + ')'); gr.addColorStop(1, 'rgba(255,209,102,' + (0.3 * late) + ')');
      ctx.fillStyle = gr; ctx.fillRect(0, 260, W, H - 260);
    }
    // stars
    for (var i = 0; i < BG.stars.length; i++) {
      var s = BG.stars[i], tw = 0.45 + 0.55 * Math.sin(BG.t * s.k + s.p);
      ctx.globalAlpha = C(tw * (1 - late * 0.7), 0, 1);
      ctx.fillStyle = s.s > 1.2 ? '#fff3c4' : '#cfe0ff';
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    ctx.globalAlpha = 1;
    drawMoon(g, ctx, dawn);
  }
  function drawMoon(g, ctx, dawn) {
    // the moon crosses the sky as the night runs out
    var t = S.phase === 'play' || S.phase === 'result' || S.phase === 'tip' ? dawn : 0.02;
    var a = Math.PI * (1 - t), mx = W / 2 + Math.cos(a) * 168, my = 86 - Math.sin(a) * 58;
    var low = S.phase === 'play' && S.time < 10;
    TA.glow(ctx, mx, my, 44, low ? COL.pink : '#cfe0ff', 0.35);
    ctx.fillStyle = low ? '#ffd8ec' : '#eef3ff';
    ctx.beginPath(); ctx.arc(mx, my, 12, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(140,150,190,0.35)';
    ctx.beginPath(); ctx.arc(mx - 4, my - 3, 2.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + 4, my + 4, 1.8, 0, TAU); ctx.fill();
    // the moon's path, faint
    ctx.strokeStyle = 'rgba(207,224,255,0.08)'; ctx.lineWidth = 1; ctx.setLineDash([2, 6]);
    ctx.beginPath(); ctx.ellipse(W / 2, 86, 168, 58, 0, Math.PI, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  function drawFlies(ctx) {
    for (var i = 0; i < BG.flies.length; i++) {
      var f = BG.flies[i], x = (f.x + Math.sin(BG.t * f.sp + f.p) * 30 + W) % W, y = f.y + Math.cos(BG.t * f.sp * 1.3 + f.p) * 18;
      var a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(BG.t * 2.2 + f.p * 3));
      TA.glow(ctx, x, y, 9, f.c, a * 0.6);
      ctx.fillStyle = f.c; ctx.globalAlpha = a; ctx.fillRect(x - 1, y - 1, 2, 2); ctx.globalAlpha = 1;
    }
  }
  function drawStem(g, ctx) {
    var th = themeOf(S.si), sway = Math.sin(BG.t * 0.8) * 6;
    ctx.save();
    ctx.strokeStyle = 'rgba(163,230,53,0.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(FC.x - 4, GROUND + 4); ctx.bezierCurveTo(FC.x + 18 + sway, GROUND - 60, FC.x - 16 + sway, FC.y + 90, FC.x, FC.y + 20); ctx.stroke();
    ctx.strokeStyle = 'rgba(200,255,140,0.35)'; ctx.lineWidth = 2;
    ctx.stroke();
    // a leaf for every word tonight (up to ten)
    var n = Math.min(10, S.leaves.length);
    for (var i = 0; i < n; i++) {
      var L = S.leaves[i], k = TA.ease(L.t), yy = GROUND - 14 - i * 11, xx = FC.x + 6 + Math.sin(i * 1.3) * 4 + sway * (1 - (GROUND - yy) / 200), side = L.side;
      var len = (16 + (i % 3) * 4) * k;
      ctx.fillStyle = i % 2 ? 'rgba(163,230,53,0.75)' : 'rgba(120,200,60,0.8)';
      ctx.beginPath(); ctx.moveTo(xx, yy);
      ctx.quadraticCurveTo(xx + side * len * 0.6, yy - len * 0.7, xx + side * len * 1.3, yy - len * 0.25);
      ctx.quadraticCurveTo(xx + side * len * 0.7, yy + len * 0.15, xx, yy); ctx.fill();
    }
    ctx.restore();
    void th;
  }
  function petalPath(ctx, x, y, ang, len, wid) {
    // a petal from (x,y) pointing outward along ang
    var ca = Math.cos(ang), sa = Math.sin(ang), px = -sa, py = ca;
    var tipX = x + ca * len, tipY = y + sa * len;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + ca * len * 0.3 + px * wid, y + sa * len * 0.3 + py * wid, tipX + px * wid * 0.55 - ca * len * 0.1, tipY + py * wid * 0.55 - sa * len * 0.1, tipX, tipY);
    ctx.bezierCurveTo(tipX - px * wid * 0.55 - ca * len * 0.1, tipY - py * wid * 0.55 - sa * len * 0.1, x + ca * len * 0.3 - px * wid, y + sa * len * 0.3 - py * wid, x, y);
    ctx.closePath();
  }
  function drawBloom(g, ctx) {
    // the big soft flower behind the letters grows with tonight's progress
    var G = geom(), th = themeOf(S.si), k = 0.42 + 0.58 * TA.ease(S.grow), np = G.np, bloomOpen = S.met ? 1 : 0;
    var breath = 1 + Math.sin(BG.t * 1.6) * 0.015 + bloomOpen * Math.sin(S.metT * 3) * 0.02;
    TA.glow(ctx, FC.x, FC.y, (G.R + 60) * k, th.petal[0], 0.22 + 0.2 * S.grow);
    ctx.save();
    for (var layer = 0; layer < 2; layer++) {
      for (var i = 0; i < np; i++) {
        var a = -Math.PI / 2 + (i + (layer ? 0.5 : 0)) * TAU / np + Math.sin(BG.t * 0.5 + i) * 0.02;
        var len = (G.R + G.tr * (layer ? 0.6 : 1.5)) * k * breath, wid = (G.chord * (layer ? 0.32 : 0.42)) * (0.7 + 0.3 * k);
        var gr = ctx.createLinearGradient(FC.x, FC.y, FC.x + Math.cos(a) * len, FC.y + Math.sin(a) * len);
        gr.addColorStop(0, layer ? 'rgba(255,255,255,0.05)' : hexA(th.petal[0], 0.12));
        gr.addColorStop(0.6, hexA(th.petal[layer ? 1 : 0], layer ? 0.16 : 0.22 + 0.12 * S.grow));
        gr.addColorStop(1, hexA(th.petal[1], 0.04));
        ctx.fillStyle = gr;
        petalPath(ctx, FC.x, FC.y, a, len, wid); ctx.fill();
        ctx.strokeStyle = hexA(th.petal[layer ? 1 : 0], 0.22 + 0.25 * S.grow); ctx.lineWidth = 1.2; ctx.stroke();
      }
    }
    ctx.restore();
    if (S.met) {
      // sparkles around an open flower
      for (var s = 0; s < 10; s++) {
        var aa = BG.t * 0.4 + s * TAU / 10, rr = G.R + 50 + Math.sin(BG.t * 2 + s) * 8;
        var sx = FC.x + Math.cos(aa) * rr, sy = FC.y + Math.sin(aa) * rr;
        TA.glow(ctx, sx, sy, 10, COL.gold, 0.5); ctx.fillStyle = '#fff3c4'; ctx.fillRect(sx - 1, sy - 1, 2, 2);
      }
    }
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function drawPath(g, ctx) {
    if (!S.sel.length) return;
    var th = themeOf(S.si);
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (var pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass ? 'rgba(255,255,255,0.85)' : hexA(th.ring, 0.45);
      ctx.lineWidth = pass ? 3 : 12;
      ctx.beginPath();
      S.sel.forEach(function (t, i) { var p = tilePos(t); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
      if (S.drag && S.moved !== null && g.ptr.down) ctx.lineTo(g.ptr.x, g.ptr.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  function drawGhost(g, ctx) {
    var gh = S.ghost;
    if (!gh || S.sel.length) return;
    gh.t += 1 / 60;
    var cycle = 2.4, tt = (gh.t % cycle) / cycle, n = gh.path.length;
    var pos = tt * (n - 1 + 0.6), i0 = Math.min(n - 1, Math.floor(pos)), fr = Math.min(1, pos - i0);
    var a = tilePos(gh.path[i0]), b = tilePos(gh.path[Math.min(n - 1, i0 + 1)]);
    var x = a.x + (b.x - a.x) * fr, y = a.y + (b.y - a.y) * fr;
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.setLineDash([2, 10]);
    ctx.beginPath(); gh.path.forEach(function (t, i) { var p = tilePos(t); if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke();
    ctx.setLineDash([]);
    TA.glow(ctx, x, y, 26, '#ffffff', 0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function drawTiles(g, ctx) {
    var G = geom(), th = themeOf(S.si);
    var hintSet = {};
    if (S.hint) S.hint.w.split('').forEach(function (ch) { hintSet[ch] = 1; });
    for (var i = 0; i < G.np; i++) {
      var p = tilePos(i), pt = S.f.petals[i], on = S.sel.indexOf(i) >= 0, pu = S.pulse[i] || 0;
      var sc = 1 + pu * 0.12 + (on ? 0.06 : 0), flip = pt.flip, sx = Math.cos(flip * Math.PI);
      var stroke = pt.gold ? COL.gold : pt.swap ? COL.pink : th.ring;
      ctx.save(); ctx.translate(p.x, p.y);
      TA.glow(ctx, 0, 0, G.tr * 1.9, stroke, on ? 0.55 : 0.18 + (hintSet[pt.ch] ? 0.15 * (0.5 + 0.5 * Math.sin(BG.t * 5)) : 0));
      ctx.scale(sc * Math.max(0.15, Math.abs(sx)), sc);
      // petal-shaped letter tile, pointing out from the centre
      ctx.save(); ctx.rotate(p.a + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, G.tr * 1.08);
      ctx.bezierCurveTo(G.tr * 1.05, G.tr * 0.75, G.tr * 0.95, -G.tr * 0.7, 0, -G.tr * 1.12);
      ctx.bezierCurveTo(-G.tr * 0.95, -G.tr * 0.7, -G.tr * 1.05, G.tr * 0.75, 0, G.tr * 1.08);
      ctx.closePath();
      var gr = ctx.createRadialGradient(0, -G.tr * 0.2, 2, 0, 0, G.tr * 1.2);
      if (on) { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, hexA(stroke, 0.95)); gr.addColorStop(1, hexA(stroke, 0.6)); }
      else { gr.addColorStop(0, pt.gold ? 'rgba(90,70,20,0.95)' : 'rgba(30,36,72,0.95)'); gr.addColorStop(1, 'rgba(12,14,32,0.95)'); }
      ctx.fillStyle = gr; ctx.fill();
      ctx.lineWidth = on ? 3 : 2.2; ctx.strokeStyle = on ? '#ffffff' : stroke; ctx.stroke();
      // a vein line
      ctx.strokeStyle = on ? 'rgba(255,255,255,0.5)' : hexA(stroke, 0.25); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, G.tr * 0.95); ctx.lineTo(0, G.tr * 0.55); ctx.stroke();
      ctx.restore();
      if (pt.swap) {
        ctx.save(); ctx.rotate(BG.t * 1.4); ctx.strokeStyle = 'rgba(244,114,182,0.8)'; ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
        ctx.beginPath(); ctx.arc(0, 0, G.tr + 7, 0, TAU); ctx.stroke(); ctx.restore();
      }
      if (sx > 0 || flip === 0) TA.text(ctx, pt.ch, 0, 1, Math.round(G.tr * 0.95), on ? '#0b0d1a' : pt.gold ? '#ffe7a6' : COL.white, 'center', '900');
      if (pt.gold && !on) TA.text(ctx, 'x2', G.tr * 0.62, -G.tr * 0.62, 10, COL.gold, 'center', '900');
      ctx.restore();
    }
    // the centre letter
    var on2 = S.sel.indexOf(-1) >= 0, pu2 = S.pulse[-1] || 0, cp = S.centrePulse > 0 ? S.centrePulse : 0;
    var cr = G.cr * (1 + pu2 * 0.1 + cp * 0.15 * Math.abs(Math.sin(BG.t * 12)));
    ctx.save(); ctx.translate(FC.x, FC.y);
    TA.glow(ctx, 0, 0, cr * 2.2, COL.pink, on2 ? 0.7 : 0.35);
    var cg = ctx.createRadialGradient(0, -cr * 0.3, 2, 0, 0, cr);
    if (on2) { cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.6, '#ffc1e0'); cg.addColorStop(1, COL.pink); }
    else { cg.addColorStop(0, '#5a2a63'); cg.addColorStop(1, '#25103a'); }
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, cr, 0, TAU); ctx.fill();
    ctx.strokeStyle = on2 ? '#ffffff' : COL.pink; ctx.lineWidth = 3; ctx.stroke();
    // pollen dots
    for (var d = 0; d < 12; d++) {
      var da = d * TAU / 12 + BG.t * 0.3;
      ctx.fillStyle = d % 2 ? 'rgba(255,209,102,0.9)' : 'rgba(255,255,255,0.7)';
      ctx.beginPath(); ctx.arc(Math.cos(da) * (cr - 6), Math.sin(da) * (cr - 6), 1.7, 0, TAU); ctx.fill();
    }
    TA.text(ctx, S.f.centre, 0, 1, Math.round(cr * 0.95), on2 ? '#2a0f2f' : '#ffe0f0', 'center', '900');
    ctx.restore();
  }
  function drawGoal(g, ctx) {
    var def = S.f.def, th = themeOf(S.si);
    var label = (def.encore ? 'ENCORE ' + def.encore : 'NIGHT ' + (S.si + 1) + ' OF ' + FINAL);
    var secs = Math.max(0, Math.ceil(S.time)), mm = Math.floor(secs / 60), ss = secs % 60;
    var clock = mm + ':' + (ss < 10 ? '0' : '') + ss;
    TA.text(ctx, label, 16, GOAL_Y, 12, th.ring, 'left', '900');
    ctx.font = '900 12px ' + FONT; var lw = ctx.measureText(label).width;
    TA.text(ctx, goalText(), 24 + lw, GOAL_Y, 13, COL.white, 'left', '800');
    var low = S.phase === 'play' && S.time < 10;
    TA.text(ctx, '☾ ' + clock, W - 16, GOAL_Y, 13, low ? (Math.sin(BG.t * 10) > 0 ? COL.pink : COL.white) : '#cfe0ff', 'right', '800');
    // progress bar
    var bx = 16, bw = W - 32, bh = 8, f = C(progress(), 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; TA.rrect(ctx, bx, BAR_Y - bh / 2, bw, bh, 4); ctx.fill();
    if (f > 0) {
      var fg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      if (S.met) { fg.addColorStop(0, '#ffb347'); fg.addColorStop(1, COL.gold); } else { fg.addColorStop(0, th.petal[0]); fg.addColorStop(1, th.petal[1]); }
      ctx.fillStyle = fg; TA.rrect(ctx, bx, BAR_Y - bh / 2, Math.max(bh, bw * f), bh, 4); ctx.fill();
    }
    if (S.met) TA.text(ctx, '✓', bx + bw - 2, BAR_Y - 12, 12, COL.gold, 'right', '900');
  }
  function drawFound(g, ctx) {
    // tonight's words as chips, newest first; the secret word's slot and the hint sit at the bottom
    var x0 = 14, x1 = W - 14, y = FOUND_Y, rowH = 25, rows = 3, chips = [];
    var extra = [];
    if (S.f.secret && has(S.si, 'secret')) extra.push('secret');
    if (S.hint) extra.push('hint');
    if (!extra.length) rows = 3;
    ctx.font = '800 13px ' + FONT;
    var list = S.found.slice().reverse(), x = x0, row = 0, shownN = 0;
    for (var i = 0; i < list.length; i++) {
      var c = list[i], w = ctx.measureText(c.w).width + 18;
      if (x + w > x1) { row++; x = x0; }
      if (row >= rows - (extra.length ? 1 : 0)) break;
      chips.push({ c: c, x: x, y: y + row * rowH, w: w });
      x += w + 6; shownN++;
    }
    for (var j = 0; j < chips.length; j++) {
      var ch = chips[j], cc = ch.c, k = TA.ease(cc.t), col = cc.secret ? COL.green : cc.bloom ? COL.gold : cc.gold ? COL.gold : themeOf(S.si).ring;
      var fl = S.flashChip === cc.w && S.flashChipT > 0 ? 0.5 + 0.5 * Math.sin(S.flashChipT * 30) : 0;
      ctx.globalAlpha = k;
      ctx.fillStyle = cc.bloom ? 'rgba(255,209,102,0.2)' : 'rgba(18,22,48,0.85)'; TA.rrect(ctx, ch.x, ch.y, ch.w, 21, 10); ctx.fill();
      ctx.strokeStyle = fl ? '#ffffff' : hexA(col, 0.6); ctx.lineWidth = 1.2; ctx.stroke();
      TA.text(ctx, cc.w, ch.x + ch.w / 2, ch.y + 11, 13, cc.bloom ? COL.gold : '#e8ecff', 'center', '800');
      ctx.globalAlpha = 1;
    }
    var more = list.length - shownN;
    if (!list.length && S.phase === 'play' && S.si === 0 && S.night === 1) TA.text(ctx, 'Your words will grow here', W / 2, y + 22, 12, 'rgba(200,210,255,0.4)', 'center', '700');
    var ey = y + (rows - 1) * rowH + 11;
    var cx = x0;
    if (more > 0) { TA.text(ctx, '+' + more + ' more', x1, ey, 11, COL.dim, 'right', '800'); }
    extra.forEach(function (kind) {
      if (kind === 'secret') {
        var done = S.secretDone, sw = S.f.secret, shown = sw.split('').map(function (chh, ii) { return done || (ii === 0 && S.time < S.timeMax * 0.5) ? chh : '_'; }).join(' ');
        TA.text(ctx, 'SECRET', cx, ey, 10, COL.green, 'left', '900');
        TA.text(ctx, shown, cx + 50, ey, 14, done ? COL.green : '#d9ffb0', 'left', '900');
        ctx.font = '900 14px ' + FONT; cx += 60 + ctx.measureText(shown).width + 14;
      } else if (kind === 'hint') {
        TA.text(ctx, 'HINT', cx, ey, 10, COL.gold, 'left', '900');
        TA.text(ctx, S.hint.shown, cx + 36, ey, 14, '#ffe7a6', 'left', '900');
      }
    });
  }
  function drawWord(g, ctx) {
    var w = curWord(), shake = S.bubbleShake > 0 ? Math.sin(S.bubbleShake * 60) * 6 * S.bubbleShake / 0.35 : 0;
    var th = themeOf(S.si);
    if (!w.length) {
      if (S.msgT > 0 && S.msg) {
        ctx.globalAlpha = C(S.msgT / 0.4, 0, 1);
        TA.text(ctx, S.msg.t, W / 2 + shake, WORD_Y, 15, S.msg.c, 'center', '800');
        ctx.globalAlpha = 1;
      } else if (S.phase === 'play' && S.banner > 0 && S.nWords === 0) {
        ctx.globalAlpha = C(S.banner / 0.5, 0, 1);
        TA.text(ctx, S.si === 0 && S.night === 1 ? 'Swipe petals to spell a word' : S.f.def.name, W / 2, WORD_Y, 16, '#cfd8ff', 'center', '800');
        ctx.globalAlpha = 1;
      } else if (S.phase === 'play' && S.lastFound && S.wordAnim > 0) {
        ctx.globalAlpha = C(S.wordAnim, 0, 1);
        TA.text(ctx, S.lastFound, W / 2, WORD_Y - (1 - S.wordAnim) * 16, 24, COL.gold, 'center', '900');
        ctx.globalAlpha = 1;
      }
      return;
    }
    ctx.font = '900 28px ' + FONT;
    var tw = Math.max(60, ctx.measureText(w).width + 34), bx = W / 2 - tw / 2 + shake;
    ctx.fillStyle = 'rgba(10,12,30,0.9)'; TA.rrect(ctx, bx, WORD_Y - 22, tw, 44, 22); ctx.fill();
    ctx.strokeStyle = hexA(th.ring, 0.7); ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, w, W / 2 + shake, WORD_Y + 1, 28, COL.white, 'center', '900');
    if (!S.drag && S.sel.length) TA.text(ctx, S.kb ? 'Enter to try it' : 'tap here or ✓ to try it', W / 2, WORD_Y + 34, 11, COL.dim, 'center', '700');
  }
  function drawButtons(g, ctx) {
    var gr = ctx.createLinearGradient(0, BTN_Y - 10, 0, H);
    gr.addColorStop(0, 'rgba(8,10,18,0)'); gr.addColorStop(0.3, 'rgba(8,10,18,0.85)'); gr.addColorStop(1, 'rgba(8,10,18,0.98)');
    ctx.fillStyle = gr; ctx.fillRect(0, BTN_Y - 10, W, H - BTN_Y + 10);
    var labels = { shuffle: 'Shuffle', back: 'Undo', enter: 'Enter', seed: 'Seed', next: 'Next' };
    BTNS.forEach(function (id) {
      var b = btnRect(id), en = btnEnabled(id), fl = S.btnFlash[id] > 0 ? S.btnFlash[id] / 0.25 : 0;
      var col = id === 'next' ? COL.gold : id === 'seed' ? COL.green : id === 'enter' ? COL.cyan : '#b9c2ff';
      var hot = id === 'next' && S.met;
      ctx.globalAlpha = en ? 1 : 0.42;
      ctx.fillStyle = hot ? hexA(COL.gold, 0.22 + 0.1 * Math.sin(BG.t * 5)) : 'rgba(22,26,52,0.92)';
      TA.rrect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
      ctx.strokeStyle = fl ? '#ffffff' : hexA(col, en ? 0.75 : 0.35); ctx.lineWidth = hot ? 2.5 : 1.5; ctx.stroke();
      var cx = b.x + b.w / 2, cy = b.y + 17;
      icon(ctx, id, cx, cy, col);
      TA.text(ctx, labels[id] + (id === 'seed' ? ' ' + S.seeds : ''), cx, b.y + 36, 11, en ? '#e8ecff' : COL.dim, 'center', '800');
      ctx.globalAlpha = 1;
    });
    if (S.seedAnim > 0) { var sb = btnRect('seed'); g.fx && TA.glow(ctx, sb.x + sb.w / 2, sb.y + 20, 40 * S.seedAnim + 10, COL.green, 0.5 * S.seedAnim); }
    for (var k in S.btnFlash) { S.btnFlash[k] -= 1 / 60; if (S.btnFlash[k] <= 0) delete S.btnFlash[k]; }
  }
  function icon(ctx, id, x, y, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (id === 'shuffle') {
      ctx.beginPath(); ctx.arc(x, y, 7, -2.6, 1.6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 1, y + 7); ctx.lineTo(x - 3, y + 4); ctx.moveTo(x + 1, y + 7); ctx.lineTo(x - 2, y + 10); ctx.stroke();
    } else if (id === 'back') {
      ctx.beginPath(); ctx.moveTo(x - 9, y); ctx.lineTo(x - 4, y - 6); ctx.lineTo(x + 8, y - 6); ctx.lineTo(x + 8, y + 6); ctx.lineTo(x - 4, y + 6); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - 1, y - 3); ctx.lineTo(x + 5, y + 3); ctx.moveTo(x + 5, y - 3); ctx.lineTo(x - 1, y + 3); ctx.stroke();
    } else if (id === 'enter') {
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x - 2, y + 5); ctx.lineTo(x + 8, y - 6); ctx.stroke();
    } else if (id === 'seed') {
      ctx.beginPath(); ctx.ellipse(x, y + 1, 5, 7, 0.5, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + 2, y - 5); ctx.quadraticCurveTo(x + 6, y - 11, x + 10, y - 9); ctx.stroke();
    } else if (id === 'next') {
      ctx.beginPath(); ctx.arc(x - 2, y, 7, 0.5, TAU - 0.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 3, y - 4); ctx.lineTo(x + 9, y); ctx.lineTo(x + 3, y + 4); ctx.stroke();
    }
    ctx.restore();
  }
  function wrap(ctx, str, maxW, size, weight) {
    ctx.font = (weight || '700') + ' ' + size + 'px ' + FONT;
    var words = str.split(' '), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    return lines;
  }
  function drawTip(g, ctx) {
    if (S.phase !== 'tip' || !S.tip) return;
    var a = C(S.phaseT * 4, 0, 1), lines = wrap(ctx, S.tip.s, 300, 14, '700'), h = 68 + lines.length * 19, y = 140;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(6,8,16,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(14,16,38,0.96)'; TA.rrect(ctx, 22, y, W - 44, h, 16); ctx.fill();
    var col = S.tipKind === 'gold' ? COL.gold : S.tipKind === 'swap' ? COL.pink : S.tipKind === 'secret' || S.tipKind === 'seed' ? COL.green : S.tipKind === 'chain' ? COL.cyan : COL.gold;
    ctx.strokeStyle = hexA(col, 0.7); ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, S.tip.t, W / 2, y + 22, 14, col, 'center', '900');
    for (var i = 0; i < lines.length; i++) TA.text(ctx, lines[i], W / 2, y + 46 + i * 19, 14, '#e8ecff', 'center', '700');
    TA.text(ctx, 'Tap to start the night', W / 2, y + h - 14, 11, COL.dim, 'center', '800');
    // point at the new thing on the flower
    var target = null;
    if (S.tipKind === 'gold') S.f.petals.forEach(function (p, i) { if (p.gold) target = tilePos(i); });
    if (S.tipKind === 'swap') S.f.petals.forEach(function (p, i) { if (p.swap) target = tilePos(i); });
    if (S.tipKind === 'seed') { var sb = btnRect('seed'); target = { x: sb.x + sb.w / 2, y: sb.y + 20 }; }
    if (S.tipKind === 'secret') target = { x: 80, y: FOUND_Y + 61 };
    if (S.tipKind === 'bloom' || S.tipKind === 'grand') target = { x: FC.x, y: FC.y };
    if (target && S.tipKind !== 'secret') {
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash([4, 5]); ctx.lineDashOffset = -BG.t * 20;
      ctx.beginPath(); ctx.moveTo(W / 2, y + h); ctx.lineTo(target.x, target.y - 40); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(target.x, target.y, 44 + Math.sin(BG.t * 6) * 3, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
  function drawResult(g, ctx) {
    if (S.phase !== 'result') return;
    var R = S.result, a = C(S.phaseT * 3, 0, 1), y = 236, h = R.success ? 210 : 236;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(6,8,16,0.5)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(14,16,38,0.96)'; TA.rrect(ctx, 30, y, W - 60, h, 18); ctx.fill();
    ctx.strokeStyle = R.success ? hexA(COL.gold, 0.7) : hexA(COL.pink, 0.6); ctx.lineWidth = 2; ctx.stroke();
    if (R.success) {
      TA.text(ctx, R.final ? 'THE GRAND BLOOM!' : (S.f.def.encore ? 'ENCORE ' + S.f.def.encore : 'NIGHT ' + (S.si + 1)) + ' IN BLOOM', W / 2, y + 30, 18, COL.gold, 'center', '900');
      TA.text(ctx, R.words + ' words · ' + R.score + ' points tonight', W / 2, y + 62, 14, '#e8ecff', 'center', '800');
      var bl = S.found.some(function (c) { return c.bloom; });
      TA.text(ctx, bl ? 'Full Bloom found: ' + S.f.seed : 'Full Bloom was ' + S.f.seed, W / 2, y + 88, 13, bl ? COL.gold : COL.dim, 'center', '800');
      if (R.carry > 0) TA.text(ctx, '+' + R.carry + 's moonlight carried to the next night', W / 2, y + 114, 13, '#cfe0ff', 'center', '700');
      var nd = stageDef(S.si + 1);
      if (!R.final) TA.text(ctx, 'Next: ' + nd.name, W / 2, y + 144, 13, themeOf(S.si + 1).ring, 'center', '800');
      else TA.text(ctx, 'You grew the Grand Bloom.', W / 2, y + 144, 14, COL.pink, 'center', '800');
    } else {
      TA.text(ctx, 'DAWN CAME', W / 2, y + 30, 18, COL.pink, 'center', '900');
      TA.text(ctx, R.words + ' words · ' + R.score + ' of ' + (S.f.goal.score || S.f.goal.words + ' words'), W / 2, y + 60, 14, '#e8ecff', 'center', '800');
      if (R.missed && R.missed.length) {
        TA.text(ctx, 'Words still hiding:', W / 2, y + 90, 12, COL.dim, 'center', '700');
        TA.text(ctx, R.missed.join('  '), W / 2, y + 112, 15, '#cfe0ff', 'center', '900');
      }
      TA.text(ctx, 'Full Bloom: ' + R.bloomWord, W / 2, y + 140, 13, COL.gold, 'center', '800');
      TA.text(ctx, R.out ? (S.f.def.encore ? 'The encore ends here. Lovely garden!' : 'No buds left. The run ends here.') : 'A bud opens: try this night again (' + S.buds + ' left)', W / 2, y + 172, 13, R.out ? COL.pink : COL.green, 'center', '800');
    }
    if (S.phaseT > 0.45) TA.text(ctx, 'Tap to go on', W / 2, y + h - 20, 12, COL.dim, 'center', '800');
    ctx.restore();
  }
  function drawEnding(g, ctx) {
    if (S.phase !== 'ending') return;
    var a = C(S.phaseT * 2, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(6,8,16,0.86)'; ctx.fillRect(0, 0, W, H);
    // a ring of golden petals
    var k = TA.ease(C(S.phaseT, 0, 1));
    TA.glow(ctx, W / 2, 220, 150 * k + 10, COL.gold, 0.45);
    for (var i = 0; i < 16; i++) {
      var an = i * TAU / 16 + S.phaseT * 0.15;
      ctx.fillStyle = hexA(i % 2 ? COL.gold : COL.pink, 0.32);
      petalPath(ctx, W / 2, 220, an, 108 * k, 26); ctx.fill();
      ctx.strokeStyle = hexA(i % 2 ? COL.gold : COL.pink, 0.6); ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.fillStyle = '#ffd1e8'; ctx.beginPath(); ctx.arc(W / 2, 220, 22 * k, 0, TAU); ctx.fill();
    TA.text(ctx, 'THE GRAND BLOOM', W / 2, 360, 26, '#fff3c4', 'center', '900');
    TA.text(ctx, 'Your garden is in full flower.', W / 2, 390, 15, '#ffe0f0', 'center', '800');
    TA.text(ctx, 'Score ' + g.score, W / 2, 424, 17, COL.white, 'center', '900');
    var B = endBtns();
    ctx.fillStyle = hexA(COL.gold, 0.25 + 0.1 * Math.sin(BG.t * 4)); TA.rrect(ctx, B.encore.x, B.encore.y, B.encore.w, B.encore.h, 14); ctx.fill();
    ctx.strokeStyle = COL.gold; ctx.lineWidth = 2; ctx.stroke();
    TA.text(ctx, 'Grow encore blooms', W / 2, B.encore.y + 25, 16, '#fff3c4', 'center', '900');
    ctx.fillStyle = 'rgba(22,26,52,0.92)'; TA.rrect(ctx, B.finish.x, B.finish.y, B.finish.w, B.finish.h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(185,194,255,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
    TA.text(ctx, 'Finish here', W / 2, B.finish.y + 20, 14, '#e8ecff', 'center', '800');
    TA.text(ctx, 'Encore blooms get harder, one try each.', W / 2, 578, 12, COL.dim, 'center', '700');
    if (S.seeds) TA.text(ctx, 'Kept seeds add +' + (S.seeds * SEED_BONUS) + ' when the run ends.', W / 2, 598, 12, COL.green, 'center', '700');
    ctx.restore();
  }
  function draw(g, ctx) {
    if (!S) return;
    drawSky(g, ctx);
    drawFlies(ctx);
    drawStem(g, ctx);
    drawBloom(g, ctx);
    drawGhost(g, ctx);
    drawPath(g, ctx);
    drawTiles(g, ctx);
  }
  function drawTop(g, ctx) {
    if (!S) return;
    drawGoal(g, ctx);
    drawFound(g, ctx);
    drawWord(g, ctx);
    drawButtons(g, ctx);
    drawTip(g, ctx);
    drawResult(g, ctx);
    drawEnding(g, ctx);
  }

  /* ---------- wiring ---------- */
  if (/[?&]debug\b/.test(location.search)) window.__wordWheel = function () {
    return { S: S, DICT: DICT, LIST: LIST, POOLS: POOLS, STAGES: STAGES, FINAL: FINAL, stageDef: stageDef, makeFlower: makeFlower, poolFor: poolFor, maskOf: maskOf, curPool: curPool, letterMask: letterMask, tilePos: tilePos, geom: geom, btnRect: btnRect, endBtns: endBtns, WORD_Y: WORD_Y, FC: FC, pts: pts,
      jump: function (si) { S.si = si; S.night = si + 1; startNight(TA.current, false); } };
  };

  TA.run({
    slug: 'word-wheel', width: W, height: H, maxScale: 1.25,
    waitAt: 0.33,
    waitForInput: true,
    coach: 'Swipe across the petals to spell a word. Every word uses the centre letter.',
    modes: [
      { id: 'endless', label: 'Endless', hint: 'Eight nights to the Grand Bloom, then encore blooms that keep getting harder.' },
      { id: 'daily', label: "Today's run", hint: 'The same flowers for everyone today. Your best for today is kept.' }
    ],
    seedSalt: 83,
    setup: function (g) { newRun(g); },
    update: update,
    draw: draw,
    drawTop: drawTop,
    idle: idle,
    down: down,
    move: move,
    up: up,
    key: key
  });
})();
