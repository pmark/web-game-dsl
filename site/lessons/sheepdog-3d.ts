import { options } from '../../demos/sheepdog-3d/game';
import { game } from '../../demos/sheepdog/game';
import type { ChaseOptions } from '../../src/gamespec/chase';
import { type Scene3DOptions, createScene3D } from '../../src/gamespec/scene3d';
import { print } from '../print';
import type { Lesson } from './lesson';
import { contextOf, drawsGame } from './paint';
import { lesson as flat } from './sheepdog';

const GAME = 'demos/sheepdog-3d/game.ts';
const MODELS = 'demos/sheepdog-3d/models.ts';

const low: ChaseOptions = { ...options.camera, distance: 17, pitch: 26 };
const high: ChaseOptions = { ...options.camera, distance: 44, pitch: 76 };
/** From high up and straight on, as the flat game shows it. */
const start: ChaseOptions = { follows: 'dog', distance: 44, pitch: 76 };

/** A flat green floor, before there is a place around the field. */
const plain: Scene3DOptions['setting'] = () => ({
    haze: '#cfe6df',
    light: '#ffffff',
    shade: '#8fa6b8',
    land: { height: () => 0, color: () => '#86b35a' },
});

/** What is there at each step, and with each twist. */
const looks: readonly (Scene3DOptions | undefined)[] = [
    undefined,
    { camera: start, models: options.models, setting: plain },
    { camera: options.camera, models: options.models, setting: plain },
    { ...options, arrows: undefined, statuses: undefined },
    options,
    { ...options, camera: low },
    { ...options, camera: high },
];

export const lesson: Lesson = {
    id: 'sheepdog-3d',
    game: 'Sheepdog 3D',
    shows: 'The same rules, drawn in 3D',
    idea: 'The rules, the sounds, the button and the bots are the flat game’s, and not a line of them changed. A 3D game is a flat game with models, a camera and a place around it. So make the flat one first, while changes are still quick.',
    ticksPerSecond: 12,
    spec: game.spec,
    borrowed: true,
    steps: [
        {
            title: 'Start with the flat game',
            about: 'Here is Sheepdog as it was. The 3D game takes its whole definition, and replaces the title and the picture. Every step from here only changes how it looks.',
            look: 'Get to know the rules here. They stay the same to the end.',
            adds: flat.steps.flatMap(({ adds = [] }) => adds),
            source: [
                {
                    file: GAME,
                    from: 'export const game: GameDefinition',
                    to: '};',
                },
            ],
        },
        {
            title: 'A model for each kind',
            about: 'A model is a list of plain shapes: balls, pillars and boxes, with a color, a place and a size. Forward comes first, then left, then up. Legs stride from a hinge as it walks. There are no files to load, so an agent can write one.',
            look: 'The dog and the wolf are one shape in two coats.',
            source: [{ file: MODELS, from: 'const sheep: Model', to: '};' }],
        },
        {
            title: 'A camera that follows',
            about: 'The camera stays behind and above the dog, and looks a little ahead of it. The page turns your thumb with the camera, so up is always up the screen. A steep view shows more of the field, and a low one is more exciting.',
            look: 'Slide on the picture like on a joystick.',
            source: [
                { file: GAME, from: '    camera: {', to: '    camera: {' },
            ],
        },
        {
            title: 'A place around it',
            about: 'The setting has light, haze, land with a height for every spot, and trees and tufts as props. The hills rise only outside the field. The rules know nothing about height, so a hill in the middle would look like something it isn’t.',
            look: 'The same field, but now it is somewhere.',
            source: [{ file: GAME, from: '    return {', to: '    };' }],
        },
        {
            title: 'Arrows for what is out of sight',
            about: 'A flat game shows the whole field. A camera hides most of it, so danger could come unseen. An arrow at the edge points at every wolf that you can’t see. The bark gets a look of its own.',
            look: 'This is the whole game.',
            source: [
                {
                    file: GAME,
                    from: 'export const options: Scene3DOptions',
                    to: '};',
                },
            ],
        },
    ],
    twists: [
        {
            title: 'Down in the grass',
            about: 'A lower camera, closer to the dog. It is more exciting, and much harder to herd.',
            shows: `camera: ${print(low)},`,
        },
        {
            title: 'From high up',
            about: 'Almost straight down. You see everything, as in the flat game.',
            shows: `camera: ${print(high)},`,
        },
    ],
    borrow: [
        'Any flat game here, with a model for each kind',
        'A boat that tows a raft down a canyon',
        'A toy car on a kitchen table',
    ],
    files: {
        'game.ts': 'The hills, the trees, the camera and the arrows',
        'models.ts': 'Each kind as a list of plain shapes',
        'sheepdog-3d.test.ts': 'That everything else is still the flat game’s',
    },
    copy: 'sheepdog-3d',
    ask: 'a 3D game where I drive a toy tractor and push hay bales into a barn before the rain. Get the rules right in a flat game first',
    bot: flat.bot,
    leads: 'dog',
    stick: true,
    tools: flat.tools,
    tally: flat.tally,
    painter(canvas, floor, step, wake) {
        const look = looks[step];
        const force = new URLSearchParams(location.search).has('3d');
        const under = floor.cloneNode() as HTMLCanvasElement;
        const solid = look && createScene3D(under, look, force);
        // The flat pictures play the same game on a device without a graphics processor.
        if (!solid) return drawsGame(game)(canvas, floor, step, wake);
        floor.after(under);
        const g = contextOf(canvas);
        return {
            load: solid.load,
            resize: () => solid.resize(canvas.clientWidth, canvas.clientHeight),
            draw(frame) {
                g.clearRect(0, 0, canvas.width, canvas.height);
                return solid.draw(frame, g, true);
            },
            ticked: solid.ticked,
            steer: solid.steer,
            close() {
                // Browsers only keep a few of these alive.
                under
                    .getContext('webgl2')
                    ?.getExtension('WEBGL_lose_context')
                    ?.loseContext();
                under.remove();
            },
        };
    },
};
