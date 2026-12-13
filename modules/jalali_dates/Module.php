<?php

declare(strict_types=1);

namespace Modules\JalaliDates;

use APP;
use CMenuItem;
use Zabbix\Core\CModule;

/**
 * Main Zabbix frontend module entry point for Persian (Jalali) dates.
 *
 * Registers the per-user Jalali settings page in both:
 *  1. Main sidebar menu under Monitoring (accessible to all Zabbix users)
 *  2. User settings menu (menu.user) when available
 */
class Module extends CModule {

	public function init(): void {
		$menuTitle = 'تقویم شمسی (Jalali)';

		// 1. Main sidebar menu under Monitoring
		try {
			$mainMenu = APP::Component()->get('menu.main');
			if ($mainMenu !== null) {
				$monitoring = $mainMenu->findOrAdd(_('Monitoring'));
				$monitoring->getSubmenu()->add(
					(new CMenuItem($menuTitle))
						->setAction('jalali.settings.edit')
				);
			}
		}
		catch (\Throwable $e) {
			// Ignore if main menu is unavailable in non-HTML/API contexts.
		}

		// 2. User settings menu (bottom sidebar user menu)
		try {
			$userMenu = APP::Component()->get('menu.user');
			if ($userMenu !== null) {
				$userSettings = $userMenu->find(_('User settings'));
				if ($userSettings !== null && $userSettings->hasSubmenu()) {
					$userSettings->getSubmenu()->add(
						(new CMenuItem($menuTitle))
							->setAction('jalali.settings.edit')
					);
				}
				else {
					$userMenu->add(
						(new CMenuItem($menuTitle))
							->setAction('jalali.settings.edit')
					);
				}
			}
		}
		catch (\Throwable $e) {
			// Ignore if menu.user structure differs across versions or unauthenticated pages.
		}
	}
}
