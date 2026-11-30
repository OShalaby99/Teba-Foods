# TEBA catalogue website

View-only catalogue for TEBA (طيبة) frozen fruits, vegetables and fruit pulp, in English, Italian and Arabic, with an owner area for adding products.

## Layout

- `public/`: the website (HTML, CSS, images). This is the Cloudflare Pages **build output directory**.
- `functions/`: Cloudflare Pages Functions, the `/api/*` back end for the owner area.
- `lib/core.js`: shared code for those functions (passwords, sessions, storage).

## Cloudflare Pages settings

- Framework preset: **None**
- Build command: *(empty)*
- Build output directory: **public**

### Storage (required for the owner area)

1. Cloudflare dashboard → **Storage & Databases → KV** → Create a namespace named `teba-data`.
2. Pages project → **Settings → Bindings → Add → KV namespace**: Variable name `TEBA`, namespace `teba-data`. Do this for **Production** (and Preview if you use it).
3. Redeploy (Deployments → … → Retry deployment).

### Password reset by text message (optional)

This uses Firebase phone sign-in. Google gives the first 10 text messages each day for free, but the Firebase project must be on the Blaze plan with a billing account attached.

1. Create a project at console.firebase.google.com and upgrade it to Blaze.
2. Authentication → Sign-in method → enable **Phone**.
3. Authentication → Settings → Authorized domains → add your site's domain (e.g. `teba-foods.pages.dev`).
4. Project settings → General → add a **Web app** and copy its `apiKey` and `projectId`.
5. Pages project → Settings → **Variables and secrets** → add `FIREBASE_API_KEY` and `FIREBASE_PROJECT_ID`. Redeploy.
6. Sign in at `/admin/` and save the owner's recovery phone number.

## Owner area

`/admin/`: sign in, add products (photo, name in EN/IT/AR, category, availability), mark them out of stock, delete them, change the password and set the recovery number. Added products appear at the end of the matching page (Fruits, Vegetables or Frozen Pulp).

## Local testing

```
npm i -D wrangler
npx wrangler pages dev public --kv TEBA
```
