import { palettes } from './palettes';
import { MOST_STONES, createSea, scenes } from './sea';

const FRAME = 1 / 60;
const run = (sea: ReturnType<typeof createSea>, frames: number) => {
    for (let i = 0; i < frames; i++) sea.step(FRAME);
    return sea;
};
/** How many grains with a charge are near a place. */
function near(
    { grains }: ReturnType<typeof createSea>,
    x: number,
    y: number,
    charge?: number,
) {
    let found = 0;
    for (let i = 0; i < grains.count; i++)
        if (
            Math.hypot(grains.x[i] - x, grains.y[i] - y) < 60 &&
            (!charge || grains.charge[i] === charge)
        )
            found++;
    return found;
}
function open(grains = 3000) {
    const sea = createSea(grains);
    sea.resize(390, 760);
    return sea;
}

test('a well gathers grains and a spring clears them', () => {
    const before = near(open(), 195, 380);
    const well = open();
    well.add('well', 195, 380);
    expect(near(run(well, 120), 195, 380)).toBeGreaterThan(before * 2);
    const spring = open();
    spring.add('spring', 195, 380);
    expect(near(run(spring, 120), 195, 380)).toBeLessThan(before / 2);
});

test('magnets come in pairs and sort the grains', () => {
    const sea = open();
    for (const y of [220, 540])
        sea.add('magnet', 195, y, { pole: sea.nextPole() });
    expect(sea.stones.map(({ pole }) => pole)).toEqual([1, -1]);
    run(sea, 120);
    expect(near(sea, 195, 220, 1)).toBeGreaterThan(near(sea, 195, 220, -1) * 4);
    expect(near(sea, 195, 540, -1)).toBeGreaterThan(near(sea, 195, 540, 1) * 4);
});

test('wind carries grains along the line and dies down', () => {
    const sea = open();
    for (let x = 40; x <= 350; x += 18) sea.blow(x, 380, 260, 0);
    run(sea, 40);
    let speed = 0;
    let count = 0;
    for (let i = 0; i < sea.grains.count; i++)
        if (Math.abs(sea.grains.y[i] - 380) < 12) {
            speed += sea.grains.vx[i];
            count++;
        }
    expect(speed / count).toBeGreaterThan(120);
    run(sea, 60 * 17);
    expect(sea.gusts).toHaveLength(0);
});

test.each(scenes)('$name stays on the screen for a minute', (scene) => {
    const sea = open(400);
    scene.set(sea);
    sea.loose = true;
    expect(palettes[scene.palette]).toBeDefined();
    run(sea, 3600);
    for (const { x, y } of sea.stones) {
        expect(x).toBeGreaterThanOrEqual(sea.margin.side);
        expect(x).toBeLessThanOrEqual(sea.width - sea.margin.side);
        expect(y).toBeGreaterThanOrEqual(sea.margin.top);
        expect(y).toBeLessThanOrEqual(sea.height - sea.margin.bottom);
    }
    expect([...sea.grains.x, ...sea.grains.y].every(Number.isFinite)).toBe(
        true,
    );
});

test('stones that meet come apart, whoever holds one', () => {
    const sea = open(10);
    sea.loose = true;
    const held = sea.add('magnet', 195, 380, { pole: 1 });
    held.held = true;
    const other = sea.add('magnet', 250, 380, { pole: -1 });
    run(sea, 600);
    expect(held.x).toBe(195);
    expect(Math.hypot(other.x - 195, other.y - 380)).toBeGreaterThan(38);
});

test('only so many stones fit, and the oldest goes first', () => {
    const sea = open(10);
    const first = sea.add('well', 100, 100);
    for (let i = 0; i < MOST_STONES; i++) sea.add('whirl', 200, 200);
    expect(sea.stones).toHaveLength(MOST_STONES);
    expect(sea.stones).not.toContain(first);
    const held = sea.stones[0];
    held.held = true;
    sea.add('well', 100, 100);
    expect(sea.stones).toContain(held);
    expect(sea.stones).toHaveLength(MOST_STONES);
});

test('turning the phone keeps everything in its place', () => {
    const sea = open(10);
    sea.add('well', 195, 380);
    sea.fingers.set(1, { x: 390, y: 190, pull: 1, core: 1 });
    sea.resize(760, 390);
    expect(sea.stones[0]).toMatchObject({
        x: expect.closeTo(380),
        y: expect.closeTo(195),
    });
    expect(sea.fingers.get(1)).toMatchObject({
        x: expect.closeTo(760),
        y: expect.closeTo(97.5),
    });
});
