# Realism audit

Started with 2.23.0. The scripted suites check what someone thought of in advance, mostly with the attitude hold on and
with ideal inputs, and judge end values. The faults pilots met sat elsewhere: where the model switches or decides
something by itself (speed thresholds, trim logic, input processing, automation that does not exist on the type), in
combinations nobody scripted, and as short steps an end value does not show. This file is the inventory of those
places for the **Realistic** level (SAS on, no attitude hold: the EC135's basic SAS), and how each is handled.

How the hunt works, so it keeps working:

- `test/realism.js` (with `test/lib/campaign.js`) flies random flights the way a person flies, from 2.24.0 in every
  level with every device (gamepad thumbs and triggers through the whole device chain, the trim pressed with the stick
  held, pedals held through speed changes, wind) with guards every frame: **G1** the controls are the pilot's (datum + stick share + the SAS damper, nothing else), **G2** the
  datum moves only when the pilot trims, **G3** no step in the angular acceleration while the controls move smoothly
  (a model switching regime without a blend, a solver chattering), **G4** finite numbers and rotor speed. Every
  finding becomes a regression (R1 to R8) before it is fixed. `--long` flies 20 flights of 2 minutes, `--seed N`
  replays one flight with every finding printed.
- The flight log records the pilot's inputs and the laws' state (from 2.23.0), and `test/loganalyze.js <log>` lists
  control steps the pilot did not make, law changes, trim actions and reversing rotations with who caused them.
- The flight-test cards (`flighttest/`) remain the check of the physics against published data; they fly with the
  autopilot and so never saw the pilot laws, which is what this audit adds.

## Inventory, Realistic

| # | Where | What it did | On the real EC135? | Status |
|---|---|---|---|---|
| 1 | `sasApply` yaw | Above 45 kt (back below 35) the yaw law turned from a yaw-rate command into turn coordination; a pedal was then 8° of sideslip by its sign only. Slowing through 35 kt a held pedal became up to 25 °/s of yaw at once, and the law kicked a third of the pedal in 30 ms to stop a turn (a pilot's log, 2.22.1) | No: the pedals move the Fenestron directly at every speed; the basic SAS damps the yaw rate | **2.23.0**: direct pedals + yaw damper in Realistic; the assisted levels switch bumplessly and the sideslip follows the pedal |
| 2 | `sasApply` yaw | Collective-to-pedal anticipation (`H.mix.ped`, `pedQ`) | No mixing unit is described; the pilot's feet do it | **2.23.0**: not in Realistic |
| 3 | `sasApply` yaw | Engine failure: the pedal followed the torque loss by itself | No | **2.23.0**: not in Realistic |
| 4 | `sasApply` yaw | Rate loop with an integrator (the pedal trim following the yaw-rate error): a heading hold in effect | No (an AFCS function) | **2.23.0**: not in Realistic |
| 5 | `inputStep` | Gamepad pedals and the A/D keys as a yaw-rate demand | No | **2.23.0**: pedal positions in Realistic |
| 6 | `trimLearn` | The pedal trim crept to the integrator when calm | No | **2.23.0**: not in Realistic |
| 7 | `sasApply` yaw | A pedal let go while turning: the law changed and the pedal jumped (1.0 per rad/s of yaw) | — | **2.23.0**: gone in Realistic; bumpless in the assisted levels |
| 8 | `sasApply` | The rate damper had unlimited authority | No: a damper with limited authority | **2.23.0**: ±15 % of half travel (an estimate; the type's figure is not published) |
| 9 | `trimLearn` | The cyclic trim crept to a stale integrator value | No | 2.22.1 |
| 10 | `trimSet` | Trim with a spring stick held counted the deflection twice; the damper's share went into the trim | Force trim holds the stick where it is | 2.22.1 (cyclic), **2.23.0** (pedals too) |
| 11 | `trimBeep` | The four-way switch did nothing without the attitude hold | Moves the trim datum | 2.22.1 |
| 12 | `padSample` | The cross dead zone swallowed small corrections in both axes | — (device) | 2.22.1 |
| 13 | `padPedOut` | Triggers covered half the pedal around the datum: with the datum trimmed right, full left trigger stayed right of centre and a right spin could not be stopped (campaign) | A foot reaches the stop | **2.23.0**: the last of the device travel runs to the stop |
| 14 | `fenStep` | Flow against the fan (fast yaw against its thrust): the momentum inversion took the climb root and the fan thrust chattered 0 to 150 N at 22 Hz (campaign, G3) | — (model) | **2.23.0**: beyond an opposing flow of the hover induced flow, the vortex-ring curve and the windmill root as for the main rotor (a first version from zero cost the shroud 10 % of its thrust at small sideslips and the climb at Vy slid into 46° of sideslip: `test/consistency.js` caught it) |

### Found by the campaign over every level and device (2.24.0)

From 2.24.0 the campaign flies every level (Realistic, the assisted levels with each cyclic law and without the
heading hold, the hover assist, no SAS) with every device (gamepad, joystick with twist and throttle, mouse with the
keys, the keys alone), from the ground and in the air, in weather, and reads each flight's log the way a pilot's
log is read (`test/loganalyze.js`). A daily CI job flies a fresh random sample and keeps the logs of the flights
with findings.

| # | Where | What it did | Status |
|---|---|---|---|
| 15 | `sasApply` | The yaw law followed the cyclic's law of the moment, which on the skids is the damper in every level: the assisted levels flew direct pedals on the ground and changed at the lift-off, the pedal jumping 0.17 | **2.24.0**: the level decides |
| 16 | `sasApply` | Lift-off (and any change to the attitude law) with the stick held: the stick's offset came on top of the output taken over, 0.24 of cyclic in one frame | **2.24.0**: the reference takes the offset |
| 17 | `sasApply` | Light on the skids the integrator was clamped to the datum ± 0.12 in one frame, a step of up to 0.19 | **2.24.0**: not pulled in at once |
| 18 | `sasApply` | Back to the damper at touchdown: the cyclic jumped from the integrator's value to the datum's | **2.24.0**: the datum takes it |
| 19 | `sasApply` | The forward-flight heading hold (bank toward the heading) fell away in one frame when the stick moved past 5 %: up to 5° of bank command, 0.19 of cyclic | **2.24.0**: the bank stays in the reference |
| 20 | `sasApply` | The 2.23.0 bumpless yaw transfer carried the pilot's own pedal over too: a pedal let go at the stop stayed there for a frame, then jumped 1.16 (the integrator's limit) | **2.24.0**: only the law's share carries over, washing out in a second |
| 21 | `sasApply` | The pedal held by the hand law began at 0.04 with a step of 0.04 | **2.24.0**: from the edge |
| 23 | `sasApply` | The hover heading hold let go at a touch of the pedal and dropped its command in one frame (3 times the heading error in pedal: 0.18 for 3°); a capture took up to 0.05 | **2.24.0**: the hold's rate becomes the rate command; a capture continues the command |
| 24 | `afcsHandback`, `trimSet` | The collective datum moved (V/S handing the lever back, a trim): the roll mix and the pedal anticipation referred to it jumped, 0.04 of cyclic and 0.18 of pedal | **2.24.0**: the bank reference and the pedal integrator take the difference |
| 25 | `sasApply` | Leaving the rate command (slowing through 35 kt) with the stick held: the commanded rates' share of the output fell away, 0.12 of cyclic | **2.24.0**: the integrators take it |
| 26 | `sasApply` | The forward yaw law fed the raw lateral acceleration to the pedal: in a fast roll 0.06 of pedal a frame | **2.24.0**: filtered as an accelerometer's signal (0.1 s) |
| 27 | `afcsHandback` | An autopilot mode let go while the aircraft pitched or rolled: the integrator took the output with the rate terms in it, which then acted again, 0.15 of cyclic at 10 °/s | **2.24.0**: the integrators take it less the rate terms |
| 28 | `sasApply` | The hover assist changed law at exactly 40 kt (both ways, every few frames near it), and taking over clamped its integrators to ±0.5 in one frame: 0.45 of cyclic | **2.24.0**: a band of 35 to 40 kt; not clamped at once |
| 29 | `afcsHandback` | A mode let go with the stick already held: the stick's offset came on top, 0.17 of cyclic | **2.24.0**: into the reference, as at a change of law |
| 30 | `sasApply` | (2.25.0) The hover assist entered at 52° of bank (35 kt, its band) pulled the bank to its 17° limit with the whole cyclic in one frame | **2.25.0**: entered only within its command range |
| 31 | `afcsHandback`, `sasApply` | (2.25.0) HDG let go at 49 kt: the pedal integrator took the hover law's terms, the forward law has others: 0.16 of pedal | **2.25.0**: whichever law takes the pedal starts from it |
| 32 | `trimSet`, `intLight` | (2.25.0) A trim in a 90 °/s roll left the integrator at 1.04; the next frame clamped it (0.04) | **2.25.0**: not pulled in at once |
| 33 | `afcsHandback` | (2.25.0) A mode let go under the rate command with the stick held: its rate came on top (0.044) | **2.25.0**: the stick folds back with the hand |
| 34 | `sasApply` | (2.25.1) The collective handed back far from its datum: the pedal anticipation's difference went to the integrator, whose limit cut it (0.07) | **2.25.1**: the rest washes out |
| 35 | `sasApply` | (2.25.1) The hover assist entered in a 71 °/s roll with the stick at the stop (0.06) | **2.25.1**: not above 30 °/s |
| 36 | `sasApply` | (2.25.1) Skids bouncing at a touchdown reset the integrators to the datum every other frame: the pedal chattered 0.5 a frame | **2.25.1**: eased, 1 a second |
| 37 | `afcsHandback` | (2.25.1) A mode gave a channel back from that frame's own augmentation value instead of what it had put out: HDG giving the bank back below 35 kt, 0.62 of cyclic | **2.25.1**: from the mode's last output |
| 38 | `afcsApply` | (2.25.1) The modes change their laws at 35 / 45 kt; a channel they keep stepped (HDG's pedal, 0.05) | **2.25.1**: the new law starts from the old output |
| 41 | `inputStep` (pedals) | (2.26.2, reported) Realistic with digital triggers: the pedal that stays moved at the full rate whatever the press, and the yaw answered the integral of the button: every correction overshot, not flyable | **2.26.2**: buttons push the pedal while pressed and let it come back (a foot); analog triggers keep the pedal that stays; chosen by the device (R29) |
| 39 | `afcsApply` | (2.26.1) V/S let go of the collective at 100 kt with HDG on: the pedal's torque anticipation, which acts only while the pilot has the lever, came in at once (0.042) | **2.26.1**: from where it was, washing out in a second |
| 40 | `rotorStep` (physics) | (2.26.1) The droop stop caught a blade dead at −6° at any rotor speed, in 60–80 °/s rolls and pitches: the thrust stepped 5–7 kN in a frame | **2.26.1**: a bearingless rotor has no stop that acts in flight; the stop holds the slow rotor's blades only (fading out between 40 and 60 % NR), elastic (R28) |
| 22 | `engStep` | The governor's integrator ran down to its stop while the command sat at idle (collective down, rotor fast); pulling again left NR 3 % low for seconds with 560 kW in hand | **2.24.0**: anti-windup at idle too |

Looked at (2.25.2): the attitude hold let the pitch lag its command by up to 11° for seconds (seed 990223) with the
collective dumped to 7 % in a 2,000 ft/min descent: with little rotor thrust the cyclic has little control power, and the
hold's proportional share (2 per radian) gives a third of the cyclic for 10°, the integrator the rest over seconds. That
is what the aircraft does with the lever down. Still open, a holding quality of the assisted levels, not a step: with the
collective at 30 % in a 2,000 ft/min descent at 85 kt (seed 247) the hold let the pitch sit 6° below its command for
seconds, its integrator (0.5 per radian-second) slow to take the nose-down moment. **2.26.0**: the integrators run at 1.0 (was 0.5):
held within a degree there; a 3 s stick step swings back 0.6° instead of 0.3° in cruise, 1.1° instead of 0.8° in the
hover, and every handling suite passes. The GH guard judges the hold with the collective above 40 %.

Found in the campaign itself (2.26.1): G3 had not run since 2.24.0 (a `//` comment swallowed the line that measured the
angular acceleration), so the physics' regime changes went unwatched for three releases; and the robot pilot's clamps took
one limit where two were given (low and sinking he held 4° nose up and 7° of bank; his low hover always climbed; with the
joystick his collective never moved). With G3 back the first sample found row 40. The seed replays R9–R26 fly the pilot as
he was (`pilot: 1`), so they keep testing what they found; findings from 2.26.1 on are replayed with the present pilot.

## Accepted, with the reason

| What | Why it stays |
|---|---|
| Pedals that stay where left (2.25.0, the default in Realistic): a trigger moves the pedal, the pedal stays | A real pedal has no spring; a trigger has one. The rate input makes quick yaw corrections a little slower, the SAS yaw damper takes the quick part. *Spring* remains selectable |
| Thumb-stick share of the cyclic (*Cyclic response*, normal: half the travel around the datum) | A thumb travels a centimetre; the share is the resolution. The datum is moved with the trim, and *sharp* gives the whole travel. Unlike the pedals, the stops are not needed to recover the aircraft |
| Device curves, dead zones, the 0.05 s thumb lag | Device emulation, not aircraft behaviour; documented in the manual |
| AFCS upper modes (ALT, V/S, HDG, IAS, HOV) can be engaged in Realistic | The type's optional autopilot has them; they act only when engaged |
| FADEC governing the rotor speed | The type has it |
| Rotor stall: a blade section separates within a frame (dynamic stall onset takes milliseconds) | With a few dozen sections, deep stall gives small steps in the moments: the buffet. The campaign's G3 leaves frames with stalled sections out |
| NR drooping when the pilot pulls more than the engines give | An overpitch; G4 only judges a droop with power in hand for more than a second |

## Physics (all levels)

The physics modules (`10`–`60`) do not read the setup except mass, CG and temperature (checked 2.23.0): no level
changes the aircraft. Their regime changes (vortex ring, ground effect, Fenestron stall, ground contact) are watched
by G3 in the campaign (which did not run from 2.24.0 to 2.26.0, see above). From 2.26.0 the sweeps over speed (S1 in `test/realism.js`, `--sweep` alone) check the trim and the step responses from
0 to 140 kt for steps between neighbouring speeds: all smooth. Against published data (2.26.1): no trim curves over speed
are public for the type (DLR's ACT/FHS identifications plot their derivatives from the hover to 120 kt, without numbers),
so what can be held against a published figure is the certification rule: S2 flies the static longitudinal stability as
CS 27.173/175 asks it (collective fixed, the speed changed with the cyclic) in the climb at Vy, in cruise and near Vne: the
cyclic goes forward for every faster speed, as required. Autorotation (27.175(d)) is not flown.
