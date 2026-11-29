<?php

declare(strict_types=1);

namespace OCA\Typad\Listener;

use OCA\Files\Event\LoadAdditionalScriptsEvent;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

/**
 * Loads the Typad file-action script inside the Files app so .typ and .bib
 * files can be opened with Typad.
 */
class LoadFilesScript implements IEventListener {
	public function handle(Event $event): void {
		if (!$event instanceof LoadAdditionalScriptsEvent) {
			return;
		}

		Util::addScript('typad', 'typad-files');
	}
}
