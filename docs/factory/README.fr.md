# Software factory de Volley Horizon

[English version](README.en.md) · Spécification : [SYS-FACTORY](../specs/SYS-FACTORY.md) · Dernière mise à jour : 2026-12-21

Ce document décrit comment l'application est construite au quotidien par le product owner et Claude Code, et chaque
composant qui automatise ce travail : les **skills**, les **subagents**, les **serveurs MCP** et les **hooks git**
déjà en place. Le périmètre a été réduit le 2026-12-21 (un développeur, une machine) : voir §6. Pour chacun : son rôle, ses fichiers, ce qu'il a le droit de faire, et comment il parle
aux autres.

## 1. Vue d'ensemble

```mermaid
flowchart LR
    PO([Product owner<br/>mots-clés GO]) -->|GO BUILD, GO CLI...| CC[Claude Code<br/>session principale]
    CC -->|charge| SK[Skills<br/>.claude/skills]
    CC -->|délègue| SA[Subagents<br/>test-runner, reviewer]
    CC -->|appelle| MCP[Serveur MCP GitHub<br/>.mcp.json]
    CC -->|git commit / push| GIT[(Dépôt git<br/>branche de travail)]
    GIT -->|pre-commit| STAMP[stamp_build.py<br/>numéro de build]
    GIT -->|pre-push| TT[targeted_tests.py<br/>tests ciblés]
    GIT -->|push| GH[(GitHub<br/>PR, CI, Pages)]
    MCP --> GH
    CC -. après la 1.0, lecture seule .-> SB[(Supabase)]
    PO -->|ouvre et fusionne la PR| GH
```

Trois règles traversent tout le schéma :

- **Le product owner décide, Claude exécute.** Chaque commande GO fait ce qu'elle nomme et rien de plus. Seul le
  product owner ouvre et fusionne une pull request ; `main` est protégée.
- **Tout est versionné.** Skills, subagents et configuration MCP sont des fichiers du dépôt, relus dans une
  PR. La mémoire de Claude ne garde que les décisions et l'état du travail.
- **Aucun secret dans un fichier.** Les clés et jetons viennent de variables d'environnement ; la clé publique de
  TEST_SYS est donnée pour une commande et jamais écrite ; `SUPABASE_DB_URL` n'est jamais demandée.

## 2. État des composants

| Composant | Fichier | Rôle | État |
|---|---|---|---|
| Hook pre-commit | `.githooks/pre-commit` → `tools/stamp_build.py` | Écrit le numéro de build dans `index.html` et `sw.js` | En place |
| Hook pre-push | `.githooks/pre-push` → `tools/targeted_tests.py` | Lance les tests des fichiers modifiés ; bloque le push en cas d'échec | En place |
| Skill `go-build` | `.claude/skills/go-build/SKILL.md` | GO BUILD : commit, build, push, compte rendu | Livré (F1) |
| Skill `go-cli` | `.claude/skills/go-cli/` (`ci_status.py`) | GO CLI : état de la CI et cause d'un échec | Livré (F1) |
| Skill `before-after` | `.claude/skills/before-after/` (`shots.py`, `compare.py`) | Captures avant/après et page de validation | Livré (F1) |
| Skills `go-test`, `go-spec`, `test-sys`, `audit-lot` | `.claude/skills/…` | Les autres commandes et procédures | Livré (F3) |
| Subagents `test-runner`, `reviewer` | `.claude/agents/*.md` | Tests bavards et relecture hors de la conversation | Livré (F3) |
| Serveur MCP GitHub | `.mcp.json`, `.claude/settings.json` | PR, CI, journaux, annotations | Livré (F2) |
| Serveur MCP Supabase | `.mcp.json` | Lecture seule : journaux, état des migrations | Après la 1.0 (F4) |

## 3. Les skills

Un skill est un dossier `.claude/skills/<nom>/` avec un fichier `SKILL.md` : un en-tête (nom, description, outils
permis) puis les instructions, et parfois des scripts. Claude le charge quand le product owner tape `/<nom>`, ou quand
la description correspond à la tâche. Depuis le 2026-12-21 les mots-clés GO sont facultatifs (SYS-FACTORY-18) : à la fin de chaque changement terminé,
Claude lance les tests ciblés, met les specs à jour, commit et pousse sur la branche (`go-build`), puis surveille la CI
en arrière-plan (`ci_status.py --wait`, SYS-FACTORY-19) : vert, une ligne ; rouge, il corrige et repousse. Un changement visible s'arrête d'abord sur la page avant/après.
Les PR, les merges, GO WEB et `main` restent à la demande.

