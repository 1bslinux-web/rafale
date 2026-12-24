<p align="center">
  <img src="docs/images/banner.svg" alt="Rafale" width="100%">
</p>

<p align="center">
  <b>Apprenez à taper vite, sur le clavier que vous avez vraiment.</b><br>
  Libre et gratuit, pour Windows 10 et 11.
</p>

<p align="center">
  <a href="https://github.com/nazreb/rafale/releases/latest"><img src="docs/images/download.fr.svg" alt="Télécharger pour Windows" height="46"></a>
</p>

<p align="center"><a href="README.md">English</a> &nbsp; <b>Français</b></p>

<br>

<p align="center">
  <img src="docs/images/arcade.webp" alt="Arcade : on tape des mots pour abattre des vaisseaux, puis on choisit une amélioration en tapant son mot" width="100%">
</p>

<p align="center">
  <b>Arcade.</b> Chaque vaisseau porte un mot. Tapez-le avant qu’il n’atterrisse, enchaînez, choisissez une amélioration après chaque vague.
</p>

<br>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/training.webp" alt="Entraînement : une leçon au-dessus du clavier à l’écran et du guide des mains">
      <p><b>Entraînement.</b> Des leçons faites pour votre disposition, de la rangée de repos aux phrases.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/flow.webp" alt="Flow : un test de frappe en cours">
      <p><b>Flow.</b> Des tests au temps, aux mots, sur des citations ou du code, en sept langues.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/survival.webp" alt="Survie à pleine vitesse : traînées et halo autour des mots">
      <p><b>Survie.</b> Six secondes au compteur. Un mot sans faute en rapporte, chaque faute en coûte.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/zen.webp" alt="Zen : des mots sur un écran sombre et calme">
      <p><b>Zen.</b> Ni chrono ni score. Juste des mots et le bruit des touches.</p>
    </td>
  </tr>
</table>

- **Affrontez votre fantôme.** Un curseur ambré rejoue votre meilleure partie pendant que vous tapez.
- **Corrigez vos touches lentes.** Rafale les repère et en fait une leçon.
- **Tapez votre propre texte.** Collez-le, ou déposez un fichier sur la fenêtre.
- **Gardez tout chez vous.** Ni compte ni télémétrie. Rafale ne va en ligne que lorsque vous cherchez une mise à jour.

<p align="center">
  <img src="docs/images/progress.webp" alt="Progrès avec des données d’exemple : courbe de vitesse, carte des touches, leçons et sessions récentes" width="100%">
</p>

## Installation

Téléchargez l’installateur depuis la [dernière version](https://github.com/nazreb/rafale/releases/latest). Il n’est pas encore signé : au
premier lancement, Windows SmartScreen peut afficher un avertissement. Choisissez **Plus
d’informations**, puis **Exécuter quand même**.

Rafale connaît 14 dispositions : anglais (US, UK, Dvorak, Colemak), français (France, Canada,
Suisse), allemand (Allemagne, Suisse), turc Q et F, espagnol, italien et portugais, sur des claviers
ISO ou ANSI de toutes tailles. L’interface parle anglais, français et turc.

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

Signalements de bugs, traductions et pull requests sont les bienvenus. Commencez par
[CONTRIBUTING.md](CONTRIBUTING.md) (en anglais).

[Licence MIT](LICENSE). Les listes de mots, les polices et le dessin des mains gardent leur propre
licence, indiquée dans [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
