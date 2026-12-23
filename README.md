<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="img/app-dark.svg">
    <img src="img/app.svg" alt="Typad logo" width="64" align="center">
  </picture>
  Typad
</h1>

<p align="center">
  <strong>A focused Typst workspace for academic writing in Nextcloud.</strong>
</p>

<p align="center">
  <a href="https://apps.nextcloud.com/apps/typad">
    <img alt="Nextcloud App Store version" src="https://img.shields.io/github/v/release/nshebang/typad?label=Nextcloud%20App%20Store&logo=nextcloud&logoColor=white&color=0082c9">
  </a>
  <img alt="Nextcloud 31-36" src="https://img.shields.io/badge/Nextcloud-31--36-0082c9?logo=nextcloud&logoColor=white">
  <a href="https://github.com/nshebang/typad/actions/workflows/phpunit.yml">
    <img alt="PHPUnit" src="https://github.com/nshebang/typad/actions/workflows/phpunit.yml/badge.svg">
  </a>
  <a href="https://github.com/nshebang/typad/actions/workflows/node.yml">
    <img alt="Node" src="https://github.com/nshebang/typad/actions/workflows/node.yml/badge.svg">
  </a>
  <a href="https://github.com/nshebang/typad/blob/main/LICENSE">
    <img alt="AGPL-3.0-or-later" src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue">
  </a>
</p>

Designed for students, researchers, and academics, Typad brings a focused scientific writing experience to Nextcloud, combining a minimalist interface with the power of [Typst](https://typst.app/).

Write, edit, cite, and typeset technical and academic documents directly within your Nextcloud environment.

Inspired by the design philosophy of [iced](https://iced.rs), Typad provides a lightweight, uncluttered workspace designed to keep your attention on what matters: your documents.

## Features

- **Typst editor** — A comfortable editing experience for `.typ` documents, designed for writing and typesetting.
- **Text editor** — Edit plain text and other text-based files within Nextcloud.
- **Visual bibliography editor** — Create and manage `.bib` bibliography files through a dedicated visual interface.
- **Visual citation inserter** — Insert and manage citations without having to manually write citation syntax.
- **Vim mode** — Use familiar Vim-style editing commands and navigation.
- **Server-side compilation** — Compile Typst documents to PDF using a native Typst compiler running on your Nextcloud server.
- **Browser-side compilation** — Optionally compile Typst documents in the browser using a self-hosted Typst WebAssembly worker.
- **Custom server fonts** — Administrators can upload `.ttf` and `.otf` fonts for use by both compilers.
- **Nested Typst projects** — Project files are loaded recursively, so `.typ` documents can import and include files in subdirectories.
- **Privacy-focused workflow** — Your documents and compilation process remain within your own Nextcloud environment, without relying on an external compilation service.

## Installation

Typad is available in the [Nextcloud App Store](https://apps.nextcloud.com/apps/typad).

1. Log in to Nextcloud as an administrator.
2. Open **Apps**, search for **Typad** and click **Download and enable**.
3. Optionally, upload custom fonts in **Settings → Fonts**.

From the command line, you can also install it with:

```bash
php occ app:install typad
```

Typad requires Nextcloud 31–36. The Typst compiler binaries for `x86_64` and `aarch64` are bundled with the app.

## Screenshots

<p align="center">
  <img src="https://owncloud.mundoborrego.com/s/FGrC8HnBkzsniJ6/download" width="100%" alt="Typad main editor interface">
</p>

<p align="center">
  <img src="https://owncloud.mundoborrego.com/s/imn8gWBFJbBeJTQ/download" width="32%" alt="Typad screenshot 1">
  <img src="https://owncloud.mundoborrego.com/s/pJRaHrgbK2qXzKR/download" width="32%" alt="Typad screenshot 2">
  <img src="https://owncloud.mundoborrego.com/s/9GSKRfycL5mWiKz/download" width="32%" alt="Typad screenshot 3">
</p>

<p align="center">
  <img src="https://owncloud.mundoborrego.com/s/LFgAB89i4pwBNM8/download" width="32%" alt="Typad screenshot 5">
  <img src="https://owncloud.mundoborrego.com/s/td4ssnx3yfTwR3b/download" width="32%" alt="Typad screenshot 6">
</p>

## Philosophy

Typad aims to make academic writing feel simple and focused.

Rather than introducing a separate writing platform, it brings a dedicated Typst workspace into the environment where your files already live: Nextcloud.

## Licenses

The Typst compiler is available under the [Apache License 2.0](https://github.com/typst/typst/blob/main/LICENSE)

Typad is available under AGPL-3.0-or-later. See [LICENSE](https://github.com/nshebang/typad/blob/main/LICENSE).
