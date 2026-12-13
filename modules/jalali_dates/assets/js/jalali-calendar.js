(function (root, factory) {
	const api = factory();
	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api;
	}
	if (root) {
		root.ZabbixJalaliCalendar = api;
	}
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
	'use strict';

	const DEFAULT_TIMEZONE = 'Asia/Tehran';
	const FORMAT_SLASH = 'YYYY/MM/DD';
	const FORMAT_DASH = 'YYYY-MM-DD';
	const FORMAT_LONG = 'D MMMM YYYY';
	const DIGITS_PERSIAN = 'fa';
	const DIGITS_LATIN = 'latn';

	// Kazimierz Borkowski (1996) astronomical leap-year break table (Jalali years 1..3177).
	const BREAKS = [
		-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181,
		1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178
	];

	const MONTH_NAMES = [
		'',
		'فروردین',
		'اردیبهشت',
		'خرداد',
		'تیر',
		'مرداد',
		'شهریور',
		'مهر',
		'آبان',
		'آذر',
		'دی',
		'بهمن',
		'اسفند'
	];

	const WEEKDAY_NAMES = [
		'یکشنبه',
		'دوشنبه',
		'سه‌شنبه',
		'چهارشنبه',
		'پنج‌شنبه',
		'جمعه',
		'شنبه'
	];

	const WEEKDAY_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج']; // Sat..Fri for calendar header

	const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

	const formatterCache = new Map();

	function div(a, b) {
		return Math.trunc(a / b);
	}

	function pad2(n) {
		return String(n).padStart(2, '0');
	}

	function pad4(n) {
		return String(n).padStart(4, '0');
	}

	function toPersianDigits(str) {
		return String(str).replace(/[0-9]/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 48]);
	}

	function toLatinDigits(str) {
		return String(str)
			.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
			.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
	}

	function applyDigits(str, digits = DIGITS_PERSIAN) {
		return digits === DIGITS_PERSIAN ? toPersianDigits(str) : toLatinDigits(str);
	}

	function resolveTimezone(timeZone) {
		const candidate = (typeof timeZone === 'string' && timeZone.trim() !== '' && timeZone !== 'default' && timeZone !== 'system')
			? timeZone.trim()
			: DEFAULT_TIMEZONE;

		try {
			new Intl.DateTimeFormat('en-US', { timeZone: candidate });
			return candidate;
		}
		catch (_err) {
			return DEFAULT_TIMEZONE;
		}
	}

	function getCachedFormatter(key, locale, options) {
		if (!formatterCache.has(key)) {
			formatterCache.set(key, new Intl.DateTimeFormat(locale, options));
		}
		return formatterCache.get(key);
	}

	function jalCal(jy) {
		const bl = BREAKS.length;
		const gy = jy + 621;
		let leapJ = -14;
		let jp = BREAKS[0];

		if (jy < jp || jy >= BREAKS[bl - 1]) {
			throw new RangeError(`Invalid Jalali year: ${jy}`);
		}

		let jump = 0;
		for (let i = 1; i < bl; i += 1) {
			const jm = BREAKS[i];
			jump = jm - jp;
			if (jy < jm) {
				break;
			}
			leapJ += div(jump, 33) * 8 + div(jump % 33, 4);
			jp = jm;
		}

		let n = jy - jp;
		leapJ += div(n, 33) * 8 + div((n % 33) + 3, 4);
		if ((jump % 33) === 4 && (jump - n) === 4) {
			leapJ += 1;
		}

		const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
		const march = 20 + leapJ - leapG;

		if ((jump - n) < 6) {
			n = n - jump + div(jump + 4, 33) * 33;
		}

		let leap = (((n + 1) % 33) - 1) % 4;
		if (leap === -1) {
			leap = 4;
		}

		return { leap, gy, march };
	}

	function g2d(gy, gm, gd) {
		let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4)
			+ div(153 * ((gm + 9) % 12) + 2, 5)
			+ gd - 34840408;
		d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
		return d;
	}

	function d2g(jdn) {
		let j = 4 * jdn + 139361631;
		j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
		const i = div(j % 1461, 4) * 5 + 308;
		const gd = div(i % 153, 5) + 1;
		const gm = (div(i, 153) % 12) + 1;
		const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
		return { year: gy, month: gm, day: gd };
	}

	function j2d(jy, jm, jd) {
		const r = jalCal(jy);
		return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
	}

	function d2j(jdn) {
		const gy = d2g(jdn).year;
		let jy = gy - 621;
		const r = jalCal(jy);
		const jdn1f = g2d(gy, 3, r.march);
		let k = jdn - jdn1f;

		if (k >= 0) {
			if (k <= 185) {
				return { year: jy, month: 1 + div(k, 31), day: (k % 31) + 1 };
			}
			k -= 186;
		}
		else {
			jy -= 1;
			k += 179;
			if (r.leap === 1) {
				k += 1;
			}
		}

		return { year: jy, month: 7 + div(k, 30), day: (k % 30) + 1 };
	}

	function isJalaliLeapYear(jy) {
		return jalCal(jy).leap === 0;
	}

	function jalaliMonthLength(jy, jm) {
		if (jm < 1 || jm > 12) {
			throw new RangeError(`Invalid Jalali month: ${jm}`);
		}
		if (jm <= 6) {
			return 31;
		}
		if (jm <= 11) {
			return 30;
		}
		return isJalaliLeapYear(jy) ? 30 : 29;
	}

	function isValidJalaliDate(jy, jm, jd) {
		if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) {
			return false;
		}
		if (jy < 1 || jy > 3177 || jm < 1 || jm > 12 || jd < 1) {
			return false;
		}
		return jd <= jalaliMonthLength(jy, jm);
	}

	function jalaliToGregorian(jy, jm, jd) {
		if (!isValidJalaliDate(jy, jm, jd)) {
			throw new RangeError(`Invalid Jalali date: ${jy}/${jm}/${jd}`);
		}
		return d2g(j2d(jy, jm, jd));
	}

	function gregorianToJalali(gy, gm, gd) {
		const probe = new Date(Date.UTC(gy, gm - 1, gd));
		if (
			probe.getUTCFullYear() !== gy ||
			probe.getUTCMonth() !== gm - 1 ||
			probe.getUTCDate() !== gd
		) {
			throw new RangeError(`Invalid Gregorian date: ${gy}-${gm}-${gd}`);
		}
		return d2j(g2d(gy, gm, gd));
	}

	/**
	 * Extracts Gregorian wall-clock fields for a UTC millisecond instant in `timeZone`.
	 */
	function getGregorianWallClockParts(epochMs, timeZone) {
		const tz = resolveTimezone(timeZone);
		const fmt = getCachedFormatter(`greg:${tz}`, 'en-US', {
			timeZone: tz,
			calendar: 'gregory',
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hourCycle: 'h23',
			weekday: 'short'
		});

		const map = {};
		for (const part of fmt.formatToParts(new Date(epochMs))) {
			if (part.type !== 'literal') {
				map[part.type] = part.value;
			}
		}

		const weekdayIndexMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
		let hour = Number(map.hour);
		if (hour === 24) {
			hour = 0;
		}

		return {
			year: Number(map.year),
			month: Number(map.month),
			day: Number(map.day),
			hour,
			minute: Number(map.minute),
			second: Number(map.second),
			weekday: weekdayIndexMap[map.weekday] ?? 0,
			timezone: tz
		};
	}

	/**
	 * Returns timezone offset in milliseconds (local - UTC) at `epochMs`.
	 */
	function getTimezoneOffsetMs(epochMs, timeZone) {
		const p = getGregorianWallClockParts(epochMs, timeZone);
		const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
		const truncatedEpochMs = Math.floor(epochMs / 1000) * 1000;
		return asUtc - truncatedEpochMs;
	}

	/**
	 * Resolves a Gregorian wall-clock time in an IANA timezone to Unix seconds.
	 *
	 * Handles DST transitions cleanly:
	 * - Spring-forward non-existent times (e.g. Asia/Tehran 2021-03-22 00:00:00, which
	 *   jumped directly to 01:00:00 +04:30) resolve to the first valid instant after the gap,
	 *   matching PHP DateTimeImmutable behavior.
	 */
	function zonedGregorianToTimestamp(gy, gm, gd, hour = 0, minute = 0, second = 0, timeZone = DEFAULT_TIMEZONE) {
		const tz = resolveTimezone(timeZone);
		const targetWallMs = Date.UTC(gy, gm - 1, gd, hour, minute, second);

		// Two-pass fixed-point offset resolution.
		const offset1 = getTimezoneOffsetMs(targetWallMs, tz);
		let candidateMs = targetWallMs - offset1;
		const offset2 = getTimezoneOffsetMs(candidateMs, tz);

		if (offset2 !== offset1) {
			candidateMs = targetWallMs - offset2;
		}

		// Verify whether `targetWallMs` landed inside a DST spring-forward gap.
		const check = getGregorianWallClockParts(candidateMs, tz);
		const checkWallMs = Date.UTC(check.year, check.month - 1, check.day, check.hour, check.minute, check.second);

		if (checkWallMs !== targetWallMs) {
			// Spring-forward gap: use the pre-transition offset (matches PHP DateTimeImmutable).
			const earlierOffset = Math.min(offset1, offset2);
			candidateMs = targetWallMs - earlierOffset;
		}

		return Math.floor(candidateMs / 1000);
	}

	/**
	 * Converts a Unix timestamp (seconds) to Jalali parts using built-in Browser Intl
	 * (`en-US-u-ca-persian`), with JDN fallback if the runtime lacks Persian calendar support.
	 */
	function timestampToJalaliParts(timestampSec, timeZone = DEFAULT_TIMEZONE, preferIntl = true) {
		const tz = resolveTimezone(timeZone);
		const epochMs = timestampSec * 1000;
		const greg = getGregorianWallClockParts(epochMs, tz);

		let year = null;
		let month = null;
		let day = null;
		let usedIntl = false;

		if (preferIntl && typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
			try {
				const fmt = getCachedFormatter(`persian:${tz}`, 'en-US-u-ca-persian', {
					timeZone: tz,
					year: 'numeric',
					month: 'numeric',
					day: 'numeric'
				});
				const parts = {};
				for (const part of fmt.formatToParts(new Date(epochMs))) {
					if (part.type !== 'literal') {
						parts[part.type] = part.value;
					}
				}
				const y = Number(parts.year);
				const m = Number(parts.month);
				const d = Number(parts.day);
				if (Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d) && y < 2000) {
					year = y;
					month = m;
					day = d;
					usedIntl = true;
				}
			}
			catch (_err) {
				// Fall back to JDN below.
			}
		}

		if (year === null) {
			const j = gregorianToJalali(greg.year, greg.month, greg.day);
			year = j.year;
			month = j.month;
			day = j.day;
		}

		return {
			year,
			month,
			day,
			hour: greg.hour,
			minute: greg.minute,
			second: greg.second,
			weekday: greg.weekday,
			weekdayName: WEEKDAY_NAMES[greg.weekday],
			monthName: MONTH_NAMES[month],
			timezone: tz,
			usedIntl
		};
	}

	/**
	 * Formats a Unix timestamp (seconds) as a Jalali date/time string.
	 */
	function formatTimestamp(timestampSec, options = {}) {
		const {
			timeZone = DEFAULT_TIMEZONE,
			dateFormat = FORMAT_SLASH,
			digits = DIGITS_PERSIAN,
			includeTime = true,
			includeSeconds = true,
			preferIntl = true
		} = options;

		const p = timestampToJalaliParts(timestampSec, timeZone, preferIntl);

		let dateStr;
		if (dateFormat === FORMAT_DASH) {
			dateStr = `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)}`;
		}
		else if (dateFormat === FORMAT_LONG) {
			dateStr = `${p.day} ${p.monthName} ${pad4(p.year)}`;
		}
		else {
			dateStr = `${pad4(p.year)}/${pad2(p.month)}/${pad2(p.day)}`;
		}

		if (includeTime) {
			const timeStr = includeSeconds
				? `${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`
				: `${pad2(p.hour)}:${pad2(p.minute)}`;
			return applyDigits(`${dateStr} ${timeStr}`, digits);
		}

		return applyDigits(dateStr, digits);
	}

	/**
	 * Converts a Jalali wall-clock date/time in `timeZone` to Unix timestamp (seconds).
	 */
	function jalaliDateTimeToTimestamp(jy, jm, jd, hour = 0, minute = 0, second = 0, timeZone = DEFAULT_TIMEZONE) {
		if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
			throw new RangeError('Invalid time component.');
		}
		const g = jalaliToGregorian(jy, jm, jd);
		return zonedGregorianToTimestamp(g.year, g.month, g.day, hour, minute, second, timeZone);
	}

	/**
	 * Converts a Jalali wall-clock date/time to a Gregorian `YYYY-MM-DD HH:mm:ss` string
	 * normalized in `timeZone` (for Zabbix `#from` / `#to` inputs).
	 */
	function jalaliDateTimeToGregorianString(jy, jm, jd, hour = 0, minute = 0, second = 0, timeZone = DEFAULT_TIMEZONE) {
		const ts = jalaliDateTimeToTimestamp(jy, jm, jd, hour, minute, second, timeZone);
		const p = getGregorianWallClockParts(ts * 1000, timeZone);
		return `${pad4(p.year)}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
	}

	/**
	 * Parses a Zabbix Gregorian date/time string (`YYYY-MM-DD` or `YYYY-MM-DD HH:mm[:ss]`)
	 * in `timeZone` and returns a Unix timestamp in seconds, or null if invalid.
	 */
	function parseGregorianDateTime(text, timeZone = DEFAULT_TIMEZONE) {
		const normalized = toLatinDigits(String(text).trim());
		const m = normalized.match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2})(?::(\d{2}))?)?$/);
		if (!m) {
			return null;
		}
		const gy = Number(m[1]);
		const gm = Number(m[2]);
		const gd = Number(m[3]);
		const hasTime = m[4] !== undefined;
		const hasSeconds = m[6] !== undefined;
		const hh = hasTime ? Number(m[4]) : 0;
		const mm = hasTime ? Number(m[5]) : 0;
		const ss = hasSeconds ? Number(m[6]) : 0;

		if (gm < 1 || gm > 12 || gd < 1 || gd > 31 || hh > 23 || mm > 59 || ss > 59) {
			return null;
		}

		return {
			timestamp: zonedGregorianToTimestamp(gy, gm, gd, hh, mm, ss, timeZone),
			hasTime,
			hasSeconds
		};
	}

	return {
		DEFAULT_TIMEZONE,
		FORMAT_SLASH,
		FORMAT_DASH,
		FORMAT_LONG,
		DIGITS_PERSIAN,
		DIGITS_LATIN,
		MONTH_NAMES,
		WEEKDAY_NAMES,
		WEEKDAY_SHORT,
		toPersianDigits,
		toLatinDigits,
		applyDigits,
		resolveTimezone,
		isJalaliLeapYear,
		jalaliMonthLength,
		isValidJalaliDate,
		jalaliToGregorian,
		gregorianToJalali,
		zonedGregorianToTimestamp,
		timestampToJalaliParts,
		formatTimestamp,
		jalaliDateTimeToTimestamp,
		jalaliDateTimeToGregorianString,
		parseGregorianDateTime
	};
});
