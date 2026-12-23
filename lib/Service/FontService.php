<?php

declare(strict_types=1);

namespace OCA\Typad\Service;

use OCP\Files\IAppData;
use OCP\Files\NotFoundException;
use OCP\Files\SimpleFS\ISimpleFolder;

/**
 * Stores admin-uploaded fonts (TTF/OTF) in the app's data directory so the
 * bundled Typst compiler can load them via `--font-path`.
 *
 * Fonts live in the Nextcloud app-data store (the app's appdata folder),
 * not in the app code directory, which is read-only in many deployments.
 */
class FontService {
	private const FONT_DIR = 'fonts';
	private const ALLOWED_EXTENSIONS = ['ttf', 'otf'];
	private const MAX_SIZE = 100 * 1024 * 1024;

	/** @psalm-suppress PossiblyUnusedMethod */
	public function __construct(
		private readonly IAppData $appData,
	) {
	}

	private function getFontsFolder(): ISimpleFolder {
		try {
			return $this->appData->getFolder(self::FONT_DIR);
		} catch (NotFoundException) {
			return $this->appData->newFolder(self::FONT_DIR);
		}
	}

	/** @return list<array{name: string, size: int}> */
	public function listFonts(): array {
		$fonts = [];
		foreach ($this->getFontsFolder()->getDirectoryListing() as $file) {
			$fonts[] = [
				'name' => $file->getName(),
				'size' => (int)$file->getSize(),
			];
		}
		usort(
			$fonts,
			static fn (array $a, array $b): int => strnatcasecmp(
				(string)$a['name'],
				(string)$b['name'],
			),
		);
		return $fonts;
	}

	/** Read a stored font's bytes, or null when it does not exist. */
	public function read(string $name): ?string {
		$name = $this->sanitizeName($name);
		if ($name === '') {
			return null;
		}
		$folder = $this->getFontsFolder();
		if (!$folder->fileExists($name)) {
			return null;
		}
		return $folder->getFile($name)->getContent();
	}

	/**
	 * Write every stored font into $dir (one file at a time) and return the
	 * number of fonts written. $dir is created only when there are fonts.
	 */
	public function materializeTo(string $dir): int {
		$files = $this->getFontsFolder()->getDirectoryListing();
		if ($files === []) {
			return 0;
		}
		if (!is_dir($dir) && !mkdir($dir, 0700, true) && !is_dir($dir)) {
			throw new \RuntimeException('Could not create the fonts directory');
		}
		$count = 0;
		foreach ($files as $file) {
			$target = $dir . '/' . $file->getName();
			file_put_contents($target, $file->getContent());
			$count++;
		}
		return $count;
	}

	/** @throws \InvalidArgumentException */
	public function store(string $name, string $content): void {
		$name = $this->sanitizeName($name);
		$this->validateInput($name, $content);

		$folder = $this->getFontsFolder();
		if ($folder->fileExists($name)) {
			$folder->getFile($name)->putContent($content);
			return;
		}
		$folder->newFile($name, $content);
	}

	public function delete(string $name): void {
		$name = $this->sanitizeName($name);
		$folder = $this->getFontsFolder();
		if ($name !== '' && $folder->fileExists($name)) {
			$folder->getFile($name)->delete();
		}
	}

	/** @throws \InvalidArgumentException */
	private function validateInput(string $name, string $content): void {
		if ($name === '') {
			throw new \InvalidArgumentException('Invalid font file name.');
		}
		$extension = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		if (!in_array($extension, self::ALLOWED_EXTENSIONS, true)) {
			throw new \InvalidArgumentException(
				'Only .ttf and .otf font files are supported.',
			);
		}
		if ($content === '') {
			throw new \InvalidArgumentException('The font file is empty.');
		}
		if (strlen($content) > self::MAX_SIZE) {
			throw new \InvalidArgumentException('The font file is too large.');
		}
	}

	private function sanitizeName(string $name): string {
		$name = basename($name);
		$name = (string)preg_replace('/[^\w.\- ]+/u', '', $name);
		return trim($name);
	}
}
