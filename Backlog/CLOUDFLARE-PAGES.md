# Volley Horizon sur Cloudflare Pages : guide gardé pour plus tard

**Statut :** décidé le 2026-12-23 pour la 1.0 (voir « 1 bis » de [RELEASE-1.0.md](RELEASE-1.0.md)). Rien n'est
déployé sur Cloudflare. Choix : deux projets Pages, le site sur `volleyhorizon.fr` et l'appli sur
`app.volleyhorizon.fr` ; domaines `.fr` et `.com`. Le script `tools/build_public.py` fabrique `dist/app` et `dist/site`.

## Ce qui concerne Volley Horizon (à lire avant le guide)

- **Hébergement actuel :** GitHub Pages, gardé jusqu'au contrôle sur Cloudflare.
- **Limite de taille :** Cloudflare Pages refuse un fichier de plus de 25 Mo. L'archive du modèle vocal
  (`models/vosk-model-small-fr-0.22.tar.gz`, 40 Mo, hors du dépôt depuis le 27/12 : release GitHub `voice-model-fr-0.22`,
  `tools/fetch_voice_model.py`) doit donc être hébergée ailleurs (traité dans un second temps, voir
  [APRES-1.0.md](APRES-1.0.md)) ; le script s'arrête et la nomme s'il la trouve dans le dossier à publier, d'où
  `--exclude models`.
- **Dossier publié :** le site est à la racine du dépôt, ce qui correspond à l'option B du guide. Publier la racine
  telle quelle exposerait `docs/`, `supabase/`, `tests/`, `Backlog/` et `tools/`. Il faut d'abord un dossier de sortie
  qui ne contient que les fichiers publics (pages HTML, `css/`, `js/`, images, `sw.js`, manifeste). On peut l'obtenir
  avec un petit script de copie lancé comme « build command », sans déplacer les fichiers ni casser les chemins
  relatifs. La liste des fichiers mis en cache par `sw.js` doit rester juste.
- **Routes :** les pages de club et d'équipe utilisent des adresses à dièse (`spectator.html#clubs&c=…&t=…`). Un lien
  direct ne pose donc pas de problème de 404 ni de règle de repli.
- **Supabase :** `js/sync-config.js` contient l'URL et la clé publique du projet de test. La bascule demande le projet
  de production, sa clé publique et les migrations 019 à 027 appliquées (tâches déjà ouvertes). Il faudra aussi mettre
  à jour les adresses de retour de l'authentification pour le nouveau domaine.
- **Calendrier FFVolley :** la lecture tourne dans GitHub Actions (`official-sync.yml`) et reste coupée jusqu'à
  l'accord écrit de la FFVB. Le changement d'hébergement ne la touche pas.
- **Secrets :** aucun secret dans le code livré au navigateur ; les adresses de base (`SUPABASE_DB_URL`,
  `HEALTH_DB_URL`, `OFFICIAL_SYNC_DB_URL`) restent des secrets GitHub et ne vont jamais dans Cloudflare Pages.

Le guide reçu suit, tel quel (en anglais).

---

# Volley Horizon — Cloudflare Pages deployment guide

**Version:** 1.0  
**Date:** 2026-12-23  
**Scope:** existing HTML, CSS and vanilla JavaScript website; Supabase backend (existing development project in Frankfurt).  
**Status:** implementation guide, not a record of an actual deployment.

## 1. Target architecture and decisions

- **Frontend:** Cloudflare Pages, deployed from a private GitHub repository, with automatic production deployments from `main` and preview deployments from pull requests.
- **Backend:** Supabase PostgreSQL, Auth, Realtime and Storage. Keep the existing Frankfurt development project; create a separate production Supabase project before public launch.
- **Privileged operations:** Supabase Edge Functions or another trusted backend. Never put secret database keys in HTML/JS.
- **Federation data:** a server-side, rate-limited, centrally cached scheduled synchronization only if the source's terms and reuse permissions allow it. A weekly schedule is a product preference, not legal authorization.
- **Public pages:** club/team pages can be generated dynamically by browser JavaScript from URLs and Supabase data. No separate HTML file is needed per team.

