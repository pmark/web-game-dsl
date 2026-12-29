/** @jest-environment jsdom */
import { type Gauge, checkGauge, createGauge } from '../gamespec/gauge';
import type { GameSpec } from '../gamespec/spec';

/** Nine flicks' worth of fuel. */
const tug: GameSpec = {
    version: 1,
    arena: { width: 20, height: 20 },
    counters: { fuel: 9, score: 0 },
    kinds: [{ id: 'tug', radius: 1 }],
    spawns: [{ kind: 'tug', tick: 0, at: { x: 10, y: 10 } }],
    contacts: [],
    outcomes: [{ result: 'won', when: { type: 'tick', atLeast: 10 } }],
};

const fuel: Gauge = { counter: 'fuel', label: 'Fuel', icon: '⛽', low: 2 };
const part = (name: string) =>
    document.querySelector(`[data-${name}]`) as HTMLElement;
const at = (left: number) => ({ counters: { ...tug.counters, fuel: left } });

describe('a gauge', () => {
    let still = false;
    beforeAll(() => {
        // jsdom has neither.
        Object.assign(window, { matchMedia: () => ({ matches: still }) });
        Element.prototype.animate = jest.fn();
    });
    let gauge: ReturnType<typeof createGauge>;
    beforeEach(() => {
        document.body.innerHTML = '<div></div>';
        const host = document.body.firstElementChild as HTMLElement;
        gauge = createGauge(host, tug, fuel);
        gauge.show(at(9));
    });

    test('starts full, with a mark for each shot, and drains', () => {
        expect(part('liquid').style.transform).toBe('translateY(0%)');
        expect(part('marks').style.getPropertyValue('--parts')).toBe('9');
        gauge.show(at(6));
        expect(part('liquid').style.transform).toMatch(/translateY\(33\.3/);
        expect(part('number').textContent).toBe('6');
        expect(part('gauge').getAttribute('aria-valuenow')).toBe('6');
        // The part that went flashes: a third of the tube, above the rest.
        expect(part('spent').style.height).toMatch(/^33\.3/);
        expect(part('spent').style.bottom).toMatch(/^66\.6/);
    });

    test('blinks what the next shot costs, only while it is aimed', () => {
        gauge.show(at(6));
        gauge.costs(1);
        expect(part('costs').classList.contains('shown')).toBe(true);
        expect(part('costs').style.bottom).toMatch(/^55\.5/);
        expect(part('costs').style.height).toMatch(/^11\.1/);
        gauge.costs(0);
        expect(part('costs').classList.contains('shown')).toBe(false);
    });

    test('flashes what was spent, but not for less motion or a refill', () => {
        const flash = jest.mocked(Element.prototype.animate);
        flash.mockClear();
        gauge.show(at(8));
        gauge.show(at(9));
        expect(flash).toHaveBeenCalledTimes(1);
        expect(part('liquid').style.transform).toBe('translateY(0%)');
        still = true;
        const quiet = createGauge(document.body, tug, fuel);
        still = false;
        quiet.show(at(9));
        quiet.show(at(8));
        expect(flash).toHaveBeenCalledTimes(1);
    });

    test('warns when little is left, and stays inside the tube', () => {
        gauge.show(at(3));
        expect(part('gauge').classList.contains('low')).toBe(false);
        gauge.show(at(2));
        expect(part('gauge').classList.contains('low')).toBe(true);
        gauge.show(at(-1));
        expect(part('liquid').style.transform).toBe('translateY(100%)');
        gauge.show(at(12));
        expect(part('liquid').style.transform).toBe('translateY(0%)');
        expect(part('gauge').classList.contains('low')).toBe(false);
    });
});

test('a gauge refuses what the game does not have', () => {
    const wrong = (change: Partial<Gauge>) => () =>
        checkGauge(tug, { ...fuel, ...change });
    expect(wrong({})).not.toThrow();
    expect(wrong({ counter: 'gas' })).toThrow('got "gas"');
    expect(wrong({ label: '' })).toThrow('gauge.label');
    // It starts at 0, so nothing says how much fills it.
    expect(wrong({ counter: 'score' })).toThrow('gauge.full');
    expect(wrong({ counter: 'score', full: 150 })).not.toThrow();
    expect(wrong({ low: 9 })).toThrow('gauge.low');
});
