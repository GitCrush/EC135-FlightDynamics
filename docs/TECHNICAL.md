# EC135 Flight Dynamics — technical notes

The detailed companion to the [README](../README.md): model tables, the
calibration against the published data, the control-response audit, the
scenario analysis, the scene, the tutor and the coach. Figures are from the
test suites in [`test/`](../test).

Built on the same idea as
[Grenzbereich](https://github.com/GitCrush/grenzbereich): textbook physics with
every mechanism justified in the code, measured against published numbers,
and instruments that make the limit legible while you are inside it.
Aircraft: Airbus/Eurocopter EC135 P2+ — bearingless four-blade main rotor,
Fenestron, two turbines with FADEC, counterclockwise rotor seen from above (left pedal
with power, left skid low in the hover, the torque yaws the nose right), as on
the BO105 and BK117 it descends from. (Until 1.8 the model turned clockwise;
the flight-test author found it, see [Rotor sense](#rotor-sense-18).)


## What the model does

| Part | Model |
|---|---|
| Main rotor | Blade element per blade, time-marching at 360 Hz (55 steps per revolution). Each blade is a rigid beam on an offset flap hinge (8.7 %, which alone gives the published hub stiffness, so no spring), flap frequency ratio 1.07. A droop stop holds the blades of the stopped and the slow rotor at −6° (an elastic contact, fading out between 40 and 60 % NR); in flight the blades flap freely, as a bearingless rotor's do (2.26.1; until then a rigid stop at −6° acted at every rotor speed). The flap equation is derived from the Euler equation of the blade with the hub rotating at body rates (Coriolis terms), so rotor damping, the control phase (~79°; the flap/pitch coupling is not in this figure) and the cross-coupling off nominal rotor speed all follow from the same loop. Lift acts along the normal of the flapped blade, so the thrust tilts with the tip-path plane. Eight elements per blade, denser towards the tip, so the tip-loss factor (B = 0.97) acts. Section model with Mach-dependent stall and drag divergence, and dynamic stall per element (separation delayed by ~10 semi-chords of travel, attached lift above the static maximum until then, reattachment 2° below the static stall angle). Rotor and gearbox polar inertia 2000 kg m². |
| Inflow | Pitt-Peters dynamic inflow: uniform state with apparent mass, Glauert skew gradient, moment-driven gradient states (more downwash on the lifting side). Vortex-ring region from the Leishman empirical curve, scaled to join the model's own hover inflow, with seeded low-frequency roughness (periods of ~1.5–6 s, 15–30 % of thrust peak to peak) that peaks in the ring and power settling in the developed ring; Cheeseman-Bennett ground effect. |
| Fenestron | Ducted-fan momentum theory with the axial flow through the duct (fan carries about half the static thrust, the shroud the rest; the duct's ram drag gives most of the hover yaw damping; augmentation fades in forward flight), three blade elements with stall, inflow lag, reverse thrust without the lip share. Pedal gearing −25° (right stop) to +40° (left stop), 12° at centre. |
| Engines | Two turbines as power lags with acceleration limits, FADEC PI governor (ζ ≈ 0.4) with load feedforward referred to nominal NR, ratings from the torque ratios of the EASA type certificate (AEO take-off 5 min, MCP; OEI 30 s, 2 min, MCP) with their time limits, turbine lapse with altitude and temperature, freewheel, FLI. The airframe reacts the main-rotor mast torque only; the rotor speed couples with yaw acceleration. Start sequence and shutdown; fuel burn comes off the mass. |
| Controls | Servo and linkage lag 20 ms (fitted to the published roll phase delay), actuator rate limits. |
| Airframe | Drag areas by axis, unstable fuselage (Munk) pitch and yaw moments going as u·w and u·v, rotor download, side area in strips that also see the rotor downwash as crossflow, stabiliser with the rotor-wake hump through transition, cambered fin (zero-sideslip lift coefficient 0.9, stall at 24° effective angle) and end plates; fin and stabiliser see only the flow across their span. In balanced cruise the fin carries about two thirds of the anti-torque. |
| Ground | Four skid contact points plus tail bumper, spring-damper on the terrain normal, anisotropic friction (skids slide forward, dig in sideways). Dynamic rollover, blade strike and tail strike are consequences, not scripts. |
| Environment | ISA with temperature offset (density altitude), wind with boundary layer, Dryden-like turbulence, gusts. Terrain from a deterministic value noise with a lake, a ridge on the horizon, a slope mound, a confined area in a tree ring and a hospital rooftop pad 22 m up; the physics and the renderer read the same height function, so a skid on a roof edge falls off it. |

Aircraft data (`src/20_heli.js`) comes from the sources listed below where
public; the remaining estimates are marked as such in the code and are the
first things to revisit when the harness disagrees with the flight manual.

## Measured (harness, 2500 kg, ISA)

Release 2.1. The tag says how far a number can be trusted (see
[Validation](#validation-18) below): **VAL** compared with a published
figure the model was not tuned to, **CAL** a published figure a parameter
was fitted to, **RULE** a published limit implemented as written, **KNOWN**
an open deviation; untagged rows are plausibility checks against textbook
ranges.

| Quantity | Model | Reference / expectation |
|---|---|---|
| Hover power OGE, 1000 ft | 422 kW (442 kW at the engines), FLI 7.2 | ~55–65 % torque at this weight |
| Hover blade pitch (0.75 R) | 9.5° | 8–10° from C_T/σ = 0.076 |
| Hover pedal / attitude | 38 % left; 3.1° nose up, 3.5° left skid low | left pedal, left skid low (counterclockwise rotor) |
| Hover in 25 kt crosswind (at the aircraft) from the right | 47 % left pedal, no fan stall | the wind on the Fenestron's wake side needs the most pedal |
| Power IGE at skid height | −12 % | Cheeseman-Bennett, 10–18 % |
| Level flight 60 / 100 / 120 / 135 kt | 236 / 324 / 436 / 559 kW (balanced) | bucket 55–70 kt |
| Anti-torque in balanced cruise, 120 kt | fin and fuselage carry it, the Fenestron runs at zero thrust; pedal 0.83 right of the hover pedal | **CAL** Airbus IN 3540: the fin takes the anti-torque in cruise, the pedal goes back toward the Fenestron's zero-thrust position (fin camber set with it) |
| Directional derivatives, 90 kt, by component | fuselage weathercock −0.248 m³/°, yaw damping −0.07 1/s; fin + Fenestron +0.579 m³/°, −1.09 1/s; total weathercock +0.327, dihedral −0.275 m³/° | Kampa et al. 1997, Fig. 18: fuselage −0.26 (**CAL**, yaw moment volume set to it), ~0; fin + Fenestron +0.51, −1.35; total +0.25, −0.30 (**VAL**) |
| Steady autorotation, 65 kt | pedal 0.89 right (ball centred), Fenestron −620 N | **CAL** Airbus IN 3540: negative Fenestron thrust near the right stop against the fin (right-stop pitch set with it) |
| 137 kt at MTOW 2910 kg near sea level | maximum continuous power (engine load / MCP 1.00) | **CAL** 137 kt cruise (frontal drag area fitted) |
| Climb at 65 kt, MTOW, sea level | 1490 fpm at MCP, 1790 at take-off power | **VAL, weak** ~1500 fpm published, power setting not stated |
| Climb at Vy, take-off power, 2500 kg | 2120 fpm | ~2000 fpm (estimate) |
| Hover ceilings OGE, 2835 kg, flown 30 s | hold at 2685 m ISA and 1785 m ISA+20 at take-off power, NR 100 % | **CAL** EC135 P2 data (turbine lapse fitted) |
| Autorotation 65 kt, collective full down | 1990 fpm, NR 100 %; energy balance 1.05 | 1700–2200 fpm |
| Double engine failure at 40 kt, collective raised to the top | NR 69.9 % at 2 s, 60.8 % at 3 s | **CAL** Airbus simulation in AAIB AAR 3/2015, 1.16.4: 69–71 % at 2 s, ~61 % at 3 s (rotor inertia fitted) |
| Roll bandwidth / phase delay, 75 kt | 3.66 rad/s / 58 ms | **CAL** 3.7 rad/s / 55 ms (ERF 1997, Table 4): the servo lag is fitted to the phase delay, Ixx comes from the same paper |
| Pitch bandwidth / phase delay, 75 kt | 2.55 rad/s / 95 ms (2.32: the stabiliser's dynamic pressure and the wake's downwash gradient; 2.85 / 93 ms in 2.16 with the 25 ms equivalent delay in pitch; 3.01 / 70 before, collective fixed during the sweeps) | **KNOWN** bandwidth 1.84 rad/s published: the short period is quicker (see *The two open physics items*); **CAL** phase delay 92 ms published, the delay fitted to it (see *The engine start and the pitch channel's delay*) |
| Hover oscillation (linearised, controls fixed) | period 12.4 s, doubles in 5.3 s | slowly unstable, as every helicopter in the hover |
| Hover yaw damping N_r | −0.557 1/s | **CAL** DLR identification, about −0.5 1/s |
| Dutch roll, 60 kt | 1.61 rad/s, ζ 0.23 | DLR identification 1.80–1.86 rad/s (**CAL**, Izz chosen with it), ζ 0.24–0.28 (**VAL**) |
| Dutch roll, 100 kt | period 2.7 s, ζ 0.24 (linearised; flown 2.55 s) | flight-test author: 2.5–4.5 s |
| Retreating blade stall, 140 kt, 2910 kg, 2.7° aft cyclic | onset at 1.23 g, nz peak 2.0 g, nose up 25°, roll left 56° at 3 s, back to 21° at 5 s | local stall well below the limit load, as on the aircraft |
| Abrupt pull-up from 140 kt, 2910 kg | peak C_T/σ 0.175 at μ 0.311, 1.87 g | **VAL** Kampa 1997, Fig. 22: limit 0.176 at that advance ratio (ratio 0.99) |
| Vortex ring, collective held | thrust fluctuation 19 % peak to peak (detrended), periods 2–6 s | **CAL** 10–40 % (Johnson; amplitude set to it) |
| Collective dump / pull in the hover | NR 99–102 %, settled within 6 s | FADEC holds 97–104 % (TCDS power-on range) |
| Cold start to 100 % NR / rotor stop | 62 s / 141 s | about a minute to start |
| Vortex ring | detected at 1600 fpm vertical, cleared with forward speed | |
| Engine ratings | ratios as in the type certificate at every altitude and temperature | **RULE** TCDS EASA.R.009 |
| OEI in hover, 2500 kg, 1000 ft | held, NR min 98 %, FLI 10.7 (between OEI continuous and the 2-min rating), 2.5-min warning on time | **RULE** TCDS time limits |
| Steady vertical descent, 0.35–0.5 vh | induced velocity within 2 % of the empirical curve, independent of the path | Leishman (2006) |
| Roll / pitch rate, +20 % cyclic, 1 s | 17 / 20 °/s | crisp hingeless response |
| Yaw rate, +50 % pedal | 131 °/s after 2 s | agile in yaw (no published data found) |

Run `npm test` (`node test/consistency.js && node test/tutor.js && node
test/handling.js`) for the full list; it exits 1 on any ERROR. The first two
suites check the physics and the lessons through the autopilot and an ideal
student who sets the controls directly; `test/handling.js` checks what a
human uses: keys, mouse and gamepad through the input models and control
laws, looking for jumps, swing-back, overshoot, asymmetry, wind-up and bad
hand-overs (it was added after a pedal swing-back the first two could not
see). `test/realism.js` (from 2.23.0) flies what nobody scripted: random
flights in every level with every device, a robot pilot stringing random
intentions together, guards every frame and every flight's log read as a
pilot's log is (`test/loganalyze.js`); CI flies a fixed campaign on every
push and a fresh random sample every day. Besides, it sweeps the speed
(S1: trim and step responses from 0 to 140 kt, looking for kinks) and flies
the static longitudinal stability as the certification rule asks it (S2,
CS 27.173: collective fixed, the cyclic forward for a faster speed). The
findings and what became of them: `docs/REALISM_AUDIT.md`.

## Sources and calibration

Aircraft data that is public comes from Kampa, Enenkl, Polz, Roth
(Eurocopter Deutschland), *Aeromechanic Aspects in the Design of the
EC135*, 23rd European Rotorcraft Forum, Dresden 1997 (ERF archive), and
the model form follows Seher-Weiß, *ACT/FHS System Identification
Including Rotor and Engine Dynamics*, J. AHS 64, 2019 (DLR elib). From the
1997 paper the model takes:

| Quantity | Paper | Model |
|---|---|---|
| Rotor moment capacity | ~2000 Nm per degree of cyclic flapping (8.7 % equivalent hinge offset, no spring) | hinge offset 8.7 %, 32 kg blade, no spring → 115 kNm/rad |
| Blade twist | 10° root to tip | −10° linear |
| Flap/pitch coupling δ3 | +7.5° | +7.5° |
| Cyclic ranges | lateral 15°, longitudinal 21.8° total | ±7.5°, +12.6°/−9.2° |
| Stick travel | 160 mm lateral, 215 mm longitudinal | mouse default 1600 px for full stick |
| Pitch / roll bandwidth and phase delay (75 kt) | 1.84 rad/s, 92 ms / 3.7 rad/s, 55 ms | roll 3.66 rad/s, 58 ms (calibrated: 20 ms servo lag); pitch 2.94 rad/s, 67 ms (open deviation) |
| Stabiliser | 2.6 m × 0.52 m, inverted GA(W)-1 with Gurney flaps, end plates 0.36 m², fin 0.9 m² | 1.35 m², a = 4.5, end plates 0.36 m², fin 1.0 m², centre of pressure 1.45 m above the CG (camber and incidence as a zero-sideslip lift coefficient of 0.83, set with Airbus IN 3540) |
| Fenestron | 1.0 m, 10 blades, chord 0.05 m, tip speed 188 m/s | as given; pedal gearing −11°..+40° (right stop set with Airbus IN 3540) |
| Main rotor | R 5.1 m, chord 0.288 m, tip speed 211 m/s | as given |
| Ratings (1997 version) | MCP 2×283 kW, TOP 2×308 kW, OEI 2.5 min 410 kW | P2+ ratings from the EASA type certificate's torque ratios (below) |
| Performance (1997, 2630 kg) | 141 kt cruise, Vne 155 kt, HIGE/HOGE 4300/3700 m | see the measured table |
| Directional derivatives, 90 kt (Fig. 18, Eurocopter model checked in flight) | fuselage, fin + Fenestron, rotor: weathercock, dihedral, yaw damping | fuselage yaw moment volume set to its weathercock; the rest compared (measured table) |

The engine limits follow the EASA type certificate (TCDS EASA.R.009, EC135
P2+), given there as torque in percent of a reference: AEO take-off 2 × 78 %
for 5 minutes, AEO maximum continuous 2 × 69 %, OEI 30 s 128 %, OEI 2 min
125 %, OEI continuous 89.5 %; rotor speed power on 97–104 %, power off
85–106 % (above 1900 kg). Each rating is pRef · ratio · min(k, NR/100):
the gearbox torque limit at the present rotor speed, or the turbines' lapse
k = 1.016 · δ · θ^−1.513 when the air is thin or hot, one lapse for all
ratings, so the certificate's ratios hold everywhere. The lapse is fitted to
the two published hover ceilings, where the engines' whole load (rotor,
Fenestron, gearbox accessories, friction and gear-mesh losses, in a steady,
non-turning hover) equals take-off power; it comes out flat-rated to about sea level
ISA. The absolute scale pRef (700 kW twin take-off) is an estimate.

Still estimates: Ixx and Iyy, the absolute gearbox power, the forward/aft
split of the longitudinal range, the Fenestron duct factor, the left half of
the pedal gearing and the fan's blade stall angle, the strength of the
power-settling term, the dynamic-stall delay, the blades' torsional
stiffness and separated-flow moment arm, the gear-mesh losses.
Fitted (CAL): the turbine lapse (hover ceilings), the frontal drag area
(1.67 m², 137 kt at MCP) and the servo lag (roll phase delay); since 1.9 also
the rotor polar inertia (2000 kg m², the Airbus simulation of a double engine
failure at 40 kt quoted by the AAIB), the yaw inertia (4900 kg m² since 2.1,
the DLR Dutch roll at 60 kt), the fin camber (0.83, Airbus IN 3540: the fin
takes the anti-torque in cruise), the Fenestron's right-stop pitch (−11°
since 2.1, IN 3540: reverse thrust near the right stop in autorotation) and
the vortex-ring roughness amplitude (10–40 % of thrust); since 2.1 the
fuselage's yaw moment volume (Kampa et al. 1997, Fig. 18). Four of these
sources are also sources of the flight-test cards (F4, F6/H7, F1, and Kampa
for several); those cards are no longer independent checks of these
parameters.

## Scenario analysis

`node test/scenarios.js A|B|C|D|E` checks signs and magnitudes in normal and
limit manoeuvres, and what the aids do there. Winds are given at the
aircraft's height. Figures from release 2.1.

A — yaw and pedals: Fenestron power rises in a left pedal turn (against the
torque) and falls in a right one (45 / 37 / 31 kW: the yaw changes the fan
inflow); full left pedal from a trimmed hover with the SAS off gives
107 °/s after 1 s and 173 °/s after 3 s and stalls a third of the fan; full
right pedal takes the fan to reverse thrust, so the rotor torque and the fan
yaw the aircraft together (109 °/s after 1 s), damped by the fin and the
tail boom dragged sideways; +10 % collective yaws the nose right (26 °/s), a
total engine failure yaws it left at about 105 °/s with the pedals still
(the flight manual: "yawing motion nose left"); at 65 kt autorotation needs
more right pedal than powered flight (0.86 against 0.30); the smallest
pedal margin in a hover is with the wind from the right (56 % at 17 kt);
in cruise, right pedal gives sideslip from the left, a small roll to the
right (dihedral effect) and a weathercock return. No published yaw
response was found to check the yaw rates against.

B — cyclic and limit manoeuvres: positive speed stability (+2.8° pitch 2 s
after a 5 m/s speed increase); pitch–roll coupling 40 % (forward stick) and
21 % (right stick); retreating blade stall at 140 kt and 2.0 g pitches the
nose up 28° and rolls the aircraft to the left, the retreating side of a
counterclockwise rotor; at 0.10 g the hingeless rotor keeps full roll
control; Vne reached in a shallow descent with 10 % forward stick left and
an advancing tip Mach of 0.84 (from 1.9 to 2.0 this row read 0.00: the
tip Mach number was computed but not stored); a quick stop with the pedals
held still yaws right at up to 147 °/s as the fin unloads and the power
comes in, with the feet working 13 °/s (the scripted feet act in fan
pitch, so the gearing estimate does not change the pilot); an
autorotation flared at 80 ft lands at 238 fpm with NR peaking at 105.5 %;
total power loss in a 3 m hover cushions to 191 fpm.

C — the aids in those manoeuvres: the attitude command reaches 30° pitch
and 34° bank (cubic shaping: fine near the centre); at 100 kt the yaw axis
coordinates the turn (bank 41°, ball 0.3 m/s²) and the roll axis holds the
heading when the stick is centred; going to take-off power changes the
sideslip by 2.0°; dumping the lever into an autorotation entry changes it by
4.0°, where the pedal reaches the right stop (at 100 kt the fin needs more
reverse thrust than the stop gives). The pedal anticipation in forward
flight follows the mast torque (0.096 of the pedal travel per kNm at
100 kt): until 2.0 it followed the lever with the cruise slope, pushed the
pedal ahead of the torque and twice too far in a dump, and the nose swung
8° the wrong way. The keys reach the 30-second OEI rating; with the
engines out the collective key throws the lever (0.4 s) and NR stays at
91 %; the coach names the rotor limit first.

D — main and tail rotor at the limit (2910 kg, ISA+20): see
[the section below](#limits-of-main-and-tail-rotor-17-18). A tail drive
failure in the hover spins the aircraft right at 134 °/s after 2 s; at
100 kt the fin holds the nose at 2° of sideslip down to ~56 kt.

E — modes and recoveries: the linearised hover has a slowly unstable
oscillation (period 12.4 s, doubles in 5.3 s); at 100 kt the Dutch roll
has a period of 2.7 s and a damping ratio of 0.24, the phugoid 28 s; the
transverse-flow effect rolls the aircraft by 5–7° through 12–25 kt with
the lateral stick frozen; vortex-ring recoveries: below.

## Control response (audit)

`node test/controls.js` measures open-loop responses from a trimmed hover
with the SAS off, per 10 % of full control (rates in °/s, attitude change
in ° after 1 s):

| Control, +10 % | rate @0.5 s | @1 s | @2 s | cross-coupling @1 s |
|---|---|---|---|---|
| lateral cyclic (0.75° blade) | 8.2 | 6.6 | 4.2 | −1.5 °/s pitch rate |
| longitudinal cyclic (1.09° blade) | −7.4 | −9.9 | −7.9 | −2.3 °/s roll rate |
| pedal (2.6° fan pitch) | 10.9 | 17.5 | 27.2 | |
| collective, pedals fixed (yaw) | −6.1 | −18.1 | −35.0 | +510 fpm after 2 s, NR 100.5 % |

Roll subsides by itself as the aircraft picks up sideways speed (the rotor's
flapback with velocity), pitch and yaw keep going: rate-like axes. Hub
moment stiffness 115 kNm/rad from the paper, roll/pitch/yaw inertia
2400/7000/5000 kg m², control lag to 50 % of the rate 0.11 s (20 ms servo
lag, actuator rate limit, flap and inflow dynamics). The mouse's
travel for full stick (setup) is the hand-to-stick gearing; the real stick
moves 80 mm sideways and 108 mm fore/aft per side. Collective changes yaw
the nose hard without pedal (−35 °/s after 2 s for +10 %): that coupling
is real and is what the heading-hold pedal model absorbs for keyboard
pilots.

## The scene

Own WebGL, one ground mesh with a procedural shader in world metres:
fields with crop rows and hedgerows, pasture and alpine meadows, rock on
the slopes, snow, the airfield (runway 18/36 with markings and edge
lights, taxiway, apron with TLOF marking, pad with ring and H), the roads,
the town's streets, the lake with sun glint; the rivers as their own
ribbon. A sky dome with a cloud layer projected on a plane at 1500 m that
drifts with the wind. Forests of trees (2.9.2: instanced, some 104,000),
a control tower (the tower camera sits in its cab), hangars, a fuel
station, a village with a church, three wind turbines that face the wind
and turn with it, two power lines, windsocks that droop when it is calm,
and since 2.9 a world around it: see below.

### More to see at the same cost (2.33.0)

Asked for: better graphics, more elements and variety, without a loss of performance. Measured before and after in twelve
views (the pad, the field from the cockpit, the village, the lake, the town from above and from among its towers, the
mountains, the valley, the forest, dusk, 700 m up, a farm) with the browser's software renderer, where every triangle and
every pixel's shader costs time that can be read off: the frame time (the best of 13 frames per view, summed) 2694 → 2560 ms
(−5 %), the draw calls 1916 → 1815 (−5 %), the triangles sent 2.980 → 2.964 million (−0.5 %). No view is slower.

**What pays for it.**
- *One draw call for all that moves* (86_life.js `lifePut`, `lifeFlush`): every car, parked car, windsock, turbine rotor
  and the boat was a call of its own with some twenty uniforms, and again in the shadow pass (up to forty calls a frame
  near the roads). Their shapes are now kept as arrays, turned and moved into one buffer per frame (a few thousand
  vertices) and drawn at once; the shadow pass draws a part of the same buffer.
- *The town's windows in the shader* instead of a box per floor (22 400 → 13 300 triangles; the difference went into the
  town's trees, which are part of its mesh and so cost no call).
- *The lake's noise* fetched only where the lake is (one texture fetch less for every pixel of the land).
- *The scenery's shadows* fade out between 2 and 2.6 km (from the field the town's 20 000 triangles were drawn a second
  time for shadows lost in the haze).
- The sky dome has 144 triangles instead of 576 (the shader takes the direction per pixel); the near conifer's top tier
  and the near broadleaf's small crown have a quarter fewer facets.

**What it buys.**
- *Buildings* (`FS_BLD`): the scenery's meshes carry a material beside the ground's height (aT: 1 plain, 2 a wall with
  windows, 3 a glass facade, 4 a house). Windows by the height over the ground (3.2 m floors) and the distance along the
  wall (2.9 m bays), each pane its own shade, a glint of the sun, filtered by the pixel's footprint; at dusk
  (`R3.night`, the sun under 13°) four in ten are lit. Eight wall colours in the town.
- *Lights* (86_life.js `lifeLights`): points in one call with the smoke's program, added to the picture. The aircraft's
  always; the field's, the town's 462 street lamps, the houses', the cars' and the red obstacle lights at dusk. A light
  further off than its size would show is kept at 3.4 pixels and dimmed.
- *Clouds* lit from where the sun stands: the cloud field sampled once more 300 m toward the sun in place of an unrelated
  second field (the same number of fetches); the rims light up against the sun. Cirrus from three scales of one fetch.
- *The land*: a shade of the relief baked into the ground's vertices (the land within 220 m against the place: hollows
  darker, ridges lighter; the ground mesh's unused second colour channel), the rock in warped beds of 6 m, the lake's
  shallows and a glitter on its sun path, the sports field (a pitch of 100 x 64 m with its lines) painted by the ground
  shader inside its own bounds.
- *Trees*: poplars (a broadleaf 2.4 times as tall as wide), orchards, an avenue, rings round the camp and the sports
  field, one broadleaf in twenty a yellow-green of its own, a wider range of brightness, the crowns lighter above than
  under: all from the two shapes there were, by each instance's proportions and colour, so no new draw call.
- *Things* (`buildExtras`): parked aircraft, a tanker, the jetty with its boathouse and boats (the old jetty lay on the
  lake's bed 40 m from the shore the 2.10 lake has), racing marks, the camp site, the goals and the club house, solar
  panels, bales, herds, greenhouses; moving with the cars' call: a second boat, a balloon, a tractor with its dust.

**The fields the shader paints, known to the script** (`fieldAt`, `gndHash`): the bales stand on stubble, the tractor
ploughs a ploughed field and the herds graze meadows because the script computes the shader's field hash step by step in
single precision. (`ngHash`, written for the downwash's dust, takes its arguments in double precision: one hash in seven
comes out different.) A piece whose hash lies within 0.012 of a threshold is left alone (`safe`): a GPU that fuses a
multiplication and an addition moves the hash by a few thousandths.

**Not in the physics**: everything listed under *Things* and the new trees, as the village, the farms and the single
trees before. The aircraft flies through them.

### The world (2.9)

**The land.** One function gives the ground to the physics and the mesh
(`groundH`, 10_atmo.js); the mesh reaches 7 km. *(2.50.0)* "So they never
disagree" was true at the mesh's corners only: it was 250 x 250 vertices
spaced quadratically from the airfield, cells of 30 m at 500 m and 65 m at
2.4 km, straight between their corners, and everything else stood on the
function itself. Reported as crowns hanging in the air and houses hovering:
1.5 to 2.2 km out one tree in eight had its foot more than 0.5 m above the
drawn ground, the worst 3.4 m, in the hills beyond 10 m. Now:
`tgLines()` gives the grid's lines (the same north-south and east-west):
4 m at the pad growing to `TG.LF` = 14 m, 14 m at most out to `TG.RF` =
3.2 km, where everything stands, then growing to the old spacing by 4 km;
587 lines each way. `drawnH(n, e)` is the height of the drawn ground: the
function at the lines (each taken once, on demand), straight between them,
a cell split as its two triangles are. Trees, bushes, rocks and reeds are
packed at `drawnH`; the scenery stands on `drawnLow` (the lowest drawn
ground within 5 m, for a house under its whole footprint: a flat base on a
slope is let into the ground uphill and stands in the air nowhere), its
shadows fall on `drawnH`, the cars drive on it. So what stands on the
ground meets it by construction, on any grid; the grid's fineness is for
the aircraft, which stays on `groundH` (the drawn ground is within 0.2 m of
it under 95 % of the trees, 0.4 m under 99 %). The mesh's normals are the
drawn surface's own. It is drawn in blocks of 36 x 36 cells, each at every
line, every other or every fourth by its distance from the eye (`TG_LOD` =
700 and 1600 m; `tgLod`), so 14 m cells cost triangles only near by: some
30 000 to 60 000 a frame, where the old grid drew 20 000 to 45 000. A skirt
6 m deep round every block closes what a coarser neighbour leaves open.
32-bit indices (`OES_element_index_uint`); without them every third line,
and `drawnH` with it.

*(2.51.0) Cones and trunks.* `gCone(x0, r0, x1, r1)` with `R: UPX` runs up
for a positive length. Ten pieces gave it negative: every tree's trunk (so it
stood in the ground under a crown that began 2.9 m up), the tower's shaft,
the spires, the silo caps, the cones. A test now refuses a negative length.
`zk(z, k)` in the trees' vertex shader and their shadows' keeps a slender
tree's trunk (height to width over 1.6: the poplars) from being drawn out
with its crown.

*(2.51.0) Houses.* `gBuilding(b, T, R, o)` builds one from a spec
(`houseSpec(rng)`, `barnSpec(l, w, h)`): base, walls, gables, two roof slabs
with overhang and a ridge, windows (`win`: frame, glass, sill, shutters as
flat pieces 2 to 6 cm off the wall), door with steps and canopy, chimney.
Pieces are gathered by material and colour and added once each; every piece
is wound by the normal it is given (`poly`), which a test holds. `T`'s height
is `drawnHigh` (the highest drawn ground under the footprint) and the base
goes 2.5 m down from it. Materials in `FS_BLD` by `aT.y`: 5 roof tiles
(courses down the slope from the surface's own normal, every other shifted,
fading to their mean by 190 m), 6 boards, 7 plaster and stone, 8 glass; the
painted window rows (2 to 4) stay for the buildings not rebuilt yet. Each
house draws from its own random stream; the streams the old boxes drew from
are still drawn from, so nothing else in the scenery moved. *(2.52.0)*
`hangarSpec()` and `gChurch()` build the airfield's hangars, the church
and the chapel with it (`o.gate`, `o.wins`, `o.roofMat`, `o.plain`).

*(2.56.0) Flat-roofed blocks.* `FS_BLD` materials 9 (a block: window by
window) and 10 (bands of glass) draw a wall from `u` (along it, world
metres) and the height over the ground: ground floor `FAC.g0`, floors
`FAC.fh`, bays `FAC.bw` (`g0r`, `fhr`, `bwr` for the bands). Because the
bays lie on lines of the world, `blockParts(bd, c)` can place balconies
and an entrance on them without the shader knowing: centres at
`(k + 0.5) * FAC.bw`, slabs at `FAC.g0 + f * FAC.fh`. The town's blocks
(`TOWN_B`) and the hospital (`BUILDINGS`) keep their boxes, which are the
physics'. Material 8 (glass) is now bounded above.

*(2.53.0) Haze with depth.* The veil was `1 - exp(-dist * uFogK)`. It is
now `1 - exp(-dist * uFogK * hazeG(eye height, object height))`, `hazeG`
the mean of `exp(-h / HAZE_H)` (`HAZE_H` = 1200 m) along the line of
sight: `exp(-hc) * (1 - exp(-d)) / d` with `d` the height difference in
units of `HAZE_H`, by its series for `|d| < 0.5`. `GLSL_HAZE` carries the
function into `FS_LIT`, `FS_BLD`, `FS_GND` and `FS_WATER`; a JavaScript
twin of it is what the tests hold against the summed integral. Around the
airfield (within 450 m) the ground stays flat; rolling hills of some ±25 m
come in to 1.4 km; from 1.6 km north the mountains rise, a ridged noise
(sharp crests, broad valleys) of 250 m at first and 900 m beyond 4 km; a
ridge on the horizon from 2.6 km and hazy hills all round from 4.3 km. The
**Kuppe** (2350 N, 700 E) is 260 m high, flat within 14 m of its centre
(the pad, a windsock), its flanks a Gaussian of 400 m (up to about 30°).
The **hill** (1550 N, 950 W) is 42 m high with 8 to 12° flanks; the slope
site on its western flank, inside four cones, has 9°. The **town** stands
on level ground, blended in over 260 m.

**Rivers.** Two Catmull-Rom lines in 15 m steps: the inflow from 3.9 km in
the mountains down its valley into the lake, the outflow from the lake to
the south-east out to 7 km, 24 and 26 m wide. Each carries the level of its
flood plain, which only falls downstream: from the lake up the inflow it
rises at most 0.6 % (3.6 % in the mountains) and stays 1.6 m under the
land beside it. Within 28 m of the water's edge the ground is that plain
(the water lies 6 cm above it); beyond, the land blends back over 30 m
plus 2.5 m per metre of height between them, at most 600 m: a valley
through the hills. A 200 m grid lists the river pieces near each cell, and
each piece only as far as its valley reaches, so the lookup the physics
does some thirty times a step stays cheap: a hover step costs as much as
in 2.8.1 (some 175 μs here), a cruise step some 10 % more. A bridge carries the road over the inflow. Skids in the
water are a ditching ("Ditched in the river").

**The town** (2620 to 1980 S, 1820 to 1180 W): 10 m streets on a 64 m
grid, blocks of one, two or four buildings, taller towards the centre (a
quarter of them glass towers of 32 to 70 m there), some parks. The
high-rise at (2268 S, 1468 W) is 66 m with a pad on its roof; the crane
beside it has a 52 m mast, a 38 m jib and a hoist cable. Every roof is
ground to the physics (`terrainH`: skids, ground effect, blade tips, the
height above ground): the buildings are `TOWN_B` beside `BUILDINGS`.
Window bands, a roof slab with a low parapet (none round a pad), plant on
the roofs; a factory with a 40 m stack west of the town.

**Wires** (`WIRES`): the power line along the north-south road (three wires,
pylons every 70 m, 10.5 m up, 1.2 m sag), the line across the river valley
(five lattice pylons of 24 m, 4.5 m sag, orange and white marker balls),
the crane's jib and its cable; each wire as straight pieces between the
pylons and the low point of its sag. A wire passing within the rotor
radius of the hub and within 0.8 m of the disc's plane (the closest point,
with heights scaled by R / 0.8), or within 1.6 m of the cabin, is a wire
strike.

**The forest** (2.9.2; 85_render.js `vegList`, `buildForest`, `drawForest`).
Every tree, bush, boulder and clump of reeds is an instance of one of a few
shapes at unit size, drawn with `ANGLE_instanced_arrays`: a conifer of three
tiers, a broadleaf with a lumpy crown and a smaller one beside it, each in
three levels of detail (68 and 162 triangles near, 12 and 42 in the middle,
8 and 16 far), a bush, a boulder, a clump of reeds. An instance is 32
bytes (48 since 2.10): its place, size, turn, horizontal stretch (crowns
wider or narrower), brightness, rank (which are dropped first with
distance), phase (sway), and since 2.10 its height to width (0.8 to 1.3),
its hue (yellow-green to blue-green, by the stand and a little by the tree)
and whether it is a birch (white trunk: the trunk's vertices carry a flag,
aT.y; stands of birches on the low ground, half the broadleaves there).
The forests are placed
from the density function (`forestD`) on a jittered grid, 9 m apart within
1.5 km of the field and 12 m further out to 2.7 km: some 104,000 trees as
tall as the crowns the physics sees (11 to 17 m, a swell over 90 m, lower
towards the tree line at 480 m), conifers or broadleaves by the stand
(some 100 m across) and the height (more conifers up the mountains); at
the edge (density 0.53 to 0.57) bushes and smaller trees; none where no
tree may stand (`treeBlocked`: the rivers' banks, the town, the roads, the
wires, the runway, the clearing, the summit, the slope site, the wind
turbines' feet), in the lake or on the steepest rock, and none round the
hospital, which has a clearing of its own. Then the single trees in the
fields, the confined area's ring and the clearing's two rows (which the
physics sees as a ring of 13 m from 24.5 m). The placement takes about
0.35 s when the page starts (a 30 m grid of the density and of the cuts
skips the land without forest), the buffers 0.15 s, some 7 MB in all (2.9.1:
the trees' meshes 82 MB and a canopy mesh). They lie in 120 m tiles, each
type in its own buffer by rank (the single trees first, then a hash of the
place, the boulders the largest first), so that the first part of a buffer
is an even thinning of it; the tiles in
groups of 6 x 6 (720 m) which hold the trees once more for the far shapes.
Since 2.9.3 nothing pops in or changes a whole tile at once: each instance
decides in the vertex shader, by its own distance, which shape is its own
(trees: near shapes to 160 m, middle ones to 750 m, far ones beyond) and
whether it is kept: all trees to 350 m, 55 % at 600 m, 20 % at 1.2 km, none
at 2.2 km (the instances of a rank below that share; one about to be
dropped fades out over 8 % of rank, that is over some 45 m of approach
near and 400 m far, and the kept ones grow up to 60 % to fill the gaps).
The fades (2.11.1) go through the multisample coverage
(`SAMPLE_ALPHA_TO_COVERAGE`: the vertex shader's alpha becomes the share of
a pixel's samples the tree writes), so no blending, no sorting and the
depth test as for anything opaque; a tree that comes into range fades in
where it stands, and the two shapes either side of a band's edge (160 m,
750 m) are cross-faded over 30 m. (2.9.3 to 2.11 scaled a tree about its
foot instead: flying towards a forest, trees grew out of the ground in a
second each, and the shapes switched at once.) Without multisampling the
coverage is all or nothing at half alpha: the switch is then a hard one in
the band's middle, as before;
bushes to 350 m, boulders the largest first to 400 m, reeds to 180 m. For
each tile in view the frame issues, per shape whose band of distances
overlaps the tile's, as many instances (in rank order) as can be kept at
the tile's nearest point; beyond ~2 km the ground's shader colours the
forest (its floor everywhere comes from the density at the ground mesh's
vertices, so it lies under the trees drawn). (2.9.2 chose shape and
thinning per 120 m tile, and the 720 m tiles beyond 750 m drew a fifth of
their trees: flying, whole blocks of forest changed at once.) The light
mode: 55 % of the trees, 15 % larger, the distances three quarters. The trees sway:
each vertex of a shape carries how much it may move (none at the foot, all
at the top, to the power 1.5); the wind moves it 3.5 cm per m/s with two
sines, the downwash pushes it away from where the wake lands, as strongly as
the dust is raised. The rotor's blades in the crowns (below `canopyH`,
under 26 m above the ground) end the flight ("Blade strike: trees"), and
the click-to-fly way counts them as ground. (2.9 and 2.9.1 drew the
forests' inside as one canopy mesh over the density with trees round it, a
closed roof with walls at its edges; from the cockpit it read as a green
mass ringed by trees, and the hospital stood in it.)

**Shadows** (2.11). The scenery casts its shadows the way the aircraft has
since 2.0: a planar projection along the sun (the shadow sun, at 20° or
more), on the stencil, so a pixel is darkened once however many shadows
cover it, blended at 0.42 (trees 0.40), drawn after the ground and before
the aircraft's own shadow. The static meshes (buildings, the village, the
hamlet, the farms, pylons, the churchyard's wall) carry the ground's z
under each vertex as a second attribute (the mesh builder's `wDefault`,
filled from `groundH` as the pieces are added; the wires and the lights
carry a 0 and cast none): the vertex shader sends each vertex down the
sun's ray to that plane, then up to 2.5 m toward the eye along the line of
sight, so the coarse ground mesh does not swallow the shadow. Meshes
without the attribute (the turbines' rotors within 900 m, every car within
400 m, moving or parked) get the plane as a constant attribute. The trees,
bushes and boulders within 220 m (light mode 130; fading over the last
60 m) are the instanced middle shapes projected on the tangent plane at each
foot, the ground's gradient packed per 30 m cell into the fourth instance
attribute (two 12-bit numbers in one float). Reeds cast none. Under the
software renderer a frame costs 0 to 5 % more; 50 more draw calls.

**Settlements** (2.11). The village: a churchyard round the church (a wall
of 1.2 m with a gap at the gate, rows of gravestones, three trees), a
fenced garden of 10 m behind each house with a shed in every other and a
car beside every third (listed as R3.parked; 86_life.js draws them and
their shadows). A hamlet on the north-south road from 640 to 810 N: eleven
houses, six east of the road facing it and five west beyond the power
line, with the same gardens, a chapel at the north end and a barn at the
south; its site was searched for as the farms' are (flat, open, no forest,
no water). The hospital has a car park east of the building (asphalt with
bays in the ground shader, eight cars). Each farm has a car in its yard.

**Fields and farms** (2.10). The fields are no longer 45 m squares: 90 m
cells, each left whole, halved or quartered by its hash, every piece with a
crop of its own (meadow 40 %, a green crop in 0.9 m rows, ripe grain,
stubble, maize in 0.75 m rows, ploughed land with 0.6 m furrows, fallow)
and its row direction. Hedgerows (~1.1 m) and farm tracks (2.6 m, pale
earth) run along some of the pieces' edges, decided per 45 m of edge on the
45 m lattice (a lattice line is an edge at a cell's boundary, or inside a
cell split along it), so both sides of an edge agree. Eight farmsteads
stand in the fields (`farmSites`: their own random stream, where the land is
flat and open, away from the field, the village, the town and the water,
320 m apart): a house with a tiled roof, a barn, a shed, some a silo, four
trees round each; drawn only, as the village is, and no forest within 32 m.

**Nature.** Flowers in the shader: in drifts over the pasture and the
meadows, a dot of 12 to 18 cm in some 45 cm cells (white, yellow, pink;
blue-violet on the alpine meadows), fading into the tint they give the
meadow once a pixel covers more than 3 cm; none on steep ground. As
instances with the trees (near only, the largest boulders to ~350 m):
boulders in groups of one to four, lumpy and flat-shaded, sunk into
the slope, on the steep flanks, the high ground and a few on the hill
pastures, none in the forest; stones along the rivers' banks and in their
shallows; reeds in patches round the lake's shore where the water is
shallow and along the rivers' lowland reaches, blades green at the foot and
straw at the tip, some with a seed head, swaying like the trees. Some 1,050
boulders and 900 stones, 2,150 clumps of reeds. They are drawn only, not
obstacles.

**Light and weather** (the setup: time of day 6:30 to 19:30, visibility
1.5 to 20 km, cloud cover). The sun rises in the east at 6:00, stands 58°
high at 13:00 in the south and sets in the west at 20:00; below 30° its
light turns warmer and weaker, and the sky's zenith, the horizon (the
haze's colour) and the ambient light follow. The haze: a contrast of 5 %
left at the visibility (k = 3 / visibility); below 9 km the sky greys
towards the haze. The clouds' shadows: every lit surface (ground, canopy,
trees, buildings, the aircraft) looks up the sky's own cloud field where
the sun's ray meets the cloud base (1500 m), up to 60 % darker, drifting
with the wind. The aircraft's planar shadow keeps the sun at 20° or more
(lower it would stretch to the horizon).

**Life** (86_life.js; drawn, nothing in the physics; R3.time, so a frozen
frame holds it). Cars (eight colours) and trucks on the main roads at 50 to
85 km/h, on the town's road and through four of its streets at 30 to 45,
keeping to the right of the centre line and turning round at the ends of
their routes, over the bridge on its deck; drawn within 2.5 km. Three
flocks of large birds circling over the lake, the western forest and the
summit, flapping and gliding by turns; a helicopter within 70 m scatters
them (they flee and climb, and come back slowly). Smoke from three of the
village's chimneys and the factory's stack: points that rise, drift with
the wind, grow and fade. A sailing boat crossing the lake, heeling and
rocking.

The aircraft (2.0) is lofted from superelliptic sections interpolated by a
spline, each quad coloured from its centre so that the windshield with its
centre post, the door and cabin windows, the chin windows and the door seams
stay crisp; the engine cowling with intakes and exhausts on the roof, a tail
boom that rises to the Fenestron's shroud (a thick ring with stators), the
swept fin and ventral fin, the stabiliser with its end plates, skids on
arched cross tubes with the boarding steps, rotor blades with the swept,
tapered tip, a generic white and blue scheme. Painted surfaces and glass
catch the sun (specular term). Its shadow is the real silhouette: every
aircraft mesh, blades included, projected along the sun onto the ground
plane under it, each pixel darkened once (stencil), the spinning disc as a
faint dimming.

**The panel (2.6, 2.6.1).** The cockpit view has no 3D frame: the cockpit is
the EC135 P2+ instrument panel, drawn flat across the bottom of the view
(89_panel.js; nominal 1330 × 236 px, scaled down to narrower windows). Under
the glareshield (a padded coaming with a lit lip, stitching and its shade):
straight ahead the pilot's flight instruments as the classic T in black
housings with screws, bezel and glass, airspeed (green 20-140 kt, amber to
155, red line at 155), attitude (sky and ground ball with pitch ladder and
bank pointer), altitude (hundreds and thousands hands), radar altitude
(0-500 ft over 223°, to 2500 ft over 108° more, a flag above), HSI (the card
turns with the heading, the autopilot's HDG bug on it) and vertical speed
(±2000 fpm), with master WARN and CAUT lamps and BARO and HDG knobs; left
of them the CPDS, its warning unit with ten captions (ENG, RPM, FLI, T/R,
XMSN and the trainer's VRS, STALL, FEN, GE, Mdd) and the VEMD (FLI dial and
value, rotor speed with its band, power, engines, OAT and weight, fuel and
the engine mode); further left the trainer's control-position display,
right of the flight instruments the navigation display (the predictor's
scope and height profile) and the rotor-state display, screens in bezels
with soft keys. The surface, the coaming, housings, faces and placards are
drawn once into a cached canvas per window size; needles, the ball, the
card, the lamps and the screens every frame. With the HUD off the trainer's
screens stay dark. While the pilot looks around (`C`) the panel is not
drawn, and from the seat a turning rotor shows only as its blur, not as
blades caught at random. 2.6 had a plain band with the old panel's flight
display cut in, under a 3D frame of posts; `cfg.panel3d` brings the 3D
cockpit of 2.0-2.5 back (without its glareshield).

**The approach view (2.12).** Over the glareshield the cockpit view reaches
36° below the nose line; below that is the panel. On short final and in the
hover what the pilot needs is lower: the landing spot under the nose, the
ground right in front of and under the skids, the drift over it. A pilot
lowers the gaze for that, over the panel and through the two chin windows in
the floor of the nose; in the simulator that took looking around (`C`), which
takes a hand off the controls. So the view does it by itself: below ~60 m
above the ground and ~40 kt of ground speed (a blend `APR.k` of the two,
smoothstep 90-45 m and 55-30 kt, following with a 1.5 s lag so that it slides
once per approach and not with every gust; a new flight starts in its own
view) the line of sight goes down to 25° and the view grows from 62° to 75°
tall, its top keeping 10° of sky above the horizon. The panel stays where it
hangs in the airframe: its top edge at the angle under the nose line where the
normal view shows it (about 20°), so as the gaze lowers it climbs the screen
(89_panel.js, `panelLift`), and the band it leaves at the bottom is the floor
of the nose with the chin windows, 2.0-2.75 m ahead of the CG and 0.24-0.80 m
either side of the centre line, 0.95 m under the eye (36° to 60° down). They
are not a second picture: the scene is drawn with one projection, the floor
over it with the two windows' outlines cut out (their corners projected
through the same camera, so they bank and pitch with the airframe), and the
panel over that. Click to fly picks through the chin
windows too. `cfg.apr` (key `4`, the setup): on, off (2.12-2.12.3 also automatic, see below).

Only on the approach (2.12.1). On the take-off the lowered gaze takes the
horizon's picture away just when the attitude is being set: 2.12 lowered it
after every lift-off too, and in the hover. Now the view is armed when the
aircraft has been away from the ground (above ~90 m or faster than ~55 kt:
outside the blend's envelope; the next time it is low and slow it is
arriving), or when a flight starts in the air above 30 m or faster than 20
kt (the approach exercises); a flight that starts in the hover or on the pad
starts disarmed. It is disarmed after 2 s on the skids (a bounce keeps it)
and by a departure from the hover or a go-around: 2.5 s of climbing above
300 fpm while the ground speed grows (smoothed over 0.6 s), or above 600
fpm. A flare climbs while it slows down, and a correction in the hover is
short; neither disarms it. The browser test flies it with the autopilot:
lift-off and climb in the hover to 40 m without it, departure to 150 m,
approach to a hover with it, a correction climb that keeps it, a departure
from the hover that ends it, a landing after which it goes, a lift-off
without it.

A picture-in-picture "belly camera" (a second, small view straight down in a
corner) was built first and dropped: it costs a second pass of the scene, and
a second picture with its own scale and orientation is one more instrument to
read, not a view out of the aircraft.

What it costs (2.12.2). 2.12 drew the scene over the whole view and cleared
the depth behind the panel and the floor to the near plane, so that the depth
test would turn the fragments there away. It does not for the downwash's
particles: their shader discards the corners of each sprite, which takes the
early depth test away, and right under the eye, in the hover, the sprites are
up to 256 pixels across, hundreds of them, all shaded behind the panel. On a
GPU the frame rate fell as soon as the view came in. Since 2.12.2 the main
pass stops under the panel's top (the scissor test, as in the normal cockpit
view), and each chin window is a pass of its own, after the main one: the
window's screen rectangle (its viewport and scissor), drawn with the full
view's projection cut down to that rectangle (a scale and shift in clip
space: the same pixels, a frustum only as wide as the window). Only what is
in it is drawn: the aircraft, the scene's chunks, the trees (culled by box,
not only by sphere: a sphere round a flat 120 m tile reaches far under the
ground, where a view looking down goes on), the cars within 2h + 40 m of the
eye, the ground, the shadows (the trees' only from their sun side, 50 m out),
the target's column and the predicted path; no sky, no particles. The pixels
drawn are then about those of the normal cockpit view (the windscreen above
the panel, half the view, and the two windows' rectangles, a quarter).
Measured under SwiftShader (978 x 800), the approach view against the normal
cockpit view at the same place: hovering in dust +5 % (2.12.1: +19 %), in
spray -8 % (+17 %), at 3 m over the pad +5 % (+25 %), at 40 m over the forest
+29 % (+33 %; SwiftShader pays for the trees' vertices under the windows, a
GPU hardly). The same culling (boxes for the tiles, cars out of view not
drawn) takes a fifth to a quarter of the draw calls off the normal views.

(2.12.3) Still too slow on an integrated GPU. Three more steps. The main pass draws with the projection cut down to
the part of the view above the panel (viewport and scissor alike: the same
pixels, a frustum that ends at the panel's top), so what lies under the panel
is not even sent, in the normal cockpit view too. The chin windows are one pass
for both: the rectangle round the two, its depth cleared to the near plane and
the two windows punched back to the far plane (a draw with the depth test set
to always), so only the windows' own pixels are shaded and the scene is
traversed once. The windows show the ground within a few metres, where the
ground's shader does the most (the flowers' dots, the finest octave): under
*auto* graphics they switch to the light ground shader when the approach
view's frames come late (the interval's average above 1/52 s for a second, or
the resolution already lowered), and stay so until the view goes. And the
setup has a **performance test**: at the present place, the simulation held,
the view is drawn for 2.5 s in each of eight ways (normal and approach view;
the approach view without its windows and with their ground light; both in
light graphics and with half the pixels), with the frame interval in the
page's own loop, the JavaScript's time to issue a frame, the time until the
GPU has drawn it (a one-pixel read waits for it) and the overlay's, as a block
of text to copy. It tells where the time goes on any machine.

(2.12.4) By key only, and through glass. The automatic view is gone: on the
integrated GPU its frames were still late, and a view that changes by itself
is one thing more to be surprised by. The view comes and goes only with `4`.
What decided it (the arming above: away from the ground, then low and slow;
disarmed on the skids, on a departure) now decides a hint above the panel, for
8 s from the moment the situation arises: on an approach with the view off,
'4 approach view', and on a departure with the view still on, '4 back to the
normal view'. Pressing the key settles the present situation's hint. And the
chin windows are drawn at half the resolution (a quarter of the pixels) into
a framebuffer of their own (colour texture, depth and stencil, no
multisampling) with the light ground shader, then laid into the view through
a glass: a faint green-grey tint, a little less contrast, darker towards the
frame, a faint sheen of the sky at the forward edge. Through a real chin
window the ground looks different from the windscreen too, and the softer
picture reads as the glass's. Under *full* graphics the framebuffer is at full
resolution and the shader the full one; the glass stays. The performance test
measures the windows at full quality as one of its eight variants.

(2.12.6) The windows' framebuffer is drawn before the view, not after it:
2.12.4 switched from the view's (multisampled) framebuffer to the windows' and
back in the middle of the frame, which on tiled and Vulkan drivers stores the
view's samples to memory and loads them again (at 1920 x 1080 with 4 samples
some 130 MB a frame on an integrated GPU's shared memory). Now the windows'
picture is ready when the view begins, the view is drawn in one go and the
picture is laid in at its end.

(2.12.8) Measured pass by pass under SwiftShader, the approach view costs what
the normal cockpit view costs (pad 816 against 832 ms, over the forest 1430
against 1389; the windows' pass 3 to 5 % of the frame). What made it slow on
an integrated GPU is therefore something the software renderer does cheaply.
Two suspects are removed: the floor round the windows was cut open with
'destination-out' on the overlay canvas, a compositing mode a canvas drawn by
the GPU may run on the processor (reading the overlay back each frame); it is
now one path with the openings as holes (even-odd). And when the approach
view runs under 50 frames per second for 2 s, the windows' picture is redrawn
every other frame. The GL line shows the frame rate, and switching the view
shows the rate before and 3 s after, so the cost can be read on any machine.

**2.17.2: the chin windows in the view's own pass.** All of the above drew the
windows as a scene of their own; off by default since 2.13 for the frame rate.
They are on again, and drawn by the view itself: with the panel lifted the
view's pass covers the whole screen, and right after the clear the band from
the panel's top down is written into the depth buffer at the near plane with
the colour off (two triangles), the two windows, 3 cm wider than the floor's
openings, punched back to the far plane (four more). Everything behind the
panel and the floor then fails the depth test before it is shaded; what is
shaded is what shows, above the panel and in the windows, with no second pass
over the scene and no change of framebuffer (`chinOccl`, 85_render.js; the
floor, the rims and now the glass's tint are the overlay's, 89_panel.js). For
the depth test to come before the shader, the downwash's particles no longer
discard their corners (alpha 0 there; they write no depth), are at most
128 px and fade out within 1.5-4 m of the eye. The software renderer of the
tests does not test depth early and is no measure here (approach 971 ms a
frame against 887 for the old windows and 809 for the normal view, 992 × 720,
SwiftShader); on a GPU the approach view costs about the normal view plus the
windows' own pixels. The performance test's *approach* against *approach, no
chin* shows it on any machine. Settings saved before (format 5 or older) get
the windows on once.

2.17.3: the frame rate fell in the approach view on integrated graphics. The
punch of the windows back to the far plane wrote depth farther within the
frame with the test off, which costs many GPUs their hierarchical (per-tile)
depth and so the early rejection. The band less the windows is now cut into
trapezoids between the heights of the windows' corners and written with the
ordinary test, only nearer (`chinOccl`); the picture is unchanged (at most
0.01 % of the pixels differ, from the moving scenery).

The cockpit (2.0) is drawn in its own pass with the depth buffer cleared and
a 2 cm near plane, so the frame half a metre from the eye stays sharp while
the scenery keeps its depth precision. Right seat of the EC135: the
windshield's centre post and door posts, the roof with the green-tinted
overhead windows, the glareshield, the instrument panel with two primary
flight displays (attitude, speed and height tapes, heading, vertical speed),
the engine display between them (FLI and rotor speed dials with their
bands, power, engine state, OAT, weight, fuel) and a row of warning lights,
all drawn into a canvas each frame and used as the panel's texture; the
centre pedestal, the empty left seat, the lower windshield beside the
panel and the chin windows in the floor, through which the ground under
the skids shows; the pedals move with the controls. (The stick and the
collective lever were drawn until 2.2; from the eye they stood in the
middle of the view and hid the chin window.) The panel is redrawn at 30 Hz
(15 in light mode) at the screen's pixel density and uploaded into the
texture's existing storage. The field of view (2.4): a flat screen looked at from an arm's length
spans 40-60°; the wider the projection beyond that, the more the frame and
the panel, a metre from the eye, stretch towards the edges. So both angles
are bounded: the setting (50-90°, default 72°) is the angle across; the
vertical angle stays between 46° and 62° (a narrow window sees less across
instead of more up and down, a wide one up to 85° across); and the line of
sight is lowered so that the bottom of the view sits ~36° below the
horizontal, where the flight displays are. Until 2.2 the vertical angle was
fixed at 64° (107° across in a 2.15:1 window, 53° in a 0.8:1 one); 2.3
allowed up to 100° in either direction, which still stretched the frame in
narrow and wide windows.

The cockpit has its own near plane of 2 cm. With a 24-bit depth buffer it
is drawn first, into the front 1 % of the depth range (the scene gets the
rest), so the ground and the sky behind the panel and the frame are never
shaded; with 16 bits it is drawn last over a cleared depth buffer. The
whole frame is drawn nearest first (cockpit, aircraft, buildings and
trees, ground, then the sky into whatever is left), then the shadow, the
downwash particles and the transparent parts.

The sky (2.10): over the cumulus field a layer of cirrus, thin and streaked
along the wind, from one more fetch of the noise (stretched 3:1), moving
with the wind at 2.5 times the cumulus' speed; the more cloud cover, the
more of it. Not in the light mode.

The ground (2.3). Its noise comes from one 256 x 256 texture (R, G and B
smooth value noise with 16, 32 and 64 cells across, A one value per texel),
mipmapped and filtered anisotropically (up to 8x), fetched at four scales
(cells from 260 m down to 4 cm): the GPU's filtering averages whatever is
finer than a pixel. Stripes, lines and markings (crop rows and furrows,
hedgerows, runway, taxiway and road markings, slab joints, the pad) are
drawn analytically and filtered by the pixel's footprint on the ground
(screen-space derivatives): thinner than a pixel they fade to their
average, and a threshold of the noise (the grass clumps) fades to its mean
cover. The airfield, the roads and the lake are only evaluated inside
their bounds. 2.0-2.2 computed some fifty hash values per pixel and
point-sampled every pattern at every distance: the most expensive part of
a frame, and the shimmer of crop rows and markings when the view moved.
The field types still come from the shader's hash on 45 m cells, which the
downwash particles replicate in single precision (the hash amplifies
rounding near its wrap) to know what the rotor blows up. Close to the eye
the texture goes down to a few centimetres, the cue a hovering pilot reads
drift from. The rotor downwash (where the wake lands, carried by the wind;
thrust over weight, fading by ~2.5 rotor diameters) flattens the grass in
bands that travel outward, raises dust off the ploughed and cropped
fields, a little grit off the pad and spray rings off the lake. (2.0-2.1
also grew grass tufts and stones in a patch that followed the aircraft;
from the cockpit they popped up as little cones near the ground and were
removed.)

Trees (2.3; since 2.9.2 instanced, see *The forest* above): two levels of detail per 400 m tile; near tiles (within
~700 m) have lumpy crowns that carry their own light and shade and
conifers in three tiers (the tiers pointed down until 2.2), far tiles a
plain ellipsoid or cone. The dark discs under the crowns are gone.

Graphics modes (2.1, reworked in 2.3). The trees are meshed in 400 m
tiles with a bounding sphere each; a tile outside the view frustum is not
drawn (in the cockpit about three quarters of the forest are behind or
beside the camera). The 3D view is drawn at the screen's pixel density (at
most 2) within a pixel budget, always multisampled. The setup offers
*auto*, *full* and *light*:

| | auto (default) | full | light |
|---|---|---|---|
| shaders | full | full | ground without the finest octave and the water's ripples, clouds from one fetch |
| pixel budget | 2.6 MP | 2.6 MP | 1.2 MP |
| dynamic resolution | yes, down to 60 % | no | yes |
| forest | ~104,000 trees, instanced, three levels of detail | the same | ~55 % of the trees, 15 % larger, fewer faces, nearer limits |
| downwash particles | 500 | 500 | 200 |
| instrument panel | 30 Hz | 30 Hz | 15 Hz |

Dynamic resolution looks at the frame intervals in windows of 45 frames
against 60 per second: a late window steps the scale down by 0.1; if the
next window is not faster the pixels were not the bottleneck (the CPU or
the screen is), so the step is undone and taken as the floor. Four windows
with room step it back up; a step up that has to be taken back caps the
scale there for a minute. Nothing is remembered between starts. A
software renderer (the browser not using the GPU) is recognised by its
name: *auto* then uses the light shaders and a 0.5 MP budget, and the side
panel says so in amber. Since no mode changes the multisampling any more,
switching never builds a new WebGL context. (2.1 and 2.2 switched *auto*
to light after a slow start and remembered it: no multisampling and 0.75
of the page's pixels, on a high-density screen under 40 % of the screen's
resolution.)

Measured under SwiftShader at 978 x 800 (a software renderer; it shades
every pixel, hidden or not, so a GPU gains more): a cockpit frame takes
433 ms against 912 ms in 2.2, a chase frame 437 against 633 ms; in the
page's own loop the median frame interval falls from 621 to 477 ms
(cockpit) and from 497 to 336 ms (chase). The side panel's numbers are
written at 15 Hz and only when they change.

What the 2.9 world costs (2.9.2, measured under SwiftShader at 978 x 800 in
six views, full graphics; 2.8.1 and 2.9.1 in brackets): 105 to 165 draw
calls a frame (21 to 52; 76 to 178), 0.16 to 0.33 million triangles (0.10
to 0.37; 0.29 to 0.60), 1.4 to 2.1 ms of JavaScript to issue a frame (0.7
to 1.4; 1.2 to 2.3), and in SwiftShader's own time, which counts every
shaded pixel, 1.2 to 1.7 times as long as 2.8.1 and 13 to 35 % less than
2.9.1 (light mode 7 to 26 % less). Most of it is the ground's shader (the
meadows, the rock and snow, the forest floor, the flowers, the clouds'
shadows: a flat colour in its place halves a frame), then the trees (a
third of a frame low over the forest, under a fifth at 1000 ft). What 2.9.2
took away: the canopy and its shader (crowns cellularly shaded per pixel)
for instanced trees; under the instrument panel nothing is drawn (the
scissor test, a fifth of the cockpit view); the ground in blocks with
bounding spheres (10 x 10 since 2.10), those behind the camera not drawn
and those beyond ~900 m, where a pixel covers over a metre, with the light
shader (no finest octave, no clumps, no ripples: nothing left to see at that
distance), consecutive blocks of a kind in one call; the flowers' dots only
where a pixel covers less than 10 cm; the trees near to far, so the depth
test turns away what the nearer hide. The vegetation's buffers take some
7 MB (2.9.1: 82 MB for the trees' meshes, 2.8.1 53 MB); the page is ready
in about 1.9 s here, the forest's placement 0.4 s of it, its buffers 0.15 s
at the first frame (2.9.1 built the trees' meshes for 2 s). On a GPU the
triangles and draw calls are far from any limit; the fill work is what
*auto* scales the resolution down for, and *light* draws a little over half
the trees with simpler shaders.

(2.12) The scene's static mesh (buildings, the village, the hospital, the
bridge, the town, the pylons, the factory, the farms, the hamlet) is cut into
chunks by place, each with a bounding sphere; chunks out of view are not
drawn, and their shadows not either. Against 2.11.1 in the same four views:
within the noise to 7 % less a frame.

## Seeing out (2.13)

A pilot hovering looks out, not down: a point some 15 m ahead and a little
above the nose, the attitude read from the horizon against the frame, the
drift from the ground in the corner of the eye, and now and then a glance out
of the door window with the hands on the controls. A flat screen takes three
of these away: the frame (since 2.6 only the glareshield was left), the
corner of the eye and the free head. The large simulators give the head back
with TrackIR or a webcam (opentrack with its neural network, AITrack), VR or
several monitors, and without them with glance views on a hat switch.

- **The frame** (89_panel.js `frameDraw2D`): the windscreen's centre post, the
  pillars, the roof bow, the posts behind the doors, the roof rails and the
  doors' lower window edges, the points of the 3D cockpit of 2.0-2.5 in body
  axes, projected through the camera and drawn as thin lines in the overlay,
  each as wide as a post of about 3 cm at its distance (1 to 7 px), dark at
  62 % with a faint light edge. They bank and pitch with the airframe and
  stay put when the head turns. The 3D frame of 2.0-2.5 had read as black
  bars; these are thinner and drawn over the scene, not in it.
- **Glances**: `Q` / `E` held set the head's target 70° to the side and 25°
  down; the head follows with its 120 ms lag, the panel fades as it does when
  looking around, and the mouse stays the stick (`C` takes it for the head).
  `Shift`+`E` and `Shift`+`Q` are the engines and the tutor's quit.
- **Head tracking** (88_headtrack.js): MediaPipe Tasks Vision's face detector
  (BlazeFace, short range) on the processor, in the page's loop at most every
  45 ms, on the camera's 320 x 240 picture; six key points. The turn from the
  nose's place between the ears, t = (nose - ear1)/(ear2 - ear1), which with
  the ears ~8 cm either side and the nose ~10 cm ahead is 0.5 + 0.625 tan(turn);
  the nod from the nose between the eyes and the mouth, u = (nose - eyes) /
  (mouth - eyes), about 0.0055 per degree. A synthetic face turned and nodded
  by known angles comes back within 0.1°. Both against the mean of the first
  twelve detections (and again on `Z`), One Euro filtered (min cutoff 0.8 Hz,
  beta 0.6), a dead zone of 2°, gains 3.5 and 2.5 (setup), at most ±150° and
  +40/-60°. The panel stays for small turns and when looking down. Tested
  end to end in headless Chromium with a fake camera playing a face and its
  mirror image: detected, calibrated, the view turning one way and the other.
  The picture never leaves the browser; the library comes from jsDelivr (about
  10 MB, once), the model (230 kB) is part of the file. A page embedded in
  another site's frame is not given the camera; the page opened directly is.
- **The approach view** (2.12) by default without its chin windows: the gaze
  15° lower and nothing else, no second pass; the windows are a setup option.

## Tutor

Thirteen lessons hand the controls over one axis at a time. The autopilot
flies every axis the student does not have yet; each step names one thing
to do, the simulation checks whether it happened, and the instrument that
matters is highlighted. The stick gets the most room, because it does not
control position but acceleration through a chain of lags:

1. Orientation · 2. Collective · 3. Pedals
4. Calm hover: a trimmed aircraft, hands off; one nudge leaves a drift,
   one counter-nudge removes it; the whole technique in four steps.
5. Why the stick is hard: the chain stick → attitude → acceleration →
   velocity → position explained, a hover flown by the autopilot with the
   stick movements and the trim cross on show, then the student on a
   tether (a spring on the CG: the aircraft can tilt but not drift) holding
   pitch attitudes against the ladder with the mouse as attitude command.
6. One axis: fore and aft (autopilot holds the lateral axis)
7. One axis: sideways · 8. Both axes as attitude, with a square
9. The stick as velocity: hover assist at 100 %, then 50 %, then 25 %
10. The raw stick (attitude command off, damping only): hold, stop an
    injected drift forward and sideways, column and back, hold within 3 m
11. All together · 12. Transition to forward flight · 13. Approach and landing

A cyan cross in the controls box marks the hover trim (learned from the
autopilot while it has the cyclic), a dashed cyan line on the ladder the
hover attitude. `node test/tutor.js` proves
every step passable with an ideal student.

## Coach

An instructor in the left seat: off / arrows / cues (2.30.0; the cues below), from
the side panel or with `K`. A shadow copy of the autopilot, proportional-only and
seeded with the trim attitude it learns from the aircraft, computes every
frame the correction it would add now to stop the drift and hold height,
heading and speed (or to reach the tutor's target). The colour language
is fixed: green = move the control this way, red = rotor limit, white =
where you are. The correction appears as a green arrow from your stick to
where it belongs with a white ring and a word at the tip ("back"), as
a green ring in the controls box, as labelled arrows on the collective
and the pedals, and at the top as a headline with a sentence that names
the cause and the remedy ("You are drifting left. Stick right, a little,
until the drift arrow shrinks, then back to centre."). (Until 2.29 the
sentence could also be spoken, with the browser's speech: removed in 2.30.0,
too slow and too vague to fly by.) Priorities: NR, overtorque,
vortex ring, Fenestron, sink rate near the ground, then drift, heading,
height; in cruise speed, vertical speed, ball. Axes the tutor has locked
get no cue. A legend line shows for 20 s after switching on.

## Autopilot modes (AFCS, 2.4)

`src/70_pilot.js` (AFCS) and `src/91_assist.js` (the display). Like the
type's automatic flight control system, the pilot engages functions and
the system picks the control each one needs, by speed (cruise laws above
40 kt, back below 35):

| mode | holds | control | key |
|---|---|---|---|
| ALT | the height (barometric, set at engagement, ~1 s ahead) | collective | `U` |
| V/S | a vertical speed (100 fpm steps, −2000 to +1500) | collective | menu |
| HDG | the heading | pedals in the hover; bank (cyclic left/right) and pedals for the ball at speed | `O` |
| HOV | the position over the ground, below 40 kt (engaged below 20 kt; the spot is where it can stop, 1 s ahead) | cyclic | `I` |
| IAS | the airspeed, above 40 kt (45-140 kt) | cyclic fore/aft | `I` |

ALT and V/S exclude each other; HOV and IAS go with the speed and let go
outside it. A control no engaged mode needs stays with the pilot, through
the stability augmentation. The laws are those of `apStep` (the same
controller flies the tutor's locked axes and the `V` demonstration); the
AFCS layer only sets its targets and decides which of its outputs reach
the controls. Channels it does not drive keep the autopilot's integrators
on the present controls, so a mode engages without a bump; a channel it
gives back hands its last output to the stability augmentation as the
trim for that axis only. With the pedals held and the collective free, the
pedal anticipates the torque change (the aids' mixing, washed out over
3 s). V/S trims its collective three and a half times faster than the
height loop (a new rate of −500 fpm at 100 kt is within 5 % after 15 s).

**The pilot can always take a control.** Moving one that a mode drives
(the stick by more than ~25 px within a moment, an arrow key, `W`/`S`, the
wheel, `A`/`D`, the mouse buttons as pedals, a gamepad axis beyond 15 %)
releases the modes on that control before the stability augmentation reads
the devices, and the strip says so ("HOV off: you have the cyclic"). Until
2.3 the autopilot ignored a control it held; with the mouse as a stick
that looked like a frozen aircraft.

**What it shows: learning by watching.** Every mode has a colour (ALT and
V/S cyan, HDG magenta, HOV and IAS green), and the same colour marks:

- the **mode strip** at the top left: which modes exist at this speed,
  which are on and with what target, and the last change;
- the **lanes**, one per engaged mode, read left to right as cause and
  correction: the deviation it works against (the target is the coloured
  centre line, the aircraft the white mark, the gap filled in colour, the
  predictor's position in 5 s a hollow mark), an arrow, and the correction
  on the control it moves (the trim it has settled to, a 4 s average, is
  the centre line; the control now the white mark; its trail of the last
  2 s; the offset filled in colour). Vertical gauges for height, speed,
  collective and stick fore/aft, horizontal ones for heading, pedals and
  stick left/right, squares for the hover spot and the stick. While the
  correction is above a threshold (1.2 % of travel for the collective and
  the cyclic in the hover, 1.5 % for the cyclic at speed, 2 % for the
  pedals; letting go below 60 % of it) the lane lights up;
- the **targets on their instruments**: the heading bug on the heading
  tape with the arc from the nose to it, the V/S target on the vertical
  speed bar, the hover spot on the ground in the view and in the plan
  view, with a line from below the aircraft to it;
- the **hands on the control indicator**: the control's position, its
  trail and an arrow for where it is moving now, tagged with the mode.

The motion predictor runs the engaged modes too, so its path shows where
the corrections take the aircraft. (2.1-2.3 had the autopilot take single
controls, with a text panel explaining its largest correction: hard to
follow what it did, when and why.)

The **menu** (`J`, the *Autopilot* tab at the top left of the view, or
*Menu* in the side panel; `Esc` closes it; flying goes on): a tile per
mode with its control and target (switches it), the targets with − and +
(height 10 ft in the hover and 100 ft at speed, not below 5 ft and 200 ft;
V/S 100 fpm; heading 10°, snapped to tens; airspeed 5 kt; the hover spot
5 m ahead, back, left or right of the nose), and *All off*. During a tutor
lesson, the `V` demonstration or a replay the modes are off and the menu
says why.

The heading capture at speed is a bank command of 1° per degree of
heading error (up to 20°) with the trim-bank integrator held while the
error is above 3°: a 10° change at 100 kt settles in about 12 s without
overshoot (until 2.0: 0.4° per degree and an integrator that wound up
into a 3° overshoot; the hover and the flight-test trims, which hold a
heading they already have, do not see the difference).
`test/handling.js` checks the presets, a height nudge (+30 ft, climbed
31 ft), a hover-point move (4.4 m along the nose), heading changes in the
hover and at speed, an airspeed change, and that a tutor lesson refuses
the presets.

## Motion predictor (2.4, drawn anew in 2.5 to 2.6)

`src/87_predict.js`. A helicopter answers late: a stick input tilts the
rotor, the tilt rotates the fuselage, the attitude accelerates the
aircraft, and the speed it has keeps carrying it. The predictor shows the
result of everything done so far before it happens: from the present state
it flies the real model ahead, with the pilot's controls held where they
are, the stability augmentation and the engaged autopilot modes (or the
tutor's locks, or the `V` demonstration) working as they would, in steady
wind without turbulence.

**How far ahead.** The prediction is exact for controls held still, and a
pilot does not hold them still. Measured on the model (two predictions
whose stick differs by 1 %): in the hover the predicted spot moves by
0.5 m at 6 s, 1.2 m at 10 s and 4-5 m at 20 s; a hover needs metres, so
beyond ~8 s the path mostly shows corrections not yet made, and a long path
would shrink the plan view's scale past the first metres. Without the
stability augmentation the hover with the controls held diverges outright
(40° nose down after 30 s). In cruise the same 1 % makes 0.3-0.4 m at 6 s,
2.5-4 m at 20 s on a kilometre of track, and 6 s are only 320 m at 100 kt.
So the horizon follows the ground speed: 6 s below 15 kt, 30 s from ~70 kt
(6 + 24·smoothstep(15, 70 kt), whole seconds, changed by 2 s or more), or
4, 8, 15 or 30 s as set in the setup.

**In the view** (WebGL, in the transparent pass, depth-tested, so the path
goes behind buildings, trees and hills):

- a band where the skids will run (2.5.1): 1.2 m below the CG along the
  aircraft's own vertical, its two bright rails 1.1 m either side (the
  skid track), so where it meets the ground the skids meet it. It lies in
  the aircraft's lateral plane (body z × path direction, so it banks into
  a turn); seen edge-on it turns towards the eye, so it keeps its width
  (2.5 drew a line along the middle instead, which read as three lines).
  At least 1.1 m or 6 px either side; across it a soft outer glow, the
  rail, a light fill and a slightly brighter middle; white now, cooler and
  fainter towards the end, the touchdown's colour in the last 1.5 s before
  a touchdown. An arrow on it at every whole second of the clock (larger
  every five; their spacing shows the speed, left out where they would
  overlap). From the cockpit it starts 30-90 m ahead, out at the flight
  path marker (nearer it hangs down across the view);
- while the aircraft is below ~25-60 m: the band's shadow on the ground
  (dark and soft, with a light thread along its middle, readable on the
  dark pad and on grass; it is also drawn from the cockpit, like paint on
  the ground) and a line from the band to the ground at every second.
  2.5 hung a translucent curtain there, which read as a fence;
- at speed, gates: corner marks of a frame 12 m wide from just under the
  skids to above the rotor, square to the path, in the aircraft's lateral
  axis (banked), at every third second of the clock, fading out where they
  would be closer than 8-14 m to each other (so none in the hover). From
  the seat, where the band runs straight ahead into a point, they make a
  tunnel;
- (2.5 to 2.5.4: a see-through ghost of the aircraft 6 s ahead with a ring
  on the ground below it; left out in 2.6, it was hard to read);
- a red cross and the cause where the model crashes (the prediction stops
  there); the first touchdown is the landing point's (2.42.0), below.

**The landing point (2.42.0).** Below 500 ft, in every level, also with the
path switched off (then the prediction runs for it alone). It takes the
place of the footprint, its label and its colours of 2.5 to 2.41.

- *How far ahead:* a touchdown is looked for 10 s ahead in the hover, 30 s
  from 40 kt, beyond the path's own end; the run stops at the touchdown.
- *Colour:* the landing aid's traffic light (`gpNow`), in the plan view,
  the profile and the band's end too. Until 2.41 it was the sink rate at
  the predicted touchdown: red through most of a good approach.
- *Tilt:* the attitude less the one in which the aircraft stands still.
  That one is learned while slow (below 20 kt): the attitude corrected by
  the horizontal acceleration it gives (a/g), over 6 s, so it is right in
  an acceleration too and follows the wind and the loading. Measured
  (2500 kg, in ground effect): calm 3.3° left, 3.1° nose up; 12 kt from
  the right 2.4° left, from the left 4.0°.
- *From the seat* the glareshield's top is 15.6° under the nose line: in the
  hover the ground comes into view about 4.7 eye heights ahead, 8 m with
  the skids on the ground, 20 m from 8 ft. A touchdown nearer than that is
  drawn just beyond it, straight ahead, the ring broken, 3.5 times as long
  as wide (seen at 8° to 12° it then looks half as high as wide).
- *The cross* only for a crash without a touchdown before it, or within 5 s.

**Anchored in the world, eased (2.5.2).** Everything above is drawn from
samples that belong to moments of the clock (every 0.1 s, 0.2 s beyond an
8 s horizon, 0.3 s beyond 12 s), not to "so many seconds from now": a
sample stays where it is in the world while the aircraft flies towards
it, and a new prediction moves it with a time constant of 0.15 s instead
of at once; samples appear over 0.5 s at the far end and are used up at
the aircraft, arrows and gates fade out just before it reaches them. Until
2.5.1 the arrows and gates hung at fixed times from now, travelled with the
aircraft and jumped at every new prediction (10-20 a second). Measured
(`test/handling.js`: frames at 60 Hz, a prediction every 100 ms delivered
50 ms later, the stick moving): a mark 4 s ahead jumped 28 cm from frame to
frame (95th percentile), a mark now moves 0.5-2 cm. 2.5.1's glow running along
the band is gone.

**In the HUD**, next to the control indicator: the plan view (nose up, the
aircraft at the centre: the last 12 s flown as a dotted grey line, the
predicted track from thick and bright to thin and faint with a dot every
second, every five on long paths, an outline of the aircraft and its heading at 6 s
with the rotor circle when it fits, the end, the touchdown, the hover spot
when HOV holds one, the ground speed now; ±5 m to ±2 km) and the height
profile over the same seconds (below ~150 ft the skid height with the
ground as the bottom line, higher up the altitude around the present one;
the ALT target dashed in its colour, the touchdown and
its rate). In windows too narrow for the profile the predicted height
change is a bar at the plan view's edge.

**The plan view as a radar scope (2.5.3).** The plan view and the profile
are not redrawn continuously. Every 1.5 s a ping leaves the centre and
runs out to the edge in 0.6 s (a faint ice-blue ring, at most 22 %
opaque, 1 px, fading as it runs out); where its front passes, the picture
is replaced by the prediction of that moment, beyond it the last ping's
picture stays at 0.85-0.75 of its brightness; between pings the picture
stands and glows down from full to 0.85. (2.5.3 drew the ring at 70 % with
a broad glow and dimmed the old picture to 0.6-0.35; that drew the eye.) The picture is kept in the world (north, east), so
it moves and turns smoothly with the aircraft flying over it and changes
only at a ping: the aircraft can be seen following the path predicted at
the last ping, or leaving it. The scale changes only at a ping. The ground
speed arrow is part of the picture. Live are the range rings, the
aircraft, the track flown and the hover spot. The height profile is
renewed by the same ping, its front a line from now to the end; between
pings its trace moves to the left with time. After a reset the picture is
there at once. `SCOPE.fix` holds the front at a fraction (screenshots).

It runs in a Web Worker on its own copy of the physics modules (the page
carries modules 00-70 a second time as text, `id="engineSrc"`) at 120 Hz
with the control laws at 60 Hz, recording every 0.1 s the position, the
attitude and the skid height, and the first touchdown and a crash.
Measured against the 360 Hz flight from the same start (`test/handling.js`):
0.12 m off after 3 s following a 1.5 m/s push in the hover; with HOV on
after a 2 m/s push 0.08 m at 3 s, and the distance to the spot at 6 s within
0.03 m; in cruise 0.9 m after 30 s on 1.6 km; a lowered collective in the
hover touches down within 0.01 s of the predicted time at the predicted
rate. 30 s take 60-120 ms in the worker (headless Chromium, two cores), 6 s
20-35 ms; a new prediction starts when the last is back, at most 20 a
second, and a result from before a reset is dropped. Drawing costs ~1 ms a
frame for a 30 s path. Where a page may not start a worker, the prediction
runs on the main thread, in slices of 20 physics steps per frame, over at
most four seconds. `P` (or the setup) switches it off; pause is on the
space bar only.

## Click to fly (2.7: the coach leads the way; 2.6: the autopilot flew)

Hold `M`: a cursor appears. With the mouse captured as the stick, the
mouse moves the cursor and the stick stays where it is; otherwise the
cursor is the mouse pointer. Under it the spot: in the plan view (through
the scope's own scale and the aircraft's heading), elsewhere where the
line of sight from the camera meets the ground (marched out to 3 km in
steps of 3 %, then bisected; buildings' roofs count as ground), shown with
its distance and the tutor's column standing there faintly. The wheel
steps the target's height above the ground there through 10 (the ground:
a hover at 3 m, the height of the tutor's targets), 25, 50, 100, 150, 200,
300, 500, 750, 1000, 1500 and 2000 ft; it starts on the ground each time
`M` is pressed. A click (not a pedal, not a capture) sets the target
(`guideSet`, 92_coach.js); a right click clears it, as do a reset and a
tutor lesson. An engaged autopilot lets go of every control without a
bump: the pilot flies.

The target is the goal of the coach's shadow autopilot (`guideGoals`), which
otherwise holds "stand still". Its proportional corrections are the arrows,
as for the hover coach, in gold (`GUIDE_COL`, the column's colour); they
show with the coach switched off too. The goals:

- **Along the way** the ground speed toward the target is 4 m/s plus 1 m/s
  per 30 m, at most 41 m/s (80 kt), limited so that it stops at
  0.6 m/s² (√(1.2·(d − 1.5))) and to 0.4 m/s per metre near the target.
  Below 30 kt IAS (the coach's hover regime) it is a velocity over the
  ground in the hover law, so the wind does not matter, each step asked
  for at most 2 m/s from the present velocity (about 7° of attitude);
  with the target more than 25 m off the nose is turned into the way,
  and while it is more than 45° off the speed is held at 4 m/s. Above
  30 kt the coach's cruise law: an airspeed that makes good that ground
  speed (the present IAS plus the ground-speed error, at most ±3 m/s) and
  a heading that keeps the track on the bearing (the bearing plus the
  present drift angle, at most ±29°), which the cruise law turns into
  bank. Within 3 m the tutor's position hold takes over.
- **Up and down**: the straight line from here to the target, lifted
  over a hill on it: sixteen points along the line, from 10 m out to 20 m
  short of the target, must clear the ground by the height there would
  be over flat ground (the present and the target height above the
  ground, interpolated, 3 to 15 m). The vertical speed asked for is the
  ground speed along the way times the slope of that line, within 15 m
  of the target 0.3 /s of the height still to go; descents at most
  2.5 m/s (500 fpm) at low speed against vortex ring, 5 m/s from 40 kt,
  climbs 2.5 and 4 m/s. Where the line is steeper than that allows, the
  speed along is held back so that the height can follow (at least
  3 m/s).
- **Reached**: within 3 m, 1.5 m of the height, slower than 0.8 m/s and
  0.5 m/s vertically for 2 s, or landed within 6 m of a ground target
  with the collective down. The target is then cleared, the column fades
  over 2.5 s, and the coach is the green "stand still" again.
- **On the ground** the only arrow is the collective's: lift off.
- The coach learns the trim attitude only while the speed is steady
  (less than 0.3 m/s² of acceleration, smoothed over 0.5 s) on the way:
  a flare held for half a minute would otherwise be learned as the trim
  and ask for ever more nose-up.

Shown: the tutor's column at the target (`guideGL` in the 3D pass; for a
point in the air from the ground to 6 m above it, with a ring of 4.5 m at
the height), fading for 2.5 s when reached or cleared; a gold diamond with
the distance where the target is when the column is too far to see (more
than 40 m off, or 15 m above or below); a gold bug on the heading tape at
the target's bearing (a pointer at the tape's end beyond ±57°) and left
of the tape the distance, the height to go and the time at the present
speed; the target in the plan view, with a pointer at the edge beyond its
scale, which takes the target into its range up to 1.7 km.

Measured (`test/handling.js`, a pilot who only follows the arrows: the
mouse stick moved at 3 /s of the stick arrow, the collective at twice the
arrow plus its integral, a pedal key while the pedal arrow is out): a
ground target 150 m away from a 3 m hover is reached after 32 s, 0.4 m
off and 0.2 m off the height, 8 m/s at most; a point 300 m ahead at
100 ft after 46 s, 0.4 m off the height; from cruise (100 kt, about
1500 ft) a ground target 2 km off 60° to the right after 127 s, 28° of
bank and 6.3 m/s of sink at most (1000 fpm asked); straight down from the
high hover after 126 s with 2.9 m/s of sink at most (500 fpm asked). The
first arrows point the right way: stick forward for a target ahead,
pedal for one behind, collective in for one above, bank right in cruise
for one to the right, collective in on the pad.

## Sound (2.8, 2.8.1)

Web Audio (`src/97_sound.js`), started on the first click; every source is
synthesised from the model's state and updated every frame
(`setTargetAtTime`, 50 ms).

- **Main rotor**: an oscillator at the rotor speed (6.6 Hz at 100 % NR)
  with a custom waveform: a negative pressure pulse per blade passage
  (thickness noise), so the energy lies at the harmonics of the blade
  passage (26.3 Hz), with a little once-per-rev between them (blades
  never quite alike) that makes the beat uneven. The thump's harmonics
  follow n^1.5·e^(−n/2) (n the harmonic of the blade passage: the most at
  the 2nd and 3rd, 53 and 79 Hz; 2.8.1: n^1.5·e^(−n/1.7)); the slap's
  n·e^(−n/9) (out to 1 kHz), crossfaded by a slap factor: descending
  200 to 700 fpm at μ 0.04 to 0.22 (30 to 90 kt, blade-vortex
  interaction), vortex ring, μ above 0.30 (the advancing tip). Level
  ∝ (Ω/Ω₀)²·(0.3 + 0.7·T/W). Under it band-passed noise at 480 Hz
  pulsing with each blade passage (the swish), and since 2.8.1 the
  body: noise at 180 Hz pulsing with it, a soft whoosh.
- **Fenestron**: mostly noise in two narrow bands (Q 6) at the blade
  passage (587 Hz at 100 % NR) and its double, as the blades' turbulent
  wakes smear the tones; under it, quieter, an oscillator at its rotor
  speed (8.91 × Ω, 58.7 Hz) whose waveform is the pulse train of ten
  blades at uneven angles (2πj/10 + 0.15·sin(2πj/10)): the 10th harmonic
  gives way to the 9th to 12th, as the published reason for the uneven
  spacing says, low-passed at 0.7 to 2 kHz. Louder and brighter with its
  thrust; the duct's broadband rush at 1.8 kHz.
- **Turbines**: per engine four partials (1, 0.25, 0.07, 0.02) of 920 Hz × N1 (570 Hz at
  idle, the start sweeping up from nothing), a narrow hiss an octave up;
  engine 2 runs 0.16 % faster, a beat of about 1 Hz; the exhaust roar
  (noise below 240 Hz) on power.
- **Main gearbox**: narrow bands of noise (Q 25) at 705, 1062 and
  1868 Hz × NR (typical of the class; the type's own numbers are not
  published), louder with FLI, quiet, in the cabin only.
- **Nothing steady**: three slow random wanderings (τ 0.4 s) move the
  rotor's level (±12 %), the Fenestron's level (±20 %) and its pitch
  (±0.3 %).
- **Air**: noise low-passed at 400 Hz + 12 Hz per m/s, ∝ V²; a canopy
  hiss in the cockpit. **Ground**: skids sliding (noise at 1.1 kHz with
  the ground speed), a touchdown (a falling 70 → 38 Hz thump and a burst
  of noise, scaled by the sink rate above 0.25 m/s), the crash. The
  low-NR horn as before.
- **Where you listen**: the cockpit mixes for a headset (low-pass at
  3.4 kHz; rotor and gearbox full, Fenestron 0.32, engines 0.45), the
  outside views the other way (Fenestron and rotor full, gearbox 0.1); the
  tower adds the distance (1/r beyond 25 m, air absorbing the highs:
  16 kHz/(1 + r/150 m)) and the Doppler factor 343/(343 + ṙ). Then a
  soft limiter and the volume (setup, 70 %).

2.8 rang like metal: its Fenestron and gearbox were pure tones, steady to
the hertz, the gearbox's rung by the blade passage, and the whole mix
6 to 12 dB(A) louder than 2.7 at the same setting. 2.8.1 makes them
narrow bands of noise and lets everything wander a little; measured on
the rendered sound, the spectral flatness between 250 Hz and 4 kHz
(0 dB noise, very negative pure tones) is −11 to −13 dB in flight
(2.7: −12 to −14, 2.8: −16 to −20) at the loudness of 2.7 (−40 dB(A)
in the cockpit hover; 2.8: −33).

`test/soundshot.py` renders the graph offline (an OfflineAudioContext,
the model stepped in fast time, the parameters updated every 23 ms) for
hover in the cockpit and outside, cruise, a descent with slap, a flyby
of the tower, an engine start and a landing; it writes WAV files and
spectrograms and checks the level (−40 to −6 dBFS RMS, no clipping, no
NaN), the headset (6 dB less above 4 kHz in the cockpit than outside),
the touchdown and the Doppler shift (a flyby at 51 m/s, 62 m from the
tower: the pitch going away 0.767 × the pitch coming, 0.77 expected).
`--before OTHER.html` renders another build alongside for listening,
`--solo rot|fen|eng|gbx|air|gnd` one source alone.

## Flying it

A click into the view captures the mouse (Pointer Lock); from then on it
is a virtual stick driven by its movement, starting at neutral, full
deflection after 1600 px of travel (setup), linear by default (2.12.5; the
setup also has mild, expo 1.25, and strong, the expo 1.5 it always had
before). Why: the attitude command shapes the stick itself (20° + 20° x
stick³ of bank, 15° + 13° x stick³ of pitch), and expo 1.5 on the mouse on top
of it made the bank per 100 px of mouse grow from 0.2° around the centre to
7.4° at the stop, 35-fold: around the centre nothing seemed to happen, the
hand went further, then it bit and overshot, and a reversal from 10° of bank
one way to 10° the other took 1,800 px. Linear: 1.25° to 5° per 100 px
(4-fold, the attitude command's shaping alone), the same reversal 1,360 px.
(2.12.7) The collective's inputs, checked against the rotor. From the hover
out of ground effect at 2500 kg, 1 % of lever (0.145° of blade pitch: the
range is 1.5° to 16°) gives 135 fpm of steady climb, momentum theory 140 fpm
(Vc = 4/3 ΩR Δθ0, about 1000 fpm per degree), reached with a time constant of
3.5 s (ADS-33 Level 1 asks for at most 5 s) and 0.025 g at once; in ground
effect at 3 m the climb dies away a few metres up, where the cushion ends.
What made the lever nervous were the steps: a wheel notch was 4 % in Chrome
on Windows (deltaY 100 x 0.0004: about 500 fpm and 0.1 g), 2 % in Chrome on
Linux, 0.1 % in Firefox (lines), a tap on W or S 3 to 4 %. Now a notch is
0.4 % in every browser (normalised to notches of 100 px; up to four times that
when the wheel spins fast), and the keys ramp: a quarter second at 11 % of
the rate, then to the full rate within 0.75 s (a 0.1 s tap 0.3 %, a held key
still reaches the top in about 4 s; the throw down with the engines out or
the rotor drooping stays immediate). (2.13.2: the even part is longer, see
"The collective: set it, then wait".) The cyclic, for comparison: without the
aids full lateral stick gives about 80°/s of roll rate in the hover and 100°/s
at 75 kt, 10 % about 8 to 10°/s; with the attitude command 10 % of stick holds
1.8° of bank and the aircraft drifts at about 1 m/s after 4 s. With the mouse
the pitch per pixel is about 1.45 times the roll (the stick's travel is 108 mm
fore and aft, 80 mm sideways, the mouse's the same for both).

A small cross in
the view shows the stick, Esc releases the mouse. Mouse buttons are the
pedals. Holding C or the middle button steers the head instead (smoothed;
in the chase view it moves the camera round the aircraft, which stays there; 2.31.2) while the stick is frozen. The mouse wheel or W/S is the
collective, A/D the pedals, arrow keys the cyclic by attitude, E starts and
stops the engines. A welcome card offers the tutor first; the interface
A gamepad works out of the box (right stick cyclic, left x
pedals, left y / triggers collective). The setup has a gamepad panel: every
axis of every connected device as a live bar, the buttons, a scaled stick
dead zone, presets (gamepad, joystick with twist and throttle) and a learn
button per function: press it, move the control, done; a collective axis
that rests at one end (throttle, slider) is taken as a position, a spring
stick as a rate. Rudder pedals on a second device work the same way. The
mapping is stored in the browser. If the page runs in an embedded frame
that forbids the Gamepad API, the panel says so instead of failing.

Keys are on/off, a hand is not, so each keyboard control has a pilot model
you can switch off: the collective is metered against the FLI and the rotor
speed, the arrow keys move the stick and centre it again, and the pedal
keys are a rate command with heading hold. A pedal key commands a yaw
rate (25 °/s, setup) that builds up over about a third of a second; on
release the loop stops the turn firmly with a short counter-pedal, and
only when the aircraft has nearly stopped is the heading captured. It
runs on 7° after a turn at 23 °/s and never swings back; a 0.15 s tap
moves the nose 1°, 0.4 s about 5° (`node test/yaw.js <seconds>`). Real
pedals are analog; a gamepad axis or rudder pedals pass straight through.

Trim is the first thing a hover needs and the thing a novice cannot find.
Every airborne reset therefore hands over a trimmed aircraft: the autopilot
flies it for eight seconds of fast time, then stick, pedal and collective
are set to the values that make it stand still. The attitude hold is an
attitude *command* around that trim with integrators: centred stick means
the trim attitude, which means no acceleration (a proportional hold could
only keep the trim attitude with a standing error of 3°, i.e. 0.5 m/s² of
drift, which is why the first hovers used to feel impossible). Hands off,
the trimmed hover drifts 0.2 m/s after 10 s and 1 m/s after 40 s
(`node test/acah.js`).

The control laws are written to be bumpless: every change of law (lift-off,
switching an aid, the SAS back on, the autopilot handing back, the tutor
handing over an axis) starts from the stick the previous one left. Pad
starts measure the hover trim for the current mass, CG and wind in fast
time first. Light on the skids (rotor carries 85 % of the weight) the
attitude command is already active, so the aircraft rolls into the hover
attitude while still pivoting on its left skid and comes free without a
sideways step (0.16 m/s after a gentle lift-off). Two couplings a pilot's
hands and feet take out are mixed in: pedal with collective (1.15 units of
left pedal per unit of collective in the hover, 0.89 at 100 kt, measured from
the model's equilibria and checked by `test/qualities.js`; after an engine
failure the pedal follows the torque that is really left) and, in the hover
only, roll attitude with collective (7.66° per unit: more power, more
Fenestron thrust, the aircraft has to hang further left). The metered
collective key slows down near the limit and stops just short of it,
judged by the power the rotor asks for (referred to 100 % NR), not by the
lagging gauge. Above 45 kt the yaw axis turns
from heading hold into turn coordination, and the heading is held through
a small bank instead. The attitude command is cubic: fine around the
centre, 28° pitch and 40° bank at the stops. Above 45 kt (back below 35 kt)
the cyclic is rate command with attitude hold instead (2.13.1, see "The
cyclic in forward flight"). Trim: `T` makes the attitude the stick commands now
the new centre, `Shift` + arrows move the trim at 3 °/s like the four-way
switch on a cyclic (under the rate command they move the held attitude), `Y`
returns to the hover trim (under the rate command the held attitude eases there
until the stick moves). SAS, attitude command,
heading hold and hover assist (stick = velocity) are training aids;
switch them off one by one.

The HUD shows NR and FLI arcs, the rotor-state map (angle of attack over the
disc, binned by azimuth as the blades sweep past: retreating stall, the
reversed-flow region and a VRS breakdown show up where they happen), the
plan view and height profile of the motion predictor (see Motion predictor), or with the predictor off the drift vector for the hover (the arrow saturates at the ring above 3 m/s and turns amber, with the ground speed beside it), and an incident banner that names the mechanism
and the standard recovery. The side panel keeps a strip chart of the last
20 s (NR, FLI, V/S, VRS, stall) that freezes after an incident for review;
`L` replays those 20 s through the same renderer and HUD (scrub with the
arrow keys, Space plays), `X` exports them as CSV. `V` hands the aircraft
to the autopilot for a demonstration and back. Exercises with a target
score the position hold, and three seconds after a landing a debrief card
shows what mattered: touchdown rate, distance to the target, max FLI, NR
band, incidents. `?` lists the keys. A pale ring on the ground under the
rotor widens and fades with height: the eye's own ground-effect gauge.

Exercises: cold start, hover with a phantom reference, the rooftop pad, pedal turns, quick stop, slope
landing, confined area, autorotation (engines quit after 10 s), vortex ring
recovery, an approach flown by the phantom, engine failure in the hover.

## The cyclic in forward flight (2.13.1)

The question: turning, reversing and flaring with the mouse took a lot of
travel; is that how the aircraft is? Flown in the model (cruise at 100 kt,
mouse stick 1600 px for full deflection, linear; a pilot model, PID on the
attitude error with a hand lag of 0.15 s, gains searched per law for the
least travel at the same tracking error, the target attitude moved smoothly
over 2 s): a 30° turn held for 10 s and rolled out, a reversal from 30° left
to 30° right, a flare to 10° nose up held for 7 s.

| mouse, px | attitude command (until 2.13) | rate command (2.13.1) | bare aircraft (aids off) |
|---|---|---|---|
| 30° turn and out: travel | 2,655 | 1,567 | 1,703 |
| … held during the turn | 1,344 | 44 | 338 |
| … furthest from the centre | 1,347 | 378 | 596 |
| reversal: travel | 5,452 | 2,635 | 2,868 |
| … held | 1,340 | 50 | 141 |
| … furthest | 1,404 | 634 | 314 |
| flare 10°: travel | 1,714 | 1,141 | 767 |
| … held | 951 | 55 | 124 |
| … furthest | 1,029 | 308 | 245 |

The bare aircraft is a rate device: stick deflection rolls it (80 to
100°/s at the stop, about linear), and once at the bank the stick goes
back toward the centre (140 to 340 px held in the turns above). The attitude
command maps stick position to attitude (20° + 20° x stick³ of bank), so
30° of bank meant 85 % of the stick held for the whole turn, a reversal
the full way from 85 % one side to 85 % the other, and a flare 60 % aft
held while the speed bleeds off: twice the travel of the aircraft and four
to ten times the hand's excursion, enough to run off the mouse pad. That
is the "cranking". The attitude command is the right law for the hover
(ADS-33: a centred stick that means "stand still" in a degraded visual
environment), not for manoeuvring at speed, where ADS-33 and modern AFCS
(and fly-by-wire types) use rate command with attitude hold.

Since 2.13.1, above 45 kt (back below 35 kt, the hysteresis the yaw axis
already uses): the stick commands a rate, linear beyond a dead centre of
3 % (90°/s of roll and 40°/s of pitch at the stop: 10 % of stick about
6°/s of roll, 20 % about 16°/s), the integral of it is the attitude
reference, the attitude loop flies it with the commanded rate fed forward,
and the centred stick holds the attitude it has. The bank in a turn stays
with the stick centred; with the wings within 4° of the trim bank and the
stick centred they level at 2°/s and the roll-axis heading hold takes
over. Bumpless both ways: entering (accelerating), the attitude held is
kept and a stick still deflected is the new centre until the hand brings
it back toward the centre (it folds back with the hand, so the nose does
not run on); leaving (slowing through 35 kt), the attitude reference takes
the stick offset of the attitude command, and the trim it eases to is the
hover trim, where a deceleration is heading. The coach's stick cue under the rate
command is the way to a deflection that closes the attitude error in about
1 s. The mouse box shows a small ring at the centre and "rate command ·
centre holds". The setup's *Cyclic in forward flight* brings back the
attitude command at speed.

With the mouse, the way the pointer moves also depends on the system's
pointer acceleration: Pointer Lock gives the accelerated movement in most
browsers (Chrome's raw movement, `unadjustedMovement`, exists on Windows,
macOS and ChromeOS only), so a quick move out and a slow move back do not
return to the same place. With the rate command a stick left a little off
the centre within 3 % holds; switching the pointer acceleration off in the
system makes the mouse a ruler again.

## The collective: set it, then wait (2.13.2)

The question: holding a height or a steady descent took the lever back and
forth all the time; is it like that in the aircraft? Measured in the model
(2500 kg, aids on, no wind):

- Lever left alone, the aircraft holds: in the hover at 3 m the height
  stays within 0.2 m over 2 min (ground effect is a cushion), out of
  ground effect at 300 m it drifts 5 m in 2 min (14 fpm), at 100 kt the
  vertical speed settles within ±15 fpm after half a minute.
- The lever sets a vertical speed, which settles with a time constant of
  about 4 s in the hover: +1 % of lever gives 100 fpm after 5 s and 125 to
  130 fpm from 10 s on (momentum theory 140; ADS-33 Level 1 asks for at
  most 5 s); the FLI moves at once and the seat feels 0.025 g.
- At speed the lever sets the vertical speed as long as the speed is held:
  +3 % at 100 kt with IAS on the stick gives about +180 fpm, steady for a
  minute. With the attitude held instead and the speed left free, part of
  it goes into speed over half a minute (+3 % at 100 kt: 274 fpm after
  5 s, 94 fpm and 5 kt faster after 60 s), so a descent at a fixed
  attitude asks for the lever again every so often: the speed belongs to
  the stick. Slowing down on an approach with the lever fixed, the sink
  grows (power required rises below about 60 kt): the lever comes up
  progressively, in the aircraft too (FAA Helicopter Flying Handbook,
  ch. 9: "increase the collective to maintain the approach angle").

So the aircraft does not need the lever all the time; it needs small
corrections and patience, and in the hover and on the approach a hand that
moves often but little. What makes it back and forth here is the loop
through the eyes alone. The handbook says of the hover: "Small deviations
can be felt and seen, so you can make the corrections before the helicopter
actually moves", and names the common error "failure to allow for lag in
cyclic and collective pitch, which leads to overcontrolling". The seat
feels the vertical acceleration at once; a screen shows a vertical speed
that is 22 % there after 1 s, 70 % after 4 s and 85 % after 6 s, so the hand keeps adding
until it shows, then it is too much. The keys made it worse: 2.12.7's ramp
gave 2 % of lever for 0.5 s of `W`, 6 % for 0.75 s and 12 % for 1 s (270,
730 and 1,400 fpm), too steep to dose a correction by the length of a
press.

Since 2.13.2:
- A mark where the vertical speed will be in 6 s with the controls held,
  taken from the motion predictor (the model flown ahead, renewed up to 20
  times a second): a blue triangle on the VSI's rim and beside the HUD's
  vertical speed bar, and "→ +240" beside the vertical speed in the ALT
  box. With a touchdown predicted before then, it shows the sink just before
  it (from the low hover, 4 % of lever down: 245 fpm predicted, 237 flown).
  It moves with the lever at once, as the seat would: set the lever
  until the mark sits where the vertical speed should be, then leave it.
  Against the flown result after a lever step it is within 2 fpm (2 % in
  the hover, 3 % at 100 kt, 5 % at 70 kt). It needs the predictor (`P`).
- The HUD's vertical speed bar on a square-root scale (100 fpm 17 px
  instead of 4, 500 fpm 39, 2000 fpm the end, ticks at 100, 500 and 1000),
  hung below the ALT box (it ran into it).
- The keys: for 0.6 s the lever moves evenly at 9 % of the rate (2.5 %/s up,
  about 320 fpm in the hover per second of holding), then the rate rises
  to the full one by 2 s: 0.1 s 0.25 %, 0.5 s 1.3 %, 1 s 3.2 %, 1.5 s 10 %
  (30, 160, 400, 1,200 fpm). The full lever takes about 5 s instead of 4;
  the emergency throw is untouched.
- The tutor's hover lesson points at the mark.

(2.16.2) Two green displays calmed. The HUD's bar is linear up to 100 fpm
(17 px) and on the square root above, smoothed over 0.25 s and grey within
±20 fpm: the pure root gave 10 fpm 5.5 px and flipped between green and
amber with the small ups and downs of a hover. The coach's collective cue
compares the wanted vertical speed with the predicted one at 6 s
(`PRED.vsTr`) instead of the present one, so it no longer asks for lever
the aircraft is already answering, and its arrow has hysteresis (on above
0.06, off below 0.035 of lever, a reversal only after 0.6 s).

(2.16.3) The bar became a scale under the altitude box, read like a glass
cockpit's VSI: labelled 0, ±500, ±1000, ±2000 fpm, the first 500 fpm on
half its height (piecewise linear: 500 fpm at half, 1000 at three
quarters, 2000 at the end), a white pointer with the value in a box, the
6-s value as a cyan bug with its number and a dotted arrow from the
pointer to it, and a legend (white now, cyan in 6 s). The altitude box
carries the barometric altitude under the radar altitude again.

## Boards and hints (2.13.3)

Everything the overlay says in a box or a line has one of three places and
takes its room in turn, so nothing lies on anything else (`hudSlotT`,
`hudSlotB` in 90_hud.js): at the top centre downwards from under the
heading tape (the tutor, the keys' hint at the start, the incident banner,
the coach's word and sentence, click to fly), on the hints' line upwards
from the panel (sound, head tracking, the mouse, looking around or the
demonstration, the approach view, the coach's legend), and in the middle
around the centre (paused, crash, debrief). Before, each had a fixed
height: the incident banner (80 px) lay on the coach's box (68 to 120 px),
the coach's legend at 86 % of the height lay on the panel in the cockpit,
the debrief on the crash box. A board that comes or goes moves the ones
after it; the order is chosen so that the lasting ones sit nearest their
edge.

At the start a hint pulses for 12 s under the heading tape: `?` or `F1`
for all keys (gone once the list has been opened). `?` is taken from the
character as well as from the key's place (German layout: Shift+ß, where
the US key is a minus).

The mouse stick integrates the pointer's movement, so the system's pointer
acceleration bends it: a quick move out counts more pixels than the same
slow move back, and the stick creeps away from where the hand thinks it
is. Chrome passes the raw movement on Windows, macOS and ChromeOS
(`requestPointerLock({unadjustedMovement:true})`, asked only there and
falling back to the plain lock if refused); elsewhere (Linux, Firefox,
Safari) on the first capture a hint says where to switch it off on this
system: GNOME Settings › Mouse & Touchpad › Mouse Acceleration, KDE
Mouse › Pointer acceleration: None, Windows Pointer Options › Enhance
pointer precision, macOS Mouse › Advanced › Pointer acceleration.

## Settings, levels and the mouse travel (2.14, 2.16.5)

The settings are kept in the browser's local storage (`ec135fd.settings`,
95_ui.js: `PERSIST` lists them): saved once a second of real time when the
snapshot differs from the last one, and on `pagehide`; not during a lesson,
the performance test or the replay, which set their own. They are read
before the setup is built. The tutor keeps the pilot's aids, key models
and wind when a lesson starts (a lesson flies in calm air with its own
aids) and gives them back when it stops.

A profile is a bundle (`PROFILES`): the aids, the coach, the predictor,
the flight path marker and the rotor map. Once any of them differs from
the bundle, by the setup or by a key (`P`, `F`, `H`, `K`), the profile
reads *Custom*. The weather presets are separate (`WEATHER`: calm; 8 kt,
turbulence 0.5 m/s, gusts 3 kt; 14 kt, 1.0, 8 kt; 22 kt, 1.75, 12 kt) and
the air is calm unless one is chosen (2.16.1; in 2.14 to 2.16 the levels
set a wind, and a level picked on the welcome card switched it at once
into the trimmed hover waiting behind the card: 14 kt into an aircraft
trimmed for calm air drifted at 7 m/s within 5 s). Now the simulation
holds while the card is shown, *Fly free* trims anew, the trim is flown in
the mean wind with turbulence and gusts held off (they start from nothing
at the hand-over), and a weather chosen in flight eases in at 2 kt a
second. Settings saved by 2.14 to 2.16 lose their wind once (format 2).
Without saved settings the first start is *Beginner* (2.16.1: the welcome
card's level buttons are gone; the setup's *Level* changes it). *Realistic* keeps the rate damping, the least of the
aids; switching the SAS off as well leaves the bare airframe.

The mouse stick integrates the pointer's movement over `cfg.mouseTravel`
pixels for full deflection. Pixels are not millimetres: 1600 px are 2 cm
of mouse at 2000 dpi and 5 cm at 800 dpi. From 2.14 to 2.16.4 the first
capture paused the simulation and summed the movement while the hand swept
from the pad's left edge to its right edge; a click set full stick to 45 %
of the swept width (rounded to 50 px, 300 to 2500). Taken out in 2.16.5:
a slow or short sweep, or one with the pointer acceleration on, gave 600 to
900 px, so the stick moved twice as far per millimetre, the 3 % dead centre
of the rate command (48 px at 1600) shrank to about 20 px, and the stick
felt nervous around the centre although no control law had changed. The
travel is the setup's slider again (1600 px by default); settings saved
with a fitted travel (`mouseCal`, format 3 or older) go back to 1600 px
once (format 4). The first capture shows the hint on the pointer
acceleration again, as in 2.13.3.

Outside the cockpit the bottom group of the overlay is laid out for
1000 px and scaled by `hudSB` below that; its tutor highlights, the
coach's arrows on it and the plan view's click-to-fly pick use the same
scale.

## Motion cues (2.15, taken out in 2.16.5) and the HAPI (2.15)

The seat tells a pilot about an acceleration at once; a screen does not,
and the vertical speed that the eye watches instead is a fifth there after
a second (2.13.2). The cockpit camera now moves as a head does: the
specific force in body axes (`S.ax`, `S.ay`, `S.nz`) is high-passed with a
0.8 s washout, as a motion platform's onset cue, and the eye point is
offset against it (2.16.4: 0.15 m per g subtle, 0.3 m full, limited to
4 and 8 cm) and nodded down with more g and in a deceleration (1.5° and
3° per g), both through a 0.25 s neck lag; off by default since 2.16.4
(until then 0.25 / 0.5 m and 3° / 6° through 80 ms, on with the levels:
every touch of the lever was a small jolt in the picture, and the lever
seemed nervous though its response had not changed). Measured: 6 % of lever in the high hover,
+0.09 g, the line of sight 0.23° lower at once and the eye 1.6 cm lower
after 0.3 s, both back by 2 s. The specific force includes the gravity component of
the attitude, so a pitch change is felt as a lean as it is in the seat.
A vibration of the picture (translational lift, vortex ring, stall, touchdown)
was written and taken out again before release: a shaking view made the
picture harder to read. In 2.16.5 the motion cues went too: even softened,
the nod with the load factor made the aircraft itself seem to nod on every
touch of the lever. The eye point is fixed again (`H.pilot.eye`), the
picture moves only with the aircraft. Measured before taking it out, for
6 % of cyclic for 0.5 s the nod was at most 0.04° against 0.6° of pitch,
so it did not make the cyclic nervous; the lever's +0.09 g did make the
picture move. `S.ax` stays as the body x specific force.

HAPI (ICAO Annex 14 Vol. II): one light at the field pad (14 m west of the
H, 0.45 m up), aimed along the approach from the south, visible within 15°
of the 360° course and beyond 30 m: above 6.375° flashing green (2 Hz),
5.625 to 6.375° green (the 45-minute on-slope sector), 5.375 to 5.625° red
(15 minutes), below flashing red. 6° is the phantom's approach. Drawn as a
point light in the overlay, sized with the distance; its housing stands in
the scene. Checked: 300 m out at 6.49°, 5.93° and 5.28° it shows above,
on and below.

## The engine start and the pitch channel's delay (2.16)

The start as flown, per engine (35_fenestron.js `engSwitch`, `engBrake`;
keys in 80_input.js): a main switch OFF – IDLE – FLIGHT. IDLE from OFF
starts the engine with the starter (N1 0 to 62 % in 25 s, light-off at
12 %); the TOT follows a first-order lag (1 s up, 2.5 s down, 40 s cooling
when off) towards a curve that rises at light-off, peaks near 740 °C at
about 32 % N1 and settles at 480 °C at idle; running, it rises with power
to about 820 °C at take-off power. With no engine in FLIGHT the governor
holds a ground-idle 70 % NR; an idle engine beside one in FLIGHT gives
idle power only. The run-up keeps the torque cap below 60 % NR. The rotor
brake takes 5 % NR a second down to standstill, is refused with an engine
running or above 50 % NR, and comes off by itself when code starts an engine
directly (the old `engStart`, which tests use). These figures are the
typical shape of a small turboshaft's start, not the type's flight manual:
the idle speeds of the P2+ are open (TODO); hot and hung starts came in 2.17.1. Measured from a cold reset with
`Shift`+`E`: engine 1 at idle after 25 s (TOT peak 728 °C at 15 s), engine 2
at idle at 50 s, 100 % NR at about 80 s.

Pitch: `H.lonDelay` 25 ms, a ring of the last commands in the longitudinal
channel only, before the servo lag. DLR's identified models of the EC135
(Seher-Weiss and von Grünhagen, CEAS 2007) need the lead-lag dynamics in
pitch: the regressive lag mode at about 11.7 rad/s shows as a dipole in
q/δx; with flapping and inflow alone their models miss the phase at high
frequency. This model's lag is rigid. The delay stands in for that and is
fitted to the published phase delay: 93 ms against 92 (70 without; 40 ms
gave 107). The bandwidth moves only from 3.01 to 2.85 rad/s against 1.84:
the open deviation stays where 2.3 traced it, in the short period.

## Stress tests and unconventional manoeuvres (2.16.6)

`test/stress.js` flies 18 groups the scenario suite does not (2500 kg
unless noted). What they showed:

| Manoeuvre | Result | Judgement |
|---|---|---|
| 20 kt sharp-edged gust in the hover, controls frozen | from the right: −13° roll, +10° heading in 1 s; from ahead +10° pitch, +215 fpm | signs right (rolls away, yaws into it, flaps back); size follows the model's own Mu 0.067, Mq −2.43 (10.1° by the linear model). Mu is about twice what the flap equation with the 115 kNm/rad hub gives for the rotor alone: open |
| 35 kt sideward both ways, 30 kt rearward, 2910 kg | held in position, stick ≤ 54 %, pedal ≤ 61 %, no fan stall | margins left |
| collective to the top in 0.5 s | FLI 11.0 (the engines stop at take-off power), NR 92 % with the low-NR warning, +2130 fpm after 5 s (ΔP/W … 2ΔP/W: 1730–3450), 165 °/s of yaw with the feet still | consistent |
| collective dumped at 150 kt | −2.5 g within 1 s (ΔC_T from a full-down lever at μ 0.37 is about three times the hover C_T), nose −4°, nose left; NR to 131 % with the overspeed warning | physically consistent; since 2.16.7 the load-factor warning comes (CS 27.337: +3.5 / −1.0 g) |
| overpitching on one engine, 2910 kg, ISA+20 | NR 89 %, sink −70 fpm against −304 at the limit | a lower NR lowers the profile power (NR³): consistent; the warning comes |
| both engines fail in the 1000 ft hover | 0.3 s to react: 544 ft until 55 kt, NR ≥ 90 %, nose 55° left; 1 s: the nose swings 170° left before full right pedal stops it | the yaw kick is right in sign and size; full right pedal gives only −0.2 kN of fan thrust (full left +3.5 kN): open, not checked against the type |
| 60° bank at 110 kt, take-off power | mean 1.67 g, −81 kt of true airspeed and −376 ft in 15 s, retreating-blade stall; at the end the aircraft slides into the turn (the flow 107° off the nose), so the airspeed indicator reads 0 | C_T/σ at the validated stall boundary (Kampa) |
| zoom to 50° and tail slide, hands off | the nose falls through (−74° … +78°), 222 °/s of yaw | finite, no recovery hands off |
| aileron roll, loop, −0.3 g pushover (SAS off) | roll 360° in 4.2 s at up to 104 °/s; loop completed, pitch through ±90° finite; roll control at low g | hingeless rotor: as expected |
| drift touchdown 2.5 m/s | upright with the attitude held or the stick free; 15 % stick towards the drift with the lever held: rollover, warned first; lever down at once: saved | the textbook mechanism. On level ground a sliding skid trips only above μ ≈ 0.79 (half track / CG height); the model's 0.65 lets it slide |
| vertical touchdowns 200–1400 fpm | hard landing from ~500 fpm, gear destroyed at 1400 | matches the 13-in limit drop of CS 27.725 (≈ 500 fpm) |
| run-on landing at 40 kt | 59 m in 5.8 s, no nose-over | μ forward 0.30 with the rotor unloading the skids |
| random full inputs, 200 s; the mouse thrown about with the aids | no NaN, quaternion error 4e-16; rates bounded | robust |
| energy in autorotation, no wind | never rises over any 0.5 s | consistent |

Three defects were found and fixed:

1. **The rate command's envelope.** At its limit (±26° pitch, ±43° bank)
   the reference stopped, but the commanded rate was still fed forward to
   the damping term, which then held a rate instead of stopping it: full
   stick held at 120 kt overshot to 37° of pitch and 67° of bank and stayed
   near 34° and 57°. Now the reference slows over the last 8° and the
   commanded rate is the reference's own: 25° and 43°, no overshoot.
2. **The airspeed reading.** `S.ias` was the whole airspeed vector, so a
   vertical descent at 4200 fpm read 41 kt; the vortex-ring warning (below
   30 kt) could not fire in a deep ring, and the forward-flight laws (above
   45 kt) could take a steep descent for forward flight. Now it reads as a
   pitot does: the whole flow within 20° of the tube's axis, a cosine taper
   to nothing at 90°, nothing from behind. `S.tas` stays the whole vector.
3. **The autopilot's hover mode in wind.** Above 25 kt of airspeed it took
   its cruise branch, which has no lateral ground-speed loop: in a 35 kt
   crosswind it drifted 5 m/s. The hover mode now keeps its hover loops.

## Yaw, gusts and the coach in the hover (2.16.7)

Reported: frequent uncommanded turns and a rocking that would not settle,
mostly in the hover and at low speed. Flown with the Beginner aids through
the browser's input path, three causes turned up; none of them is in calm
air without the coach.

1. **The heading hold never caught the nose in a wind.** Below 35 kt the
   pedal law is a rate command whose integrator (the pedal trim, `SAS.intP`)
   moved only while the heading was held, and the heading was taken only
   below 2 °/s. A wind from the side or from behind turns the nose with the
   weathercock moment; the proportional rate loop alone left more than
   2 °/s, so the hold never engaged and the turn went on: 15 kt from the
   right after a left turn, 3 °/s for good; 25 kt from the left after a
   right turn, 17 °/s. 11 of 40 pedal turns (2500 and 2910 kg, ISA+20, 0 to
   25 kt from four sides, turbulence) never stopped. The pedal trim now
   also follows the yaw-rate error while the heading is not held (2.0 per
   rad/s, as a pilot's foot trims): every turn stops, within 2.3 s in 25 kt
   from any side, 0.7 s on average, at most 4° past the stop (3.0 swings
   14° past). `test/handling.js` flies six of them.
2. **The gusts pumped once a second.** The envelope was
   `sin(π·(t mod 1))` while the gust timer ran, so with any gust setting the
   wind rose and fell by up to the full amplitude every second without a
   pause (62 "gusts" a minute, a line at 1.00 Hz): in cruise with 8 kt of
   gust from the side ±2.9 °/s of yaw and a rocking bank, in the hover
   ±0.8 °/s. Now one gust at a time along the mean wind, 1-cos over 2 to 5 s,
   then 4 to 16 s without, two of three gusts and one of three lulls of 0.5
   to 1 times the setting: 4.5 a minute, the strongest frequency 0.2 Hz
   (`test/stress.js` S19); the yaw in cruise with 8 kt from the side
   ±0.9 °/s.
3. **The coach's hover arrow made a brisk student rock the hover.** Under
   the attitude command the arrow was the shadow autopilot's correction
   against the attitude the aircraft has, which lags the stick by a few
   tenths of a second: it still said "more" when the stick was already
   right. A student who followed it (the stick moving at 1.5 to 3 times the
   arrow per second, 0.35 to 0.6 s to react) overshot, and from 2 m/s of
   drift the hover rocked to 3.5 to 6 m/s with the stick at the stops. Now
   the coach turns the attitude the autopilot wants into the stick position
   that commands it (the inverse of the shaping 15°·x + 13°·x³ of pitch,
   20°·x + 20°·x³ of bank, with the collective-roll mixing) and the arrow is
   the way from the stick to there, as it already was under the rate
   command; only the target is smoothed, so the arrow follows the hand at
   once. The drift dies away for every pace tried (0.01 to 0.05 m/s after
   25 s, `test/handling.js`).

Also: the **load-factor warning** (`gload`, 60_sim.js) beyond the limit
manoeuvring load factors of CS 27.337, +3.5 and −1.0 g, in the air only; it
comes when the collective is dumped at 150 kt (−2.5 g) and stays silent in
the roll, the loop and the −0.3 g pushover of `test/stress.js`.

Left open: the Fenestron's reverse thrust at full right pedal in the hover
after a double engine failure (−0.2 kN against +3.5 kN to the left).
Airbus (Information Notice 3539-I-00) says a Fenestron needs more negative
thrust at the far pedal than a tail rotor, to balance the fin in
autorotation, which the model does at 65 kt; how much it gives in the
hover is not published, so it is not changed.

The forward flight's rate command (2.13.1) holds whatever attitude the
stick leaves, and a mouse has no centre to feel: a stick left 5 % off
creeps, a bank flown stays a turn. In the type's attitude-hold mode the
stick works against a trim datum (out and back = back to the datum
attitude; the trim release sets a new one), which here is the attitude
command (`cfg.cycLaw` 'acah') with T. Not changed in this release.

## The cyclic law by device, the trim, the buttons (2.16.8)

`cfg.cycLaw` 'auto' (the default) picks the forward-flight law by the device
that last moved the cyclic (`DEV.cycDev`: the mouse when it moves 3 px or
more or is captured, the gamepad beyond 0.1 of its axes, the arrow keys):
the mouse flies the attitude command (ACAH), the others the rate command
(RCAH, 2.13.1). The reason is the centre. A gamepad, a joystick and the
arrow keys come back to it by themselves, so under the rate command the
centre means "hold". A mouse stick stays where the hand leaves it: brought
back 80 px (5 %) short, the rate command rolled on into a 43° turn and
184° of heading in 20 s, or pitched the nose to −24° into a 5,400 fpm dive
past Vne; under the attitude command the same hand moves the attitude by
0.4° and 0.8°. The type's attitude-hold mode works the same way: the stick
works against the force trim's datum, out and back is back to the datum
attitude, and the trim release sets a new datum. Here that is T, or a left
click: `trimSet` takes the commanded attitude as the new centre and puts
the stick back to it (in the rate-damping law without attitude hold it
takes the stick as the new trim, as a force-trim release does). A change of
device at speed changes the law without a bump: leaving the rate command
above 35 kt trims where the aircraft is (until now the switch only happened
slowing through 35 kt and eased the trim towards the hover attitude);
0.5° in 3 s either way at 100 kt. Settings saved with 'rcah' (the default
until 2.16.7) become 'auto' once (format 5).

The mouse buttons (`cfg.mouseButtons`): 'look' (the default) is the right
button held to look around, as C, and a left click to trim; 'pedals' the
left and right buttons as pedals, the only choice until 2.16.7. The middle
button looks around in both. The coach's trim estimate now starts from the
attitude the reset handed over; it started from the hover's 3° nose up, 6°
off in cruise, and under the attitude command at speed asked for "Nose up"
in the first second (`test/handling.js`, click to fly).

## Controller buttons, the stick curve, the trim taught (2.17.0)

`PAD.map.btn` holds per function a device and a button (`PAD_BTN` in
80_input.js): trim, look, beep trim forward/aft/left/right, pause, reset,
the autopilot demonstration, the next view, the hover assist. They are read
each frame from the main loop, also while paused, so that the pause button
can end the pause (`padButtonsStep`); 'edge' functions act once per press,
'hold' ones while held. Looking with a controller: the look button held
turns the head with the cyclic stick (±137° yaw, −57 to +52° pitch at the
stops) and centres the stick input meanwhile, which under the rate command
holds the attitude, as a spring stick let go. Learning a button waits 10 s
for one that was not pressed when it started.

The controller's curve (`cfg.padCurve`, stored with the mapping) is applied
after the scaled dead zone on the cyclic and the pedals: 'mild' (default)
expo 1.25, half the stick gives 39 %; 'strong' 1.5; 'linear'. The
collective is left linear.

The trim taught: the transition lesson's turn asks for 15 to 25° of bank
held 5 s with the stick within 8 % of the centre, which under the attitude
command needs the trim and under the rate command comes by itself; the
step text follows the law in use (`cycLawNow()`). The coach's *Click trims*
comes when the mouse holds the stick out by more than 20 % at speed under
the attitude command, the attitude steady, for 4 s.

## The menu and the side panel (2.17.1 work, released in 2.17.0)

`MENU` in 95_ui.js lists six tabs, each a list of cards, each card the rows
of the old setup (`[key, label, type, …]`, the same types and the same
`cfgGet`/`cfgSet`) and a few blocks that used to sit in the side panel
(`MENU_BLOCK`: the exercise and the lessons with their selects, the start
positions, the failures, the flight data with the 20-s chart, replay and
CSV, the GL line). The blocks keep their element ids, so `boot()`'s wiring
and the updates elsewhere find them where they are now. A label ending in
two spaces and a key shows the key as a key cap. `menuShow(on, tab)` opens
the window, pauses the flight if it was running (and lets it go on when
closed), releases a captured mouse and closes the autopilot menu; the last
tab is kept per browser (`ec135fd.menuTab`). Esc toggles it when the mouse
is not captured (with the mouse captured the browser's Esc releases it
first). The wheel over the menu scrolls it and leaves the collective alone.

The side panel keeps what is needed while flying: the numbers, a card for
what is flown now (`nowCard`: the exercise, its brief and score, Repeat and
Change…; a lesson's title and step with Back and Next), the coach, the
autopilot, the last incident and a line of hints; a software-rendering
warning only when it applies. The ? overlay draws last (`keysOverlay`),
two columns that wrap; `KEYLIST` feeds it and the Controls tab.

## The wind over the terrain, low-altitude turbulence, start faults (2.17.1)

**Terrain.** `terrainWind(n, e, hAGL, from)` in 10_atmo.js, every 0.1 s or
20 m of travel. The slope along the wind over ±20 m gives the slope flow,
w = −U s, fading with the height over the ground over 120 m. Ten samples
upstream, 40 m to 1.1 km, look for a ridge at least 15 m above the ground
here; its wake q is how deep the point lies below the crest (1 below it, 0
a quarter of the ridge's height above it), full to 3 ridge heights
downstream and gone at 10, and only behind a lee slope steep enough to
separate (0.12 to 0.3, 7 to 17°). In the wake the mean wind is (1 − 0.6 q)
of the free wind, the slope flow halved, the turbulence (1 + 1.5 q) times as
strong (vertical 1 + q) and its length scale (1 − 0.4 q). At the Kuppe with
20 kt from the west (`test/stress.js` S20): 4.9 m/s up 30 m over the
windward flank 300 m west of the top (0.40 of the wind there), in the lee
400 m east q = 1, 40 % of the wind, 0.8 m/s down; the summit and the field
unaffected. The numbers are engineering choices that give what a pilot is
taught to expect; they are not fitted to a flow solution or to measurements.

**Turbulence.** MIL-HDBK-1797's low-altitude form (as MIL-F-8785C): with h in
feet, 10 to 1000, σ_u/σ_w = σ_v/σ_w = 1/(0.177 + 0.000823 h)^0.4,
L_w = h, L_u = L_v = h/(0.177 + 0.000823 h)^1.2. The setting is σ_u at
300 ft (σ_w is 0.71 of it there). The filters run with the speed through the
air (the previous step's wind against the aircraft's velocity): frozen
turbulence carried by the mean wind. Measured over 15 min: σ_u at 10 ft is
1.8 times that at 1000 ft, σ_w/σ_u 0.42 at 10 ft, the horizontal gusts' zero
crossings 7 times as frequent; in the Kuppe's lee 2.45 times the free air's.

**Start faults** (35_fenestron.js, `ENGFAULT.next`, armed from the menu and
kept across a reset). The limits watched in a start are the P2+'s with the
PW206B2 as a training deck lists them (760 °C for a continuous start,
875 °C for 2 s); not checked against the flight manual itself. Hot: the
start's TOT peak 1000 °C and held hot past the peak; the warning (`hotstart`)
at 760 °C comes 9.5 s into the start, the damage 2.8 s later; aborted at the
warning the peak is 761 °C. Hung: the start's progress stops at 68 % (42 %
N1), the TOT rising from 700 °C at 6 °C/s; the warning (`hungstart`) after
5 s stuck, the damage at 49 s. Damaged (`engdmg`): the engine fails; Restore
repairs it and leaves it off. The FADEC does not abort a start here.

**Not done: the stall's roll-off.** The flight-test card F7.3 expects about
0.6 of the model's roll-off in an abrupt pull at 140 kt; the limit itself
matches Kampa et al. (ERF 1997) within 10 %. The card's figure is an
evaluator's expectation, not a measurement, and the change it asks for
(radial inflow variation, tip relief, the swept tip) reaches into every
validated figure of the rotor; it waits for data.

## Hover cues (2.30.0)

The coach's third mode, switched on by the pilot (no level has it by default since 2.30.1): status instead of command. The arrows show the shadow autopilot's stick minus
the pilot's, which the pilot follows; the cues show what the helicopter is doing and about to do, and the pilot closes the
loop. They stand in for the vestibular cues a simulator on a screen lacks (the start of a roll or a drift is felt within a
fraction of a second in the aircraft, seen only later on the screen). The design is the AH-64's hover symbology in the
helmet display, as the operator's manual (TM 1-1520-238-10) and NASA's studies of it describe it (92_coach.js `hcDraw`):

| Symbol | Drive | Scale |
|---|---|---|
| Reticle | fixed, the centre of the view | |
| Velocity vector | ground velocity in the heading's frame (up ahead, right right) | full scale (the dotted ring) 6 kt in the hover mode, 60 kt in the transition mode; changes above 10 kt / below 6 kt; gone above 65 kt |
| Acceleration cue (circle) | from the vector's tip: Tp·A + Tp²/2·J, Tp = 1 s; A the inertial acceleration over the ground (from the specific force), J = g·(roll rate across, −pitch rate along), filtered 60 ms | the vector's; from the reticle when the vector is beyond full scale in the hover mode (as in the real one); limited to 0.9 of full scale |
| Hover position box (octagon) | the point where the hover began: set after 1.5 s below 1 kt in the hover mode, cleared when the mode ends, on the ground, or beyond 30 m | 0.0195 of full scale a foot (0.24° a foot against the vector's 1.03° per ft/s), 8 ft across; dashed at the ring when beyond it |
| Radar altitude | the digits (1 ft steps to 50 ft, 10 ft above); the scale and its tape 0-200 ft, half for 0-50 ft (10 ft ticks), half for 50-200 (50 ft ticks), blanked above 200 ft | |
| Rate of climb | a bar from the scale's middle along its left side, ticks at ±500 and ±1000 fpm | ±1000 fpm at 0.9 of full scale |
| Skid/slip ball | the lateral specific force | 0.1 g at the lubber line's 19 px |
| Landing point (2.31.0) | the click-to-fly target: an arrow on the ring with the distance, the octagon within full scale in the hover mode | the box's |
| Target speed (half-circle, 2.31.0) | toward the landing point: from 0.8 nm a constant deceleration from 60 kt to 20 kt at 1000 ft, then linear in the distance; off below 5 kt | the vector's |
| Target height and vertical speed (triangles, 2.31.0) | a 6° descent to 40 ft at 1000 ft, then 2 × ground speed (kt) in ft, 10 ft at least; an approach from lower holds its height (40 ft at least) until it meets the descent; a point in the air its height. The vertical speed follows the profile and closes the rest in 4 s (±1000 fpm); none beyond 0.8 nm | the scale's and the rate of climb's |

The acceleration cue is the predictor of Hess and Gorder (NASA CR-183247, 1988), the velocity Tp seconds ahead, whose
three-term expansion they found far easier to fly than the pure acceleration (the status display needs more than a second
of lead from the pilot); the production AH-64 drives it the same way, with an estimate of the acceleration and lead from
the attitude rates. The real hover position box is selected by the pilot (bob-up mode); here a tap on `M` selects it, or it is set by itself after
1.5 s of standing still. (2.31.0) The click-to-fly target and the hover point are one point: with the cues on, a target is led
to by the approach guidance of the US Army's Brownout Symbology System as the 3D-LZ program flew it on the H-60 (Szoboszlay et
al.: a target speed symbol, there a half-circle or a pentagon, in the velocity vector's scale, the landing point, the target
altitude on an integrated altimeter and vertical speed scale; the laws above), instead of the coach's gold arrows; reached,
it becomes the hover point. Unlike 3D-LZ, whose acceleration cue had no lead, the cue keeps the AH-64's lead from the attitude
rates.

## The whole cockpit in 3D (2.29.0)

Until 2.28 the 3D cockpit was the flat panel's strip of instruments (1.46 m by 0.19 m) under a glareshield, with a few
posts, the copilot's seat and the pedals. Asked for the entire cockpit, as realistic as possible, all of it is modelled
now, from photographs of EC135 P2/T2 cockpits (Christoph 2 and Christoph 23, OK-NIK, a view through the door).

**Dimensions** (body axes, the eye at 1.45, 0.42, -0.35). The roof 0.45 m above the eye (the EC135's cabin is about
1.26-1.4 m high; until 2.28 the roof had been 0.85 m above it), the cabin 1.6 m wide, the floor 0.97 m under the eye. The
panel's top edge 0.80 m ahead and 0.31 m under the eye (21° down), leaning back 15°; the hood's lip 0.6 m ahead and
0.2 m under the eye, at 19°, as before. The seats' backs 0.17 m behind the eye.

**The flight displays (2.44.0).** The 3D panel is fitted as the P2+ with the FCDS: a PFD over an ND ahead of each
pilot (`fcdsPfd`, `fcdsNd`; active areas 164 × 128 nominal pixels, 123 × 96 mm; the SMD45's are 127 × 102), five 2"
standby instruments in a row above the centre (clock, airspeed, horizon, altimeter, triple tachometer), under them the
CAD with the switch unit below it and the VEMD's two screens. Everything drawn is the model's state: attitude, IAS,
barometric and radar height, vertical speed (and in the trainer's profiles the predicted one, `PRED.vsTr`), heading, the
AFCS's modes, the lateral specific force for the slip indicator; on the ND the ground speed, the wind and the bearing
and distance to the origin; on the VEMD's lower screen OAT, pressure and density altitude from `atmo` and the mass.
The pilot's moving rectangle shrank from 486 × 252 to 236 × 292 nominal pixels, so a frame costs no more than before.
Until 2.45 the plate was the round-instrument fit's T (1.17 m wide, measured from photographs of that fit); the FCDS
panel in the photographs is about 0.82 m wide (its centre section 0.355 m, as ours). The flat 2D panel keeps the round
instruments.

**The panel at the aircraft's width (2.46.0).** `PNT` is now 1080 by 470 nominal pixels (0.81 m), centred: the column
300 to 780 as before in width, each wing 300 px (0.225 m). A display unit with its lamps is 258 px wide, so a wing holds
it and a margin; the registration went under the pilot's lamps, the limitations' placard is the one on the column's top.
The vents cannot sit beside the displays any more; as in the aircraft they are under the NDs beside the column, and the
wings are deeper there: `panelOutlineT()` gives the plate's ten corners, the wings 320 px high at the outer edge (as
before) and 404 over the 92 px beside the column, the lower edge sloping between. The picture's outline, the body's
edges, the rim and the texture's meshes (the wings are pentagons, `texPoly`) all come from it. The hood is 7.5 cm wider
than the plate on each side (±0.48 m, was ±0.64), its cheeks and the fillers follow. The trainer's two screens stand one
over the other in the left wing and are drawn smaller (`L.nav.s` 0.79, `L.rot.s` 0.72) with a placard saying what they
are. What it does to the view: the pilot's eye is 0.42 m from the centre line, the displays' middle at 0.30 m (12 cm
inboard, about 9° at the panel's distance; straight ahead until 2.45), the hood's end 6 cm outboard of the eye. To the
right of it the view runs down to the door's sill; with the wide plate the hood covered it to 22 cm outboard of the eye.
The lobes under the NDs take 6 cm of the view beside the pedestal.

**The high-quality build (2.48.0, experimental).** Two builds from one tree: `build.py` concatenates `src/NN_*.js`
into `index.html` and the same text plus `src/hq/NN_*.js` into `index-hq.html`. A test takes the high-quality modules
and the title out of the second file and compares the rest with the first. The tests' harness loads `src/NN_*.js`
only (`loadFull({hq:true})` adds the others for their own tests). The classic renderer's one hook is the last line
of `glInit`: `if(typeof hqInit==='function')hqInit(gl)`.
- *Why it adds to the classic renderer instead of replacing it.* The renderer is some 1900 lines the rest hangs on:
  the cockpit's meshes and the panel's textures, the landing point, the wash, the HUD's `project()`, the dynamic
  resolution. A second renderer on a library would have to do all of that again before showing anything new, and
  would then need every later change twice. So the high-quality build keeps WebGL 1 for now and replaces or adds
  one thing at a time; WebGL 2 comes when a step needs it (shadow maps with depth comparison, texture arrays).
- *The contents (2.50.0).* `assets/` is in the repository, ready to use: one script a picture
  (`assets/ground/grass_c.js` is `HQ_ASSETS.file("ground/grass_c","data:image/jpeg;base64,...")`) and
  `assets/manifest.js` naming them with each colour map's mean. A page opened from the disk may not read a file
  beside it (and a picture it shows from there may not become a texture), but it may load a script from there:
  `hqAsset(name)` adds the script, takes the data URL it hands over, decodes it and drops the text. So
  `index-hq.html` is opened with a double click, like the single file: no server (2.48.0 shipped a start script),
  no folder to pick, nothing to build after cloning. A level's contents are fetched when it is first wanted
  (`hqGroundPrepare`, `hqVegPrepare`; `hqApply` keeps drawing what it draws until they are there), so the page
  starts with the classic graphics at once and a level never drawn costs no download. `tools/hq_assets.py` makes
  the folder from `hq/assets.json` (ambientCG, CC0 1.0; the archives cached in `.hq-cache/`, read without
  unpacking; the foliage maps drawn by the tool) and is run only when the contents change; 7 MB at 1K, a third
  more than the JPEGs. Why not one file with everything inside: its load time and its size in every version.
- *The trees (2.50.0, `src/hq/20_veg.js`).* `hqVegSrc` patches the classic instanced program's two shaders as
  `hqGroundSrc` does the ground's: the vertex shader passes the tree's own frame (`vO`, metres, before the wind
  moves it) and its own normal, the fragment shader reads a foliage map along the three axes (`hqFol`), at the
  clump's scale (7.5 m a tile, one mip softer) and near by the leaf's (3 m, fading out from 35 to 110 m). Red is a
  leaf's brightness (deep ones dark), green how far out the topmost leaf lies: the crown is thinned by it where
  the surface turns from the eye (`hqCov`, into the alpha the classic fades already send to the multisample
  coverage), so the outline is leaves and gaps. The sun wraps round the crown (+0.28) and shines through its rim
  from behind. Trunks, rocks and reeds take the classic branch (`uHqVeg`, set a shape by the hook). `hqVegTemplates`
  builds the near shapes (to 160 m): a broadleaf of a crown and six lobes (660 triangles, classic 150), a conifer
  of six lobed, drooping tiers (300), a bush of four clumps. The classic renderer's second hook, in `drawForest`,
  asks `hqVegTpl(k, mesh, program, lite)` for each shape: it sets the kind and returns the finer mesh where the
  level has one. Instances, places, ranks, fades and the wind are the classic ones. Levels: low classic trees,
  medium foliage at one scale on the classic shapes, high and ultra two scales, the finer shapes, leaves moving.
- *Shadows that fall on things (2.54.0, `src/hq/30_shadow.js`).* `hqPre(lite)`, called by the classic renderer
  before the aircraft is drawn, renders the scenery chunks (`sceneVisible` against the light's box, a
  position-only program) and the trees (`drawForest` with `R3.vp` and `R3.pr.inst` exchanged for the light's
  matrix and a depth-only program built on the classic `VS_INST`, so ranks, fades, sway and shapes are the
  frame's own) into a 16-bit depth texture (`WEBGL_depth_texture`; unit 14). `hqShadowBox` gives the light's
  orthographic view-projection: `R3.shSun`, 900 m of depth, the square's middle 0.55 of its half-width ahead of
  the eye and snapped to whole texels across the light. `hqShadowSrc` patches `FS_LIT` and `FS_BLD` (and the
  tree shader through `hqVegSrc`) at `float d=max(dot(n,uSun),0.0)*cloudShadow(...)`: `d` is multiplied by
  `hqShadow(vW, n.sun)`, four samples at 0.6 texel, bias 0.35 m times 1 to 3.5 by the angle to the sun, 1
  outside the square. `R3.pr.lit` and `R3.pr.bld` are exchanged for the patched programs while a level with
  shadows is drawn. In the sun's pass `hqVegTpl` hands out the same shapes as in the frame, or a crown would
  shade its own lobes. Polygon offset 1.5, 3 in the pass; back faces culled as in the frame.
- *What buildings are made of (2.55.0, `src/hq/40_build.js`).* `hqBldSrc` patches `FS_BLD` at the branch for the
  materials 5 to 7: roof `texture2D(uHqB0, (u, z / sin pitch) / 2.0 m)`, boards `uHqB1` with the picture turned
  upright, plaster and stone `uHqB2` at 0.8, each divided by its mean; material 8 (glass) and 2 to 4 take the
  classic branch. `hqBldSelect` picks the building program by what is on (`m`, `s`, `ms`, or the classic one):
  `hqShadowSrc` is applied to the same text after `hqBldSrc`. The maps sit on units 8 to 10, which the ground's
  normal maps also use: `hqWrapDraws` wraps `drawStatics` and `drawGround` to bind each set before its part of
  the frame (three and four binds), so 16 texture units suffice: 0 to 2 classic, 4 to 11 ground, 12 and 13
  foliage, 14 the shadow texture.
- *Quality levels (2.49.0, `src/hq/05_core.js`).* `HQ_TIERS` is the table of levels (classic, low, medium, high,
  ultra); each entry carries one settings object a feature (`ground:{scales,relief,aniso}` so far). `hqApply(ix)`
  hands each feature its settings (`hqGroundApply`), which compiles the program for them on first use and keeps it
  (`HQ.prog`, keyed by the options). `hqChoose('auto'|id)` is the pilot's choice, stored under `ec135fd.hq`.
  Auto: `hqClass(renderer, soft)` sorts the adapter by its name (software / integrated / discrete / unknown) for
  the start only; from then on `hqGovStep(G, mean, canUp)` decides once a window of `HQ_GOV.win` = 30 frames:
  above `late` = 20 ms one level down and a check armed: if the next window is not at least 6 % faster, the level
  is restored and becomes the floor for `floorS` = 120 s. Below `room` = 17.7 ms for `up` = 5 windows, with the
  dynamic resolution at full (`DRS.s`), one level up and a check armed: late again and it is taken back and capped
  for `capS` = 60 s, doubling to 16 times. A level change clears `DRS.win`, so the dynamic resolution judges the
  new level on its own frames and lowers pixels only when the lowest level left is still late. Paused, or with the
  performance overlay measuring, the governor holds. `hqProbe(gl)` reads limits and extensions once (and asks
  `navigator.gpu` for an adapter, which arrives later); `hqReport()` is the text behind "Copy report".
  The governor is a pure function of its state and one number, and tested as such on simulated machines.
- *The ground's materials* (`src/hq/10_ground.js`). `hqGroundSrc(FS_GND, relief, scales)` inserts into the classic ground
  shader at three anchors (after its last uniform, before its fine noise in the full branch, before its light) and
  refuses when one is missing, so a change to the classic shader fails a test and not a frame. Material weights
  repeat the classic shader's own: rock by slope and height, forest floor by the trees' density, the paved
  surfaces. Each colour map is divided by its mean and multiplied in at three tile sizes (2.6, 11, 47 m; the two
  wider ones turned by 37° and 74°), fading over 25 to 140 m, 90 to 500 m and 350 to 1400 m; the normal maps add
  their x and y to the ground's normal within the first range. Thirteen texture reads a pixel within 900 m (the
  far ground keeps the light shader). Texture units 4 to 11; the classic renderer uses 0 to 2. The replaced program
  is `R3.pr.gndFull`; the chip switches between the classic one, colour only and colour with relief.
- *Measured* only in software (llvmpipe, 984 by 720): 350 ms a frame classic, 540 ms full. That says the
  shader runs, not how fast it is on a graphics card; the chip is there to read that on the machine.

**The collective in steps, and the pointer as the lever's set value (2.47.0).** Asked after 2.46.1: with a key the
collective does nothing for a long time and then shoots off; in the aircraft a lever position sets a value and the
aircraft follows it with a lag, here the length of a press does not say where the lever ends, and then comes the
lag: two layers. Measured, both were as described. Layer one, key to lever (2.13.2 to 2.46): 9 % of the rate for
0.6 s, then a ramp to the full rate by 2 s, so 0.5 s of `W` moved the lever 1.3 %, 1 s 3.2 %, 1.5 s 10.2 %, 2 s 17.7 %
(`S` 1.8, 4.6, 14.6, 32.6 %); at the release the vertical speed stood at 15, 47, 143, 362 fpm and 8 s after the
start at 154, 379, 1111, 1804 fpm. Layer two, lever to rate, is the aircraft's and is left alone: a step of 1 % in the
hover out of ground effect gives 0.16 m/s² at once and 17, 30, 54, 75, 111, 127 fpm after 0.5, 1, 2, 3, 6, 10 s
(135 in the end, a first-order lag of 3.5 s, the same up and down, twice for 2 %); at 32 kt 75 fpm with 2.35 s, at
41 kt 64 with 2.0, at 60 kt 63 with 1.85, at 80 kt 62 with 1.75. In ground effect the lever sets a height rather
than a rate (1 % at 4 ft: 55 fpm after 3 s, none after 8 s).
- *The steps* (80_input.js, `COL_STEP` 0.005, `COL_DELAY` 0.3 s, `COL_FINE` 0.025/s, `COL_COARSE` 0.10/s,
  `COL_STEP_COARSE` 0.02): the press makes one step (moved at 10 %/s, so in 0.05 s); held past the delay the lever
  runs at the fine rate; at the release the distance run is rounded up to whole steps and the rest is moved at the
  rate it ran at. `Shift` asks for coarse (keys), an analog trigger past 80 % of its travel (70 % back) does;
  an analog trigger counts as pressed from 15 % (8 % back). On the ground the hold is coarse while the skids carry
  more than 15 % of the weight (`DEV.wos`, the four skid points' loads over 0.2 s). Raising is still metered at the
  first limit, the throw-down with the engines out or the rotor under 96 % is as it was, a thumb stick on the
  collective is still a rate by its deflection (now the same down as up), a joystick's lever a position. The wheel's
  notch is a step (0.5 %, was 0.4).
- *The pointer* (90_hud.js): `gpTrend` is the rate now plus the vertical acceleration (over 0.3 s) times the heave
  lag `gpLead()`, which for a first-order lag is where the rate ends; the lag is tabulated by airspeed from the
  measurements above (`GP_LEAD`) and scaled by the mass (the damping does not grow with it), clamped to 0.7 to 1.25.
  After a step of 1 % down in the hover the pointer shows 1.06 of the final rate after 0.6 s (0.78 with the fixed
  2.5 s of 2.44) and the rate itself 0.14. The marks on its line stand at one to four steps' worth of settled rate
  (`gpStepFpm`: `GP_GAIN` by airspeed times the step, 68 fpm in the hover, 32 from 41 kt), on the pointer's
  square-root scale. The foot prints `S.ctl.col`.

**The lever's scale (2.47.1).** Asked after 2.47.0: the rate keeps changing on the display, but nothing shows where
the collective stands. 2.47.0 had put the lever in the landing aid's foot as a figure of 12 px, gone above 500 ft: a
number, not a position. `colDraw` (90_hud.js) is a strip of 50 px at the right edge at every height; the altitude box,
the vertical speed scale and the landing aid stand 56 px further left for it (`HUD.rx`). A scale over the lever's whole
travel would give a step 0.85 px, so the scale is a window of 10 % (`colScale`: 17 px a per cent in a box of 220 px, a
step 8.5 px; 3 px in the smallest box): the knob (`S.ctl.col`) moves on it while it is within 3 % of the window's
middle, beyond that the window follows (`colWindow`), clamped so that it ends at the stops; a jump of more than 8 %
(a reset, the throw-down) opens it anew. The bracket is `colHoldPos()`: the lever less `gpTrend()` over the settled
rate a per cent of lever is worth at this speed (`GP_GAIN`), so the lever position at which the pointer would stand on
the middle mark; over 0.5 s, green within 0.3 % of the knob, an arrow at the window's end when outside it, none on the
ground. After three steps down in the hover it stands 2.65 steps above the knob within a second and 3.2 when the rate
has arrived (the gain's table is the hover's 135 fpm a per cent; the flown 10-s value is 127). The tutor's highlight
`col` points at the strip in the 3D cockpit. `cfg.colBar`, Training displays.

**The hood's lip and the line of sight (2.46.0).** From the eye (x 1.45, z -0.35) the tangent to the underside of the
lip met the plate 49 px (37 mm) below its top edge: with the displays of 2.44 that hid the upper 38 % of the PFD
(rows 20 to 148) and the EMER OFF switches on the column's top. `HOOD_LIP` is now a section of 16 mm radius about
(2.085, -0.119) instead of 30 mm about (2.085, -0.105): the top stays at z = -0.135 (the upper tangent from the eye
moves by less than 0.1°), the underside rises from the plate's top edge to the lip above that line of sight, and 3 px
of the plate are hidden. The cheeks' upper front corner went up with it. The static texture is sharper for the same size
(up to 1.9 texels a pixel in 2048, was 1.31).

**The panel's relief (2.45.0).** The plate's texture is unlit and was a dark grey; it is matte black now (#0b0c0e to
#15161a), so the displays' bezels (a shade lighter) read against it. What is a unit of its own in the aircraft is
geometry on top of the texture: `panelReliefT(L, side)` lists the displays' bezels, the lower frames (warning unit,
switch unit), the rings of the standby instruments, the EMER OFF guards and the brightness knobs in nominal pixels,
from the same layout the picture is drawn from. `gBezel(outline, profile, …)` sweeps a closed outline (each point with
its outward direction in the plate's plane) with a profile of [mm in from the outline, mm proud]: flat across each of
the profile's faces, smooth along the outline. The displays' profile is 0/0, 0.5/5.0, 1.2/5.8, 3.0/5.8, 4.2/1.0; the
rings' is 2.4 mm wide and 3.6 high, set outside the dials' ticks. Base colours are chosen for the cockpit's light
(`FS_CPT`): a face towards the pilot gets about 0.36 of its colour, one facing up 0.59, one facing down 0.27, so a
bezel of 0.37-0.41 shows its top at the texture's bezel shade, its upper wall lighter and its lower wall darker. The
centre column and the pilot's wing are in the cockpit's mesh; the other wing has a mesh for each fit (`R3.m.relO.real`,
`.train`), drawn as the profile has it. About 3000 vertices in all.

**The panel** (89_panel.js `panelLayoutT`, `panelStaticT`, `panelDynT`) is one plane in the shape of a T, 1080 by 470
nominal pixels at 0.75 mm (2.46.0; 1560 until then): the wings 320 high at their outer edge, the centre column (480
wide) running down to the pedestal. Its texture comes in two parts:

- the static one (the plate, the housings, the dial faces, the bezels, the placards, the switch panels) is drawn once per
  resolution and profile, at up to 1.9 texels a pixel (2048 wide);
- the moving parts are drawn into three rectangles of their own (the pilot's wing, the centre column, the copilot's wing),
  each first filled with the static picture under it, packed into one atlas texture (1024 by 532 nominal), each uploaded
  with `texSubImage2D` at its place and laid over the static one 0.8 mm nearer the eye. The pilot's wing and the centre
  at 30 Hz, the copilot's at 10 Hz (15 and 5 in light mode). Measured in software (headless Chromium): 2 ms a frame at one
  texel a pixel, 8 ms at two.

The groups' static parts are functions shared with the flat panel (`pnlPlate`, `pnlScreen`, `pnlSixFaces`,
`pnlTachFaces`, `pnlCpdsStatic`); the moving ones are the flat panel's (`panelSix` for both sets of flight instruments,
`panelCpds`, `panelCad`, `pnlTachDyn`) with two of their own (`pnlSbyDyn`: the standby horizon; `pnlSwDyn`: the engines'
main switches stand at OFF, IDLE or FLIGHT as `S.eng.e[i]` has them).

**The rest** (85_render.js `buildCockpit`): the hood, a profile lofted across and rounded back at its corners in plan,
with side cheeks; the T's body and rim; the pedestal and the overhead console as extruded profiles with textured tops
(`pedTexDraw`: redrawn when one of the autopilot's lamps changes; `ovTexDraw`: once); the frame as swept tubes; the doors,
seats, cabin walls and bench as rounded boxes and polygons. The cyclic (about its foot on the floor), the collective
(about its pivot behind the seat) and the rotor brake's handle are meshes of their own, drawn with a rotation from the
controls. About 35 000 triangles. The roof windows' green glass is drawn after the scene, transparent.

Proud parts (2.43.0). The pedestal's and the overhead's pictures (`pedTexDraw`,
`ovTexDraw`, now 2.4 px a mm, 1.2 in light mode) are also the layout of what
stands proud of them: called with a parts list they run on a context that
draws nothing (`cpNullCtx`) and report every knob, toggle switch and
circuit breaker in the picture's millimetres; `buildCockpit` sets a small
frustum (`gCyl`) on each: 47 knobs, 20 switches, 120 breakers, about
9000 vertices in the cockpit's static mesh. One source for the picture and
the relief, so they cannot drift apart. Frame rate measured before and
after (software rendering, 1500 × 900): 6.0–7.3 and 6.0–6.8 fps, the same
within its scatter. The pedals are two meshes (the left feet's, the right
feet's) turned about the carrier's axis by 0.42 rad at full travel.

The flat panel's frame lines (`FRAME_LINES`) follow the new frame.

## Project layout

```
src/00_util.js .. 70_pilot.js   physics, pilot models (loaded by the harness)
src/80_input.js .. 97_sound.js  browser only
html/template.html              layout and CSS
build.py                        concatenates src/*.js into index.html
test/consistency.js             reference scenarios, exit 1 on ERROR
test/tutor.js                   every tutor step passable by an ideal student
test/handling.js                the human control path: keys, mouse, gamepad → input models → SAS → physics
test/qualities.js               validation by class (VAL/CAL/PHY/REG/KNOWN), modes, bandwidths
test/mutation.js                breaks the model on purpose: does a suite notice?
test/scenarios.js               signs and magnitudes in limit manoeuvres, groups A-E
test/lib/linear.js              trim, quasi-static linearisation, eigenvalues, sine dwells
test/lib/patch.js               EC135_PATCH hook used by the mutation test
test/golden.json                golden values for the REG checks
test/loadfull.js                loads every module (browser code included) with DOM stubs
test/browser.py                 headless Chromium smoke test (playwright)
test/uishot.py                  the README screenshots (the world's among them)
test/soundshot.py               the sound rendered offline: WAV files, spectrograms, checks
```

`python3 build.py` after every change to `src/`. The harness reads the
source files directly, so the browser and the tests cannot diverge.

## Licence

Apache-2.0, like Grenzbereich.

## Limits of main and tail rotor (1.7, 1.8)

The turbine lapse k = 1.016 · δ · θ^−1.513 caps every rating; it was
fitted to the published EC135 P2 hover ceilings out of ground effect at
2835 kg (2685 m ISA, 1785 m ISA+20) using the engines' whole load there in
a steady, non-turning hover, and `test/qualities.js` flies
both ceilings for 30 s (no height lost, NR 100 %). An earlier fit was taken in a
hover that was turning: near the ceiling a fast left yaw stalls the
Fenestron in its own inflow and the rotation sustains itself, which is the
unanticipated-yaw trap and has to be excluded from calibration. The fan's
blade stall angle (16°) is set so that it keeps yaw-moment margin at the
hover ceiling; with 14° it stalled at full pedal in calm air.

Pedal turns at 30 °/s near the limit (2910 kg, ISA+20, scenario D1): with
a little margin the rotor-airspeed effect dominates (a yaw in the rotor
direction adds blade airspeed: the left turn climbs, the right sinks, both
mildly); at the limit the left turn is the costly one, the Fenestron's
extra power (55 → 117 kW) droops NR to 98.1 %. A +10 % collective surge
there yaws the nose right at 27 °/s with the pedals still; with the feet
working, 65 % left pedal holds the heading without stalling the fan. A
tail drive failure in the hover spins the aircraft right (134 °/s after 2 s,
less with the collective lowered); at 100 kt the fin holds the nose at about
2° of sideslip, down to about 56 kt: a run-on landing above that speed
(figures from 2.1).

In the developed vortex ring (depth above 0.55) collective beyond the entry
value raises the inflow nearly one for one at 0.75 R, so thrust barely moves
while the induced power grows. Scenario E4, from 1800 fpm vertical at
2500 kg (2.1): collective alone loses 248 m, the sink grows to 3400 fpm and
the aircraft gets out only after 18 s; forward cyclic with collective
(classical) 34 m, Vuichard (right cyclic, left pedal: toward the side the
Fenestron pushes) 31 m. At 2910 kg ISA+20 near the ceiling collective alone
does not get out (293 m lost); classical 31 m, Vuichard 31 m.

What in this is data and what is construct: outside the ring's core the
steady induced velocity follows Leishman's empirical curve (checked at 0.35
and 0.5 vh: within 2 %). The core is Johnson's (NASA TP-2005-213477)
picture: there the heave damping vanishes and a collective pull keeps about
a third of its normal effect (`test/qualities.js` measures 0.33); the
strengths of those terms are set by hand, and the height losses above
inherit them. Until 1.8 the curve carried Leishman's hover factor 1.15 on
top of the blade-element rotor's own losses, which took the heave damping
away at a quarter of vh; the power-settling term remembered the collective
at ring entry, so a held descent settled to a flow that depended on the
path (33 % more power at 0.6 vh after a pull than without one); and the
pull term was one-sided, which turned the thrust fluctuations into a steady
extra inflow. All three are fixed: the curve joins the momentum inflow at
zero descent, the settling term refers to the collective of the last few
seconds, the pull term acts both ways.

Where the ring begins (2.41.0). Until 2.40 the ring's own terms (the thrust
feedback that takes the heave damping, the power settling, the roughness,
the lamp) hung on the blend weight that carries the inflow from momentum
theory to Leishman's curve, and that weight rises from the hover on. So a
vertical descent with the collective held 4 % below the hover's (about
0.3 vh, 650 fpm) ran away by itself to 1450 fpm, and the lamp came on from
about 0.2 vh (500 fpm). That is the cautious end of the textbooks' "a
quarter to a half of vh" without its distinction between the incipient
ring and the developed one. What is measured and modelled: Johnson's VRS
model (NASA TP-2005-213477, table 4) leaves momentum theory at 0.2 vh and
loses the heave damping (the inflow curve's zero slope, his point N) at
0.45 vh; in flight the ring's upper boundary lies at about a third of vh
(Taghizad, ONERA, on a Dauphin: about 4 m/s below 20 km/h; Reeder and
Gustafson, NACA, roughness at 300 fpm and control lost at 500 fpm on a
light helicopter of much lower disc loading); wind tunnels find roughness
from 0.23 vh (Yeates) or 0.62 vh (Drees). Now the steady inflow still
follows Leishman's curve (the power needed in a descent is unchanged), but
the feedback starts at 0.4 vh and the core at 0.45, both full by 0.6–0.8;
the roughness starts at 0.3 vh. The indication starts at 0.2 vh: *VRS %*
from about 0.31 vh, the lamp at about 0.34 vh (some 750 fpm at 2500 kg),
the developed ring (0.65, about 0.4 vh) for the incident and the coach's
call to fly out; below the lamp the coach says *VRS onset*. Near the ground the ring's terms fade with the hub between
three radii and one above the ground, as the wake meets the ground before
it can roll up (the ground effect takes over). Results (2500 kg,
`test/qualities.js`): the collective held 3 and 4 % below the hover gives
steady descents of 0.11 and 0.20 vh with the lamp dark; held 5 % below,
the descent creeps to about 900 fpm and then runs away into the ring; a
descent held at 0.3 vh shows 0.18 (no lamp), at 0.6 vh the developed ring
(0.95); straight down at 0.6 vh to the ground, below 12 ft at most 0.05.
Scenario E4 (1800 fpm vertical, 2500 kg) after the change: collective
alone loses 192 m and gets out after 17 s, classical 24 m, Vuichard 23 m;
at 2910 kg ISA+20 collective alone 307 m and not out in 20 s, classical
and Vuichard 24 m each.

## Rotor sense (1.8)

The EC135's main rotor turns counterclockwise seen from above, as the BO105
and BK117 it descends from and as most US helicopters: Airbus Helicopters
Information Notice IN 3540-I-00 lists the EC135 P2+ among the types "with a
main rotor rotating counterclockwise when seen from above", and the flight
manual quoted in AAIB report AAR 3/2015 describes the double engine failure
as a "yawing motion nose left". Until 1.8 the model turned clockwise, as the
Aérospatiale designs do, and every sign that depends on it was mirrored: the
pedal with power, the low skid in the hover, the yaw at a power loss, the
retreating side, the transverse-flow roll, the Vuichard direction. Neither
the author of the model nor the first reviewer caught it; the author of the
flight-test cards did, writing expectations from sources without seeing the
model.

The rotor code was written for either sense (`H.rotor.s`); 1.8 makes the
Fenestron side, its pedal sense, the fin camber and the pilot aids follow it
too, and `test/qualities.js` checks that the clockwise model, mirrored, is
the exact mirror image of the counterclockwise one. The scenario checks were
mirrored with it.

## Simulated flight test (1.8)

`flighttest/` holds a flight test without a test pilot, split into three
roles that do not see each other's work. `plan.json` is the test plan: 19
manoeuvres from the hover to 140 kt, with conditions and scripted inputs.
`cards.json` holds the author's expectations: 87 of them, written from
sources (Padfield, Johnson, Leishman, Prouty, the FAA handbook, ADS-33, the
EASA type certificate, Airbus notices, the AAIB report on G-SPAO with its
flight-manual extracts, DLR identification of the EC135, NASA BO105 data),
each with a range, a source and a confidence. The cards were frozen before
the flight (`cards.sha256`). `pilot.js` flies the plan and writes
`results/<id>.json` (metrics and 20 Hz time histories). `verdicts.json` holds
the evaluator's judgement, made without access to the model, and
`report.js` builds `report.html`.

First flight (after the rotor-sense correction): 66 PASS, 13 NEAR, 8 FAIL;
11 cards pass, 6 are mixed, 2 fail. Correct in sign and size: the hover trim,
cyclic responses in both axes, the unstable hover oscillation (period
13 s, doubling 5 s), heave and yaw with collective, translational lift, the
power bucket, the 100 kt doublet, speed stability, roll control at low g, the
turn, the 65 kt autorotation and the vortex-ring recoveries. Open, most
severe first: rotor speed keeps falling after the lever is down in a hover
power loss (minimum 68.6 % against 72–90 %); retreating blade stall rolls the
aircraft past 100° of bank (−5 to −35° expected) and starts at 1.2 g (1.4–1.9 g
expected); above 80 kt the trim pedal moves back toward the anti-torque side
and the Fenestron takes more power at 140 kt than in the hover; hover yaw
damping after a pedal release about a third of the identified −0.5 1/s; the
vortex ring's thrust fluctuations 3–4 % against 10–40 %; the Dutch roll 1.9 s
against 2.5–4.5 s. These were the work list of release 1.9.

## Second flight and what changed (1.9)

The cards stayed frozen. Before the second flight:

- **The test pilot's balance.** The autopilot that trims each condition (and
  every reset in the trainer) turned the ball toward the centre so slowly
  that it never got there within its minute, and its pedal integrator
  stopped at 0.4: the high-speed pedal of the first flight was partly that
  limit. It now holds the heading with the bank and balances with the
  pedals as a pilot does: nose on the flight path at 40 kt, ball centred
  from 80 kt, blended. Centring the ball at low speed would take a large
  sideslip, because in balanced flight the fuselage's side force must
  balance the whole tail force, Y_tail ≈ Q/l (torque over tail arm), and the
  fuselage gives only q·6.7 m² per radian: ~25° at 40 kt, ~5.5° at 100 kt.
  Zero sideslip instead needs a bank of Y_tail/W, ~5° at 135 kt, which no
  pilot flies in cruise. The pilot aids use the same blend.
- **Fin and Fenestron.** The fin's camber and incidence, as a zero-sideslip
  lift coefficient, went from 0.30 to 0.90 (stall now on the effective
  angle, at 24°): in balanced cruise the fin takes about two thirds of the
  anti-torque, the Fenestron 36 % at 120 kt (it had nearly all of it, and
  60 kW at 140 kt). The lift slope stays where the DLR Dutch roll put it, so
  only the camber was free. The steady autorotation then needs ~0.7 kN of
  reverse fan thrust against the fin; the right pedal stop went from −10°
  to −25° of fan pitch so that the ball can be centred short of the stop.
  The duct's momentum now includes the axial flow (ram drag), the main
  source of the fan's yaw damping.
- **Inertias.** Rotor polar inertia 2000 kg m² from the Airbus simulation in
  AAIB AAR 3/2015 (double engine failure at 40 kt, full collective: 69–71 %
  at 2 s); yaw inertia 6300 kg m² from the DLR Dutch roll at 60 kt.
- **Dynamic stall** (rotor blades), **vortex-ring roughness** (slower, and no
  longer cancelled by the recirculation feedback), **downwash across the
  fuselage strips**, the frontal drag area re-fitted (1.58 m²), the aids'
  mixing re-measured.

Second flight, new evaluator: 69 PASS, 13 NEAR, 5 FAIL; 14 cards pass, 4 are
mixed, 1 fails. Fixed: F1.6, H1.4, H8a.3, F6.2 (and F7.4 from NEAR). Still
open:

- **H7, hover power loss (red flag).** NR bottoms out at 74 % (inside
  72–90 %), but at 4.15 s, after the descent has passed 3,400 fpm. With the
  lever down the rotor still makes ~40 % of the weight in thrust, so its
  own vh is ~7 m/s, and on Leishman's curve a rotor windmills only beyond
  ~1.8 vh of descent; until then the net flow through the disc is downward
  and the flat-pitch rotor needs torque. The card expects windmilling from
  ~2,000 fpm. Whether the ring forms that fast in a transient (it needs
  seconds to build) is the open question.
- **F7.3, retreating blade stall.** Onset moved from 1.2 to ~1.35 g; the
  roll-off is unchanged (past 90° of bank). The 1 g trim at 140 kt already
  has the retreating tip at ~15°; tip twist relief, the swept tip and
  blade torsion are not modelled.
- **H4.2 / H2.5, hover yaw.** The decay after a pedal release has a time
  constant of ~4.9 s against 1.4–3 s. The linearised Nr is −0.43 1/s, inside
  the identified range; in the time history the governed rotor adds its
  polar inertia to the yaw axis and the governor's torque lags.
- **F9.4, sideslip in balanced flight**: ~6° at 100 kt against the author's
  estimate of ≤ 3° (medium confidence). In the model it follows from the
  balance above; ≤ 3° would need about twice the fuselage side-force
  derivative. No flight data was found to settle it.

## Third flight and what changed (2.1)

The cards stayed frozen. Before the third flight:

- **Fuselage side force by the crossflow principle.** Until 2.0 each strip
  of cabin and tail boom took the whole airspeed into its crossflow, which
  made the fuselage a lifting surface: weathercock-stable (+0.06 m³/°) with
  a yaw damping of −0.25 1/s at 90 kt. Kampa et al. 1997, Fig. 18 break the
  EC135's directional derivatives down by component (Eurocopter's model,
  checked in flight): the fuselage −0.26 m³/° (destabilising) and about no
  yaw damping, fin and Fenestron +0.51 m³/° and −1.35 1/s, the whole
  aircraft +0.25 m³/° and a dihedral of −0.30 m³/°. Now each strip feels
  only the flow across the body (its own sideways velocity, the yaw rate
  times its arm, and under the disc the downwash), the cabin adds a
  low-aspect-ratio side force near the CG (q·6.7 m² per radian, |u|·v),
  and the destabilising Munk moment volume is set to Kampa's fuselage value
  (**CAL**). The rest then matches without fitting (**VAL**): fin and
  Fenestron +0.58 m³/° and −1.09 1/s, total +0.33 and −0.28 m³/°. The
  vertical force follows the same principle plus the cabin's lift, so at
  140 kt the fuselage no longer presses the rotor down with 1.6 kN.
- **Yaw inertia** 4900 kg m², chosen again with the DLR Dutch roll at 60 kt
  (1.61 rad/s against 1.80–1.86, inside the band; its damping, 0.23 against
  0.24–0.28, is not fitted). The 1.9 value, 6300 kg m², had been fitted to
  a fuselage that damped yaw by itself.
- **Fin**: camber 0.83, set with IN 3540 to zero Fenestron thrust in
  ball-centred cruise at 120 kt; centre of pressure 1.45 m above the CG,
  for Kampa's fin-and-Fenestron dihedral (−0.12 m³/°).
- **Fenestron.** Reverse thrust now comes from the fan's own disc: the
  shroud adds nothing in reverse, so the fan works as an open fan of its
  disc area. Until 2.0 the relation took a quarter of the disc; in cruise,
  where the fan runs near zero thrust, its induced flow then cancelled most
  of a sideslip's effect and the fan's weathercock and damping came out at
  ~40 %. The duct's augmentation fades with the crossflow relative to the
  fan's through-flow, four times faster for the flight speed across the
  duct than for the rotor downwash, which only grazes the upper lip. With the corrected relation the 1.9 right stop
  (−25°) gave 2.1 kN of reverse thrust in the hover and left the steady
  autorotation at mid-pedal; set again with IN 3540, the stop is −11°:
  autorotation at 65 kt needs 0.89 of right pedal and −620 N.
- **Blade torsion under stall.** A stalled section's centre of pressure
  moves aft (here 0.20 of the chord times its separated share of the
  normal force); the moment twists the blade nose down through the
  torsional stiffness of blade and control path (9 kNm/rad at 100 % NR,
  first torsion mode ~4.4/rev, both estimates), with a 6 ms lag. In the
  140 kt trim the blades twist 0.5°; in the stalled pull-up 2°, enough to
  unload the retreating tip: the roll-off at 3 s fell from −112° to −56°
  and the aircraft rolls back.
- **Drive train.** Gear mesh losses of 2.5 % of the torque passed, 4 kW of
  gearbox accessories (9 kW before; the generators sit on the engines and
  stop loading the rotor when both engines quit), the FADEC's load
  feed-forward through a 0.15 s filter (instant before: a collective step
  drooped NR by only 0.27 %, against 0.3–3 % expected). The hover power at
  the engines rose from 436 to 442 kW; turbine lapse and drag area fitted
  again.
- **Test pilot.** Heading changes summed along the record; until 1.9 they
  were taken modulo 360°.

Third flight, new evaluator: **74 PASS, 8 NEAR, 5 FAIL; 14 cards pass, 4
are mixed, 1 fails** (second flight 69 / 13 / 5). Passing now: the Dutch
roll at 100 kt (2.55 s, ζ 0.32; F4.3) with its roll coupling (F4.4) and
the pedal doublet (F4.1), the sideslip in the roll pulse (F3.4), the
rotor-speed droop of a collective step (H5.4), the power curve (F1.2).
From FAIL to NEAR: the stall roll-off (F7.3, ~1.7 times the expected
bank) and the ball-centred sideslip (F9.4, 3.55° against ≤ 3°). Two
expectations went from PASS to NEAR on the same or nearly the same data
(H3.1, F6.2) and one from NEAR to FAIL (F1.5, +4.0° against +3.8°):
evaluators differ at the margins. Still FAIL, with the developer's reading (also in the report):

- **H7.3, rotor speed after a power loss in the hover (red flag).** The
  minimum, 74 %, is inside the band but comes at 4 s and 3,300 fpm. With
  the lever down the rotor windmills only beyond ~1.8–1.9 vh of the thrust
  it carries (Leishman's curve); in addition the cabin spins left at
  ~150 °/s, which lowers the rotor speed relative to the cabin (the gauge)
  by ~6 %. A steady vertical autorotation needs ~4,000 fpm in the model.
- **H4.2 and H2.5, hover yaw.** The model's N_r is −0.56 1/s against about
  −0.5 identified by DLR. The decay after a pedal release is not first
  order: part of the damping is quadratic (the boom's crossflow drag), and
  the sideways drift the step leaves turns the nose into the wind (with
  the drift held at zero, 19.6 instead of 25.1 °/s at 6 s). The yaw from a
  lateral drift (H2.5, 8.9 °/s at ~2 m/s) is what hover derivatives of the
  BO 105's size give (Heffley 1979, 10 kt: N_v 0.047, N_r −0.47 → ~12 °/s
  at 2 m/s).
- **F1.5, collective at 135 kt**, 4.0° above the hover value against
  −1.5…+2.5°: the hover power is at the bottom of the author's band (442 kW)
  while the cruise power is calibrated; for the BO 105 the trim collective
  at 135 kt is ~3.4° above the hover value.
- **F3.3**, a +1.2 °/s yaw for 0.4 s at the start of a roll pulse at
  100 kt where a small nose-left yaw was expected (low confidence); the
  sign depends on the roll–yaw product of inertia and the rotor's torque
  change in a roll, neither published for the type.

Not covered by a card, flagged by the evaluator: with the controls fixed,
a +5 m/s speed disturbance at 80 kt rolls the aircraft 20° left within
10 s (1.9: 14°), and a double engine failure at 100 kt with the controls
fixed for a second rolls it 35° (1.9: 12°). Both follow from the larger
sideslip the new yaw axis allows (the yaw rate at the failure is 28 °/s,
inside the card's 10–50 °/s) acting through the dihedral effect that now
matches Kampa; 2.2 traces them to the cambered fin's N_u (below).

## Fourth flight and the end of this iteration (2.2)

The fourth flight changes no flight physics. It closes the iteration that
began with the first flight test (1.8): the test pilot now flies three
cards the way the plan says, and every item still open gets a final
reading from measurements on the model rather than a guess.

Test pilot, as the plan says:

- **H8a/H8b**: the recovery starts at the plan's 1,800 fpm of vertical
  descent (until 2.1 at ~1,530 fpm, the first of 1,750 fpm or a ring depth
  of 0.8). In H8b the attitude pilot pitches 10° nose down from the entry
  attitude (until 2.1 to −10°, ~13° below it). The thrust fluctuation is
  also recorded detrended (thrust minus its 4-s running mean): 15 % peak
  to peak in H8a, against 48 % for the raw extremes, which include the
  collective step and the deepening descent.
- **F6**: the collective stays full down after the failure (until 2.1 the
  autopilot's autorotation mode raised it slightly to hold NR near
  100 %). The steady autorotation at 65 kt then turns at 110.8 % with
  2,210 fpm: inside the card's 95–112 % and 1,400–2,300 fpm, above the
  106 % power-off limit a pilot would hold with the collective.
- **H6**: a doubling time from the growth of successive extrema (4.8 s)
  replaces as the headline the time at which an extremum first reached
  twice the first one (14.2 s), which read like a doubling time.

Final readings of the items left open after the third flight:

- **H4.2, hover yaw decay after a pedal release.** The yaw moment budget
  of the recording: at the release the Fenestron returns to its trim
  thrust plus its damping, but the rotor speed dips to 99.4 % as the
  cabin's yaw slows, and the governor's extra torque (+0.7 kNm at the
  mast) reacts on the cabin in the sense it was turning. With the rotor
  speed governed, the rotor's polar inertia (2000 kg m², fitted to the
  AAIB's Airbus simulation) joins the yaw axis for a few seconds. The
  aerodynamic yaw damping, −0.56 1/s, matches the DLR identification
  (about −0.5), whose model carries the rotor speed as a state of its own.
  A fifth of the rate left at 6 s is the drift (held at zero: 19.6 instead
  of 25.1 °/s). Kept: it is physics, and no EC135 hover yaw record was found
  to say the coupling is weaker.
- **H2.5, yaw from a sideways drift.** The budget of the recording: the
  sideways flow into the Fenestron at up to 2.4 m/s of drift lowers its
  thrust by 4 %, the rotor's torque wins by 0.25 kNm, and the nose follows
  the drift; with the drift held at zero the pulse yaws the aircraft not
  at all. The hover N_v (0.016 1/(m·s) linearised, ~0.023 at 2 m/s) is a
  third to a half of the BO 105's near the hover (Heffley 1979, 10 kt:
  0.047), so the effect is not overstated. Kept.
- **H7.3, rotor speed after a power loss in the hover.** Power budget of
  the recording: after the lever is down at 2 s the flat-pitch rotor still
  needs 20–28 kW until ~3.5 s, and the Fenestron, its pedal fixed by the
  card, takes another 16 kW; NR falls ~2 %/s until the rotor starts to
  drive itself at ~3.8 s and 3,300 fpm, where the empirical descent curve
  puts windmilling (beyond ~1.8–1.9 vh of the thrust carried). The cabin's
  left spin (~150 °/s) lowers the gauge reading by ~6 %. Kept: it is the
  card's fixed pedal and the measured descent curve.
- **F1.5, collective at 135 kt** (+4.0° above the hover value). The
  cruise power is calibrated; the hover power (442 kW) sits at the bottom
  of the author's band; the BO 105 needs ~3.4° more at 135 kt than in the
  hover. Kept.
- **F3.3, first yaw in a roll pulse at 100 kt.** The product of inertia
  (650 kg m², an estimate) turns the roll acceleration into a nose-right
  yaw acceleration for the first 0.4 s; the aerodynamic N_p at 100 kt is
  adverse (−0.79 1/s) and takes over when the roll rate steadies. Neither
  is published for the type. Kept.
- **F5 and F6, the large rolls with the controls fixed** (not on a card,
  flagged in the third flight). The spiral mode is stable at 60–100 kt
  (time constant ~11 s). The roll comes from N_u: at speed the cambered fin
  carries the anti-torque, and its moment grows with the dynamic pressure
  while the rotor's torque hardly changes near the bucket, so a speed
  increase yaws the nose left (N_u −0.065 to −0.075 rad/s² per m/s at
  60–100 kt). With the controls fixed the sideslip that follows rolls the
  aircraft through the dihedral effect, which matches Kampa's. After the
  double engine failure at 100 kt the yaw rate (28 °/s) and the sideslip
  (+21°) are inside the F6 card's bands; the 35° roll follows from them.
  Kept.
- **Retreating blade stall onset (KNOWN, 1.23 g against ~1.7 g).** Part of
  the gap is a definition: at 140 kt and 2910 kg the rotor carries 11 %
  more than the weight in level flight (the stabiliser holds the hub's
  10 kNm nose-down moment with 2.1 kN of downforce, the fuselage adds
  0.7 kN), so the thrust coefficient at 1 g is C_T/σ 0.103, and the model
  stalls at about 0.127, 80 % of the published limit. The rest is the
  retreating tip at 16° in the 1 g trim (no radial inflow variation, no
  tip relief). Changing it would move every calibration; it is left for a
  next iteration with the pitch bandwidth. (2.3 found that the comparison
  itself was wrong: see the next section.)

## The two open physics items (2.3)

**Retreating blade stall: now a validation, not a deviation.** Kampa's
Fig. 22 is a limit: the highest blade loading the EC135 reached against
the advance ratio (C_T/σ from load factor times weight: 0.20 at μ 0.2-0.23,
0.18 at 0.30, 0.155 at 0.36, 0.12 at 0.40, with flight points along it).
Until 2.2 the suite compared it with the load factor at which 10 % of the
model's disc first stalls (1.2-1.3 g), but local stall begins well below
the limit load, on the model as on the aircraft. The suite now flies an
abrupt pull-up from 140 kt at 2910 kg (aft cyclic 25 % of the travel in
0.5 s, wings held level with the lateral cyclic) and compares the peak
blade loading with the limit at the advance ratio where the peak occurs
(the aircraft slows as it pulls up): C_T/σ 0.175 at μ 0.311 against 0.176,
ratio 0.992, at 1.87 g. Nothing in the model was fitted to the figure (the
airfoils' stall comes from their published polars), so the row is VAL
(band ±10 %). A slower pull (3 s ramp, 35 %) peaks at 0.208 at μ 0.17
against 0.200 (+4 %). The onset (1.29 g) stays as a golden value.

**Pitch bandwidth (2.32): a part closed by physics.** Two textbook effects the model lacked, neither fitted: the
stabiliser takes 0.85 of the free stream's dynamic pressure (in the wake of the cabin, the cowlings and the hub), and above
25-45 kt the rotor wake's downwash at it follows the thrust, `H.fus.stab.kw` 0.5 of the far wake's 2·Δvi with Δvi = vi·(T−W)/T,
lagged by the time the air takes from the disc to the tail (|x|/V, 0.13 s at 75 kt). Half, because in cruise the stabiliser lies
1.8 m under the rear of the disc, at the wake's lower edge (a downwash gradient of about 0.25; the full wake would be 0.49).
Measured at 75 kt: the pitch bandwidth 2.85 → 2.55 rad/s (kw 1 alone would give 2.50), the phase delay 93 → 95 ms, M_w
−0.063 → −0.030 and at 100 kt −0.090 → −0.050; DLR's identified M_w of the type is slightly positive from about 50 kt on
(Seher-Weiss, ACT/FHS System Identification Including Rotor and Engine Dynamics, JAHS 2019, Fig. 13). The trims move by less
than 0.3° and 0.02 of stick from 40 to 130 kt. The rest of the gap stays KNOWN (bound 3.3 rad/s).

**Pitch bandwidth: still open, but traced (2.3).** First the measurement: the
sweeps now keep the collective at its trim value, as in a flight-test
sweep; until 2.2 the autopilot held the height with it during the pitch
sweeps, which added up to 50° of phase lead below 1.5 rad/s (the roll
result does not change). Measured that way: 3.01 rad/s and 70 ms against
1.84 rad/s and 92 ms (2.2's method: 2.94 rad/s, 67 ms).

The bandwidth comes from the short-period mode. Linearised at 75 kt:
M_w −0.063 rad/(m·s) (the stabiliser −0.10, rotor and fuselage +0.037),
M_q −3.0 1/s, Z_w −0.75 1/s, short period 2.15 rad/s at ζ 0.87; the pitch
attitude response has the Z_w zero near 0.75 rad/s, so between 1 and
3 rad/s it lags less than a rate system would. What it would take to
reach 1.84 rad/s, measured on the model:

| change | pitch bandwidth | phase delay |
|---|---|---|
| none (2.3) | 3.01 rad/s | 70 ms |
| rotor wake on the stabiliser through cruise, its downwash 1.3 or 1.8 times the induced velocity and following the thrust | 2.85 / 2.79 | 68 ms |
| stabiliser lift halved | 2.38 | 74 ms |
| no stabiliser | unstable below 0.5 rad/s | |

So only taking most of the stabiliser's angle-of-attack effectiveness
away would get there, and Kampa et al. write the opposite: the stabiliser
(inverted GA(W)-1 with Gurney flaps and end plates) was sized together with
the fuselage and the rotor for good to acceptable values of M_α and M_q.
The published figures point elsewhere: an equivalent time delay of 125 ms
in pitch (the paper's Table 4) where the model's phase delay is 70 ms, so
the model lacks delay in pitch that it does not lack in roll (where the
servo lag was fitted to the phase delay). Candidates without a source are
the longitudinal inflow's lag behind a pitch rate, the time the rotor wake
takes to reach the tail, and the pitch inertia (an estimate). DLR has
identified the type's derivatives against speed (Seher-Weiss, JAHS 2019,
Fig. 13) but publishes them only as plots. Fitting a pitch lag or the
stabiliser to the bandwidth without such a source would make a CAL row out
of a guess, so the row stays KNOWN (bound 3.3 rad/s). (2.16: the phase delay
is now fitted with a 25 ms equivalent delay, on the strength of DLR's
identified lead-lag dynamics in pitch; the bandwidth row stays KNOWN.)

## Validation (1.8)

Release 1.8 came out of an independent review: a reviewer who had
not written the model read the code against textbooks (Padfield, Johnson,
Leishman), the EASA type certificate and the 1997 ERF paper, ran its own
experiments and reported. It found three defects in the rotor (lift along
the shaft instead of the blade normal; the inflow roll gradient with the
wrong sign, which halved the pitch damping; the tip-loss factor that never
acted because the outer element sat inside it), one in the yaw axis (the
airframe reacted the whole engine torque, including what drives the
Fenestron), engine ratings that did not follow the type certificate, and a
test suite that mostly checked ranges the model had been tuned into. All
are fixed. While re-testing, five more turned up: the vortex-ring inflow
curve above, the fin and stabiliser taking the dynamic pressure of flow
along their span (in a steep vertical descent the fin's camber yawed the
aircraft at 7 °/s), fuselage moments that stayed on in pure crossflow, a
FADEC loop at ζ ≈ 0.1, and training-aid mixing that a vortex-ring point in
its regression had skewed by 45 %.

The new suite `test/qualities.js` labels every check:

| Tag | Meaning | Examples |
|---|---|---|
| VAL | published figure, not tuned to | climb at MTOW: published ~1500 fpm without a power setting; the model gives 1560 at MCP and 1870 at take-off power (weak) |
| CAL | published figure a parameter was fitted to | hover ceilings, flown (turbine lapse); 137 kt at MCP (drag area); roll bandwidth 3.69 rad/s and phase delay 58 ms (servo lag; Ixx from the same paper); since 1.9: Fenestron share of the anti-torque in cruise and the autorotation pedal (fin camber, Airbus IN 3540), NR after a double engine failure at 40 kt (rotor inertia, AAIB AAR 3/2015), vortex-ring roughness (its amplitude) |
| PHY | physics or internal consistency | thrust follows the tip-path plane (1.10); inflow gradients on the lifting side; roll and pitch damping of the isolated rotor symmetric (0.996); Xu < 0, Mu > 0, Lv < 0, Nv > 0; hover power ∝ mass^1.28; autorotation energy balance 1.04; steady descents on the empirical vortex-ring curve and path-independent; collective weak in the ring; aids' mixing within 4 % of the physics |
| RULE | published limit, implemented as written | rating ratios equal the certificate's at sea level and at 3000 m ISA+20; the OEI time-limit clocks fire on time; NR limits |
| REG | golden value | derivatives, modes, bandwidths (`test/golden.json`) |
| KNOWN | open deviation | pitch bandwidth 3.01 against 1.84 rad/s, phase delay 70 against 92 ms (until 2.2 also the retreating-blade stall onset, 1.3 against ~1.7 g, which compared two different things; now a VAL row on the peak blade loading) |

The re-check of the fixes by the same reviewer moved rows from VAL to CAL
and RULE: the roll phase delay had been labelled VAL although the servo lag
was chosen to match it, the climb comparison had silently assumed maximum
continuous power, and two "validations" compared a typed-in constant with
itself. It also found the ceilings missed when flown (the engines carry
14 kW of accessories and friction that the fit had left out), the OEI
ratings 20 % off the certificate's ratios (separate turbine estimates set
them), and the vortex-ring steady state depending on the path. All of that
is fixed. What remains open is listed under the KNOWN rows and in the
README's limitations: very little of the model is independently validated,
because the published data for the type is thin and most of it went into
calibration.

The pitch deviation is left open on purpose: the obvious knobs (pitch
inertia, servo lag) would move the roll axis or need a value without a
source. Candidates are the fuselage pitch damping, the stabiliser in the
rotor wake at 75 kt, and the pitch inertia (an estimate).

`test/mutation.js` asks the reverse question: does the suite notice a wrong
model? It breaks the model 33 ways (each of the defects above put back, the
rotor turning the wrong way, an inertia doubled, the hub stiffness halved,
δ3, lift slope, drag, tip loss, stabiliser, fin, ground effect, power
settling, governor gains, the lapse's temperature term, a TCDS limit, the
aids' mixing, and what 1.9 and 2.1 changed put back) and runs `qualities
--fast` and `consistency` against each (scenario group E as well for the
vortex-ring mutant). A catch counts as "physics" when a VAL, CAL, PHY, RULE,
consistency or scenario row fails, and as "golden only" when only REG rows
did: a golden value notices a change, not an error.

Result for the 2.1 model and tests (`node test/mutation.js`, 33 mutants; the
seven new ones put back what 2.1 changed):

| # | Mutant | Caught by |
|---|---|---|
| 1 | inflow roll gradient sign reverted (1.7 defect) | PHY inflow gradient on the lifting side |
| 2 | blade lift along the shaft (1.7 defect) | PHY thrust follows the tip-path plane; consistency |
| 3 | pitch inertia doubled | PHY roll/pitch damping ratio |
| 4 | roll inertia doubled | PHY roll/pitch damping ratio |
| 5 | yaw inertia doubled | CAL Dutch roll at 60 kt; consistency |
| 6 | hub stiffness halved (offset 4.35 % with its own flap frequency) | VAL total dihedral against Kampa (golden only until 2.0) |
| 7 | flap/pitch coupling removed | golden only (rotor damping) |
| 8 | vortex-ring power settling removed | PHY collective in the ring; scenario E |
| 9 | Fenestron blade stall at 10° | CAL hover ceiling held; consistency |
| 10 | fuselage drag area +30 % | CAL 137 kt; consistency |
| 11 | turbine lapse without its temperature term | CAL hover ceiling ISA+20 |
| 12 | tip loss off | golden only: the effect (about 2 % of hover power) sits inside the calibration tolerances |
| 13 | yaw reaction from the whole engine torque (1.7 defect) | CAL hover ceiling held; consistency |
| 14 | rotor speed ignores yaw acceleration | PHY angular momentum about the shaft |
| 15 | horizontal stabiliser removed | VAL pull-up peak blade loading against Kampa (since 2.3; golden only before) |
| 16 | vertical fin removed | PHY weathercock N_v > 0; consistency |
| 17 | blade lift slope −20 % | CAL hover ceiling; consistency |
| 18 | training-aid mixing out of step | PHY aids vs physics |
| 19 | rotor turning clockwise again | RULE rotor sense; consistency |
| 20 | power-off rotor speed limit 110 % | RULE NR limits |
| 21 | governor gains / 5 | consistency (NR settling) |
| 22 | ground effect removed | consistency (power in ground effect) |
| 23 | fin camber back to 0.30 | CAL Dutch roll at 60 kt; consistency |
| 24 | dynamic stall off | golden only since 2.3 (pull-up peak blade loading, −3 %; missed before) |
| 25 | vortex-ring roughness cancelled by its feedback again (1.8 defect) | CAL roughness 10–40 % |
| 26 | rotor polar inertia back to 1350 kg m² | CAL NR after a double engine failure at 40 kt |
| 27 | fuselage crossflow with the whole airspeed again (2.0 strips) | CAL fuselage weathercock (Kampa) |
| 28 | fuselage yaw moment volume back to 2.0 | CAL fuselage weathercock (Kampa) |
| 29 | Fenestron reverse thrust on a quarter of the disc again (2.0) | CAL autorotation pedal near the right stop |
| 30 | blade torsion off | PHY elastic twist of the stalled blades; VAL pull-up peak blade loading (+11 %) |
| 31 | gear mesh losses off | CAL hover ceiling ISA |
| 32 | fin at the height of the CG again (2.0) | CAL fin + Fenestron dihedral (Kampa; the check was added after this run found the mutant golden only) |
| 33 | Fenestron right stop back to −25° (1.9) | CAL autorotation pedal near the right stop |

32 of 33 caught, 29 of them by a physics, calibration, rule or scenario
check, three only by golden values (which notice a change but cannot say it
is wrong), one missed. 2.3 re-ran the five mutants the new stall rows touch
(12, 15, 17, 24, 30): all five are caught now, #15 by a validation instead
of a golden value and #24 by the pull-up's golden value, so the run stands
at 33 of 33 caught, 30 by a physics, calibration, rule or scenario check. Several of the new catches are calibration rows: they
say the parameter moved away from the source it was fitted to, which is what
they can say. The fast suites need about eight minutes per mutant on two
cores; the full run with the frequency sweeps is left to the weekly CI job.


