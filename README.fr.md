<p align="center">
  <img src="apps/desktop/src-tauri/icons/128x128@2x.png" width="112" height="112" alt="Logo de Rafale">
</p>

<h1 align="center">Rafale</h1>

<p align="center">
  Un tuteur de dactylographie pour ordinateur.<br>
  Apprenez sur votre propre disposition de clavier, mesurez votre vitesse et jouez sous pression.
</p>

<p align="center"><a href="README.md">English</a> · <b>Français</b></p>

<p align="center">
  <img src="docs/images/training.png" alt="Mode Entraînement de Rafale : une leçon au-dessus du clavier virtuel et du guide des mains" width="820">
</p>

## Fonctionnalités

- **Entraînement.** Les leçons sont générées pour la disposition de clavier choisie : rangée de
  repos, rangée du haut, rangée du bas, majuscules, ponctuation, chiffres, puis de vrais mots et
  de vraies phrases. Chaque leçon reçoit jusqu’à trois étoiles selon un objectif de précision et
  un objectif de vitesse.
- **Flow.** Tests de frappe libres au temps, au nombre de mots, sur des citations ou du code, en
  anglais, français, allemand et turc. Vitesse et précision en direct, graphique de régularité et
  résumé à la fin.
- **Arcade.** Défense spatiale : tapez le mot affiché sur un vaisseau pour le détruire avant qu’il
  n’atteigne votre base. Trois niveaux de difficulté, une campagne avec un boss ou des vagues sans
  fin, des bonus pour les séries sans faute.
- **Survie.** Vous commencez avec six secondes ; chaque mot tapé sans faute rapporte du temps,
  chaque faute coûte une seconde. Tapez vite et juste et la fenêtre accélère autour de vous
  (traînées, halo lumineux, effet fisheye, battements de cœur) ; une faute et tout retombe.
- **Zen.** Ni chrono ni score : des mots sans fin ou votre propre texte, un curseur fluide et des
  sons de touches mécaniques (doux, sourd ou cliquetant).
- **Affrontez votre fantôme.** En Entraînement et en Flow, un curseur ambré rejoue votre
  meilleure partie, et après chaque partie Rafale montre les touches et les combinaisons AltGr
  ou touches mortes qui vous ont ralenti.
- **Votre propre texte.** Déposez un fichier .txt, .md ou de code sur la fenêtre, ou collez un
  texte : Rafale le nettoie et vous le fait taper en Flow, comme leçon ou en Zen.
- **Progrès.** Chaque leçon, test et partie reste sur votre ordinateur : temps d’entraînement,
  courbe de vitesse, carte des touches lentes, étoiles par leçon et sessions récentes, avec
  export et import.
- **Un clavier comme le vôtre.** Le clavier virtuel montre toutes les couches de la disposition
  (Maj, AltGr et touches mortes), les zones des doigts et un guide des mains. Les caractères comme
  `@` ou `ê` sont accompagnés d’une aide pas à pas pour la combinaison de touches.
- **Dispositions :** anglais (US), français (France, Canada, Suisse), allemand (Allemagne,
  Suisse), turc Q et turc F ; ISO ou ANSI, portable, sans pavé numérique ou complet, touches
  Windows ou Mac.
- **Interface** en anglais, français et turc.
- **Mises à jour.** Réglages → Mises à jour vérifie la page Releases du projet, télécharge
  l’installateur signé et l’installe ; votre historique et vos réglages restent en place.
- **Respect de la vie privée.** Pas de compte, pas de télémétrie. Vos réglages restent sur
  votre ordinateur ; la seule requête réseau est la recherche de mise à jour que vous lancez
  dans Réglages → Mises à jour.

<p align="center">
  <img src="docs/images/flow.png" alt="Test de frappe en mode Flow" width="400">
  <img src="docs/images/survival.png" alt="Mode Survie à pleine vitesse : traînées, halo et effet fisheye" width="400">
  <img src="docs/images/arcade.png" alt="Mode Arcade : Défense spatiale" width="400">
</p>

## Téléchargement

Les installateurs se trouvent sur la [page Releases](https://github.com/1bslinux-web/rafale/releases).
Les copies installées peuvent se mettre à jour depuis Réglages → Mises à jour une fois le
dépôt public. Windows est la plateforme principale ; des versions macOS et Linux sont
possibles avec Tauri mais n’ont pas encore été testées.

## Compiler depuis les sources

Prérequis :

- [Node.js](https://nodejs.org/) 20 ou plus récent et [pnpm](https://pnpm.io/) 10
- [Rust](https://www.rust-lang.org/tools/install) (stable)
- Les [prérequis de Tauri 2](https://tauri.app/start/prerequisites/) pour votre système
  (sous Windows 10 et 11 : les Microsoft C++ Build Tools ; WebView2 est déjà installé)

```sh
pnpm install
pnpm dev      # lancer l’application en mode développement
pnpm build    # créer l’installateur dans apps/desktop/src-tauri/target/release/bundle
```

Autres scripts :

| Commande | Rôle |
| --- | --- |
| `pnpm test` | Lancer toutes les suites de tests |
| `pnpm typecheck` | Vérifier les types de tous les paquets |
| `pnpm dev:ui` | Servir uniquement l’interface dans un navigateur sur http://localhost:5173 |
| `pnpm build:ui` | Compiler uniquement l’interface |
| `pnpm data:generate` | Régénérer les données d’entraînement dans `data/practice` |

## Organisation du projet

```
apps/desktop      L’application : interface React (src) et coque Tauri (src-tauri)
packages/core     Moteurs en TypeScript pur : leçons, programme, modèle de clavier, Flow, Arcade,
                  Survie, historique et fantômes, nettoyage de texte
packages/ui       Composants React, thème, sons et traductions
packages/datagen  Générateur des listes de mots, citations et extraits de code
data              Dispositions de clavier et données d’entraînement utilisées par l’application
docs              Architecture, design, décisions, feuille de route et captures d’écran
scripts           Outils de développement (captures de contrôle visuel)
```

La documentation technique ([docs/ARCHITECTURE.md](docs/ARCHITECTURE.md),
[docs/ROADMAP.md](docs/ROADMAP.md)) est en anglais.

## Contribuer

Les signalements de bugs, les traductions et les pull requests sont les bienvenus. Merci de lire
d’abord [CONTRIBUTING.md](CONTRIBUTING.md) (en anglais).

## Licence

Le code source de Rafale est publié sous [licence MIT](LICENSE).
Les contenus tiers inclus gardent leur propre licence : les listes de mots sont sous
CC-BY-SA-4.0, les polices sous SIL Open Font License et le dessin des mains sous MIT.
Détails dans [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
