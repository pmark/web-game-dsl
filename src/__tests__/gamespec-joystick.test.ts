/** @jest-environment jsdom */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { GameDefinition } from '../../scaffold/definition';
import { steersBy } from '../../scaffold/steer';
import { addPanelStick, createJoystick } from '../gamespec/joystick';
import { createSticks } from '../gamespec/pilot';

const demos = join(process.cwd(), 'demos');

/** The games whose kind goes to the finger, and why the guide lets them. */
const FINGER = { pond: 'goes to a tap' };

test('every character is led with the joystick, and only the listed games follow the finger', () => {
    const joystick: string[] = [];
    const finger: string[] = [];
    for (const name of readdirSync(demos)) {
        const file = join(demos, name, 'game.ts');
        if (!existsSync(file)) continue;
        const { game } = require(file) as { game?: GameDefinition };
        if (typeof game !== 'object' || !game.spec) continue;
        // The rules decide, so that a new default reaches every game.
        expect([name, game.steer]).toEqual([name, undefined]);
        const by = steersBy(game);
        if (by === 'gradual') joystick.push(name);
        if (by === 'finger') finger.push(name);
    }
    expect(finger).toEqual(Object.keys(FINGER).sort());
    expect(joystick).toEqual(['honey-hurry', 'sheepdog', 'sheepdog-3d']);
});

test('a button that is used with a tap leaves a character its joystick', () => {
    const { game } = require(join(demos, 'sheepdog/game.ts')) as {
        game: GameDefinition;
    };
    const tools = [{ command: 'bark', label: 'Bark', tap: {} }];
    expect(steersBy({ ...game, tools })).toBe('gradual');
});

