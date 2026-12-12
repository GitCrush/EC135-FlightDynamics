# Flying manual

How to fly EC135 Flight Dynamics, control by control. The [README](../README.md) has the short version. How the model works and how far to trust it is in [MODEL.md](MODEL.md).

**Contents:** [Menu and side panel](#menu-and-side-panel) · [Levels](#levels) · [Controls](#controls) · [Mouse](#mouse) · [Keyboard](#keyboard) · [Gamepad and joystick](#gamepad-and-joystick) · [Training aids](#training-aids) · [Tutor and coach](#tutor-and-coach) · [Autopilot](#autopilot) · [Click to fly](#click-to-fly) · [Motion predictor](#motion-predictor) · [Views](#views) · [Exercises and failures](#exercises-and-failures) · [Incidents and the flight recorder](#incidents-and-the-flight-recorder) · [The world](#the-world) · [Graphics](#graphics) · [Sound](#sound)

## Menu and side panel

**The menu** opens with `Esc`, or with *Menu* in the side panel or at the bottom right of the view. With the mouse captured, the first `Esc` releases it and the next opens the menu. The flight pauses while it is open.

| Tab | What is in it |
|---|---|
| *Fly* | exercises, lessons, start positions |
| *Aids* | level, stability aids, coach, training displays |
| *Controls* | mouse, keyboard, gamepad and joystick with their buttons, every key |
| *Weather & aircraft* | mass, centre of gravity, temperature, wind, clouds, time of day, visibility |
| *Display* | view, HUD, sound, graphics, head tracking |
| *Failures & data* | failures, start faults, the 20-second chart, replay, CSV |

The settings stay in the browser. *Reset all settings* starts over.

**The side panel** keeps only what flying needs: the large numbers, what you fly now (the exercise with its brief and score, or the lesson's step), the coach, the autopilot and the last incident. After every landing a debrief card shows the touchdown rate, the power and rotor-speed band and the incidents.

## Levels

| Level | Aids | Coach | Displays |
|---|---|---|---|
| *Beginner* | all | arrows | all |
| *Intermediate* | all | off | all |
| *Realistic* | rate damping only | off | the EC135's cockpit: in the cockpit view the panel's instruments, of the HUD only the airspeed, the altitude and the vertical speed, the panel as the type's baseline has it (see below) |

**Realistic's cockpit** is the EC135 P2+'s as the type's baseline defines it: of the HUD only the airspeed, the altitude (radar altitude below 250 ft) and the vertical speed, since the panel's instruments are small on a screen (the messages and the autopilot's modes stay too); in the middle the CPDS, the CAD (the engines' cautions in two columns, the system's between them, the fuel quantity) beside the VEMD (the FLI, and for each engine torque, N1 and TOT) under the warning unit (FIRE 1 / 2, ROTOR RPM, ENG 1 / 2 OUT, LOW FUEL); ahead of you the 3" flight instruments (airspeed, attitude, altitude, radar altitude, HSI, vertical speed); right of them the 2" triple tachometer (the long needle the rotor, 1 and 2 the engines' power turbines: green 97–104 %, red lines at 85 and 106 %) and the 2" clock. The two parts can be set apart under *Display*: *Cockpit: the instruments only* and *The panel as in the EC135*.

Set it in the menu's *Aids* tab. The air is calm unless you choose a wind under *Weather & aircraft*.

## Controls

| | Mouse (captured) | Keyboard | Gamepad |
|---|---|---|---|
| Cyclic (stick) | movement, starts at neutral | arrow keys | right stick |
| Collective | wheel | `W` / `S` | triggers: right up, left down (digital ones as `W` / `S`, analog ones by the squeeze) |
| Pedals | (menu: left / right button) | `A` / `D` | left stick left / right (Realistic: the pedal's push from the datum; assisted: a yaw rate) |
| Trim (the attitude flown becomes the centre) | left click | `T` | right stick press (R3) |
| Trim the pedals only (Realistic) | | | left stick press (L3) |
| Look around | hold right or middle button | hold `C` (the mouse turns the head) | (no button by default; assign one on the mapping screen) |
| Glance out of a door window | | hold `Q` / `E` (the mouse keeps flying) | `LB` / `RB` |
| Head tracking by webcam | | `Shift`+`Z` on / off, `Z` centres | |

| Key | Action |
|---|---|
| `Shift` + arrows | beep trim |
| `Y` | back to the hover trim |
| `H` | hover assist (stick = velocity) |
| `V` | autopilot demonstration |
| `U` `I` `O` | autopilot ALT, HOV or IAS, HDG |
| `J` | autopilot menu |
| `M` (tap) | the hover point here (the cues show it) |
| `M` (hold) | click to fly (wheel: height, right-click: clear) |
| `K` | coach: off, arrows, cues |
| `F` | flight path marker |
| `P` | predicted path |
| `1` `2` `3` | cockpit, chase, tower view |
| `4` | approach view on / off |
| `L` | replay of the last 20 s |
| `X` | CSV export |
| `Shift`+`E` | engine start sequence; running: IDLE, then OFF |
| `Shift`+`1` / `Shift`+`2` | one engine's main switch a step: OFF, IDLE, FLIGHT and back |
| `Shift`+`B` | rotor brake (engines off, below 50 % NR) |
| `G` | engine failure |
| `R` | repeat the reset |
| `Space` | pause |
| `N` `B` `Shift`+`Q` | tutor next, back, quit |
| `?` or `F1` | key list |

## Mouse

- **Stick travel.** Full stick is 1600 px of mouse movement. The menu sets the travel and the curve (linear by default, mild and strong progressions).
- **Pointer acceleration.** Switch it off in your system if you can: with it, a quick move out and a slow one back do not return the stick to the same place. Chrome on Windows, macOS and ChromeOS bypasses it by itself.
- **Buttons.** By default a left click trims and the right button held looks around. The menu can make the buttons pedals instead.
- **Collective.** One wheel notch moves the lever 0.4 % (about 50 fpm after 10 s in the hover), a tap on `W`/`S` about half that. Held, the lever moves evenly at 2.5 % a second for 0.6 s and then speeds up.
- **Set the lever by the mark.** The vertical speed answers the lever over 3 to 4 seconds. A blue mark on the VSI and beside the HUD's vertical speed shows where it will be in 6 s, so you can set the lever by the mark and leave it.

## Keyboard

A key is on or off, a hand is not, so each keyboard control has a pilot model:

- The collective is metered against the power and the rotor speed, and thrown down when the rotor droops or the engines quit.
- The pedal keys command a yaw rate with heading hold.
- The arrow keys move the stick in two stages, so that a tap stays fine.

## Gamepad and joystick

Real controls are analog, so a gamepad or joystick is the bigger step. The mapping screen (*Menu › Controls › Controller mapping…*, or `#controller` after the file's name) lists every controller connected with every axis and button live, assigns each function from a single movement or press (*Assign*), reverses an axis (*Invert*), and shows what the aircraft gets. *Set up step by step* asks for one control after the other.

- **A mapping per controller.** Every controller keeps its own, under the name the browser gives it: the first time it is seen from the template that fits it, changed from there for that controller only. A stick, a throttle and pedals share one mapping: assign the throttle's and the pedals' controls in the stick's. *Load template* starts a controller's mapping again.
- **Templates:** gamepad in the standard layout (Xbox, PlayStation, GameSir …) and the forms Firefox and Linux report it in; joystick (stick, twist grip as pedals, throttle as collective); empty.
- **The gamepad template** (2.27.0): right stick cyclic, the left stick across the pedals, the triggers the collective (right up, left down; digital triggers as `W` / `S`: a tap a quarter of a percent, held faster, metered at the power limit), the right stick's press trims, the left stick's press trims the pedals, `LB` / `RB` glance, the D-pad beeps the trim, Start pauses, Back resets, Y the autopilot demonstration, X the hover assist, B the next view. The joystick template: the trigger trims, the thumb button looks around.
- **Controller type:** *gamepad* (thumb sticks) or *joystick* (long travel: the curve as a power, mild 1.25, the pedals as positions). The collective stays linear on a lever.
- **A thumb stick has a centimetre where a cyclic has a hand's travel.** The physics is the same; *Cyclic response* (gentle, normal, sharp) sets how much of the cyclic the thumb moves. Normal: a cubic curve (half the stick 20 %, a third 8 %: gentle around the centre, where the hover's corrections are), a lag of 0.1 s (0.05 s without the attitude hold); in the hover full stick commands 18° of pitch and 26° of bank from the trim, followed at up to 20 and 30 °/s; in forward flight 24 °/s of pitch and 40 °/s of roll at the stop; without the attitude hold half the cyclic around the trim. A cross dead zone keeps a stick pushed straight forward from also rolling; it starts beyond a fifth of the other axis, so small corrections in both axes at once come through. *Sharp* gives the whole cyclic, as a joystick does.
- **The hand's pace** (*Controls › Mouse*, on by default): a thumb stick springs back from the stop in a few hundredths of a second and a mouse flicks across the whole travel; a hand on a cyclic cannot. A large quick move of either is carried out at a hand's pace, about 25 cm/s at the cyclic, gathered and stopped at 3 m/s²: a thumb let go at the stop brings the cyclic back in 0.2 s instead of 0.1 s. The small corrections of the hover are slower than that and pass as they were, with no added lag.

**The best upgrade is analog.** A joystick with a throttle lever (a HOTAS, from about 40 €) is closer to the aircraft than any key or mouse model: the throttle as the collective (a lever that stays where the hand leaves it, like the real one with its friction), the stick as the cyclic, the twist or rudder pedals as the pedals.

## Training aids

On by default. Each can be switched off in the menu's *Aids* tab.

| Aid | What it does |
|---|---|
| **SAS** | rate damping with the trim fed forward |
| **Attitude command** | in the hover a centred stick holds the trim attitude, fine around the centre, 28° pitch and 40° bank at the stops |
| **Heading hold** | rate command and heading hold in the hover, turn coordination with a roll-axis heading hold above 45 kt |
| **Hover assist** | the stick commands a ground velocity (`H`, off by default) |

Two couplings a pilot's hands and feet take out are mixed in with the aids on: pedal with collective, and in the hover the roll attitude with collective.

**Cyclic in forward flight.** Above 45 kt the attitude aid works by the device that flies the cyclic (menu: *Cyclic in forward flight*, `auto`):

- **The mouse** has no centre to feel, so it flies the attitude command with the trim. Stick moved means the attitude moves away from the trim, back to the centre means back to the trim attitude, and a left click or `T` makes the attitude flown the new centre, as the force trim release on a real cyclic does.
- **A gamepad, a joystick or the arrow keys** spring back to the centre by themselves, so they fly the rate command. Deflected, the aircraft rolls or pitches at about the bare aircraft's rates. Centred, it holds the attitude it has, so a turn is a push and back to the centre.

Either law can be set for every device.

**Without the attitude hold** (the *Realistic* level, or *Attitude command* off) the stick is the cyclic, the pedals are the Fenestron's pitch, and the SAS only damps the rates, with limited authority. That is how the EC135 flies on its basic SAS, and it is hard on purpose: left alone the hover is slowly unstable, an oscillation of about 12 s that doubles in about 5 s, so the aircraft drifts off unless you correct early and in small steps. Real students need hours before they can hold a hover.

- **Trim** (`T`, left click, the right stick's press on the gamepad) makes where the stick and the pedals are the new datum, as the force trim release does. With R3 the thumb stays on the stick that holds the attitude: press it, then let the stick come back; it is ignored until it is back at the centre and flies on from there (the HUD says *Trimmed – let the stick and pedals come back* meanwhile). So: hold the attitude you want, press, let go. (Saved gamepad mappings that still trimmed with `A` move to R3.)
- **The pedals are yours at every speed.** How the controller moves them depends on what it is (*Pedals in Realistic: auto*, the default):
  - **The gamepad's left stick** (the template since 2.27.0) is the pedals: its deflection pushes the pedal over from the datum, fully left the left pedal on its stop, half way about 0.18 of the travel and a fifth 0.04 (a curve: the feet have ten centimetres where the thumb has one; *Stick curve* in the controller setup), and lets it come back when the stick springs back. To keep a pedal (the torque's in the hover, the balance at speed), hold it until the yaw stops and **press the left stick** (L3): the datum takes the pedal where it is, and only the pedal; the stick is ignored until it is back at the centre (the HUD says *Pedals trimmed*). The trim button (R3, `T`) takes the pedal too, with the cyclic.
  - **Buttons** (digital pedal triggers if you put the pedals there, `A`/`D`, the mouse buttons set to pedals) push the pedal over from the datum while pressed and let it come back when released, as a foot does: a tap moves it about a tenth of the travel, a second 0.6, two seconds to the stop. Both together for a fifth of a second trim the pedals (rolling quickly from one to the other is not a trim).
  - **Analog pedal triggers** set a pedal that stays where you leave it, as a real pedal without a spring: a light squeeze moves it slowly, a full one across the whole travel in a second; both together bring it back to the datum (the mark on the HUD's pedal bar).
  - The simulator tells the two kinds of trigger apart by themselves: an analog trigger passes through the middle of its travel when squeezed. *Stay* makes every device a pedal that stays (buttons then move it slowly, 0.15 of the travel a second, 0.6 when held); *spring* makes analog triggers spring back as well; a joystick's twist is a pedal position in any case, as rudder pedals are.

  More collective means more torque: the nose yaws right unless you add left pedal, less collective the other way; an engine failure the same. In the hover a pedal turns the aircraft, at speed it slips it, in between a bit of both, with no switch.
- **Beep trim** (`Shift` + arrows, the D-pad) moves the datum at 2.5 % of the cyclic's travel a second: a tap is a fine correction.
- **Nothing trims, turns or holds by itself:** the datum stays where you put it, and no law moves a control you do not move (checked every frame by `test/realism.js`).
- A thumb stick moves half the cyclic around the datum (*Cyclic response* normal). A joystick or the mouse gives finer control than a thumb.

## Tutor and coach

**The tutor** has 13 lessons: first the collective, then the pedals, then the stick in five stages.

1. a calm hover, hands-off
2. a tether that lets the aircraft tilt but not drift
3. one axis at a time
4. the stick as a velocity command, with the help faded out
5. the raw stick

Every airborne start begins in a hover trimmed to stand still hands-off, so you first learn what calm looks like.

**The coach** (`K`: off, arrows, cues) has two ways of helping.

*Arrows* (Beginner) say what to do: a shadow autopilot flies alongside you and shows the input it would add now, as arrows on the stick, collective and pedals. One sentence names the cause and the remedy, rotor limits first.

*Cues* (switched on with the coach's *Cues* button or `K`, in any level) say what the helicopter does, the way the AH-64's helmet display does it in the hover. They stand in for what your body would feel in a real cockpit: the start of a drift, before you can see it outside. Around a fixed cross in the middle of the view, in plan view (up is ahead):

- **the line** is your drift over the ground. In the hover the ring is 6 kt; above 10 kt the scale changes to 60 kt (*TRANS 60*), back below 6 kt; above 65 kt line and circle go;
- **the circle** at the line's end is where the drift will be in one second. It moves at once with the cyclic, the line only later. Hold the circle on the cross and the drift stays as it is; put it on the side opposite the line and the drift dies away; move the stick back as the circle comes to the cross. In the hover mode, when the line reaches the ring, the circle starts from the cross;
- **the box** (an octagon) is your hover point: a tap on `M` sets it where you are (or it sets itself after 1.5 s of standing still); it shows where that point lies from you and moves against the drift. Fly the circle onto it to come back over the point;
- right of them **the radar altitude**: the figures, the scale up to 200 ft with its tape, and along its left side the rate of climb (ticks at 500 and 1000 fpm); under the cross **the ball** for slip and skid.

With a target set by click to fly (hold `M`, click), the cues lead you there the way the US Army's brownout symbology does, instead of the gold arrows:

- **the landing point**: from afar an arrow on the ring pointing to it, with its distance; within about 15 m in the hover the box;
- **the half-circle** is the speed you should have now, in the same scale as the line: from 0.8 NM (1.5 km) it asks for an even deceleration from 60 kt to 20 kt at 1000 ft (300 m), then a speed that shrinks with the distance; it goes below 5 kt, and the box takes over. Hold the circle on the half-circle, then on the box;
- **two triangles** at the radar altitude: on the right of the scale the height to be at (a 6° descent to 40 ft at 1000 ft, then twice your ground speed in knots, in feet, down to the 10 ft hover; an approach from lower holds its height until it meets the descent), on the left of the rate of climb the vertical speed that gets you there. Bring the bar's end to the left triangle.

The spoken coach of earlier versions is gone.

## Autopilot

Like the automatic flight control system of the type, you engage what it should hold and it picks the control. Every control no engaged mode needs is yours, and moving a control a mode drives gives it back to you without a bump ("HOV off: you have the cyclic"). It works in free flight.

| Mode | Key | Holds | With | Colour |
|---|---|---|---|---|
| ALT | `U` | height | collective | cyan |
| V/S | menu | climb or descent rate | collective | cyan |
| HDG | `O` | heading | pedals in the hover, bank at speed (and pedals for the ball) | magenta |
| HOV | `I` below 40 kt | position over the ground | cyclic | green |
| IAS | `I` above 40 kt | airspeed | cyclic | green |

`J` or the *Autopilot* tab at the top left opens the menu; the side panel has the same buttons. The menu nudges the targets: height in 10 ft steps in the hover and 100 ft at speed, V/S in 100 fpm, heading in 10°, airspeed in 5 kt, the hover spot 5 m ahead, back, left or right.

It is there to be watched:

- Per engaged mode, a lane at the left of the view shows the deviation it works against and the correction it makes on its control, lighting up while it corrects.
- Its target sits on its instrument: the heading bug, the hover spot on the ground and in the plan view.
- Its hand shows on the control indicator.

`V` is the simplest way in: the autopilot flies everything and you watch how small its inputs are.

## Click to fly

A tap on `M` sets the hover point where you are (the cues show it). Hold `M`: a cursor appears, and under it the spot on the ground along the line of sight or in the plan view, with its distance. With the mouse captured as the stick, the mouse moves the cursor while the stick stays where it is.

- **Set a target.** A click sets it. The wheel lifts it into the air: the ground means a hover at 10 ft, and it goes up to 2000 ft above the ground there. A right click while holding `M` clears it; so do a reset and a tutor lesson.
- **What you see.** A column stands at the target, a gold bug on the heading tape points at it with distance, height and time left, the plan view marks it, and far away a gold diamond shows where it is.
- **How it leads you.** The coach's arrows turn gold: its shadow autopilot flies the direct way to the target, and its corrections are the arrows on the stick, collective and pedals. The arrows show even with the coach switched off. With the cues on, the cues lead you instead (see *The coach*): the landing point, the half-circle of the target speed, the target height.
- **The way.** A ground speed that grows with the distance (up to 80 kt) and lets you stop at 0.6 m/s², the nose into the way, the straight line down or up to the target, lifted over a hill on the way, at no more than 500 fpm down at low speed (vortex ring) and 1000 fpm from 40 kt.
- **Arrival.** Over the target and still for 2 s it is reached: the column fades and the arrows are green again.

Nothing is driven for you. An engaged autopilot lets go when a target is set.

## Motion predictor

`P` switches it on and off; the menu sets the horizon. It flies the real model ahead from the present state with your controls held where they are, the stability augmentation and the engaged autopilot modes working: 6 s in the hover, growing with the ground speed to 30 s from about 70 kt.

- **The band** runs where the skids will run, tilted as the aircraft will be, with an arrow at every whole second, so their spacing shows the speed. Near the ground its shadow lies on the ground with a line down at every second.
- **Gates.** At speed, corner marks of a gate to fly through every 3 s, square to the path and banked. From the cockpit they form a tunnel.
- **Fixed in the world.** Arrows and gates belong to moments, not to "so many seconds from now": they stay where they are while the aircraft flies towards them, as markings on a road do.
- **Touchdown.** Where the skids will touch, their footprint lies in the colour of the sink rate (green, amber, red from the hard-landing limit) with the time and the rate. A red cross marks a crash.
- **Plan view.** Next to the control indicator, nose up: the track flown, the track to come, an outline of the aircraft where it will be in 6 s, the hover spot, the ground speed. It works like a radar scope: every 1.5 s a faint ping runs from the centre to the edge and renews the picture, so you can see whether the aircraft follows the path predicted at the last ping.
- **Height profile.** Over the same seconds: the skid height near the ground, the change of height higher up, the ALT target.

**Why it does not look further ahead in the hover.** The path is exact for controls held still, and nobody holds them still. In the hover 1 % of stick moves the spot predicted for 6 s ahead by 0.5 m, for 10 s by 1.2 m and for 20 s by 4-5 m, so beyond about 8 s the path mostly shows corrections not yet made. In cruise the same 1 % makes 2.5-4 m after 20 s on a kilometre of track.

## Views

`1` `2` `3` are cockpit, chase and tower. In the cockpit `4` adds the approach view.

**Chase (`2`).** A camera that stands still relative to the aircraft: 25 m behind it and a little above, turning with its heading only, not with its pitch, its roll or the flight path, without lag. Look around (`C` held, the right mouse button or the controller's look) carries it round the aircraft, the whole way, and up and down; let go and it stays where you put it, also through a restart. `2` again puts it back behind.

**The attitude indicator outside** (2.32.0). In the chase and the tower view an attitude indicator stands under the IAS box, as the panel's: the ball with the pitch ladder every 5°, the bank scale and its pointer, the fixed aircraft. Seen from outside, the aircraft's bank and pitch are hard to judge against the horizon.

**Cockpit.** The view from the right seat over the glareshield, and across the bottom the instrument panel of the P2+, flat and undistorted:

- straight ahead the flight instruments (airspeed, attitude, altitude; radar altitude, HSI, vertical speed) with master warning and caution
- left of them the CPDS: the warning unit with the trainer's limit lamps, and the VEMD with FLI, rotor speed and the engine figures
- the trainer's displays as screens in the panel: control positions, the predictor's navigation display, the rotor state

Looking around shows the view without the panel.

**HUD.**

- Heading tape, airspeed and radar altitude, a horizon and pitch ladder, the flight path marker.
- Under the altitude box the vertical speed scale in fpm: a white pointer with the value now, a cyan bug with the value in 6 s.
- Bottom left the lamps for vortex ring, stall, Fenestron limit, ground effect and drag divergence, with the power line. In the chase and tower views also the rotor speed (NR) and the first limit indicator (FLI: 10 = maximum continuous, 11 = take-off power) as dials.
- Bottom centre the stick, collective and pedal positions, the skid loads on the ground, the plan view and the height profile. Bottom right the rotor-state map, the angle of attack over the whole disc.

**Seeing out.**

- **The cockpit frame:** thin lines of the windscreen's centre post, the pillars, the roof bow and the doors stand in the view as the attitude reference, the horizon against them.
- **Glances** out of the left and right door window at the ground beside the skid (`Q`, `E` held), while the mouse keeps flying.
- **Head tracking by webcam** (`Shift`+`Z`, menu: *Display*): the head turns, the view turns with it, both hands stay on the controls. The camera picture never leaves the browser. MediaPipe's face detector (about 10 MB from jsDelivr on the first start) finds the face 20 times a second on the processor. It works on the live page and in the downloaded file opened directly; a page embedded in another site's frame gets no camera.

**3D cockpit** (`5`, menu: *Display*): the whole EC135 cabin around you, to look about in with `C` or the right mouse button (or the head tracking):

- ahead the instrument panel at real size under its hood: your flight instruments, the triple tachometer and the clock on the right wing; the copilot's set on the left one (in Beginner and Intermediate the navigation display and the rotor state); in the middle the warning unit, the CAD and the VEMD, the standby horizon and the engines' main switches, whose levers show what the engines are doing;
- below it the pedestal with the GPS, the radios, the transponder and the autopilot's mode panel (its lamps light with the modes); overhead the circuit breakers, the light switches and the rotor brake's yellow handle; the green roof windows;
- the doors with their windows, both seats, the cyclics and the collectives, which move with your controls; at the bottom edge the pedals, which show your push from the datum (trimmed, they stand level); behind you the cabin.

It has a wider view of its own (*3D cockpit field of view*). `5` again for the flat panel.

**Extra windows** (menu: *Display*, *Extra windows*): the view out of the left or the right door in a window of its own, for a screen beside this one (drag it there; double-click for full screen). It sits beside the main view; drag in it to aim it, the wheel sets its field of view, a bar at the top (when the mouse moves) switches the cockpit frame and the graphics. It draws what this window flies; each one draws the scene again, by default in light graphics at 30 frames a second. Keys and the controller work in it, a click into it does not pause.

**Approach view** (`4`). The gaze lowers 15° towards the landing spot, the panel rises to where it hangs in the airframe, and under it the two chin windows show the ground right in front of and under the skids. The horizon stays at the top of the view. The menu's *chin windows* (*Display*) can switch the windows off.

It comes only by key. On the approach, low and slow after the aircraft has been away (above about 90 m or faster than about 55 kt, or a flight that starts in the air), a hint above the panel offers it. On a departure with the view still on, a hint offers the normal view back. It never comes on the take-off by itself, where the horizon's picture sets the attitude.

**Glide slope.** At the field pad a HAPI light shows the 6° approach slope from the south: flashing green above, green on it, red slightly below, flashing red below.

## Exercises and failures

**Exercises** (menu: *Fly*): free flight, lift-off, cold start, hover over the pad, pedal turns, quick stop, slope landing, a hospital rooftop pad, a confined area, autorotation, vortex ring recovery, an approach behind a phantom aircraft, an engine failure in the hover, and out in the world a mountain top, a forest clearing, a slope on a hill and a high-rise pad in the town.

**Failures** (menu: *Failures & data*): one engine, both engines, the tail drive (no anti-torque).

**Start faults.** A hot or hung start can be armed for an engine's next start. The TOT is watched against the start's limits (760 °C, 875 °C for 2 s) with a warning. The abort is the main switch to OFF, and a turbine left too long is damaged.

**Starting by hand.** `Shift`+`E` runs the sequence. By hand: `Shift`+`B` for the rotor brake, then `Shift`+`1` and `Shift`+`2` for each engine's switch.

## Incidents and the flight recorder

The incident detector names what went wrong, together with the standard recovery: vortex ring, retreating blade stall, low rotor speed, the Fenestron at its limit, dynamic rollover, the load factor beyond +3.5 / −1.0 g.

The flight recorder keeps the last 20 seconds as a strip chart of NR, FLI, vertical speed, vortex ring and stall that freezes after an incident (menu: *Failures & data*), and as a replay through the same instruments (`L`). `X` exports them as CSV.

## The world

Some 14 km across around an airfield, drawn with WebGL and no libraries. Detail goes down to a few centimetres close to the ground.

- **The field:** runway, taxiway, apron and pad markings, a control tower, hangars with two parked aircraft and a glider in front of them, a tanker at the fuel station, wind turbines that turn with the wind.
- **Land:** fields of many sizes and crops with hedgerows and farm tracks, round bales on the stubble, a tractor ploughing, flowers in the meadows, boulders on the slopes. Eight farms, each with a windbreak of poplars and an orchard, two with greenhouses, herds on the pasture; a field of solar panels north-east of the town.
- **Mountains** to the north with a pad on a rounded summit (the Kuppe, 260 m), their rock in beds, the hollows shaded; hazy hills on the horizon.
- **Water:** a river from the mountains through its valley into the lake and out of it, a bridge, reeds. On the lake a jetty with a boathouse and moored boats, two sailing boats, racing marks; a camp site on its north-west shore.
- **Settlements:** a village with a churchyard and a sports field south of it, a hamlet with a chapel, a hospital with a rooftop pad, a town with streets, parks and street trees, glass towers, a high-rise pad 66 m up, a crane and a factory. Every building has its windows.
- **Forests:** some 104,000 trees, 11 to 17 m high, swaying in the wind and bending away from the downwash; each its own green, height and width. An avenue of poplars along the east-west road. Blades in the crowns are a crash, as is a wire through the disc.
- **Life:** cars and trucks on the roads, three flocks of birds that scatter from the aircraft, smoke from chimneys and the factory's stack, a hot-air balloon drifting round the field 1.5 km out.
- **Dusk and dawn:** as the sun goes under 13° the windows light up, and with them the runway's, the taxiway's and the pads' lights, the town's street lamps, the cars' lights and the red obstacle lights on the turbines, the pylons, the crane and the stack. The aircraft's own lights (beacon, position lights, landing light) are on whenever it is running.
- **Drawn, not solid:** the houses outside the town, the hangars, the parked aircraft, the boats, the single trees and all that is new in 2.33.0 are drawn only. Solid, as before: the ground, the town's buildings and the hospital, the forests' crowns, the wires.
- **Downwash:** it flattens the grass in moving rings, raises dust off ploughed fields and spray off the lake.

The menu sets the time of day (the sun's position and colour, the sky and the light follow), the visibility and the cloud cover, whose shadows drift over the land. Everything casts its shadow along the sun, long in the morning and the evening.

More screenshots, the world's among them, are in [`screenshots/`](screenshots).

## Graphics

The view is drawn at the screen's own pixel density and always antialiased, and every pattern on the ground is filtered so that it does not shimmer.

| Setting | What it does |
|---|---|
| **Auto** (default) | lowers the drawing resolution while frames come late and raises it again when there is room |
| **Full** | keeps the resolution |
| **Light** | for weak graphics hardware: simpler shaders, a thinner forest, the same physics and cues |

If the browser is not using the GPU at all, the side panel says so. The menu's **performance test** measures, where the aircraft is, the view in eight variants and gives the times as text to copy.

## Sound

Synthesised from the model, nothing recorded:

- the main rotor's pulse at every blade passage, a thump that turns into the slap when descending into its own wake or at high speed
- the Fenestron's whine
- the turbines' whine, high up where the compressor's blades pass (the start sweeps it up), and their roar on power, with the slow beat of two engines
- the main gearbox's quiet whine in the cabin, the air, the skids

It varies as a helicopter does: the turbines spool up audibly when you pull the collective, the cabin shudders through translational lift (15–30 kt), at high speed and under load, the slap comes and goes as irregularly as the wake it hits, the wind blows in gusts. Every source sits where it is: with headphones, look left in the cockpit and the tail's Fenestron and the engines are on your left; outside, the Fenestron is loudest from the side. The sound fades in over two seconds at the start.

In the cockpit you hear it through a headset, outside with distance and the Doppler shift of a passing aircraft. The volume is in the menu.
