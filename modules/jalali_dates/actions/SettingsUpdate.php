<?php

declare(strict_types=1);

namespace Modules\JalaliDates\Actions;

use CController;
use CControllerResponseFatal;
use CControllerResponseRedirect;
use CMessageHelper;
use CUrl;
use CWebUser;
use Modules\JalaliDates\Includes\JalaliConverter;
use Modules\JalaliDates\Includes\JalaliSettings;

/**
 * Persists per-user Persian (Jalali) calendar settings into Zabbix CProfile.
 * CSRF validation remains enabled (default CController behavior).
 */
class SettingsUpdate extends CController {

	protected function checkInput(): bool {
		if (strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? '')) !== 'POST') {
			$this->setResponse(new CControllerResponseFatal());
			return false;
		}

		$fields = [
			'enabled'     => 'in 0,1',
			'date_format' => 'in ' . implode(',', JalaliSettings::ALLOWED_FORMATS),
			'digits'      => 'in ' . implode(',', JalaliSettings::ALLOWED_DIGITS),
			'show_picker' => 'in 0,1',
			'rewrite_dom' => 'in 0,1',
			'rewrite_svg' => 'in 0,1'
		];

		$ret = $this->validateInput($fields);

		if (!$ret) {
			$this->setResponse(new CControllerResponseFatal());
		}

		return $ret;
	}

	protected function checkPermissions(): bool {
		return $this->getUserType() >= USER_TYPE_ZABBIX_USER && !CWebUser::isGuest();
	}

	protected function doAction(): void {
		JalaliSettings::save([
			'enabled'     => (int) $this->getInput('enabled', 0),
			'date_format' => (string) $this->getInput('date_format', JalaliConverter::FORMAT_SLASH),
			'digits'      => (string) $this->getInput('digits', JalaliConverter::DIGITS_PERSIAN),
			'show_picker' => (int) $this->getInput('show_picker', 0),
			'rewrite_dom' => (int) $this->getInput('rewrite_dom', 0),
			'rewrite_svg' => (int) $this->getInput('rewrite_svg', 0)
		]);

		CMessageHelper::setSuccessTitle('تنظیمات تقویم شمسی با موفقیت ذخیره شد.');

		$redirect = (new CUrl('zabbix.php'))
			->setArgument('action', 'jalali.settings.edit')
			->getUrl();

		$this->setResponse(new CControllerResponseRedirect($redirect));
	}
}
