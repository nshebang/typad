<?php

declare(strict_types=1);

namespace OCA\Typad\Tests\Service;

use OCA\Typad\Service\FontService;
use OCA\Typad\Service\TypstService;
use PHPUnit\Framework\TestCase;
use RuntimeException;

require_once __DIR__ . '/InMemoryAppData.php';

final class TypstServiceTest extends TestCase {
	private TypstService $typst;

	protected function setUp(): void {
		$this->requireTypstBinary();
		$this->typst = new TypstService(new FontService(new InMemoryAppData()));
	}

	public function testCompileToPdfProducesAPdf(): void {
		$pdf = $this->typst->compileToPdf('= Hello');

		$this->assertStringStartsWith('%PDF-', $pdf);
		$this->assertGreaterThan(100, strlen($pdf));
	}

	public function testCompileToSvgProducesSvgMarkup(): void {
		$svg = $this->typst->compileToSvg('= Hello');

		$this->assertStringContainsString('<svg', $svg);
		$this->assertStringContainsString('</svg>', $svg);
	}

	public function testCompileToSvgReturnsEveryPageInOrder(): void {
		$svg = $this->typst->compileToSvg("= One\n#pagebreak()\n= Two\n#pagebreak()\n= Three");

		$this->assertSame(3, substr_count($svg, '</svg>'));
	}

	public function testCompilesWithSiblingFiles(): void {
		$pdf = $this->typst->compileToPdf('#include "chapter.typ"', [
			['name' => 'chapter.typ', 'content' => '= Chapter one', 'binary' => false],
		]);

		$this->assertStringStartsWith('%PDF-', $pdf);
	}

	public function testBinarySiblingFilesAreBase64Decoded(): void {
		$pdf = $this->typst->compileToPdf(
			"#let note = read(\"note.txt\")\n#assert(note == \"Hello\")",
			[
				['name' => 'note.txt', 'content' => base64_encode('Hello'), 'binary' => true],
			],
		);

		$this->assertStringStartsWith('%PDF-', $pdf);
	}

	public function testInvalidBase64BinaryFileIsTreatedAsEmpty(): void {
		$pdf = $this->typst->compileToPdf(
			"#let note = read(\"note.txt\")\n#assert(note == \"\")",
			[
				['name' => 'note.txt', 'content' => 'not valid base64 !!!', 'binary' => true],
			],
		);

		$this->assertStringStartsWith('%PDF-', $pdf);
	}

	public function testSiblingMainTypDoesNotOverwriteTheSource(): void {
		$pdf = $this->typst->compileToPdf('= Good source', [
			['name' => 'main.typ', 'content' => '#let broken =', 'binary' => false],
		]);

		$this->assertStringStartsWith('%PDF-', $pdf);
	}

	public function testCompilesWithNestedProjectFiles(): void {
		$pdf = $this->typst->compileToPdf('#include "chapters/one.typ"', [
			['name' => 'chapters/one.typ', 'content' => '= Chapter one', 'binary' => false],
		]);

		$this->assertStringStartsWith('%PDF-', $pdf);
	}

	public function testCompilesWithNestedBinaryFiles(): void {
		$pdf = $this->typst->compileToPdf(
			"#let note = read(\"data/note.txt\")\n#assert(note == \"Hello\")",
			[
				['name' => 'data/note.txt', 'content' => base64_encode('Hello'), 'binary' => true],
			],
		);

		$this->assertStringStartsWith('%PDF-', $pdf);
	}

	public function testNestedMainTypDoesNotOverwriteTheSource(): void {
		$pdf = $this->typst->compileToPdf('#include "chapters/main.typ"', [
			['name' => 'chapters/main.typ', 'content' => '= Nested main', 'binary' => false],
			['name' => 'main.typ', 'content' => '#let broken =', 'binary' => false],
		]);

		$this->assertStringStartsWith('%PDF-', $pdf);
	}

	public function testSiblingNamesCannotEscapeTheWorkDirectory(): void {
		// Unsafe names are rejected outright, so the include cannot resolve.
		$this->expectException(RuntimeException::class);
		$this->expectExceptionMessage('file not found');

		$this->typst->compileToPdf('#include "escape.typ"', [
			['name' => '../../escape.typ', 'content' => '= Escaped', 'binary' => false],
		]);
	}

	public function testAbsoluteSiblingNamesAreRejected(): void {
		$this->expectException(RuntimeException::class);
		$this->expectExceptionMessage('file not found');

		$this->typst->compileToPdf('#include "abs.typ"', [
			['name' => '/abs.typ', 'content' => '= Absolute', 'binary' => false],
		]);
	}

	public function testCompilationCannotReadFilesOutsideTheRoot(): void {
		$this->expectException(RuntimeException::class);
		$this->expectExceptionMessage('file not found');

		$this->typst->compileToPdf('#read("/etc/passwd")');
	}

	public function testCompilationErrorsIncludeTypstDiagnostics(): void {
		$this->expectException(RuntimeException::class);
		$this->expectExceptionMessage('expected expression');

		$this->typst->compileToPdf('#let x =');
	}

	public function testTemporaryDirectoryIsRemovedAfterSuccess(): void {
		$before = glob(sys_get_temp_dir() . '/typad-*') ?: [];

		$this->typst->compileToPdf('= Hello');

		$this->assertSame($before, glob(sys_get_temp_dir() . '/typad-*') ?: []);
	}

	public function testTemporaryDirectoryIsRemovedAfterFailure(): void {
		$before = glob(sys_get_temp_dir() . '/typad-*') ?: [];

		try {
			$this->typst->compileToPdf('#let x =');
			$this->fail('Expected a RuntimeException');
		} catch (RuntimeException) {
			// expected
		}

		$this->assertSame($before, glob(sys_get_temp_dir() . '/typad-*') ?: []);
	}

	private function requireTypstBinary(): void {
		$binDir = dirname(__DIR__, 3) . '/bin';
		if (is_file($binDir . '/typst-x86_64') || is_file($binDir . '/typst-aarch64') || is_file($binDir . '/typst')) {
			return;
		}

		exec('command -v typst 2>/dev/null', $output, $code);
		if ($code !== 0) {
			$this->markTestSkipped('No Typst binary available.');
		}
	}
}
