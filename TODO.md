# TODO

The flight-test iteration (releases 1.8 to 2.2, four flights of the frozen cards) is closed.
What it left open needs either flight data that was not found or a larger model change; each
item has its measured reading in docs/TECHNICAL.md ("Fourth flight and the end of this iteration").

Realism hunt (docs/REALISM_AUDIT.md, from 2.23.0)
- Sweeps over speed (trim stick, pedal and attitude; steady response to a fixed pedal, cyclic and
  collective input) against the published data, flagging steps between neighbouring speeds that a
  single campaign flight does not cross.
- The campaign for the assisted levels (their guards differ: the laws act there by design, so G1
  becomes "no step the pilot did not make"), and for the mouse and keyboard chains.
- Low-level and ground-handling flights in the campaign (lift-off, landing, slope, taxi), which the
  robot pilot avoids today.

For a next iteration (a larger model change)
- Pitch bandwidth 2.85 against 1.84 rad/s (KNOWN). The phase delay is matched since 2.16.0 (an
  equivalent delay of 25 ms in the pitch channel: 93 ms against 92). The bandwidth itself needs a
  source: DLR's identified derivatives (Seher-Weiss, JAHS 2019) as numbers, or the inflow /
  wake-to-tail lag modelled and checked against them.
- Retreating blade stall: the limit matches (VAL since 2.3, peak C_T/sigma 0.175 against 0.176);
  the roll-off in the stall is about 1.7 times the expected bank. The retreating tip sits at 16° in
  the 1 g trim at 140 kt: radial inflow variation and tip relief are not modelled.

Needs data (kept as they are, physics consistent with the published derivatives)
- Pitch due to collective in forward flight (2.21.0, measured, not changed): with rate damping only, 10 % of
  collective (about 25 % torque) pitches 6–10° within 3 s at 60–110 kt (ADS-33E-PRF 3.4.5.1 ratio 0.7–1.2 °/(ft/s²),
  its limits 0.5 up / 0.25 down for inputs of 20 % torque and more); with the attitude hold 1.1–2.2° (0.13–0.27).
  No EC135 figure found (DLR's identified model carries collective into the flapping, Seher-Weiss JAHS 2019, without
  numbers); the quicker short period (KNOWN, pitch bandwidth) probably adds to it.
- Hover yaw decay with the governed rotor's inertia in the yaw axis (H4.2); yaw from a sideways
  drift through the Fenestron (H2.5); rotor speed after a hover power loss with the pedals fixed
  (H7.3); collective at 135 kt (F1.5); first yaw in a roll pulse (F3.3, I_xz and N_p unpublished);
  ball-centred sideslip 3.4–3.6° (F9.4); rolls with the controls fixed from the cambered fin's N_u.

Calibration (rotor, controls, stabiliser now from ERF 1997; still open)
- P2+ gearbox and engine ratings (1997 values are for the Arrius 2B / PW206B
  version at 2630 kg): climb rate at TOP, hover ceiling.
- Forward/aft split of the 21.8° longitudinal range; forward margin at
  MTOW and 140 kt is 13 %.
- Ixx (from the roll-sensitivity band) and Iyy (from the pitch bandwidth); side and
  vertical drag areas; the blades' torsional stiffness. (Izz and the rotor polar inertia are
  fitted since 1.9, the fuselage's yaw moment since 2.1.)
- Precone 2.5° and the tip twist relief are not modelled.
- Transition hump (stabiliser downwash): power at 40 kt.

Physics
- Blade pitch-flap coupling and swashplate phase as measured values.
- Fenestron: interference with the fin in left sideward flight.
- Start-up: the type's own idle speeds and TOT curve from the flight manual (2.17.1 has hot and hung starts against the start limits of a training deck, not the manual).
- The terrain's wind (2.17.1) as an engineering model: a check against a flow solution or measurements over a hill (Askervein) would set its numbers; the town's towers have no wake.

Trainer
- Touch controls (virtual stick, collective slider).
- Autopilot: a ground track (NAV) mode at speed, altitude acquire (ALT.A) after a V/S climb, and
  a beep on the collective that moves the ALT target instead of releasing it.
- Predictor: an option to show the path with the controls returned to the trim, beside the held one.
- Predictor: a spread around the path (the same prediction with the stick a few per cent either way)
  to show how much the far end depends on corrections still to come; the wind turbines along the
  path are not checked (the ground, the roofs, the canopy and the wires are: the model's own crash
  checks, since 2.9).
- Cockpit panel: the copilot's side (left) is not drawn; the P2+ panel's lower row (clock, standby
  instruments, switches) is left out for room.
- Phantom for more exercises (quick stop, pedal turns), scoring against it.
- Slope-landing critical angle displayed.

Scene
- Cockpit: the instrument panel is a flat texture; bezels, knobs and the overhead console
  in 3D; a canopy reflection at low sun.
- Downwash: snow and sand surfaces; rotor-tip vortices in humid air.
- Runway numbers, night lighting (a HAPI at the field pad since 2.15).
- The world (2.9): no gusts round the town's towers (the wind follows the terrain since 2.17.1);
  no rain, no cloud to fly into; traffic on the roads does not stop for anything.
- Approach view (2.12): the chin windows' outline is an estimate from photographs. The menu's
  performance test compares the view with and without them on any machine.
  After a departure from the hover that stays low and slow, the next stop has no hint until the
  aircraft has been away.

- Tail drive failure as a guided exercise (the failure and its panel button exist).
- Head tracking (2.13): the turn and nod from six key points; a face mesh would give the head's pose
  directly (MediaPipe's landmarker, 3.7 MB) and the lean too. Tested only with a fake camera playing
  a face, not with a live one.
