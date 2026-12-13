<?php

declare(strict_types=1);

/**
 * Per-user Jalali settings view.
 *
 * @var CView $this
 * @var array $data
 */

use Modules\JalaliDates\Includes\JalaliConverter;

$settings = $data['settings'];
$examples = $data['format_examples'];

$csrfTokenName = defined('CSRF_TOKEN_NAME') ? CSRF_TOKEN_NAME : CCsrfTokenHelper::CSRF_TOKEN_NAME;
$csrfTokenValue = CCsrfTokenHelper::get('jalali.settings.update');

$actionUrl = (new CUrl('zabbix.php'))
	->setArgument('action', 'jalali.settings.update')
	->getUrl();

$formatSelect = (new CSelect('date_format'))
	->setId('jalali_date_format')
	->setValue($settings['date_format'])
	->addOptions([
		new CSelectOption(JalaliConverter::FORMAT_SLASH, 'YYYY/MM/DD — ' . $examples[JalaliConverter::FORMAT_SLASH]),
		new CSelectOption(JalaliConverter::FORMAT_DASH, 'YYYY-MM-DD — ' . $examples[JalaliConverter::FORMAT_DASH]),
		new CSelectOption(JalaliConverter::FORMAT_LONG, 'D MMMM YYYY — ' . $examples[JalaliConverter::FORMAT_LONG])
	]);

$digitsRadio = (new CRadioButtonList('digits', $settings['digits']))
	->addValue('ارقام فارسی (۰۱۲۳۴۵۶۷۸۹)', JalaliConverter::DIGITS_PERSIAN)
	->addValue('ارقام لاتین (0123456789)', JalaliConverter::DIGITS_LATIN)
	->setModern(true);

$formGrid = (new CFormGrid())
	->addItem([
		new CLabel('فعال‌سازی تقویم شمسی', 'jalali_enabled'),
		new CFormField(
			(new CCheckBox('enabled', '1'))
				->setId('jalali_enabled')
				->setChecked($settings['enabled'])
		)
	])
	->addItem([
		new CLabel('قالب نمایش تاریخ', 'jalali_date_format'),
		new CFormField($formatSelect)
	])
	->addItem([
		new CLabel('نوع ارقام', 'digits'),
		new CFormField($digitsRadio)
	])
	->addItem([
		new CLabel('انتخابگر بازه زمانی شمسی', 'jalali_show_picker'),
		new CFormField([
			(new CCheckBox('show_picker', '1'))
				->setId('jalali_show_picker')
				->setChecked($settings['show_picker']),
			new CTag('div', true, 'افزودن دکمه انتخابگر تاریخ شمسی کنار انتخابگر زمان Zabbix (تبدیل خودکار به میلادی بدون تغییر در کوئری‌ها).')
		])
	])
	->addItem([
		new CLabel('تبدیل تاریخ در صفحات مانیتورینگ', 'jalali_rewrite_dom'),
		new CFormField([
			(new CCheckBox('rewrite_dom', '1'))
				->setId('jalali_rewrite_dom')
				->setChecked($settings['rewrite_dom']),
			new CTag('div', true, 'نمایش تاریخ شمسی در Problems، Latest data و جزئیات رویدادها (فقط نمایشی؛ تاریخ میلادی اصلی در راهنمای موس حفظ می‌شود).')
		])
	])
	->addItem([
		new CLabel('تبدیل محور و راهنمای نمودارهای SVG', 'jalali_rewrite_svg'),
		new CFormField([
			(new CCheckBox('rewrite_svg', '1'))
				->setId('jalali_rewrite_svg')
				->setChecked($settings['rewrite_svg']),
			new CTag('div', true, 'تبدیل برچسب‌های تاریخ در نمودارهای SVG داشبورد (نمودارهای کلاسیک PNG قابل تغییر نیستند).')
		])
	])
	->addItem([
		new CLabel('منطقه زمانی فعال شما'),
		new CFormField(
			(new CTag('div', true))
				->addClass('jalali-tz-badge')
				->addItem(
					(new CTag('code', true, $settings['timezone']))
						->setAttribute('dir', 'ltr')
				)
				->addItem(
					new CTag('span', true, ' — برگرفته از تنظیمات پروفایل Zabbix شما (پیش‌فرض: Asia/Tehran)')
				)
		)
	])
	->addItem([
		new CLabel('پیش‌نمایش لحظه‌ای'),
		new CFormField(
			(new CTag('div', true, $data['preview_current']))
				->addClass('jalali-preview-box')
				->setId('jalali_live_preview')
		)
	]);

$form = (new CForm('post', $actionUrl))
	->setId('jalali_settings_form')
	->setName('jalali_settings_form')
	->addVar($csrfTokenName, $csrfTokenValue)
	->addItem(
		(new CTag('div', true))
			->addClass('jalali-ui jalali-settings-card')
			->setAttribute('dir', 'rtl')
			->setAttribute('lang', 'fa')
			->addItem(
				(new CTag('p', true, 'این ماژول صرفاً نمایش تاریخ‌ها را به تقویم هجری شمسی تبدیل می‌کند و هیچ تغییری در پایگاه داده، فایل‌های هسته Zabbix یا APIها ایجاد نمی‌کند.'))
					->addClass('jalali-settings-intro')
			)
			->addItem($formGrid)
			->addItem(
				(new CTag('div', true))
					->addClass('jalali-settings-actions')
					->addItem(new CSubmit('update', 'ذخیره تنظیمات'))
			)
	);

// Clear client-side sessionStorage config cache right after a save redirect.
$inlineScript = new CScriptTag(
	'try { if (window.location.search.indexOf("jalali_saved=1") !== -1) { window.sessionStorage.removeItem("zabbix_jalali_config_v1"); } } catch (e) {}'
);

(new CHtmlPage())
	->setTitle('تنظیمات تقویم شمسی (Jalali)')
	->addItem($form)
	->addItem($inlineScript)
	->show();
