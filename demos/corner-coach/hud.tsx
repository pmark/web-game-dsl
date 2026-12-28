/** @jsxRuntime automatic */
/** @jsxImportSource react */
/** Everything on screen that isn't the room: briefings, the plan and results. */
import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Menu as Cover, useGameValue } from '../../src/gamespec/overlay.js';
import {
    PRICES,
    type Upgrade,
    fullHealth,
    upgrades,
} from '../cinder-keep/game.js';
import {
    REPLAYS,
    TRIES,
    isOver,
    judged,
    planAt,
    upgradesFor,
} from './contest.js';
import {
    DISTANCES,
    GOLD,
    PICKUPS,
    PLACES,
    type Plan,
    describePlan,
} from './plan.js';
import {
    FACTS,
    ROOMS,
    TICKS_PER_SECOND,
    TIME_LIMIT,
    TWISTS,
    WAVES,
    coachRoom,
    furniture,
    scout,
    twistOf,
} from './room.js';
import type { Store, View } from './store.js';

export type Actions = Readonly<{
    begin: (seed?: number) => void;
    say: (words: string) => void;
    adjust: (change: Partial<Plan>) => void;
    fight: () => void;
    callTimeout: () => void;
    /** Pauses the fight, or goes on with it. */
    togglePause: () => void;
    choose: (upgrade: Upgrade) => void;
    retry: () => void;
}>;
type Props = Readonly<{ view: View; actions: Actions }>;

export function Hud({ store, actions }: { store: Store; actions: Actions }) {
    const view = useSyncExternalStore(store.subscribe, store.get);
    const phase = useGameValue((game) => game.phase());
    const props = { view, actions };
    return (
        <>
            {phase === 'playing' && <Status {...props} />}
            {view.stage === 'welcome' && <Welcome {...props} />}
            {view.stage === 'plan' && <Planning {...props} />}
            {view.stage === 'timeout' && <Timeout {...props} />}
            {view.stage === 'fight' && phase === 'paused' && (
                <Menu
                    title='Paused'
                    hearsPause
                    actions={
                        <>
                            <Choice
                                first
                                name='Resume'
                                onClick={actions.togglePause}
                            />
                            <StartOver {...props} />
                        </>
                    }
                />
            )}
            {view.stage === 'after' && <After {...props} />}
        </>
    );
}

/** Where the page keeps room for the score and the button. */
const place = (id: string) => document.getElementById(id) as HTMLElement;

/** Goes around the room while the agent fights. */
function Status({ view, actions }: Props) {
    const { room } = view.contest;
    const now = useGameValue((game) => {
        const { entities, counters, state, tick } = game.snapshot();
        const hero = entities.find(({ kind }) => kind === 'hero');
        const index = WAVES.findIndex((name) => name === state);
        return {
            health: Math.max(0, hero?.health ?? 0),
            gold: counters.gold,
            wave: index < 0 ? WAVES.length : index + 1,
            playing: game.phase() === 'playing',
            seconds: Math.ceil(
                Math.max(0, TIME_LIMIT - tick) / TICKS_PER_SECOND,
            ),
            plan: describePlan(planAt(view.script, tick)),
        };
    });
    const full = fullHealth(room.upgrades);
    const score = (
        <div className='status'>
            <span
                className='hearts'
                role='img'
                aria-label={`Health ${now.health} of ${full}`}
            >
                {'♥'.repeat(now.health)}
                <i>{'♥'.repeat(Math.max(0, full - now.health))}</i>
            </span>
            <span className='gold'>{now.gold} gold</span>
            <span className='place'>
                Room {room.room} of {ROOMS}, wave {now.wave} of {WAVES.length},{' '}
                {Math.floor(now.seconds / 60)}:
                {String(now.seconds % 60).padStart(2, '0')} left
            </span>
        </div>
    );
    const corner = (
        <>
            <p>{now.plan}</p>
            <button
                type='button'
                disabled={!now.playing || !view.timeout}
                onClick={actions.callTimeout}
            >
                Timeout
                <small>{view.timeout ? 'one a fight' : 'used'}</small>
            </button>
        </>
    );
    return (
        <>
            {createPortal(score, place('status'))}
            {createPortal(corner, place('tools'))}
        </>
    );
}

