/** What the page shows around the fight. `main.ts` changes it, `hud.tsx` reads it. */
import type { Contest, Script, Verdict } from './contest.js';
import type { Plan } from './plan.js';

export type View = Readonly<{
    stage: 'welcome' | 'plan' | 'fight' | 'timeout' | 'after';
    contest: Contest;
    /** What the coach typed, and the plan it adds up to. */
    words: string;
    plan: Plan;
    /** The settings that the words chose. */
    heard: readonly (keyof Plan)[];
    /** The plans of this fight so far. */
    script: Script;
    /** Whether the timeout of this fight is still there to call. */
    timeout: boolean;
    /** The end of the last fight. */
    end?: Readonly<{ won: boolean; hearts: number; ranOut: boolean }>;
    verdict?: Verdict;
    /** Verdicts on the rooms of this run that were judged to the end. */
    record: readonly Verdict[];
}>;

export type Store = Readonly<{
    get: () => View;
    set: (change: Partial<View>) => void;
    subscribe: (listener: () => void) => () => void;
}>;

export function createStore(view: View): Store {
    const listeners = new Set<() => void>();
    let now = view;
    return {
        get: () => now,
        set(change) {
            now = { ...now, ...change };
            for (const listener of [...listeners]) listener();
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}
