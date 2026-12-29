/** Pictures of what later meadows bring. */
import { type Look, svgPicture } from '../../src/gamespec/sprites';
import { WAY_NAMES } from './later';

const toadstool = svgPicture(
    80,
    80,
    `<ellipse cx="41" cy="45" rx="37" ry="33" fill="#122f2c" opacity=".4"/><circle cx="40" cy="38" r="35" fill="#e2574c" stroke="#7d2430" stroke-width="2.500"/><path d="M12 27c7-14 21-20 33-18" stroke="#ff9d8d" stroke-width="5" stroke-linecap="round" fill="none"/><g fill="#fff4e0"><circle cx="40" cy="34" r="8"/><circle cx="20" cy="42" r="5.500"/><circle cx="58" cy="25" r="5"/><circle cx="60" cy="48" r="6.500"/><circle cx="35" cy="59" r="5.500"/><circle cx="25" cy="21" r="3.500"/></g>`,
);
const spokes = Array.from({ length: 8 }, (_, i) => {
    const turn = (i * Math.PI) / 4 + 0.2;
    return `M40 40 ${40 + 37 * Math.cos(turn)} ${40 + 37 * Math.sin(turn)}`;
}).join('');
const ring = (radius: number) =>
    `M${Array.from({ length: 8 }, (_, i) => {
        const turn = (i * Math.PI) / 4 + 0.2;
        return `${40 + radius * Math.cos(turn)} ${
            40 + radius * Math.sin(turn)
        }`;
    }).join('L')}Z`;
