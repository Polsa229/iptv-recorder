# IPTV Recorder

[![CI](https://github.com/Polsa229/iptv-recorder/actions/workflows/ci.yml/badge.svg)](https://github.com/Polsa229/iptv-recorder/actions/workflows/ci.yml)

Application web locale pour enregistrer un flux IPTV / HLS (playlist `.m3u8`) via **FFmpeg**, avec une interface simple dans le navigateur.

> **Développé par Polsa229**  
> Tous droits réservés — © 2026 Polsa229

## Fonctionnalités

- Saisie de l’URL de playlist
- Nom de fichier optionnel (sans extension) ou génération automatique
- Destination par défaut : `~/Vidéos/iptv-recorder` (créé automatiquement)
- Choix du dossier via dialogue natif (Zenity) ou saisie manuelle du chemin
- User-Agent détecté automatiquement depuis le navigateur
- Suivi en direct de la durée et de la taille du fichier
- Ouverture du fichier ou du dossier pendant / après l’enregistrement

## Prérequis

- [Node.js](https://nodejs.org/) (v18+ recommandé)
- [FFmpeg](https://ffmpeg.org/) installé et disponible dans le `PATH`
- [Zenity](https://help.gnome.org/users/zenity/) (optionnel, pour le bouton **Parcourir**)

```bash
# Debian / Ubuntu / Linux Mint
sudo apt install ffmpeg zenity
```

## Installation

```bash
git clone <url-du-depot>
cd iptv-recorder
npm install
```

## Lancement

```bash
npm start
```

Ouvre ensuite : [http://localhost:3000](http://localhost:3000)

## Utilisation

1. Colle l’URL de la playlist (`.m3u8`)
2. Indique un nom de fichier (ex. `ortb-tv`) ou laisse vide pour un nom auto
3. Vérifie le dossier de destination (par défaut `Vidéos/iptv-recorder`)
4. Clique sur **Démarrer l'enregistrement**
5. Arrête quand tu veux, puis **Ouvrir** / **Dossier** si besoin

Les fichiers sont enregistrés en `.mp4` (copie des flux, sans ré-encodage).

## Structure

```
iptv-recorder/
├── server.js          # API Express + contrôle FFmpeg
├── public/
│   ├── index.html     # Interface (Tailwind CSS)
│   └── app.js         # Logique front
├── package.json
└── recordings/        # Ancien dossier local (non utilisé par défaut)
```

## API (locale)

| Méthode | Route          | Description                          |
|---------|----------------|--------------------------------------|
| `GET`   | `/config`      | Dossier de sortie par défaut         |
| `POST`  | `/pick-folder` | Ouvre Zenity pour choisir un dossier |
| `POST`  | `/record`      | Démarre l’enregistrement             |
| `POST`  | `/stop`        | Arrête l’enregistrement              |
| `GET`   | `/status`      | Durée, taille, fichier en cours      |
| `POST`  | `/open`        | Ouvre le fichier ou le dossier       |

## Auteur & droits

Ce projet est développé et maintenu par **Polsa229**.

- Auteur : Polsa229
- Copyright © 2026 Polsa229 — tous droits réservés sauf mention contraire de la licence ci-dessous

Toute réutilisation, redistribution ou modification doit conserver cette mention d’auteur.

## Licence

ISC

Copyright (c) 2026 Polsa229
