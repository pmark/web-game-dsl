import { game as honeyHurry } from '../../demos/honey-hurry/game';
import { game as sheepdog } from '../../demos/sheepdog/game';
import { allPowers, room } from '../../demos/tinderbox/game';
import { sound as tinderSound } from '../../demos/tinderbox/sounds';
import { createSimulation } from '../gamespec/simulation';
import {
    type Cue,
    type SoundTable,
    type Tone,
    checkSounds,
    createSounds,
    createTurns,
    renderTone,
    soundsFor,
} from '../gamespec/sound';
import type { GameSpec } from '../gamespec/spec';

const { sound: honeySound = { sounds: {}, cues: [] } } = honeyHurry;
const { sound: sheepSound = { sounds: {}, cues: [] } } = sheepdog;

/** A torch lights a tagged dummy, burning it to death. A spark runs out. */
const spec: GameSpec = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { score: 0 },
    states: ['calm', 'alarm'],
    statuses: [
        {
            id: 'burning',
            tags: ['hot'],
            damage: { amount: 1, every: 2 },
        },
    ],
    kinds: [
        { id: 'torch', radius: 1 },
        { id: 'dummy', radius: 1, health: 2, tags: ['enemy'] },
        { id: 'spark', radius: 1, lifetime: 3 },
    ],
    spawns: [
        { kind: 'torch', tick: 0, at: { x: 5, y: 5 } },
        { kind: 'dummy', tick: 0, at: { x: 5, y: 5 } },
        { kind: 'spark', tick: 1, at: { x: 15, y: 15 } },
    ],
    contacts: [
        {
            first: 'torch',
            second: 'enemy',
            effects: [{ type: 'apply', side: 'second', status: 'burning' }],
        },
    ],
    timers: [
        { at: 2, effects: [{ type: 'add', counter: 'score', amount: 1 }] },
    ],
    transitions: [{ to: 'alarm', when: { type: 'tick', atLeast: 3 } }],
    outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 8 } }],
};
const cues: Cue[] = [
    { on: 'spawn', who: 'spark', sound: 'spawn' },
    { on: 'hurt', who: 'enemy', sound: 'hurt' },
    { on: 'hurt', who: 'hot', sound: 'hurtWhileHot' },
    { on: 'defeat', who: 'hot', sound: 'defeat' },
    { on: 'expire', who: 'spark', sound: 'expire' },
    { on: 'remove', who: 'spark', sound: 'remove' },
    { on: 'status', status: 'burning', who: 'enemy', sound: 'status' },
    { on: 'counter', counter: 'score', sound: 'counter' },
    { on: 'state', state: 'alarm', sound: 'state' },
    { on: 'won', sound: 'won' },
    { on: 'lost', sound: 'lost' },
];

function replay(game: GameSpec, list: readonly Cue[], ticks: number) {
    const sim = createSimulation(game);
    const heard: string[] = [];
    let before = sim.snapshot();
    for (let i = 0; i < ticks; i++) {
        const after = sim.step();
        const names = soundsFor(game, list, before, after);
        if (names.length) heard.push(`${after.tick}: ${names.join(' ')}`);
        before = after;
    }
    return heard;
}

test('each kind of cue plays on its own tick, once', () => {
    expect(replay(spec, cues, 8)).toEqual([
        '1: spawn status',
        '2: counter',
        '3: hurt hurtWhileHot state',
        '4: expire',
        '5: defeat',
        '8: won',
    ]);
});

test('a snapshot says what left and why, for that tick only', () => {
    const sim = createSimulation(spec);
    const left = Array.from({ length: 8 }, () =>
        sim.step().left?.map(({ kind, cause }) => `${kind} ${cause}`),
    );
    expect(left).toEqual([
        undefined,
        undefined,
        undefined,
        ['spark expire'],
        ['dummy defeat'],
        undefined,
        undefined,
        undefined,
    ]);
    expect(sim.reset().left).toBeUndefined();
});

test('something born and removed in one tick is still heard', () => {
    const game: GameSpec = {
        ...spec,
        kinds: [
            {
                id: 'torch',
                radius: 1,
                emitter: { kind: 'spark', cooldown: 1 },
            },
            { id: 'dummy', radius: 1, tags: ['enemy'] },
            { id: 'spark', radius: 1 },
        ],
        spawns: spec.spawns.slice(0, 2),
        contacts: [
            {
                first: 'spark',
                second: 'enemy',
                effects: [{ type: 'remove', side: 'first' }],
            },
        ],
    };
    const sim = createSimulation(game);
    const before = sim.snapshot();
    const after = sim.step();
    expect(after.entities.map(({ kind }) => kind)).toEqual(['torch', 'dummy']);
    expect(soundsFor(game, cues, before, after)).toEqual(['spawn', 'remove']);
});

