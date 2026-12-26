<?php

declare(strict_types=1);

namespace Modules\JalaliDates\Actions;

use CController;
use CControllerResponseData;
use Modules\JalaliDates\Includes\JalaliSettings;

/**
 * Lightweight JSON endpoint returning the current user's Jalali settings
 * and resolved IANA timezone for client-side bootstrap.
 */
class ConfigGet extends CController {

	protected function init(): void {
		$this->disableCsrfValidation();
	}

	protected function checkInput(): bool {
		return true;
	}

	protected function checkPermissions(): bool {
		return $this->getUserType() >= USER_TYPE_ZABBIX_USER;
	}

	protected function doAction(): void {
		$settings = JalaliSettings::getAll();

		$payload = [
			'enabled'     => $settings['enabled'],
			'date_format' => $settings['date_format'],
			'digits'      => $settings['digits'],
			'show_picker' => $settings['show_picker'],
			'rewrite_dom' => $settings['rewrite_dom'],
			'rewrite_svg' => $settings['rewrite_svg'],
			'timezone'    => $settings['timezone'],
			'server_time' => time()
		];

		if (!headers_sent()) {
			header('Cache-Control: no-store, private');
			header('X-Content-Type-Options: nosniff');
		}

		$this->setResponse(new CControllerResponseData([
			'main_block' => json_encode(
				$payload,
				JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR
			)
		]));
	}
}
