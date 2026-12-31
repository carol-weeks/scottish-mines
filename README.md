# Scottish Mines

A block-building adventure in a Scottish castle, for blind and sighted players.

Dig, gather, craft and build with blocks. Shear sheep, milk Highland cows, bake bannocks, tickle bogles, feed a shy loch monster, and answer questions to open the castle gates. Ten levels lead from the green glen to the Crown Chamber. After that, or before it, Free Build gives you every block for free.

Scottish Mines is an original game. It is not made by, or connected with, the makers of any other block game.

## How to get it

- Linux: `curl -fsSL https://raw.githubusercontent.com/sona-groop/scottish-mines/main/scripts/build-linux.sh | bash`
- Or download ScottishMines-Linux-Installer.sh from the release page, and run: `bash ScottishMines-Linux-Installer.sh`
- Windows: ScottishMines-Setup.exe on the release page.
- Android: ScottishMines.apk on the release page.
- Any web browser, iPhone too: https://sona-groop.github.io/scottish-mines/

## Tutorial

The game has a tutorial that you play: 13 short lessons in a quiet meadow. Choose it when you start, or from the main menu. This is the same thing in writing.

1. Walk. The Up arrow, or W, is one step forward. The Down arrow, or S, is one step back. Each step is one block.
2. Turn. The Left and Right arrows turn you. You hear which way you face and what is ahead.
3. Look around. L tells you what is ahead, left, right, behind and under you.
4. Listen. R tells you what is near and where it is.
5. Find a tree. N opens the Finder. Choose Pine log.
6. Walk there by yourself. Press J. B tells you where your target is, and a ping comes from its side.
7. Dig. X digs the block in front of you.
8. Craft. C opens the crafting page. One log makes four planks.
9. Choose what you hold. Use the comma and period keys, the numbers 1 to 9, or E for the whole pack.
10. Build. P puts down what you hold: first in front of your feet, and then on top of that.
11. Look up and down. Page Down once looks at the ground ahead. That is how you build bridges.
12. Answer a question stone. Find it with N, walk there with J, and press Enter.
13. Open the gate. When your goals are done, the Gatekeeper asks you questions, and right answers open the gate.

Your first ten minutes in the castle: dig 4 pine logs. Turn 2 of them into planks. Make a workbench and put it down with P. Make sticks. Stand near the workbench and make a wooden pick. Now you can dig stone.

## All keys

- Up arrow or W, Down arrow or S: walk. Left and Right arrows: turn. A and D: step sideways.
- Space: climb or jump. Z: climb down. V: fly, in Free Build.
- X: dig, or shoo a bogle. P: put down. Enter: use, open, talk, shear, milk, sleep.
- N: Finder. J: walk to the target. B: where the target is.
- L: look around. R: what is near. I: where am I. Page Up, Page Down and Home: look up, down and ahead.
- E: pack. C: craft. Comma, period and 1 to 9: choose what you hold. F: eat.
- O: what can I do here? G: goals. T: hint. H: health. Q: Hamish's question. K: builder's book, in Free Build.
- Escape: go back, or the game menu. F1: help. F2: voice. F3: sounds. F5: hear it again. Control and S: save.

Every key is also a button on the screen, for phones and for the mouse.

## Sign in and save progress

Make a profile with your name, and a password if you like. The game then saves by itself, and Control and S saves at any time. The tab Sign In and Save Progress has everything in one place. If you start as a guest, you can sign in later and keep your game. Everybody at the same computer or phone has their own game. Nothing is sent anywhere.

## The voices

All voices are natural Piper voices that work without the internet, on Linux, Windows and Android. A Scottish voice, Alba, tells the story. Hamish the ghost piper and the Gatekeeper have a man's voice. In a plain web browser, the voice of your device talks instead. See VOICES.md.

## Voice cues

The voice helps you by itself while you play. After a soft double note, it says which key works on the thing in front of you, if you are getting closer to your target, how far your goals are, and when you have everything to make something. It warns you about low health, the evening, and a bogle at your side. Press O at any time to hear what you can do. In Settings, choose some cues, all cues, or none.

## Made for everybody

- Nothing hurries you. Time only passes when you do something.
- Every move is spoken, and sounds come from the left or the right.
- The Finder and automatic walking mean that you never have to search in the dark.
- Sighted players see the castle in 3D. There is large text, high contrast, black lines around blocks, and a switch for smooth movement.
- Peaceful, Adventure and Brave modes, and easy, medium and hard questions.
- A wrong answer costs nothing. You hear the right one, and a fact to remember.

There are 360 questions in 24 subjects, such as castles, clans, music, mines, the sea, space, animals and everyday science.

## For developers

The game is in `www`: `world.js` (blocks, recipes, levels), `trivia.js` (questions), `keep.js` (the rules), `scene.js` (the picture), `sounds.js` (every sound, made by the app in 48,000 Hz stereo, saved as 24-bit files on Linux). `linux` is the GTK 3 app, `www/app.js` is the web, Windows and Android app.

Test: `node tests/test_keep.js 4`. A robot plays the tutorial and all ten levels, with the same keys a person uses.

## License

Copyright (C) 2026 Carol and Josh (jhdrummer3). GNU Affero General Public License, version 3 or later. See LICENSE.
