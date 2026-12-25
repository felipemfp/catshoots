# Knock It Off

A cat throws yarn balls at things on shelves. Drag back anywhere, let go, and break enough before you run out.

**Play it:** https://catshoots.felipemfp.dev

This is the one-level prototype. The idea and what it has to prove are in [docs/ideas/knock-it-off.md](docs/ideas/knock-it-off.md).

## Run it

```bash
npm install
npm run dev
```

To play on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the Network address it prints.

`npm test` runs the physics, level and throwing tests. `npm run build` type-checks and writes the site to `dist/`.

## Publish it

The site runs on Cloudflare as a Worker called `catshoots`, set up in `cloudflare.config.ts`. With the [`cf` CLI](https://developers.cloudflare.com/cf/) installed and signed in:

```bash
npm run deploy
```

This tests, builds and replaces the live version. Merging to `main` does not publish.

## Where things are

- `src/physics.ts`: the yarn ball simulation and our weight rules, with no Phaser. Tune speeds and slowdown here.
- `src/round.ts`: yarn balls left, what is broken, win or lose.
- `src/level.ts`: the level, plus a solution that a test plays to prove it can be won.
- `src/arm.ts` and `src/thrower.ts`: how the cat throws. Tune the flight pace and swing time in `thrower.ts`.
- `src/scene.ts`: Phaser drawing and the game loop.
- `src/aim.ts`: drag to aim, with mouse or touch.

Phaser draws and scales the game, but its physics engines are off. That keeps one rule simple to guarantee: the same shot always gives the same result.
