<?php

declare(strict_types=1);

namespace Modules\JalaliDates\Includes;

use DateTimeImmutable;
use DateTimeZone;
use IntlDateFormatter;
use InvalidArgumentException;

/**
 * Jalali (Persian/Shamsi) calendar converter and formatter.
 *
 * - Prefers PHP's built-in ext-intl (IntlDateFormatter with @calendar=persian)
 *   for formatting Unix timestamps in any IANA timezone.
 * - Uses Borkowski's astronomical JDN algorithm for deterministic Jalali <-> Gregorian
 *   calendar math (needed for datepicker parsing and as a fallback when ext-intl is absent).
 * - Resolves all timezones and historical DST transitions (including pre-2022 Asia/Tehran
 *   midnight DST gaps) via PHP's native DateTimeImmutable + DateTimeZone.
 */
final class JalaliConverter {

	public const DEFAULT_TIMEZONE = 'Asia/Tehran';

	public const FORMAT_SLASH = 'YYYY/MM/DD';
	public const FORMAT_DASH = 'YYYY-MM-DD';
	public const FORMAT_LONG = 'D MMMM YYYY';

	public const DIGITS_PERSIAN = 'fa';
	public const DIGITS_LATIN = 'latn';

	/**
	 * Astronomical leap-year break table (Kazimierz Borkowski, 1996).
	 * Valid for Jalali years 1 through 3177.
	 */
	private const BREAKS = [
		-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181,
		1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178
	];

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
	private const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

	/**
	 * Returns Persian month name for month 1..12.
	 */
	public static function getMonthName(int $month): string {
		if (!isset(self::MONTH_NAMES[$month])) {
			throw new InvalidArgumentException('Jalali month must be between 1 and 12.');
		}

		return self::MONTH_NAMES[$month];
	}

	/**
	 * Returns Persian weekday name for PHP `w` (0 = Sunday .. 6 = Saturday).
	 */
	public static function getWeekdayName(int $phpWeekday): string {
		if (!isset(self::WEEKDAY_NAMES[$phpWeekday])) {
			throw new InvalidArgumentException('Weekday must be between 0 (Sunday) and 6 (Saturday).');
		}

		return self::WEEKDAY_NAMES[$phpWeekday];
	}

	/**
	 * Converts ASCII digits to Persian digits.
	 */
	public static function toPersianDigits(string $value): string {
		return str_replace(self::LATIN_DIGITS, self::PERSIAN_DIGITS, $value);
	}

	/**
	 * Converts Persian and Arabic-Indic digits to ASCII Latin digits.
	 */
	public static function toLatinDigits(string $value): string {
		$value = str_replace(self::PERSIAN_DIGITS, self::LATIN_DIGITS, $value);

		return str_replace(self::ARABIC_DIGITS, self::LATIN_DIGITS, $value);
	}

	/**
	 * Applies user digit preference ('fa' or 'latn').
	 */
	public static function applyDigits(string $value, string $digits = self::DIGITS_PERSIAN): string {
		return $digits === self::DIGITS_PERSIAN
			? self::toPersianDigits($value)
			: self::toLatinDigits($value);
	}

	/**
	 * Returns true if the given Jalali year is a leap year (Esfand has 30 days).
	 */
	public static function isJalaliLeapYear(int $jy): bool {
		return self::jalCal($jy)['leap'] === 0;
	}

	/**
	 * Returns number of days in the given Jalali year and month (1..12).
	 */
	public static function jalaliMonthLength(int $jy, int $jm): int {
		if ($jm < 1 || $jm > 12) {
			throw new InvalidArgumentException('Jalali month must be between 1 and 12.');
		}

		if ($jm <= 6) {
			return 31;
		}

		if ($jm <= 11) {
			return 30;
		}

		return self::isJalaliLeapYear($jy) ? 30 : 29;
	}

