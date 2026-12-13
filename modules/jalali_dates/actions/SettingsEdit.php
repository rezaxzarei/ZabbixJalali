<?php

declare(strict_types=1);

namespace Modules\JalaliDates\Actions;

use CController;
use CControllerResponseData;
use CWebUser;
use Modules\JalaliDates\Includes\JalaliConverter;
use Modules\JalaliDates\Includes\JalaliSettings;

/**
 * Displays the per-user Persian (Jalali) calendar settings page.
 */
class SettingsEdit extends CController {

	protected function init(): void {
		$this->disableCsrfValidation();
	}

	protected function checkInput(): bool {
		return true;
	}

	protected function checkPermissions(): bool {
		return $this->getUserType() >= USER_TYPE_ZABBIX_USER && !CWebUser::isGuest();
	}

	protected function doAction(): void {
		$settings = JalaliSettings::getAll();
		$now = time();

		$data = [
			'settings'        => $settings,
			'preview_current' => JalaliConverter::formatTimestamp(
				$now,
				$settings['timezone'],
				$settings['date_format'],
				$settings['digits']
			),
			'format_examples' => [
				JalaliConverter::FORMAT_SLASH => JalaliConverter::formatTimestamp(
					$now,
					$settings['timezone'],
					JalaliConverter::FORMAT_SLASH,
					$settings['digits']
				),
				JalaliConverter::FORMAT_DASH  => JalaliConverter::formatTimestamp(
					$now,
					$settings['timezone'],
					JalaliConverter::FORMAT_DASH,
					$settings['digits']
				),
				JalaliConverter::FORMAT_LONG  => JalaliConverter::formatTimestamp(
					$now,
					$settings['timezone'],
					JalaliConverter::FORMAT_LONG,
					$settings['digits']
				)
			],
			'ext_intl_loaded' => extension_loaded('intl')
		];

		$response = new CControllerResponseData($data);
		$response->setTitle('تنظیمات تقویم شمسی (Jalali)');
		$this->setResponse($response);
	}
}
