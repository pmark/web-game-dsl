/** A shiny glass tube over the game that drains as something is spent, such as fuel. */
import type { GameSnapshot } from './simulation.js';
import type { GameSpec } from './spec.js';

/**
 * A see-through tube at the side of the game that is as full as a counter. With
 * few enough shots it has a mark for each. While a flick is pulled back, the
 * part that it would cost blinks, so that nobody is surprised by what a shot takes.
 *
 * @ideas fuel gauge; fuel tank; energy bar; ammo left; oxygen; mana; glass tube; show what a shot costs
 * @example { counter: 'fuel', label: 'Fuel', icon: '⛽', color: '#ffa62b', low: 2 }
 */
export type Gauge = Readonly<{
    /** The counter that it shows. */
    counter: string;
    /** What it is called, for someone who hears the page. */
    label: string;
    /** An emoji under the tube, for children who can't read. */
    icon?: string;
    /** How much fills it. Defaults to what the counter starts with. It stays the same in every level, so give the most that any level starts with. */
    full?: number;
    /** The color of what is in it. */
    color?: string;
    /** Turns red and beats when this much or less is left. */
    low?: number;
    /** Which side of the game it is on: `left` or `right`, the default. */
    side?: 'left' | 'right';
}>;

/** With more parts than this, marks would only be a blur. */
const MOST_MARKS = 20;

/** Throws if a gauge shows something the game doesn't have, or can never be full. */
export function checkGauge(spec: GameSpec, gauge: Gauge) {
    const wrong = (path: string, expected: string) => {
        throw new TypeError(
            `Invalid gauge at gauge.${path}: expected ${expected}`,
        );
    };
    const { counter, label, low, side } = gauge;
    if (!Object.hasOwn(spec.counters, counter))
        wrong('counter', `a counter of the game, but got "${counter}"`);
    if (!label) wrong('label', 'a name');
    const full = gauge.full ?? spec.counters[counter];
    if (!(Number.isFinite(full) && full > 0))
        wrong('full', 'a number above 0, as the counter starts with none');
    if (low !== undefined && !(low >= 0 && low < full))
        wrong('low', 'a number from 0 to less than full');
    if (side !== undefined && side !== 'left' && side !== 'right')
        wrong('side', 'left or right');
}

const STYLE = `
[data-gauge] { --wide: clamp(12px, 5.4cqw, 34px); position: absolute; top: 0; bottom: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; pointer-events: none; color: #fff; font: 800 max(11px, calc(var(--wide) * .8))/1 ui-rounded, system-ui, sans-serif; font-variant-numeric: tabular-nums; text-shadow: 0 1px 3px #000; }
[data-part=stage]:has(> [data-gauge]) { container-type: size; }
[data-gauge][data-side=right] { right: max(3px, 1.2cqw); }
[data-gauge][data-side=left] { left: max(3px, 1.2cqw); }
[data-glass] { position: relative; box-sizing: border-box; width: var(--wide); height: 52%; overflow: hidden; border-radius: 99px; background: linear-gradient(90deg, #ffffff3d, #ffffff12 35%, #0000001f 70%, #ffffff2e); box-shadow: 0 0 0 1.5px #ffffff8c, 0 2px 8px #0007; }
[data-glass] > * { position: absolute; left: 0; right: 0; }
/* What is in it, darker at both edges as in a round tube, with a bright top. */
[data-liquid] { top: 0; height: 100%; background: linear-gradient(90deg, #0005, #fff0 30%, #fff0 62%, #0005), var(--fuel); opacity: .76; transition: transform .45s cubic-bezier(.3, 1.5, .5, 1); }
[data-liquid]::before { content: ""; position: absolute; top: 0; left: 0; right: 0; height: 3px; background: #ffffffb3; }
/* Fills the gap under it while it springs up. */
[data-liquid]::after { content: ""; position: absolute; top: 100%; left: 0; right: 0; height: 20%; background: inherit; }
[data-costs], [data-spent] { background: #fff; opacity: 0; }
[data-costs].shown { animation: gauge-costs .5s ease-in-out infinite alternate; }
[data-marks] { inset: 0; background: repeating-linear-gradient(0deg, #0000 0 calc(100% / var(--parts) - 1.5px), #0a101c8c 0 calc(100% / var(--parts))); }
/* The light on the glass: a long streak, a small one, and a glint that runs up it. */
[data-glass] > [data-shine] { inset: 0; border-radius: inherit; box-shadow: inset 0 5px 5px -2px #ffffffa6, inset 0 -5px 6px -2px #ffffff59, inset 0 0 5px #ffffff59; }
[data-shine]::before { content: ""; position: absolute; left: 17%; top: 5%; width: 20%; height: 88%; border-radius: 99px; background: linear-gradient(#fffffff2, #ffffff80 30%, #ffffff40 75%, #ffffff8c); }
[data-shine]::after { content: ""; position: absolute; left: -10%; right: -10%; top: 0; height: 16%; background: linear-gradient(#fff0, #ffffffb3, #fff0); transform: translateY(700%) skewY(-24deg); animation: gauge-glint 5s ease-in-out infinite; }
[data-gauge].low { --fuel: #ff3b30 !important; }
[data-gauge].low [data-glass] { animation: gauge-low .6s ease-in-out infinite alternate; }
@keyframes gauge-costs { from { opacity: .15; } to { opacity: .85; } }
@keyframes gauge-glint { 0%, 55% { transform: translateY(700%) skewY(-24deg); } 85%, 100% { transform: translateY(-200%) skewY(-24deg); } }
@keyframes gauge-low { to { transform: scale(1.12, 1.02); } }
/* Nothing moves behind a menu. */
:has(> [data-menu]:not([hidden])) [data-gauge] [data-glass] { animation-play-state: paused; }
:has(> [data-menu]:not([hidden])) [data-gauge] [data-shine]::after { animation-play-state: paused; }
@media (prefers-reduced-motion: reduce) { [data-gauge] *, [data-shine]::after { animation: none !important; transition: none !important; } [data-costs].shown { opacity: .6; } }`;