### 3.1 `go-build` — GO BUILD

```mermaid
sequenceDiagram
    actor PO as Product owner
    participant CC as Claude Code
    participant G as git (branche)
    participant H1 as pre-commit<br/>stamp_build.py
    participant H2 as pre-push<br/>targeted_tests.py
    participant GH as GitHub
    PO->>CC: GO BUILD
    CC->>G: branche courante ?
    alt branche = main
        CC-->>PO: refus « pas de commit sur main » + nom de branche proposé
    else branche de travail
        CC->>G: git add (fichiers du changement seulement)
        CC->>G: git commit (message en anglais)
        G->>H1: avant le commit
        H1-->>G: build N écrit dans index.html et sw.js
        CC->>G: git push (en arrière-plan)
        G->>H2: avant le push
        H2-->>G: tests ciblés : OK ou ÉCHEC
        alt OK
            G->>GH: branche poussée
            CC-->>PO: branche, commit, build N, « tu peux ouvrir la PR »
        else ÉCHEC
            CC->>CC: relance seule des tests en échec
            CC-->>PO: flake prouvé → nouveau push ; vrai défaut → compte rendu, pas de --no-verify
        end
    end
```

Points précis :

- Un fichier qui n'appartient pas au changement est mis de côté avant le commit, puis remis sur sa propre branche.
- Dans un worktree séparé, `node_modules` est d'abord relié au dépôt principal, sinon le contrôle CSS échoue.
- GO BUILD n'attend jamais la CI au premier plan : il lance une surveillance en arrière-plan (SYS-FACTORY-19).

### 3.2 `go-cli` — GO CLI

`ci_status.py [branche|sha]` lit l'API GitHub : un appel par passage, deux de plus par job en échec (60 appels par
heure sans jeton ; `GITHUB_TOKEN` est utilisé s'il existe). Il affiche chaque workflow (Tests, TEST_SYS database,
Pages) et, pour un échec, l'étape et l'assertion.

```mermaid
flowchart TD
    A[GO CLI] --> B[git fetch]
    B --> C[ci_status.py]
    C -->|aucun passage| D[« la CI ne tourne que sur une PR et sur main »]
    C -->|en cours| E[le dire, sans boucle d'attente]
    C -->|succès| F[tout est vert]
    C -->|échec| G[étape + assertion]
    G --> H{reproduit seul ?}
    H -->|passe seul| I[flake de charge, preuve à l'appui]
    H -->|échoue| J[cause + correctif proposé]
    C -.->|plus tard| K[serveur MCP GitHub<br/>le script reste le secours]
```

### 3.3 `before-after` — captures avant/après

Règle du product owner : aucun changement visuel n'est commité avant qu'il l'ait vu.

```mermaid
flowchart LR
    M[(main)] -->|git worktree add| WB[worktree « avant »]
    BR[(branche de travail)] --> WA[copie de travail « après »]
    WB -->|shots.py| PB[captures avant]
    WA -->|shots.py| PA[captures après]
    PB --> CMP[compare.py<br/>pixel par pixel]
    PA --> CMP
    CMP --> P[page privée<br/>avant à gauche, après à droite]
    P --> PO([Product owner valide])
    PO -->|oui| COMMIT[GO BUILD]
    PO -->|non| FIX[ajuster]
```

- `shots.py ROOT OUT --only home,coach,capture,spectator` utilise les helpers de tests de chaque côté (mêmes
  données). Appareils : iPhone 13 (390 × 844), iPad paysage et portrait, ordinateur ; Vue coach sur iPad seulement.
- Deux séries du même code donnent des pixels identiques : toute différence est un vrai changement.
- `compare.py` recadre la zone modifiée et produit `index.html`, publiée comme page privée.

### 3.4 Autres skills (F3)

