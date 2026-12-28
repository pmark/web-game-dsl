/** @jest-environment jsdom */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { GameDefinition } from '../../scaffold/definition';
import { steersBy } from '../../scaffold/steer';
import { createJoystick } from '../gamespec/joystick';

const demos = join(process.cwd(), 'demos');

/** The games whose kind goes to the finger, and why the guide lets them. */
const FINGER = {
    'brass-parade': 'slides along one line',
    'hen-weather': 'slides along one line',
    'rose-window': 'slides along one line',
    'ember-rain': 'goes to a tap',
    pond: 'goes to a tap',
};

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
    expect(joystick).toEqual([
        'chain-reaction',
        'courier',
        'ducks-in-a-row',
        'honey-hurry',
        'huddle',
        'paint-tag',
        'ring-out',
        'sheepdog',
    ]);
});

describe('the joystick', () => {
    function open(steady = false) {
        const area = document.createElement('main');
        document.body.replaceChildren(area);
        let playing = true;
        const joystick = createJoystick({
            area,
            steady,
            playing: () => playing,
        });
        const button = document.createElement('button');
        area.append(button);
        const send = (type: string, x: number, on: Element = area) => {
            const event = new MouseEvent(type, {
                bubbles: true,
                cancelable: true,
                clientX: x,
            });
            Object.assign(event, { pointerId: 1 });
            on.dispatchEvent(event);
            return event;
        };
        const ring = document.querySelector<HTMLElement>('[data-joystick]');
        return {
            joystick,
            button,
            send,
            ring: ring as HTMLElement,
            stop: () => {
                playing = false;
            },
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
});
