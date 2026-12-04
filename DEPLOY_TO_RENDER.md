# THE NEW COMMONWEALTH — RENDER DEPLOYMENT GUIDE (v3)

This is a **Node.js web service**, not a static website. It hosts the public presentation, private phone voting, QR-code room links, and in-memory council rooms in one application.

## Before you begin

You need a Render account (https://dashboard.render.com) and a GitHub account (https://github.com). You will **not** upload the ZIP directly to Render. Render deploys this kind of application from a source-code repository, or from a supported container image.

Extract `The_New_Commonwealth_Render_v3.zip` on your Mac. The extracted folder should have these files **at its top level**:

- `server.js` — the application server
- `package.json` — Node setup and start command
- `package-lock.json`
- `render.yaml` — optional Render configuration
- `public/index.html` — facilitator and public-screen interface
- `public/vote.html` — private phone ballot
- `vendor/QRCode/` — bundled QR-code generator
- `social_outcomes_authoring.json` — editorial reference for future changes

The editor reference JSON is **not loaded at runtime**: the current reports are bundled into `public/index.html`. Editing the JSON by itself will not update a deployed game.

## Method A: Update your **existing** Render deployment (recommended)

1. At https://dashboard.render.com select your **existing New Commonwealth Web Service**.
2. Open **Settings**. In the repository/source area, identify the GitHub repository and branch connected to your service. Note the repository name; do **not** create a second service if you want to keep the same URL.
3. Open that repository at https://github.com. Before changing anything, save the earlier working version: use GitHub's commit history, create a backup branch, or download a repository ZIP.
4. In the repository's root, choose **Add file → Upload files**. Drag the **contents** of the extracted folder into the uploader, preserving `public/` and `vendor/` subfolders. Do not upload only `The_New_Commonwealth_Render_v3.zip`; Render needs to see `server.js` and `package.json` in the repository root.
5. Review the list of changed files. You should see a replacement `public/index.html` plus `server.js`, `public/vote.html`, `package.json`, and the other project files. Commit the changes with a message such as `New Commonwealth v3: social outcomes and split results`.
6. If **Auto-Deploy** is enabled, Render usually begins a deploy when the commit reaches the connected branch. Otherwise, return to the Render service and choose **Manual Deploy → Deploy latest commit**.
7. Open **Deploys** or **Logs** in Render and confirm that the new deploy succeeds and the server has started. If the service's settings are wrong, set the **Build Command** to `npm install` and **Start Command** to `npm start`. Runtime/language should be **Node** and the **Root Directory** should be blank if the files are at the repo root.
8. Open your existing `https://YOUR-SERVICE.onrender.com` address. You should see the facilitator's screen. Refresh it, and start a **new** council session after deploying: in-memory rooms from the old server will not survive a deploy.
9. Test everything listed under **Pre-event checklist** below before bringing in a real group.

**If GitHub web upload does not show the correct folder tree:** Use GitHub Desktop instead. Clone the repository, copy the new files into the cloned repository root (replace the older files), commit, and **Push origin**. That is safer than creating accidental `game-folder/game-folder/public/` nesting.

## Method B: Create a **new** Render service

1. At GitHub create a new repository, e.g. `new-commonwealth-council` (private is fine when you connect your GitHub account to Render).
2. In the repository choose **Add file → Upload files**, and upload the **contents** of the extracted game folder. Preserve the `public/` and `vendor/` directory structures; `server.js` must be in the repo's top level. Commit the upload to `main`.
3. At https://dashboard.render.com click **New → Web Service** (not Static Site), select GitHub as your source, and authorize access if requested.
4. Select the new repository and its `main` branch.
5. Enter these settings:

   | Render field | Value |
   | --- | --- |
   | **Service name** | `new-commonwealth-assembly` or another available name |
   | **Language / Runtime** | `Node` |
   | **Branch** | `main` |
   | **Root Directory** | leave empty |
   | **Build Command** | `npm install` |
   | **Start Command** | `npm start` |
   | **Health Check Path** | `/api/info` (if offered) |
   | **Environment Variables** | none required |
   | **Plan** | Free for beta tests, paid for a more dependable event |

6. Click **Deploy Web Service**. Wait for Render to show a successful deploy and running web service. Render assigns a URL ending in `.onrender.com`.
7. Visit that address in Chrome. The facilitator/game host screen is at `/`; the phone ballot is at `/vote?room=ROOMCODE` once a lobby exists.
8. Use the test steps below.

## Pre-event checklist

1. Open the hosted game on the host laptop and select **PHONE COUNCIL · LIVE LOBBY**.
2. Click **CREATE PHONE LOBBY**. Confirm there is a room code and visible QR code.
3. Open **OPEN PUBLIC DISPLAY** in a second browser window or tab. Move it to the overhead presentation screen if using a projector. The projected window has **LAWBOOK**, **BACK**, **FORWARD**, **LIVE**, **JOIN QR**, and **FULLSCREEN** controls.
4. On two phones, scan the QR code. Both should open the same hosted `/vote?room=...` address and be able to join with different names. **Do not** scan a QR code from an old session.
5. Start the presentation. Check the introduction order: veil of ignorance → survivors' council → consequences → first scenario.
6. At the scenario, start the **one-minute public discussion timer** and verify its countdown.
7. Have all joined phones vote. Individual votes must stay hidden on the public display until the tally is revealed. A unique highest tally wins even when it is below half. A tie for first triggers a runoff.
8. Advance through the results: **vote tally → Screen 1/2 (five point changes) → Screen 2/2 (three positive and three negative social outcomes)**. Both report screens should appear on the public display, and the year, population, and settlement visuals should update.
9. Open the **public Lawbook** and check the enacted law and human outcomes. Try **BACK**, **FORWARD**, and **LIVE**.
10. For an extended test, check Year 2–5 unanimous amendments, the Year 3 council membership vote, and **Leave Council**. A seven-to-one amendment vote must fail.

## Important limitations

- **Do not treat a free Render service as reliable session storage.** Free services spin down after 15 minutes without inbound traffic and can restart; this game's room roster and ballots exist only in server memory. A restart or redeploy destroys those server-side sessions. Even a paid always-on web service can restart. The application does not yet have a persistent database for restoring live rooms or ballots.
- The host browser stores part of the game locally. After a server restart, **start a new phone lobby** rather than relying on an old browser session.
- Keep the room QR/code within the intended group. Anyone holding a valid room link can attempt to join until the room is closed to arrivals during voting; there are no individual accounts or identity verification.
- The simulation contains **fictional** statistics and moral tradeoffs; the results are written scenarios, not political endorsements or social-science predictions.
- Do **not** select Render **Static Site**. The game needs Node.js to tally ballots and serve room QR codes.
- Only run a single server instance for an event. The current `rooms` map is in process memory and is not shared between multiple independent instances.

## Troubleshooting

**Render says `package.json` is missing:** The repository is probably nested one folder too deep. Put `package.json`, `server.js`, and `public/` at the configured Root Directory, or update the Root Directory accordingly.

**The web page loads but QR/phones fail:** Make sure you deployed as a Web Service with `npm start`, not a Static Site. Open `https://YOUR-SERVICE.onrender.com/api/info`; a healthy server responds with JSON. Start a fresh lobby, then scan the **new** QR code.

**Phones cannot connect:** Make sure they open the full `https://...onrender.com/vote?room=...` link. A QR code pointing to `localhost` or `192.168...` belongs to a local-network build rather than the hosted room; use the Render-hosted session.

**A public window looks disconnected:** Keep the facilitator and public display open in the same browser profile on the host laptop; use the facilitator's **OPEN PUBLIC DISPLAY** link. Try **RECONNECT** on the public screen. Never show the host private ballots on the projection.

**The host is stuck after a deployment:** Refresh the hosted host page, select a new lobby, and start a new game. A Render redeploy ends the old room.

## Official documentation

- Render Web Services: https://render.com/docs/web-services
- Render Node.js examples: https://render.com/docs/deploy-node-express-app
- Render's free-service limitations: https://render.com/docs/free
- GitHub upload files: https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository
