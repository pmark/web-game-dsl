/** Frames slower than this on average cost quality. A 50 Hz display is fine. */
const SLOW_SECONDS = 1 / 48;
/** How many seconds of play to judge at a time. */
const SAMPLE_SECONDS = 0.8;
/** One longer gap is loading or a hidden tab. Two in a row are slow drawing. */
const HITCH_SECONDS = 0.1;

/**
 * Lowers a decoration's quality until the game runs smoothly. `levels` are
 * tried in order, best first, and the last should cost nothing, such as 0 for
 * hidden. If even that doesn't help, the decoration wasn't the cause (a phone
 * saving power draws 30 frames a second), so it gets its best level back, and
 * loses it again only if frames become slower still.
 */
export function createPace<Level>(
    levels: readonly [Level, ...Level[]],
    apply: (level: Level) => void,
) {
    let at = 0;
    let time = 0;
    let frames = 0;
    let first = 0;
    let slow = SLOW_SECONDS;
    let hidden = false;
    let long = false;
    /** The frame after a change does extra work, so it doesn't count. */
    let skip = 1;

    function use(level: number) {
        at = level;
        skip = 1;
        apply(levels[level]);
    }

    /** Call once per display frame of play, with the seconds since the last. */
    return function frame(seconds: number) {
        if (hidden || seconds <= 0) return;
        const wasLong = long;
        long = seconds > HITCH_SECONDS;
        if (long && !wasLong) return;
        if (skip > 0) {
            skip--;
            return;
        }
        time += seconds;
        frames++;
        if (time < SAMPLE_SECONDS) return;
        const average = time / frames;
        time = 0;
        frames = 0;
        if (at === 0) first = average;
        if (at === levels.length - 1) {
            hidden = average <= first * 0.85;
            if (hidden) return;
            slow = Math.max(SLOW_SECONDS, average * 1.15);
            use(0);
        } else if (average > slow) use(at + 1);
    };
}
