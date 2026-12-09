# TEBA catalogue website (tebafoods.com)

View-only catalogue for TEBA (طيبة) frozen fruits, vegetables and fruit pulp, in English, Italian and Arabic, with a quote form and a Back Office for the team.

## Folders

| Folder | What it is |
|---|---|
| `public/` | The website as published: the Cloudflare Pages **build output directory**. Pages are generated; don't edit them by hand. |
| `tools/` | The tools that generate `public/`, and all website text. |
| `functions/` | Cloudflare Pages Functions: the `/api/*` back end. |
| `lib/` | Shared back-end code (accounts, sign-in, storage) and the list of original products. |

## Changing the website

1. Edit the text in `tools/strings.py`: one entry per piece of text, as `(English, Italian, Arabic)`.
   Page layout and the product lists are in `tools/build.py`. Styles are in `public/assets/style.css`.
2. Rebuild from the repository root:
   ```
   python3 tools/build.py && python3 tools/stamp.py
   ```
   `build.py` writes every page in the three languages (`/`, `/it/`, `/ar/`), the sitemap and `assets/i18n.js`.
   `stamp.py` adds version numbers to script and style links so browsers load the newest files.
   Run `stamp.py` after **any** change to files in `public/assets/`.
3. Commit and push. Cloudflare publishes within about a minute.

If the original catalogue products change (the lists in `tools/build.py`), also run `python3 tools/make_builtin.py`.

## Cloudflare settings

- Pages project `teba-foods`: framework **None**, build command empty, build output directory **`public`**.
- KV namespace `teba-data`, bound to the project as **`TEBA`** (products, quote requests, team accounts, sessions).
- Custom domains `tebafoods.com` and `www.tebafoods.com` (www redirects to the main address).
- Cloudflare Access application **TEBA back office** protects `tebafoods.com/admin` and `tebafoods.com/api/admin`.
  Only emails in its policy receive a sign-in code.

## Back Office (`tebafoods.com/admin`)

Sign-in is two steps: Cloudflare Access email code, then a TEBA username and password. Sign-ins end when the browser closes or after 2 hours.

| Role | Can do |
|---|---|
| Site Admin | Everything. Protected: cannot be changed or removed by the owner. Can set a new owner password. |
| Owner | All products (add, mark out of stock, delete), certificates, previous clients, quote requests, own password, add/reset/remove moderators. |
| Moderator | Add products and see quote requests. |

New team members also need their email added to the Cloudflare Access policy.

## Certificates and previous clients

Managed in the Back Office by the owner and Site Admin. Stored in KV (`certs`, `clients`; images as `img:<id>`).

- **Certificates** appear on `/certificates/` (all three languages) and as the latest four on the home page.
  Visitors can open each one full-size. Certificates past their "valid until" date are hidden automatically.
- **Previous clients** appear as a "Trusted by" logo band on the home page, the Certificates page and the quote page,
  in the order set in the Back Office. A client without a logo is shown by name.
- Both sections stay hidden on the website until something has been added.

## Quote form (`/quote`, also `/quotebuilder`)

Requests are saved in the Back Office and emailed to info@tebafoods.com through Web3Forms (free plan: 250 emails a month).
The Web3Forms access key in `public/assets/quote.js` is public by design and only sends to that address.

## Local testing

```
npm i -D wrangler
npx wrangler pages dev public --kv TEBA
```

## Site layout (December 2026 revamp)

- Pages: Home, Products (`/products/`, plus `/fruits/`, `/vegetables/`, `/frozen-pulp/` as filtered views), About us (`/about/`), Certificates, Quote. Each in EN, IT and AR.
- Product cards follow one pattern: photo, name, "Request a quote", then **Can be prepared as**, **Can be packaged as** and **Season**. Those three are edited by the owner in the Back Office under **Product details**; a section left empty is not shown.
- Certificates can have a separate **logo**. The home page shows logos only; clicking one opens the full certificate.
- Animations (falling frost, counters, cold-chain line, ticker) are CSS/vanilla JS and switch off for visitors who ask for reduced motion.
