import { createSimulation } from '../../src/gamespec/simulation.js';
import {
    choose,
    encounter,
    freshProfile,
    observe,
    startRun,
} from './controller.js';

function collect(run: ReturnType<typeof startRun>) {
    const sim = createSimulation(encounter(run));
    const points =
        run.phase === 'first'
            ? [
                  { x: 8, y: 8 },
                  { x: 16, y: 8 },
              ]
            : [
                  { x: 12, y: 4 },
                  { x: 18, y: 12 },
              ];
    let frame = sim.reset();
    for (const point of points) {
        for (let i = 0; i < 12 && frame.status === 'running'; i++)
            frame = sim.step(point);
    }
    return frame;
}

test('two encounters, one choice and one persistent reserve', () => {
    const first = startRun(freshProfile);
    const frame = collect(first);
    expect(frame).toEqual(collect(first));
    expect(frame.status).toBe('won');
    const pause = observe(first, frame);
    expect(pause.phase).toBe('choice');
    const second = choose(pause, 'thrusters');
    expect(choose(second, 'battery')).toBe(second);
    const finish = observe(second, collect(second));
    expect(finish.phase).toBe('won');
    expect(finish.profile).toEqual({ batteryReserve: true });
    const next = startRun(finish.profile);
    expect(next).toMatchObject({
        phase: 'first',
        upgrade: null,
        reserveApplied: true,
    });
    expect(encounter(next).outcomes[1].when).toEqual({
        type: 'tick',
        atLeast: 22,
    });
    expect(startRun(next.profile)).toEqual(next);
});

test('choices change movement and deadline under matching inputs', () => {
    const pause = observe(
        startRun(freshProfile),
        collect(startRun(freshProfile)),
    );
    const fast = createSimulation(encounter(choose(pause, 'thrusters')));
    const battery = createSimulation(encounter(choose(pause, 'battery')));
    expect(fast.step({ x: 12, y: 4 }).entities[0].at).not.toEqual(
        battery.step({ x: 12, y: 4 }).entities[0].at,
    );
    let a = fast.snapshot();
    let b = battery.snapshot();
    for (let i = 0; i < 22; i++) {
        a = fast.step(null);
        b = battery.step(null);
    }
    expect(a.status).toBe('lost');
    expect(b.status).toBe('running');
    for (let i = 0; i < 6; i++) b = battery.step(null);
    expect(b.status).toBe('lost');
    const lost = observe(choose(pause, 'battery'), b);
    expect(lost.phase).toBe('lost');
    expect(startRun(lost.profile)).toEqual(startRun(freshProfile));
});

test('reserve extends both encounters without stacking or disappearing on loss', () => {
    const fresh = startRun(freshProfile);
    const unlocked = startRun({ batteryReserve: true });

    function idleUntil(run: ReturnType<typeof startRun>, ticks: number) {
        const sim = createSimulation(encounter(run));
        let frame = sim.reset();
        for (let i = 0; i < ticks; i++) frame = sim.step(null);
        return frame;
    }

    expect(idleUntil(fresh, 18).status).toBe('lost');
    expect(idleUntil(unlocked, 18).status).toBe('running');
    expect(idleUntil(unlocked, 22).status).toBe('lost');

    const secondFresh = choose(observe(fresh, collect(fresh)), 'thrusters');
    const secondUnlocked = choose(
        observe(unlocked, collect(unlocked)),
        'thrusters',
    );
    expect(idleUntil(secondFresh, 22).status).toBe('lost');
    expect(idleUntil(secondUnlocked, 22).status).toBe('running');
    expect(idleUntil(secondUnlocked, 26).status).toBe('lost');

    const wonAgain = observe(secondUnlocked, collect(secondUnlocked));
    expect(wonAgain.phase).toBe('won');
    const next = startRun(wonAgain.profile);
    expect(idleUntil(next, 22).status).toBe('lost');
    const lostLater = observe(next, idleUntil(next, 22));
    expect(lostLater.phase).toBe('lost');
    expect(startRun(lostLater.profile)).toEqual(unlocked);
});
