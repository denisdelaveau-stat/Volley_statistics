# Traitement des images (détourage) : spec externe, non traitée

| Champ   | Valeur                                                                                                      |
| ------- | ----------------------------------------------------------------------------------------------------------- |
| Statut  | **Spec externe reçue, non traitée** : ni alignée sur notre modèle, ni découpée en tranches, ni construite    |
| Date    | 2026-12-23 (reçue)                                                                                          |
| Source  | « Volley Horizon — Image Processing Specification », version 1.0, proposée pour implémentation              |
| Portée  | Photos de joueurs, logos de club et d'équipe ; backend Supabase (PostgreSQL, Storage, Edge Functions)       |
| À faire | La classer (1.0 ou après), l'aligner sur l'existant comme les pages publiques, puis décider des tranches          |

Le texte ci-dessous est celui de la spec externe, remis en forme seulement (titres, tableaux, numérotation) ; son
contenu n'est ni modifié ni commenté.

---

## 1. Objective

Automatically remove backgrounds from uploaded player photos and club/team logos **once per new image upload**, persist
both the original and processed versions, and reuse the processed asset throughout Volley Horizon without repeat AI
inference on page views.

## 2. Scope

| Asset               | Processing                          | Default display    |
| ------------------- | ----------------------------------- | ------------------ |
| Player photo        | Background removal, safe framing    | Transparent cutout |
| Club logo           | Background removal only when needed | Transparent logo   |
| Team logo           | Background removal only when needed | Transparent logo   |
| Match photos/videos | Out of scope                        | Original           |

No generative modification of faces, jerseys, lettering, symbols, or logo colors is allowed. Background removal must not
invent missing body parts.

## 3. Functional requirements

### FR-01 — Upload

- Authorized users can upload JPG, PNG, or WebP files for player photos and logos. SVG is accepted for logos only after
  secure sanitization; retain valid SVG as the preferred master without AI processing.
- Validate file signatures, MIME types, dimensions, and file size on the server. Initial configurable limits: 10 MB and
  4096 × 4096 pixels for raster images; reject decompression bombs and malformed files.
- Upload the original to private Supabase Storage and record its metadata.
- The UI immediately displays an upload/processing state and a preview of the original.

### FR-02 — Process once per distinct uploaded version

- For raster images, compute a SHA-256 content hash and create an idempotent processing job keyed by asset ID, source
  version, and processing pipeline version.
- Do not call the AI again on refresh, profile display, repeated saves, or retrying an already successful job.
- A replacement image creates a new version and may trigger one new processing job. An explicit authorized reprocess
  action is permitted if the result is defective or the processing algorithm changes.
- Already transparent PNG/WebP logos bypass AI when transparency is validated. A nontransparent logo may be processed
  with an AI background-removal provider.

### FR-03 — Player cutout

- Remove the photographic background, preserving hair, hands, face, clothing, and visible body boundaries as faithfully
  as possible.
- Preserve original image proportions; add transparent padding rather than stretching or cropping key anatomy.
- Produce a lossless-alpha master (PNG or WebP lossless) and an optimized transparent WebP derivative for web display.
- If subject segmentation confidence is low, flag the result for manual review instead of silently publishing it.

### FR-04 — Logo cutout

- Preserve exact logo shapes, internal holes, text, fine strokes, and original colors.
- Do not automatically remove internal white elements that are part of the emblem.
- For logos with uncertain foreground/background separation, require user approval or use the original.
- Do not rasterize a valid, sanitized transparent SVG merely to run AI; retain it as master and optionally generate
  raster fallbacks.

### FR-05 — Review and approval

- Show original and processed previews on checkerboard, light, and dark backgrounds.
- Allow **Use processed**, **Keep original**, and **Replace image**.
- Keep the original available for rollback. Do not publish an unapproved result when review is required.
- If processing fails, the original remains usable and the UI shows a retry option.

### FR-06 — Display and reuse

- Display the approved image in player profiles, rosters, Coach View, Spectator View, match graphics, MVP presentations,
  club/team public pages, and scoreboards where appropriate.
- No inference API calls are allowed in display paths. Use Supabase Storage delivery with caching and appropriately
  sized variants.
- Maintain correct aspect ratio and `object-fit: contain` for logos; avoid unwanted cropping.

## 4. User experience

1. Authorized editor opens player, club, or team edit form.
2. Editor uploads an image and sees its original preview.
3. UI shows `Processing image…` while a backend job runs asynchronously.
4. UI shows original/processed comparison; for already transparent logos, show
   `Transparency detected: no processing needed`.
5. Editor approves the processed result or keeps the original.
6. Subsequent visits load the approved stored asset directly.

Recommended statuses: `uploaded`, `queued`, `processing`, `ready_for_review`, `approved`, `skipped`, `failed`.