const enter = (menu: HTMLDivElement | null) => {
    if (menu && !menu.contains(document.activeElement))
        menu.focus({ preventScroll: true });
};

/**
 * It takes the focus and keeps the keys, because the game pauses and resumes when
 * it hears a P.
 */
function Menu(props: {
    title: string;
    actions?: ReactNode;
    children?: ReactNode;
    hearsPause?: boolean;
    planning?: boolean;
}) {
    return (
        <div
            className={props.planning ? 'planning' : undefined}
            tabIndex={-1}
            ref={enter}
            onKeyDown={(event) => {
                if (!props.hearsPause) event.stopPropagation();
            }}
        >
            <Cover title={props.title} actions={props.actions}>
                {props.children}
            </Cover>
        </div>
    );
}

function Welcome({ actions }: Props) {
    return (
        <Menu
            title='Corner Coach'
            actions={
                <Choice
                    first
                    name='Meet agent'
                    onClick={() => actions.begin()}
                />
            }
        >
            <p>
                You don't fight. Your agent does, and it only knows what you
                tell it.
            </p>
            <p>
                Look at who is coming, give it a short plan, and watch. You get
                one timeout in each fight to change your mind. Clear five rooms
                before you lose {TRIES} fights. A fight lasts three minutes at
                most.
            </p>
        </Menu>
    );
}

const COUNTED = { moth: 'moths', slime: 'slimes', beetle: 'beetles' } as const;
const counted = (kind: string, count: number) =>
    kind === 'king'
        ? 'the king'
        : `${count} ${
              count === 1 ? kind : COUNTED[kind as keyof typeof COUNTED]
          }`;

/** Gives this run up for a new one. */
function StartOver({ actions }: Props) {
    return <Choice name='Start over' small onClick={() => actions.begin()} />;
}

function Planning({ view, actions }: Props) {
    const { room, losses } = view.contest;
    const spec = coachRoom(room);
    const waves = scout(spec);
    const twist = TWISTS[twistOf(room)];
    const kinds = new Set(
        waves.flatMap(({ enemies }) => enemies.map(({ kind }) => kind)),
    );
    const [reading, setReading] = useState(false);
    if (reading)
        return (
            <Menu
                title='What they do, and what you have'
                planning
                actions={
                    <Choice
                        first
                        name='Back'
                        onClick={() => setReading(false)}
                    />
                }
            >
                <div className='facts'>
                    {[...kinds].map((kind) => (
                        <p key={kind}>
                            <b>{kind[0].toUpperCase() + kind.slice(1)}.</b>{' '}
                            {FACTS[kind]}
                        </p>
                    ))}
                    <p>
                        <b>Gold.</b> You have {room.gold}. A totem that shoots
                        costs {PRICES.build}, and making it better costs{' '}
                        {PRICES.upgrade}. They drop more, and what is left goes
                        with you.
                    </p>
                    {room.upgrades.map((id) => (
                        <p key={id}>
                            <b>{upgrades[id].name}.</b> {upgrades[id].about}
                        </p>
                    ))}
                </div>
            </Menu>
        );
    return (
        <Menu
            title={`Room ${room.room}: ${twist.name}`}
            planning
            actions={
                <>
                    <Choice name='Fight!' onClick={actions.fight} />
                    {(room.room > 1 || losses > 0) && (
                        <StartOver view={view} actions={actions} />
                    )}
                </>
            }
        >
            <p>{twist.about}</p>
            <div className='scouting'>
                <RoomMap spec={spec} waves={waves} />
                <ol>
                    {waves.map(({ enemies, side }, i) => (
                        <li key={WAVES[i]}>
                            {enemies
                                .map(({ kind, count }) => counted(kind, count))
                                .join(', ')}{' '}
                            <small>from the {side}</small>
                        </li>
                    ))}
                </ol>
                <button
                    type='button'
                    className='more'
                    onClick={() => setReading(true)}
                >
                    What they do
                </button>
            </div>
            <PlanForm view={view} actions={actions} />
            {losses > 0 && (
                <p className='help'>
                    {losses} of {TRIES} fights lost
                </p>
            )}
        </Menu>
    );
}

