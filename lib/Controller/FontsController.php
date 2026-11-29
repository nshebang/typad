<?php

declare(strict_types=1);

namespace OCA\Typad\Controller;

use OCA\Typad\Service\FontService;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\FrontpageRoute;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\JSONResponse;
use OCP\IGroupManager;
use OCP\IRequest;
use OCP\IUserSession;

/**
 * Lists, uploads and removes system fonts for the Typst compiler.
 *
 * Listing is open to any logged-in user (so the frontend can decide whether to
 * show the admin-only tab); uploading and deleting require an administrator.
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

	#[FrontpageRoute(verb: 'POST', url: '/fonts')]
	public function upload(): JSONResponse {
		if (!$this->isAdmin()) {
			return $this->forbidden();
		}

		$file = $this->request->getUploadedFile('file');
		if ($file === null || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
			return new JSONResponse(['ok' => false, 'error' => 'No file uploaded'], Http::STATUS_BAD_REQUEST);
		}

		$tmpName = $file['tmp_name'] ?? '';
		$content = is_string($tmpName) && $tmpName !== '' ? file_get_contents($tmpName) : false;
		if ($content === false) {
			return new JSONResponse(['ok' => false, 'error' => 'Could not read the uploaded file'], Http::STATUS_BAD_REQUEST);
		}

		try {
			$this->fonts->store((string) ($file['name'] ?? ''), $content);
		} catch (\InvalidArgumentException $e) {
			return new JSONResponse(['ok' => false, 'error' => $e->getMessage()], Http::STATUS_BAD_REQUEST);
		}

		return $this->response();
	}

	#[FrontpageRoute(verb: 'DELETE', url: '/fonts')]
	public function destroy(): JSONResponse {
		if (!$this->isAdmin()) {
			return $this->forbidden();
		}

		$raw = file_get_contents('php://input');
		$data = $raw === false ? [] : json_decode($raw, true);
		$name = is_array($data) && isset($data['name']) ? (string) $data['name'] : '';
		if ($name === '') {
			return new JSONResponse(['ok' => false, 'error' => 'No font name provided'], Http::STATUS_BAD_REQUEST);
		}

		$this->fonts->delete($name);
		return $this->response();
	}

	private function isAdmin(): bool {
		$user = $this->userSession->getUser();
		return $user !== null && $this->groupManager->isAdmin($user->getUID());
	}

	private function forbidden(): JSONResponse {
		return new JSONResponse(['ok' => false, 'error' => 'Admin required'], Http::STATUS_FORBIDDEN);
	}

	private function response(): JSONResponse {
		return new JSONResponse([
			'ok' => true,
			'admin' => $this->isAdmin(),
			'fonts' => $this->fonts->listFonts(),
		]);
	}
}
