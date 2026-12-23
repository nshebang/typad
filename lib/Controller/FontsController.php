<?php

declare(strict_types=1);

namespace OCA\Typad\Controller;

use OCA\Typad\Service\FontService;
use OCA\Typad\Util\JsonBody;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\DataDownloadResponse;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IGroupManager;
use OCP\IRequest;
use OCP\IUserSession;

/**
 * Lists, downloads, uploads and removes system fonts for the Typst compiler.
 *
 * Listing and downloading are open to any logged-in user (the browser-side
 * compiler also needs the fonts); uploading and deleting require an
 * administrator.
 *
 * @psalm-suppress UnusedClass
 */
class FontsController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private readonly FontService $fonts,
		private readonly IUserSession $userSession,
		private readonly IGroupManager $groupManager,
	) {
		parent::__construct($appName, $request);
	}

	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'GET', url: '/fonts')]
	public function index(): JSONResponse {
		return $this->response();
	}

	/**
	 * Download a stored font's raw bytes (used by the browser-side compiler).
	 *
	 * Served through a controller instead of a static URL because the fonts
	 * live in app-data and Nextcloud's .htaccess blocks .ttf/.otf directly.
	 */
	#[NoAdminRequired]
	#[FrontpageRoute(verb: 'GET', url: '/fonts/download')]
	public function download(): DataDownloadResponse|JSONResponse {
		$name = (string)$this->request->getParam('name', '');
		if ($name === '') {
			return $this->badRequest('No font name provided');
		}

		$content = $this->fonts->read($name);
		if ($content === null) {
			return new JSONResponse(
				['ok' => false, 'error' => 'Font not found'],
				Http::STATUS_NOT_FOUND,
			);
		}

		$extension = strtolower(pathinfo($name, PATHINFO_EXTENSION));
		$contentType = $extension === 'otf' ? 'font/otf' : 'font/ttf';
		return new DataDownloadResponse($content, basename($name), $contentType);
	}

	#[FrontpageRoute(verb: 'POST', url: '/fonts')]
	public function upload(): JSONResponse {
		if (!$this->isAdmin()) {
			return $this->forbidden();
		}

		/** @var mixed $file */
		$file = $this->request->getUploadedFile('file');
		if (!is_array($file)) {
			return $this->badRequest('No file uploaded');
		}
		$uploadError = is_int($file['error'] ?? null) ? $file['error'] : UPLOAD_ERR_NO_FILE;
		if ($uploadError !== UPLOAD_ERR_OK) {
			return $this->badRequest('No file uploaded');
		}

		$tmpName = (string)($file['tmp_name'] ?? '');
		$content = $tmpName !== '' ? file_get_contents($tmpName) : false;
		if ($content === false) {
			return $this->badRequest('Could not read the uploaded file');
		}

		$name = (string)($file['name'] ?? '');
		try {
			$this->fonts->store($name, $content);
		} catch (\InvalidArgumentException $e) {
			return $this->badRequest($e->getMessage());
		}

		return $this->response();
	}

	#[FrontpageRoute(verb: 'DELETE', url: '/fonts')]
	public function destroy(): JSONResponse {
		if (!$this->isAdmin()) {
			return $this->forbidden();
		}

		$data = JsonBody::read();
		$name = isset($data['name']) ? (string)$data['name'] : '';
		if ($name === '') {
			return $this->badRequest('No font name provided');
		}

		$this->fonts->delete($name);
		return $this->response();
	}

	private function isAdmin(): bool {
		$user = $this->userSession->getUser();
		return $user !== null && $this->groupManager->isAdmin($user->getUID());
	}

	private function forbidden(): JSONResponse {
		return new JSONResponse(
			['ok' => false, 'error' => 'Admin required'],
			Http::STATUS_FORBIDDEN,
		);
	}

	private function badRequest(string $message): JSONResponse {
		return new JSONResponse(
			['ok' => false, 'error' => $message],
			Http::STATUS_BAD_REQUEST,
		);
	}

	private function response(): JSONResponse {
		return new JSONResponse([
			'ok' => true,
			'admin' => $this->isAdmin(),
			'fonts' => $this->fonts->listFonts(),
		]);
	}
}