test('the games name only what they have, and are heard', () => {
    checkSounds(sheepdog.spec, sheepSound);
    checkSounds(honeyHurry.spec, honeySound);
    checkSounds(room(allPowers), tinderSound);
    const { spawns } = sheepdog.spec;
    const sheep = spawns.find(({ kind }) => kind === 'sheep');
    const pen = spawns.find(({ kind }) => kind === 'pen');
    if (!sheep || !pen) throw new Error('Sheepdog has no sheep or no pen');
    const home = {
        ...sheepdog.spec,
        spawns: [...spawns, { ...sheep, tick: 1, at: pen.at }],
    };
    expect(replay(home, sheepSound.cues, 3).join()).toContain(': baa');
});

test.each<[string, Partial<SoundTable>]>([
    ['cues[0].sound', { cues: [{ on: 'won', sound: 'nope' }] }],
    ['cues[0].who', { cues: [{ on: 'hurt', who: 'enmy', sound: 'a' }] }],
    ['cues[0].status', { cues: [{ on: 'status', status: 'wet', sound: 'a' }] }],
    [
        'cues[0].counter',
        { cues: [{ on: 'counter', counter: 'gold', sound: 'a' }] },
    ],
    ['cues[0].state', { cues: [{ on: 'state', state: 'boss', sound: 'a' }] }],
    ['sounds.a.notes', { sounds: { a: { ...tone(), notes: [] } } }],
    ['sounds.a.notes[0]', { sounds: { a: { ...tone(), notes: [5] } } }],
    ['sounds.a.seconds', { sounds: { a: { ...tone(), seconds: 9 } } }],
    ['sounds.a.slide', { sounds: { a: { ...tone(), slide: 0 } } }],
    ['sounds.a.volume', { sounds: { a: { file: 'a.mp3', volume: 2 } } }],
    ['sounds.a', { sounds: { a: [] } }],
    [
        'sounds.a[1].seconds',
        { sounds: { a: [tone(), { ...tone(), seconds: 9 }] } },
    ],
    ['cues[0].who', { cues: [{ on: 'hurt', who: 'torch', sound: 'a' }] }],
    // Mistakes that types would catch, but staging doesn't check types.
    ['sounds.a.wave', loose({ sounds: { a: { ...tone(), wave: 'saw' } } })],
    ['sounds.a.note', loose({ sounds: { a: { wave: 'sine', note: [440] } } })],
    ['sounds.a', loose({ sounds: { a: 'beep' } })],
    ['table.cue', loose({ cue: [] })],
    ['cues[0]', loose({ cues: [null] })],
    ['cues[0].on', loose({ cues: [{ on: 'hit', who: 'enemy', sound: 'a' }] })],
    [
        'cues[0].tag',
        loose({ cues: [{ on: 'hurt', tag: 'enemy', sound: 'a' }] }),
    ],
    ['cues[0].who', loose({ cues: [{ on: 'hurt', sound: 'a' }] })],
])('a mistake is refused at %s', (path, change) => {
    const table = { sounds: { a: tone() }, cues: [], ...change };
    expect(() => checkSounds(spec, table)).toThrow(
        `Invalid sounds at ${path}:`,
    );
});

function loose(table: object) {
    return table as Partial<SoundTable>;
}

function tone() {
    return { wave: 'sine', notes: [440], seconds: 0.1 } as const;
}

test('every sound in the games is audible, unclipped and ends in silence', () => {
    for (const sounds of [sheepSound.sounds, tinderSound.sounds])
        for (const [name, sound] of Object.entries(sounds)) {
            if ('file' in sound) continue;
            const samples = renderTone(sound, 44100);
            const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
            expect([name, peak > 0.05 && peak < 1]).toEqual([name, true]);
            expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.001);
            expect(renderTone(sound, 44100)).toEqual(samples);
        }
});