> **Platform note (December 2026):** Cloudflare's current documentation recommends **Workers Static Assets / Workers Builds for new static sites**. Pages remains supported and is the subject of this guide because Volley Horizon has selected it. Re-evaluate Workers when planning a substantial platform migration.

## 2. Prerequisites

1. Cloudflare account: <https://dash.cloudflare.com/>.
2. GitHub account and access to the Volley Horizon source repository.
3. A working website containing an entry-point `index.html`.
4. Existing Supabase development project, with project URL and **publishable** API key.
5. Optional: a domain registered with a domain registrar.
6. Locally: Git and a modern browser. Node.js is **not required** for a plain HTML/JS site without a build step.

Before deployment, confirm:

- No passwords, `.env` secrets, Supabase secret/service-role keys, or private tokens are committed to Git.
- All CSS, JS, image and font paths resolve correctly when hosted at the domain root.
- The app works over HTTPS and does not call `http://` APIs (mixed content).
- Supabase RLS and SQL grants are configured for every exposed table, view, and function.
- The code has a clear production entry point.

## 3. Choose the published directory

### Option A — recommended for an existing site already under `public/`

```text
volley-horizon/
  public/
    index.html
    css/
    js/
    images/
  docs/
    VOLLEY_HORIZON_CLOUDFLARE_DEPLOYMENT.md
  .gitignore
```

Cloudflare **Build output directory:** `public`.

### Option B — HTML files at repository root

```text
volley-horizon/
  index.html
  css/
  js/
  images/
  docs/
  .gitignore
```

Cloudflare **Build output directory:** `.` (repository root). **Caution:** this may publish unintended repository files, including documentation or configuration. Prefer moving only public assets to `public/` before launch, and verify that private files are not exposed.

Do not move files blindly if existing relative paths would break. First identify the actual website root in the current project.

## 4. Prepare GitHub

If the project is **already** a Git repository with a remote, skip initialization and use its current remote. Check:

```bash
git status
git remote -v
git branch --show-current
```

If it is not yet under Git, create a **private** repository on GitHub, then from the project directory:

```bash
git init
git add .
git commit -m "Prepare Volley Horizon website for deployment"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY.git
git push -u origin main
```

Replace `YOUR_ACCOUNT` and `YOUR_REPOSITORY`. Do not run `git remote add origin` if `origin` already exists. Review `git status` and the staged file list (`git diff --cached --name-only`) **before** committing.

Suggested `.gitignore` entries (adjust to the project):

```gitignore
.env
.env.*
!.env.example
node_modules/
.DS_Store
*.log
```

**Important:** `.gitignore` does not remove secrets that were previously committed. If a secret was exposed, rotate it in the provider dashboard and remove it from Git history using an appropriate procedure.

## 5. Create the Cloudflare Pages project

1. Sign in to <https://dash.cloudflare.com/>.
2. Open **Workers & Pages**.
3. Choose **Create application**. Select the option to continue to **Cloudflare Pages** (the interface may prioritize Workers).
4. Select **Import an existing Git repository**.
5. Choose **GitHub**, authorize access, and select the Volley Horizon repository.
6. Choose **Begin setup**.
7. Configure:

| Setting | Value for plain HTML/JS |
|---|---|
| Project name | `volley-horizon` (if available) |
| Production branch | `main` |
| Framework preset | `None` / no framework |
| Build command | `exit 0` |
| Build output directory | `public` (Option A) or `.` (Option B) |
| Root directory | repository root, unless this is a monorepo |

8. Select **Save and Deploy** (or the equivalent deploy button).
9. Wait for a successful build/deployment status.
10. Open the assigned address, typically `https://volley-horizon.pages.dev` if that name is available.

**Do not assume the example hostname is yours:** copy the actual URL from the Cloudflare dashboard.

Cloudflare documents `exit 0` for static HTML projects with no build step. If you later introduce a bundler, replace it with the actual build command and its output directory.

