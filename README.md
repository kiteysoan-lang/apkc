# Assemblée provinciale du Kongo-Central

Portail institutionnel et citoyen React + Vite et Supabase : actualités parlementaires, vidéos, annuaire des élus, doléances et suivi.

## Arborescence

```text
apkc/
├── .gitignore
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── .env.example
├── README.md
├── .vscode/
│   ├── extensions.json
│   └── settings.json
├── public/
│   ├── favicon.svg
│   ├── apkc-app-icon.svg
│   ├── manifest.webmanifest
│   ├── sw.js
│   ├── apkc-cover.jpeg
│   └── logo_apkc.webp
├── supabase/
│   ├── schema.sql
│   ├── functions/
│   │   ├── deno.json
│   │   ├── deno.lock
│   │   ├── change-first-password/
│   │   │   └── index.ts
│   │   └── create-deputy-account/
│   │       └── index.ts
│   └── migrations/
│       ├── 20261209_admin_role_bootstrap.sql
│       ├── 20261209_homepage_sections.sql
│       ├── 20261209_press_plenary_deputy_sites.sql
│       ├── 20261210_deputy_slugs_videos.sql
│       ├── 20261211_deputy_profile_details.sql
│       ├── 20261212_deputy_first_login_password.sql
│       ├── 20261213_deputy_institutional_email.sql
│       └── 20261214_deputy_structured_names.sql
└── src/
    ├── App.jsx
    ├── main.jsx
    ├── index.css
    ├── components/
    │   ├── AdminContentManager.jsx
    │   ├── AssemblyVideos.jsx
    │   ├── DeputySiteManager.jsx
    │   ├── FirstLoginRedirect.jsx
    │   ├── Footer.jsx
    │   ├── InstallAppButton.jsx
    │   └── Navbar.jsx
    ├── i18n/
    │   ├── fr.json
    │   └── kikongo.json
    ├── lib/
    │   ├── data.js
    │   ├── deputyEmail.js
    │   ├── image.js
    │   ├── parliament.js
    │   ├── supabase.js
    │   └── youtube.js
    └── pages/
        ├── Dashboard.jsx
        ├── ChangeFirstPassword.jsx
        ├── DeputiesDirectory.jsx
        ├── Grievances.jsx
        ├── Home.jsx
        ├── Login.jsx
        ├── ParliamentaryWork.jsx
        ├── Plenary.jsx
        ├── Press.jsx
        ├── SubmitGrievance.jsx
        ├── Tracking.jsx
        ├── DeputyProfile.jsx
        ├── VirtualTour.jsx
        └── VisitRequest.jsx
```

## Lancement

