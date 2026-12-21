# Beacon Defense · The Outer Light

Defend Harbor Gate, choose a coast, then defend the lighthouse. Each battle
starts with fresh gate charge. A loss returns you to the map without advancing
your route. Winning either coastal encounter opens the Outer Light. The other
coast can be played on a new campaign.

Run `npm run dev` and open `/demos/beacon-campaign/`. Build a static edition
with `npx vite build demos/beacon-campaign --base ./ --outDir /path/to/new-output`.

## Playtest

1. Open Harbor Coast, choose Harbor Gate, and tap halfway across and halfway down the arena.
   Hold off the first tide to open both routes.
2. Choose West Shoals and aim one-quarter across, or East Breakwater and aim
   three-quarters across. At each fork a center position loses. The winning
   position is on the side of the gate.
3. From the world map, open Outer Reach. Choose Outer Light and aim near the center. Win to complete the campaign.
   Start a new campaign to reset the route and try the other coast.
4. For the retry path, enter Harbor Gate and leave the beacon idle. Only
   Harbor Gate should be available after the loss.

The map uses [a reusable controller](../../src/gamespec/worldMap.ts). Encounter
data and waves are in `campaign.ts`. Neither the map nor the renderer changes
GameSpec's collision, timing, or target selection. Progress is held in the
current page session. Run the same route with the flat map and with **Show 3D map**.

## Journey pattern

Number Trek at `fcab4a5afedac5003e68f63ce7cbb889cc1b04a1` has three navigation
levels. In `prototype/src/world.js`, Kindergarten and Grade 1 are visual bands
along a continuous trail. The selectable stops are scrolls, such as Counting
Meadow. Play checks access and opens that scroll. The band buttons travel to
the first stop in their band. A final stop hands off to the later grades.

The scroll map in `prototype/src/base.html` turns `CH[c].rows` into a dotted
path with one or two activities per row. Counting Meadow begins with counting
five, then counting ten, then offers a choice before the last activity.
Completing any game in a row lets the player reach the next row. A successful
activity updates the saved player profile and returns to the scroll. Clearing
all rows enables the mystery node, which advances the scroll frontier. Back to
the Trail reopens the World Journey at the current scroll.

The 3D and illustrated routes both read the same player progress. The selected
stop and camera target are transient. The profile owns the current scroll, the
open frontier and completed activities. Swipes move the camera and settle
selection. A Play action rechecks access before changing screens. Three.js is
bundled in `scripts/three-lite/entry.js`, loaded on demand, and falls back to the
illustrated route when WebGL initialization fails or the context is lost.

## Ownership in this proof

| Owner | Responsibility |
| --- | --- |
| Web Game DSL | Validate the level-edge graph and area membership, track an active encounter, apply its outcome and expose plain snapshots. The area view derives available and cleared levels from the existing route, without storing a second frontier. |
| Lab template | Offer accessible world and area controls, a flat view, and an opt-in renderer slot that loads Three.js on demand. The proof keeps this wiring in the demo until a second game establishes which pieces the starter should share. |
| Beacon Defense | Own Harbor Coast and Outer Reach, their connections, the island scene, labels, and the encounter GameSpecs. |
| Number Trek | Own the scroll curriculum, mastery thresholds, family access, artwork, and trail effects. Its renderer reads the player, curriculum, character art and effects directly, so the lifecycle pattern is portable and the scene implementation stays with the game. |

The world map starts flat. The optional 3D scene draws the two areas when the
view opens, resizes, or progress changes. Both presentations use the same area
buttons. Neither presentation owns battle input or advances simulation ticks.
