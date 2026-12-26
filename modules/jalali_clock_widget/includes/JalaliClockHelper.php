<?php

declare(strict_types=1);

namespace Modules\JalaliClockWidget\Includes;

use CProfile;
use CWebUser;
use DateTimeImmutable;
use DateTimeZone;
use IntlDateFormatter;

/**
 * Self-contained server-side helper for the Jalali Clock dashboard widget.
 * Works standalone even if the sibling `jalali_dates` module is not installed,
 * while automatically honoring `web.jalali.*` CProfile preferences when present.
 */
final class JalaliClockHelper {

	public const DEFAULT_TIMEZONE = 'Asia/Tehran';

	private const MONTH_NAMES = [
		1  => 'فروردین',
		2  => 'اردیبهشت',
		3  => 'خرداد',
		4  => 'تیر',
		5  => 'مرداد',
		6  => 'شهریور',
		7  => 'مهر',
		8  => 'آبان',
		9  => 'آذر',
		10 => 'دی',
		11 => 'بهمن',
		12 => 'اسفند'
	];

	private const WEEKDAY_NAMES = [
		0 => 'یکشنبه',
		1 => 'دوشنبه',
		2 => 'سه‌شنبه',
		3 => 'چهارشنبه',
		4 => 'پنج‌شنبه',
		5 => 'جمعه',
		6 => 'شنبه'
	];

	private const LATIN_DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
	private const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

	public static function resolveTimezone(string $widgetOverride): DateTimeZone {
		$candidates = [];

		if (trim($widgetOverride) !== '') {
			$candidates[] = trim($widgetOverride);
		}

		if (class_exists(CWebUser::class) && isset(CWebUser::$data['timezone']) && is_string(CWebUser::$data['timezone'])) {
			$userTz = trim(CWebUser::$data['timezone']);
			if ($userTz !== '' && $userTz !== 'default' && $userTz !== 'system') {
				$candidates[] = $userTz;
			}
		}

		$phpTz = date_default_timezone_get();
		if (is_string($phpTz) && $phpTz !== '' && $phpTz !== 'System/Localtime') {
			$candidates[] = $phpTz;
		}

		$candidates[] = self::DEFAULT_TIMEZONE;

		foreach ($candidates as $tzName) {
			if (strlen($tzName) > 64 || preg_match('/^[A-Za-z0-9_\/+\-]+$/', $tzName) !== 1) {
				continue;
			}
			try {
				return new DateTimeZone($tzName);
			}
			catch (\Throwable $e) {
				// Try next fallback
			}
		}

		return new DateTimeZone(self::DEFAULT_TIMEZONE);
	}

	public static function resolveDateFormat(int $fieldValue): string {
		switch ($fieldValue) {
			case WidgetForm::FORMAT_SLASH:
				return 'YYYY/MM/DD';
			case WidgetForm::FORMAT_DASH:
				return 'YYYY-MM-DD';
			case WidgetForm::FORMAT_LONG:
				return 'D MMMM YYYY';
			case WidgetForm::FORMAT_USER_DEFAULT:
			default:
				$fromProfile = (string) CProfile::get('web.jalali.date_format', 'YYYY/MM/DD');
				return in_array($fromProfile, ['YYYY/MM/DD', 'YYYY-MM-DD', 'D MMMM YYYY'], true)
					? $fromProfile
					: 'YYYY/MM/DD';
		}
	}

	public static function resolveDigits(int $fieldValue): string {
		switch ($fieldValue) {
			case WidgetForm::DIGITS_PERSIAN:
				return 'fa';
			case WidgetForm::DIGITS_LATIN:
				return 'latn';
			case WidgetForm::DIGITS_USER_DEFAULT:
			default:
				$fromProfile = (string) CProfile::get('web.jalali.digits', 'fa');
				return in_array($fromProfile, ['fa', 'latn'], true) ? $fromProfile : 'fa';
		}
	}

	/**
	 * Builds initial server-side rendered strings for the widget.
	 *
	 * @return array{
	 *   time: string,
	 *   date: string,
	 *   weekday: string,
	 *   gregorian: string,
	 *   timezone: string,
	 *   offset: string
	 * }
	 */
	public static function formatNow(
		int $timestamp,
		DateTimeZone $tz,
		string $dateFormat,
		string $digits,
		bool $showSeconds
	): array {
		$dt = (new DateTimeImmutable('@' . $timestamp))->setTimezone($tz);

		$jy = null;
		$jm = null;
		$jd = null;

		if (class_exists(IntlDateFormatter::class)) {
			$formatter = new IntlDateFormatter(
				'en_US@calendar=persian',
				IntlDateFormatter::NONE,
				IntlDateFormatter::NONE,
				$tz->getName(),
				IntlDateFormatter::TRADITIONAL,
				'yyyy-MM-dd'
			);
			$res = $formatter->format($dt);
			if (is_string($res) && preg_match('/^(\d+)-(\d{2})-(\d{2})$/', $res, $m) === 1) {
				$jy = (int) $m[1];
				$jm = (int) $m[2];
				$jd = (int) $m[3];
			}
		}

		if ($jy === null || $jm === null || $jd === null) {
			// Minimal fallback if ext-intl is missing on the host: delegate to sibling converter if present,
			// otherwise display Gregorian date until browser Intl updates on first tick.
			if (class_exists(\Modules\JalaliDates\Includes\JalaliConverter::class)) {
				$parts = \Modules\JalaliDates\Includes\JalaliConverter::gregorianToJalali(
					(int) $dt->format('Y'),
					(int) $dt->format('n'),
					(int) $dt->format('j')
				);
				$jy = $parts['year'];
				$jm = $parts['month'];
				$jd = $parts['day'];
			}
		}

		if ($jy !== null && $jm !== null && $jd !== null) {
			if ($dateFormat === 'YYYY-MM-DD') {
				$dateStr = sprintf('%04d-%02d-%02d', $jy, $jm, $jd);
			}
			elseif ($dateFormat === 'D MMMM YYYY') {
				$dateStr = sprintf('%d %s %04d', $jd, self::MONTH_NAMES[$jm], $jy);
			}
			else {
				$dateStr = sprintf('%04d/%02d/%02d', $jy, $jm, $jd);
			}
		}
		else {
			$dateStr = $dt->format('Y-m-d');
		}

		$timeStr = $showSeconds ? $dt->format('H:i:s') : $dt->format('H:i');
		$weekday = self::WEEKDAY_NAMES[(int) $dt->format('w')] ?? '';

		if ($digits === 'fa') {
			$dateStr = str_replace(self::LATIN_DIGITS, self::PERSIAN_DIGITS, $dateStr);
			$timeStr = str_replace(self::LATIN_DIGITS, self::PERSIAN_DIGITS, $timeStr);
		}

		return [
			'time'      => $timeStr,
			'date'      => $dateStr,
			'weekday'   => $weekday,
			'gregorian' => $dt->format('Y-m-d'),
			'timezone'  => $tz->getName(),
			'offset'    => $dt->format('P')
		];
	}
}
