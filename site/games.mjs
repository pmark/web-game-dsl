/**
 * The case studies, in the order the site shows them.
 *
 * Every directory under demos/ is published. One that is missing here still gets its
 * page, but nothing on the site leads to it. Each one here needs a lesson in
 * site/lessons/, which says what the game shows and how to make one like it.
 *
 * `picture` says how to reach a good moment for the game's picture:
 *   open     added to the address, such as `?autoplay` to let a bot play
 *   press    the button to press, unless the first one starts play
 *   seconds  how long to play before the picture, 4 if left out
 */
export const games = [
    {
        id: 'honey-hurry',
        about: 'Every flower turns out another bee. Steer the swarm, and bring one big load home before the rain washes it off.',
        picture: { open: '?autoplay', seconds: 9 },
    },
    {
        id: 'tinderbox',
        about: 'Pick any of seven powers, such as oil, embers, frost and a fox, and find out what they do together.',
        picture: { open: '?autoplay', seconds: 8 },
    },
    {
        id: 'pond',
        about: 'Algae spread, minnows eat algae, pike eat minnows. Keep all three alive with a pinch of food and a net.',
        picture: { open: '?autoplay', seconds: 7 },
    },
    {
        id: 'sheepdog',
        about: 'Get behind the sheep, squeeze them through the gate, and keep the wolves off the stragglers.',
        picture: { open: '?autoplay', seconds: 7 },
    },
    {
        id: 'sheepdog-3d',
        about: 'The rules, sounds, bots and buttons are the flat game’s. Only the pictures are new.',
        // The build has no graphics processor, so it has to ask for the 3D picture.
        picture: { open: '?autoplay&3d', seconds: 9 },
    },
    {
        id: 'star-tug',
        about: 'Flick a tug, tow drifting crates home in one long line, and keep the line clear of the saws.',
    },
    {
        id: 'map-sketch',
        about: 'Press Change the map to see it in letters. Change one, and the game changes with it.',
        picture: { press: 'text=Play', seconds: 1 },
    },
    {
        id: 'kitchen-sink',
        about: 'You are a sponge in a greasy sink. Pop the grease, wipe it up and pull the plug.',
        picture: { open: '?autoplay', seconds: 9 },
    },
];
