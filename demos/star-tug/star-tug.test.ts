import { type BurstTable, burstsFor } from '../../src/gamespec/bursts';
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import { GOAL, game, tug } from './game';

type Aim = readonly [x: number, y: number];
const count = ({ entities }: GameSnapshot, wanted: string) =>
    entities.filter(({ kind }) => kind === wanted).length;

/** Gives each flick as soon as the tug rests, and returns every tick. */
function play(aims: readonly Aim[]) {
    const sim = createSimulation(tug);
    const states = [sim.snapshot()];
    for (const [x, y] of aims) {
        let now = states[states.length - 1];
        if (now.status !== 'running') break;
        const target = now.entities.find(({ kind }) => kind === 'tug')?.id;
        sim.order({ command: 'flick', target: target ?? 0, aim: { x, y } });
        do {
            now = sim.step();
            states.push(now);
        } while (
            now.status === 'running' &&
            (now.state !== 'aim' || now.counters.fuel === 0)
        );
    }
    return states;
}
const last = (states: GameSnapshot[]) => states[states.length - 1];

const LONG_TOW: Aim[] = [
    [0.6, -0.65],
    [-0.55, -0.45],
    [-0.6, -0.55],
    [-0.65, 0.45],
    [0.2, 0.4],
];

test('one long tow wins with flicks to spare', () => {
    const end = last(play(LONG_TOW));
    expect(end.status).toBe('won');
    expect(end.counters.score).toBeGreaterThanOrEqual(GOAL);
    expect(end.counters.fuel).toBeGreaterThan(0);
});

test('fetching one crate at a time runs out of flicks', () => {
    // The crate at x 15, the one at x 3, and then nowhere much.
    const end = last(
        play([
            [0.45, -0.34],
            [-0.45, 0.34],
            [-0.45, -0.34],
            [0.45, 0.34],
            ...Array<Aim>(5).fill([0.1, 0]),
        ]),
    );
    // Each trip starts a new count, so no crate is worth more than 10.
    expect(end.counters).toEqual({ score: 20, fuel: 0, tow: 1 });
    expect(end.status).toBe('lost');
});

test('a saw frees the crates it cuts off, so none are lost', () => {
    const [first] = play([]);
    const crates = count(first, 'crate');
    let cuts = 0;
    for (const angle of [-2.6, -2.2, -1.8, -1.4, -1, -0.6]) {
        const aim: Aim = [Math.cos(angle), Math.sin(angle)];
        const back: Aim = [-aim[0], -aim[1]];
        const states = play([aim, back, aim, back, aim, back, aim, back, aim]);
        let home = 0;
        states.forEach((now, index) => {
            // Out of fuel, the tug leaves with what it still tows.
            if (now.status === 'lost') return;
            const before = states[index - 1];
            if (before && now.counters.score > before.counters.score)
                home +=
                    count(before, 'towed') +
                    count(before, 'crate') -
                    count(now, 'towed') -
                    count(now, 'crate');
            if (before && count(now, 'crate') > count(before, 'crate')) cuts++;
            expect(count(now, 'crate') + count(now, 'towed') + home).toBe(
                crates,
            );
        });
    }
    expect(cuts).toBeGreaterThan(0);
});

test('a line that is still docking after the last flick counts', () => {
    // Found by a bot: the tug rests just as the first crate gets there.
    const end = last(
        play([
            [0.2609090251427747, -0.9653633930282663],
            [0.5473295412579415, -0.8369171842341221],
            [0.44111764800746056, 0.13308275259330066],
            [-0.720378888063605, -0.008160897198117223],
            [0.3424625314382095, 0.9282278307183536],
            [-0.6335286738422562, 0.04700635787044862],
            [0.43559165348437223, -0.03645538792934323],
            [0.15351342567417747, 0.9865225257971733],
            [-0.39019636184339807, -0.17079778127534934],
        ]),
    );
    expect(end.counters).toEqual({ score: 150, fuel: 0, tow: 5 });
    expect(end.status).toBe('won');
});

test('every flick says at the tug what it took, also the last one', () => {
    const states = play(Array<Aim>(9).fill([0.1, 0]));
    const said = states.flatMap((now, i) =>
        i === 0
            ? []
            : burstsFor(tug, game.bursts as BurstTable, states[i - 1], now),
    );
    expect(said.map(({ says }) => says)).toEqual(Array(9).fill('-1 ⛽'));
});
