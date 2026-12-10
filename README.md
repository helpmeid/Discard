# Discard

A Discord-style chat app that is **fully peer to peer**. There is no server: download `index.html`, open it in Chrome, and chat.

**Version 6.6.1**

## How to play

**Easiest (auto-updating):** download just [`discard-loader.html`](discard-loader.html) and open it in Chrome. It fetches the latest Discard from GitHub every time, so you never re-download to update. Keep using the same copy of that file so your saved data stays in the same place.

**Offline copy:** download the zip of this repository, unzip it, and open `index.html` (keep all companion JavaScript files and images beside it, including all six current Oakhaven JavaScript modules and `game-time.js`).

## Run a local test server

To test the app over HTTP, open a terminal in the project folder and run:

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

Then open [http://localhost:8000](http://localhost:8000). Stop the server with `Ctrl+C`.

## Using it

Unread chats show a red count in the chat list and a red dot on the browser tab icon. Press **Pin** in a chat's header to keep it at the top of your list.
Enable **Message notifications** in Settings to see incoming message alerts while a game is covering your chat.

1. Open `index.html` and choose a saved profile, or select **Add profile** (username and optional display name). Profiles are local to this device and do not use passwords; anyone with access to the browser can open them. If a profile is already active in another tab, choose **Switch to this profile** to take it over.
2. Open **Friends** and copy your **friend code**. Send it to a friend, and paste theirs into "Paste a friend code".
3. They accept the request, then you can message, reply to messages, send files (up to 30 MB), images and GIFs, and make group chats. New accounts get a six-character friend code like `ab12cd` (the old `dsc-` prefix is hidden, and still accepted if pasted).
4. Click anyone's picture or name to set a **nickname** that only you see. Group owners can set a group picture. Every message shows its sender's picture, name and @username.
5. Settings has **Disguise tab as Minga**, which changes the browser tab's title and icon.

Group owners can use **Manage group** to add friends, remove members, transfer ownership, or delete the group. Other members can leave. Cancel a pending outgoing friend request with **Delete** in the chat list or **Cancel** in Friends. Use **Unadd** in Friends to remove a friend from both friends lists and delete the direct chat history on both devices; if the friend is offline, the removal waits on your device until you reconnect and both apps can communicate. You can delete your own messages; deletion is sent to chat participants who are online.

Messages travel directly between browsers (WebRTC via [PeerJS](https://peerjs.com), which uses a free public service only to introduce peers). Group messages are sent to each member separately: online members receive them right away, while messages for offline members stay queued on the sender's device and are delivered when the sender and recipient are both online. The sender must open Discard again for queued messages to continue delivering; there is no always-on server to deliver them while the sender is offline. The delivery status shows how many group members have received each message.

Because there is no central server, offline members may retain an older copy until they reconnect. The group owner queues membership changes and group deletions locally and sends them when members reconnect; message deletions are sent only to online chat participants.

## Garlic Fone

Open any chat, press the **+** at the left of the message bar and choose **🧄 Garlic Fone** to invite everyone in it to a telephone-pictionary game (2-8 players). Everyone writes a phrase, then the chains rotate: draw what you read, describe what you see, and so on. At the end each chain is revealed step by step. The host picks the number of rounds in the lobby (one per player by default, or 2 to 12; extra rounds loop the chains back around) and sets the time limits (presets or custom seconds per round type, or no limit; defaults are 40s to write, 90s to draw, 45s to describe) and a countdown bar shows the time left, and a step bar shows how far through the game you are. When time runs out your work is submitted automatically. The drawing pad has a fill bucket, an opacity slider and an eraser, and **Ctrl+Z** undoes and **Ctrl+Shift+Z** redoes (Cmd on Mac). Leaving mid-game asks for confirmation, and closing or reloading the tab always asks "are you sure?". The host's browser runs the game, so everyone must stay online, and invites only reach people who are online. The host can **Skip waiting** for slow players.

## Games


### Block Mystery

Launch **Games → Play Block Mystery**. Play solo with NPCs, or host a lobby and share its five-letter code with up to 11 other players. Hosts can fill vacant seats with NPCs or start with three or more human players. Keep the host tab open while the lobby is active. Players who join an active round spectate until the next vote.

The Murderer tries to eliminate everyone. The Sheriff can stop the Murderer, but is eliminated for shooting an Innocent. Innocents win by surviving the timer or by recovering the dropped gun and stopping the Murderer. Between rounds, vote for one of three original arenas. The catalog includes 42 arenas inspired by the regular, retired, and seasonal settings in the [community roster](https://rblxguide.com/games/murder-mystery-2/maps).

Move with WASD or the arrow keys and jump with Space. Right-drag to orbit, scroll to zoom into first person, or press Shift to lock the camera over your shoulder. Press 1 or select the tool slot to equip or holster. Click to aim and attack with the equipped weapon. On touchscreens, drag from the lower left to move, swipe the arena to orbit, pinch to zoom, and tap Jump or Attack. The Locker saves clothing, hair, faces, accessories, weapon skins, effects, and the graphics setting per local Discard profile. All skins and effects are available immediately. Collected coins are saved with the profile.

Run the round-logic suite with `node tests/block-mystery.test.cjs`. Run the Playwright browser check with `node tests/block-mystery.browser.cjs` against a server on port 3000, or set `BM_URL` to your local Discard URL. The browser check uses two profiles and a controlled multiplayer transport. Set `BM_LIVE_NETWORK=1` to use public PeerJS and WebRTC, or `BM_CHROMIUM` to select a Chromium executable.


**Oakhaven is a private demo.** Open the existing Discard loader, choose **Games → Play Oakhaven**, and enter **1423**. Choose one of six local worlds, or create a solo, couch or online world. The campfire lets you change equipment and gather your party before loading. Online worlds require both players to join, ready up and finish loading; a remaining player waits at camp if their companion leaves.

The sequel-style revision adds regenerating arrow charges, stamina-limited combat, jumping/heavy landings, a character-preview equipment screen, quick inventory, clearer block-built characters, shared multiplayer story scenes and five discoverable medieval waystones. The Watchtower and open woodland region preserve their own progress between visits. Save cards have visible delete buttons with confirmation. Camp arrows now move and expire correctly; the arrow counter sits above the health/ability HUD. Larger, brighter text, stone perimeter walls, surrounding terrain, a restaged opening and jointed combo/bow animations improve readability and presentation. The full 8–10-hour campaign remains planned. [OAKHAVEN-DEMO.md](OAKHAVEN-DEMO.md) records current scope, controls and verification.

Mouse play uses left-click movement/attack/interaction and right-click charged arrows. Space jumps, Q heavy-jumps, R dodges, E drinks a potion, and 1/2/3 use abilities. I or Tab opens equipment; hold I for quick equipment. M opens the map. Mouse/keyboard gameplay keeps the pointer visible. Controller activity hides it only over the world. WASD movement is enabled by default alongside click-to-move, including for older saves. Configurable split-keyboard couch controls remain available.

The equipment screen has seven gear slots, item artwork, power/stat comparisons and a 3D preview. Quick equipment leaves the other couch player moving. Six saves are per local Discard account/browser, not cloud-synced. Compatible earlier rebuild checkpoints import into a separate named world; old save keys are kept. Both online friends need this revision (protocol 11). There is no host migration or automatic online reconnect yet.

Event Horizon and the other games are unchanged. Uno and embedded chat games stay in the chat's **+** menu. Main-game playtime remains per account/browser and counts active foreground play; Oakhaven excludes menus, its prologue, waiting and defeat.

The **loader file is unchanged**. Its real script assembly and cache fallback pass adapter tests with the new game modules. A previous warning about the loader's script-ending string was caused by an incorrect regular-expression check and has been withdrawn. Browser/GPU appearance, sound, physical controllers, real two-device WebRTC and Chromebook FPS still need manual verification. High detail supports up to 1440p; low graphics reduce resolution and disable shadows, with automatic defaults for smaller devices.

Run checks with `node --test tests/*.test.cjs` (Node 22+, no dependencies). The current suite has 114 checks, including retained prototype regressions. `tests/oakhaven-rebuild-browser.html` is a synthetic-account manual graphics fixture; the product entry remains the existing Discard loader.

## Other chat games

Open a chat, press **+**, and choose **🕵️ Impostor** or **🎨 Sketch & Guess**. Games open in a small panel in a corner of the screen so you can keep chatting; drag the title bar to move it to any corner, click it to collapse, or press ⛶ for fullscreen. Both are hosted peer-to-peer by the person who starts the game; players need to stay online.

**Impostor** needs at least 3 players. Everyone except one player gets the secret word. Share clues, vote for who seems suspicious, and see the reveal.

**Sketch & Guess** rotates the artist through the chat. Draw the word while others guess; the sketch is shown live, with letter hints appearing over time. Earlier correct guesses earn more points. Choose the word category and number of rounds in the lobby.

**Uno** (press **+** and choose **🃏 Uno**, 2 to 8 players) is a card game: play a card matching the top card's color or number. Skip, Reverse, Draw 2, Wild and Wild Draw 4 cards work as usual; if you cannot play, draw a card (and play it if it fits, or pass). Playing your second-to-last card announces "UNO!". First to empty their hand wins. The host's browser holds the deck and everyone's hands, so players need to stay online.

**Uno** has house rules the host sets in the lobby: stacking draw cards (off, +2 on +2 and +4 on +4 only, or any draw card on any draw card), Wild +4 only when you have no card of the current color, draw until you can play, and the starting hand size (3 to 10).

**Hangman** (press **+** and choose **🔤 Hangman**, 2 to 8 players): each round one player secretly picks a word (and an optional hint) and everyone else guesses letters or the whole word together. Six wrong guesses lose the round. The word-picker rotates every round. You score 1 point per letter you find and 3 for solving the word; if nobody solves it the word-picker gets 2. The host's screen can see the word, since the host runs the game.

**Event Horizon** has a **🌌 One giant tree** button above the skill tree that merges every branch into a single big tree (toggle it off to go back to one branch at a time). Your upgrades are the same either way.

## Appearance

Open **Customize appearance** and choose **Custom background** to build your own look:

- 12 one-click presets (Aurora, Sunset, Neon, Mocha and more) plus a live preview.
- Solid, linear fade, radial glow, color sweep or mesh blend backgrounds, with up to three colors and an angle slider.
- **Animate fade** slowly drifts the gradient (slow, medium or fast; disabled if your system prefers reduced motion).
- Text contrast is automatic, or force light or dark text. Glass and blur sliders control how see-through the panels are.
- **Shuffle** makes a random palette, **Swap colors** flips it, and **Copy code** / **Paste code** share a theme with friends.

Everything is saved with your account.

## Discard Official

Friends panel has **Add Discard Official ✓**. It accepts you automatically and replies "Message received! Thanks for contacting Discard." to your messages (once every 20 seconds per person). It only answers while the owner has it open and unlocked.

When signed in as Discard Official, the Friends panel has an **Announcement** box that sends one message to every friend (offline friends get it when they reconnect). Other accounts never see it.

The account is verified with a digital signature, so nobody else can pretend to be it. Reserved names like "DiscardOfficial" can't be used by normal profiles.

## Your data

Everything is saved on your own computer (IndexedDB): profile, friends, messages, images, GIFs.

- Messages are never deleted on a schedule. Only if the browser truly refuses to save because the disk is full are the oldest messages removed to make room.
- Settings has **Export backup**; restore it from **Add profile** (Restore from a backup file). Clearing browser data erases your profile, so export a backup first.
- Keep one tab open per profile.

## GIFs

Built-in GIFs, your uploads and favorites work out of the box. GIF search uses GIPHY with a shared API key set by `GIPHY_API_KEY` at the top of `app.js`, so everyone can search without setup. Replace it with your own key from developers.giphy.com if needed.

## Limits

Some strict school/work networks block WebRTC, in which case friends cannot connect.

## Supabase account migration (optional)

The app remains local-first unless you configure Supabase. To create a private server backup without deleting or changing the existing local profile:

1. In Supabase, run [`supabase/migrations/001_local_account_migration.sql`](supabase/migrations/001_local_account_migration.sql) in the SQL editor. Configure email/password authentication and email confirmation in Supabase Auth, and set its Site URL/allowed redirects to the site hosting Discard.
2. Open Discard with the local profile, open **Customize**, and expand **Connect server and migrate account**. Enter the project URL and publishable anon key, create or sign in to a server login, then choose **Upload local account**.
3. Keep using **Export backup** as an independent recovery option. To restore on another device, sign in to the same Supabase login, download the private backup, then import it from **Add profile**.

The server stores a private (authenticated, but not end-to-end encrypted) backup of the current profile, friends, requests, groups, messages, and attachments. A migration does not remove local data, claim the old password-free profile for another server user, or silently resolve a duplicate server link. The backup has a 50 MB storage limit. Use a publishable/anon key only; never put a Supabase service-role key in the browser.

This migration does **not** make live messaging or presence server-backed yet. Account state remains on-device during normal use; friend requests, message delivery/history sync, online status, and typing still use the existing PeerJS/local flows. Voice, camera, screen sharing, and live multiplayer remain peer-to-peer; game rendering/physics, single-player games, AI, progress, appearance, navigation, and effects remain on-device. A production transition of those live features needs authenticated server APIs/realtime subscriptions and deployment, and is intentionally not implied by uploading a backup.