	/**
	 * Validates a Jalali calendar date.
	 */
	public static function isValidJalaliDate(int $jy, int $jm, int $jd): bool {
		if ($jy < 1 || $jy > 3177 || $jm < 1 || $jm > 12 || $jd < 1) {
			return false;
		}

		return $jd <= self::jalaliMonthLength($jy, $jm);
	}

	/**
	 * Converts a Jalali date (Y, M, D) to Gregorian ['year' => int, 'month' => int, 'day' => int].
	 */
	public static function jalaliToGregorian(int $jy, int $jm, int $jd): array {
		if (!self::isValidJalaliDate($jy, $jm, $jd)) {
			throw new InvalidArgumentException(sprintf('Invalid Jalali date: %04d/%02d/%02d', $jy, $jm, $jd));
		}

		return self::d2g(self::j2d($jy, $jm, $jd));
	}

	/**
	 * Converts a Gregorian date (Y, M, D) to Jalali ['year' => int, 'month' => int, 'day' => int].
	 */
	public static function gregorianToJalali(int $gy, int $gm, int $gd): array {
		if (!checkdate($gm, $gd, $gy)) {
			throw new InvalidArgumentException(sprintf('Invalid Gregorian date: %04d-%02d-%02d', $gy, $gm, $gd));
		}

		return self::d2j(self::g2d($gy, $gm, $gd));
	}

	/**
	 * Resolves a valid DateTimeZone, falling back to Asia/Tehran if invalid/empty.
	 */
	public static function resolveTimezone(?string $timezone): DateTimeZone {
		$tzName = ($timezone !== null && $timezone !== '' && $timezone !== 'default' && $timezone !== 'system')
			? trim($timezone)
			: self::DEFAULT_TIMEZONE;

		if (strlen($tzName) > 64 || preg_match('/^[A-Za-z0-9_\/+\-]+$/', $tzName) !== 1) {
			return new DateTimeZone(self::DEFAULT_TIMEZONE);
		}

		try {
			return new DateTimeZone($tzName);
		}
		catch (\Throwable $e) {
			return new DateTimeZone(self::DEFAULT_TIMEZONE);
		}
	}

	/**
	 * Converts a Unix timestamp to Jalali date/time components in the given IANA timezone.
	 *
	 * Uses PHP ext-intl (IntlDateFormatter with @calendar=persian) when available,
	 * falling back to Borkowski JDN math if ext-intl is not installed.
	 *
	 * @return array{
	 *   year: int, month: int, day: int,
	 *   hour: int, minute: int, second: int,
	 *   weekday: int, weekday_name: string, month_name: string,
	 *   timezone: string, offset: string, used_intl: bool
	 * }
	 */
	public static function timestampToJalaliParts(
		int $timestamp,
		?string $timezone = self::DEFAULT_TIMEZONE,
		bool $preferIntl = true
	): array {
		$tz = self::resolveTimezone($timezone);
		$dt = (new DateTimeImmutable('@' . $timestamp))->setTimezone($tz);

		$usedIntl = false;
		$jy = null;
		$jm = null;
		$jd = null;

		if ($preferIntl && class_exists(IntlDateFormatter::class)) {
			$formatter = new IntlDateFormatter(
				'en_US@calendar=persian',
				IntlDateFormatter::NONE,
				IntlDateFormatter::NONE,
				$tz->getName(),
				IntlDateFormatter::TRADITIONAL,
				'yyyy-MM-dd'
			);

			$formatted = $formatter->format($dt);
			if (is_string($formatted) && preg_match('/^(\d+)-(\d{2})-(\d{2})$/', $formatted, $m) === 1) {
				$jy = (int) $m[1];
				$jm = (int) $m[2];
				$jd = (int) $m[3];
				$usedIntl = true;
			}
		}

		if ($jy === null || $jm === null || $jd === null) {
			$j = self::gregorianToJalali(
				(int) $dt->format('Y'),
				(int) $dt->format('n'),
				(int) $dt->format('j')
			);
			$jy = $j['year'];
			$jm = $j['month'];
			$jd = $j['day'];
		}

		$weekday = (int) $dt->format('w');

		return [
			'year'         => $jy,
			'month'        => $jm,
			'day'          => $jd,
			'hour'         => (int) $dt->format('G'),
			'minute'       => (int) $dt->format('i'),
			'second'       => (int) $dt->format('s'),
			'weekday'      => $weekday,
			'weekday_name' => self::WEEKDAY_NAMES[$weekday],
			'month_name'   => self::MONTH_NAMES[$jm],
			'timezone'     => $tz->getName(),
			'offset'       => $dt->format('P'),
			'used_intl'    => $usedIntl
		];
	}

