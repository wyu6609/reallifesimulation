# Real Life Simulation

[Enter the apartment](https://wyu6609.github.io/reallifesimulation/) · [Visit Loki at the desk](https://wyu6609.github.io/reallifesimulation/?view=studio) · [Computer and hammocks](https://wyu6609.github.io/reallifesimulation/?view=computer) · [Explore B1](https://wyu6609.github.io/reallifesimulation/?view=garage)

A first-person apartment walkthrough with a guided tour, four cats and an interactive garage. The Blender interior uses metre-scale estimates from a video walkthrough. No raw footage is included. The player, companion, cats, garage and audio come from [Simulation](https://github.com/wyu6609/simulation/tree/d0b6ed46ca862c357a7ef7a04e958cab4d0ed8c4). The bedroom adapts the companion's rig for a standing keyboard and synchronizes Loki's head turns with her typing and breaks.

## Explore

- Drag to look. Walk with WASD or use the touch joystick. Arrow keys turn the camera.
- Start the tour to look inside the bathroom on the right first. Walk or drag to take over.
- Choose a room at the top left. Tap the companion or a cat to get a reaction.
- Tap the temperature and choose **Look outside** to [see the courtyard and tracks](https://wyu6609.github.io/reallifesimulation/?view=window). The exterior approximates the view near Journal Square. The train is stationary.
- [Open-Meteo](https://open-meteo.com/) supplies current Jersey City weather every 15 minutes. Cloud cover, visibility, wind and precipitation affect the view. The app labels cached readings and uses local daylight when offline. No device location is needed.
- At the living room desk, Shadow sleeps in the top sling and Snowball hops down from the lower one for a stroll.
- Use **Desk** (G), **Phone** (E), or tap either monitor nearby to open the [portfolio](https://www.yuwilliam.com/). Use Z to enlarge, then Escape to step back. The embedded site loads on demand.
- Face the inside of the front door and press F or use the room menu to enter B1. Tap the SUV doors, hood or liftgate. Use G or Return upstairs to go back.
- Open settings for sound and graphics. Auto adjusts resolution while moving. Eco reduces rendering cost and High favors detail.

## Develop

Use Node.js 22.12+ and a WebGL 2 browser.

```sh
npm ci
npm test
npm run dev
```

The client decodes the Blender mesh from `home.bin.gz` with the ranges in `groups.json`. The static geometry has baked lighting. The room bounds live in `barriers.json`. Camera motion uses a floor plane with positive Y going into the apartment. Three.js maps this to negative Z. The garage loads on first entry. Its moving vehicle panels update the walker's collision bounds.

Tests cover the route, keyboard and joystick input, character visibility, cat behavior, and garage transitions with simulated browser services. Check graphics, sound and responsiveness on actual devices before drawing performance conclusions.

## Publish

Run `npm run build`, then `npm run preview` for a local check. GitHub Pages serves the generated `docs` directory from `main`. Replace its contents with the output from `dist`, keep `docs/.nojekyll`, and commit source and build together. See [notices](NOTICES.txt) and [asset credits](public/third-party-notices.txt).
