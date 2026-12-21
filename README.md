# FRAME — Creative Intelligence Studio

A film and music release workspace for TheMoonDevs & Zone Studios' Vibe Coder challenge. Turn a short brief into editable YouTube metadata, thumbnail directions, promotional copy and short-form ideas.

## Run locally

Use Node.js 22.13+ or 24 and npm.

```sh
npm ci
touch .env.local
npm run dev
```

Open http://localhost:3000. **Explore sample** opens a local project without contacting Gemini. Use Film and Music to switch between film and music. **Enter Studio** opens the brief. Choose a mode, use an example or fill in the fields, and generate a kit. The header Studio link resumes a draft.

For production verification run `npm test`, `npm run build` and `npm start`. The tests inject failures and intercept Google SDK requests locally. No provider key is needed for tests.

## Server configuration

Set these in .env.local or the host's private environment, then restart. Keep .env.local out of version control. Never use NEXT_PUBLIC_ for credentials. Replace any key pasted into chat or committed to a repository.

| Variable                  | Value                                                                      |
| ------------------------- | -------------------------------------------------------------------------- |
| GEMINI_API_KEY            | One Gemini Developer API key. Empty enables local demo templates.          |
| GEMINI_MODEL              | gemini-3.8-flash                                                           |
| GEMINI_FALLBACK_MODEL     | gemini-3.5-flash-lite                                                      |
| FRAME_REQUESTS_PER_MINUTE | 10 by default per running instance and client IP on Vercel, shared locally |

The two IDs are pinned. An unexpected configuration disables live requests. Verify availability and free-tier eligibility in Google AI Studio for your project and region before connecting a key. FRAME cannot inspect billing. Use a project without billing enabled if charges must be impossible. The router never selects a third model.

## Architecture

- Next.js App Router, TypeScript, Tailwind CSS and Lucide React. The landing page uses locally hosted fonts and original WebP scenes. Space Grotesk and italic Instrument Serif distinguish editorial headings from Inter controls. Champagne marks editorial details and lime identifies actions. Motion handles transitions and GSAP ScrollTrigger loads on the landing view for parallax and reveals. Reduced-motion preferences suppress spatial animations.
- app/workspace.tsx coordinates browser history, draft, command palette, projects and theme. app/editor.tsx manages section review, locks, undo, redo and exports. Project metadata and up to 20 kit snapshots per project persist in localStorage. app/images.ts stores thumbnails in IndexedDB by project ID. Legacy data URLs migrate after a successful image write. No accounts or external database are required.
- app/data.ts contains the Zod contracts and local English examples. POST /api/generate takes a JSON object with brief and optional current kit, instruction and section. The route rejects invalid brief fields, unexpected top-level properties, cross-site browser requests and bodies over 64 KiB. GET returns configuration status and model IDs only.
- app/api/generate/router.ts calls @google/genai with a JSON Schema and validates the response again. It allows one attempt per model with a 25-second HTTP timeout. Temporary network failures, retryable availability errors and model-scoped 429s permit one fallback. Shared or ambiguous quota errors stop routing and use a local cooldown based on RetryInfo or a 60-second default. The API returns HTTP 429 with Retry-After and either a clearly marked demo kit or a local rate-limit error. Credentials and raw provider errors are excluded from responses.
- Results include mode, model, total durationMs and kit. Section changes and accepted director revisions record generation metadata. Rejected edits leave the existing copy intact. Local templates are labeled and never replace a live project during an outage.

## Editor workflow

The release editor groups metadata, thumbnail directions, promotional copy and preview into Content, Artwork, Promotion and Preview tabs. Use arrow keys to move between tabs. Undo groups consecutive edits to the same field within one second. Projects have distinct editor links on the same device. Live configuration is not proof of provider access; a successful generation is. Cancel waiting preserves the brief, although a provider request may already have consumed quota.

## Shortcuts and data

Ctrl or Command + K opens commands. Ctrl or Command + Enter submits the brief. In the editor, Ctrl or Command + S downloads TXT and Ctrl or Command + Z undoes a change outside text fields. Add Shift to redo, or press ? outside fields to see all shortcuts. Use native undo while typing. Kit exports include generation provenance. The three platform exports contain only publishing copy. Copy formatted uses the last selected platform and defaults to YouTube. Replace chapter placeholders and check timing before publishing. The preview uses an illustrative timestamp and approximate truncation. Artwork exports 1280×720 PNGs without the safe-zone guide. Thumbnail images stay in the browser. Only the brief, current copy and requested edits go to the generation API. Avoid including sensitive information.