const MARKS: Readonly<Record<string, string>> = {
    pillar: '#b3a9bf',
    pool: '#3f9ac4',
    brazier: '#ff8430',
    barrel: '#a5713c',
    pad: '#ffd45e',
};

/** The room from above, with a number where each wave comes in. */
function RoomMap(props: {
    spec: ReturnType<typeof coachRoom>;
    waves: ReturnType<typeof scout>;
}) {
    const { width, height } = props.spec.arena;
    const radii = new Map(
        props.spec.kinds.map((kind) => [kind.id, kind.radius]),
    );
    return (
        <figure>
            <svg viewBox={`0 0 ${width} ${height}`} role='img'>
                <title>
                    Map of the room, with a number where each wave comes in
                </title>
                <rect width={width} height={height} rx='1' fill='#463c4e' />
                {furniture(props.spec).map(({ kind, at }) => (
                    <circle
                        key={`${kind} ${at.x} ${at.y}`}
                        cx={at.x}
                        cy={at.y}
                        r={radii.get(kind)}
                        fill={MARKS[kind]}
                    />
                ))}
                {props.waves.map(({ at }, i) => (
                    <text
                        key={WAVES[i]}
                        // Waves from the same side stand next to each other.
                        x={Math.max(3, Math.min(width - 3, at.x)) + (i - 1) * 2}
                        y={Math.max(2.6, Math.min(height - 0.6, at.y + 1))}
                        fontSize='3.4'
                        fontWeight='700'
                        textAnchor='middle'
                        fill='#ff9b8a'
                    >
                        {i + 1}
                    </text>
                ))}
            </svg>
            <figcaption>
                {Object.entries(MARKS).map(([kind, color]) => (
                    <span key={kind}>
                        <i style={{ background: color }} />
                        {kind === 'brazier' ? 'fire' : kind}
                    </span>
                ))}
            </figcaption>
        </figure>
    );
}

const SETTINGS = {
    distance: ['Distance', DISTANCES],
    place: ['Where', PLACES],
    gold: ['Gold', GOLD],
    pickups: ['Power-ups', PICKUPS],
} as const;
const HEARTS = [0, 2, 4, 6, 8, 10] as const;

function PlanForm({ view, actions }: Props) {
    const { plan, words, heard } = view;
    const choices = HEARTS.includes(plan.careful as (typeof HEARTS)[number])
        ? HEARTS
        : [...HEARTS, plan.careful].sort((a, b) => a - b);
    return (
        <div className='plan'>
            <label htmlFor='words'>Tell your agent how to fight</label>
            <textarea
                id='words'
                rows={2}
                maxLength={240}
                placeholder='Keep a pillar between you and them, and build totems'
                value={words}
                onChange={(event) => actions.say(event.target.value)}
            />
            <p className='echo' aria-live='polite'>
                {words.trim() && heard.length === 0
                    ? "I didn't get that. Try a place, a distance or what to do with gold."
                    : `“${describePlan(plan)}”`}
            </p>
            <div className='settings'>
                {(Object.keys(SETTINGS) as (keyof typeof SETTINGS)[]).map(
                    (key) => (
                        <label
                            key={key}
                            className={heard.includes(key) ? 'heard' : ''}
                        >
                            {SETTINGS[key][0]}
                            <select
                                value={plan[key]}
                                onChange={(event) =>
                                    actions.adjust({
                                        [key]: event.target.value,
                                    })
                                }
                            >
                                {SETTINGS[key][1].map((value) => (
                                    <option key={value}>{value}</option>
                                ))}
                            </select>
                        </label>
                    ),
                )}
                <label className={heard.includes('careful') ? 'heard' : ''}>
                    Back off at
                    <select
                        value={plan.careful}
                        onChange={(event) =>
                            actions.adjust({
                                careful: Number(event.target.value),
                            })
                        }
                    >
                        {choices.map((value) => (
                            <option key={value} value={value}>
                                {value ? `${value} hearts` : 'never'}
                            </option>
                        ))}
                    </select>
                </label>
            </div>
        </div>
    );
}

