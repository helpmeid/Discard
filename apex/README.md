# APEX Collision

The Discard launcher embeds the generated apex-racing.html page in an iframe. All driving code, geometry and the Three.js r160 renderer ship with that page. Local play needs no other download once it loads. Friend rooms use the parent app's networking client and require its signaling service.

## Building and testing

Run these commands from the repository root. The build uses Python 3 and NumPy. The physics tests use Node 22 or newer. Browser tests use Python Playwright with Chromium. Set CHROME_BIN to use a local Chromium executable.

```sh
python apex/build.py
node tests/apex.test.cjs
python tests/apex.browser.py
python tests/apex.events.py
python tests/apex.rooms.py
```

The first browser test uses the launcher from index.html and a test account. It reports frame count, duration, drawing-buffer size and renderer after four seconds of warmup. The second connects two embedded clients with a local Peer-compatible transport. It does not contact a signaling server.

## Layout

- physics.js advances four suspension contacts at 120 Hz, models load-sensitive tire forces and applies collision impulses. The chassis uses a simplified pitch and roll model.
- cars.js builds the meshes, wheels, material options and lower-detail versions. See [vehicle credits](../apex-models/README.md).
- world.js builds the road grid, bridge, western highway and scenery in reusable batches. It also provides height samples, camera clearance and collision bounds.
- events.js controls checkpoint progression, AI and traffic. online.js handles two-person rooms, presence and prediction.
- audio.js synthesizes engine and effects audio. game.js connects the garage, account-local storage, cameras, HUD, controls and frame loop.
- shell.html contains the interface. The generated page includes Three.js from the [r160 release](https://github.com/mrdoob/three.js/tree/r160) under the [MIT license](vendor/three.LICENSE).

## Scope

All cars are available from the outset. Cash, mileage, upgrades and records are saved per Discard ID in browser storage on the current device. There is no cloud save or economy server. The city uses a procedural street grid. Traffic follows lanes and timed traffic lights. AI races follow waypoints. The two-player simulation exchanges driving snapshots and is not authoritative. The game approximates damage using impact-based performance loss and body compression.
