/**
 * Games that this site had once. Their addresses still answer, and lead to the arcade.
 *
 * `arcade` is the arcade's address, with a slash at its end. Leave it empty while the
 * arcade isn't open yet. The pages then say so, and lead nowhere else.
 */
export const arcade = '';

/** Each old address, and the game's address in the arcade. */
export const moved = {
    ...Object.fromEntries(
        [
            'beacon-3d',
            'brass-parade',
            'chain-reaction',
            'cinder-keep',
            'corner-coach',
            'courier',
            'crater-post',
            'ducks-in-a-row',
            'ember-rain',
            'ember-road',
            'far-orchard',
            'fathom',
            'featherdown',
            'freight-line',
            'hen-weather',
            'huddle',
            'lambs-away',
            'lantern-dragon',
            'moth-hour',
            'paint-tag',
            'peel',
            'pocket-comet',
            'polar-eddy',
            'ring-out',
            'rose-window',
            'star-tug',
            'undertow',
            'wrong-foot',
            'yeti-airlift',
        ].map((id) => [id, `${id}/`]),
    ),
    'beacon-campaign': 'beacon-escort/',
    'ghost-lure': 'ghost-traps/',
    'stunt-jet': 'stunt-jet-hoops/',
    'stunt-jet-rescue': 'stunt-jet/',
    // The two lists of games.
    arcade: 'retro/',
    retro: 'retro/',
    // Not in the arcade.
    'map-sketch': '',
    'three-loop-roguelite': '',
};
