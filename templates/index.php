<?php

declare(strict_types=1);

use OCP\Util;

Util::addScript(OCA\Typad\AppInfo\Application::APP_ID, OCA\Typad\AppInfo\Application::APP_ID . '-main');
Util::addStyle(OCA\Typad\AppInfo\Application::APP_ID, OCA\Typad\AppInfo\Application::APP_ID . '-main');

?>

<div id="typad"></div>
