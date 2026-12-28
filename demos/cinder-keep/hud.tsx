/** @jsxRuntime automatic */
/** @jsxImportSource react */
/**
 * Everything on screen that isn't the room itself: hearts, gold, buttons,
 * upgrade choices and menus. `main.ts` keeps the run, and this only shows it.
 */
import { createPortal } from 'react-dom';
import { Menu, useGame, useGameValue } from '../../src/gamespec/overlay.js';
import type { Game } from '../../src/gamespec/play.js';
import {
    PRICES,
    ROOMS,
    type RoomPlan,
    UNLOCK,
    type Upgrade,
    WAVES,
    fullHealth,
    refundFor,
    upgrades,
} from './game.js';
import { ACTIONS, type Action, orderNow, spotFor } from './pads.js';
import type { Save } from './run.js';

/** The run as the page keeps it, between and during rooms. */
export type Run = Readonly<{
    plan: RoomPlan;
    save: Save;
    /** What to choose from once a room is cleared. */
    offers: readonly Upgrade[];
    /** The upgrade that the last room unlocked, if it did. */
    unlocked?: Upgrade;
}>;

/** What the page does when a button is pressed. */
export type RunActions = Readonly<{
    begin: (seed: number) => void;
    beginNew: () => void;
    choose: (upgrade: Upgrade) => void;
    act: (action: Action) => void;
}>;

/** Where the page keeps room for the score and the buttons. */
const place = (id: string) => document.getElementById(id) as HTMLElement;

type HudProps = Readonly<{ run: () => Run; actions: RunActions }>;

const NAMES = { build: 'Build', upgrade: 'Upgrade', sell: 'Sell' } as const;

export function Hud({ run, actions }: HudProps) {
    const phase = useGameValue((game) => game.phase());
    return (
        <>
            {createPortal(<Status run={run} />, place('status'))}
            {phase === 'playing' &&
                createPortal(<Orders act={actions.act} />, place('tools'))}
            {phase === 'ready' && <Welcome run={run} actions={actions} />}
            {phase === 'paused' && <Paused run={run} actions={actions} />}
            {phase === 'over' && <RoomOver run={run} actions={actions} />}
        </>
    );
}

/** Goes above the room, or beside it. */
function Status({ run }: Pick<HudProps, 'run'>) {
    const { health, full, gold, room, wave } = useGameValue((game) => {
        const { entities, counters, state } = game.snapshot();
        const { plan } = run();
        const hero = entities.find(({ kind }) => kind === 'hero');
        const index = WAVES.findIndex((name) => name === state);
        return {
            health: Math.max(0, hero?.health ?? 0),
            full: fullHealth(plan.upgrades),
            gold: counters.gold,
            room: plan.room,
            wave: index < 0 ? WAVES.length : index + 1,
        };
    });
    return (
        <div className='status'>
            <span
                className='hearts'
                role='img'
                aria-label={`Health ${health} of ${full}`}
            >
                {'♥'.repeat(health)}
                <i>{'♥'.repeat(Math.max(0, full - health))}</i>
            </span>
            <span className='gold'>{gold} gold</span>
            <span className='place'>
                Room {room} of {ROOMS}, wave {wave} of {WAVES.length}
            </span>
        </div>
    );
}

function Orders({ act }: Pick<RunActions, 'act'>) {
    const { ready, costs } = useGameValue((game) => {
        const now = game.snapshot();
        const sold = spotFor(now, 'sell');
        return {
            ready: ACTIONS.filter((action) => readyOrder(game, action)),
            costs: {
                build: spotFor(now, 'build') ? PRICES.build : 'no free pad',
                upgrade: PRICES.upgrade,
                sell: sold ? `+${refundFor(sold.kind)}` : 'nothing',
            },
        };
    });
    return (
        <>
            {ACTIONS.map((action) => (
                <button
                    key={action}
                    type='button'
                    disabled={!ready.includes(action)}
                    onClick={() => act(action)}
                >
                    {NAMES[action]}
                    <small>{costs[action]}</small>
                </button>
            ))}
        </>
    );
}

/** The order a button would give now, or nothing if it would do nothing. */
export function readyOrder(game: Game, action: Action) {
    if (game.phase() !== 'playing') return undefined;
    const order = orderNow(game.snapshot(), action);
    return order && game.can(order) ? order : undefined;
}