**Git integration choice:** Cloudflare states that a Git-integrated Pages project cannot later be switched to the Direct Upload project type. You can still disable automatic builds and deploy with Wrangler CLI in certain workflows; do not select Direct Upload for this Git-driven procedure.

## 6. Validate the first deployment

Check these URLs on the assigned `pages.dev` domain:

- `/` loads the correct `index.html`.
- Styles, scripts, logos, and photos load (browser DevTools > Network: no unexpected 404s).
- All navigation buttons and links work.
- Directly opening a deep link works (e.g. a club/team page).
- Browser console contains no uncaught errors.
- HTTPS is active and no mixed-content warnings appear.
- Mobile layout works at 320px width and on a tablet.

**Routing caution:** Cloudflare Pages serves a matching HTML file for ordinary routes. For a single-page app, Pages can fall back to root `index.html` on unmatched paths, **unless** a root `404.html` is present. Test deep links and choose routing/404 behavior deliberately. Do not add a blanket redirect rule without checking the existing routing scheme.

## 7. Connect the browser to Supabase safely

The frontend can contain a Supabase **project URL** and **publishable key**. These are public identifiers, **not authorization controls**. Access is controlled by SQL grants, RLS policies and authentication.

Example (adapt the import to the library version already used by Volley Horizon):

```js
// Public browser configuration only; not secret credentials.
const SUPABASE_URL = 'https://YOUR_PROJECT_REF.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_REPLACE_ME';

// If the Supabase JS library is loaded and exposes `supabase` globally:
const db = supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
```

For production:

1. Create a separate production Supabase project (prefer the appropriate EU region).
2. Apply reviewed SQL migrations and RLS/grants to production.
3. Configure production Auth site URL and permitted redirect URLs for the custom domain and necessary preview environments.
4. Configure Storage bucket visibility and policies; do not make private videos or player data public by accident.
5. Update the frontend to use the production project URL and publishable key.
6. Test logged-out, logged-in coach, club admin and spectator permissions separately.

**Never expose** `sb_secret_...`, legacy `service_role`, database passwords, webhook signing secrets, or third-party private API tokens in JavaScript delivered to browsers. Cloudflare Pages environment variables are **not automatically secret** if you inject them into frontend assets during a build. Server-side secrets belong in trusted runtime configuration only.

## 8. Set up a custom domain

Example only: replace `YOUR_DOMAIN` with the actual purchased domain.

1. In Cloudflare, open **Workers & Pages > volley-horizon > Custom domains**.
2. Choose **Set up a custom domain**.
3. Enter `www.YOUR_DOMAIN` or `YOUR_DOMAIN`.
4. Follow the DNS instructions shown in Cloudflare.
5. Wait until the custom domain and HTTPS certificate are active.
6. Test HTTPS and choose a canonical host (`www` or apex); redirect the other host appropriately.

**Apex domain** (`YOUR_DOMAIN`): Cloudflare requires the domain to be added as a zone with nameservers configured for Cloudflare.

**Subdomain** (`www.YOUR_DOMAIN`): a CNAME pointing to the assigned `<project>.pages.dev` hostname may be used as documented. **Always associate the custom domain in the Pages dashboard first**, not only by manually creating a DNS record.

For Auth, update Supabase redirect allowlists after the final domain is active. Keep preview domains restricted to non-production data where practical.

## 9. CI/CD and preview workflow

Recommended branches:

- `main`: public production deployment.
- `develop` or feature branches: integration/preview work.
- Pull requests: Cloudflare preview deployments for testing before merge.

Release sequence:

1. Create a feature branch.
2. Make and test changes locally.
3. Push the branch to GitHub.
4. Open a pull request and review the Cloudflare preview URL.
5. Test navigation, Supabase permissions and responsive design.
6. Merge into `main` only when approved.
7. Verify the production deployment and monitor errors.

Never use a production Supabase secret or unrestricted privileged endpoint in a publicly accessible preview build.

## 10. Security and operational checklist

### Before launch