test('a tone can swell and flutter', () => {
    const rate = 8000;
    const loudness = (sound: Tone, from: number, to: number) =>
        Math.max(
            ...renderTone(sound, rate)
                .slice(from * rate, to * rate)
                .map(Math.abs),
        );
    const long = { ...tone(), notes: [400], seconds: 1, slide: 1 };
    expect(loudness(long, 0, 0.05)).toBeGreaterThan(loudness(long, 0.4, 0.45));
    const swells = { ...long, swell: 0.5 };
    expect(loudness(swells, 0, 0.05)).toBeLessThan(
        loudness(swells, 0.45, 0.5) / 5,
    );
    // Four beats a second: quiet at 1/16 of a second, loud at 3/16.
    const beats = { ...swells, flutter: 4 };
    expect(loudness(beats, 0.55, 0.57)).toBeLessThan(
        loudness(beats, 0.43, 0.45),
    );
});

test('a tone has the pitch it asks for, and slides', () => {
    const crossings = (samples: Float32Array) =>
        samples.filter((v, i) => i > 0 && samples[i - 1] < 0 && v >= 0).length;
    const steady = { wave: 'sine', notes: [440], seconds: 1 } as const;
    expect(crossings(renderTone(steady, 44100))).toBeGreaterThan(435);
    expect(crossings(renderTone(steady, 44100))).toBeLessThan(445);
    const falling = crossings(renderTone({ ...steady, slide: 0.25 }, 44100));
    expect(falling).toBeGreaterThan(220);
    expect(falling).toBeLessThan(260);
});

describe('a sound for turning', () => {
    const flying: GameSpec = {
        version: 1,
        arena: { width: 200, height: 200 },
        counters: {},
        kinds: [
            {
                id: 'bee',
                radius: 1,
                movement: [{ type: 'pointer', speed: 0.5 }],
            },
        ],
        spawns: [{ kind: 'bee', tick: 0, at: { x: 100, y: 100 } }],
        contacts: [],
        outcomes: [],
    };
    const buzz: Cue = { on: 'turn', who: 'bee', sound: 'buzz', rest: 10 };
    /** Flies at each angle, in degrees, for a tick. */
    const fly = (angles: readonly number[], list = [buzz]) => {
        const sim = createSimulation(flying);
        const turned = createTurns(flying, list);
        let before = sim.snapshot();
        return angles.flatMap((angle) => {
            const way = (angle * Math.PI) / 180;
            const after = sim.step({
                way: { x: Math.cos(way), y: Math.sin(way) },
            });
            const heard = turned(before, after);
            before = after;
            return heard.map((sound) => ({ ...sound, tick: after.tick }));
        });
    };
    const go = (angle: number, ticks: number) => Array(ticks).fill(angle);

    test('a straight way and a gentle curve are silent', () => {
        expect(fly(go(0, 60))).toEqual([]);
        expect(fly(Array.from({ length: 180 }, (_, i) => i * 2))).toEqual([]);
    });

    test('a sharper turn is higher and louder', () => {
        const [soft] = fly([...go(0, 20), ...go(60, 5)]);
        const [sharp] = fly([...go(0, 20), ...go(170, 5)]);
        expect([soft.tick, sharp.tick]).toEqual([21, 21]);
        expect(sharp.pitch).toBeGreaterThan(soft.pitch + 0.2);
        expect(sharp.loud).toBeGreaterThan(soft.loud);
    });

    test('it goes off once a turn, rests, and is quieter soon after', () => {
        const heard = fly([...go(0, 20), ...go(120, 4), ...go(0, 100)]);
        expect(heard).toHaveLength(1);
        const restless = fly(
            Array.from({ length: 60 }, (_, i) => ((i >> 2) % 2) * 170),
        );
        restless.slice(1).forEach(({ tick, loud }, i) => {
            expect(tick - restless[i].tick).toBeGreaterThanOrEqual(10);
            expect(loud).toBeLessThan(restless[0].loud);
        });
    });

    test('a crowd makes it deeper, fuller and more frequent', () => {
        const crowded = (bees: number) => {
            const game = {
                ...flying,
                kinds: [...flying.kinds, { id: 'worker', radius: 1 }],
                spawns: [
                    ...flying.spawns,
                    ...Array.from({ length: bees }, () => ({
                        kind: 'worker',
                        tick: 0,
                        at: { x: 9, y: 9 },
                    })),
                ],
            };
            const cue: Cue = { ...buzz, crowd: 'worker', full: 20 };
            const sim = createSimulation(game);
            const turned = createTurns(game, [cue]);
            let before = sim.snapshot();
            return Array.from({ length: 80 }, (_, i) => {
                const x = (i >> 1) % 2 ? 1 : -1;
                const after = sim.step({ way: { x, y: 0 } });
                const heard = turned(before, after);
                before = after;
                return heard;
            }).flat();
        };
        const [alone, some, many, more] = [0, 10, 20, 60].map(crowded);
        expect(alone[0].voices).toBe(1);
        expect(some[0].pitch).toBeLessThan(alone[0].pitch);
        expect(many[0].pitch).toBeLessThan(some[0].pitch);
        expect(many[0].voices).toBe(3);
        expect(many.length).toBeGreaterThan(alone.length);
        // It stops at a full crowd.
        expect(more).toEqual(many);
    });

    test('its names and numbers are checked', () => {
        const table = (cue: object) => ({
            sounds: { buzz: tone() },
            cues: [cue as Cue],
        });
        expect(() => checkSounds(flying, table(buzz))).not.toThrow();
        expect(() =>
            checkSounds(flying, table({ ...buzz, who: 'wasp' })),
        ).toThrow(/cues\[0\]\.who/);
        expect(() =>
            checkSounds(flying, table({ ...buzz, crowd: 'wasp' })),
        ).toThrow(/cues\[0\]\.crowd/);
        expect(() => checkSounds(flying, table({ ...buzz, rest: -1 }))).toThrow(
            /cues\[0\]\.rest/,
        );
    });
});

