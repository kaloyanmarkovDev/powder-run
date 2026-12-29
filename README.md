# Powder Run

A 3D ski game you play with your body. The webcam follows you, and the skier copies what you do.

| You do | The skier does |
|---|---|
| Lean left or right (a side step works too) | Turns: a small lean is gentle, a big lean is sharp |
| Crouch | Goes faster |
| Arms out wide | Slows down |
| Jump | Jumps over logs, gets big air on ramps |
| Pose in the air | Tricks: hands up is a star, arms wide a spread eagle, a crouch a tuck grab. Off a ramp, a far lean is a 360, and hands up then crouch is a backflip |
| Both hands above your head on a result or pause screen | Next run, so you never walk to the keyboard |

Keyboard: arrow keys or WASD, Space to jump, Esc to pause. In the air: E, down, up or left and right for tricks.

## On the mountain
- **Bridges:** nets lead you onto a timber bridge over a gorge. Some are broken, so jump the gap. At a river, take the bridge or jump it from the ramp. A fall costs a heart.
- **Deer and snowballs** cross the piste. A warning comes first.
- **Power-ups:** the shield takes one hit or fall, the magnet pulls in gold, the boost smashes through obstacles.
- **Combo:** gold, gates, close passes, bridges and tricks build it up to ×8. It needs something new every 7 seconds. Several tricks in one jump multiply each other.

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
No build step. `js/moves.js` turns body points into moves, `js/course.js` makes the mountain, `js/world.js` draws it with the shapes from `js/shapes.js` and the bridges from `js/crossings.js`, `js/tricks.js` scores the air, `js/main.js` runs the game.

- `npm test` runs the move and course tests.
- `node tests/replay.mjs my-moves.json` shows what the game understood from a saved moves file.

three.js (MIT) is included in `vendor/`.
