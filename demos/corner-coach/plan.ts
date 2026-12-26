/**
 * What a coach decides, as plain data. A person types it in words, which
 * `readPlan` turns into this. A language model can write it as JSON, which
 * `checkPlan` checks.
 */

export const DISTANCES = ['close', 'medium', 'far'] as const;
export const PLACES = [
    'anywhere',
    'middle',
    'top',
    'bottom',
    'left',
    'right',
    'totems',
    'pillar',
    'pool',
    'brazier',
    'barrel',
] as const;
export const GOLD = ['build', 'upgrade', 'save'] as const;
export const PICKUPS = ['grab', 'safe', 'last', 'ignore'] as const;

export type Plan = Readonly<{
    /** How much room to keep between the agent and the nearest enemy. */
    distance: (typeof DISTANCES)[number];
    /** Where to fight. */
    place: (typeof PLACES)[number];
    /** What gold is for: more totems first, better ones first, or neither. */
    gold: (typeof GOLD)[number];
    /**
     * Whether to go for power-ups always, when no enemy is near, in the last
     * wave or never.
     */
    pickups: (typeof PICKUPS)[number];
    /** Keeps far away once it has this many hearts or fewer. 0 is never. */
    careful: number;
}>;

/** What the agent does when nobody coaches it. */
export const NO_PLAN: Plan = {
    distance: 'medium',
    place: 'anywhere',
    gold: 'save',
    pickups: 'safe',
    careful: 0,
};

type Rule = readonly [RegExp, Partial<Plan>];
const POWER_UPS =
    '(power[- ]?ups?|pick[- ]?ups?|charms?|stars?|bells?|items?|everything)';

/** One power-up by a name that could also mean the fire in the room. */
const CHARM = '(flames?|frost|ice)';
const LAST = '(boss|king|last|final|third|the end|wave (3|three))';

/** Later matches win, so what is more exact is lower down. */
const ORDERS: readonly Rule[] = [
    [
        /\b(careful|cautious|patient|(play it|stay|be|play) safe|defen[sc]\w*)\b/,
        { distance: 'far', careful: 6 },
    ],
    [
        /\b(aggressive|attack|rush|charge|brave|bold|get in|up close|in their face)\b/,
        { distance: 'close' },
    ],
    [
        /\b(stay|keep|hang|stand|fight|shoot|get)\w* (in |up |really |very |right )*(close|near) ?(to )?(them|enemies|the enemy|the king|$)/,
        { distance: 'close' },
    ],
    [
        /\b(far|away|(your|max|long|safe) (distance|range)|at range|backing|back (off|up)|retreat|kit(e|ing)|dodge)\b/,
        { distance: 'far' },
    ],
    [/\b(medium|middling|middle) (distance|range)\b/, { distance: 'medium' }],

    [/\b(top|north|upper)\b/, { place: 'top' }],
    [/\b(bottom|south|lower)\b/, { place: 'bottom' }],
    [/\b(left|west)\b/, { place: 'left' }],
    [/\b(right|east)\b/, { place: 'right' }],
    [/\b(cent(er|re)|middle)\b/, { place: 'middle' }],
    [
        /\b(roam|loops?|laps|keep moving|move around|all over|circling|circles?)\b/,
        { place: 'anywhere' },
    ],
    [/\b(pool|water)\b/, { place: 'pool' }],
    [/\b(braziers?|bonfires?|fires?|flames?)\b/, { place: 'brazier' }],
    [/\b(oil|barrels?)\b/, { place: 'barrel' }],
    [/\b(pillars?|columns?|cover|hide)\b/, { place: 'pillar' }],
    [
        /\b(near|by|beside|behind|around|next to|close to|stick to|guard|defend) (the |your |our |those )?(totems?|towers?)\b/,
        { place: 'totems' },
    ],

    [/\b(build|buy|totems?|spend)\b/, { gold: 'build' }],
    [
        /\b(upgrad(e|es|ing)|towers?|better totems?|stronger totems?)\b/,
        { gold: 'upgrade' },
    ],
    [
        /\b(before (you )?upgrad\w+|then (the )?upgrades?|more totems?|(two|three|all|every|both|lots)\b.*\b(totems?|pads?))\b/,
        { gold: 'build' },
    ],
    [
        /\b(save|keep|hoard|no) (up |your |the |our |any )*(gold|money)\b(?! (to|for) )|\bno (more |the |any )*totems?\b|\bspend nothing\b/,
        { gold: 'save' },
    ],

    [
        new RegExp(
            `\\b(grab|take|get|collect|pick up|go for|chase|every|all)\\b.*\\b${POWER_UPS}\\b|\\b${POWER_UPS}\\b.*\\bchase\\b|\\b(grab|take|collect|pick up|use) (the |that |every )?${CHARM}\\b`,
        ),
        { pickups: 'grab' },
    ],
    [
        new RegExp(
            `\\b${POWER_UPS}\\b.*\\b(when|if|only)\\b.*\\b(safe|clear|quiet|can)\\b`,
        ),
        { pickups: 'safe' },
    ],
    [
        new RegExp(
            `\\b(save|keep|hold)\\b.*\\b(${POWER_UPS}|${CHARM}|fire)\\b.*\\b(for|until|till)\\b.*\\b${LAST}\\b|\\bwait\\b.*\\b${LAST}\\b.*\\b(${POWER_UPS}|${CHARM})\\b`,
        ),
        { pickups: 'last' },
    ],
    [
        new RegExp(
            `\\b(ignore|skip|forget|leave|no) (the |any |about )*${POWER_UPS}\\b`,
        ),
        { pickups: 'ignore' },
    ],
];

