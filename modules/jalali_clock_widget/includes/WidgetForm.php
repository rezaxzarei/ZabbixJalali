<?php

declare(strict_types=1);

namespace Modules\JalaliClockWidget\Includes;

use Zabbix\Widgets\CWidgetForm;
use Zabbix\Widgets\Fields\CWidgetFieldCheckBox;
use Zabbix\Widgets\Fields\CWidgetFieldSelect;
use Zabbix\Widgets\Fields\CWidgetFieldTextBox;

/**
 * Per-widget configuration schema for Jalali Date & Clock.
 */
class WidgetForm extends CWidgetForm {

	public const FORMAT_USER_DEFAULT = 0;
	public const FORMAT_SLASH = 1;
	public const FORMAT_DASH = 2;
	public const FORMAT_LONG = 3;

	public const DIGITS_USER_DEFAULT = 0;
	public const DIGITS_PERSIAN = 1;
	public const DIGITS_LATIN = 2;

	public function addFields(): self {
		return $this
			->addField(
				(new CWidgetFieldSelect('date_format', 'قالب تاریخ', [
					self::FORMAT_USER_DEFAULT => 'پیش‌فرض تنظیمات کاربر',
					self::FORMAT_SLASH        => 'YYYY/MM/DD (۱۴۰۴/۰۱/۰۱)',
					self::FORMAT_DASH         => 'YYYY-MM-DD (1404-01-01)',
					self::FORMAT_LONG         => 'D MMMM YYYY (۱ فروردین ۱۴۰۴)'
				]))->setDefault(self::FORMAT_USER_DEFAULT)
			)
			->addField(
				(new CWidgetFieldSelect('digits', 'نوع ارقام', [
					self::DIGITS_USER_DEFAULT => 'پیش‌فرض تنظیمات کاربر',
					self::DIGITS_PERSIAN      => 'ارقام فارسی (۰۱۲۳۴۵۶۷۸۹)',
					self::DIGITS_LATIN        => 'ارقام لاتین (0123456789)'
				]))->setDefault(self::DIGITS_USER_DEFAULT)
			)
			->addField(
				(new CWidgetFieldCheckBox('show_seconds', 'نمایش ثانیه'))
					->setDefault(1)
			)
			->addField(
				(new CWidgetFieldCheckBox('show_weekday', 'نمایش روز هفته'))
					->setDefault(1)
			)
			->addField(
				(new CWidgetFieldCheckBox('show_gregorian', 'نمایش معادل میلادی'))
					->setDefault(1)
			)
			->addField(
				(new CWidgetFieldCheckBox('show_timezone', 'نمایش منطقه زمانی'))
					->setDefault(1)
			)
			->addField(
				(new CWidgetFieldTextBox('timezone', 'منطقه زمانی (اختیاری، مثلاً Asia/Tehran)'))
					->setDefault('')
			);
	}
}
