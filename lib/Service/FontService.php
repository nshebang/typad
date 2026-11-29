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
			$fonts[] = ['name' => $file->getName(), 'size' => $file->getSize()];
		}
		usort($fonts, static fn (array $a, array $b): int => strnatcasecmp($a['name'], $b['name']));
		return $fonts;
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
			file_put_contents($dir . '/' . $file->getName(), $file->getContent());
			$count++;
		}
		return $count;
	}

	/** @throws \InvalidArgumentException */
	public function store(string $name, string $content): void {
		$name = $this->sanitizeName($name);
		if ($name === '') {
			throw new \InvalidArgumentException('Invalid font file name.');
		}
		$extension = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		if (!in_array($extension, self::ALLOWED_EXTENSIONS, true)) {
			throw new \InvalidArgumentException('Only .ttf and .otf font files are supported.');
		}
		if ($content === '') {
			throw new \InvalidArgumentException('The font file is empty.');
		}
		if (strlen($content) > self::MAX_SIZE) {
			throw new \InvalidArgumentException('The font file is too large.');
		}

		$folder = $this->getFontsFolder();
		if ($folder->fileExists($name)) {
			$folder->getFile($name)->putContent($content);
		} else {
			$folder->newFile($name, $content);
		}
	}

	public function delete(string $name): void {
		$name = $this->sanitizeName($name);
		$folder = $this->getFontsFolder();
		if ($name !== '' && $folder->fileExists($name)) {
			$folder->getFile($name)->delete();
		}
	}

	private function sanitizeName(string $name): string {
		$name = basename($name);
		$name = (string) preg_replace('/[^\w.\- ]+/u', '', $name);
		return trim($name);
	}
}
