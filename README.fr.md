<p align="center">
  <img src="docs/images/banner.svg" alt="Rafale" width="100%">
</p>

<p align="center">
  <b>Un tuteur de dactylographie pour ordinateur.</b><br>
  Apprenez sur votre propre disposition de clavier, mesurez votre vitesse et jouez sous pression.
</p>

<p align="center">
  <a href="https://github.com/1bslinux-web/rafale/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/1bslinux-web/rafale/ci.yml?branch=main&amp;style=flat-square&amp;label=CI" alt="Statut CI"></a>
  <a href="https://github.com/1bslinux-web/rafale/releases/latest"><img src="https://img.shields.io/github/v/release/1bslinux-web/rafale?style=flat-square&amp;label=version" alt="Dernière version"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/1bslinux-web/rafale?style=flat-square" alt="Licence : MIT"></a>
  <a href="https://github.com/1bslinux-web/rafale/releases"><img src="https://img.shields.io/github/downloads/1bslinux-web/rafale/total?style=flat-square&amp;label=t%C3%A9l%C3%A9chargements" alt="Téléchargements"></a>
</p>

<p align="center">
  <a href="https://github.com/1bslinux-web/rafale/releases/latest"><img src="docs/images/download.fr.svg" alt="Télécharger pour Windows" height="46"></a>
</p>

<p align="center"><a href="README.md">English</a> &nbsp; <b>Français</b></p>

<p align="center">
  <img src="docs/images/gameplay.gif" alt="Arcade : tapez le mot affiché sur un vaisseau pour le détruire avant qu’il n’atteigne votre base. Survie : un mot sans faute rapporte du temps, chaque faute coûte une seconde." width="100%">
</p>

<br>

<p align="center">
  <img src="docs/images/training.webp" alt="Mode Entraînement : une leçon au-dessus du clavier virtuel et du guide des mains" width="100%">
</p>

<p align="center">
  <b>Entraînement</b> crée des leçons pour votre disposition, de la rangée de repos aux vraies phrases.<br>
  Atteignez les objectifs de précision et de vitesse pour gagner jusqu’à trois étoiles.
</p>

<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/flow.webp" alt="Mode Flow : un test de frappe en cours">
      <p><b>Flow</b><br>Tests de frappe au temps, aux mots, sur des citations ou du code, en anglais, français, allemand, turc, espagnol, italien et portugais.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/survival.webp" alt="Mode Survie à pleine vitesse : traînées, halo et effet fisheye">
      <p><b>Survie</b><br>Vous commencez avec six secondes. Un mot sans faute rapporte du temps, chaque faute coûte une seconde.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/arcade.webp" alt="Mode Arcade : des vaisseaux portant des mots avancent vers la base">
      <p><b>Arcade</b><br>Tapez le mot affiché sur un vaisseau pour le détruire avant qu’il n’atteigne votre base. Il y a un boss.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zen.webp" alt="Mode Zen : des mots sur un écran sombre et calme">
      <p><b>Zen</b><br>Ni chrono ni score. Juste des mots, un curseur fluide et des sons de touches mécaniques.</p>
    </td>
  </tr>
</table>

## Pour aller plus vite

- **Affrontez votre fantôme.** Un curseur ambré rejoue votre meilleure partie pendant que vous tapez.
- **Trouvez vos touches lentes.** Une carte montre ce qui vous freine et en fait une leçon.
- **Tapez votre propre texte.** Déposez un fichier `.txt`, `.md` ou de code sur la fenêtre, ou collez un texte.
- **Voyez votre vrai clavier.** Maj, AltGr et touches mortes compris, avec une aide pour les caractères comme `@` ou `ê`.
- **Gardez tout chez vous.** Pas de compte, pas de télémétrie. La seule requête réseau est la recherche de mise à jour que vous lancez vous-même.

<p align="center">
  <img src="docs/images/progress.webp" alt="Écran Progrès avec des données d’exemple : courbe de vitesse, carte des touches, leçons et sessions récentes" width="100%">
</p>

## Dispositions et langues

- **Dispositions :** anglais (US, Dvorak, Colemak), français (France, Canada, Suisse), allemand (Allemagne, Suisse), turc Q et F, espagnol, italien et portugais
- **Formats de clavier :** ISO ou ANSI, portable, sans pavé numérique ou complet, touches Windows ou Mac
- **Interface :** Anglais, français, turc

## Installation

L’installateur se trouve dans la [dernière version](https://github.com/1bslinux-web/rafale/releases/latest).
Windows est la plateforme principale ; des versions macOS et Linux sont possibles avec Tauri mais
n’ont pas encore été testées.
L’installateur n’est pas encore signé (code signing Windows) : SmartScreen peut afficher un
avertissement au premier lancement manuel — cliquez sur **Plus d’informations → Exécuter quand
même**. Les mises à jour lancées depuis l’application n’affichent pas cet avertissement.

<details>
<summary><b>Compiler depuis les sources</b></summary>

<br>

Il vous faut [Node.js](https://nodejs.org/) 20 ou plus récent, [pnpm](https://pnpm.io/) 10,
[Rust](https://www.rust-lang.org/tools/install) (stable) et les
[prérequis de Tauri 2](https://tauri.app/start/prerequisites/) pour votre système
(sous Windows 10 et 11 : les Microsoft C++ Build Tools ; WebView2 est déjà installé).

```sh
pnpm install
pnpm dev      # lancer l’application en mode développement
pnpm build    # créer l’installateur dans apps/desktop/src-tauri/target/release/bundle
```

| Commande | Rôle |
| --- | --- |
| `pnpm test` | Lancer toutes les suites de tests |
| `pnpm typecheck` | Vérifier les types de tous les paquets |
| `pnpm dev:ui` | Servir uniquement l’interface dans un navigateur sur http://localhost:5173 |
| `pnpm build:ui` | Compiler uniquement l’interface |
| `pnpm data:generate` | Régénérer les données d’entraînement dans `data/practice` |

</details>

<details>
<summary><b>Organisation du projet</b></summary>

<br>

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

La documentation technique ([architecture](docs/ARCHITECTURE.md),
[feuille de route](docs/ROADMAP.md)) est en anglais.

</details>

## Contribuer

Les signalements de bugs, les traductions et les pull requests sont les bienvenus. Merci de lire
d’abord [CONTRIBUTING.md](CONTRIBUTING.md) (en anglais).

## Licence

Le code source de Rafale est publié sous [licence MIT](LICENSE). Les contenus tiers inclus gardent
leur propre licence : les listes de mots sont sous CC-BY-SA-4.0, les polices sous SIL Open Font
License et le dessin des mains sous MIT. Détails dans
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
