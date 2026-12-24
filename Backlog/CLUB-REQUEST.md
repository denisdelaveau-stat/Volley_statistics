# Demande de création de club (construit le 2026-12-23)

**État : construit et fusionné ; inscription devenue automatique le 2026-12-24 (migration 034, variante B)** (migrations 029 à 032, spécifications `UI-ADMIN-31` et `-34`, `SYS-SHARE-35` et `-36`). Page de demande `club-request.html`, écran « Demandes » de la console, guide officiel `aide.html#club`, plan de test manuel `Backlog/SYS-MANUAL-TESTS.md` §8. Décision 1 : option C (compteur dans la console) ; l'envoi automatique d'e-mails (option A) est à revoir près du lancement.

Le parcours voulu par le propriétaire :

1. **Site vitrine** : une entrée du menu « Demande de création de club ».
2. **Formulaire** : nom du club, ville, e-mail de l'administrateur du club (+ acceptation de la confidentialité).
3. **Notification** : un e-mail prévient l'administrateur de Volley Horizon.
4. **Confirmation de l'adresse** (depuis le 2026-12-24, plus de validation par l'administrateur) : la page envoie un lien à l'adresse ; le club est **créé au clic** sur ce lien, ce qui prouve que l'adresse existe et est celle du demandeur. L'administrateur de Volley Horizon peut renvoyer l'e-mail, annuler une demande, ou suspendre un club en cas de doute (Plateforme › Demandes, Clubs). Un club n'est jamais public de lui-même : il apparaît dans l'annuaire quand son administrateur le décide ; deux clubs ne peuvent pas être listés sous le même nom et la même ville.
5. **Ensuite** : l'administrateur du club saisit toutes les informations de son club, crée ses équipes et ses joueurs (console, migration 028).

## Conception proposée (sans clé de service dans le navigateur)

| Étape | Mécanisme |
|---|---|
| Formulaire public | fonction `request_club(nom, ville, e-mail, accepte)` appelable sans compte : écrit dans une table `club_requests`, limite d'appels, champ piège anti-robot, e-mail et longueurs contrôlés |
| E-mail à l'administrateur | **à décider** (voir ci-dessous) ; en plus, un compteur « n demandes » dans la console |
| Validation | console Plateforme › Demandes : Valider / Refuser ; valider crée le club (nom, ville) et marque la demande `APPROUVÉE` |
| Rattachement de l'administrateur | l'e-mail demandé est confirmé par Supabase à l'inscription : dès qu'un compte avec **cet e-mail confirmé** existe, il devient `ADMIN` du club (déclencheur à l'inscription, ou à la validation si le compte existe déjà) ; aucune clé de service |
| Après | le droit « peut créer un club » n'est plus nécessaire pour ce parcours |

## Décisions à prendre

1. **Envoi de l'e-mail à l'administrateur de la plateforme** : (A) fonction Supabase + service d'envoi (compte et clé à créer) ; (B) tâche GitHub planifiée qui envoie un e-mail récapitulatif (secret SMTP) ; (C) pas d'e-mail pour la 1.0 : compteur et pastille dans la console, plus l'alerte nocturne existante. Recommandation : C pour la 1.0, A ensuite.
2. **Le demandeur n'a pas encore de compte** : il reçoit un e-mail de bienvenue ? (dépend de la décision 1) ; sinon la page de confirmation lui dit de créer son compte avec l'e-mail donné.
3. **Refus** : motif libre court, conservé 12 mois, puis effacé.
4. **Confidentialité** : les demandes contiennent un e-mail : à ajouter à la politique (durée de conservation).

Spécifications à écrire : SYS-SHARE (règle 36 : l'autorisation devient une validation de demande), UI-ADMIN (écran Demandes), UI-SITE (entrée du menu et formulaire).

## Lancement : courriel aux clubs (décidé le 2026-12-23)

Quand Volley Horizon sera en production, le propriétaire écrira à tous les clubs : la procédure pour créer un club, et la présentation de Volley Horizon.

À préparer avant l'envoi :
- une **adresse courte et stable** pour la demande de création (par exemple `volleyhorizon.fr/demande`), qui ne change plus ;
- le **texte de la procédure** en trois étapes : demander, créer son compte avec l'e-mail donné, saisir son club, ses équipes et ses joueurs ;
- le **courriel** (objet, présentation, lien, désinscription), écrit à la demande du propriétaire, une fois la production prête ;
- une **page de demande qui tient une rafale** : plusieurs dizaines de demandes le même jour (limite d'appels, liste de la console triée par date) ;
- les **règles d'envoi** : expéditeur identifié, lien de désinscription, adresses issues de sources publiques du club lui-même ; ne pas réutiliser des données de la FFVB sans son accord écrit (la lecture des calendriers est elle-même en attente de ce consentement).
