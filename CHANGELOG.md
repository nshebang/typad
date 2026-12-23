# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-23

### Added

- **Browser-side compilation** — optional Typst WebAssembly compilation in a same-origin worker, alongside the native server compiler.
- **Custom fonts in browser-side compilation** — administrator-uploaded `.ttf` and `.otf` fonts are now available in both compilation modes.
- **Nested Typst projects** — project files are loaded recursively, following imports and includes into subdirectories.
- **Editor and service test suites** — Vitest and PHPUnit coverage for editor utilities, fonts and controllers, plus CI checks.

### Fixed

- **Preview request flood** — live preview now only fetches files referenced by the Typst document and serializes compilations instead of walking the whole directory tree on every keystroke.
- **Root-directory save and export** — saving and exporting PDFs works for documents stored in the root folder.
- **Browser worker caching** — the WebAssembly worker URL is cache-busted when its code changes.
- **CI and tooling** — repaired Composer platform requirements, lint, Psalm, OpenAPI and frontend/PHP workflows.

## [1.0.0] - 2026-11-30

### Added

Initial release of Typad, a focused Typst workspace for academic writing in Nextcloud.

- **Typst editor** — write and edit `.typ` documents in a minimal, focused workspace.
- **Text editor** — edit plain text and other text-based files.
- **Visual bibliography editor** — create and manage `.bib` bibliography files.
- **Visual citation inserter** — insert and manage citations without writing citation syntax by hand.
- **Vim mode** — familiar Vim-style editing, navigation, and `:` commands.
- **Server-side compilation** — compile Typst documents to PDF and preview to SVG using a native Typst compiler running on your own server.
- **Live preview** — realtime preview of `.typ` and Markdown sources.
- **Multi-architecture compiler** — bundled `typst` binaries for `x86_64` and `aarch64`, selected automatically for your server.
- **Privacy-focused** — documents and compilation stay within your own Nextcloud environment, with no external compilation service.