describe('the joystick', () => {
    /** Ends the page of the test before, which still hears the keyboard. */
    let close = () => {};
    function open(steady = false, keys?: () => number) {
        close();
        const area = document.createElement('main');
        document.body.replaceChildren(area);
        let playing = true;
        const joystick = createJoystick({
            area,
            steady,
            keys,
            playing: () => playing,
        });
        const button = document.createElement('button');
        area.append(button);
        const send = (
            type: string,
            x: number,
            on: Element = area,
            pointerId = 1,
            more = {},
        ) => {
            const event = new MouseEvent(type, {
                bubbles: true,
                cancelable: true,
                clientX: x,
            });
            Object.assign(event, { pointerId, ...more });
            on.dispatchEvent(event);
            return event;
        };
        close = () => {
            playing = false;
        };
        const ring = document.querySelector<HTMLElement>('[data-joystick]');
        return {
            joystick,
            button,
            send,
            ring: ring as HTMLElement,
            stop: close,
        };
    }

    test('appears under a thumb, and steers only once it slides', () => {
        const { joystick, send, ring } = open();
        expect(joystick.read()).toBeUndefined();
        send('pointerdown', 100);
        joystick.draw();
        expect(ring.style.visibility).toBe('visible');
        expect(ring.style.transform).toBe('translate(100px, 0px)');
        expect(joystick.read()).toEqual({ x: 0, y: 0 });
        send('pointermove', 164);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
        joystick.release();
        expect(ring.style.visibility).toBe('hidden');
        expect(joystick.read()).toBeUndefined();
    });

    test('waits for a new press after a regrip, from a thumb and from a key', () => {
        const { joystick, send } = open();
        send('pointerdown', 100);
        send('pointermove', 164);
        joystick.regrip();
        send('pointermove', 180);
        expect(joystick.read()).toBeUndefined();
        send('pointerup', 180);
        send('pointerdown', 100);
        send('pointermove', 164);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
        send('pointerup', 164);
        const press = (type: string, repeat = false) =>
            window.dispatchEvent(
                new KeyboardEvent(type, { key: 'ArrowUp', repeat }),
            );
        press('keydown');
        expect(joystick.read()).toEqual({ x: 0, y: -1 });
        joystick.regrip();
        press('keydown', true);
        expect(joystick.read()).toBeUndefined();
        press('keyup');
        press('keydown');
        expect(joystick.read()).toEqual({ x: 0, y: -1 });
        press('keyup');
    });

    test('softens keys where the game says so, and never a thumb', () => {
        let hard = 1;
        const { joystick, send } = open(false, () => hard);
        const press = (type: string) =>
            window.dispatchEvent(new KeyboardEvent(type, { key: 'ArrowDown' }));
        press('keydown');
        expect(joystick.read()).toEqual({ x: 0, y: 1 });
        hard = 0.6;
        expect(joystick.read()).toEqual({ x: 0, y: 0.6 });
        press('keyup');
        send('pointerdown', 100);
        send('pointermove', 164);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
        send('pointerup', 164);
    });

    test('leans the stick on a cabinet, and shows none under a thumb on it', () => {
        const { joystick, send, ring } = open();
        const stick = addPanelStick(
            document.querySelector('main') as HTMLElement,
            0,
        );
        const ball = stick.lastElementChild as HTMLElement;
        stick.getBoundingClientRect = () =>
            ({ left: 0, right: 150, top: 0, bottom: 150 }) as DOMRect;
        send('pointerdown', 100);
        send('pointermove', 164);
        joystick.draw();
        expect(ring.style.visibility).not.toBe('visible');
        expect(ball.style.transform).toBe(
            'translate(calc(var(--stick, 108px) * 0.185), calc(var(--stick, 108px) * 0))',
        );
        joystick.release();
        expect(ball.style.transform).toBe(
            'translate(calc(var(--stick, 108px) * 0), calc(var(--stick, 108px) * 0))',
        );
    });

    test('shows a ring under a thumb that is not on the cabinet’s stick', () => {
        const { joystick, send, ring } = open();
        const stick = addPanelStick(
            document.querySelector('main') as HTMLElement,
            0,
        );
        stick.getBoundingClientRect = () =>
            ({ left: 0, right: 150, top: 0, bottom: 150 }) as DOMRect;
        send('pointerdown', 300);
        send('pointermove', 364);
        joystick.draw();
        expect(ring.style.visibility).toBe('visible');
        send('pointermove', 100);
        joystick.draw();
        // It slid over the stick, but this is still the thumb from elsewhere.
        expect(ring.style.visibility).toBe('visible');
        send('pointerup', 100);
        joystick.draw();
        expect(ring.style.visibility).toBe('hidden');
        // A second thumb takes over from one that rests on the stick.
        send('pointerdown', 75);
        joystick.draw();
        expect(ring.style.visibility).toBe('hidden');
        send('pointerdown', 300, undefined, 2);
        send('pointermove', 340, undefined, 2);
        joystick.draw();
        expect(ring.style.visibility).toBe('visible');
    });

    test('is slow for a small push, and speeds up on a curve to full speed', () => {
        const { joystick, send } = open();
        send('pointerdown', 0);
        const at = (part: number) => {
            send('pointermove', 64 * part);
            return joystick.read()?.x ?? 0;
        };
        const speeds = [0.08, 0.25, 0.5, 0.75, 1].map(at);
        expect(speeds[0]).toBeCloseTo(0);
        expect(speeds[1]).toBeLessThan(0.12);
        expect(speeds[2]).toBeGreaterThan(0.25);
        expect(speeds[2]).toBeLessThan(0.35);
        expect(speeds[4]).toBe(1);
        const gains = speeds.slice(2).map((speed, i) => speed - speeds[i + 1]);
        expect(gains).toEqual([...gains].sort((a, b) => a - b));
    });

    test('shows a new player once that a thumb slides anywhere, until they touch', () => {
        const { joystick, send, stop } = open();
        const stick = addPanelStick(
            document.querySelector('main') as HTMLElement,
            0,
        );
        const hand = () => document.querySelector('[data-hand=stick]');
        const menu = document.createElement('div');
        menu.dataset.menu = '';
        document.body.append(menu);
        joystick.draw();
        expect(hand()).toBeNull();
        menu.remove();
        joystick.draw();
        expect(document.querySelector('[data-says]')?.textContent).toBe(
            'Slide anywhere',
        );
        expect(stick.hasAttribute('data-shown')).toBe(true);
        send('pointerdown', 10);
        expect(hand()).toBeNull();
        expect(stick.hasAttribute('data-shown')).toBe(false);
        send('pointerup', 10);
        joystick.draw();
        expect(hand()).toBeNull();
        stop();
    });

    test('takes the hand away when play stops, and never shows it to a bot', () => {
        const first = open();
        first.joystick.draw();
        expect(document.querySelector('[data-hand]')).not.toBeNull();
        first.stop();
        first.joystick.draw();
        expect(document.querySelector('[data-hand]')).toBeNull();
        document.body.replaceChildren();
        let playing = true;
        const area = document.createElement('main');
        let person = false;
        const joystick = createJoystick({
            area,
            playing: () => playing,
            teaches: () => person,
        });
        joystick.draw();
        expect(document.querySelector('[data-hand]')).toBeNull();
        // Whoever plays after the bot is still shown it.
        person = true;
        joystick.draw();
        expect(document.querySelector('[data-hand]')).not.toBeNull();
        playing = false;
        joystick.draw();
    });

    test('stays with the first thumb while another finger taps, and goes to one that slides', () => {
        const { joystick, send } = open();
        send('pointerdown', 0);
        send('pointermove', 64);
        send('pointerdown', 300, undefined, 2);
        send('pointermove', 303, undefined, 2);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
        send('pointerup', 303, undefined, 2);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
        send('pointerdown', 300, undefined, 3);
        send('pointermove', 236, undefined, 3);
        expect(joystick.read()).toEqual({ x: -1, y: 0 });
        send('pointerup', 236, undefined, 3);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
    });

    test('forgets a thumb whose end was missed', () => {
        const { joystick, send } = open();
        const first = { pointerType: 'touch', isPrimary: true };
        send('pointerdown', 0, undefined, 1, first);
        send('pointermove', 64, undefined, 1, first);
        send('pointerdown', 200, undefined, 2, first);
        expect(joystick.read()).toEqual({ x: 0, y: 0 });
        send('pointerup', 200, undefined, 2, first);
        expect(joystick.read()).toBeUndefined();
    });

    test('hides while nothing is played, and leaves a menu its arrow keys', () => {
        const { joystick, send, ring, stop } = open();
        const arrow = () => {
            const key = new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
            });
            document.body.dispatchEvent(key);
            return key.defaultPrevented;
        };
        send('pointerdown', 0);
        send('pointermove', 64);
        joystick.draw();
        expect(ring.style.visibility).toBe('visible');
        stop();
        joystick.draw();
        expect(ring.style.visibility).toBe('hidden');
        // The thumb is still down for when the next level starts.
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
        joystick.release();
        expect(arrow()).toBe(false);
    });

    test('leaves buttons alone, and touches while nothing is played', () => {
        const { joystick, send, button, stop } = open();
        send('pointerdown', 10, button);
        expect(joystick.read()).toBeUndefined();
        expect(send('touchstart', 10, button).defaultPrevented).toBe(false);
        expect(send('touchstart', 10).defaultPrevented).toBe(true);
        stop();
        expect(send('touchstart', 10).defaultPrevented).toBe(false);
    });

    test('goes at full speed or not at all when it is steady', () => {
        const { joystick, send } = open(true);
        send('pointerdown', 0);
        send('pointermove', 10);
        expect(joystick.read()).toEqual({ x: 0, y: 0 });
        send('pointermove', 20);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
    });

    test('takes no letters from a field', () => {
        const { joystick } = open();
        const field = document.createElement('input');
        document.body.append(field);
        const type = (on: Element) =>
            on.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'd', bubbles: true }),
            );
        type(field);
        expect(joystick.read()).toBeUndefined();
        type(document.body);
        expect(joystick.read()).toEqual({ x: 1, y: 0 });
        joystick.release();
    });

    test('with two sticks, only the one that moves has the curve', () => {
        const area = document.createElement('main');
        document.body.replaceChildren(area);
        const { moves, aims } = createSticks(area, 64);
        for (const [pointerId, from] of [
            [1, 0],
            [2, 900],
        ])
            for (const [type, clientX] of [
                ['pointerdown', from],
                ['pointermove', from + 32],
            ] as const)
                area.dispatchEvent(
                    Object.assign(
                        new MouseEvent(type, { bubbles: true, clientX }),
                        { pointerId },
                    ),
                );
        expect(moves.read()?.x).toBeCloseTo(0.5 ** 1.6);
        expect(aims.read()?.x).toBe(0.5);
    });
});
