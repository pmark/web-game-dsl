/**
 * Repeatable randomness. The same seed and names always give the same luck.
 * Each use names itself, so a change to one part of a run doesn't reshuffle
 * the others.
 */
export function randomFrom(seed: number, ...names: (string | number)[]) {
    // FNV-1a turns the seed and names into a starting point for mulberry32.
    let state = 2166136261;
    for (const letter of [seed, ...names].join('/'))
        state = Math.imul(state ^ letter.charCodeAt(0), 16777619);

    /** From 0 up to but not including 1. */
    function next() {
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), state | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    /** Picks one item from a nonempty list. */
    const pick = <T>(from: readonly T[]) =>
        from[Math.floor(next() * from.length)];
    /** `count` different items, or all of them if there are fewer. */
    function some<T>(from: readonly T[], count: number): T[] {
        const left = [...from];
        const taken: T[] = [];
        while (taken.length < count && left.length > 0)
            taken.push(...left.splice(Math.floor(next() * left.length), 1));
        return taken;
    }
    return { next, pick, some };
}
