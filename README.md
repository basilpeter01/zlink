# zlink-cli - URL shortener

A CLI-based URL shortener and click counter built with Node.js, Firebase Firestore, and Firebase Hosting.

## Project Overview

zlink-cli is built using Firebase Firestore, Security Rules, and static hosting to work together without keeping a backend server running. It is meant for, single-user use: all link management happens locally through a Node.js CLI (`zlink`) that writes directly to Firestore using the Admin SDK, while redirects run on a static HTML page served by Firebase Hosting. Each short code is used directly as its Firestore document ID so lookups stay simple and fast.

## Features

- Creates non-sequential 6-character Base62 short links by running an atomic counter (`meta/counter`) through a reversible `BigInt` modular scramble (`mod 62^6`), keeping zero collisions without exposing sequential IDs (e.g., `916132832` → `t97fMD`, `916132833` → `5sPS8Q`).
- Validates input URLs to allow only `http://` and `https://` schemes and blocks self-referential links to prevent redirect loops.
- Tracks total clicks per link using Firestore's atomic `increment(1)` operation.
- Serves redirects from a static page on Firebase Hosting with a 404 fallback for missing or invalid codes.
- Enforces Firestore Security Rules so public visitors can only fetch a single known link and increment `clicks` by `+1`; listing, creating, editing URLs, and deleting are blocked.
- Provides four CLI commands: `add`, `stats`, `ls`, and `rm`.
- Keeps both the Admin service account key and the local Web SDK config file out of Git.

## Tech Stack

| Layer | Tool / Library | Purpose |
| --- | --- | --- |
| CLI Runtime | Node.js (v20+, ESM) | Runs `bin/zlink.js` locally |
| Admin SDK | `firebase-admin` | Creates, reads, lists, and deletes documents from the CLI |
| Env Loading | `dotenv` | Loads `BASE_URL` from `.env` regardless of working directory |
| Database | Firebase Firestore (Spark plan) | Stores `meta/counter` and `urls/{shortId}` |
| Hosting | Firebase Hosting | Serves `public/index.html` and `public/404.html` with catch-all rewrites |
| Client SDK | Firebase Web SDK v11 (CDN ES modules) | Fetches `long_url` and increments `clicks` in the browser |
| Deployment | `firebase-tools` | Deploys `firestore.rules` and `public/` |

## Getting Started / Setup Instructions

### Prerequisites

- Node.js v20 or newer and `npm`
- A Firebase project on the Spark (free) plan with Cloud Firestore enabled in Production mode
- A registered Web app inside the Firebase project
- A service account private key JSON generated from Project Settings → Service accounts

### Installation

1. Clone the repository and install dependencies:
   ```bash
   git clone https://github.com/basilpeter01/zlink-cli.git
   cd zlink-cli
   npm install
   ```

2. Install the Firebase CLI and log in (one-time setup):
   ```bash
   npm install -g firebase-tools
   firebase login
   ```

3. Optionally symlink the CLI so `zlink` can be run from any directory:
   ```bash
   chmod +x bin/zlink.js
   ln -s "$(pwd)/bin/zlink.js" ~/.local/bin/zlink
   ```

### Configuration

1. Place your downloaded service account JSON in the project root as `serviceAccountKey.json`.
2. Create a `.env` file in the project root:
   ```env
   BASE_URL=https://<your-project-id>.web.app
   ```
3. Copy `public/firebase-config.example.js` to `public/firebase-config.js` and paste your Web app's `firebaseConfig` object into it.
4. Update `.firebaserc` with your Firebase project ID (or run `firebase use --add`).
5. In Google Cloud Console → APIs & Services → Credentials, restrict the Web API key to your Hosting domains (`https://<your-project-id>.web.app/*` and `https://<your-project-id>.firebaseapp.com/*`).

### Deploy

Upload the Firestore rules and static Hosting files:

```bash
firebase deploy --only firestore:rules,hosting
```

### Usage

```bash
zlink add https://example.com/some/path   # Creates a short link and prints its URL
zlink stats t97fMD                        # Displays target URL, click count, and timestamp
zlink ls                                  # Lists the latest 20 links
zlink rm t97fMD                           # Deletes a short link
```

If you did not create the symlink, run the commands with `node bin/zlink.js ...`.

## How It Works

### Data Model

```text
meta/
  └── counter         { next_id: 916132832 }

urls/
  └── {shortId}       {
                        long_url: "https://example.com/some/path",
                        clicks: 0,
                        created_at: Timestamp
                      }
```

### Write Path (Local CLI)

1. `bin/zlink.js` validates the URL with `lib/validate.js`.
2. `lib/firebase.js` authenticates with `firebase-admin` using `serviceAccountKey.json` (which bypasses Security Rules).
3. A Firestore transaction reads `meta/counter.next_id`, increments it by `1`, passes the integer through `encodeShortCode()` in `lib/base62.js` — which scrambles it via `(id * A + B) mod 62^6` with `gcd(A, 62) = 1`, Base62-encodes it, and pads to 6 characters — then writes `urls/{shortId}` with `clicks: 0` and a server timestamp.
4. The CLI prints `${BASE_URL}/${shortId}` and exits.

### Read Path (Visitor Browser)

1. `firebase.json` rewrites every path (such as `/t97fMD`) to `public/index.html`.
2. The script extracts `shortId` from `window.location.pathname` and calls `getDoc(doc(db, 'urls', shortId))` using the Web SDK config from `public/firebase-config.js`.
3. If the document exists and `long_url` uses `http:` or `https:`, the browser sends `updateDoc(ref, { clicks: increment(1) })`, racing it against a 400 ms timeout so a slow network does not stall navigation.
4. `window.location.replace(longUrl)` redirects the visitor to the destination.

### Security Model

`firestore.rules` permits `get` on individual `urls/{shortId}` documents and `update` only when `clicks` is the sole modified field, remains an integer, and increases by exactly `1`. Every other read and write operation (including `list`, `create`, `delete`, and all access to `meta/counter`) is denied.

## Limitations & Future Improvements

- **Client-side redirect instead of HTTP 302:** Because redirection happens in browser JavaScript, tools like `curl -L` and link-preview scrapers (such as messaging apps) only see the HTML shell instead of an HTTP redirect header. Moving the redirect path to a lightweight server or Cloud Function would fix this.
- **Click-count timeout trade-off:** The 400 ms race before `window.location.replace()` reduces lost writes, but very slow connections can still cancel the `updateDoc` request before it completes.
- **Single counter document:** Using one `meta/counter` document works fine for now. Switching to random IDs or range allocation would remove that bottleneck.
- **Basic analytics only:** Currently only a total click integer is stored to stay within Spark plan quotas. Adding optional referrer, timestamp, or region tracking could be explored.

## License

This project is released under the MIT License.
