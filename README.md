# Powder Run

A 3D ski game you play with your body. The webcam follows you, and the skier copies what you do.

| You do | The skier does |
|---|---|
| Lean left or right (a side step works too) | Turns: a small lean is gentle, a big lean is sharp |
| Crouch | Goes faster |
| Arms out wide | Slows down |
| Jump | Jumps over logs, gets big air on ramps |
| Both hands up in the air | Star jump, extra points |
| Both hands above your head on a result or pause screen | Next run, so you never walk to the keyboard |

Keyboard: arrow keys or WASD, Space to jump, E for a trick, Esc to pause.

## Modes
- **Endless mountain:** faster, narrower and busier the further you get. Three hearts, and the run ends when they are gone. A whole 500 m stage without a crash gives one back. From 1,000 m an avalanche follows you.
- **Levels:** 12 courses with up to three stars. Finish one to open the next.
- **Your progress:** longest run, best score, kilometres, and a chart of your last runs. Saved in this browser only.
- **Steering:** soft, normal or sharp, on the start screen.
- **Check my moves:** a 30-second guided check that fits the game to how far *you* lean, crouch and jump. It can save the body points as `my-moves.json` (numbers only, no video).

## Set-up
Use Chrome or Edge, from a web address (GitHub Pages) or `npm start`. Stand 2 to 3 metres back with your head, arms and hips in the picture, in good light, and clear the floor around you.

Body tracking is Google MediaPipe, downloaded from jsDelivr and Google when you press play. It runs on your computer; the video never leaves it.

## Code
No build step. `js/moves.js` turns body points into moves, `js/course.js` makes the mountain, `js/world.js` draws it with the shapes from `js/shapes.js`, `js/main.js` runs the game.

- `npm test` runs the move and course tests.
- `node tests/replay.mjs my-moves.json` shows what the game understood from a saved moves file.

three.js (MIT) is included in `vendor/`.
