/**
 * What the site says about each game, in the order it shows them.
 *
 * Every directory under demos/ is published. One that is missing here goes last
 * with only its title, and one listed here is skipped until its directory exists.
 *
 * `inspiredBy` credits the retro game that a game honors, such as `the 1979 arcade
 * game Asteroids`. It puts the game on the retro games page instead of the page of all games.
 *
 * `featured` puts the game at the top of the page of all games, with a large picture.
 *
 * `picture` says how to reach a good moment for the game's picture:
 *   open     added to the address, such as `?autoplay` to let a bot play
 *   press    the button to press, unless the first one starts play
 *   seconds  how long to play before the picture, 4 if left out
 */
export const games = [
    {
        id: 'fathom',
        featured: true,
        about: 'Dive through ten floors dug from a single number. Take every pearl, and race the ghosts of the AI and of your own best run.',
        picture: { press: 'text=Watch the AI', seconds: 5 },
    },
    {
        id: 'honey-hurry',
        featured: true,
        about: 'Every flower turns out another bee. Steer the swarm around stones, bears and wasps, and bring one big load home before the rain. A hundred levels.',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'cinder-keep',
        about: 'A short roguelite. Clear five rooms, choose an upgrade after each and beat the boss.',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'peel',
        about: 'Pull the skin off an orange. A slow pull lifts a wide sheet, a hasty one tears, and the cracked spots split first.',
        picture: { open: '?autoplay&best', seconds: 20 },
    },
    {
        id: 'undertow',
        about: 'A toy with no goal. Drop wells, whirls and magnets into tens of thousands of drifting grains, and stir.',
        picture: { open: '?best', seconds: 20 },
    },
    {
        id: 'ember-road',
        about: 'Build four kinds of tower beside a road and hold it for ten waves. Oil, fire and frost change each other.',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'corner-coach',
        about: 'You don’t fight. Tell an agent how to, in your own words, and call one timeout when the plan falls apart.',
        picture: { open: '?autoplay', seconds: 12 },
    },
    {
        id: 'pond',
        about: 'A fish tank that runs itself into the ground. Keep algae, minnows and pike alive together for three minutes.',
        picture: { open: '?autoplay', seconds: 20 },
    },
    {
        id: 'sheepdog',
        about: 'Get behind twelve sheep, squeeze them through the gate and keep the wolves off the stragglers.',
        picture: { open: '?autoplay', seconds: 12 },
    },
    {
        id: 'paint-tag',
        about: 'Everyone chases you. Lead them to a paint can, step on it when the crowd is there, and splash them all onto your side.',
        picture: { open: '?autoplay', seconds: 14 },
    },
    {
        id: 'tinderbox',
        about: 'Pick any of seven powers, see how they combine and defeat 45 enemies in 90 seconds.',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'pocket-comet',
        about: 'Pull back, let go and knock every moon into a black hole, on four tables with sand, ice and giants. Sink several in one flick to score more.',
    },
    {
        id: 'star-tug',
        about: 'Flick a tug, tow drifting crates home in one long line, and keep the line clear of the saws.',
    },
    {
        id: 'ducks-in-a-row',
        about: 'Lead lost ducklings to the pond in one long row. Foxes sneak in to steal them, so quack, and the whole row quacks with you.',
        picture: { open: '?autoplay', seconds: 7 },
    },
    {
        id: 'huddle',
        about: 'Shovel shivering puffs together on a frozen pond. Each pair makes a bigger one, and big huddles thaw the ice. A hundred levels.',
    },
    {
        id: 'ring-out',
        about: 'Bump your rivals off the ice. Everybody slides, so knock one into the next.',
        picture: { open: '?autoplay', seconds: 4 },
    },
    {
        id: 'kitchen-sink',
        about: 'You are a sponge in a greasy sink. Pop the grease, wipe it up and pull the plug.',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'chain-reaction',
        about: 'You have one match. Wait for a crowd of drifting kegs, then set off one long chain, on a hundred levels.',
        picture: { open: '?autoplay', seconds: 1.4 },
    },
    {
        id: 'ghost-lure',
        about: "Ghosts can't resist your lantern. Lead them over the traps, which pull them into another dimension, and don't let one touch you.",
    },
    {
        id: 'beacon-campaign',
        about: 'Escort a lamp barge that never stops, down winding sea canyons. Break the wrecks ahead, and be back before the drifters are.',
        picture: { open: '?autoplay', seconds: 11 },
    },
    {
        id: 'beacon-3d',
        about: 'The same escort in 3D. The camera turns with the canyon, by the very rules of the flat game.',
        // The build has no graphics processor, so it has to ask for the 3D picture.
        picture: { open: '?autoplay&3d', seconds: 9 },
    },
    {
        id: 'stunt-jet',
        about: 'A toy jet for small hands. Take off from an airstrip, fly through hoops around an island, and land again.',
        // The build has no graphics processor, so it has to ask for the 3D picture.
        picture: { open: '?autoplay&3d', seconds: 26 },
    },
    {
        id: 'stunt-jet-rescue',
        about: 'Dive into the sea, leap out again, then hover to lift people out of the water and bring them home to a cheering village.',
        // The build has no graphics processor, so it has to ask for the 3D picture.
        picture: { open: '?autoplay&3d', seconds: 42 },
    },
    {
        id: 'three-loop-roguelite',
        about: 'Steer a salvage ship to both gold cores before the window closes.',
    },
    {
        id: 'map-sketch',
        about: 'A map drawn in letters. Change a letter and the game changes with it.',
        picture: { press: 'text=Play', seconds: 1 },
    },
    {
        id: 'courier',
        about: 'Watch the street, make a plan, then dash home in five seconds. The streets never run out, and a bot has crossed each one first.',
        picture: { open: '?autoplay', seconds: 24 },
    },
    {
        id: 'wrong-foot',
        about: 'The robots at this ball learn how you move and dance to where you will be next. Teach them a habit, then break it.',
        inspiredBy: 'the 1982 arcade game Robotron: 2084',
        picture: { open: '?autoplay', seconds: 1.6 },
    },
    {
        id: 'freight-line',
        about: 'A toy train winds down through an autumn garden. Hit a wagon and the line breaks in two, and its cargo spills.',
        inspiredBy: 'the 1981 arcade game Centipede',
        picture: { open: '?autoplay', seconds: 8 },
    },
    {
        id: 'brass-parade',
        about: 'A wind-up tin band marches down the toy shop shelves. Knock one loose and it can take others with it.',
        inspiredBy: 'the 1978 arcade game Space Invaders',
        picture: { open: '?autoplay', seconds: 5 },
    },
    {
        id: 'rose-window',
        about: 'Clear the old glass out of a round window with a ball of light. Red glass burns, frost shatters, and the rose bends every path.',
        inspiredBy: 'the 1976 arcade game Breakout',
        picture: { open: '?autoplay', seconds: 12 },
    },
    {
        id: 'moth-hour',
        about: 'Gather pollen in a moonlit hedge maze. Four spiders each hunt in their own way, but lamplight makes them helpless.',
        inspiredBy: 'the arcade games Pac-Man (1980) and Ms. Pac-Man (1982)',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'lantern-dragon',
        about: 'Grow a paper dragon out of lanterns that fight for it, don’t bite yourself, and lead the line through the moon gate.',
        inspiredBy:
            'the 1976 arcade game Blockade and the snake games after it',
        picture: { open: '?autoplay', seconds: 12 },
    },
    {
        id: 'polar-eddy',
        about: 'Sail an endless polar sea. Break the ice, rescue the seals, and let whirlpools do some of the work.',
        inspiredBy: 'the 1979 arcade game Asteroids',
        picture: { open: '?autoplay', seconds: 4 },
    },
    {
        id: 'crater-post',
        about: 'Tap to jump a mail buggy over craters and boulders. Every bomb the drones drop leaves another crater.',
        inspiredBy: 'the 1982 arcade game Moon Patrol',
        picture: { open: '?autoplay', seconds: 10 },
    },
    {
        id: 'lambs-away',
        about: 'Guard your flock from saucers on a little round world. Their beams lift lambs and bend your shots.',
        inspiredBy: 'the 1981 arcade game Defender',
        picture: { open: '?autoplay', seconds: 4 },
    },
    {
        id: 'yeti-airlift',
        about: "Fly stranded hikers home before the storm. The wind from your rotor drops the yetis' own snowballs on them.",
        inspiredBy: 'the 1982 game Choplifter',
        picture: { open: '?autoplay', seconds: 5 },
    },
    {
        id: 'far-orchard',
        about: 'Fly low over the hills, tow a line of fruit and be home before dark. Small moons bend everything that flies.',
        inspiredBy: 'the 1982 arcade game Gravitar',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'ember-rain',
        about: 'Tap the night sky to burst what falls on the town. Where fire meets frost, steam clears the air.',
        inspiredBy: 'the 1980 arcade game Missile Command',
        picture: { open: '?autoplay', seconds: 16 },
    },
    {
        id: 'hen-weather',
        about: 'Catch what the hens drop. Keep the nest warm and icy eggs turn to gold.',
        inspiredBy: 'the 1981 game Kaboom!',
        picture: { open: '?autoplay', seconds: 28 },
    },
    {
        id: 'featherdown',
        about: 'Bring a small lander down softly, on fuel that runs out. Little moons pull at you and vents push back.',
        inspiredBy: 'the 1979 arcade game Lunar Lander',
        picture: { open: '?autoplay', seconds: 15 },
    },
];
