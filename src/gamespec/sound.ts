import type { GameSnapshot } from './simulation.js';
import type { GameSpec, RemovalCause, Selector } from './spec.js';

type Entity = GameSnapshot['entities'][number];

/**
 * A sound made in code, so it needs no file and no license. Several notes
 * play one after another in the same time.
 *
 * @ideas sound effect without a file; laser; explosion; coin chime; jingle
 * @example { wave: 'square', notes: [660, 990], seconds: 0.16, volume: 0.3 }
 */
export type Tone = Readonly<{
    /**
     * Its character. `sine` is pure, `triangle` is soft, `square` is like an
     * old game console and `sawtooth` is harsh. `noise` is for hits and
     * explosions. The lower its note, the rougher it is.
     */
    wave: 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
    /** One or more pitches in hertz, each from 20 to 20000. Middle C is 262. */
    notes: readonly number[];
    /** How long it takes in all, from 0.01 to 5. */
    seconds: number;
    /** What each note's pitch is multiplied by as it plays, from 0.01 to 100. 0.5 falls an octave and 2 rises one. Defaults to 1. */
    slide?: number;
    /** From 0 to 1. Defaults to 0.5. */
    volume?: number;
}>;

/**
 * Tones that play at the same time, such as a crack and a thump.
 *
 * @ideas richer explosion; bell; layered sound effect
 * @example [{ wave: 'noise', notes: [1500], slide: 0.1, seconds: 0.4 }, { wave: 'sine', notes: [130], slide: 0.3, seconds: 0.4 }]
 */
export type Tones = readonly Tone[];

/**
 * A recorded sound. Check that its license allows your use.
 *
 * @ideas recorded sound effect; voice line; sound pack
 * @example { file: './door.mp3', volume: 0.8 }
 */
export type SoundFile = Readonly<{
    /** A URL, or a file imported by a game that is staged. MP3 plays everywhere. */
    file: string;
    /** From 0 to 1. Defaults to 0.5. */
    volume?: number;
}>;

/** Where a sound comes from. */
export type Sound =
    /** One sound made in code. */
    | Tone
    /** Several made in code, at the same time. */
    | Tones
    /** A recording. */
    | SoundFile;

/**
 * When to play a sound, by its name in `sounds`. A sound plays once in a tick,
 * however many cues or entities set it off.
 */
export type Cue =
    /**
     * Something happens to an entity that matches `who`, a kind or tag. `on` is
     * `spawn` when it appears, `hurt` or `heal` when its health falls or rises,
     * or why it left: `defeat`, `expire` or `remove`. A lethal hit is a
     * `defeat` and not `hurt`. Plays `sound`.
     *
     * @ideas shooting sound; hit sound; pickup sound; explosion when something is defeated
     * @example { on: 'hurt', who: 'enemy', sound: 'thud' }
     */
    | Readonly<{
          on: 'spawn' | 'hurt' | 'heal' | RemovalCause;
          who: Selector;
          sound: string;
      }>
    /**
     * With `on` as `status`, plays `sound` when a `status` begins, but not when
     * it is renewed.
     *
     * @ideas sound when something catches fire; power-up sound; freezing sound
     * @example { on: 'status', status: 'burning', who: 'enemy', sound: 'ignite' }
     */
    | Readonly<{
          on: 'status';
          status: string;
          /** Whose status, as a kind or tag. Defaults to anyone's. */
          who?: Selector;
          sound: string;
      }>
    /**
     * With `on` as `counter`, plays `sound` when a `counter` goes up.
     *
     * @ideas coin chime; scoring sound
     * @example { on: 'counter', counter: 'coins', sound: 'chime' }
     */
    | Readonly<{ on: 'counter'; counter: string; sound: string }>
    /**
     * With `on` as `state`, plays `sound` when the run enters a `state`.
     *
     * @ideas alarm for a new phase; next wave horn
     * @example { on: 'state', state: 'boss', sound: 'horn' }
     */
    | Readonly<{ on: 'state'; state: string; sound: string }>
    /**
     * Plays `sound` when the run ends. `on` is `won` or `lost`.
     *
     * @ideas victory jingle; game over sound
     * @example { on: 'won', sound: 'jingle' }
     */
    | Readonly<{ on: 'won' | 'lost'; sound: string }>;

/**
 * Every sound a game has and when each one plays.
 *
 * @plain
 */
export type SoundTable = Readonly<{
    /** Sounds by name. */
    sounds: Readonly<Record<string, Sound>>;
    /** What sets them off. */
    cues: readonly Cue[];
}>;

const DEFAULT_VOLUME = 0.5;
/** More at once than this is only noise. */
const MAX_VOICES = 12;
/** Repeated sounds change pitch by up to this much, so they don't grate. */
const VARIATION = 0.06;
const MUTED = 'gamespec-muted';

