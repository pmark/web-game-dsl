/** Things in 3D, built from a few plain shapes and written as data. */
import {
    BoxGeometry,
    BufferAttribute,
    BufferGeometry,
    CircleGeometry,
    Color,
    ConeGeometry,
    CylinderGeometry,
    DodecahedronGeometry,
    Euler,
    IcosahedronGeometry,
    Matrix4,
    OctahedronGeometry,
    Quaternion,
    TorusGeometry,
    Vector3,
} from 'three';

/**
 * Three numbers: forward, to the left and up.
 *
 * @plain
 */
export type Triple = readonly [number, number, number];

/**
 * One piece of a model. Lengths are in arena units and go forward, to the left
 * and up. A model stands on the ground, which is at 0, and faces forward.
 *
 * @ideas boats; lighthouses; trees; robots; windmills; flapping wings; beams of light; streaks of wind; a wreck that flies apart; something that breaks into pieces
 * @example { shape: 'box', color: '#d98a4e', at: [0, 0, 0.5], size: [2, 1, 1] }
 */
export type Part = Readonly<{
    /**
     * `box`, `ball`, `cone`, `pillar`, `rock` and `crystal` are what they say. A `hull` is
     * a boat with its bow forward, a `disc` lies flat and a `ring` is a hoop that lies flat.
     * A `star` has five points and lies flat, with one point forward.
     */
    shape:
        | 'box'
        | 'ball'
        | 'cone'
        | 'pillar'
        | 'rock'
        | 'crystal'
        | 'hull'
        | 'disc'
        | 'ring'
        | 'star';
    /** A CSS color. */
    color: string;
    /** Its middle: forward, left and up. Defaults to the middle of the model, on the ground. */
    at?: Triple;
    /** How long, how wide and how tall it is. One number is all three. */
    size: number | Triple;
    /** Turned by this many degrees around the forward, left and up lines. */
    turn?: Triple;
    /** How wide the top of a `pillar` is, as a part of its bottom. Defaults to 1. */
    top?: number;
    /** How thick the hoop of a `ring` is, as a part of its size. Defaults to 0.05. */
    thick?: number;
    /** How much of a `ring` or a `disc` there is, from 0 to 1. Defaults to all of it. */
    arc?: number;
    /** Shines by itself instead of being lit. */
    glows?: true;
    /** See-through, from 0 for not there to 1 for solid. It always `glows`. */
    clear?: number;
    /** Where it hangs, for `spins`, `swings`, `strides`, `folds` and `flung`: forward, left and up. Defaults to its own middle. */
    hinge?: Triple;
    /** Turns by this many degrees around the forward, left and up lines of its `hinge` when it folds in, as a flight's `wheels` say. */
    folds?: Triple;
    /** Turns round and round, at this many full turns a second. Negative goes the other way. */
    spins?: number;
    /** Swings around its hinge `far` degrees to both sides, once `every` so many seconds: like a wing if it `rolls`, or else like a tail. */
    swings?: Readonly<{
        /** Degrees to each side. */
        far: number;
        /** Seconds for one swing there and back. */
        every: number;
        /** Swings up and down, like a wing. */
        rolls?: true;
    }>;
    /** Swings around its hinge `far` degrees forward and back, like a leg, and only as the model goes: once there and back `every` so many arena units. It stands straight when the model stands still. Give the other legs a negative `far`. It does nothing in a `flight` or on a prop. */
    strides?: Readonly<{
        /** Degrees to each side. Negative starts the other way. */
        far: number;
        /** Arena units that the model goes in one swing there and back. */
        every: number;
    }>;
    /** Slides this far, forward, left and up, `every` so many seconds, and starts again. It grows and shrinks at the ends. */
    slides?: Readonly<{
        /** How far, from its start to its end. */
        far: Triple;
        /** Seconds that it takes. */
        every: number;
        /** The part of that time, from 0 to 1, that it has behind it at first, so that several don't go in step. */
        starts?: number;
    }>;
    /** Flies off as soon as there is one of its kind, falls and stays where it lands, once and for all. For the kind that something turns into when it breaks. Parts with the same `hinge` and the same `flung` stay together. */
    flung?: Readonly<{
        /** How fast it sets off, forward, left and up, in arena units a second. */
        by: Triple;
        /** How high its hinge is when it lies still. */
        floor: number;
        /** Turned by this many degrees around the forward, left and up lines of its hinge by then. More than 360 tumbles. */
        turns?: Triple;
    }>;
}>;

/**
 * Parts that look and move alike, joined into one shape.
 *
 * @plain
 */
