/** @jest-environment jsdom */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createBest } from '../gamespec/arcade';
import { createGhosts } from '../gamespec/ghosts';
import { createPlayerButton } from '../gamespec/playerPicker';
import {
    type Look,
    addPlayer,
    adoptSave,
    changeLook,
    choosePlayer,
    readPlayers,
    removePlayer,
} from '../gamespec/players';
import { openRecord } from '../gamespec/record';

const frog: Look = { animal: 'frog', color: 'blue', extra: 'crown' };
const whale: Look = { animal: 'whale', color: 'red', extra: 'bow' };

beforeEach(() => {
    localStorage.clear();
    choosePlayer('first');
    localStorage.clear();
});
afterEach(() => jest.restoreAllMocks());

const block = () => {
    for (const name of ['getItem', 'setItem'] as const)
        jest.spyOn(Storage.prototype, name).mockImplementation(() => {
            throw new Error('blocked');
        });
};

describe('players', () => {
    test('a game by itself saves for one player that nobody had to make', () => {
        openRecord('game').write({ coins: 3 });
        expect(readPlayers().players).toHaveLength(1);
        expect(Object.keys(localStorage)).toEqual(['gamespec-record-game']);
    });

    test('each has progress of their own in every game, and finds it again', () => {
        createBest('a').offer(10);
        openRecord('b').write({ coins: 3 });
        createGhosts('c').offer(1, [0, 0, 1, 1]);
        const { id } = readPlayers().now;
        addPlayer(frog);
        expect(readPlayers().now.look).toEqual(frog);
        expect(createBest('a').read()).toBe(0);
        expect(openRecord('b').read()).toBeUndefined();
        expect(createGhosts('c').read(1)).toBeUndefined();
        createBest('a').offer(4);
        choosePlayer(id);
        expect(createBest('a').read()).toBe(10);
        expect(openRecord('b').read()).toEqual({ coins: 3 });
        expect(createGhosts('c').read(1)).toEqual([0, 0, 1, 1]);
    });

    test('a game that is open goes on saving for whoever began it', () => {
        const best = createBest('a');
        addPlayer(frog);
        best.offer(7);
        expect(createBest('a').read()).toBe(0);
        choosePlayer('first');
        expect(createBest('a').read()).toBe(7);
    });

    test('a page isn’t moved to another player by another page', () => {
        addPlayer(frog);
        const { id } = readPlayers().now;
        const list = JSON.parse(
            localStorage.getItem('gamespec-players') ?? '{}',
        );
        localStorage.setItem(
            'gamespec-players',
            JSON.stringify({ ...list, now: 'first' }),
        );
        expect(readPlayers().now.id).toBe(id);
    });

    test('someone who was removed on another page leaves nothing behind', () => {
        addPlayer(frog);
        const best = createBest('a');
        removePlayer(readPlayers().now.id);
        best.offer(9);
        expect(best.read()).toBe(9);
        expect(Object.keys(localStorage)).toEqual(['gamespec-players']);
    });

    test('one damaged entry costs the others nothing', () => {
        addPlayer(frog);
        const list = JSON.parse(
            localStorage.getItem('gamespec-players') ?? '{}',
        );
        localStorage.setItem(
            'gamespec-players',
            JSON.stringify({ ...list, players: [null, {}, ...list.players] }),
        );
        expect(readPlayers().players).toHaveLength(2);
        expect(readPlayers().now.look).toEqual(frog);
    });

    test('an old save that can’t be moved still counts', () => {
        localStorage.setItem('full', '12');
        const full = jest
            .spyOn(Storage.prototype, 'setItem')
            .mockImplementation(() => {
                throw new Error('full');
            });
        adoptSave('full', 'best', 'full');
        full.mockRestore();
        expect(createBest('full').offer(5)).toBe(false);
        expect(createBest('full').offer(20)).toBe(true);
        expect(localStorage.getItem('gamespec-best-full')).toBe('20');
    });

    test('no two look the same', () => {
        addPlayer(frog);
        addPlayer(frog);
        addPlayer({ ...frog, extra: 'bow' });
        expect(readPlayers().players).toHaveLength(3);
    });

    test('someone made before stickers gets one, and nobody ends up looking the same', () => {
        const old = (id: string, extra: string) => ({
            id,
            look: { animal: 'fox', color: 'yellow', extra },
        });
        localStorage.setItem(
            'gamespec-players',
            JSON.stringify({
                v: 1,
                players: [
                    old('first', 'none'),
                    old('b', 'crown'),
                    old('c', ''),
                ],
                now: 'first',
            }),
        );
        const stickers = () => readPlayers().players.map((p) => p.look.extra);
        expect(stickers()).toEqual(['bow', 'crown', 'hat']);
        // They keep it, whatever happens to the others.
        removePlayer('b');
        expect(stickers()).toEqual(['bow', 'hat']);
    });

    test('a new look keeps the progress, and can’t be someone else’s', () => {
        createBest('a').offer(10);
        addPlayer(frog);
        changeLook('first', frog);
        expect(readPlayers().players[0].look.animal).toBe('fox');
        changeLook('first', whale);
        expect(readPlayers().players.map(({ look }) => look)).toEqual([
            whale,
            frog,
        ]);
        expect(readPlayers().now.look).toEqual(frog);
        choosePlayer('first');
        expect(createBest('a').read()).toBe(10);
    });

    test('removing one takes everything they saved, and nothing else', () => {
        localStorage.setItem('gamespec-muted', 'yes');
        localStorage.setItem('someone-else', '1');
        createBest('a').offer(10);
        addPlayer(frog);
        createBest('a').offer(4);
        removePlayer('first');
        expect(readPlayers().players.map(({ look }) => look)).toEqual([frog]);
        expect(createBest('a').read()).toBe(4);
        expect(localStorage.getItem('gamespec-best-a')).toBeNull();
        expect(localStorage.getItem('gamespec-muted')).toBe('yes');
        expect(localStorage.getItem('someone-else')).toBe('1');
        // The last one stays.
        removePlayer(readPlayers().now.id);
        expect(readPlayers().players).toHaveLength(1);
        expect(createBest('a').read()).toBe(4);
    });

    test('a damaged list doesn’t lose the first player’s progress', () => {
        createBest('a').offer(10);
        for (const text of ['{oh', 'null', '{"players":[]}']) {
            localStorage.setItem('gamespec-players', text);
            expect(readPlayers().now.id).toBe('first');
            expect(createBest('a').read()).toBe(10);
        }
    });

    test('a picture that this version doesn’t have costs nobody their progress', () => {
        addPlayer(frog);
        createBest('a').offer(4);
        const text = localStorage.getItem('gamespec-players') ?? '';
        localStorage.setItem(
            'gamespec-players',
            text.replace('frog', 'dodo').replace('crown', 'monocle'),
        );
        expect(readPlayers().now.look).toEqual({
            animal: 'fox',
            color: 'blue',
            extra: 'crown',
        });
        expect(createBest('a').read()).toBe(4);
    });

    test('where nothing may be stored, it lasts until the page closes', () => {
        block();
        createBest('blocked').offer(3);
        expect(createBest('blocked').read()).toBe(3);
        addPlayer(whale);
        expect(readPlayers().now.look).toEqual(whale);
        expect(createBest('blocked').read()).toBe(0);
        removePlayer(readPlayers().now.id);
        expect(createBest('blocked').read()).toBe(3);
    });

    test('what a game stored by itself goes to the first player, once', () => {
        localStorage.setItem('old', '12');
        addPlayer(frog);
        adoptSave('old', 'best', 'game');
        expect(createBest('game').read()).toBe(0);
        choosePlayer('first');
        expect(createBest('game').read()).toBe(12);
        createBest('game').offer(20);
        adoptSave('old', 'best', 'game');
        expect(createBest('game').read()).toBe(20);
        expect(localStorage.getItem('old')).toBeNull();
    });
});

