# zlink

A serverless URL shortener and click counter built with Node.js, Firebase Firestore, and Firebase Hosting, managed from a local command-line tool.

## Project Overview

Built zlink for Firebase Firestore, Security Rules, and static hosting to work together without keeping a backend server running. All link management happens locally through a Node.js CLI (`zlink`) that writes directly to Firestore using the Admin SDK, while redirects run on a static HTML page served by Firebase Hosting. Each short code is used directly as its Firestore document ID so lookups stay simple and fast.

## Features

- Creates 6-character Base62 short links from an atomic counter starting at `62^5` (`916132832` → `100000`).
- Validates input URLs to allow only `http://` and `https://` schemes and blocks self-referential links to prevent redirect loops.
- Tracks total clicks per link using Firestore's atomic `increment(1)` operation.
- Serves redirects from a static page on Firebase Hosting with a 404 fallback for missing or invalid codes.
- Enforces Firestore Security Rules so public visitors can only fetch a single known link and increment `clicks` by `+1`; listing, creating, editing URLs, and deleting are blocked.
- Provides four CLI commands: `add`, `stats`, `ls`, and `rm`.
- Keeps both the Admin service account key and the local Web SDK config file out of Git.