1. Installer les dépendances avec `npm install`.
2. Sur un nouveau projet Supabase, exécuter `supabase/schema.sql` dans le SQL Editor. Si le schéma initial du portail a déjà été installé, exécuter les migrations de `supabase/migrations/` qui ne l'ont pas encore été.
3. Copier `.env.example` vers `.env.local` et renseigner l'URL Supabase ainsi que la clé publique `anon`. Pour activer les vidéos, renseigner l'identifiant YouTube officiel de la chaîne dans `VITE_APKC_YOUTUBE_CHANNEL_ID`; l'URL de la chaîne peut être précisée dans `VITE_APKC_YOUTUBE_CHANNEL_URL`. Pour afficher la visite 360°, ajouter l'URL HTTPS d'intégration fournie par l'hébergeur du panorama dans `VITE_APKC_VIRTUAL_TOUR_URL`.
4. Créer les comptes des administrateurs et modérateurs via Supabase Auth. Le trigger crée leur profil avec le rôle `citizen`.
5. Pour le premier administrateur uniquement, exécuter d'abord la migration `20261209_admin_role_bootstrap.sql` si le projet avait déjà appliqué l'ancien schéma, puis affecter le rôle depuis le SQL Editor :

   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'votre-adresse@example.org');
   ```

   Le SQL Editor utilise le rôle d'administration de la base; le trigger autorise ce rôle à amorcer le premier compte. Les utilisateurs de l'application ne peuvent toujours pas modifier leur propre rôle.

6. Créer les fiches des députés dans l'administration; leurs comptes se créent ensuite avec le bouton « Créer l'accès ». Les rôles ne sont pas modifiables depuis l'interface.
7. Lancer `npm run dev`. `npm run build` valide la compilation de production.

Pour les comptes des députés, appliquer également `20261212_deputy_first_login_password.sql`, `20261213_deputy_institutional_email.sql` et `20261214_deputy_structured_names.sql` sur une base déjà créée, puis déployer les fonctions Edge `create-deputy-account` et `change-first-password`. Configurer `SUPABASE_SERVICE_ROLE_KEY` comme secret Supabase Edge Function uniquement (jamais dans `.env.local` ni dans le frontend). Dans l'administration, saisir les trois composantes du nom, puis cliquer sur « Créer l'accès ». L'adresse est générée depuis le Nom et le Postnom ou peut être définie manuellement dans la fiche avant la création du compte. Un mot de passe temporaire aléatoire s'affiche une seule fois; le député doit le remplacer à sa première connexion. Si un compte est créé sans que ses identifiants soient reçus, déployer la version à jour de `create-deputy-account`, actualiser l'annuaire administratif, puis utiliser « Réinitialiser l'accès » pour générer un nouveau mot de passe temporaire.

Sur une base existante, appliquer également `20261215_deputy_bureau_positions.sql`. La fonction au Bureau se choisit parmi Président, Vice-président, Rapporteur, Rapporteur adjoint et Questeur; chaque poste ne peut être attribué qu'à un seul député actif. Si la migration signale des doublons préexistants, corriger les attributions avant de la relancer.

La clé `service_role` ne doit jamais être utilisée dans le navigateur. Les profils agents, les fiches publiques et les catégories administratives doivent être vérifiés et renseignés avant la mise en production. Les secteurs/communes des territoires sont laissés à compléter avec les référentiels locaux officiels; les trois communes de Matadi et de Boma sont préremplies.

Les preuves sont stockées dans un bucket privé. Elles ne sont lisibles qu'après publication de la doléance. Les codes de suivi donnent accès à une vue limitée sans nom ni téléphone. Les comptes citoyens déclarent leur circonscription à l'inscription; les appuis sont réservés aux comptes connectés de cette même circonscription, à raison d'un appui par compte et par doléance.

Les fichiers `src/i18n/*.json` fournissent les clés prêtes à traduire. Le dictionnaire Kikongo doit être revu par des locuteurs avant activation dans l'interface.

La page d'accueil présente les rubriques institutionnelles (vidéos, Présidence et députés, découverte de l'Assemblée, travaux parlementaires et informations pratiques). Les fiches de la Présidence utilisent le champ facultatif `institutional_title` des députés; les titres et textes officiels doivent être validés et publiés par l'administration.

Les demandes de visite scolaire sont envoyées par un adulte référent, sans noms d'élèves, et peuvent être consultées et traitées dans l'espace d'administration, onglet « Visites scolaires ». Les boutons presse et plénière renvoient vers les communiqués et les informations de séance publiés dans les travaux parlementaires.

L'Espace Presse affiche les actualités publiées. La page plénière recueille les demandes d'inscription et rappelle que seule la confirmation du Secrétariat valide la présence. Chaque fiche député dispose d'un mini-site public à l'adresse `/<slug-du-nom>`; le député associé peut gérer ses renseignements biographiques, les noms de ses collaborateurs (un nom par ligne), ses fonctions, ses adresses, ses liens officiels, ses publications et jusqu'à quatre vidéos YouTube récentes (commission ou séance) depuis son tableau de bord. Son adresse institutionnelle est créée par défaut en concaténant le Nom et le Postnom normalisés (par exemple `nompostnom@apkc.cd`); l'administration peut saisir une adresse différente du domaine `@apkc.cd` avant la création du compte. L'adresse doit être créée ou redirigée par l'administrateur du domaine pour recevoir les messages. Sur une base existante, appliquez les migrations dans l'ordre, dont `20261209_press_plenary_deputy_sites.sql`, `20261210_deputy_slugs_videos.sql`, `20261211_deputy_profile_details.sql`, `20261212_deputy_first_login_password.sql`, `20261213_deputy_institutional_email.sql` et `20261214_deputy_structured_names.sql`.

La route `/visite-360` accueille la visite virtuelle de la nouvelle Assemblée. Elle affiche un lecteur intégré uniquement lorsque `VITE_APKC_VIRTUAL_TOUR_URL` contient une URL HTTPS d'intégration valide; sans panorama officiel configuré, elle indique que la visite est en préparation.

Le menu reste visible pendant le défilement et remplace « Connexion » par « Mon espace » après authentification. Le portail est installable comme application web progressive (PWA) sur un hébergement HTTPS; le bouton d'installation ouvre l'invite native du navigateur lorsqu'elle est disponible et explique la procédure dans les autres cas.
