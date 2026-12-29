import { describe, expect, it } from '@jest/globals';
import { createChase } from '../../src/gamespec/chase';
import { createSimulation } from '../../src/gamespec/simulation';
import { escort } from '../beacon-campaign/bot';
import { game as flat } from '../beacon-campaign/game';
import { places } from '../beacon-campaign/spec';
import { game, options, settingOf } from './game';

describe('Beacon Defense 3D', () => {
    it('plays by the very rules of the flat game', () => {
        expect(game.spec).toBe(flat.spec);
        expect(game.places).toBe(flat.places);
        expect(game.pilot).toBe(flat.pilot);
    });

    it('has a model for every kind that the flat game shows', () => {
        const hidden = Object.entries(flat.sprites?.kinds ?? {})
            .filter(([, look]) => look === null)
            .map(([kind]) => kind);
        for (const { id } of game.spec.kinds)
            expect([id, id in options.models]).toEqual([
                id,
                !hidden.includes(id),
            ]);
    });

    it('shows the same canyon when a place gets other rules', () => {
        const [, { spec }] = places.nodes;
        const at = { x: 34, y: 27 };
        const other = { ...spec, spawns: spec.spawns.slice(1) };
        expect(settingOf(other).land?.height(at)).toBe(
            settingOf(spec).land?.height(at),
        );
        expect(settingOf(spec).land?.height(at)).not.toBe(
            settingOf(places.nodes[0].spec).land?.height(at),
        );
    });

    it.each(places.nodes.map((place, i) => [place.id, place.spec, i] as const))(
        'puts rock where the rules have it in %s, and never in front of the beacon',
        (_, spec, i) => {
            const { land, way } = settingOf(spec);
            const height = (at: { x: number; y: number }) =>
                land?.height(at) ?? 0;
            for (const { kind, at } of spec.spawns) {
                if (kind === 'bank') expect(height(at)).toBeGreaterThan(0);
                if (kind === 'jam' || kind === 'ember')
                    expect(height(at)).toBeLessThan(0);
            }
            const ground = (at: { x: number; y: number }) =>
                Math.max(0, height(at));
            const chase = createChase(options.camera, way, ground);
            const game = createSimulation(spec);
            const bot = escort(i + 1);
            let now = game.snapshot();
            let hidden = 0;
            while (now.status === 'running' && now.tick < 3000) {
                bot(now, game.order, game.can);
                now = game.step(undefined);
                const at = (wanted: string) =>
                    now.entities.find(({ kind }) => kind === wanted)?.at;
                const own = at('beacon');
                const { eye } = chase.move(1 / 30, own, at('barge'));
                if (!own || now.tick % 5) continue;
                for (let part = 0.05; part < 1; part += 0.05) {
                    const spot = {
                        x: own.x + (eye.x - own.x) * part,
                        y: own.y + (eye.y - own.y) * part,
                    };
                    if (ground(spot) > 1 + (eye.z - 1) * part) hidden++;
                }
            }
            expect(now.status).toBe('won');
            expect(hidden).toBe(0);
        },
    );
});