## Supabase and Google sign-in

1. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your Supabase project's API settings. These are public client settings. Keep service-role and Gemini keys out of browser configuration.
2. Apply `supabase/migrations/20261217000000_projects.sql` in the Supabase SQL editor or through `supabase db push` after linking the CLI to your project. The migration enables Row Level Security and limits project operations to the signed-in owner.
3. In Google Cloud, configure the OAuth consent screen and create a Web application OAuth client. Add the callback URL from Supabase's Google provider setup as an authorized redirect URI. It usually looks like `https://<project-ref>.supabase.co/auth/v1/callback`.
4. In Supabase Auth, enable Google and enter the OAuth client ID and secret. Set your Site URL and allow `http://localhost:3000/auth/callback` plus the exact `/auth/callback` URL for each Next.js host you use. Restart Next.js after changing the environment.

Open **Account** to continue with Google. Guest projects stay on the device. **Import local projects** copies them into your account by project ID, keeping any existing account copy. Signed-in edits save automatically, and pending changes are kept per account in browser storage so you can retry failed sync. Reopen Projects on another signed-in device to load the latest saved projects. Simultaneous edits to the same project use the last successful write. Uploaded thumbnail images stay in the current browser, while composer settings sync with the project.

With the Supabase settings empty, FRAME runs as a guest workspace. The Google callback requires the standard Next.js server.

## Deploy on Vercel

Import the project as a Next.js application, choose Node 24, and configure the private variables separately for each desired environment. Deploy using the default build and output settings. Set FRAME_SITE_URL to the canonical HTTPS origin at build time if the Vercel production domain is unavailable or a custom domain should appear in sharing metadata. Allow 60 seconds for the generation function. Check /api/generate for configured IDs, try a sample, then verify one live generation with an authorized key and check its model label. A configured key alone does not confirm model access.

## Limits and next steps

Browser storage is device-specific and finite. Export important work before clearing site data. Undo and redo are session-only. History restore creates an undoable edit. Legacy projects have no edit date until changed. Offline examples use English templates and have limited refinement options. Live generation depends on provider model availability and quota. Rate limits and cooldowns are process-local, so a scaled public deployment should add shared counters and edge abuse protection. Future improvements include opt-in cross-device sync, more offline languages, and image-inclusive project archives.

The public directory includes the licenses for Inter, Space Grotesk and Instrument Serif.

## Artwork studio

Open a release kit and choose **Artwork**. Start with a type template, upload a JPEG, PNG or WebP, or add an image layer or shape. Select a layer to edit it, drag to move, and use the upper and corner handles for rotation and size. Double-click text to edit it. The position and size controls also work with a keyboard. Arrow keys move a focused layer by one pixel, Shift moves ten, Ctrl/Command+D duplicates, and Delete removes. Alt suspends snapping during a drag. Use Ctrl/Command+Z and Ctrl/Command+Shift+Z for undo and redo.

Choose YouTube (1280×720), square (1080×1080), portrait (1080×1350) or vertical (1080×1920) and export PNG or JPEG. Guides and selection handles are editor-only. The canvas uses local Space Grotesk, Inter, Instrument Serif, Bebas Neue and Caveat fonts. See the SIL Open Font Licenses in public/.

Layer settings and asset identifiers save with the project. Image pixels stay in IndexedDB on this browser and origin. Use the original device to export or replace missing assets on another device. Clearing site data removes local images. Uploads are limited to 10 MB and 32 megapixels and are stored at up to 2560 pixels on the long edge.

### Optional paid background generation

Manual editing works with the default settings. The Next.js route at /api/artwork requires a verified Supabase session, a server GEMINI_API_KEY with model access, FRAME_ENABLE_PAID_IMAGES set to true, and the signed-in user's UUID in the comma-separated server setting FRAME_IMAGE_USER_IDS. Only set these after approving billing. Restart Next.js after changes.

Google lists [Gemini 3.1 Flash Image](https://ai.google.dev/gemini-api/docs/image-generation) at [approximately $0.067 per standard 1K image plus token charges](https://ai.google.dev/gemini-api/docs/pricing). Verify current prices and access for your Google project. Each confirmed click sends the editable prompt, style and aspect ratio to Google for one image. The route makes one attempt, with a separate limit of three requests per approved user per minute per server instance. Retries require confirmation and may incur additional charges. The availability check verifies local configuration and account permission. Provider access is confirmed by a successful generation.
