import { game as flat } from '../sheepdog/game';
import { game, options } from './game';

test('plays by the very rules of the flat game', () => {
    const { title, scene3d, ...rest } = game;
    const { title: flatTitle, ...flatRest } = flat;
    expect(rest).toEqual(flatRest);
    expect(game.spec).toBe(flat.spec);
    expect(game.next).toBe(flat.next);
});

test('has a model for every kind that the flat game shows', () => {
    const kinds = flat.sprites?.kinds ?? {};
    for (const { id } of game.spec.kinds)
        expect([id, id in options.models]).toEqual([id, kinds[id] !== null]);
});