function Welcome({ run, actions }: HudProps) {
    const { plan, save } = run();
    return (
        <Menu
            title='Cinder Keep'
            actions={
                <Choice
                    first
                    name='Enter'
                    onClick={() => actions.begin(plan.seed)}
                />
            }
        >
            <p>
                Five rooms, and one upgrade after each. Slide your thumb to
                move. You shoot by yourself. Spend gold on totems that fight
                beside you.
            </p>
            <Progress save={save} />
            <SeedForm seed={plan.seed} begin={actions.begin} />
        </Menu>
    );
}

function Paused({ run, actions }: HudProps) {
    const { togglePause } = useGame();
    const { plan, save } = run();
    return (
        <Menu
            title='Paused'
            actions={
                <>
                    <Choice first name='Resume' onClick={togglePause} />
                    <Choice
                        name='Start over'
                        small
                        onClick={actions.beginNew}
                    />
                </>
            }
        >
            {plan.upgrades.length > 0 && (
                <ul>
                    {plan.upgrades.map((id) => (
                        <li key={id}>
                            <b>{upgrades[id].name}</b> {upgrades[id].about}
                        </li>
                    ))}
                </ul>
            )}
            <Help />
            <Progress save={save} />
            <SeedForm seed={plan.seed} begin={actions.begin} />
        </Menu>
    );
}

/** Starts a run that someone has played before. */
function SeedForm({
    seed,
    begin,
}: { seed: number } & Pick<RunActions, 'begin'>) {
    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                const typed = new FormData(event.currentTarget).get('seed');
                begin(Math.trunc(Number(typed)) || 0);
            }}
        >
            <label htmlFor='seed'>Seed</label>
            <input
                id='seed'
                name='seed'
                inputMode='numeric'
                autoComplete='off'
                defaultValue={seed}
            />
            <button type='submit'>Start this seed</button>
        </form>
    );
}

function Help() {
    return (
        <p className='help'>
            Each button works on the nearest totem or pad it can. A solid ring
            marks one to build or upgrade, a dashed ring one you can only sell.{' '}
            <span className='keys'>
                Keys: arrows steer, P pauses, and 1, 2 and 3 build, upgrade and
                sell.
            </span>
        </p>
    );
}

function RoomOver({ run, actions }: HudProps) {
    const won = useGameValue((game) => game.snapshot().status === 'won');
    const { plan, offers, unlocked } = run();
    const news = unlocked && (
        <p>You unlocked {upgrades[unlocked].name} for later runs!</p>
    );
    if (won && plan.room < ROOMS)
        return (
            <Menu
                title={`Room ${plan.room} cleared`}
                actions={offers.map((id, index) => (
                    <Choice
                        key={id}
                        first={index === 0}
                        name={upgrades[id].name}
                        onClick={() => actions.choose(id)}
                    />
                ))}
            >
                <p>
                    Your hearts and gold come with you. Totems stay behind.
                    Choose one upgrade:
                </p>
                <ul>
                    {offers.map((id) => (
                        <li key={id}>
                            <b>{upgrades[id].name}</b> {upgrades[id].about}
                        </li>
                    ))}
                </ul>
                {news}
                {plan.upgrades.length > 0 && (
                    <p className='help'>
                        You have:{' '}
                        {plan.upgrades
                            .map((id) => upgrades[id].name)
                            .join(', ')}
                    </p>
                )}
            </Menu>
        );
    return (
        <Menu
            title={won ? 'The keep is yours!' : 'Burnt out'}
            actions={
                <>
                    <Choice first name='New run' onClick={actions.beginNew} />
                    <Choice
                        name='Same run'
                        onClick={() => actions.begin(plan.seed)}
                    />
                </>
            }
        >
            <p>
                {won
                    ? `You cleared all ${ROOMS} rooms.`
                    : `You reached room ${plan.room} of ${ROOMS}.`}
            </p>
            {news}
        </Menu>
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

function Progress({ save }: { save: Save }) {
    const { name } = upgrades[UNLOCK.upgrade];
    return (
        <p>
            {save.unlocked.includes(UNLOCK.upgrade)
                ? `Unlocked: ${name} can appear as an upgrade.`
                : `Clear room ${UNLOCK.room} to unlock ${name} for later runs.`}{' '}
            Best run: {save.best} of {ROOMS} rooms.
        </p>
    );
}
