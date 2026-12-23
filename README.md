# Chronicle of Bohemia

Digital companion for the KCD2-inspired RPG Monopoly campaign (2–4 players).

Open `index.html` in a browser. No install or build step; everything is saved in that browser's local storage, and you can save or load the whole game as a `.json` file from the footer.

## Two ways to play the map

Choose at setup where the map is:

- **On a screen:** a PC or TV shows the big Silver Road map (`board.js`) with a QR code. Players scan it, type their name and appear on the table screen with a "phone connected" dot. Press **Start the journey**. On your turn your phone rolls 2d6 (or takes your real dice total), your token walks along the road on the big screen (it shows your step number and leaves a trail of rings), and you draw a scenario card. Each phone shows that player's Groschen, Glory, clues, weapon and armour.
- **On the table:** play on the printed map with real pieces. Phones can still join through *Play together live*, roll and draw cards; they tell you how many steps to move and which step to land on. Open **Map tracker** on a PC to follow everyone's position on the same map, and use *Move a token by hand* to match the table.

The board is one loop of 180 blank steps (every tenth has a double ring), about 26 turns per lap with 2d6. Steps carry no actions on purpose: the scenario cards decide what happens. On the PC each token shows its step number, each player's last move is drawn as a trail of rings, and the map zooms in on whoever's turn it is (*Show the whole map* zooms out). The table screen can print the map or download it as SVG, and the same drawing is used for both modes.

## What it tracks

- **Campaign status (shared):** Chapter I, II, III, then Success or Unresolved.
- **Glory (personal):** each player's total, awarded for new clues (automatic), significant quest contributions, tournament wins and character achievements. Rent and property never earn Glory.
- **Clues (shared evidence):** who found each clue and in which chapter. At the finale each unspent clue can be spent once for +1 on the final check, with all bonuses capped at +2.
- **Armoury:** a round counter; every 3rd round the merchant opens and players trade up from the starter Hunting Sword and Padded Gambeson to KCD2 weapons and armour.
- **Combat:** tournament bouts and fights against foes, two rolls per swing (d20 slash, then weapon damage dice), with the odds, the maths for every roll and one-tap Glory for a tournament win.
- **Treasury:** starting and current balance per player, event money gained and lost, quest rewards, merchant purchases, gear sold back and other costs.
- **Finale:** the campaign result is announced first; the Champion of Bohemia (most Glory) is named only if the party succeeds. Copy a summary or download the ledger as CSV for the post-game review.

Every action is written to the Chronicle tab and can be undone.

## Tuning the game

- `gear.js`: weapons, armour, foes, the starter kit and every combat rule (dice, hit target, HP, crits, merchant frequency, sell-back share).
- `cards.js`: the scenario card deck.
- `board.js`: the map, the number of steps, the dice and the route. Changing `STEPS` or `ROUTE` redraws both the screen and the printed map; `npm test` checks that no steps overlap.

`npm test` checks the scripts and runs the combat maths tests in `test/`.

## Hosting on GitHub Pages

Settings → Pages → Deploy from a branch → `main` / root.
