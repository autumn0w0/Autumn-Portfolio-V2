# The Forgotten Kingdom

Akhilesh Damke's portfolio as an isometric dark-fantasy RPG, built to the PRD in `prd.me`. Built with Three.js and Vite.

**Status:** all six locations are built: the Ashen Camp (About me), the Forgotten Dungeons (Projects), the Forge of Creation (Skills), the Hall of Echoes (Experience), the Academy of Knowledge (Education) and the Eternal Gate (Contact). Everything is also readable on one page in the **Portfolio Overview** (`/#overview`).

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Deploys to Vercel or Netlify as a static site with no extra config.

## Road trials (in progress)

Your build has four slots: a **weapon** (Forge road), a **spell** (Academy road), a **relic** (Dungeons road) and an **accessory** (Hall road). Before any trial you need a weapon: the **Ashen Dagger** is stuck in a stump beside the bonfire. Press E to take it; it then shows in the wanderer's left hand and is your basic attack (quick stabs, two per slime). Walking a trial road unarmed turns you back with a hint. Gear won from a trial replaces the dagger in hand and its attack. You can swing your weapon anywhere, not only in trials. Each weapon has its own animation (stab, slash, overhead cleave, jumping slam, throw, staff thrust, bow draw, tome cast), defined in `STYLES` in `src/world/player.js`; weapon models live in `src/world/gear.js`.

Each road out of the camp is guarded by a short challenge; the location stays locked until you beat it. After one failed try a **Let me through** option appears (no reward), and the Portfolio Overview always shows everything. Win, and you earn **one** reward from that part of the portfolio. There's no pop-up: you walk on into the location and claim it there, so you read what you're choosing. In the Forge, each pedestal's panel has **Take the …** (the smith tells you so too); in the Hall, the echoes in the alcoves offer their accessory when you talk to them, or from their full record. One win, one claim; until you claim, the camp's signpost reminds you a reward is waiting. Want a different one? A cleared road's signpost has **Face the trial again**, and the bonfire's Travel list has **Retry trial**: a retrial is **harder** (every enemy has 50% more health and moves 20% faster; the Ember Pass sends more imps and two brutes at the end; the Cloister lasts 70 seconds instead of 55, with extra wailers and a second revenant). Win again and your new pick **replaces** the old one in the same slot (one weapon, one accessory; rewards never stack). Skipping a retry with Let me through keeps what you had; each one changes how you fight, so every run can be a different build.