const isFile = (sound: Sound): sound is SoundFile => 'file' in sound;
const layers = (sound: Tone | Tones): Tones =>
    'wave' in sound ? [sound] : sound;

function invalid(path: string, expected: string): never {
    throw new TypeError(`Invalid sounds at ${path}: expected ${expected}`);
}

/** Throws if a cue names something the spec or the sounds don't have. */
export function checkSounds(spec: GameSpec, { sounds, cues }: SoundTable) {
    const inRange = (value: number, low: number, high: number) =>
        value >= low && value <= high;
    for (const [name, sound] of Object.entries(sounds)) {
        const parts = isFile(sound) ? [sound] : layers(sound);
        if (parts.length === 0) invalid(`sounds.${name}`, 'at least one tone');
        for (const { volume = DEFAULT_VOLUME } of parts)
            if (!inRange(volume, 0, 1))
                invalid(`sounds.${name}.volume`, 'a number from 0 to 1');
        if (isFile(sound)) continue;
        for (const { notes, seconds, slide = 1 } of layers(sound)) {
            if (!inRange(seconds, 0.01, 5))
                invalid(`sounds.${name}.seconds`, 'a number from 0.01 to 5');
            if (!inRange(slide, 0.01, 100))
                invalid(`sounds.${name}.slide`, 'a number from 0.01 to 100');
            if (!notes.length || !notes.every((n) => inRange(n, 20, 20000)))
                invalid(`sounds.${name}.notes`, 'pitches from 20 to 20000');
        }
    }
    const statuses = new Set(spec.statuses?.map(({ id }) => id));
    const selectors = new Set(
        [...spec.kinds, ...(spec.statuses ?? [])].flatMap(
            ({ tags }) => tags ?? [],
        ),
    );
    for (const { id } of spec.kinds) selectors.add(id);
    cues.forEach((cue, index) => {
        const path = `cues[${index}]`;
        if (!Object.hasOwn(sounds, cue.sound))
            invalid(`${path}.sound`, `a name in sounds, not "${cue.sound}"`);
        if ('who' in cue && cue.who !== undefined && !selectors.has(cue.who))
            invalid(`${path}.who`, `a kind or tag, not "${cue.who}"`);
        if (cue.on === 'status' && !statuses.has(cue.status))
            invalid(`${path}.status`, `a status, not "${cue.status}"`);
        if (cue.on === 'counter' && !Object.hasOwn(spec.counters, cue.counter))
            invalid(`${path}.counter`, `a counter, not "${cue.counter}"`);
        if (cue.on === 'state' && !spec.states?.includes(cue.state))
            invalid(`${path}.state`, `a state, not "${cue.state}"`);
    });
}

/**
 * Names the sounds that one tick sets off, each at most once, in cue order.
 * It needs no browser, so a test can check what a game would play.
 */
export function soundsFor(
    spec: GameSpec,
    cues: readonly Cue[],
    before: GameSnapshot,
    after: GameSnapshot,
): string[] {
    const tags = new Map(
        [...spec.kinds, ...(spec.statuses ?? [])].map(({ id, tags }) => [
            id,
            tags ?? [],
        ]),
    );
    const matches = (entity: Entity, who?: Selector) =>
        who === undefined ||
        entity.kind === who ||
        [entity.kind, ...(entity.statuses ?? [])].some((id) =>
            tags.get(id)?.includes(who),
        );
    const old = new Map(before.entities.map((entity) => [entity.id, entity]));
    const left = after.left ?? [];
    const born = [...after.entities, ...left].filter(({ id }) => !old.has(id));

    function happened(cue: Cue): boolean {
        switch (cue.on) {
            case 'spawn':
                return born.some((entity) => matches(entity, cue.who));
            case 'hurt':
            case 'heal':
                return after.entities.some((entity) => {
                    const health = old.get(entity.id)?.health;
                    if (health === undefined || entity.health === undefined)
                        return false;
                    const change = entity.health - health;
                    return (
                        (cue.on === 'hurt' ? change < 0 : change > 0) &&
                        matches(entity, cue.who)
                    );
                });
            case 'status':
                return after.entities.some(
                    (entity) =>
                        entity.statuses?.includes(cue.status) &&
                        !old.get(entity.id)?.statuses?.includes(cue.status) &&
                        matches(entity, cue.who),
                );
            case 'counter':
                return (
                    after.counters[cue.counter] > before.counters[cue.counter]
                );
            case 'state':
                return after.state === cue.state && before.state !== cue.state;
            case 'won':
            case 'lost':
                return after.status === cue.on && before.status !== cue.on;
            default:
                return left.some(
                    (entity) =>
                        entity.cause === cue.on && matches(entity, cue.who),
                );
        }
    }
    return [...new Set(cues.filter(happened).map(({ sound }) => sound))];
}

/** Turns a tone into samples between -1 and 1. The same tone always gives the same samples. */
export function renderTone(
    sound: Tone | Tones,
    /** Samples per second. */
    rate: number,
): Float32Array {
    const tones = layers(sound);
    const seconds = Math.max(...tones.map((tone) => tone.seconds));
    const samples = new Float32Array(Math.ceil(seconds * rate));
    for (const tone of tones) {
        const { wave, notes, slide = 1, volume = DEFAULT_VOLUME } = tone;
        const length = Math.floor((tone.seconds * rate) / notes.length);
        let seed = 1;
        let noise = 0;
        notes.forEach((note, index) => {
            let phase = 0;
            for (let i = 0; i < length; i++) {
                const part = i / length;
                const turn = phase % 1;
                phase += (note * slide ** part) / rate;
                let value: number;
                if (wave === 'sine') value = Math.sin(turn * Math.PI * 2);
                else if (wave === 'square') value = turn < 0.5 ? 0.6 : -0.6;
                else if (wave === 'sawtooth') value = (turn * 2 - 1) * 0.7;
                else if (wave === 'triangle')
                    value = 1 - Math.abs(turn * 4 - 2);
                else {
                    // Holds each random level for one wave, so low notes rumble.
                    if (i === 0 || phase % 1 < turn) {
                        seed = (seed * 48271) % 2147483647;
                        noise = (seed / 2147483647) * 2 - 1;
                    }
                    value = noise;
                }
                // A short rise and a fall to zero, so nothing clicks.
                const envelope = Math.min(1, i / (rate * 0.004));
                samples[index * length + i] +=
                    value * envelope * (1 - part) ** 2 * volume;
            }
        });
    }
    return samples.map((value) => Math.max(-1, Math.min(1, value)));
}

function readMuted() {
    try {
        return localStorage.getItem(MUTED) === 'yes';
    } catch {
        return false; // Some embedded pages may not store anything.
    }
}

/**
 * Plays a game's sounds. Pass `ticked` on from `play`. Phones allow sound only
 * after a tap, so it starts with the first one, such as on a Start button, and
 * again after a call or another app has stopped it.
 */
export function createSounds(spec: GameSpec, table: SoundTable) {
    checkSounds(spec, table);
    const { sounds, cues } = table;
    const buffers = new Map<string, AudioBuffer>();
    let context: AudioContext | undefined;
    let muted = readMuted();
    let voices = 0;

    async function decode(audio: AudioContext, name: string, file: string) {
        try {
            const response = await fetch(file);
            if (!response.ok) throw new Error(`status ${response.status}`);
            buffers.set(
                name,
                await audio.decodeAudioData(await response.arrayBuffer()),
            );
        } catch (error) {
            console.error(`Could not load the sound "${name}": ${error}`);
        }
    }

    function open() {
        const audio = new AudioContext();
        for (const [name, sound] of Object.entries(sounds)) {
            if (isFile(sound)) {
                decode(audio, name, sound.file);
                continue;
            }
            const samples = renderTone(sound, audio.sampleRate);
            const buffer = audio.createBuffer(
                1,
                samples.length,
                audio.sampleRate,
            );
            buffer.getChannelData(0).set(samples);
            buffers.set(name, buffer);
        }
        return audio;
    }

    /** Must run inside a tap or key press. */
    function unlock() {
        if (muted) return;
        context ??= open();
        // Also `interrupted`, which only Safari has.
        if (context.state !== 'running') context.resume().catch(() => {});
    }
    for (const type of ['pointerup', 'click', 'keydown'])
        addEventListener(type, unlock);

    /** Plays a sound by name, such as for a button. */
    function play(name: string) {
        const buffer = buffers.get(name);
        const sound = sounds[name];
        if (muted || !buffer || voices >= MAX_VOICES) return;
        // A sound that can't be heard now would only come late.
        if (context?.state !== 'running') return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        // A tune and a recording keep their pitch.
        if (!isFile(sound) && layers(sound).every((t) => t.notes.length === 1))
            source.playbackRate.value = 1 + (Math.random() * 2 - 1) * VARIATION;
        const gain = context.createGain();
        gain.gain.value = isFile(sound) ? sound.volume ?? DEFAULT_VOLUME : 1;
        source.connect(gain).connect(context.destination);
        voices++;
        source.onended = () => {
            voices--;
        };
        source.start();
    }

    return {
        play,
        /** Plays what one tick sets off. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            for (const name of soundsFor(spec, cues, before, after)) play(name);
        },
        /** Whether the person turned sound off. */
        muted: () => muted,
        /** Turns sound off or on, and remembers it for the next visit. */
        mute(value: boolean) {
            muted = value;
            try {
                localStorage.setItem(MUTED, value ? 'yes' : 'no');
            } catch {
                // It still works until the page closes.
            }
            if (muted) context?.suspend().catch(() => {});
            else unlock();
        },
    };
}