function Timeout({ view, actions }: Props) {
    return (
        <Menu
            title='Timeout!'
            planning
            actions={
                <Choice name='Back in there' onClick={actions.togglePause} />
            }
        >
            <p>What should your agent do instead? The rest stays as it was.</p>
            <PlanForm view={view} actions={actions} />
        </Menu>
    );
}

function After({ view, actions }: Props) {
    const { contest, end, verdict, record } = view;
    if (!end) return null;
    const { won, hearts, ranOut } = end;
    const { room } = contest.room;
    const over = isOver(contest, won);
    const left = TRIES - contest.losses - 1;
    const title = won
        ? over
            ? 'The keep is yours!'
            : `Room ${room} cleared`
        : ranOut
          ? 'Time ran out'
          : 'Your agent is down';
    return (
        <Menu
            title={title}
            actions={
                <>
                    {won &&
                        !over &&
                        upgradesFor(contest).map((id) => (
                            <Choice
                                key={id}
                                name={upgrades[id].name}
                                onClick={() => actions.choose(id)}
                            />
                        ))}
                    {!won && !over && (
                        <Choice first name='New plan' onClick={actions.retry} />
                    )}
                    {over && (
                        <>
                            <Choice
                                first
                                name='New run'
                                onClick={() => actions.begin()}
                            />
                            <Choice
                                name='Same run'
                                onClick={() => actions.begin(contest.room.seed)}
                            />
                        </>
                    )}
                </>
            }
        >
            <p>
                {won
                    ? `It has ${hearts} ${
                          hearts === 1 ? 'heart' : 'hearts'
                      } left.`
                    : over
                      ? `That was the last try. You reached room ${room} of ${ROOMS}.`
                      : `You can lose ${left} more ${
                              left === 1 ? 'fight' : 'fights'
                          }${left === 1 ? ', and that ends it' : ''}.`}
            </p>
            <Judgement verdict={verdict} hearts={hearts} />
            {over && record.length > 0 && <Record record={record} />}
            {won && !over && (
                <>
                    <p>It rests up. Choose one upgrade for it:</p>
                    <ul>
                        {upgradesFor(contest).map((id) => (
                            <li key={id}>
                                <b>{upgrades[id].name}</b> {upgrades[id].about}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </Menu>
    );
}

/** Two bars that fill as the fight is replayed. */
function Judgement({
    verdict,
    hearts,
}: Readonly<{ verdict?: View['verdict']; hearts: number }>) {
    const { fights, planned, unplanned } = verdict ?? {
        fights: 0,
        planned: 0,
        unplanned: 0,
    };
    const words =
        verdict && fights === REPLAYS ? judged(verdict, hearts) : undefined;
    const bar = (name: string, wins: number) => (
        <div className='bar'>
            <span>{name}</span>
            <meter min={0} max={REPLAYS} value={wins} aria-label={name} />
            <span>{wins}</span>
        </div>
    );
    return (
        <div className='judgement'>
            <p className='help'>
                {words
                    ? `Wins in ${REPLAYS} replays of this room`
                    : `Replaying this room: ${fights} of ${REPLAYS}`}
            </p>
            {bar('Your plan', planned)}
            {bar('No plan', unplanned)}
            {words && (
                <p>
                    {words.plan} {words.agent}
                </p>
            )}
        </div>
    );
}

function Record({ record }: { record: View['record'] }) {
    const sum = (key: 'planned' | 'unplanned') =>
        record.reduce((total, verdict) => total + verdict[key], 0);
    const all = record.length * REPLAYS;
    return (
        <p>
            In the fights that were judged, your plans won {sum('planned')} of{' '}
            {all} replays. No plan at all won {sum('unplanned')}.
        </p>
    );
}

/** For the keyboard. On a phone it would only draw a ring around the button. */
const focus = (button: HTMLButtonElement | null) => {
    if (!matchMedia('(hover: none)').matches)
        button?.focus({ preventScroll: true });
};

function Choice(props: {
    name: string;
    /** Takes the focus, so that Enter picks it. */
    first?: boolean;
    /** A small white button, for what is pressed less often. */
    small?: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type='button'
            data-small={props.small ? '' : undefined}
            ref={props.first ? focus : undefined}
            onClick={props.onClick}
        >
            {props.name}
        </button>
    );
}
