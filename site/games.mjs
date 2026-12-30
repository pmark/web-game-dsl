/**
 * The case studies, in the order the site shows them.
 *
 * Every directory under demos/ is published. Each is here to show one thing that the
 * library is good at, which `shows` says. One that is missing here
 * still gets its page, but nothing on the site leads to it.
 *
 * `picture` says how to reach a good moment for the game's picture:
 *   open     added to the address, such as `?autoplay` to let a bot play
 *   press    the button to press, unless the first one starts play
 *   seconds  how long to play before the picture, 4 if left out
 */
export const games = [
    {
        id: 'honey-hurry',
        shows: 'A whole game in one short file of rules',
        about: 'Every flower turns out another bee. Steer the swarm, and bring one big load home before the rain washes it off.',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'tinderbox',
        shows: 'Powers that combine in ways nobody wrote down',
        about: 'Pick any of seven powers, such as oil, embers, frost and a fox, and find out what they do together.',
        picture: { open: '?autoplay', seconds: 8 },
    },
    {
        id: 'pond',
        shows: 'A world that runs itself',
        about: 'Algae spread, minnows eat algae, pike eat minnows. Keep all three alive with a pinch of food and a net.',
        picture: { open: '?autoplay', seconds: 7 },
    },
    {
        id: 'sheepdog',
        shows: 'Animals with minds of their own',
        about: 'Get behind the sheep, squeeze them through the gate, and keep the wolves off the stragglers.',
        picture: { open: '?autoplay', seconds: 7 },
    },
    {
        id: 'sheepdog-3d',
        shows: 'The same rules, drawn in 3D',
        about: 'The rules, sounds, bots and buttons are the flat game’s. Only the pictures are new.',
        // The build has no graphics processor, so it has to ask for the 3D picture.
        picture: { open: '?autoplay&3d', seconds: 9 },
    },
    {
        id: 'star-tug',
        shows: 'A whole game played with one gesture',
        about: 'Flick a tug, tow drifting crates home in one long line, and keep the line clear of the saws.',
    },
    {
        id: 'map-sketch',
        shows: 'A map typed as text, that anyone can change',
        about: 'Press Change the map to see it in letters. Change one, and the game changes with it.',
        picture: { press: 'text=Play', seconds: 1 },
    },
    {
        id: 'kitchen-sink',
        shows: 'Every option of the engine, working in one game',
        about: 'You are a sponge in a greasy sink. Pop the grease, wipe it up and pull the plug.',
        picture: { open: '?autoplay', seconds: 9 },
    },
];
