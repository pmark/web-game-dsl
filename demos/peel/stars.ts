/** Pieces for a star. */
export const FEW = 5;
/** Seconds for a star. */
export const QUICK = 15;

/** One star for a bare fruit, one for few pieces and one for speed. */
export const starsFor = (seconds: number, pieces: number) =>
    1 + Number(pieces <= FEW) + Number(seconds <= QUICK);
