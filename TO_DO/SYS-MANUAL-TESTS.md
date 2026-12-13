# Vérifications manuelles restantes : ce que TEST_SYS ne peut pas faire

Le plan manuel de 158 étapes est remplacé par **TEST_SYS**, la suite automatique de bout en bout (`tests/test_sys/`). Elle tourne contre le vrai serveur d'essai, avec un iPhone, un iPad et un PC simulés en même temps, et crée ses propres comptes fictifs à chaque exécution. La correspondance de chaque ancienne étape avec son test est dans `tests/test_sys/README.md`.

Restent ici les seules vérifications qui demandent un **vrai appareil** ou un **vrai service de notification**. Coche chaque ligne : OK, ou KO avec ce que tu vois. La page HTML garde tes cases et tes notes sur l'appareil et produit un rapport à enregistrer (bouton « Exporter le rapport »).

## 1. Lancer TEST_SYS

Dans PowerShell, depuis le dossier du dépôt. Le script demande la clé publique (`sb_publishable_…`). Pour les essais qui ont besoin de la base, saisis d'abord toi-même `$env:SUPABASE_DB_URL` (comme pour pgTAP), jamais dans le chat.

```
powershell -ExecutionPolicy Bypass -File tests/test_sys/run.ps1
```

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 1.1 | PC / technique | lancer `run.ps1` sans `SUPABASE_DB_URL` | aucun échec ; quelques essais ignorés (base) ; 2 échecs attendus (`xfail`, SYS-SHARE-02 et -16, pas encore construits) | |
| 1.2 | PC / technique | définir `$env:SUPABASE_DB_URL`, relancer `run.ps1` | aucun échec et aucun essai ignoré pour la base (pgTAP, administration web, `SCORER`, notifications) | |

## 2. Vrai iPhone et vrai iPad (appli installée)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 2.1 | iPhone / tous | supprimer l'icône de l'écran d'accueil, rouvrir le site dans Safari, Partager, « Sur l'écran d'accueil » | « Horizon » sous l'icône | |
| 2.2 | iPhone / tous | fermer complètement l'appli, l'ouvrir depuis l'icône | animation tout de suite, fond nuit, **pas de flash blanc**, aucun trait rose | |
| 2.3 | iPhone / tous | Réglages iOS, Accessibilité, « Réduire les animations » activé, relancer l'appli | pas d'animation, accueil direct | |
| 2.4 | iPad / tous | même installation, portrait puis paysage | animation correcte, pas d'écran blanc | |

## 3. Vraie notification (après le déploiement de la fonction, guide §5.6)

| # | Appareil / rôle | À faire | Attendu | Résultat |
|---|---|---|---|---|
| 3.1 | PC / technique | suivre les 5 étapes du guide §5.6 (les clés privées, tu les tapes toi-même) | fonction déployée, webhook créé | |
| 3.2 | PC / supporter | s'abonner par un lien d'abonnement, cocher une équipe, allumer « Me notifier », accepter l'autorisation | interrupteur allumé | |
| 3.3 | iPhone / saisie | démarrer un match synchronisé de cette équipe, fenêtre du PC en arrière-plan | en quelques secondes, une notification « match commencé » sur le PC | |
| 3.4 | PC / supporter | cliquer la notification | la vue Spectateur du match s'ouvre, « EN DIRECT » | |
| 3.5 | iPad / supporter (appli installée) | se connecter, « Mes équipes », allumer « Me notifier », puis l'iPhone démarre un match | notification reçue sur l'iPad | |

## Hors de ce plan (pas encore construit)

Téléchargement d'un match en fichier depuis la liste serveur, plan payant et sauvegardes (A4). Administration web : clubs, membres et invitations, matchs, liens partagés, règle des mineurs, version anglaise.
