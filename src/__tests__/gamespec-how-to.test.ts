/** @jest-environment jsdom */
import {
    type HowTo,
    checkHowTo,
    createHowTo,
    showHand,
} from '../gamespec/howTo';
import { createMenu } from '../gamespec/menu';
import type { Picture } from '../gamespec/sprites';

const pictures: Record<string, Picture> = {
    bee: { circle: '#fc3' },
    flower: { pixels: ['.p.', 'pyp', '.p.'], colors: { p: '#f8b', y: '#fd4' } },
    hive: { file: 'data:image/svg+xml,%3Csvg%2F%3E', smooth: true },
    thorn: { ring: '#253' },
};
const howTo: HowTo = {
    hand: 'stick',
    hero: 'bee',
    do: 'Slide anywhere',
    get: { pictures: ['flower', 'hive'], words: 'Flowers, then home' },
    avoid: { pictures: ['thorn'], words: 'Watch out' },
    say: 'Fly to the flowers. Then bring everyone home.',
};

describe('how to play in three pictures', () => {
    // jsdom has no canvas to draw on.
    beforeAll(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
    });
    afterEach(() => document.body.replaceChildren());

    it('draws what to do, what to get and what to keep away from', () => {
        const { element } = createHowTo(howTo, pictures);
        const steps = [...element.querySelectorAll('li')];
        expect(
            steps.map((step) => step.querySelector('b')?.textContent),
        ).toEqual(['Slide anywhere', 'Flowers, then home', 'Watch out']);
        // The hand and the hero, then the hero and both things to get, then the danger alone.
        expect(steps[0].querySelectorAll('[data-hand=stick]')).toHaveLength(1);
        expect(
            steps[1].querySelectorAll('[data-row] > :not([data-next])'),
        ).toHaveLength(3);
        expect(steps[1].querySelectorAll('[data-next]')).toHaveLength(2);
        expect(steps[2].querySelectorAll('[data-next]')).toHaveLength(0);
        // A tick and a cross that differ in shape, not only in color.
        expect(steps[1].querySelector('[data-mark] circle')).not.toBeNull();
        expect(steps[2].querySelector('[data-mark] rect')).not.toBeNull();
        expect(steps[0].querySelector('[data-mark]')).toBeNull();
    });

    it('draws a stopwatch beside what to get, with the seconds on it', () => {
        const { element } = createHowTo({ ...howTo, seconds: 5 }, pictures);
        const steps = [...element.querySelectorAll('li')];
        expect(steps[1].querySelector('[data-clock] text')?.textContent).toBe(
            '5',
        );
        expect(steps[1].dataset.timed).toBe('');
        expect(steps[0].dataset.timed).toBeUndefined();
        expect(() => checkHowTo({ ...howTo, seconds: 0 }, pictures)).toThrow(
            /seconds/,
        );
        expect(() => checkHowTo({ ...howTo, seconds: 100 }, pictures)).toThrow(
            /seconds/,
        );
        expect(() => checkHowTo({ ...howTo, seconds: 2.5 }, pictures)).toThrow(
            /seconds/,
        );
    });

    it('draws a button and what it does as a fourth picture, before the danger', () => {
        const press = {
            pictures: ['bee', 'thorn'],
            words: 'Buzz scares thorns',
        };
        const { element } = createHowTo({ ...howTo, press }, pictures, {
            button: '#f07818',
        });
        const list = element.querySelector('ol') as HTMLElement;
        const steps = [...element.querySelectorAll('li')];
        expect(list.dataset.steps).toBe('4');
        expect(list.style.getPropertyValue('--how-to-button')).toBe('#f07818');
        expect(
            steps.map((step) => step.querySelector('b')?.textContent),
        ).toEqual([
            'Slide anywhere',
            'Flowers, then home',
            'Buzz scares thorns',
            'Watch out',
        ]);
        expect(steps[2].querySelector('[data-press]')).not.toBeNull();
        expect(steps[2].querySelectorAll('[data-next]')).toHaveLength(2);
        expect(steps[2].querySelector('[data-mark] circle')).not.toBeNull();
        expect(
            createHowTo(howTo, pictures).element.querySelector('ol')?.dataset
                .steps,
        ).toBe('3');
        expect(() =>
            checkHowTo(
                { ...howTo, press: { pictures: ['nobody'], words: 'Buzz' } },
                pictures,
            ),
        ).toThrow(/press names the picture nobody/);
    });

    it('swaps the pictures for the words and back', () => {
        const how = createHowTo(howTo, pictures, { words: 'All the rules.' });
        const list = how.element.querySelector('ol') as HTMLElement;
        const words = how.element.querySelector(
            '[data-how-to-more]',
        ) as HTMLElement;
        expect([list.hidden, words.hidden]).toEqual([false, true]);
        expect(how.more()).toBe(true);
        expect([list.hidden, words.hidden]).toEqual([true, false]);
        expect(words.textContent).toBe('All the rules.');
        expect(how.more()).toBe(false);
        expect([list.hidden, words.hidden]).toEqual([false, true]);
    });

    it('gives whoever hears the page every word, and the hand follows its control', () => {
        const how = createHowTo(howTo, pictures, { words: 'All the rules.' });
        const read = how.element.querySelector('[data-how-to-read]');
        expect(read?.textContent).toBe('All the rules.');
        expect(
            how.element.querySelector('ol')?.getAttribute('aria-hidden'),
        ).toBe('true');
        // While the words show, they are not read twice.
        how.more();
        expect((read as HTMLElement).hidden).toBe(true);

        const control = document.createElement('div');
        let left = 100;
        control.getBoundingClientRect = () =>
            ({ left, top: 0, width: 100, height: 100 }) as DOMRect;
        document.body.append(control);
        const done = showHand('stick', control);
        const hand = document.querySelector('[data-hand]')
            ?.parentElement as HTMLElement;
        expect(hand.style.left).toBe('100px');
        left = 300;
        dispatchEvent(new Event('resize'));
        expect(hand.style.left).toBe('300px');
        done();
    });

    it('refuses a picture that is missing, and too many words', () => {
        expect(() => checkHowTo({ ...howTo, hero: 'wasp' }, pictures)).toThrow(
            /wasp/,
        );
        expect(() =>
            checkHowTo(
                { ...howTo, do: 'Push the stick to fly around' },
                pictures,
            ),
        ).toThrow(/one to four words/);
        expect(() =>
            checkHowTo(
                {
                    ...howTo,
                    get: { pictures: ['flower', 'hive', 'bee'], words: 'All' },
                },
                pictures,
            ),
        ).toThrow(/one to 2 pictures/);
        expect(() =>
            checkHowTo({ ...howTo, say: 'word '.repeat(17) }, pictures),
        ).toThrow(/16 words/);
        expect(() =>
            checkHowTo({ ...howTo, hand: 'wave' as 'tap' }, pictures),
        ).toThrow(/hand/);
    });

    it('takes the hand away at the first touch', () => {
        const control = document.createElement('div');
        document.body.append(control);
        showHand('flick', control);
        expect(document.querySelectorAll('[data-hand=flick]')).toHaveLength(1);
        dispatchEvent(new Event('pointerdown'));
        expect(document.querySelectorAll('[data-hand]')).toHaveLength(0);
    });

    it('puts a sign on a menu button for a player who cannot read its name', () => {
        const menu = createMenu(document.body);
        menu.show({
            title: 'Bees',
            actions: [
                { label: 'Play', icon: 'play', press() {} },
                { label: 'Listen', icon: 'listen', small: true, press() {} },
                { label: 'Sound: on', small: true, press() {} },
            ],
        });
        const signs = [...document.querySelectorAll('button')].map(
            (button) => button.dataset.icon,
        );
        expect(signs).toEqual(['play', 'listen', undefined]);
    });
});
