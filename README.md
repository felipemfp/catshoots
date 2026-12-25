# Knock It Off

A cat spits hairballs at things on shelves. Drag back anywhere, let go, and break enough before you run out.

This is the one-level prototype. The idea and what it has to prove are in [docs/ideas/knock-it-off.md](docs/ideas/knock-it-off.md).

## Run it

```bash
npm install
npm run dev
```

To play on a phone on the same Wi-Fi, run `npm run dev -- --host` and open the Network address it prints.

`npm test` runs the physics and level tests. `npm run build` type-checks and writes the site to `dist/`.

## Where things are

- `src/physics.ts`: the hairball simulation and our weight rules, with no Phaser. Tune speeds and slowdown here.
- `src/round.ts`: hairballs left, what is broken, win or lose.
- `src/level.ts`: the level, plus a solution that a test plays to prove it can be won.
- `src/scene.ts`: Phaser drawing and the game loop.
- `src/aim.ts`: drag to aim, with mouse or touch.

Phaser draws and scales the game, but its physics engines are off. That keeps one rule simple to guarantee: the same shot always gives the same result.