describe('the picker', () => {
    // jsdom has no dialogs.
    beforeEach(() => {
        document.body.replaceChildren();
        HTMLDialogElement.prototype.showModal = () => {};
        HTMLDialogElement.prototype.close = function close() {
            this.dispatchEvent(new Event('close'));
        };
    });
    const press = (label: string) => {
        const found = [...document.querySelectorAll('button')].find(
            (button) =>
                (button.getAttribute('aria-label') ?? button.textContent) ===
                label,
        );
        if (!found) throw new Error(`No button "${label}"`);
        found.click();
    };

    test('makes a new player in three taps, and changes back in one', () => {
        const changed = jest.fn();
        const button = createPlayerButton(changed);
        document.body.append(button);
        expect(button.textContent).toBe('🦊👑Fox');
        button.click();
        press('New player');
        press('Yellow frog');
        press('Blue frog');
        press('Blue frog with crown');
        expect(readPlayers().now.look).toEqual(frog);
        expect(button.textContent).toBe('🐸👑Frog');
        expect(changed).toHaveBeenCalledTimes(1);
        button.click();
        press('Yellow fox with crown');
        expect(button.textContent).toBe('🦊👑Fox');
        expect(changed).toHaveBeenCalledTimes(2);
        // Closing it changes nothing.
        button.click();
        press('Close');
        expect(changed).toHaveBeenCalledTimes(2);
        expect(document.querySelector('dialog')).toBeNull();
    });

    test('changes a look with the brush, one thing at a time', () => {
        const changed = jest.fn();
        const button = createPlayerButton(changed);
        document.body.append(button);
        button.click();
        press('Change Yellow fox with crown');
        expect(
            document
                .querySelector('[aria-current]')
                ?.getAttribute('aria-label'),
        ).toBe('Yellow fox with crown');
        press('Yellow fox with crown');
        press('Purple fox with crown');
        press('Purple fox with heart');
        expect(readPlayers().players).toEqual([
            {
                id: 'first',
                look: { animal: 'fox', color: 'purple', extra: 'heart' },
            },
        ]);
        press('Close');
        expect(button.textContent).toBe('🦊💜Fox');
        // The same person plays on.
        expect(changed).not.toHaveBeenCalled();
    });

    test('asks before it removes a player', () => {
        addPlayer(frog);
        const button = createPlayerButton(() => {});
        document.body.append(button);
        button.click();
        press('Remove a player');
        press('Blue frog with crown');
        press('Keep Frog');
        expect(readPlayers().players).toHaveLength(2);
        press('Remove a player');
        press('Blue frog with crown');
        press('Remove');
        expect(readPlayers().players.map(({ id }) => id)).toEqual(['first']);
    });
});

test('every game saves for whoever plays, and never by itself', () => {
    const root = resolve(__dirname, '../..');
    const files = ['demos', 'scaffold', 'src/gamespec', 'template', 'site']
        .flatMap((folder) =>
            readdirSync(join(root, folder), { recursive: true }).map((name) =>
                join(folder, String(name)),
            ),
        )
        .filter((name) => /\.(tsx?|mjs|html)$/.test(name));
    const users = files.filter((name) =>
        /\b(localStorage|sessionStorage|indexedDB)\b/.test(
            readFileSync(join(root, name), 'utf8'),
        ),
    );
    // Whether the sound is on belongs to the device.
    expect(users.sort()).toEqual([
        'src/gamespec/players.ts',
        'src/gamespec/sound.ts',
    ]);
});
