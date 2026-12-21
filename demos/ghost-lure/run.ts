/**
 * Run flow for Ghost Lure: yard one, one choice, yard two, then won. The page
 * owns phase and the unlock; each yard is a fresh GameSpec simulation.
 */
import {
    type GameSnapshot,
    createSimulation,
} from '../../src/gamespec/simulation';
import type { Point } from '../../src/gamespec/spec';
import { type Upgrade, yardSpec } from './game';

export type Phase =
    | 'ready'
    | 'yard-one'
    | 'choice'
    | 'yard-two'
    | 'won'
    | 'lost';
export type Choice = Exclude<Upgrade, 'none'>;
type Sim = ReturnType<typeof createSimulation>;

export class RunController {
    phase: Phase = 'ready';
    /** Increments whenever a simulation starts or the phase changes, so renderers never interpolate across it. */
    epoch = 0;
    /** Page-session unlock: a boolean that cannot stack. Survives losses and restarts. */
    unlocked = false;
    upgrade: Upgrade = 'none';
    private sim: Sim | undefined;
    private current: GameSnapshot | undefined;
    private pointer: Point | null | undefined;

    get snapshot(): GameSnapshot | undefined {
        return this.current;
    }

    start(): void {
        this.upgrade = 'none';
        this.begin(
            'yard-one',
            yardSpec(1, { upgrade: 'none', secondCircle: false }),
        );
    }

    choose(choice: Choice): void {
        if (this.phase !== 'choice') return;
        this.upgrade = choice;
        this.begin(
            'yard-two',
            yardSpec(2, { upgrade: choice, secondCircle: this.unlocked }),
        );
    }

    /** Sets the wisp destination. Applied before the next tick; the last destination persists. */
    steer(at: Point | null): void {
        if (this.phase !== 'yard-one' && this.phase !== 'yard-two') return;
        this.pointer = at === null ? null : { x: at.x, y: at.y };
    }

    /** Advances the active yard by one fixed tick. */
    tick(): void {
        if (!this.sim) return;
        const input = this.pointer;
        this.pointer = undefined;
        const next = this.sim.step(input);
        this.current = next;
        if (next.status === 'running') return;
        this.sim = undefined;
        if (next.status === 'lost') this.setPhase('lost');
        else if (this.phase === 'yard-one') this.setPhase('choice');
        else {
            this.unlocked = true;
            this.setPhase('won');
        }
    }

    private begin(phase: Phase, spec: ReturnType<typeof yardSpec>): void {
        this.sim = createSimulation(spec);
        this.current = this.sim.snapshot();
        this.pointer = undefined;
        this.setPhase(phase);
    }

    private setPhase(phase: Phase): void {
        this.phase = phase;
        this.epoch++;
    }
}