const web = svgPicture(
    80,
    80,
    `<circle cx="40" cy="40" r="35" fill="#dff1f5" opacity=".13"/><path d="${spokes}${ring(
        10,
    )}${ring(20)}${ring(
        31,
    )}" fill="none" stroke="#e9f6f8" stroke-width="1.500" opacity=".85"/><g fill="#fff"><circle cx="58" cy="35" r="1.800"/><circle cx="29" cy="55" r="1.800"/><circle cx="35" cy="12" r="1.800"/></g><circle cx="40" cy="40" r="5" fill="#ffc93c" stroke="#a8641a" stroke-width="1.200"/>`,
);
/** Spines all around, and a nose, eyes and feet. */
const hedgehog = (step: number) =>
    svgPicture(
        64,
        52,
        `<ellipse cx="30" cy="42" rx="25" ry="8" fill="#122f2c" opacity=".35"/><g fill="#f0c49a" stroke="#4a2c22" stroke-width="1.500"><ellipse cx="${
            20 + step
        }" cy="44" rx="5" ry="3.500"/><ellipse cx="${
            40 - step
        }" cy="44" rx="5" ry="3.500"/><path d="M38 22c12 0 20 8 24 14-4 6-14 8-24 8Z"/></g><g fill="#7a4b52" stroke="#35183a" stroke-width="1">${Array.from(
            { length: 13 },
            (_, i) =>
                `<path d="m20 16 5-14 5 14Z" transform="rotate(${
                    -118 + i * 16
                } 26 28)"/>`,
        ).join(
            '',
        )}</g><path d="M5 40C2 20 16 9 29 10c13 1 18 12 16 31-12 5-28 5-40-1Z" fill="#5b2f52" stroke="#35183a" stroke-width="2"/><circle cx="50" cy="31" r="2.500" fill="#2a1712"/><circle cx="61" cy="36" r="3" fill="#2a1712"/>`,
    );
/** Closed, with golden light at the tips of its leaves. */
const bud = svgPicture(
    80,
    80,
    `<ellipse cx="41" cy="46" rx="33" ry="28" fill="#122f2c" opacity=".4"/><g fill="#4f9a58" stroke="#23563a" stroke-width="2">${[
        0, 72, 144, 216, 288,
    ]
        .map(
            (turn) =>
                `<path d="M40 40C26 28 28 10 40 3c12 7 14 25 0 37Z" transform="rotate(${turn} 40 40)"/>`,
        )
        .join(
            '',
        )}</g><g fill="#f49abb" stroke="#99415f" stroke-width="1.500">${[
        36, 108, 180, 252, 324,
    ]
        .map(
            (turn) =>
                `<path d="M40 40c-10-7-10-19 0-26 10 7 10 19 0 26Z" transform="rotate(${turn} 40 40)"/>`,
        )
        .join(
            '',
        )}</g><circle cx="40" cy="40" r="8" fill="#ffc93c" stroke="#a8641a" stroke-width="1.500"/>`,
);
const tickled = svgPicture(
    80,
    80,
    `<circle cx="40" cy="40" r="36" fill="none" stroke="#ffe680" stroke-width="4" stroke-dasharray="9 10"/>`,
);
const bear = svgPicture(
    72,
    72,
    `<ellipse cx="37" cy="42" rx="31" ry="28" fill="#122f2c" opacity=".35"/><g fill="#8a5a3a" stroke="#40261a" stroke-width="2.500"><circle cx="16" cy="16" r="9"/><circle cx="56" cy="16" r="9"/><circle cx="36" cy="37" r="28"/></g><g fill="#d9a878"><circle cx="16" cy="16" r="4"/><circle cx="56" cy="16" r="4"/><ellipse cx="36" cy="46" rx="14" ry="11"/></g><g fill="#2a1712"><circle cx="25" cy="32" r="3.500"/><circle cx="47" cy="32" r="3.500"/><ellipse cx="36" cy="41" rx="5" ry="3.500"/></g><path d="M36 44v5m-7 1c3 4 11 4 14 0" stroke="#2a1712" stroke-width="2.500" fill="none" stroke-linecap="round"/><path d="M42 53c5 1 8 5 6 9" stroke="#ffb81f" stroke-width="5" stroke-linecap="round" fill="none"/>`,
);
const raided = svgPicture(
    60,
    60,
    `<ellipse cx="30" cy="50" rx="27" ry="7" fill="#193f35" opacity=".3"/><path d="M9 43C6 35 13 12 25 8c16-5 25 23 26 35Z" fill="#b9854a" stroke="#734d2c" stroke-width="2"/><path d="M16 20h28M12 28h36M10 37h40M11 44h38" stroke="#93622a" stroke-width="3"/><path d="m20 18 20 24m0-24L20 42" stroke="#e2574c" stroke-width="6" stroke-linecap="round"/>`,
);
/** Over the hive, so its lower half is empty. */
const balloon = svgPicture(
    80,
    160,
    `<path d="M26 58 30 80m24-22-4 22" stroke="#63482c" stroke-width="2"/><path d="M40 3c20 0 31 14 31 29 0 14-12 23-19 29H28C21 55 9 46 9 32 9 17 20 3 40 3Z" fill="#f4697a" stroke="#7d2430" stroke-width="2.500"/><path d="M40 4c-9 8-12 18-12 28 0 12 4 21 6 28h12c2-7 6-16 6-28 0-10-3-20-12-28Z" fill="#fff0d6"/>`,
);
/** Red, narrow and pointed, so that nobody takes it for one of hers. */
const wasp = (wing: number) =>
    svgPicture(
        56,
        40,
        `<g fill="#dfe9f2" stroke="#46232c" stroke-width="1.500"><ellipse cx="24" cy="${wing}" rx="6" ry="9" transform="rotate(-25 24 ${wing})"/><ellipse cx="33" cy="${wing}" rx="6" ry="9" transform="rotate(-15 33 ${wing})"/></g><path d="m1 26 12-6v11Z" fill="#46232c"/><ellipse cx="24" cy="25" rx="15" ry="8.500" fill="#ff5a47" stroke="#46232c" stroke-width="2"/><path d="M18 17.500v15m7-16v17m7-15v13" stroke="#46232c" stroke-width="3.500"/><circle cx="44" cy="23" r="7.500" fill="#ff5a47" stroke="#46232c" stroke-width="2"/><path d="m42 19 7 3" stroke="#46232c" stroke-width="2"/><circle cx="46.500" cy="23.500" r="2" fill="#46232c"/>`,
    );
/** Your queen's shape in the colors of the night, with a crown of spikes. */
const rival = (wing: number) =>
    svgPicture(
        48,
        44,
        `<g stroke="#1d0f33" stroke-width="2"><ellipse cx="17" cy="${wing}" rx="10" ry="7.500" fill="#cdb8ff"/><ellipse cx="29" cy="${wing}" rx="10" ry="7.500" fill="#cdb8ff"/></g><ellipse cx="24" cy="29" rx="19" ry="12.500" fill="#7a3fd1" stroke="#1d0f33" stroke-width="3"/><path d="M15 19v20m9-22v24" stroke="#1d0f33" stroke-width="5"/><path d="m31 24 8 3" stroke="#1d0f33" stroke-width="2.500"/><circle cx="36" cy="29" r="3" fill="#ff5f8f"/><path d="m27 17-5-13 7 6 3-10 4 9 8-6-4 14Z" fill="#ff5f8f" stroke="#1d0f33" stroke-width="2" stroke-linejoin="round"/>`,
    );
const drone = (wing: number) =>
    svgPicture(
        48,
        40,
        `<ellipse cx="18" cy="${wing}" rx="9" ry="7" fill="#d9ccff"/><ellipse cx="30" cy="${wing}" rx="9" ry="7" fill="#e6dcff"/><ellipse cx="24" cy="25" rx="18" ry="12" fill="#a06bf0"/><path d="M17 15v20m9-21v23" stroke="#4a2390" stroke-width="5"/><circle cx="35" cy="23" r="2.500" fill="#2a1252"/>`,
    );
const TURNS = { right: 0, down: 90, left: 180, up: 270 };
const breeze = (turn: number) =>
    svgPicture(
        100,
        100,
        `<g transform="rotate(${turn} 50 50)" fill="none" stroke="#eefaff" stroke-width="2.500" stroke-linecap="round" opacity=".5"><path d="M6 34h58c14 0 14-18 2-18-7 0-9 6-6 10M14 50h70c14 0 14 18 2 18-7 0-9-6-6-10M4 66h44c12 0 12 16 2 16"/></g>`,
    );

export const laterPictures = {
    toadstool,
    web,
    hedgehog: hedgehog(2),
    hedgehogStep: hedgehog(-2),
    bud,
    tickled,
    bear,
    raided,
    balloon,
    wasp: wasp(11),
    waspUp: wasp(8),
    rival: rival(11.5),
    rivalUp: rival(9),
    drone: drone(9.5),
    droneUp: drone(7.5),
    ...Object.fromEntries(
        WAY_NAMES.map((way) => [`breeze_${way}`, breeze(TURNS[way])]),
    ),
};
const walks: Look = {
    pictures: ['hedgehog', 'hedgehogStep'],
    every: 5,
    size: 1.45,
    faces: 'right',
};
export const laterLooks = {
    ground: {
        toadstool: { pictures: ['toadstool'], size: 1.15 },
        web: { pictures: ['web'], size: 1.1 },
        bud: { pictures: ['bud'], size: 0.8 },
    },
    above: {
        hedgehog1: walks,
        hedgehog2: walks,
        raided: { pictures: ['raided'], size: 1.4 },
        bear: { pictures: ['bear'], size: 1 },
        wasp: {
            pictures: ['wasp', 'waspUp'],
            every: 2,
            size: 1.9,
            faces: 'right',
        } as Look,
        drone: {
            pictures: ['drone', 'droneUp'],
            every: 2,
            size: 1.7,
            faces: 'right',
            sways: 0.6,
        } as Look,
        rival: {
            pictures: ['rival', 'rivalUp'],
            every: 2,
            size: 3.4,
            faces: 'right',
            glow: '#c04dff',
        } as Look,
        ...Object.fromEntries(
            WAY_NAMES.map((way) => [
                `breeze_${way}`,
                { pictures: [`breeze_${way}`], size: 4 },
            ]),
        ),
    },
    statuses: {
        tickled: { pictures: ['tickled'], size: 0.9 },
        aloft: { pictures: ['balloon'], size: 3 },
    },
};