| Skill | Commande | Ce qu'il fait |
|---|---|---|
| `go-test` | GO TEST | `tools/targeted_tests.py` sur la copie de travail ; compte rendu : nombres et chaque échec avec sa cause |
| `go-spec` | GO SPEC | Met à jour les specs touchées (exigences, traçabilité, version = dernière ligne de l'historique, `Last review`), lance `specs.test.js` ; pas de commit |
| `test-sys` | TEST_SYS / GO SYS | `tests/test_sys` contre le serveur de test, clé publique passée à la commande ; dit ce qui est ignoré faute de `SUPABASE_DB_URL` |
| `audit-lot` | « on fait le lot X » | Branche, travail, puis retrait du lot du plan et mise à jour des specs |

## 4. Les subagents

Un subagent est un fichier `.claude/agents/<nom>.md` : un en-tête (nom, description, outils, modèle) puis ses
consignes. La session principale lui confie une tâche ; il travaille dans son propre contexte et ne renvoie que son
rapport. Deux seulement, là où ils évitent de remplir la conversation.

```mermaid
flowchart TB
    CC[Session principale] -->|« lance ces tests »| TR[test-runner<br/>modèle léger, shell + lecture]
    CC -->|« relis ce diff avant GO BUILD »| RV[reviewer<br/>lecture seule]
    TR -->|nombres + échecs expliqués| CC
    RV -->|constats classés| CC
    CC -->|seule à modifier les fichiers| GIT[(dépôt)]
```

| Subagent | Outils | Reçoit | Renvoie |
|---|---|---|---|
| `test-runner` | shell, lecture | une liste de tests | nombres, et pour chaque échec : test, assertion, cause probable ; les journaux restent hors de la conversation |
| `reviewer` | lecture | un diff | constats classés : échappement HTML, textes dans les deux langues, clés de stockage, cibles de 44 px, texte de 11 px ou plus, secret, specs touchées |

## 5. Les serveurs MCP

Un serveur MCP donne à Claude des outils vers un service. Ils sont déclarés dans `.mcp.json` à la racine du dépôt ;
les jetons y sont écrits `${VARIABLE}` et lus dans l'environnement du product owner.

```mermaid
flowchart LR
    CC[Claude Code] --> GHM[MCP GitHub]
    GHM -->|jeton fin, ce dépôt seulement| GH[(GitHub<br/>PR, Actions)]
    GHM -. coupé ? .-> CI[secours : ci_status.py]
    CC -. après la 1.0 .-> SBM[MCP Supabase<br/>--read-only, un projet]
    SBM --> SBP[(Supabase production)]
```

| Serveur | Quand | Sert à | Limites |
|---|---|---|---|
| GitHub | maintenant (F2) | lire PR, passages de CI, journaux, annotations ; ouvrir une PR sur demande | jeton fin limité à ce dépôt (PR en écriture, Actions en lecture) ; jamais de fusion ni de push sur `main` |
| Supabase | après la 1.0 (F4) | journaux des fonctions (`notify-match-start`), état des migrations | `--read-only`, un seul `--project-ref` ; les migrations restent appliquées par le product owner ou la CI |

Chaque serveur peut être coupé sans casser un skill : le skill repasse par le shell.

### 5.1 Configuration du serveur GitHub (livrée)

`.mcp.json` :

```json
{
  "mcpServers": {
    "github": {
      "type": "http",
      "url": "https://api.githubcopilot.com/mcp/",
      "headers": {
        "Authorization": "Bearer ${GITHUB_PAT}",
        "X-MCP-Toolsets": "pull_requests,actions,repos"
      }
    }
  }
}
```

- **Jeton** : `GITHUB_PAT`, variable d'environnement de l'utilisateur Windows (jamais dans un fichier). Jeton
  « fine-grained » de 90 jours limité à `Volley_statistics` : Pull requests en lecture et écriture ; Actions, Contents
  et Commit statuses en lecture seule. Il sert aussi à `ci_status.py` (5 000 appels par heure au lieu de 60).
- **Outils** : le filtre `X-MCP-Toolsets` garde 33 outils sur 50 (PR, Actions, dépôt).
- **Deux barrières** contre l'écriture :

```mermaid
flowchart LR
    C[Claude veut fusionner<br/>ou pousser par MCP] --> D{.claude/settings.json}
    D -->|deny| X1[refusé avant l'appel]
    D -->|si l'appel partait quand même| T{droits du jeton}
    T -->|Contents en lecture seule| X2[refusé par GitHub]
    L[Claude lit une PR,<br/>un passage de CI, un journal] --> A{.claude/settings.json}
    A -->|allow| OK[réponse de GitHub]
```

| Règle de `.claude/settings.json` | Outils |
|---|---|
| allow (sans question) | `actions_list`, `actions_get`, `get_job_logs`, `list_pull_requests`, `pull_request_read`, `search_pull_requests`, `get_commit`, `list_commits`, `list_branches`, `ci_status.py` |
| ask (le product owner confirme) | `create_pull_request`, `update_pull_request` |
| deny (jamais) | `merge_pull_request`, `push_files`, `create_or_update_file`, `delete_file`, `create_branch`, `create_repository`, `fork_repository`, `actions_run_trigger`, `update_pull_request_branch`, `git push origin main`, `git push --no-verify` |

À l'expiration du jeton : en créer un nouveau avec les mêmes réglages et remplacer la valeur de `GITHUB_PAT`, puis
redémarrer VS Code. En attendant, GO CLI marche avec `ci_status.py` seul (60 appels par heure).

## 6. Écartés pour l'instant

Décision du 2026-12-21 : un seul développeur, une seule machine.

| Composant | Pourquoi pas maintenant | Quand le reconsidérer |
|---|---|---|
| Plugin | les fichiers de `.claude/` arrivent déjà avec `git clone` | un deuxième poste ou un contributeur |
| Serveur MCP Playwright | la suite pytest et le skill `before-after` ouvrent et photographient déjà les écrans | jamais nécessaire tant que ces deux outils suffisent |
| Subagents `ci-doctor`, `spec-writer` | les skills `go-cli` et `go-spec` font ce travail | si leur compte rendu devient trop long pour la conversation |

## 7. Le cycle complet d'un changement

```mermaid
sequenceDiagram
    actor PO as Product owner
    participant CC as Claude Code
    participant BA as before-after
    participant GB as go-build
    participant GC as go-cli
    participant GH as GitHub
    PO->>CC: « on fait le lot X »
    CC->>CC: branche depuis main, travail, tests ciblés
    opt changement visuel
        CC->>BA: captures avant/après
        BA-->>PO: page privée
        PO-->>CC: validé
    end
    PO->>CC: GO TEST
    CC-->>PO: nombres, échecs expliqués
    PO->>GB: GO BUILD
    GB->>GH: push (après les tests ciblés)
    GB-->>PO: build N, « tu peux ouvrir la PR »
    PO->>GH: ouvre la PR
    PO->>GC: GO CLI
    GC->>GH: état de la CI
    GC-->>PO: vert, ou cause de l'échec
    PO->>GH: fusionne
    PO->>CC: « supprime les branches fusionnées »
```

## 8. Sécurité

| Interdit | Garde-fou |
|---|---|
| Commit ou push sur `main` | branche protégée sur GitHub ; `go-build` refuse ; `.claude/settings.json` refuse `git push origin main` |
| `git push --no-verify` | consigne de `go-build` ; `.claude/settings.json` refuse `git push --no-verify` |
| Secret dans un fichier | variables d'environnement ; `${VAR}` dans `.mcp.json` ; recherche des préfixes de clés avant chaque PR de l'outillage |
| Écrire en production par MCP | `--read-only` et un seul `--project-ref` |
| Fusion d'une PR par Claude | aucun skill ni subagent ne fusionne ; `merge_pull_request` refusé ; le jeton n'a pas le droit Contents en écriture |

## 9. Livraison

| Tranche | Contenu | État |
|---|---|---|
| F1 | skills `go-build`, `go-cli`, `before-after` ; cette documentation | Livré |
| F2 | serveur MCP GitHub, `.claude/settings.json` | Livré |
| F3 | subagents `test-runner` et `reviewer` ; skills `go-test`, `go-spec`, `test-sys`, `audit-lot` | Livré |
| F4 | serveur MCP Supabase en lecture seule | Après la 1.0 |

Cette documentation est mise à jour à chaque tranche livrée, en même temps que la spec SYS-FACTORY.
