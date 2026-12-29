/**
 * The first hundred streets: a name for each, what is on it from the doorstep up, and
 * after the bar what is special. Where each thing lies, when it moves and where the
 * parcels are is drawn anew for every run. `streets.ts` knows what the words mean.
 */
import { readRecipes } from '../../src/gamespec/levelMaker';

export const DISTRICTS = [
    'Home Street',
    'Steam Works',
    'Hedge Gardens',
    'Fairground',
    'Railway Yard',
    'Old Quarry',
    'Power Station',
    'Snow Hill',
    'Harbor',
    'Midnight',
] as const;
/** Streets in each district. */
export const DISTRICT = 10;

const TEXT = `
First Dash: car
Both Ways: car scooter
Rolling Pin: roll car
Scooter Club: scooter scooter car
Steam Grates: vents scooter
Big Trucks: truck car truck
Through the Hedge: hedge car hedge
Merry-Go-Round: car wheel
Kettle Corner: vents roll car
Five Lanes: car scooter truck scooter car

Ring Around: ring roll
Garden Rollers: hedge roll hedge roll
The Early Train: train car
Steam Wheel: vents wheel
One-Way Street: car car truck car | oneway
Loose Wires: beam car beam
Two Rings: ring ring
Rush Hour: scooter car scooter car | rush
Level Crossing: train hedge train
Corner to Corner: vents beam vents car | corner

The Boulder: boulder car
Tight Squeeze: hedge vents hedge vents
Wheel and Rail: wheel train
Traffic Jam: car truck truck car truck | jam
Hot Wire Garden: hedge beam hedge beam hedge
Hedge Maze: maze car
Rolling Rows: roll roll roll roll
Ring Road: car ring car
Two Boulders: boulder scooter boulder scooter | two corner
Maze Runner: scooter maze vents | corner

Bowling Alley: bowl vents
Teacups: wheel ring | two
Green Wave: car car car car car | wave
Popcorn: vents roll vents roll vents
Bowling for Trucks: truck bowl truck
The Vault: vault car
Tunnel of Steam: hedge vents vents hedge scooter
Bumper Cars: car car car car car car | jam
Boulder Fair: boulder wheel scooter | two
Grand Parade: truck scooter train scooter truck | oneway

Crossfire: car cross car vents
Double Track: train train
Signal Failure: beam train beam train
Shunting Yard: train roll train roll
Three Parcels: car hedge car | three
Turntable: ring train train
Freight Maze: maze train
Wires and Wheels: beam wheel beam car | two
Rail and Bowl: train bowl | corner
Terminal: train car train car train | rush

Whirligig: car whirl vents car
Rock Slide: boulder scooter boulder scooter boulder
Quarry Cross: cross boulder vents car
Dust Devils: whirl roll whirl | two
Rubble Garden: hedge boulder hedge boulder
Geyser: geyser car geyser
Stone Vault: roll vault roll
Mine Carts: train boulder train | oneway
Bowling Stones: boulder bowl scooter | three
Bedrock: boulder cross boulder | three

Blackout: blackout car
Short Circuit: beam beam beam beam beam beam
Steam Turbine: geyser whirl geyser beam | two
Live Rail: blackout train blackout train
High Voltage: beam vents beam vents beam vents | two
Express Line: express car
Power Cut: blackout roll blackout roll blackout car
Spark Alley: beam bowl beam scooter | three
Charged Maze: blackout maze blackout beam scooter
Overload: blackout geyser beam geyser | three

Snow Diamond: scooter diamond scooter vents | three
Sledge Run: scooter scooter scooter scooter scooter scooter | rush three
Snowplow: express hedge express
Frozen Rings: ring vault
Avalanche: boulder diamond scooter scooter | three
Pinwheel: car pinwheel car vents
Icy Hedges: hedge roll maze roll car
Ski Lift: cross roll cross | three
Cold Steam: geyser vents geyser vents geyser | three
Summit: diamond pinwheel | corner three

Minefield: car minefield car vents
Container Ships: truck truck truck truck | wave
Propellers: pinwheel whirl | three
Dock Express: express truck express truck | oneway
Harbor Mines: roll minefield roll truck truck
Portcullis: portcullis car
Lock Gates: portcullis roll portcullis roll portcullis car
Rigging: diamond beam cross | three
Customs: portcullis vault portcullis
High Tide: minefield minefield | three

Stampede: stampede scooter stampede | three
Moon Wheel: wheel pinwheel | three
Ghost Train: express blackout express blackout
Night Shift: portcullis minefield car
Twin Vaults: vault vault
Nightmare Maze: portcullis maze geyser express
Falling Stars: diamond stampede | three
Last Express: express express train express | rush
Midnight Rush: geyser express pinwheel | three
The Long Way Home: portcullis express boulder blackout vents scooter | corner two
`;

export const TOUR = readRecipes(TEXT);

/** The district of a level. After the last one they come round again. */
export const districtOf = (level: number) =>
    Math.floor((level - 1) / DISTRICT) % DISTRICTS.length;
