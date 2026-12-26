/** Colors run from still to fast. Each charge has a run of its own. */
export type Palette = {
    name: string;
    /** Behind everything, top then bottom. */
    ground: [string, string];
    /** Things with a charge of 1, and most of what you see. */
    plus: [string, string, string, string];
    /** Things with a charge of -1. */
    minus: [string, string, string, string];
    /** Words, buttons and stones. */
    ink: string;
};

export const palettes: Palette[] = [
    {
        name: 'Tide pool',
        ground: ['#07151c', '#0f2a2f'],
        plus: ['#1c5560', '#3f9c96', '#e3d3a6', '#fff6e0'],
        minus: ['#5b2b42', '#b84f4c', '#f29b6c', '#ffe7c9'],
        ink: '#f6ead0',
    },
    {
        name: 'Plum',
        ground: ['#160c1d', '#331629'],
        plus: ['#5f2a5a', '#b9517a', '#f4a596', '#ffe9d6'],
        minus: ['#34386b', '#6f7fb6', '#c3cbe4', '#fbf5f2'],
        ink: '#fbe3d8',
    },
    {
        name: 'Ink on paper',
        ground: ['#f1e8d6', '#e6d6b9'],
        plus: ['#a9bdb4', '#3f7985', '#1c4462', '#0e2340'],
        minus: ['#e6bd9d', '#d46a3e', '#a93226', '#5b1420'],
        ink: '#1b2f45',
    },
    {
        name: 'Lichen',
        ground: ['#10170f', '#232a1b'],
        plus: ['#3b5b3c', '#86a35a', '#e0d587', '#fffce4'],
        minus: ['#5c3b2c', '#b06f48', '#e3b189', '#fbecd9'],
        ink: '#f0ecc9',
    },
    {
        name: 'Shell',
        ground: ['#f6e3da', '#efc6b8'],
        plus: ['#de968a', '#b84a5b', '#74244a', '#3b0f31'],
        minus: ['#a3bdb8', '#4b8b8c', '#1c5662', '#0b2c3b'],
        ink: '#4a1535',
    },
];
