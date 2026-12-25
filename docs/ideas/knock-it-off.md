# Knock It Off

## Problem Statement

How might we bring back the skill shot of old Bloons for a group of friends, with targets that make sense because the shooter is a cat?

**Audience:** Felipe and friends. **Success:** a small, finished game at a public link that friends actually complete, on desktop or phone.

## Recommended Direction

A cat throws yarn balls at breakable things on shelves. You drag back from anywhere on screen to set angle and power, then release. Yarn balls arc, smash through breakables and bounce off cushions. Break enough objects before you run out of yarn balls to clear the level.

Objects shatter in place, and shelves are background art that never blocks a shot. The same shot always gives the same result, so a miss is the player's fault and worth retrying. While aiming, dots show about the first fifth of the arc. The previous shot stays as a faint trail, which survives a level retry.

Every target must fit on a shelf, and its look must tell you what it does.

### Targets

| Object | Role | Weight |
|---|---|---|
| Mug | Basic target | Light |
| Soda can | Explodes and breaks its neighbors | Light |
| Yarn jar | Gives +1 yarn ball; you can see it inside | Light |
| Vase | Basic target that costs more speed; can sit under a glass dome | Heavy |
| Alarm clock | Avoid: wakes the human offscreen, costs 1 yarn ball | Heavy |
| Cushion | Bounces the yarn ball, never breaks | Solid |

A **glass dome** is a shield over a vase. The first hit breaks the dome and stops the yarn ball; a second hit breaks the vase.

### Weights

| Weight | Look | Effect on the yarn ball |
|---|---|---|
| Light | Thin, small | About 5% speed loss per break |
| Heavy | Thick, chunky | About 30% speed loss per break |
| Solid | Cushion or glass dome | Cushion bounces it, dome stops it |

The percentages are starting guesses to tune in the prototype. Sound reinforces the weights: a light *tink* or a heavy *crunch*.

## Key Assumptions to Validate

- [ ] **The shot is fun by itself.** Give the prototype to 3 friends. Do they retry without being asked?
- [ ] **Touch aiming is precise enough.** Can the same friends hit a chosen mug on a phone within a few tries?
- [ ] **Weights are readable.** After 5 minutes of play, ask which objects slow the yarn ball most. They should know without being told.
- [ ] **Mixed objects are readable.** Show a screenshot of a full level for 5 seconds. Can they point out the soda can and the alarm clock?

## MVP Scope

1. **Prototype:** one level with mugs, plain vases and cushions. If the shot isn't fun, fix that before adding anything.
2. **First release:** all the targets above plus the glass dome, 10 handmade levels, levels that unlock in order, one to three stars for using fewer yarn balls, instant retry, sound, and a public link that works with mouse and touch.

## Not Doing (and Why)

- **Falling objects:** they make results feel random.
- **Level editor:** a good second release (levels stored in a link), but pointless until the shot is fun.
- **Yarn that stays in the level as a bounce surface:** the most original mechanic considered, but the hardest to tune. A later experiment.
- **Accounts and leaderboards:** friends can share screenshots.
- **More ammo types:** one yarn ball keeps the focus on aim.
- **Humans or furniture as targets:** they break the scale.
- **Slowdown numbers or a tutorial for weights:** if the weights need explaining, the art is wrong.

## Open Questions

None that block the prototype. The speed-loss values and the preview length get settled by playing it.
