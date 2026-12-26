/** Three times of day. Each has few colors: its night, its light, and one that stands apart for pads. */
export type Look = Readonly<{
    /** From the top of the sky to the horizon. */
    sky: readonly string[];
    planet: readonly [light: string, dark: string];
    /** Hills far away, then nearer. */
    hills: readonly [string, string];
    ground: readonly [top: string, deep: string];
    rim: string;
    /** From a new spark to the last of it. */
    fire: readonly string[];
    dust: string;
    pad: string;
    warn: string;
    hull: string;
    ink: string;
}>;

/** Means a soft enough touch everywhere, the same as `--pad` on the page. */
export const CALM = '#9ff0d3';

const dusk: Look = {
    sky: ['#0e0c20', '#241a40', '#57305a', '#b35d66', '#eba578'],
    planet: ['#f6c9a0', '#7c4663'],
    hills: ['#6d3b5c', '#43274b'],
    ground: ['#2a1a38', '#120c20'],
    rim: '#ffcf9f',
    fire: ['#fff4dc', '#ffd596', '#f79f6c', '#d9667a', '#8a5194', '#4a3a74'],
    dust: '#e8b48f',
    pad: '#9ff0d3',
    warn: '#ff8d7a',
    hull: '#f7ead6',
    ink: '#1d1430',
};
const tide: Look = {
    sky: ['#050f1a', '#0a2636', '#164b54', '#4d8f86', '#d2d3a2'],
    planet: ['#e9e3b4', '#2f6e70'],
    hills: ['#286b6c', '#143f49'],
    ground: ['#0c2833', '#05131c'],
    rim: '#d8efc8',
    fire: ['#fffbe4', '#f8e09a', '#eeae78', '#c9777a', '#6d7296', '#2b5068'],
    dust: '#a9cbb4',
    pad: '#ffd883',
    warn: '#ff8f86',
    hull: '#eef3e2',
    ink: '#06202b',
};
const ochre: Look = {
    sky: ['#160b12', '#3a171e', '#7f3329', '#d07c40', '#f4cd8c'],
    planet: ['#ffe2ac', '#a5523a'],
    hills: ['#8f4030', '#562420'],
    ground: ['#34161a', '#16090d'],
    rim: '#ffe0a0',
    fire: ['#f4fdff', '#c5ecf0', '#84c5d3', '#5d8dba', '#5d549a', '#40275a'],
    dust: '#f0bc80',
    pad: '#aef2e4',
    warn: '#ffb08a',
    hull: '#fbeed3',
    ink: '#260f14',
};
const LOOKS = [dusk, tide, ochre];
/** Each place has its own light, and the next one always differs. */
export const lookOf = (depth: number) => LOOKS[(depth - 1) % LOOKS.length];
