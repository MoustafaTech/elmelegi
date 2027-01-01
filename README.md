# vinext-starter

A clean full-stack starter running on
[vinext](https://github.com/cloudflare/vinext), with optional Cloudflare D1 and
Drizzle support.

## Prerequisites

- Node.js `>=22.13.0`

## Quick Start

```bash
npm install
npm run dev
npm run build
```

This starter does not use `wrangler.jsonc`.

## Included Shape

- edit site code under `app/`
- `.openai/hosting.json` declares optional Sites D1 and R2 bindings
- `vite.config.ts` simulates declared bindings for local development
- `db/schema.ts` starts intentionally empty
- `examples/d1/` contains an optional D1 example surface
- `drizzle.config.ts` supports local migration generation when needed

## Workspace Auth Headers

Signed-in visitors receive both `oai-authenticated-user-id` and `oai-authenticated-user-email`. Private Sites require every visitor to sign in; public Sites may also have anonymous visitors, for whom neither header is present.

The user ID is stable for the same user on the same Site and different across Sites. Email and name are intended for display or contact purposes.

SIWC-authenticated workspace sites may also receive
`oai-authenticated-user-full-name` when the user's SIWC profile has a non-empty
`name` claim. The full-name value is percent-encoded UTF-8 and is accompanied by
`oai-authenticated-user-full-name-encoding: percent-encoded-utf-8`.

Treat the full name as optional and fall back to email when it is absent:

```tsx
import { headers } from "next/headers";

export default async function Home() {
  const requestHeaders = await headers();
  const userId = requestHeaders.get("oai-authenticated-user-id");
  const email = requestHeaders.get("oai-authenticated-user-email");
  const encodedFullName = requestHeaders.get("oai-authenticated-user-full-name");
  const fullName =
    encodedFullName &&
    requestHeaders.get("oai-authenticated-user-full-name-encoding") ===
      "percent-encoded-utf-8"
      ? decodeURIComponent(encodedFullName)
      : null;

  const displayName = fullName ?? email;
  // ...
}
```

## Optional Dispatch-Owned ChatGPT Sign-In

Import the ready-to-use helpers from `app/chatgpt-auth.ts` when the site needs
optional or required ChatGPT sign-in:

- Use `getChatGPTUser()` for optional signed-in UI.
- Use `requireChatGPTUser(returnTo)` for server-rendered pages that should send
  anonymous visitors through Sign in with ChatGPT.
- Use `chatGPTSignInPath(returnTo)` and `chatGPTSignOutPath(returnTo)` for
  browser links or actions.
- Pass a same-origin relative `returnTo` path for the destination after sign-in
  or sign-out. The helper validates and safely encodes it.
- Mark protected pages with `export const dynamic = "force-dynamic"` because
  they depend on per-request identity headers.

Dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, the
OAuth cookies, and identity header injection. Do not implement app routes for
those reserved paths. Routes that do not import and call the helper remain
anonymous-compatible.

SIWC establishes identity only; it does not prove workspace membership. Use the
Sites hosting platform's access policy controls for workspace-wide restrictions,
or enforce explicit server-side membership or allowlist checks.

Use SIWC for account pages, user-specific dashboards, saved records, and write
actions tied to the current ChatGPT user. Leave public content anonymous.

## Useful Commands

- `npm run dev`: start local development
- `npm run build`: verify the vinext build output
- `npm test`: build the starter and verify its rendered loading skeleton
- `npm run db:generate`: generate Drizzle migrations after schema changes

## Learn More

- [vinext Documentation](https://github.com/cloudflare/vinext)
- [Drizzle D1 Guide](https://orm.drizzle.team/docs/get-started/d1-new)

## Meta Pixel

The production site uses Meta Pixel `1655217942672348` (Elmelegi Decoration).
`app/layout.tsx` loads the base script once and includes the no-JavaScript image fallback.
`components/MetaPixel.tsx` sends `PageView` on initial hydration and Next.js route/query
changes, avoiding duplicate effect calls. It sends `Contact` for WhatsApp and phone
link clicks with `contact_channel` set to `whatsapp` or `phone`. These measure contact
intent, not completed conversations or sales. The public pixel ID lives in
`lib/meta-pixel.ts`; no access token is needed.

To verify, use a normal browser without a tracking blocker, open an Arabic or English
page, navigate to another page, and click a contact link. In browser Network tools,
filter `facebook.com/tr` and check the request query or POST body for the pixel ID,
`PageView` / `Contact`, and a successful response. Meta can suppress events from
headless browsers. Account-side processing/status must be checked separately in
Meta Events Manager for this pixel under Test Events / Diagnostics.

## Flooring catalogue uploads

The flooring catalogue was reset on 2026-10-05 at the customer's request. AGT is
its first manufacturer section, explicitly identified as Turkish-made. Subsequent
customer PDFs should append new manufacturer sections after AGT, preserving the
existing sections unless the customer requests another reset. Highlight each
manufacturer's actual country of origin (the customer plans to supply German
flooring next). Use the pale mineral flooring theme, readable room photography,
model codes and one continuous grid per manufacturer in both Arabic and English.
All 65 AGT products belong to the single public category `agt`; source collection
names remain part of product names and internal specification mapping only.
Product pages show the room photo, finish sample, short description and essential
features (known thickness, size, suitable use and edges). Do not add technical
tables, dropdowns, catalogue/source links or separate AGT subcollection sections.

`data/agt-flooring.json` records the nine collection specifications and source PDF
checksum; `data/catalog.json` contains 65 active AGT models. The 96 former flooring
products are retained only in `data/retired-flooring-2026-10-05.json`, outside the
public catalogue, search and product routes. `scripts/extract-agt-flooring.py`
renders the supplied PDF and crops its photographs, finish samples and skirting
panels; `scripts/import-agt-flooring.mjs` imports those crops. Both scripts refer
to the original PDF in Downloads and are optional authoring tools, not build
requirements. A regular build refreshes the public search index and responsive
images. Keep premium technical sheets distinct from standard models; ask for
confirmation of variant dimensions or packaging when the PDF does not identify
them clearly. Do not invent products for specification-only variant sheets.

The five subsequent uploads are now imported as single brand sections: Çamsan
(43 entries), Terra Click (13), Vario Clic (19), Krono Original (4), and Classen
(105). The first four are Turkish; Classen is German. All 65 AGT entries remain.
There are 256 flooring entries, including seven SPC finishes added on 2026-10-06.
SPC is one section (`spc-flooring`), with room photos and separate finish samples
from `SPC Flooring-1.pdf`. Its country is unstated, so omit the origin label.
The shared 4/5 mm thickness options must not be presented as exact decor-specific
thicknesses or additional products. `scripts/import-spc-pdf.py` imports pages 4–10;
pages 1–3 and 11 contain cover, explanatory and technical material only.
Repeated Çamsan decors in different wear grades
remain distinct products within the same brand section. Mixed collection options
are not assigned an unsupported exact size to a particular decor.

`data/flooring-imports.json` records PDF checksums and import counts. Room photos
and samples are cropped directly from the customer PDFs. The extraction/OCR
helpers and `scripts/import-flooring-pdfs.py` use `tmp/pdfs/new-flooring` as their
working directory; they require PyMuPDF, Pillow, and macOS Vision OCR. Raw PDFs
and intermediate page images are excluded from deployment.

Responsive image derivatives are generated during the remote build and excluded
from source uploads in `.vercelignore`. If the Vercel CLI's daily file-upload quota
is exhausted, `scripts/deploy-source-api.mjs` uses the documented deployment API
with existing file SHA references and inlines the remaining small files. It reads
the existing CLI credential without printing it. A successful creation still
requires checking the deployment reaches READY and verifying the public domain.

Flooring brand headings now use the same collapse control and session memory as
All Products. Each manufacturer still has one section, with origin and product
count visible when folded. Brand collection pages use the same control.
Keep every heading at the same text size, with no manufacturer logos or flag emojis.

## WPC collection replacement (2026-10-30)

The 46 former WPC interior doors have been replaced with 17 models: 13 distinct
doors from the 17 WhatsApp downloads dated 2026-10-29, plus PDF models 328-1,
328-2, 74 and 79 from `WPC DOORS..pdf`. Three downloaded files are exact duplicates;
two different photographs show model 218 and share one listing. The PDF cover
repeats 328-2 and is not a fifth product. Other collections are preserved.

`data/wpc-door-import.json` maps every downloaded file and PDF page to its model.
References WPC-S01 through WPC-S07 are internal catalogue identifiers for doors
without a readable manufacturer code. Their public names describe the visible
finish. The source does not establish exact dimensions or technical guarantees.
Every new door uses an image_gen edit of the established beige-and-walnut
Elmelegi showroom theme. Prompts and source checksums are recorded in
`data/wpc-image-provenance.json`; finished WebP files live under
`public/catalog/branded/wpc/` with the `2026-10-30` suffix.

The old entries and provenance are retained in
`data/retired-wpc-doors-2026-10-30.json`, outside public catalogue/search/routes.
Previously shared product links redirect to the replacement WPC collection.
Their old public images and responsive derivatives were removed; recoverable
images are in the ignored local `output/archive/wpc-before-2026-10-30/` folder.
The authoring helper `scripts/import-wpc-interior-doors.mjs` delegates to
`scripts/replace-wpc-doors-2026-10-30.mjs`; it requires the local source/generation
manifest and is not needed for builds. Raw generated PNGs remain in the ignored
`output/imagegen/wpc-2026-10-30/` folder. Normal builds regenerate search and
responsive derivatives from the current catalogue.

## Flooring upload review (2026-11-07)

The three Downloads PDFs were merged into the existing manufacturer sections.
Çamsan and Krono are byte-identical to the previous uploads and were not appended
again. The revised Classen edition has 94 model sheets: 93 existing models and
one new Walnut Red 64509. Existing unique models remain, giving Classen 106
models and flooring 257 overall. Classen is German; Çamsan and Krono are Turkish.
Actual Çamsan wear-grade variants remain separate, with no duplicate model/grade
listings. `data/flooring-imports.json` records the review and source checksums.

Photos exclude supplier page headers, skirting advertisements and footers.
The two Krono plank details were re-extracted with the manufacturer logo outside
the crop and use new versioned URLs. `ProductImageBrand` adds the existing
Elmelegi mark and decorations name to these three brands on cards, detail photos
and finish samples, without changing the photographed flooring colors.
