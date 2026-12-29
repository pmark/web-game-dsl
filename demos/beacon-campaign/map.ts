/** The sea chart between the battles. */
import type { AreaMap } from '../../src/gamespec/areaMap';
import { svgPicture } from '../../src/gamespec/sprites';

/** An island with its shore, and something on it. */
const island = (land: string, on: string) =>
    svgPicture(
        100,
        100,
        `<ellipse cx="50" cy="66" rx="47" ry="29" fill="#2f8088"/><ellipse cx="50" cy="64" rx="42" ry="25" fill="#6fb9b0"/><path d="${land}" transform="translate(0 7)" fill="#835768"/><path d="${land}" fill="#f0c18a"/><path d="${land}" transform="translate(50 60) scale(.84) translate(-50 -61)" fill="#bf826b"/>${on}`,
    );

const wave = svgPicture(
    40,
    20,
    '<path d="M3 12c5-7 9-7 13 0 5-7 9-7 13 0M16 17c4-5 7-5 10 0" fill="none" stroke="#7fd0cc" stroke-width="2.200" stroke-linecap="round" opacity=".55"/>',
);
const rock = svgPicture(
    40,
    40,
    '<ellipse cx="20" cy="29" rx="18" ry="8" fill="#6fb9b0" opacity=".6"/><path d="M5 28 12 13l8-6 9 8 6 13Z" fill="#40325a"/><path d="M12 13l8-6 2 21H9Z" fill="#76506c"/>',
);

export const map: AreaMap = {
    rows: [
        '............',
        '.~.......^..',
        '............',
        '......L.....',
        '..^.........',
        '..........~.',
        '............',
        '............',
        '..S......B..',
        '............',
        '.....~......',
        '^..........~',
        '.....H......',
        '............',
        '............',
        '..........^.',
    ],
    legend: {
        '.': null,
        '~': { picture: wave, size: 1.6 },
        '^': { picture: rock, size: 1.7 },
        H: {
            place: 'harbor',
            size: 3.6,
            // Houses, and the lamp barge at the pier.
            picture: island(
                'M12 62C14 46 34 44 50 44s36 4 38 18-18 18-38 18-40-4-38-18Z',
                '<path d="M22 58V42l10-9 10 9v16Z" fill="#f6ead2"/><path d="m19 43 13-13 13 13Z" fill="#e0605a"/><path d="M44 62V38l11-11 11 11v24Z" fill="#fff6e0"/><path d="m40 40 15-16 15 16Z" fill="#b83a6b"/><path d="M52 50h7v12h-7ZM29 46h6v6h-6Z" fill="#7a3b3f"/><path d="M58 74h34c-2 8-6 11-10 11H67c-5 0-8-5-9-11Z" fill="#d98a4e"/><circle cx="75" cy="67" r="8" fill="#ffd36e"/><circle cx="75" cy="67" r="4" fill="#fffbe6"/>',
            ),
        },
        S: {
            place: 'shoals',
            size: 3.4,
            // A whirlpool between low rocks.
            picture: svgPicture(
                100,
                100,
                '<ellipse cx="50" cy="58" rx="47" ry="37" fill="#2f8088"/><ellipse cx="50" cy="58" rx="36" ry="28" fill="#0f3a55"/><g fill="none" stroke-linecap="round"><path d="M18 56c2-20 28-28 46-19 18 8 18 28 2 37-14 8-36 3-37-12-1-11 15-18 26-12 9 5 7 15-3 16" stroke="#bdf0e4" stroke-width="5"/><path d="M84 62c-4 18-28 28-48 20" stroke="#7fd0cc" stroke-width="4"/></g><path d="m2 74 9-20 11-6 9 24Z" fill="#40325a"/><path d="m11 54 11-6 1 25H8Z" fill="#a8736f"/><path d="m72 38 6-18 10-4 9 23Z" fill="#40325a"/><path d="m78 20 10-4 1 23H76Z" fill="#a8736f"/>',
            ),
        },
        B: {
            place: 'breakwater',
            size: 3.4,
            // A bent tree and gusts of wind.
            picture: island(
                'M10 64C10 50 26 50 40 46s48 2 50 18-20 16-40 16-40-2-40-16Z',
                '<path d="M40 64c0-16 2-24 14-32" stroke="#5a3f64" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M44 36c4-18 30-20 46-9-10 0-12 5-20 6 6 1 8 4 12 8-12 1-28 5-38-5Z" fill="#2f8f7a"/><g fill="none" stroke="#e4f7f0" stroke-width="4.500" stroke-linecap="round"><path d="M4 24h30c9 0 9-13 0-12"/><path d="M8 38h24"/></g><path d="m58 74 26-14 4 6-26 14Z" fill="#c99a74"/><path d="m62 60 20 18-5 5-19-18Z" fill="#8a5f5b"/>',
            ),
        },
        L: {
            place: 'lighthouse',
            size: 4,
            picture: island(
                'M14 66C14 52 34 52 50 50s36 2 36 16-18 14-36 14-36 0-36-14Z',
                '<path d="M50 18 4 4v26ZM50 18 96 4v26Z" fill="#ffe39b" opacity=".45"/><path d="m40 66 4-42h12l4 42Z" fill="#f6ead2"/><path d="m42.500 40 15-0 1 11H41.500Z" fill="#e0605a"/><path d="M41 24h18v4H41Z" fill="#5a3f64"/><path d="M44 12h12v12H44Z" fill="#ffd257"/><path d="m42 12 8-8 8 8Z" fill="#e0605a"/>',
            ),
        },
    },
    floor: '#1c566d',
    road: '#ffe0a3',
};
