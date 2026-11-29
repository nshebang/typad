<?php

declare(strict_types=1);

namespace OCA\Typad\Controller;

use OCA\Typad\Service\TypstService;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\DataDownloadResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IRequest;

class CompileController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private readonly TypstService $typst,
	) {
		parent::__construct($appName, $request);
	}

	/**
	 * Compile a Typst source (and its sibling files) server-side.
	 *
	 * Expects a JSON body: { source, format: 'pdf'|'svg', files: [{name, content, binary}] }
	 */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'POST', url: '/compile')]
	public function compile(): JSONResponse | DataDownloadResponse {
		$raw = file_get_contents('php://input');
		$data = $raw === false ? [] : json_decode($raw, true);
		$data = is_array($data) ? $data : [];

		$source = $data['source'] ?? null;
		$format = $data['format'] ?? 'pdf';
		$files = $data['files'] ?? [];

		if (!is_string($source) || $source === '') {
			return new JSONResponse(['ok' => false, 'error' => 'No source provided'], Http::STATUS_BAD_REQUEST);
		}
		if (!is_array($files)) {
			$files = [];
		}

		try {
			if ($format === 'svg') {
				$svg = $this->typst->compileToSvg($source, $files);
				return new JSONResponse(['ok' => true, 'svg' => $svg]);
			}

			$pdf = $this->typst->compileToPdf($source, $files);
			return new DataDownloadResponse($pdf, 'document.pdf', 'application/pdf');
		} catch (\Throwable $e) {
			return new JSONResponse(['ok' => false, 'error' => $e->getMessage()], Http::STATUS_BAD_REQUEST);
		}
	}
}