	/**
	 * Formats a Unix timestamp as a Jalali date (and optional time) string.
	 */
	public static function formatTimestamp(
		int $timestamp,
		?string $timezone = self::DEFAULT_TIMEZONE,
		string $dateFormat = self::FORMAT_SLASH,
		string $digits = self::DIGITS_PERSIAN,
		bool $includeTime = true,
		bool $includeSeconds = true
	): string {
		$p = self::timestampToJalaliParts($timestamp, $timezone);

		switch ($dateFormat) {
			case self::FORMAT_DASH:
				$dateStr = sprintf('%04d-%02d-%02d', $p['year'], $p['month'], $p['day']);
				break;

			case self::FORMAT_LONG:
				$dateStr = sprintf('%d %s %04d', $p['day'], $p['month_name'], $p['year']);
				break;

			case self::FORMAT_SLASH:
			default:
				$dateStr = sprintf('%04d/%02d/%02d', $p['year'], $p['month'], $p['day']);
				break;
		}

		if ($includeTime) {
			$timeStr = $includeSeconds
				? sprintf('%02d:%02d:%02d', $p['hour'], $p['minute'], $p['second'])
				: sprintf('%02d:%02d', $p['hour'], $p['minute']);
			$result = $dateStr . ' ' . $timeStr;
		}
		else {
			$result = $dateStr;
		}

		return self::applyDigits($result, $digits);
	}

	/**
	 * Converts a Jalali wall-clock date/time in an IANA timezone to a Unix timestamp.
	 *
	 * Relies on PHP's DateTimeImmutable + DateTimeZone so historical DST transitions
	 * (including Asia/Tehran pre-2022 midnight spring-forward gaps) are handled natively.
	 */
	public static function jalaliDateTimeToTimestamp(
		int $jy,
		int $jm,
		int $jd,
		int $hour = 0,
		int $minute = 0,
		int $second = 0,
		?string $timezone = self::DEFAULT_TIMEZONE
	): int {
		if ($hour < 0 || $hour > 23 || $minute < 0 || $minute > 59 || $second < 0 || $second > 59) {
			throw new InvalidArgumentException('Invalid time component.');
		}

		$g = self::jalaliToGregorian($jy, $jm, $jd);
		$tz = self::resolveTimezone($timezone);

		$iso = sprintf(
			'%04d-%02d-%02d %02d:%02d:%02d',
			$g['year'],
			$g['month'],
			$g['day'],
			$hour,
			$minute,
			$second
		);

		$dt = new DateTimeImmutable($iso, $tz);

		return $dt->getTimestamp();
	}

	/**
	 * Converts a Jalali wall-clock date/time to a Gregorian `YYYY-MM-DD HH:mm:ss` string
	 * normalized in the target IANA timezone (suitable for Zabbix `#from` / `#to` inputs).
	 */
	public static function jalaliDateTimeToGregorianString(
		int $jy,
		int $jm,
		int $jd,
		int $hour = 0,
		int $minute = 0,
		int $second = 0,
		?string $timezone = self::DEFAULT_TIMEZONE
	): string {
		$ts = self::jalaliDateTimeToTimestamp($jy, $jm, $jd, $hour, $minute, $second, $timezone);
		$tz = self::resolveTimezone($timezone);

		return (new DateTimeImmutable('@' . $ts))->setTimezone($tz)->format('Y-m-d H:i:s');
	}

