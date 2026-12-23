<?php

declare(strict_types=1);

namespace OCA\Typad\Tests\Controller;

use OCA\Typad\Controller\FontsController;
use OCA\Typad\Service\FontService;
use OCA\Typad\Tests\Service\InMemoryAppData;
use OCP\AppFramework\Http\DataDownloadResponse;
use OCP\IGroupManager;
use OCP\IRequest;
use OCP\IUser;
use OCP\IUserSession;
use PHPUnit\Framework\TestCase;

require_once __DIR__ . '/../Service/InMemoryAppData.php';

final class FontsControllerTest extends TestCase {
	private InMemoryAppData $appData;
	private FontService $fonts;
	private IRequest $request;
	private IUserSession $userSession;
	private IGroupManager $groupManager;

	protected function setUp(): void {
		$this->appData = new InMemoryAppData();
		$this->fonts = new FontService($this->appData);
		$this->request = $this->createMock(IRequest::class);
		$this->userSession = $this->createMock(IUserSession::class);
		$this->groupManager = $this->createMock(IGroupManager::class);
	}

	public function testIndexReturnsFontsAndAdminFlagForAnAdmin(): void {
		$this->actAs('admin', true);
		$this->fonts->store('Inter.ttf', 'font');

		$response = $this->controller()->index();

		$this->assertSame(200, $response->getStatus());
		$this->assertSame([
			'ok' => true,
			'admin' => true,
			'fonts' => [['name' => 'Inter.ttf', 'size' => 4]],
		], $response->getData());
	}

	public function testIndexIsAvailableToRegularUsersWithoutAdminFlag(): void {
		$this->actAs('alice', false);

		$response = $this->controller()->index();

		$this->assertSame(200, $response->getStatus());
		$this->assertSame([
			'ok' => true,
			'admin' => false,
			'fonts' => [],
		], $response->getData());
	}

	public function testIndexTreatsAnonymousUsersAsNonAdmins(): void {
		$this->actAs(null, false);

		$response = $this->controller()->index();

		$this->assertSame(200, $response->getStatus());
		$this->assertFalse($response->getData()['admin']);
	}

	public function testDownloadReturnsAStoredFontForARegularUser(): void {
		$this->actAs('alice', false);
		$this->fonts->store('Inter.ttf', 'fontdata');
		$this->request->method('getParam')->with('name', '')->willReturn('Inter.ttf');

		$response = $this->controller()->download();

		$this->assertInstanceOf(DataDownloadResponse::class, $response);
		$this->assertSame(200, $response->getStatus());
		$this->assertSame('fontdata', $response->render());
	}

	public function testDownloadServesOtfFontsToo(): void {
		$this->actAs('alice', false);
		$this->fonts->store('Mono.otf', 'otfdata');
		$this->request->method('getParam')->with('name', '')->willReturn('Mono.otf');

		$response = $this->controller()->download();

		$this->assertInstanceOf(DataDownloadResponse::class, $response);
		$this->assertSame('otfdata', $response->render());
	}

	public function testDownloadRejectsAnEmptyName(): void {
		$this->actAs('alice', false);
		$this->request->method('getParam')->with('name', '')->willReturn('');

		$response = $this->controller()->download();

		$this->assertSame(400, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'No font name provided'], $response->getData());
	}

	public function testDownloadReturnsNotFoundForAMissingFont(): void {
		$this->actAs('alice', false);
		$this->request->method('getParam')->with('name', '')->willReturn('missing.ttf');

		$response = $this->controller()->download();

		$this->assertSame(404, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'Font not found'], $response->getData());
	}

	public function testUploadRequiresAdmin(): void {
		$this->actAs('alice', false);

		$response = $this->controller()->upload();

		$this->assertSame(403, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'Admin required'], $response->getData());
	}

	public function testUploadRejectsMissingFiles(): void {
		$this->actAs('admin', true);
		$this->request->method('getUploadedFile')->with('file')->willReturn(null);

		$response = $this->controller()->upload();

		$this->assertSame(400, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'No file uploaded'], $response->getData());
	}

	public function testUploadRejectsFailedUploads(): void {
		$this->actAs('admin', true);
		$this->request->method('getUploadedFile')->willReturn([
			'name' => 'Inter.ttf',
			'tmp_name' => '',
			'error' => UPLOAD_ERR_INI_SIZE,
		]);

		$response = $this->controller()->upload();

		$this->assertSame(400, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'No file uploaded'], $response->getData());
	}

	public function testUploadRejectsUnreadableTemporaryFiles(): void {
		$this->actAs('admin', true);
		$this->request->method('getUploadedFile')->willReturn([
			'name' => 'Inter.ttf',
			'tmp_name' => '',
			'error' => UPLOAD_ERR_OK,
		]);

		$response = $this->controller()->upload();

		$this->assertSame(400, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'Could not read the uploaded file'], $response->getData());
	}

	public function testUploadStoresAValidFont(): void {
		$this->actAs('admin', true);
		$tmp = tempnam(sys_get_temp_dir(), 'typad-upload-');
		$this->assertIsString($tmp);
		file_put_contents($tmp, 'fontdata');

		try {
			$this->request->method('getUploadedFile')->willReturn([
				'name' => 'Inter.ttf',
				'tmp_name' => $tmp,
				'error' => UPLOAD_ERR_OK,
			]);

			$response = $this->controller()->upload();

			$this->assertSame(200, $response->getStatus());
			$this->assertSame([
				'ok' => true,
				'admin' => true,
				'fonts' => [['name' => 'Inter.ttf', 'size' => 8]],
			], $response->getData());
		} finally {
			@unlink($tmp);
		}
	}

	public function testUploadReportsValidationErrors(): void {
		$this->actAs('admin', true);
		$tmp = tempnam(sys_get_temp_dir(), 'typad-upload-');
		$this->assertIsString($tmp);
		file_put_contents($tmp, 'fontdata');

		try {
			$this->request->method('getUploadedFile')->willReturn([
				'name' => 'Inter.woff',
				'tmp_name' => $tmp,
				'error' => UPLOAD_ERR_OK,
			]);

			$response = $this->controller()->upload();

			$this->assertSame(400, $response->getStatus());
			$this->assertSame([
				'ok' => false,
				'error' => 'Only .ttf and .otf font files are supported.',
			], $response->getData());
		} finally {
			@unlink($tmp);
		}
	}

	public function testDestroyRequiresAdmin(): void {
		$this->actAs('alice', false);

		$response = $this->controller()->destroy();

		$this->assertSame(403, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'Admin required'], $response->getData());
	}

	public function testDestroyRejectsAnEmptyRequest(): void {
		$this->actAs('admin', true);

		$response = $this->controller()->destroy();

		$this->assertSame(400, $response->getStatus());
		$this->assertSame(['ok' => false, 'error' => 'No font name provided'], $response->getData());
	}

	private function controller(): FontsController {
		return new FontsController(
			'typad',
			$this->request,
			$this->fonts,
			$this->userSession,
			$this->groupManager,
		);
	}

	private function actAs(?string $uid, bool $isAdmin): void {
		if ($uid === null) {
			$this->userSession->method('getUser')->willReturn(null);
			return;
		}

		$user = $this->createMock(IUser::class);
		$user->method('getUID')->willReturn($uid);
		$this->userSession->method('getUser')->willReturn($user);
		$this->groupManager->method('isAdmin')->with($uid)->willReturn($isAdmin);
	}
}