describe('on a page', () => {
    /** The few parts of a browser that sounds use. */
    function browser(stored?: string) {
        const listeners: Record<string, (() => void)[]> = {};
        const started: AudioContext[] = [];
        const contexts: { state: string }[] = [];
        const storage = new Map<string, string>();
        if (stored) storage.set('gamespec-muted', stored);
        class Context {
            state = 'suspended';
            sampleRate = 8000;
            destination = {};
            constructor() {
                contexts.push(this);
            }
            async resume() {
                this.state = 'running';
            }
            async suspend() {
                this.state = 'suspended';
            }
            createBuffer = (_: number, length: number) => ({
                getChannelData: () => new Float32Array(length),
            });
            createGain = () => ({ gain: {}, connect() {} });
            createBufferSource = () => ({
                playbackRate: {},
                connect: (next: object) => next,
                start: () => started.push(this as unknown as AudioContext),
            });
        }
        Object.assign(globalThis, {
            AudioContext: Context,
            addEventListener(type: string, listener: () => void) {
                listeners[type] = [...(listeners[type] ?? []), listener];
            },
            localStorage: {
                getItem: (key: string) => storage.get(key) ?? null,
                setItem: (key: string, value: string) =>
                    storage.set(key, value),
            },
        });
        return {
            started,
            contexts,
            storage,
            tap: () => {
                for (const listener of listeners.click) listener();
            },
        };
    }
    const table: SoundTable = { sounds: { beep: tone() }, cues: [] };

    test('sound waits for a tap, and comes back after an interruption', () => {
        const page = browser();
        const sounds = createSounds(spec, table);
        sounds.play('beep');
        expect(page.contexts).toHaveLength(0);
        page.tap();
        sounds.play('beep');
        expect(page.started).toHaveLength(1);
        page.contexts[0].state = 'interrupted';
        sounds.play('beep');
        expect(page.started).toHaveLength(1);
        page.tap();
        sounds.play('beep');
        expect(page.started).toHaveLength(2);
        expect(page.contexts).toHaveLength(1);
    });

    test('a crowd of sounds is capped', () => {
        const page = browser();
        const sounds = createSounds(spec, table);
        page.tap();
        for (let i = 0; i < 50; i++) sounds.play('beep');
        expect(page.started).toHaveLength(12);
    });

    test('turning sound off lasts until the next visit', () => {
        const page = browser('yes');
        const sounds = createSounds(spec, table);
        expect(sounds.muted()).toBe(true);
        page.tap();
        sounds.play('beep');
        expect(page.contexts).toHaveLength(0);
        sounds.mute(false);
        sounds.play('beep');
        expect(page.started).toHaveLength(1);
        sounds.mute(true);
        sounds.play('beep');
        expect(page.started).toHaveLength(1);
        expect(page.storage.get('gamespec-muted')).toBe('yes');
    });
});
