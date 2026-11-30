# Realism audit

Started with 2.23.0. The scripted suites check what someone thought of in advance, mostly with the attitude hold on and
with ideal inputs, and judge end values. The faults pilots met sat elsewhere: where the model switches or decides
something by itself (speed thresholds, trim logic, input processing, automation that does not exist on the type), in
combinations nobody scripted, and as short steps an end value does not show. This file is the inventory of those
places for the **Realistic** level (SAS on, no attitude hold: the EC135's basic SAS), and how each is handled.

How the hunt works, so it keeps working:

- `test/realism.js` flies random flights in Realistic the way a person flies (gamepad thumbs and triggers through the
  whole device chain, the trim pressed with the stick held, pedals held through speed changes, wind) with guards
  every frame: **G1** the controls are the pilot's (datum + stick share + the SAS damper, nothing else), **G2** the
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

## Accepted, with the reason

| What | Why it stays |
|---|---|
| Thumb-stick share of the cyclic (*Cyclic response*, normal: half the travel around the datum) | A thumb travels a centimetre; the share is the resolution. The datum is moved with the trim, and *sharp* gives the whole travel. Unlike the pedals, the stops are not needed to recover the aircraft |
| Device curves, dead zones, the 0.05 s thumb lag | Device emulation, not aircraft behaviour; documented in the manual |
| AFCS upper modes (ALT, V/S, HDG, IAS, HOV) can be engaged in Realistic | The type's optional autopilot has them; they act only when engaged |
| FADEC governing the rotor speed | The type has it |

## Physics (all levels)

The physics modules (`10`–`60`) do not read the setup except mass, CG and temperature (checked 2.23.0): no level
changes the aircraft. Their regime changes (vortex ring, ground effect, Fenestron stall, ground contact) are watched
by G3 in the campaign. Next: sweeps of trim and response over speed against the published data, for steps across
speed that a single flight does not cross.