/**
 * Puts a gauge over the game, in the element that holds its canvas. Call `show`
 * after each tick and `costs` with what the next shot takes, or 0 for none. Both touch
 * the page only when something changed, so `costs` may run in every frame.
 * The scaffold does this for a `gauge` in the definition.
 */
export function createGauge(host: HTMLElement, spec: GameSpec, gauge: Gauge) {
    checkGauge(spec, gauge);
    const { counter, label, icon, color = '#ffa62b', low, side } = gauge;
    const full = gauge.full ?? spec.counters[counter];
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);

    const make = (name: string, parent: HTMLElement) => {
        const part = document.createElement('div');
        part.dataset[name] = '';
        parent.append(part);
        return part;
    };
    const root = make('gauge', host);
    root.dataset.side = side ?? 'right';
    root.style.setProperty('--fuel', color);
    root.setAttribute('role', 'meter');
    root.setAttribute('aria-label', label);
    root.setAttribute('aria-valuemin', '0');
    root.setAttribute('aria-valuemax', String(full));
    const glass = make('glass', root);
    const liquid = make('liquid', glass);
    if (Number.isInteger(full) && full > 1 && full <= MOST_MARKS)
        make('marks', glass).style.setProperty('--parts', String(full));
    const cost = make('costs', glass);
    const spent = make('spent', glass);
    make('shine', glass);
    if (icon) make('icon', root).textContent = icon;
    const number = make('number', root);

    /** Whether someone asked for less motion. */
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    /** How much is in it, never more than fits. */
    let left: number | undefined;
    let next = 0;
    /** Covers a part of the tube, between two amounts. */
    const cover = (part: HTMLElement, from: number, to: number) => {
        part.style.bottom = `${(from / full) * 100}%`;
        part.style.height = `${((to - from) / full) * 100}%`;
    };
    const showCost = () => {
        const now = left ?? 0;
        cover(cost, Math.max(0, now - next), now);
        cost.classList.toggle('shown', next > 0);
    };

    /** Shows how much is left at this tick. What was just spent flashes. */
    function show({ counters }: Pick<GameSnapshot, 'counters'>) {
        const value = counters[counter];
        const text = String(Math.round(value * 10) / 10);
        if (number.textContent !== text) {
            number.textContent = text;
            root.setAttribute('aria-valuenow', text);
        }
        root.classList.toggle('low', low !== undefined && value <= low);
        const now = Math.min(full, Math.max(0, value));
        if (now === left) return;
        if (left !== undefined && now < left) {
            cover(spent, now, left);
            if (!still.matches)
                spent.animate?.([{ opacity: 1 }, { opacity: 0 }], 600);
        }
        left = now;
        liquid.style.transform = `translateY(${(1 - now / full) * 100}%)`;
        showCost();
    }
    /** Blinks the part that the next shot would take. 0 stops it. */
    function costs(amount: number) {
        if (amount === next) return;
        next = amount;
        showCost();
    }
    return { show, costs };
}
