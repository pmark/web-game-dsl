/** Shows who plays on the pages that list games, and lets people change it. */
import { createPlayerButton } from '../src/gamespec/playerPicker';
import { followPlayer } from '../src/gamespec/players';

followPlayer(true);
// Every game reads who plays when it opens, so nothing here has to change.
document.querySelector('#player')?.append(createPlayerButton(() => {}));