/** What it means to be told not to. A place to avoid says nothing more. */
const NOT_TO: readonly Rule[] = [
    [
        /\b(close|near|hit|corner(ed)?|surrounded?|touch(ed)?|attack|rush|charge|boxed)\b(?! the (fires?|bonfires?|braziers?|pool|pillars?|totems?|middle|top|bottom))/,
        { distance: 'far' },
    ],
    [/\b(run|retreat|back (off|up|away))\b/, { distance: 'close', careful: 0 }],
    [/\b(build|buy|totems?|spend)\w*\b/, { gold: 'save' }],
    [
        /\b(upgrad\w+|save|saving|hoard|keep (the |your )?gold)\b/,
        { gold: 'build' },
    ],
    [new RegExp(`\\b${POWER_UPS}\\b`), { pickups: 'ignore' }],
];
const NEGATED =
    /\b(don'?t|do not|never|stop|avoid|not|no need to|without|out of|leave the (middle|top|bottom|left|right|cent(er|re)|pool|fire|pillars?))\b/;

const NUMBERS = 'zero one two three four five six seven eight nine ten'.split(
    ' ',
);
const RETREAT =
    '(back(ing)? (off|away|up)|retreat|run( away)?|pull back|get out|be careful|keep away|stay away)';
/** "back off at 4 hearts", or "under three hearts" on its own. */
const AT_HEARTS = new RegExp(
    `(\\b${RETREAT} )?((at|below|under|with|on|when|if|once|you|have|has|are|get|down|to|only|you're|it|falls?) )*\\b(\\d+|${NUMBERS.join(
        '|',
    )})( or (less|fewer))? (hearts?|health|hp|lives)( left)?`,
);
const WHEN_HURT = new RegExp(
    `(\\b${RETREAT} )?((when|if|once|you|you're|get|are|down|to|a) )*\\b(hurt|wounded|weak|low on \\w+|half (health|hearts|dead)|few hearts)\\b`,
);

/**
 * Takes out words that name a place but don't say to go there: where a pad is,
 * where the enemies come from, what to stay away from, `fire` as an order, the
 * flame that is a power-up, and `right` as in `right away`.
 */
const placeWords = (text: string) =>
    text
        .replace(
            /\bfrom (the )?(top|bottom|left|right|sides?)( (left|right))?\b/g,
            ' ',
        )
        .replace(/\b(away|far|back) from (the |your )?\w+/g, ' ')
        .replace(
            /\b(top|bottom|left|right|middle|low|lower|upper|center|centre| )+ (pads?|totems?)\b/g,
            ' totem ',
        )
        .replace(
            /\bright (away|now|near|by|beside|next|behind|at|in|on|up|after|when)\b/g,
            '$1',
        )
        .replace(
            /\b(save|keep|hold|grab|take|collect|pick up|use) (the |that |your |every )*(flames?|(fire|flame) charms?)\b|\bsave (the |that |your )*fire\b/g,
            ' ',
        )
        .replace(/\bfire (at|on|away)\b|\b(hold|open) (your )?fire\b/g, ' ')
        .replace(/\b(is|are|what's|gold|one|ones|any|enemies) left\b/g, ' ')
        .replace(/\bmiddle (distance|range)\b/g, ' ');

/**
 * Turns a coach's words into a plan, starting from `before`. `heard` lists the
 * settings that the words chose, so the page can show what got through.
 */
export function readPlan(
    words: string,
    before: Plan = NO_PLAN,
): { plan: Plan; heard: (keyof Plan)[] } {
    let text = words.toLowerCase().replace(/[’`]/g, "'");
    let plan = before;
    const heard = new Set<keyof Plan>();
    function hear(change: Partial<Plan>) {
        plan = { ...plan, ...change };
        for (const key of Object.keys(change)) heard.add(key as keyof Plan);
    }

    // When to back off comes out first, because it isn't how to fight until then.
    let careful: number | undefined;
    text = text.replace(AT_HEARTS, (...found) => {
        const number = found.find(
            (part) => NUMBERS.includes(part) || /^\d+$/.test(part),
        );
        const named = NUMBERS.indexOf(number);
        careful = Math.min(16, named < 0 ? Number(number) : named);
        return ' ';
    });
    text = text.replace(WHEN_HURT, () => {
        careful ??= 6;
        return ' ';
    });

    const clauses = text
        .split(/[.,;!?\n]+|\b(?:and|but|then|so|just|instead)\b/)
        .map((clause) => clause.trim());
    const told = clauses.filter((clause) => !NEGATED.test(clause));
    const warned = clauses.filter((clause) => NEGATED.test(clause));
    const apply = (rules: readonly Rule[], all: readonly string[]) => {
        for (const [pattern, change] of rules)
            if (
                all.some((clause) =>
                    pattern.test(
                        'place' in change ? placeWords(clause) : clause,
                    ),
                )
            )
                hear(change);
    };
    // What to do counts for more than what not to do.
    apply(NOT_TO, warned);
    apply(ORDERS, told);
    if (careful !== undefined) hear({ careful });
    return { plan, heard: [...heard] };
}

const SAY: {
    [Key in Exclude<keyof Plan, 'careful'>]: Readonly<
        Record<Plan[Key], string>
    >;
} = {
    distance: {
        close: 'Fight up close',
        medium: 'Keep a middling distance',
        far: 'Keep far from them',
    },
    place: {
        anywhere: 'roam the room',
        middle: 'hold the middle',
        top: 'stay near the top',
        bottom: 'stay near the bottom',
        left: 'stay on the left',
        right: 'stay on the right',
        totems: 'stay beside the totems',
        pillar: 'fight around a pillar',
        pool: 'stay by the pool',
        brazier: 'stay by the brazier',
        barrel: 'stay by the oil barrels',
    },
    gold: {
        build: 'spend gold on more totems',
        upgrade: 'upgrade a totem before building more',
        save: 'save the gold',
    },
    pickups: {
        grab: 'go for every power-up',
        safe: 'take power-ups when it is safe',
        last: 'save power-ups for the last wave',
        ignore: 'leave power-ups alone',
    },
};

/** A plan in one sentence, as the agent says it back. */
export function describePlan(plan: Plan): string {
    const parts = [
        SAY.distance[plan.distance],
        SAY.place[plan.place],
        SAY.gold[plan.gold],
        SAY.pickups[plan.pickups],
    ];
    if (plan.careful > 0) parts.push(`back off at ${plan.careful} hearts`);
    const last = parts.pop();
    return `${parts.join(', ')} and ${last}.`;
}

/** Reads a plan from JSON that a person or a language model wrote. */
export function checkPlan(data: unknown): Plan {
    if (typeof data !== 'object' || data === null)
        throw new TypeError('Invalid plan: expected an object');
    const given = { ...NO_PLAN, ...data } as Record<string, unknown>;
    const choices = {
        distance: DISTANCES,
        place: PLACES,
        gold: GOLD,
        pickups: PICKUPS,
    };
    for (const key of Object.keys(given))
        if (!(key in NO_PLAN))
            throw new TypeError(`Invalid plan: there is no "${key}"`);
    for (const [key, allowed] of Object.entries(choices))
        if (!(allowed as readonly unknown[]).includes(given[key]))
            throw new TypeError(
                `Invalid plan.${key}: expected one of ${allowed.join(', ')}`,
            );
    const { careful } = given;
    if (!Number.isInteger(careful) || (careful as number) < 0)
        throw new TypeError(
            'Invalid plan.careful: expected a number of hearts',
        );
    return given as Plan;
}