- **Forge road: The Ember Pass** (built). Three waves of ember spawn: hopping slag slimes, lunging imps and a ground-slamming brute. Reward: one of your skills as a **weapon** (longsword, greatsword, staff, bow, maul, chakram, twin daggers, tome, shuriken or kunai), each with its own attack. Defined in `GEAR` in `src/game/build.js`.
- **Dungeons road: The Trapped Descent** (built). A wide S-shaped crypt path (each stretch 6 tiles across: three 2×2 spike blocks), zig-zagging up the screen in five long stretches to a glowing door, and every stretch mixes traps: **spikes under swinging blades** (→), **fire vents over spikes** (↑), **boulders rolling up behind you through fire vents** (←, one alcove), **blades over spikes** again (↑), and a finale of **boulders from the door, spikes and blades** (→, two alcoves). Spikes fire in a checkerboard of 2×2 blocks (tiles glow before they fire), vent mouths flicker, and each blade's shadow on the floor shows where it will cut. Walking straight through without dodging costs about 13 to 15 hearts, so read, time and dash. Reward: a **relic**, one per project, claimed in that project's chamber from its panel, used with **Q**: Rala.ai's *Duelist's Mirror* (a parry that blocks the next hit and stuns everything near you), PulseBoard.ai's *Pulse Lantern* (knocks back, hurts and stuns), Pneumonia's *Healer's Vial* (heals two hearts). A hard retrial runs every trap 30% faster and sends boulders more often. The path is laid out as cell rectangles (`RECTS`) and the traps as lists in `buildTrialDungeons`, so any stretch can take any trap. Defined in `RELICS` in `src/game/build.js`; the arena is `buildTrialDungeons` in `src/world/trials.js`.
- **Academy road: The Rune Archive** (built). A round candlelit library with six rune plates around a lectern. Each round the plates flash a sequence (the rune also floats over the lectern); step on them in the same order (3, then 4, then 5 runes) while **inklings** scuttle at you and **page-flyers** circle and throw paper darts. A wrong rune costs a heart and plays the sequence again. Reward: a **spell**, a second attack on **F**, learned from the piece of the Academy that holds it: the B.Tech tome's *Arc of Insight* (lightning leaping through up to four enemies), the AWS ML Foundations scroll's *Cloudburst* (a storm that strikes everything inside, again and again), the Google Data scroll's *Data Stream* (a piercing beam), the AWS Data Analytics scroll's *Query Snare* (a cone that roots enemies) and the research paper's *Summon Familiar* (a chatbot familiar that fights beside you for ten seconds), the HSC tome's *Scholar's Ward* (blocks the next two hits within five seconds) and the SSC tome's *First Lessons* (five homing sparks). A hard retrial: sequences of 4, 5 and 6, quicker flashes, more ink and paper. Defined in `SPELLS` in `src/game/build.js`; the arena is `buildTrialAcademy` in `src/world/trials.js`.
- **Hall road: The Restless Cloister** (built). A moonlit cloister of graves around a glowing font. Survive 55 seconds until the bell tolls: **wisps** drift at you and fade out of reach (they can't be hit, or hurt you, while faded), **wailers** keep their distance and throw fans of spectral orbs, and a **revenant** blinks in beside you and swings its scythe after a warning circle. Reward: choose an **accessory**, one offered by each of the 8 jobs in the Hall's alcoves (newest first; the one you wear is marked). A job added later with no accessory of its own offers a plain keepsake (+2 hearts) until you give it one in `ACCESSORIES`. Accessories come from your experience (passive effects: passive healing, extra hearts, half damage, a second chance…), worn on the wanderer (shoulder plates, talisman, ring, buckler or boot cuffs). Defined in `ACCESSORIES` in `src/game/build.js`; the arena is `buildTrialHall` in `src/world/trials.js`, the ghosts are in `src/world/enemies.js`.
- **Gate road: The Last Watch** (built), the final battle, in **three stages** on a wide moonlit terrace before the Eternal Gate (the way out is sealed while you fight). **Stage 1, the Dragon:** it breathes fire along rows and columns (they glow red first), rains fireballs onto warning circles, summons ember spawn, and now and then lowers its head to the terrace: strike it then for double damage. **Stage 2, Autumn**, the masked wanderer from the bonfire: twin daggers (a double stab after a warning cone), black magic (a fan of dark bolts, and a shadow burst up close) and glowing green skulls that home in on you. When he falls, the fight pauses for a conversation: he was never trapped here, he was waiting for someone worthy, and his real name is Akhilesh. **Stage 3, Akhilesh** (buffed: more health, faster): he fights with **everything you did not choose**, every other weapon, spell, relic and accessory passive. Win and the gate opens on the ending; Autumn and his cats are gone from the camp for good. **Secret ending:** arrive with nothing but the dagger from the fire and Akhilesh wields the whole arsenal; beat him for *Nothing but the Ember*. Achievements: *Akhilesh Falls* and the secret *Nothing but the Ember*. Dying at any stage starts the Last Watch again from the dragon. The arena is `buildTrialGate` in `src/world/trials.js`; what Akhilesh gets is `autumnArsenal()` in `src/game/build.js`.

## Controls

| Key | Action |
|---|---|
| WASD / arrows | Move |
| Shift | Sprint (dash in trials) |
| Space / J | Attack, anywhere, once you have a weapon |
| Q | Use your relic (cooldown shown under your hearts) |
| F | Cast your spell (cooldown shown beside the relic) |
| E | Interact |
| Esc | Pause / close |
| Mouse wheel | Zoom (limited) |

On phones, touch the left half of the screen to move, and tap the prompt to interact.

## What's in the camp

- **The Ashen Dagger** in a stump beside the fire: your first weapon, needed for the road trials
- **The Résumé Works** in the upper left: a steampunk shop (copper roof, turning cogs, steam, a boiler), with the old robot spider still walking its beat outside. Step up to the counter to view or download each résumé. The list is `resumes` in `src/content.js`; the PDFs live in `public/resumes/`
- **Volleyball court** at the bottom of the camp, where Sir Wade and Monsieur LeBeau play
- **Training yard** in the lower-left corner, between the Academy and Dungeons roads: a straw dummy and an archery target to try your weapon on. They wobble and show the damage of each hit, and never break
- **Autumn** on his log by the fire, with his cats Bober Kulba (black) and Snowbell (white). He has his own lines; the bonfire has the intro
- **Bonfire:** the About panel (bio, focus, what you're seeking, links) and the Travel list
- **Snorlax** (`public/companion.png`), asleep by the fire, with the "Why Snorlax?" story
- **A hidden note** in the north-west ruins (a fun fact)
- **Signposts** on the five roads, with distant landmarks of the Academy, Forge, Dungeons, Hall and Gate

## The Forgotten Dungeons

Follow the west road out of the camp and walk into the mist (or use Travel at the bonfire). Stairs lead down into an entry hall with a **chamber index** tablet that lists every project. Three chambers loop around the hall, one per project:

- **I · Rala.ai**, the Duelist's Arena: a hovering crystal over a sunken ring
- **II · PulseBoard.ai**, the Vault of Living Charts: bars of light rising from a rune table
- **III · Pneumonia Classification on TPU**, the Healer's Sanctum: a lightboard showing a ribcage scan

Each project panel shows only the fields you've filled in for it in `src/content.js`: `problem`, `solution`, `tech`, `features`, `challenges`, `results` and `image` (a screenshot path in `public/`). Climb the stairs in the hall to go back to the camp.

## The Forge of Creation

Follow the east road out of the camp. Inside the workshop the smith works at the anvil in front of the great furnace. Every skill is a weapon floating above its own pedestal: Intelligence (blue) and Arcane Arts (violet) on the left, Engineering (amber) and Craftsmanship (green) on the right. Walk up to a pedestal and press E to read that skill.

Pedestals come from `forgeStations` and `skills` in `src/content.js`. Each skill can take a `level` (a word you choose, shown as a badge) and `related` project keys (shown as buttons that open the project). No numeric ratings, as the PRD asks.

## The Hall of Echoes

Follow the south road out of the camp. A round hall with a glowing pool at its centre and eight alcoves around it. Each alcove holds one of your eight most recent jobs as a small scene with a glowing ghost at work (a desk of monitors, a chalkboard of formulas, a gaming rig, a rail of printed shirts…), labelled with the company name. The newest stands at the top under the rose window, and older ones sit further round each side.

The room never grows: when you add a job to the top of `experience` in `src/content.js`, it takes the top alcove and the oldest alcove's job pulls up a stool at the **Freelancing** table, where older jobs sit as ghosts with a drink in hand, still labelled and still talkative. Change `SLOTS` in `src/world/hall.js` to use a different number of alcoves.

Talk to a ghost (E) and it tells you about the job in two short lines (`echo` in `src/content.js`); **Read full record** opens every role with dates and responsibilities, with Earlier / Later buttons. The Book of Echoes by the door lists everything, most recent first. Scenes are matched to organisations by name in `src/world/hall.js`; a new organisation gets a plain writing desk until it has its own scene.

## The Academy of Knowledge

Follow the north road out of the camp. A tall library: each stage of `education` is a glowing tome floating over its own lectern (oldest on the left, the newest larger), `certifications` hang as wax-sealed scrolls on the back wall, and `research` rests as a scroll on the central pedestal. The Archivist by the door explains the room and can open the whole archive at once. Education entries can also take `coursework` and `achievements` lists in `src/content.js`.

## The Eternal Gate

Follow the north-east road out of the camp (it runs diagonally, so hold up and right together). A moonlit plaza at the edge of the kingdom, in front of a vast gate between two towers. The Guardian carries the contact letter: email (with a copy button), LinkedIn and GitHub. Résumés are at the Résumé Works in the camp. Push the gate itself and its doors swing open onto morning, with a closing thank-you and the same links.

## Layout

```
src/
  content.js         all portfolio text, links and locations (edit this to change content)
  main.js            renderer, isometric camera, game loop, interactions
  world/geo.js       palette, noise, screen-space placement, mesh batching
  world/props.js     low-poly props (trees, ruins, tent, noticeboard, bonfire…)
  world/camp.js      the Ashen Camp: terrain, props, lights, characters, landmarks
  world/dungeons.js  the Forgotten Dungeons: hall, three project chambers
  world/forge.js     the Forge of Creation: furnace, smith, a pedestal per skill
  world/hall.js      the Hall of Echoes: a ghost and a scene per job, the Book of Echoes
  world/academy.js   the Academy of Knowledge: tomes, certificate scrolls, research, the Archivist
  world/gate.js      the Eternal Gate: the plaza, the opening gate, the Guardian
  world/trials.js    road trial arenas (the Ember Pass, the Restless Cloister, the Trapped Descent, the Rune Archive, the Last Watch)
  world/enemies.js   enemy models and behaviour (ember spawn, ghosts, ink and paper)
  game/combat.js     attacks, dash, hits, projectiles, enemy AI loop
  game/build.js      rewards, gear effects, trial progress
  world/player.js    the hooded adventurer and its animations
  world/effects.js   fire, embers, ash, mist, glows
  game/state.js      quests, achievements, progress and save
  game/input.js      keyboard and touch joystick
  ui/ui.js           HUD, quest tracker, panels, dialogue, toasts, Portfolio Overview
  ui/panels.js       HTML for every panel
  ui/icons.js        small line icons
```

## To do before launch

- Fill in the project details in `src/content.js` (problem, solution, tech, features, challenges, results, screenshots)
- Rewrite `bio`, `focus` and `objectives` in `src/content.js` in your own words (they're drafts)
