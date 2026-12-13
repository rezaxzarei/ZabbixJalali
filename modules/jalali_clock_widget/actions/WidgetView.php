<?php

declare(strict_types=1);

namespace Modules\JalaliClockWidget\Actions;

use CControllerDashboardWidgetView;
use CControllerResponseData;
use Modules\JalaliClockWidget\Includes\JalaliClockHelper;

/**
 * Dashboard widget controller for Jalali Date & Clock.
 */
class WidgetView extends CControllerDashboardWidgetView {

	protected function doAction(): void {
		$tz = JalaliClockHelper::resolveTimezone((string) $this->fields_values['timezone']);
		$dateFormat = JalaliClockHelper::resolveDateFormat((int) $this->fields_values['date_format']);
		$digits = JalaliClockHelper::resolveDigits((int) $this->fields_values['digits']);
		$showSeconds = (int) $this->fields_values['show_seconds'] === 1;
		$showWeekday = (int) $this->fields_values['show_weekday'] === 1;
		$showGregorian = (int) $this->fields_values['show_gregorian'] === 1;
		$showTimezone = (int) $this->fields_values['show_timezone'] === 1;

		$nowTs = time();
		$initial = JalaliClockHelper::formatNow($nowTs, $tz, $dateFormat, $digits, $showSeconds);

		$this->setResponse(new CControllerResponseData([
			'name'   => $this->getInput('name', $this->widget->getDefaultName()),
			'user'   => [
				'debug_mode' => $this->getDebugMode()
			],
			'initial' => $initial,
			'config'  => [
				'timezone'       => $tz->getName(),
				'date_format'    => $dateFormat,
				'digits'         => $digits,
				'show_seconds'   => $showSeconds,
				'show_weekday'   => $showWeekday,
				'show_gregorian' => $showGregorian,
				'show_timezone'  => $showTimezone,
				'server_ts'      => $nowTs
			]
		]));
	}
}