## 5. Architecture

**Client → Supabase Storage (original) → database asset record → Edge Function/job orchestrator → background-removal
provider → Storage (processed) → approval → application display.**

- Keep provider API credentials in Supabase secrets, never in browser code.
- Use a background worker or queue for long-running inference; do not depend on a single synchronous browser request or
  an Edge Function exceeding its execution limits.
- Provider can initially be remove.bg; keep an adapter interface to permit migration to a self-hosted model such as BRIA
  RMBG, subject to its applicable license and deployment terms.
- Send only the minimum required image data to the provider. Verify its retention and privacy terms before production
  use.

## 6. Suggested data model

### `media_assets`

| Column                                          | Type / values                                  |
| ----------------------------------------------- | ---------------------------------------------- |
| `id`                                            | UUID primary key                               |
| `owner_type`                                    | enum (`player`, `club`, `team`)                |
| `owner_id`                                      | UUID                                           |
| `asset_kind`                                    | enum (`player_photo`, `club_logo`, `team_logo`) |
| `source_path`                                   | text (private Storage key)                     |
| `processed_path`                                | text, nullable                                 |
| `display_path`                                  | text, nullable                                 |
| `source_sha256`                                 | text                                           |
| `source_version`                                | integer                                        |
| `pipeline_version`                              | text                                           |
| `mime_type`, `width`, `height`, `size_bytes`    |                                                |
| `status`                                        | text                                           |
| `processing_provider`                           | text, nullable                                 |
| `error_code`                                    | text, nullable                                 |
| `approved_by`                                   | UUID, nullable                                 |
| `approved_at`, `created_at`, `updated_at`       | timestamps                                     |

Unique job key: `(id, source_version, pipeline_version)`; store attempts separately in `media_processing_attempts` to
support safe retries without duplicate accepted outputs.

Use atomic updates so a delayed job for an older upload cannot replace a newer approved image.

## 7. Security, privacy, and permissions

- Enforce authorization and row-level security: only permitted club/team editors or player-profile editors can upload,
  approve, replace, or remove relevant assets.
- Restrict originals to authorized access. Serve approved public images only for profiles and pages intentionally made
  public, with appropriate consent and visibility settings.
- For minors, obtain and track the necessary parental/guardian authorization before publishing identifiable photos.
  Provide image withdrawal/deletion controls.
- Apply EXIF metadata stripping to display derivatives; never expose private originals through public bucket URLs.
- Validate SVGs against scripts, external references, and active content; use safe sanitization or disallow SVG upload
  until implemented.
- Define retention/deletion for originals, processed files, provider uploads, and backups in the privacy policy; support
  deletion requests.
- Apply rate limits, quotas, and budget alerts to prevent abusive or accidental provider charges.

## 8. Reliability and performance

- Upload success is independent from AI success; retain original on failures.
- Retry transient errors with capped exponential backoff; permanent errors require user intervention.
- Use a processing timeout and stale-job recovery mechanism.
- Do not recompute successful results on display. Cache delivery URLs or CDN objects with versioned keys.
- Monitor job success rate, latency, retry counts, provider cost per processed image, and manual rejection rate.

## 9. Acceptance criteria

1. Uploading a new player JPG triggers one processing job and produces a transparent result for review.
2. Approving the result makes it visible in player profile and match views without further AI calls.
3. Refreshing or saving the unchanged profile triggers zero additional AI calls.
4. Replacing the image creates a new version and one new job; old job completion cannot overwrite the replacement.
5. Uploading an already-transparent PNG logo skips AI and preserves transparency.
6. Uploading a valid transparent SVG logo retains the SVG master and does not call AI.
7. A logo containing white lettering on a colored shape is not automatically damaged or published without review.
8. Processing failure leaves the original usable and offers a controlled retry.
9. An unauthorized user cannot alter assets; private originals cannot be fetched anonymously.
10. Removing publication consent prevents public delivery of the affected image, subject to cache invalidation policy.

## 10. Implementation phases

| Phase       | Content                                                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 (MVP)     | Raster upload, Supabase Storage, asynchronous remove.bg adapter, idempotent processing, previews, approval, rollback, and player/club/team display.      |
| 2           | Sanitized SVG support, enhanced logo transparency detection, bulk migration of existing assets, monitoring dashboard, and optional self-hosted provider. |

## 11. Decisions and open points

**Chosen:** one-time processing on upload; preserve original; transparent reusable derivatives; no AI calls during
display; shared pipeline for player photos and club/team logos.

**To confirm before release:**

- eligible editing roles per entity;
- provider selection and processing budget;
- whether review is mandatory for every asset or only uncertain results;
- public-photo consent workflow;
- final retention periods and image limits.
