export const COMPARES = process.env.LOOK_DRIFT !== 'off';
export const PAUSED = COMPARES ? false : 'LOOK_DRIFT=off pauses the look comparisons';
