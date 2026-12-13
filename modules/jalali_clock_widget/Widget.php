<?php

declare(strict_types=1);

namespace Modules\JalaliClockWidget;

use Zabbix\Core\CWidget;

/**
 * Zabbix 7.0/8.0 Dashboard Widget entry point for Jalali Date & Clock.
 */
class Widget extends CWidget {

	public function getDefaultName(): string {
		return 'تقویم و ساعت شمسی (Jalali)';
	}
}
