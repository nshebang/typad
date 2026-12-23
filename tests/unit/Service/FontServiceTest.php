<?php

declare(strict_types=1);

namespace OCA\Typad\Tests\Service;

use InvalidArgumentException;
use OCA\Typad\Service\FontService;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/InMemoryAppData.php';

final class FontServiceTest extends TestCase {
	private InMemoryAppData $appData;
	private FontService $fonts;
	/** @var list<string> */
	private array $tempDirs = [];

	protected function setUp(): void {
		$this->appData = new InMemoryAppData();
		$this->fonts = new FontService($this->appData);
	}

	protected function tearDown(): void {
		foreach ($this->tempDirs as $dir) {
			$this->removeDirectory($dir);
		}
		$this->tempDirs = [];
	}

	public function testCreatesTheFontsFolderWhenMissing(): void {
		$this->assertSame([], $this->fonts->listFonts());
		$this->assertArrayHasKey('fonts', $this->appData->folders);
	}

	public function testStoreAcceptsTtfAndOtfAndListsFontsSorted(): void {
		$this->fonts->store('zeta.ttf', 'zzz');
		$this->fonts->store('Alpha.ttf', 'aa');
		$this->fonts->store('beta.otf', 'bbbb');

		$this->assertSame([
			['name' => 'Alpha.ttf', 'size' => 2],
			['name' => 'beta.otf', 'size' => 4],
			['name' => 'zeta.ttf', 'size' => 3],
		], $this->fonts->listFonts());
	}

	public function testListFontsUsesNaturalOrdering(): void {
		$this->fonts->store('font10.ttf', 'a');
		$this->fonts->store('font2.ttf', 'a');

		$this->assertSame(['font2.ttf', 'font10.ttf'], array_column($this->fonts->listFonts(), 'name'));
	}

	public function testStoreOverwritesAnExistingFont(): void {
		$this->fonts->store('Inter.ttf', 'old');
		$this->fonts->store('Inter.ttf', 'new content');

		$this->assertSame([
			['name' => 'Inter.ttf', 'size' => 11],
		], $this->fonts->listFonts());
		$this->assertSame('new content', $this->appData->folders['fonts']->files['Inter.ttf']->getContent());
	}

	public function testStoreAcceptsUppercaseExtensions(): void {
		$this->fonts->store('Weird.TTF', 'font');

		$this->assertSame(['Weird.TTF'], array_column($this->fonts->listFonts(), 'name'));
	}

	public function testStoreSanitizesFileNames(): void {
		$this->fonts->store('../../evil.ttf', 'a');
		$this->fonts->store('bad/na<me>.ttf', 'b');

		$this->assertSame(['evil.ttf', 'name.ttf'], array_column($this->fonts->listFonts(), 'name'));
	}

	public function testStoreRejectsInvalidNames(): void {
		$this->expectException(InvalidArgumentException::class);
		$this->expectExceptionMessage('Invalid font file name.');

		$this->fonts->store('<>', 'font');
	}

	public function testStoreRejectsUnsupportedExtensions(): void {
		$this->expectException(InvalidArgumentException::class);
		$this->expectExceptionMessage('Only .ttf and .otf font files are supported.');

		$this->fonts->store('font.woff', 'font');
	}

	public function testStoreRejectsFilesWithoutExtension(): void {
		$this->expectException(InvalidArgumentException::class);
		$this->expectExceptionMessage('Only .ttf and .otf font files are supported.');

		$this->fonts->store('font', 'font');
	}

	public function testStoreRejectsEmptyContent(): void {
		$this->expectException(InvalidArgumentException::class);
		$this->expectExceptionMessage('The font file is empty.');

		$this->fonts->store('Inter.ttf', '');
	}

	public function testDeleteRemovesTheFont(): void {
		$this->fonts->store('Inter.ttf', 'font');
		$this->fonts->store('Other.ttf', 'font');

		$this->fonts->delete('Inter.ttf');

		$this->assertSame(['Other.ttf'], array_column($this->fonts->listFonts(), 'name'));
	}

	public function testDeleteSanitizesTheName(): void {
		$this->fonts->store('evil.ttf', 'font');

		$this->fonts->delete('../../evil.ttf');

		$this->assertSame([], $this->fonts->listFonts());
	}

	public function testDeleteIgnoresMissingFontsAndEmptyNames(): void {
		$this->fonts->delete('missing.ttf');
		$this->fonts->delete('');

		$this->assertSame([], $this->fonts->listFonts());
	}

	public function testReadReturnsTheStoredFontContent(): void {
		$this->fonts->store('Inter.ttf', 'inter-content');

		$this->assertSame('inter-content', $this->fonts->read('Inter.ttf'));
	}

	public function testReadSanitizesTheName(): void {
		$this->fonts->store('evil.ttf', 'font');

		$this->assertSame('font', $this->fonts->read('../../evil.ttf'));
	}

	public function testReadReturnsNullForMissingOrInvalidNames(): void {
		$this->fonts->store('Inter.ttf', 'font');

		$this->assertNull($this->fonts->read('missing.ttf'));
		$this->assertNull($this->fonts->read(''));
		$this->assertNull($this->fonts->read('<>'));
	}

	public function testMaterializeWritesFontsToTheTargetDirectory(): void {
		$this->fonts->store('Inter.ttf', 'inter-content');
		$this->fonts->store('Mono.otf', 'mono-content');
		$target = $this->makeTempDir('typad-fonts-');

		$count = $this->fonts->materializeTo($target);

		$this->assertSame(2, $count);
		$this->assertFileExists($target . '/Inter.ttf');
		$this->assertFileExists($target . '/Mono.otf');
		$this->assertSame('inter-content', file_get_contents($target . '/Inter.ttf'));
		$this->assertSame('mono-content', file_get_contents($target . '/Mono.otf'));
	}

	public function testMaterializeDoesNotCreateTheDirectoryWhenThereAreNoFonts(): void {
		$target = sys_get_temp_dir() . '/typad-fonts-empty-' . bin2hex(random_bytes(4));
		$this->tempDirs[] = $target;

		$count = $this->fonts->materializeTo($target);

		$this->assertSame(0, $count);
		$this->assertDirectoryDoesNotExist($target);
	}

	private function makeTempDir(string $prefix): string {
		$dir = sys_get_temp_dir() . '/' . $prefix . bin2hex(random_bytes(4));
		$this->tempDirs[] = $dir;
		return $dir;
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
			$item->isDir() ? rmdir($item->getPathname()) : unlink($item->getPathname());
		}
		rmdir($dir);
	}
}
