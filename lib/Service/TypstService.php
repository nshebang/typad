<?php

declare(strict_types=1);

namespace OCA\Typad\Service;

/**
 * Compiles Typst sources with a native `typst` binary.
 *
 * The document and its sibling files (bibliographies, styles, images, other
 * .typ files) are compiled on the Nextcloud server itself — nothing leaves
 * the user's own instance.
 */
class TypstService {
	public function __construct(
		private readonly FontService $fonts,
	) {
	}

	/** @param list<array{name: string, content: string, binary?: bool}> $files */
	public function compileToPdf(string $source, array $files = []): string {
		return $this->compile($source, 'pdf', $files);
	}

	/** @param list<array{name: string, content: string, binary?: bool}> $files */
	public function compileToSvg(string $source, array $files = []): string {
		return $this->compile($source, 'svg', $files);
	}

	/**
	 * Locate the bundled binary for this server's architecture, falling back
	 * to a system-installed `typst`.
	 *
	 * The app ships two native binaries, `bin/typst-x86_64` and
	 * `bin/typst-aarch64`; the right one is picked at runtime because a
	 * single Linux build won't run on every server.
	 */
	private function getBinary(): string {
		$binDir = dirname(__DIR__, 2) . '/bin';
		$arch = $this->detectArchitecture();

		if ($arch !== null) {
			$bundled = $binDir . '/typst-' . $arch;
			if (is_file($bundled)) {
				// docker cp may not preserve the executable bit.
				@chmod($bundled, 0755);
				return $bundled;
			}
		}

		// Architecture-agnostic fallback (e.g. an older local dev checkout).
		$generic = $binDir . '/typst';
		if (is_file($generic)) {
			@chmod($generic, 0755);
			return $generic;
		}

		return 'typst';
	}

	/**
	 * Map PHP's machine name (the `uname -m` equivalent) to one of the two
	 * bundled architectures, or null when we don't ship a binary for it.
	 */
	private function detectArchitecture(): ?string {
		$machine = strtolower((string) php_uname('m'));

		return match ($machine) {
			'x86_64', 'amd64' => 'x86_64',
			'aarch64', 'arm64' => 'aarch64',
			default => null,
		};
	}

	/** @param list<array{name: string, content: string, binary?: bool}> $files */
	private function compile(string $source, string $format, array $files): string {
		$binary = $this->getBinary();
		$workDir = sys_get_temp_dir() . '/typad-' . bin2hex(random_bytes(8));
		if (!mkdir($workDir, 0700, true) && !is_dir($workDir)) {
			throw new \RuntimeException('Could not create a temporary directory');
		}

		try {
			$input = $workDir . '/main.typ';
			// SVG exports one file per page, so use a page-number template.
			$output = $format === 'svg' ? $workDir . '/output-{p}.svg' : $workDir . '/output.pdf';
			file_put_contents($input, $source);

			foreach ($files as $file) {
				$name = basename((string) ($file['name'] ?? ''));
				if ($name === '' || $name === 'main.typ') {
					continue;
				}
				$content = $file['content'] ?? '';
				if (!empty($file['binary'])) {
					$decoded = base64_decode((string) $content, true);
					$content = $decoded === false ? '' : $decoded;
				}
				file_put_contents($workDir . '/' . $name, $content);
			}

			$fontDir = $workDir . '/fonts';
			$fontCount = $this->fonts->materializeTo($fontDir);

			$command = escapeshellarg($binary)
				. ' compile --root ' . escapeshellarg($workDir);
			if ($fontCount > 0) {
				$command .= ' --font-path ' . escapeshellarg($fontDir);
			}
			$command .= ' ' . escapeshellarg($input)
				. ' ' . escapeshellarg($output)
				. ' 2>&1';

			$lines = [];
			$exitCode = 0;
			exec($command, $lines, $exitCode);

			if ($exitCode !== 0) {
				$message = trim(implode("\n", $lines));
				throw new \RuntimeException($message !== '' ? $message : 'Typst compilation failed');
			}

			if ($format === 'svg') {
				$pages = glob($workDir . '/output-*.svg') ?: [];
				natsort($pages);
				$result = '';
				foreach ($pages as $page) {
					$content = file_get_contents($page);
					if ($content !== false) {
						$result .= $content . "\n";
					}
				}
				if ($result === '') {
					throw new \RuntimeException('Typst compilation produced no output');
				}
				return $result;
			}

			$result = file_get_contents($output);
			if ($result === false) {
				throw new \RuntimeException('Typst compilation produced no output');
			}

			return $result;
		} finally {
			$this->removeDirectory($workDir);
		}
	}

	private function removeDirectory(string $dir): void {
		if (!is_dir($dir)) {
			return;
		}
		$items = new \RecursiveIteratorIterator(
			new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS),
			\RecursiveIteratorIterator::CHILD_FIRST,
		);
		foreach ($items as $item) {
			if ($item->isDir()) {
				rmdir($item->getPathname());
			} else {
				unlink($item->getPathname());
			}
		}
		rmdir($dir);
	}
}
