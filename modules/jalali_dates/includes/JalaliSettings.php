<?php

declare(strict_types=1);

namespace Modules\JalaliDates\Includes;

use CProfile;
use CWebUser;

/**
 * Per-user Jalali settings backed by Zabbix's built-in `profiles` table (CProfile).
 * No database schema changes are required.
 */
final class JalaliSettings {

	public const PROFILE_ENABLED     = 'web.jalali.enabled';
	public const PROFILE_DATE_FORMAT = 'web.jalali.date_format';
	public const PROFILE_DIGITS      = 'web.jalali.digits';
	public const PROFILE_SHOW_PICKER = 'web.jalali.show_picker';
	public const PROFILE_REWRITE_DOM = 'web.jalali.rewrite_dom';
	public const PROFILE_REWRITE_SVG = 'web.jalali.rewrite_svg';

	public const ALLOWED_FORMATS = [
		JalaliConverter::FORMAT_SLASH,
		JalaliConverter::FORMAT_DASH,
		JalaliConverter::FORMAT_LONG
	];

	public const ALLOWED_DIGITS = [
		JalaliConverter::DIGITS_PERSIAN,
		JalaliConverter::DIGITS_LATIN
	];

	/**
	 * Resolves the active user's effective IANA timezone.
	 *
	 * Priority:
	 *  1. User's explicit Zabbix timezone (CWebUser::$data['timezone']) if set and valid.
	 *  2. PHP default timezone (set by Zabbix from system default during bootstrap) if valid and not UTC-unset.
	 *  3. Default fallback: Asia/Tehran.
	 */
	public static function resolveUserTimezone(): string {
		$userTz = null;
		if (class_exists(CWebUser::class) && isset(CWebUser::$data['timezone']) && is_string(CWebUser::$data['timezone'])) {
			$candidate = trim(CWebUser::$data['timezone']);
			if ($candidate !== '' && $candidate !== 'default' && $candidate !== 'system') {
				$userTz = $candidate;
			}
		}

		if ($userTz !== null) {
			return JalaliConverter::resolveTimezone($userTz)->getName();
		}

		$phpTz = date_default_timezone_get();
		if (is_string($phpTz) && $phpTz !== '' && $phpTz !== 'System/Localtime') {
			return JalaliConverter::resolveTimezone($phpTz)->getName();
		}

		return JalaliConverter::DEFAULT_TIMEZONE;
	}

	/**
	 * Returns all per-user Jalali settings with validated defaults.
	 *
	 * @return array{
	 *   enabled: bool,
	 *   date_format: string,
	 *   digits: string,
	 *   show_picker: bool,
	 *   rewrite_dom: bool,
	 *   rewrite_svg: bool,
	 *   timezone: string
	 * }
	 */
	public static function getAll(): array {
		$enabled = (int) CProfile::get(self::PROFILE_ENABLED, 1) === 1;
		$dateFormat = (string) CProfile::get(self::PROFILE_DATE_FORMAT, JalaliConverter::FORMAT_SLASH);
		$digits = (string) CProfile::get(self::PROFILE_DIGITS, JalaliConverter::DIGITS_PERSIAN);
		$showPicker = (int) CProfile::get(self::PROFILE_SHOW_PICKER, 1) === 1;
		$rewriteDom = (int) CProfile::get(self::PROFILE_REWRITE_DOM, 1) === 1;
		$rewriteSvg = (int) CProfile::get(self::PROFILE_REWRITE_SVG, 1) === 1;

		if (!in_array($dateFormat, self::ALLOWED_FORMATS, true)) {
			$dateFormat = JalaliConverter::FORMAT_SLASH;
		}

		if (!in_array($digits, self::ALLOWED_DIGITS, true)) {
			$digits = JalaliConverter::DIGITS_PERSIAN;
		}

		return [
			'enabled'     => $enabled,
			'date_format' => $dateFormat,
			'digits'      => $digits,
			'show_picker' => $showPicker,
			'rewrite_dom' => $rewriteDom,
			'rewrite_svg' => $rewriteSvg,
			'timezone'    => self::resolveUserTimezone()
		];
	}

	/**
	 * Persists validated per-user Jalali settings into Zabbix CProfile.
	 *
	 * @param array<string, mixed> $input
	 */
	public static function save(array $input): void {
		$enabled = !empty($input['enabled']) ? 1 : 0;
		$showPicker = !empty($input['show_picker']) ? 1 : 0;
		$rewriteDom = !empty($input['rewrite_dom']) ? 1 : 0;
		$rewriteSvg = !empty($input['rewrite_svg']) ? 1 : 0;

		$dateFormat = isset($input['date_format']) && in_array((string) $input['date_format'], self::ALLOWED_FORMATS, true)
			? (string) $input['date_format']
			: JalaliConverter::FORMAT_SLASH;

		$digits = isset($input['digits']) && in_array((string) $input['digits'], self::ALLOWED_DIGITS, true)
			? (string) $input['digits']
			: JalaliConverter::DIGITS_PERSIAN;

		CProfile::update(self::PROFILE_ENABLED, $enabled, PROFILE_TYPE_INT);
		CProfile::update(self::PROFILE_DATE_FORMAT, $dateFormat, PROFILE_TYPE_STR);
		CProfile::update(self::PROFILE_DIGITS, $digits, PROFILE_TYPE_STR);
		CProfile::update(self::PROFILE_SHOW_PICKER, $showPicker, PROFILE_TYPE_INT);
		CProfile::update(self::PROFILE_REWRITE_DOM, $rewriteDom, PROFILE_TYPE_INT);
		CProfile::update(self::PROFILE_REWRITE_SVG, $rewriteSvg, PROFILE_TYPE_INT);
		CProfile::flush();
	}
}
