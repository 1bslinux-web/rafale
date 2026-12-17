<p align="center">
  <img src="docs/images/banner.svg" alt="Rafale — un tuteur de dactylographie pour Windows" width="100%">
</p>

<p align="center">
  <a href="https://github.com/1bslinux-web/rafale/actions/workflows/ci.yml"><img src="https://github.com/1bslinux-web/rafale/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/1bslinux-web/rafale/releases/latest"><img src="https://img.shields.io/github/v/release/1bslinux-web/rafale?color=f5a524&label=release" alt="Dernière version"></a>
  <img src="https://img.shields.io/badge/license-MIT-5b7cfa" alt="Licence MIT">
  <img src="https://img.shields.io/badge/platform-Windows%2010%2F11-1f2433" alt="Windows 10 et 11">
</p>

<p align="center"><a href="README.md">English</a> · <b>Français</b></p>

Rafale vous apprend la dactylographie sur **votre** disposition de clavier, puis y ajoute un
chrono, un compte à rebours et quelques vaisseaux spatiaux. Une application de bureau pour
Windows construite avec Tauri et React ; tout fonctionne hors ligne.

<p align="center">
  <img src="docs/images/training.png" alt="Mode Entraînement : une leçon au-dessus du clavier virtuel et du guide des mains" width="860">
</p>

## Au programme

- **Entraînement** — leçons générées pour votre disposition : rangée de repos, rangée du
  haut, rangée du bas, majuscules, ponctuation, chiffres, puis de vrais mots et de vraies
  phrases ; jusqu’à trois étoiles par leçon.
- **Flow** — tests au temps ou au nombre de mots, citations et code en anglais, français,
  allemand et turc ; vitesse et précision en direct, graphique de régularité.
- **Survie** — six secondes au compteur. Les mots sans faute rapportent du temps ; la pièce
  s’étire, rayonne et se déforme autour de vous. Une faute remet tout à zéro.
- **Zen** — ni chrono ni score : des mots sans fin ou votre propre texte, un curseur fluide et
  des sons de touches mécaniques.
- **Arcade** — Défense spatiale : tapez le mot affiché sur un vaisseau avant qu’il n’atteigne
  votre base.
- **Progrès & palette** — carte des touches lentes, courbe de vitesse, fantômes de vos
  meilleurs essais, exercice « touches faibles » en un clic, et `Ctrl+K` pour aller partout.

**Votre clavier, à l’écran.** Toutes les couches de votre disposition (Maj, AltGr, touches
mortes), les zones des doigts, un guide des mains et l’aide pas à pas pour chaque combinaison.
Huit dispositions — US, français FR/CA/CH, allemand DE/CH, turc Q/F — ISO ou ANSI, portable ou
complet, touches Windows ou Mac. Interface en anglais, français et turc. Déposez un fichier
`.txt`, `.md` ou de code sur la fenêtre pour l’étudier en Flow, en leçon ou en Zen.

<p align="center">
  <img src="docs/images/flow.png" alt="Test Flow" width="270">
  <img src="docs/images/survival.png" alt="Survie à pleine vitesse" width="270">
  <img src="docs/images/arcade.png" alt="Arcade : Défense spatiale" width="270">
</p>

## Téléchargement

**[Dernière version →](https://github.com/1bslinux-web/rafale/releases/latest)** — installateur
Windows 10/11. Ensuite Rafale se met à jour lui-même : **Réglages → Mises à jour**. Votre
historique et vos réglages restent dans `%APPDATA%\app.rafale.desktop` et survivent à chaque
mise à jour.

Windows est la plateforme testée. Des versions macOS et Linux sont possibles avec Tauri mais
pas encore testées.

## Contribuer

Node 20 ou plus, pnpm 10, Rust stable et les
[prérequis de Tauri 2](https://tauri.app/start/prerequisites/).

```sh
pnpm install
pnpm dev       # application de bureau en mode développement
pnpm test      # tests unitaires : moteurs, interface, générateur de données
pnpm build     # installateur NSIS et signature de mise à jour
```

Plus : [Architecture](docs/ARCHITECTURE.md) · [Décisions](docs/DECISIONS.md) ·
[Feuille de route](docs/ROADMAP.md) · [État](docs/STATUS.md) · [CONTRIBUTING.md](CONTRIBUTING.md)

<sub>Pas de compte, pas de télémétrie. La seule requête réseau est la recherche de mise à jour
que vous lancez dans Réglages. Code sous licence MIT ; les polices, listes de mots et dessins
tiers gardent leurs propres conditions — voir [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).</sub>