	/**
	 * Internal Borkowski calendar calculation for a Jalali year.
	 *
	 * @return array{leap: int, gy: int, march: int}
	 */
	private static function jalCal(int $jy): array {
		$bl = count(self::BREAKS);
		$gy = $jy + 621;
		$leapJ = -14;
		$jp = self::BREAKS[0];

		if ($jy < $jp || $jy >= self::BREAKS[$bl - 1]) {
			throw new InvalidArgumentException('Invalid Jalali year: ' . $jy);
		}

		$jump = 0;
		for ($i = 1; $i < $bl; $i++) {
			$jm = self::BREAKS[$i];
			$jump = $jm - $jp;
			if ($jy < $jm) {
				break;
			}
			$leapJ += intdiv($jump, 33) * 8 + intdiv($jump % 33, 4);
			$jp = $jm;
		}

		$n = $jy - $jp;
		$leapJ += intdiv($n, 33) * 8 + intdiv(($n % 33) + 3, 4);
		if (($jump % 33) === 4 && ($jump - $n) === 4) {
			$leapJ += 1;
		}

		$leapG = intdiv($gy, 4) - intdiv((intdiv($gy, 100) + 1) * 3, 4) - 150;
		$march = 20 + $leapJ - $leapG;

		if (($jump - $n) < 6) {
			$n = $n - $jump + intdiv($jump + 4, 33) * 33;
		}

		$leap = (((($n + 1) % 33) - 1) % 4);
		if ($leap === -1) {
			$leap = 4;
		}

		return [
			'leap'  => $leap,
			'gy'    => $gy,
			'march' => $march
		];
	}

	/**
	 * Jalali date to Julian Day Number.
	 */
	private static function j2d(int $jy, int $jm, int $jd): int {
		$r = self::jalCal($jy);

		return self::g2d($r['gy'], 3, $r['march'])
			+ ($jm - 1) * 31
			- intdiv($jm, 7) * ($jm - 7)
			+ $jd - 1;
	}

	/**
	 * Julian Day Number to Jalali date.
	 *
	 * @return array{year: int, month: int, day: int}
	 */
	private static function d2j(int $jdn): array {
		$gy = self::d2g($jdn)['year'];
		$jy = $gy - 621;
		$r = self::jalCal($jy);
		$jdn1f = self::g2d($gy, 3, $r['march']);
		$k = $jdn - $jdn1f;

		if ($k >= 0) {
			if ($k <= 185) {
				return [
					'year'  => $jy,
					'month' => 1 + intdiv($k, 31),
					'day'   => ($k % 31) + 1
				];
			}
			$k -= 186;
		}
		else {
			$jy -= 1;
			$k += 179;
			if ($r['leap'] === 1) {
				$k += 1;
			}
		}

		return [
			'year'  => $jy,
			'month' => 7 + intdiv($k, 30),
			'day'   => ($k % 30) + 1
		];
	}

	/**
	 * Gregorian date to Julian Day Number.
	 */
	private static function g2d(int $gy, int $gm, int $gd): int {
		$d = intdiv(($gy + intdiv($gm - 8, 6) + 100100) * 1461, 4)
			+ intdiv(153 * (($gm + 9) % 12) + 2, 5)
			+ $gd - 34840408;

		return $d - intdiv(intdiv($gy + 100100 + intdiv($gm - 8, 6), 100) * 3, 4) + 752;
	}

	/**
	 * Julian Day Number to Gregorian date.
	 *
	 * @return array{year: int, month: int, day: int}
	 */
	private static function d2g(int $jdn): array {
		$j = 4 * $jdn + 139361631;
		$j += intdiv(intdiv(4 * $jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
		$i = intdiv($j % 1461, 4) * 5 + 308;
		$gd = intdiv($i % 153, 5) + 1;
		$gm = (intdiv($i, 153) % 12) + 1;
		$gy = intdiv($j, 1461) - 100100 + intdiv(8 - $gm, 6);

		return [
			'year'  => $gy,
			'month' => $gm,
			'day'   => $gd
		];
	}
}
