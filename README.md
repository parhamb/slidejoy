# Slidejoy

A browser-based picture puzzle built with Next.js App Router, TypeScript, Tailwind CSS and Motion. Sample illustrations and fonts are bundled. No API keys or external services are required.

## Development

Use Node.js 24 and npm. Run `npm ci` followed by `npm run dev`. Run `npm test` for the puzzle engine tests and `npm run build` followed by `npm start` for production.

## Playing

Tap or swipe an adjacent tile into the gap. The arrow keys indicate the direction the tile will move. Hold Space to see the picture, press H for a hint, Z to undo or P to pause.

Each scramble is a seeded walk from the solved board. The daily puzzle uses the local calendar date. Difficulty sets the walk length, which does not guarantee a minimum solution length. On 3×3 boards hints use a breadth-first search. Larger boards retrace legal moves, so a hint may suggest reversing a recent move. Undo removes a move from the count. Abandoning a round after making moves resets the winning streak.

One active round, including a resized copy of any custom image, is saved in browser local storage along with preferences and statistics. Clearing site data removes them. Share Result uses the device share sheet when file sharing is supported and otherwise downloads a PNG.

## GitHub Pages

Run `npm run build:pages` on Linux or macOS. Publish the contents of `out/`, including `.nojekyll`, at the root of the `gh-pages` branch. The build targets `/sliding-puzzle/`. Normal development and production builds still use the site root.
