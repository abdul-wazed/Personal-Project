# Airport Runway Digital Twin Simulation

A browser-based, multiplayer teaching simulation about **data quality and noise handling in digital twins and IoT**. Teams run airport runway control rooms. Each room sees a dashboard of noisy sensors and must decide whether aircraft can land or take off. Some sensors spike, drift, freeze or drop out, so the team has to tell a real hazard from a faulty sensor.

It was built as the hands-on activity for the LAB University of Applied Sciences presentation *Data Quality and Noise Handling in Digital Twins and IoT*. It has no dependencies: plain Node.js on the server and plain HTML/JavaScript in the browser.

## What you need

- Node.js 18 or newer
- A modern browser (participants can use phones or laptops)

## Run it locally

```bash
cd Runway-Simulation
node server.js
```

| Who | Address |
|---|---|
| Participants | http://localhost:3000/ |
| Presenter (project this screen) | http://localhost:3000/admin |

- The default admin key is `runway2026`. Set your own before a real session:

  ```bash
  ADMIN_KEY=my-secret node server.js
  ```
- Change the port with `PORT=8080 node server.js`.
- For a classroom, run it on one computer and have everyone join with `http://<that-computer's-IP>:3000/` on the same network.

## Host it online (Render, free)

1. Push this repository to GitHub.
2. On render.com choose **New > Web Service** and connect the repository.
3. Set **Root Directory** to `Runway-Simulation`, leave the build command empty, set the start command to `node server.js`, and pick the Free instance type.
4. Add an environment variable `ADMIN_KEY` with your own secret.
5. Open the site a couple of minutes before the session. A free instance sleeps after 15 idle minutes and needs about a minute to wake up.

Game state is kept in server memory, so all devices share it. If the service restarts, registrations may be lost.

## How a session runs

1. Participants enter a name and pick a free role. Rooms 1-4 fill first; room 5 opens when 1-4 are full, up to room 8 (6 people per room).
2. The presenter opens the admin screen and presses **Start**. Only the admin tab moves the clock; if it is closed the simulation pauses.
3. The first aircraft calls after 30 seconds. Landings and take-offs alternate, and more rooms means more frequent calls.
4. Each call stays open for 60 seconds. The first free room to accept gets the flight. The outcome is decided 60 seconds later from the real runway condition, not from the sensors.
5. If nobody accepts an arrival, or the room orders a go-around, the aircraft calls MAYDAY and the next free room can take it.
6. After 20 minutes the admin screen shows the true conditions and how often each room's sensor picture matched reality.

Admin buttons: **Start**, **Reset game** (keeps registrations), **Clear registrations**, **Reveal truth**.

## Roles

| Role | Controls |
|---|---|
| ATC Controller | Accept or decline each aircraft call |
| Sensor Monitor | Cross-check a sensor against a reference instrument (8 s) |
| Data Quality Analyst | Set a smoothing filter per sensor; flag a sensor as faulty |
| Maintenance Engineer | Recalibrate a sensor (5 s); inspect, de-ice, plough, sweep, repair lights |
| Weather Officer | Take a manual weather observation (10 s) |
| Communicator | Go-around or abort take-off; ask for a pilot report |

The server only accepts an action from whoever holds that role in that room. If a role is empty, its controls are open to everyone in the room.

## Noise model

Each runway has a hidden real state (weather, visibility, surface, crosswind, objects, lights) and eight sensors reporting it with noise. Random faults are injected:

- random spikes (removed by the smoothing filter)
- false alarms: bias, lens contamination, camera glare, radar ghost target (fixed by recalibration)
- under-reading that hides a real hazard (fixed by recalibration)
- stuck or frozen value (fixed by recalibration)
- data dropout (recovers by itself)

About a third of approaches show a critical warning. Sometimes it is a real hazard, more often a false alarm.

## Scoring

| Event | Points |
|---|---|
| Safe landing or take-off | +10 |
| Safe emergency (MAYDAY) landing | +20 |
| Correct abort or go-around (runway really was unsafe) | +10 |
| Wrong abort (runway was safe) | -5 |
| Declined or ignored a call while the runway was safe | -5 |
| Accident | -20, runway blocked 20 s |

## Project layout

| File | Purpose |
|---|---|
| `server.js` | Minimal HTTP server and API; serves the pages |
| `engine.js` | Game logic: rooms, sensors, faults, timing, scoring. Tunable constants are at the top |
| `public/index.html` | Participant dashboard |
| `public/admin.html` | Presenter screen |

## Note

This is an educational simulation with synthetic sensors and simplified outcomes. It is not a model of real aviation procedures.
