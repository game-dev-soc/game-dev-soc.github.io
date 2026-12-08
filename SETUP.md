# Christmas Game Jam portal: setup guide

The portal comes in two parts:

| Part | Where it runs | What it does |
|---|---|---|
| **Static site** (`gamejam-static.zip`) | GitHub Pages (free) | The website: home page, sign-up, submit, arcade, game player, admin page |
| **Server** (`gamejam-server.zip`) | Cloudflare Workers (free plan) | Encrypted API, database, file storage, plays uploaded games, rate limits |

Setup takes about 20 minutes. You need:
- A free **Cloudflare** account: https://dash.cloudflare.com/sign-up
- A free **GitHub** account: https://github.com/signup
- **Node.js 20 or newer** (the LTS version from https://nodejs.org). To check, run `node -v` in a terminal.

---

## Part A: Deploy the server (Cloudflare)

**A1. Unzip** `gamejam-server.zip`. Open a terminal in that folder: in File Explorer, right-click the folder and choose *Open in Terminal*. On Mac, right-click the folder and choose *New Terminal at Folder*.

**A2. Install the tools:**
```
npm install
```

**A3. Log in to Cloudflare.** A browser window opens; click *Allow*.
```
npx wrangler login
```

**A4. Create the database:**
```
npx wrangler d1 create gamejam
```
The output includes a line like `"database_id": "1234abcd-..."`. Open `wrangler.toml` in a text editor and paste that ID over `PASTE-YOUR-D1-DATABASE-ID-HERE`.

**A5. Create the file storage:**
```
npx wrangler kv namespace create BLOBS
```
The output includes an `"id": "..."`. Paste it over `PASTE-YOUR-KV-NAMESPACE-ID-HERE` in `wrangler.toml`. If wrangler offers to add the namespace to your config automatically, answer **No**, because you've just added it by hand.

**A6. Create the database tables:**
```
npm run db:init
```

**A7. Generate the encryption keys and the admin password:**
```
npm run setup
```
This prints two values. Copy both somewhere for now:
- **SERVER_PUBLIC_KEY**: you need this for the website in Part B.
- **ADMIN PASSWORD**: this logs you in to the organiser page.

It also gives your server a random name such as `gj-k3x9q2m7`, so the server URL is hard to guess.

**A8. Edit `wrangler.toml`:**
- Set `ALLOWED_ORIGINS` to `https://YOUR-GITHUB-USERNAME.github.io`, using your real username in lowercase. Leave off the repo name and the trailing `/`.
- Check `DEADLINE`. The time is in UTC; January in London is GMT, which is the same as UTC.

**A9. Deploy:**
```
npx wrangler deploy
```
The first time, it asks you to pick a free `workers.dev` subdomain. At the end it prints your server URL, for example `https://gj-k3x9q2m7.yourname.workers.dev`. Copy this URL.

**A10. Upload the secret keys:**
```
npx wrangler secret bulk secrets.json
```

**A11. Move `secrets.json` somewhere safe**, such as a password manager or a private drive. Never put it on GitHub. Without this file you can't decrypt the teams' contact details if you ever redeploy.

**Check:** open `YOUR-SERVER-URL/robots.txt` in a browser. It should show `Disallow: /`.

---

## Part B: Publish the website (GitHub Pages)

**B1. Unzip** `gamejam-static.zip`.

**B2. Open `js/config.js`** and fill in:
- `API_URL`: your server URL from step A9 (no `/` at the end)
- `SERVER_PUBLIC_KEY`: the key from step A7. It is also in the server folder's `public-key.txt`.
- The `EVENT` details: email, room, meeting time and deadline label.

**B3. Create a repository on GitHub.** Click **+** and then *New repository*, name it (for example `gamejam`), set it to **Public**, and click *Create repository*.

**B4. Upload the files.** On the new repo page, click *uploading an existing file*. Drag in **everything inside** the unzipped static folder: `index.html` and the `css`, `js`, `fonts` and `assets` folders. Click *Commit changes*.

**B5. Turn on Pages.** Go to **Settings**, then **Pages**. Under *Build and deployment*, set *Source* to **Deploy from a branch**, set *Branch* to **main** and **/ (root)**, and click **Save**.

**B6.** Wait about 1–2 minutes. Your site is now live at `https://YOUR-USERNAME.github.io/gamejam/`.

---

## Part C: Test it

1. Open the site and click **Sign up**. Register a test team and save the **team key** it shows.
2. Click **Submit**, fill in a title and description, choose **Upload**, and drop in a `.zip` of any HTML game. Click **Submit game**.
3. Open **Arcade**, click the game, and press **Press start**. The game should play.
4. Go to `https://YOUR-USERNAME.github.io/gamejam/#/admin` and log in with the admin password. You should see the team with its contact details. Delete the test team when you're done.

Tip: update the poster's QR code and link to point at the new site.

---

## Running the jam

The admin page is at `#/admin`. It isn't linked anywhere on the site. From it you can:
- **Open or close registration, submissions and the arcade.** The default, `auto`, keeps registration and submissions open until `DEADLINE` and then closes them automatically. Set the arcade to `closed` if you want to keep games private until judging.
- **Hide or show** a game, for example an inappropriate entry.
- **Reset a team's key** if they lose it, then send them the new one.
- **Delete** a team.
- **Export a CSV** of every team with its contacts and game links.
- **Check the usage meters** to see how close you are to the daily free limits.

Teams can submit in two ways:

| Submission | Plays where? |
|---|---|
| Upload a `.zip` web build (Unity WebGL, Godot Web, HTML5/JS, GameMaker HTML5, Construct…) or a single `.html` file | On the site |
| Upload a Scratch `.sb3` file | On the site, using TurboWarp |
| Scratch project link | On the site, using Scratch's embed (the project must be shared) |
| itch.io link | On the site if the itch game is HTML5 (the portal auto-detects it, or the team pastes itch's embed code); otherwise it opens itch.io |
| Roblox link | Opens Roblox in a new tab, because Roblox can't be embedded |
| Any other website | Embedded if the site allows it; otherwise it opens in a new tab |
| Any other file (`.exe`, `.apk`, a zip without HTML…) | Offered as a download |

Engine notes for teams:
- **Unity**: File → Build Settings → WebGL. If the build won't load, set Player Settings → Publishing → *Compression Format* to **Gzip** or **Disabled**.
- **Godot 4**: Export → Web with **Thread Support** turned off.

---

## Free plan limits and how the portal stays inside them

On the Cloudflare **Workers Free plan you are never charged**. If a daily limit is hit, Cloudflare returns errors until 00:00 UTC. To stop the site failing at random, the server caps itself at about 80–90% of each limit and shows teams a clear message, such as "Upload limit for today has been reached".

| Resource | Cloudflare free limit | Portal's own cap |
|---|---|---|
| Worker requests | 100,000 / day | Per-IP rate limits |
| KV file writes | 1,000 / day | 800 / day (each 4 MB piece of an upload is one write) |
| KV file reads | 100,000 / day | 85,000 / day, plus browser caching |
| KV storage | 1 GB | 900 MB total, 50 MB per game |
| D1 database | 5M reads and 100k writes / day | Far below the limit |

You can change these caps in `wrangler.toml`, under `[vars]`.

Schools usually share **one public IP address**, so the per-IP limits are deliberately generous: 300 API calls per minute, and 40 team registrations per IP per day.

**Optional: more storage with R2.** R2 gives 10 GB free, but Cloudflare asks for a payment card before you can turn it on. To use it, create a bucket called `gamejam-files` in the dashboard and uncomment the `[[r2_buckets]]` block in `wrangler.toml`. The server switches to R2 automatically and applies R2-sized caps.

---

## Security: what's protected and what isn't

**What's in place:**
- **Every API request is encrypted in the browser** before it is sent: ECDH P-256 key agreement, HKDF-SHA256, then AES-256-GCM, all on top of HTTPS. Only the server's private key can read requests, and every reply is encrypted back. Requests also carry a timestamp and a random nonce, so the server rejects tampered or replayed requests.
- **Uploaded files are encrypted too**: they are sent in 4 MB encrypted pieces.
- **Personal data is encrypted in the database.** Member names and contact details are stored with AES-GCM, so a database export shows only scrambled text.
- **Team keys are never stored.** The database holds only an HMAC hash of each key. The admin password is checked using a constant-time comparison, and repeated wrong passwords are locked out for the day.
- **Only your GitHub Pages site can call the API from a browser** (the `ALLOWED_ORIGINS` setting).
- **Uploaded games run from the server's domain inside a sandboxed frame**, so a game can't read a visitor's team key on the portal.
- **Rate limits and daily caps** stop one person from using up the free quota.
- **Optional bot check:** Cloudflare Turnstile is free. Create a widget in the dashboard, put its site key in `js/config.js` as `TURNSTILE_SITEKEY`, and run `npx wrangler secret put TURNSTILE_SECRET` to add the secret key.

**Limits to be honest about:**
- The public key is public by design, because the website needs it. Anyone can still send the same requests the website sends. Encryption protects the data, not against spam. The rate limits, daily caps, team keys and Turnstile handle spam.
- The server URL appears in the browser's network tab. The random name keeps it out of guessable space, but it isn't a secret.

**About Cloudflare Tunnels:** a tunnel exposes a server that runs on *your own computer*. That computer would have to stay on 24/7 for the whole holiday, and free "quick tunnel" URLs change every time it restarts. A Worker with a random name gives an equally unguessable URL with nothing to keep running, so that's what this portal uses.

---

## Troubleshooting

| Message | Fix |
|---|---|
| "This website is not allowed to use the API" | `ALLOWED_ORIGINS` doesn't exactly match your site. Use `https://username.github.io`, then run `npx wrangler deploy` again. |
| "Could not decrypt request" | `SERVER_PUBLIC_KEY` in `config.js` is wrong, or you skipped step A10. |
| "Server error" | Run `npx wrangler tail` while you reproduce the problem to see the logs. |
| "Could not reach the server" | `API_URL` is wrong, or you haven't deployed yet. |
| A Scratch link won't play | The project must be **shared** on Scratch. |
| An itch.io game only shows a button | Paste itch's *Embed game* code into the submission form. In itch, go to Edit game → Distribute → Embed game. |

**Updating later:**
- Website: edit the files on GitHub; the site updates in about a minute.
- Server: edit the files, then run `npx wrangler deploy`.
- Don't run `npm run setup` again. It refuses unless you add `--force`, because new keys would break the live site.

**Testing on your own computer:**
```
npm run db:init:local
npx wrangler dev --var ALLOWED_ORIGINS:http://localhost:8080
```
Then, in the static folder, run `npx serve -l 8080` (or `python -m http.server 8080`). Set `API_URL` to `http://localhost:8787` in `config.js`.
