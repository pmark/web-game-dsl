import { checkMoments, readMoments } from './moments.js';
import type { GameSnapshot } from './simulation.js';
import type { GameSpec, RemovalCause, Selector } from './spec.js';
import { countOf } from './tally.js';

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
    /** Beats this many times a second, up to 100, in loudness and a little in pitch, as wings and engines do. About 25 buzzes and 8 throbs. */
    flutter?: number;
    /** How much of each note it takes to grow loud, from 0 to 0.9. Then it dies away. Without it a note starts at its loudest, as if struck. */
    swell?: number;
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
 * @example { file: 'https://example.com/door.mp3', volume: 0.8 }
 */
export type SoundFile = Readonly<{
    /** A URL. For a file beside the game, write `import door from './door.mp3'` and pass `door`. MP3 plays everywhere. */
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
    | Readonly<{ on: 'won' | 'lost'; sound: string }>
    /**
     * With `on` as `turn`, plays `sound` when something that matches `who`, a
     * kind or tag, changes direction. A sharper turn sounds higher and louder.
     * Gentle curves are silent, and one turn soon after another is quieter.
     *
     * @ideas buzz when a bee turns; tires that squeal; engine that answers the steering; whoosh on a swerve
     * @example { on: 'turn', who: 'bee', sound: 'buzz' }
     */
    | Readonly<{
          on: 'turn';
          who: Selector;
          sound: string;
          /** The fewest ticks between two of these. Defaults to 12. */
          rest?: number;
          /** A kind or tag to count. The more there are, the deeper and fuller it sounds, and the shorter it rests, down to half. */
          crowd?: Selector;
          /** How many of the `crowd` make it as deep as it gets. Defaults to 40. */
          full?: number;
      }>;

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
/** A turn is heard from this many radians on, about 40 degrees. */
const TURN = 0.7;
/** The least that something moves in a tick, in arena units, to be going anywhere. */
const GOING = 0.02;
/** How far the course that a turn is measured from follows the way it goes, in each tick. */
const FOLLOWS = 0.12;
const REST = 12;
const FULL = 40;
/** How much deeper a whole crowd sounds than one alone, as a share of the pitch. */
const DEEPEST = 0.45;
/** Repeated sounds change pitch by up to this much, so they don't grate. */
const VARIATION = 0.06;
const MUTED = 'gamespec-muted';

const isFile = (sound: Sound): sound is SoundFile => 'file' in sound;
const layers = (sound: Tone | Tones): Tones =>
    'wave' in sound ? [sound] : sound;

const WAVES = ['sine', 'triangle', 'square', 'sawtooth', 'noise'];
function invalid(path: string, expected: string): never {
    throw new TypeError(`Invalid sounds at ${path}: expected ${expected}`);
}

function inRange(value: unknown, path: string, low: number, high: number) {
    if (!(typeof value === 'number' && value >= low && value <= high))
        invalid(path, `a number from ${low} to ${high}`);
}

function onlyFields(value: object, path: string, fields: readonly string[]) {
    for (const key of Object.keys(value))
        if (!fields.includes(key))
            invalid(`${path}.${key}`, `one of these fields: ${fields.join()}`);
}

function checkTone(tone: Tone, path: string) {
    if (!tone || typeof tone !== 'object') invalid(path, 'a tone');
    onlyFields(tone, path, [
        'wave',
        'notes',
        'seconds',
        'slide',
        'volume',
        'flutter',
        'swell',
    ]);
    const {
        wave,
        notes,
        seconds,
        slide = 1,
        volume = DEFAULT_VOLUME,
        flutter = 0,
        swell = 0,
    } = tone;
    if (!WAVES.includes(wave)) invalid(`${path}.wave`, WAVES.join(' or '));
    if (!Array.isArray(notes) || notes.length === 0)
        invalid(`${path}.notes`, 'a list of pitches');
    notes.forEach((note, i) => inRange(note, `${path}.notes[${i}]`, 20, 20000));
    inRange(seconds, `${path}.seconds`, 0.01, 5);
    inRange(slide, `${path}.slide`, 0.01, 100);
    inRange(volume, `${path}.volume`, 0, 1);
    inRange(flutter, `${path}.flutter`, 0, 100);
    inRange(swell, `${path}.swell`, 0, 0.9);
}

/**
 * Throws if a sound is malformed, or a cue names something the spec or the
 * sounds don't have.
 */
export function checkSounds(spec: GameSpec, table: SoundTable) {
    onlyFields(table, 'table', ['sounds', 'cues']);
    const { sounds, cues } = table;
    if (!sounds) invalid('sounds', 'sounds by name');
    if (!Array.isArray(cues)) invalid('cues', 'a list of cues');
    for (const [name, sound] of Object.entries(sounds)) {
        const path = `sounds.${name}`;
        if (!sound || typeof sound !== 'object')
            invalid(path, 'a tone, a list of tones or a file');
        if (Array.isArray(sound)) {
            if (sound.length === 0) invalid(path, 'at least one tone');
            sound.forEach((tone, i) => checkTone(tone, `${path}[${i}]`));
        } else if (isFile(sound)) {
            onlyFields(sound, path, ['file', 'volume']);
            if (!sound.file || typeof sound.file !== 'string')
                invalid(`${path}.file`, 'a URL');
            inRange(sound.volume ?? DEFAULT_VOLUME, `${path}.volume`, 0, 1);
        } else checkTone(sound as Tone, path);
    }
    const check = checkMoments(spec, invalid);
    cues.forEach((cue: Cue, index: number) => {
        const path = `cues[${index}]`;
        if (cue?.on === 'turn') {
            const { on, rest = REST, crowd, full = FULL, ...others } = cue;
            // It names who it is about just as this one does.
            check({ ...others, on: 'spawn' }, path, ['sound']);
            inRange(rest, `${path}.rest`, 0, 10000);
            inRange(full, `${path}.full`, 1, 10000);
            if (crowd !== undefined)
                check({ on: 'spawn', who: crowd }, `${path}.crowd`, []);
        } else check(cue, path, ['sound']);
        if (!Object.hasOwn(sounds, cue.sound))
            invalid(`${path}.sound`, `a name in sounds, not "${cue.sound}"`);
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
    const { happened } = readMoments(spec, before, after);
    return [
        ...new Set(
            cues
                .filter((cue) => cue.on !== 'turn' && happened(cue))
                .map(({ sound }) => sound),
        ),
    ];
}

/**
 * Listens for turns. Give what it returns each tick in order. It answers with
 * the sounds of the `turn` cues that go off, with how high and how loud each one
 * is next to how it was written. It needs no browser.
 */
export function createTurns(spec: GameSpec, cues: readonly Cue[]) {
    const tagged = (who: Selector, list: GameSpec['statuses' | 'kinds']) =>
        (list ?? []).filter(({ tags }) => tags?.includes(who));
    const turning = cues.flatMap((cue) =>
        cue.on === 'turn'
            ? [
                  {
                      cue,
                      kinds: new Set([
                          cue.who,
                          ...tagged(cue.who, spec.kinds).map(({ id }) => id),
                      ]),
                      statuses: tagged(cue.who, spec.statuses).map(
                          ({ id }) => id,
                      ),
                      heard: Number.NEGATIVE_INFINITY,
                      sharpest: 0,
                  },
              ]
            : [],
    );
    /** The way each one has been going, as an angle that follows slowly. */
    let courses = new Map<number, number>();
    let last = 0;
    return (before: GameSnapshot, after: GameSnapshot) => {
        if (turning.length === 0) return [];
        if (after.tick <= last) {
            courses = new Map();
            for (const each of turning) each.heard = Number.NEGATIVE_INFINITY;
        }
        last = after.tick;
        for (const each of turning) each.sharpest = 0;
        const now = new Map<number, number>();
        for (const { id, kind, at, statuses } of after.entities) {
            const about = turning.filter(
                (each) =>
                    each.kinds.has(kind) ||
                    each.statuses.some((status) => statuses?.includes(status)),
            );
            if (about.length === 0) continue;
            const course = courses.get(id);
            if (course !== undefined) now.set(id, course);
            const from = before.entities.find((entity) => entity.id === id)?.at;
            if (!from) continue;
            const x = at.x - from.x;
            const y = at.y - from.y;
            if (Math.hypot(x, y) < GOING) continue;
            const way = Math.atan2(y, x);
            const bend =
                course === undefined
                    ? 0
                    : Math.atan2(
                          Math.sin(way - course),
                          Math.cos(way - course),
                      );
            const sharp = Math.abs(bend);
            for (const each of about)
                each.sharpest = Math.max(each.sharpest, sharp);
            // After a turn it starts again from the new way.
            now.set(
                id,
                course === undefined || sharp >= TURN
                    ? way
                    : course + bend * FOLLOWS,
            );
        }
        courses = now;
        const sounds: {
            sound: string;
            pitch: number;
            loud: number;
            /** How many play together, for a crowd. */
            voices: number;
        }[] = [];
        for (const each of turning) {
            const { sound, crowd, full = FULL } = each.cue;
            if (each.sharpest < TURN) continue;
            const size =
                crowd === undefined
                    ? 0
                    : Math.min(1, countOf(spec, after, crowd) / full);
            const rest = (each.cue.rest ?? REST) * (1 - size / 2);
            const since = after.tick - each.heard;
            if (since < rest) continue;
            each.heard = after.tick;
            const sharp = (each.sharpest - TURN) / (Math.PI - TURN);
            sounds.push({
                sound,
                pitch: (0.85 + 0.5 * sharp) * (1 - DEEPEST * size),
                voices: 1 + Math.round(2 * size),
                loud:
                    (0.5 + 0.5 * sharp) *
                    Math.min(1, 0.3 + since / Math.max(1, rest * 6)),
            });
        }
        return sounds;
    };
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
        const {
            wave,
            notes,
            slide = 1,
            volume = DEFAULT_VOLUME,
            flutter = 0,
            swell = 0,
        } = tone;
        const length = Math.floor((tone.seconds * rate) / notes.length);
        let seed = 1;
        let noise = 0;
        notes.forEach((note, index) => {
            let phase = 0;
            for (let i = 0; i < length; i++) {
                const part = i / length;
                const turn = phase % 1;
                const beat = flutter
                    ? Math.sin((i / rate) * flutter * Math.PI * 2)
                    : 0;
                phase += (note * slide ** part * (1 + beat * 0.03)) / rate;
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
                const shape =
                    part < swell
                        ? Math.sin((part / swell) * (Math.PI / 2)) ** 2
                        : (1 - (part - swell) / (1 - swell)) ** 2;
                samples[index * length + i] +=
                    value *
                    envelope *
                    shape *
                    (1 - 0.35 * (flutter ? 1 + beat : 0)) *
                    volume;
            }
        });
    }
    return samples.map((value) => Math.max(-1, Math.min(1, value)));
}

/** Reads a packed file here, because some hosts don't let a page fetch one. */
async function read(file: string): Promise<ArrayBuffer> {
    const packed = /^data:[^,]*;base64,/.exec(file);
    if (packed) {
        const bytes = atob(file.slice(packed[0].length));
        return Uint8Array.from(bytes, (byte) => byte.charCodeAt(0)).buffer;
    }
    const response = await fetch(file);
    if (!response.ok) throw new Error(`status ${response.status}`);
    return response.arrayBuffer();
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
    const turned = createTurns(spec, cues);

    async function decode(audio: AudioContext, name: string, file: string) {
        try {
            buffers.set(name, await audio.decodeAudioData(await read(file)));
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
        // Without Web Audio the game stays silent.
        if (muted || typeof AudioContext === 'undefined') return;
        context ??= open();
        // Also `interrupted`, which only Safari has.
        if (context.state !== 'running') context.resume().catch(() => {});
    }
    for (const type of ['pointerup', 'click', 'keydown'])
        addEventListener(type, unlock);

    /** Plays a sound at a `pitch` and as `loud` as this, next to how it was written, `late` by some seconds. */
    function start(name: string, pitch: number, loud: number, late = 0) {
        const buffer = buffers.get(name);
        const sound = sounds[name];
        if (muted || !buffer || voices >= MAX_VOICES) return;
        // A sound that can't be heard now would only come late.
        if (context?.state !== 'running') return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        // A tune and a recording keep their pitch.
        if (!isFile(sound) && layers(sound).every((t) => t.notes.length === 1))
            source.playbackRate.value =
                pitch * (1 + (Math.random() * 2 - 1) * VARIATION);
        const gain = context.createGain();
        gain.gain.value =
            loud * (isFile(sound) ? sound.volume ?? DEFAULT_VOLUME : 1);
        source.connect(gain).connect(context.destination);
        voices++;
        source.onended = () => {
            voices--;
        };
        source.start(late && context.currentTime + late);
    }
    /** Plays a sound by name, such as for a button. */
    const play = (name: string) => start(name, 1, 1);

    return {
        play,
        /** Plays what one tick sets off. */
        ticked(before: GameSnapshot, after: GameSnapshot) {
            for (const name of soundsFor(spec, cues, before, after)) play(name);
            // Many voices are a little apart in pitch and time, as a swarm is.
            for (const { sound, pitch, loud, voices } of turned(before, after))
                for (let i = 0; i < voices; i++)
                    start(
                        sound,
                        pitch * (1 + i * 0.07),
                        loud / Math.sqrt(voices),
                        i * 0.05,
                    );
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
