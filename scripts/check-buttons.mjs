/**
 * Fails a game whose arcade buttons are out of line or cut off.
 *
 * `npm run check:fps` calls this for every game. It looks at the start screen,
 * the game and the Pause menu on several screens, each with the game's own
 * names and again with names of one, two and three lines. Each menu is also
 * tried with six buttons, more than any game should have.
 */
const SCREENS = [
    [390, 844],
    [390, 664],
    [375, 553],
    [320, 568],
    [844, 390],
    [568, 320],
    [820, 1180],
    [1280, 800],
];

/** Runs in the page. Returns what is wrong, in words. */
function inspect({ longNames, extra }) {
    const faults = [];
    const cabinet = document.querySelector('[data-cabinet]');
    if (!cabinet) return faults;
    const shown = (button) =>
        button.getClientRects().length &&
        getComputedStyle(button).visibility !== 'hidden';
    const all = '[data-push], [data-menu] [data-actions] button';
    const row =
        extra && [...cabinet.querySelectorAll('[data-actions]')].find(shown);
    const added = [];
    while (row && row.childElementCount < 6) {
        added.push(row.lastElementChild.cloneNode(true));
        row.append(added.at(-1));
    }
    // As a menu does when it is shown with this many.
    const crowded = cabinet.hasAttribute('data-crowded');
    if (row) cabinet.toggleAttribute('data-crowded', true);
    const buttons = [...cabinet.querySelectorAll(all)].filter(shown);
    const names = buttons.map((button) => button.innerHTML);
    if (longNames)
        for (const [i, button] of buttons.entries())
            button.textContent = ['Go', 'Watch the bot', 'One two three words'][
                i % 3
            ];
    const rings = buttons.map((button) => {
        const box = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        const ring = getComputedStyle(button, '::before');
        const name = button.textContent.trim();
        // The place of a ring can only be read while it leads a plain column.
        if (
            style.flexDirection !== 'column' ||
            !style.justifyContent.endsWith('start')
        )
            faults.push(`"${name}" has a layout of its own`);
        const size = Number.parseFloat(ring.height);
        const top =
            box.top +
            Number.parseFloat(style.borderTopWidth) +
            Number.parseFloat(style.paddingTop) +
            Number.parseFloat(ring.marginTop);
        // Six names, or longer ones, may need more room than there is.
        const bottom = longNames || extra ? top + size : box.bottom;
        if (
            top < -1 ||
            box.left < -1 ||
            box.right > innerWidth + 1 ||
            bottom > innerHeight + 1
        )
            faults.push(`"${name}" is cut off`);
        return { name, top, bottom: top + size, middle: top + size / 2 };
    });
    // Upright, all buttons are in one row. Beside the game there may be more.
    const oneRow = cabinet.dataset.screen === 'above';
    for (const [i, a] of rings.entries())
        for (const b of rings.slice(i + 1)) {
            const sameRow = oneRow || (a.top < b.bottom && b.top < a.bottom);
            const apart = Math.abs(a.middle - b.middle);
            if (sameRow && !(apart <= 1))
                faults.push(
                    `"${a.name}" and "${b.name}" are ${apart.toFixed(
                        0,
                    )} px out of line`,
                );
        }
    if (longNames)
        for (const [i, button] of buttons.entries())
            button.innerHTML = names[i];
    for (const button of added) button.remove();
    cabinet.toggleAttribute('data-crowded', crowded);
    return faults;
}

/** What is wrong with the buttons of the game at this address. */
export async function buttonFaults(browser, url) {
    const page = await browser.newPage();
    const faults = new Set();
    const look = async (moment) => {
        for (const [width, height] of SCREENS) {
            await page.setViewportSize({ width, height });
            // The cabinet measures itself after a change of size.
            await page.evaluate(
                () =>
                    new Promise((done) =>
                        requestAnimationFrame(() =>
                            requestAnimationFrame(() => setTimeout(done, 30)),
                        ),
                    ),
            );
            for (const longNames of [false, true])
                for (const extra of [false, true])
                    for (const fault of await page.evaluate(inspect, {
                        longNames,
                        extra,
                    }))
                        faults.add(`${moment}, ${width}x${height}: ${fault}`);
        }
    };
    try {
        await page.goto(url);
        await page.waitForTimeout(200);
        if (!(await page.locator('[data-cabinet]').count())) return [];
        await look('start');
        await page
            .locator('[data-actions] button:visible:enabled')
            .first()
            .click();
        await page.waitForTimeout(100);
        await look('play');
        const pause = page.locator('[data-part=pause]:visible');
        if (await pause.count()) {
            await pause.click({ timeout: 2000 }).catch(() => {});
            await look('pause');
        }
        return [...faults];
    } finally {
        await page.close();
    }
}