- [ ] Repository contains no secrets or private customer data.
- [ ] Separate Supabase development and production projects.
- [ ] RLS enabled and explicit least-privilege SQL grants verified.
- [ ] Coach/admin mutations require authorization enforced server-side or by RLS, not only hidden UI buttons.
- [ ] Supabase Auth redirect allowlist reviewed.
- [ ] Storage access policies reviewed for player photos, logos and match videos.
- [ ] Custom domain HTTPS active.
- [ ] Error handling and user-friendly offline/network failures tested.
- [ ] Privacy notice, cookies/analytics and legal notices reviewed for applicable law.
- [ ] Monitoring, backup/restore and incident-response owner defined.
- [ ] FFvolley data reuse permissions assessed before automated ingestion.

### After launch

- [ ] Monitor Cloudflare deployment failures and traffic.
- [ ] Monitor Supabase database, egress, Realtime and storage quotas.
- [ ] Review access logs and application errors regularly.
- [ ] Test a rollback using Cloudflare's deployment history.
- [ ] Test database restoration procedures separately; rolling back frontend code does **not** roll back database migrations.
- [ ] Add spend alerts and budget limits where supported.

## 11. Troubleshooting

| Symptom | Check / corrective action |
|---|---|
| Deployment succeeds but home page is 404 | Verify `index.html` is directly inside the configured build output directory. |
| CSS/JS missing | Check file paths, case sensitivity, base paths and browser Network tab. |
| Deep link returns 404 | Check SPA fallback, presence of root `404.html`, or static route files. |
| Browser shows CORS or network error | Inspect the exact failed request and endpoint; check Supabase URL, HTTPS and allowed origins if applicable. |
| Supabase returns 401/403 | Check authentication session, publishable key, SQL grants and RLS policies. Never solve by exposing secret keys. |
| Login callback fails | Check Supabase Auth site URL and allowed redirect URLs. |
| Domain does not resolve | Check domain association in Pages, DNS records/nameservers and certificate status. |
| Preview writes production data | Separate backend environments and keys; disable the preview until corrected. |
| New commit not deployed | Check Git integration permissions, selected branch, build logs and automatic deployment settings. |

## 12. Acceptance criteria

The deployment is accepted only when:

1. A GitHub commit to `main` triggers a successful Cloudflare Pages deployment.
2. The published site loads on HTTPS with no missing assets.
3. At least one public club page and one public team page load from Supabase.
4. Coach and spectator views display correctly on desktop, mobile and portrait tablet.
5. Logged-out visitors cannot modify protected data.
6. Club administrators cannot modify another club's records.
7. Production credentials and data are isolated from preview/development.
8. The production custom domain works, if one has been purchased.
9. A documented rollback and incident procedure exists.

## 13. Implementation record (fill in during actual deployment)

| Item | Value |
|---|---|
| GitHub repository | TODO |
| Cloudflare account | TODO |
| Pages project name | TODO |
| Published directory | TODO |
| Production branch | `main` unless changed |
| pages.dev URL | TODO |
| Custom domain | TODO |
| Supabase development project reference | TODO |
| Supabase production project reference | TODO |
| Production region | TODO |
| First successful deployment date | TODO |
| Deployment owner | TODO |
| Acceptance test status | TODO |

## 14. Official references (checked 2026-12-23)

- [Cloudflare Pages: Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Cloudflare Pages: Static HTML](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)
- [Cloudflare Pages: Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)
- [Cloudflare Pages: Serving Pages / SPA routing](https://developers.cloudflare.com/pages/configuration/serving-pages/)
- [Cloudflare Pages: Redirects](https://developers.cloudflare.com/pages/configuration/redirects/)
- [Cloudflare Pages: Direct Upload constraints](https://developers.cloudflare.com/pages/get-started/direct-upload/)
- [Cloudflare: new-project guidance for Workers Static Assets](https://developers.cloudflare.com/pages/get-started/)
- [Supabase: Securing your data](https://supabase.com/docs/guides/database/secure-data)
- [Supabase: Securing your API](https://supabase.com/docs/guides/api/securing-your-api)
- [Supabase: Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