export type Cluster = Readonly<{
    /** All of its parts in one, with their colors. */
    geometry: BufferGeometry;
    /** Whether it shines by itself. */
    glows: boolean;
    /** How see-through it is, where 1 is solid. */
    clear: number;
    /** Where it is `seconds` into the game, inside its model. Nothing if it stands still. `fold` is how far it is folded in, from 0 to 1, `age` how many seconds there has been one of its kind, `gone` how many arena units it has walked, and `pace` how much it strides, from 0 when it stands to 1. */
    motion?: (
        into: Matrix4,
        seconds: number,
        fold?: number,
        age?: number,
        gone?: number,
        pace?: number,
    ) => Matrix4;
    /** Seconds until it lies still, if it is `flung`. */
    settles: number;
}>;

/** A boat seen from above, from its stern to its bow and back, one long and one wide. */
const DECK = [
    [-0.5, -0.38],
    [0.12, -0.5],
    [0.36, -0.3],
    [0.5, 0],
    [0.36, 0.3],
    [0.12, 0.5],
    [-0.5, 0.38],
] as const;

function hull() {
    const places: number[] = [];
    /** Its bottom is narrower than its deck. */
    const at = (i: number, deck: boolean): Triple => {
        const [x, y] = DECK[i % DECK.length];
        return deck ? [x, y, 0.5] : [x * 0.82 - 0.03, y * 0.6, -0.5];
    };
    for (let i = 0; i < DECK.length; i++) {
        const [a, b, c, d] = [
            at(i, false),
            at(i + 1, false),
            at(i, true),
            at(i + 1, true),
        ];
        places.push(...a, ...b, ...d, ...a, ...d, ...c);
        places.push(0, 0, 0.5, ...c, ...d);
        places.push(0, 0, -0.5, ...b, ...a);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(places), 3),
    );
    return geometry;
}

