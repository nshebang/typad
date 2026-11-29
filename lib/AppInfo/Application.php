<?php

declare(strict_types=1);

namespace OCA\Typad\AppInfo;

use OCP\AppFramework\App;
use OCP\AppFramework\Bootstrap\IBootContext;
use OCP\AppFramework\Bootstrap\IBootstrap;
use OCP\AppFramework\Bootstrap\IRegistrationContext;

class Application extends App implements IBootstrap {
	public const APP_ID = 'typad';

	/** @psalm-suppress PossiblyUnusedMethod */
	public function __construct() {
		parent::__construct(self::APP_ID);
	}

	public function register(IRegistrationContext $context): void {
		// Load the Typad file-action script inside the Files app so .typ and
		// .bib files can be opened with Typad.
		$context->registerEventListener(
			\OCA\Files\Event\LoadAdditionalScriptsEvent::class,
			\OCA\Typad\Listener\LoadFilesScript::class,
		);
	}

	public function boot(IBootContext $context): void {
		// Recognise .typ and .bib files (best-effort; never break the app).
		try {
			/** @var \OCP\Files\IMimeTypeDetector $detector */
			$detector = $context->getServerContainer()->get(\OCP\Files\IMimeTypeDetector::class);
			if (method_exists($detector, 'registerType')) {
				$detector->registerType('typ', 'text/x-typst');
				$detector->registerType('bib', 'text/x-bibtex');
			}
		} catch (\Throwable) {
			// Ignore — mimetype registration is optional.
		}
	}
}
