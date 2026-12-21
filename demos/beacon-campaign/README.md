# Beacon Defense · The Outer Light

Defend Harbor Gate, choose a coast, then defend the lighthouse. Each battle
starts with fresh gate charge. A loss returns you to the map without advancing
your route. Winning either coastal encounter opens the Outer Light. The other
coast can be played on a new campaign.

Run `npm run dev` and open `/demos/beacon-campaign/`. Build a static edition
with `npx vite build demos/beacon-campaign --base ./ --outDir /path/to/new-output`.

## Playtest

1. Choose Harbor Gate and tap halfway across and halfway down the arena.
   Hold off the first tide to open both routes.
2. Choose West Shoals and aim one-quarter across, or East Breakwater and aim
   three-quarters across. At each fork a center position loses. The winning
   position is on the side of the gate.
3. Choose Outer Light and aim near the center. Win to complete the campaign.
   Start a new campaign to reset the route and try the other coast.
4. For the retry path, enter Harbor Gate and leave the beacon idle. Only
   Harbor Gate should be available after the loss.

The map uses [a reusable controller](../../src/gamespec/worldMap.ts). Encounter
data and waves are in `campaign.ts`. Neither the map nor the renderer changes
GameSpec's collision, timing, or target selection. Progress is held in the
current page session.