/** A star with a ridge to each of its five points. */
function star() {
    const places: number[] = [];
    const rim = Array.from({ length: 10 }, (_, i): Triple => {
        const [way, far] = [(i * Math.PI) / 5, i % 2 ? 0.24 : 0.5];
        return [Math.cos(way) * far, Math.sin(way) * far, 0];
    });
    rim.forEach((from, i) => {
        const to = rim[(i + 1) % rim.length];
        places.push(0, 0, 0.5, ...from, ...to);
        places.push(0, 0, -0.5, ...to, ...from);
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute(
        'position',
        new BufferAttribute(new Float32Array(places), 3),
    );
    return geometry;
}

/** Each is one unit long, wide and tall, with its height along z. */
function shapeOf({ shape, top = 1, thick = 0.05, arc = 1 }: Part) {
    const round = Math.PI * 2 * arc;
    switch (shape) {
        case 'box':
            return new BoxGeometry(1, 1, 1);
        case 'ball':
            return new IcosahedronGeometry(0.5, 1);
        case 'cone':
            return new ConeGeometry(0.5, 1, 8).rotateX(Math.PI / 2);
        case 'pillar':
            return new CylinderGeometry(0.5 * top, 0.5, 1, 10).rotateX(
                Math.PI / 2,
            );
        case 'rock':
            return new DodecahedronGeometry(0.5);
        case 'crystal':
            return new OctahedronGeometry(0.5);
        case 'hull':
            return hull();
        case 'disc':
            return new CircleGeometry(0.5, Math.ceil(28 * arc) + 1, 0, round);
        case 'star':
            return star();
        case 'ring':
            return new TorusGeometry(
                0.5 - thick / 2,
                thick / 2,
                4,
                Math.ceil(48 * arc) + 2,
                round,
            );
    }
}

const UP = new Vector3(0, 0, 1);
const FORWARD = new Vector3(1, 0, 0);
const LEFT = new Vector3(0, 1, 0);
const three = (value: Part['size']): Triple =>
    typeof value === 'number' ? [value, value, value] : value;
const degrees = Math.PI / 180;

/** How quickly flung parts fall, in arena units a second, each second. */
const FALLS = 26;
/** How much of its speed a flung part keeps when it hits the ground, for one more hop. */
const HOPS = 0.35;

/** Where a flung part is after this many seconds, from its hinge, and how much of its way it has behind it. */
function flight(
    { by: [x, y, z], floor }: NonNullable<Part['flung']>,
    from: number,
    age: number,
) {
    // One that starts under its floor is lifted onto it.
    const drop = Math.max(0, from - floor);
    const first =
        (z + Math.sqrt(Math.max(0, z * z + 2 * FALLS * drop))) / FALLS;
    const back = Math.max(0, FALLS * first - z) * HOPS;
    const second = (2 * back) / FALLS;
    const now = Math.min(age, first + second);
    const hop = now - first;
    const high =
        hop < 0
            ? z * now - (FALLS * now * now) / 2 + drop
            : back * hop - (FALLS * hop * hop) / 2;
    const gone = hop < 0 ? now : first + hop * 0.5;
    return {
        at: [x * gone, y * gone, high + floor - from] as const,
        part: first + second > 0 ? now / (first + second) : 1,
        lasts: first + second,
    };
}

function motionOf(part: Part): Cluster['motion'] {
    const { spins, swings, strides, slides, folds, flung } = part;
    if (!spins && !swings && !strides && !slides && !folds && !flung)
        return undefined;
    const hinge = new Vector3(...(part.hinge ?? part.at ?? [0, 0, 0]));
    const back = new Matrix4().makeTranslation(hinge.clone().negate());
    const turn = new Quaternion();
    const place = new Vector3();
    const size = new Vector3(1, 1, 1);
    const folded = new Quaternion();
    return (
        into,
        seconds,
        fold = 0,
        age = Number.POSITIVE_INFINITY,
        gone = 0,
        pace = 0,
    ) => {
        place.copy(hinge);
        if (swings)
            turn.setFromAxisAngle(
                swings.rolls ? FORWARD : UP,
                Math.sin((seconds / swings.every) * Math.PI * 2) *
                    swings.far *
                    degrees,
            );
        else turn.setFromAxisAngle(UP, (spins ?? 0) * seconds * Math.PI * 2);
        if (strides)
            turn.multiply(
                folded.setFromAxisAngle(
                    LEFT,
                    Math.sin((gone / strides.every) * Math.PI * 2) *
                        strides.far *
                        pace *
                        degrees,
                ),
            );
        if (folds) {
            const [x, y, z] = folds.map((far) => far * fold * degrees);
            turn.multiply(folded.setFromEuler(new Euler(x, y, z)));
        }
        if (slides) {
            const part = (seconds / slides.every + (slides.starts ?? 0)) % 1;
            place.x += slides.far[0] * (part - 0.5);
            place.y += slides.far[1] * (part - 0.5);
            place.z += slides.far[2] * (part - 0.5);
            size.setScalar(Math.max(0.001, Math.sin(part * Math.PI)));
        }
        if (flung) {
            const { at, part } = flight(flung, hinge.z, age);
            place.x += at[0];
            place.y += at[1];
            place.z += at[2];
            const [x, y, z] = (flung.turns ?? [0, 0, 0]).map(
                (far) => far * part * degrees,
            );
            turn.multiply(folded.setFromEuler(new Euler(x, y, z)));
        }
        return into.compose(place, turn, size).multiply(back);
    };
}

/** Puts shapes together into one, with a color at each corner. */
function join(parts: readonly Part[]) {
    const pieces = parts.map((part) => {
        const [x, y, z] = part.turn ?? [0, 0, 0];
        const matrix = new Matrix4().compose(
            new Vector3(...(part.at ?? [0, 0, 0])),
            new Quaternion().setFromEuler(
                new Euler(x * degrees, y * degrees, z * degrees),
            ),
            new Vector3(...three(part.size)),
        );
        const made = shapeOf(part);
        const flat = made.index ? made.toNonIndexed() : made;
        flat.applyMatrix4(matrix);
        const places = flat.getAttribute('position').array;
        made.dispose();
        flat.dispose();
        return { places, color: new Color(part.color) };
    });
    const count = pieces.reduce((sum, { places }) => sum + places.length, 0);
    const places = new Float32Array(count);
    const colors = new Float32Array(count);
    let at = 0;
    for (const { places: some, color } of pieces) {
        places.set(some, at);
        for (let i = 0; i < some.length; i += 3) color.toArray(colors, at + i);
        at += some.length;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(places, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return geometry;
}

/**
 * Turns parts into as few shapes as a graphics processor can draw them with: one for
 * all that move together and look alike. `createScene3D` does this for you.
 */
export function moldParts(parts: readonly Part[]): Cluster[] {
    const groups = new Map<string, Part[]>();
    for (const part of parts) {
        const {
            spins,
            swings,
            strides,
            slides,
            folds,
            flung,
            clear = 1,
        } = part;
        const moves = spins || swings || strides || slides || folds || flung;
        const key = JSON.stringify([
            clear < 1 ? clear : part.glows ?? false,
            moves
                ? [
                      spins,
                      swings,
                      strides,
                      slides,
                      folds,
                      flung,
                      part.hinge ?? part.at ?? 0,
                  ]
                : 'still',
        ]);
        groups.set(key, [...(groups.get(key) ?? []), part]);
    }
    return [...groups.values()].map((group) => {
        const [{ clear = 1, glows = false, flung, hinge, at = [0, 0, 0] }] =
            group;
        return {
            geometry: join(group),
            glows: glows || clear < 1,
            clear,
            motion: motionOf(group[0]),
            settles: flung ? flight(flung, (hinge ?? at)[2], 0).lasts : 0,
        };
    });
}
