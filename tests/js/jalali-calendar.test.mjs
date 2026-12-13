import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Jalali = require('../../modules/jalali_dates/assets/js/jalali-calendar.js');

const REQUIRED_CASES = [
	{ j: [1399, 12, 30], g: [2021, 3, 20] },
	{ j: [1403, 1, 1], g: [2024, 3, 20] },
	{ j: [1403, 12, 30], g: [2025, 3, 20] },
	{ j: [1404, 1, 1], g: [2025, 3, 21] }
];

test('required leap-year & Nowruz boundary conversions (JDN + Browser/Node Intl)', () => {
	for (const { j: [jy, jm, jd], g: [gy, gm, gd] } of REQUIRED_CASES) {
		assert.deepEqual(
			Jalali.jalaliToGregorian(jy, jm, jd),
			{ year: gy, month: gm, day: gd },
			`jalaliToGregorian(${jy}/${jm}/${jd})`
		);

		assert.deepEqual(
			Jalali.gregorianToJalali(gy, gm, gd),
			{ year: jy, month: jm, day: jd },
			`gregorianToJalali(${gy}-${gm}-${gd})`
		);

		const middayTs = Jalali.zonedGregorianToTimestamp(gy, gm, gd, 12, 0, 0, 'Asia/Tehran');
		const intlFormatted = Jalali.formatTimestamp(middayTs, {
			timeZone: 'Asia/Tehran',
			dateFormat: Jalali.FORMAT_SLASH,
			digits: Jalali.DIGITS_LATIN,
			includeTime: false,
			preferIntl: true
		});

		const expected = `${String(jy).padStart(4, '0')}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
		assert.equal(intlFormatted, expected, `Intl formatTimestamp for ${gy}-${gm}-${gd}`);
	}
});

test('leap years and month lengths', () => {
	assert.equal(Jalali.isJalaliLeapYear(1399), true);
	assert.equal(Jalali.jalaliMonthLength(1399, 12), 30);
	assert.equal(Jalali.isJalaliLeapYear(1400), false);
	assert.equal(Jalali.jalaliMonthLength(1400, 12), 29);
	assert.equal(Jalali.isJalaliLeapYear(1403), true);
	assert.equal(Jalali.jalaliMonthLength(1403, 12), 30);
	assert.equal(Jalali.isJalaliLeapYear(1404), false);
	assert.equal(Jalali.jalaliMonthLength(1404, 12), 29);
});

test('Asia/Tehran midnight boundary between 1399/12/30 and 1400/01/01', () => {
	const beforeNowruz = Math.floor(Date.parse('2021-03-20T23:59:59+03:30') / 1000);
	const atNowruz = Math.floor(Date.parse('2021-03-21T00:00:00+03:30') / 1000);

	assert.equal(
		Jalali.formatTimestamp(beforeNowruz, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1399/12/30 23:59:59'
	);
	assert.equal(
		Jalali.formatTimestamp(atNowruz, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1400/01/01 00:00:00'
	);
});

test('Asia/Tehran historical pre-2022 DST spring-forward midnight (1400/01/02 = 2021-03-22)', () => {
	// In 2021, Iran DST started at 2021-03-22 00:00:00 (+03:30 -> +04:30), skipping 00:00..00:59.
	const beforeDst = Math.floor(Date.parse('2021-03-21T23:59:59+03:30') / 1000);
	const afterDst = beforeDst + 1;

	assert.equal(
		Jalali.formatTimestamp(beforeDst, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1400/01/01 23:59:59'
	);
	assert.equal(
		Jalali.formatTimestamp(afterDst, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1400/01/02 01:00:00'
	);
	assert.equal(
		Jalali.jalaliDateTimeToGregorianString(1400, 1, 2, 0, 0, 0, 'Asia/Tehran'),
		'2021-03-22 01:00:00'
	);
});

test('Asia/Tehran historical pre-2022 DST fall-back midnight (1400/06/30 = 2021-09-21)', () => {
	// In 2021, Iran DST ended at 2021-09-22 00:00:00 +04:30 -> 2021-09-21 23:00:00 +03:30.
	const beforeFallBack = Math.floor(Date.parse('2021-09-21T23:59:59+04:30') / 1000);
	const atFallBack = beforeFallBack + 1;

	assert.equal(
		Jalali.formatTimestamp(beforeFallBack, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1400/06/30 23:59:59'
	);
	assert.equal(
		Jalali.formatTimestamp(atFallBack, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1400/06/30 23:00:00'
	);
});

test('Asia/Tehran post-2022 non-DST midnight (1404/01/02 = 2025-03-22)', () => {
	const ts = Jalali.jalaliDateTimeToTimestamp(1404, 1, 2, 0, 0, 0, 'Asia/Tehran');
	assert.equal(
		Jalali.formatTimestamp(ts, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1404/01/02 00:00:00'
	);
	assert.equal(
		Jalali.jalaliDateTimeToGregorianString(1404, 1, 2, 0, 0, 0, 'Asia/Tehran'),
		'2025-03-22 00:00:00'
	);
});

test('timezone respect across UTC vs Asia/Tehran midnight boundary', () => {
	const utcBoundary = Math.floor(Date.parse('2025-03-20T21:00:00Z') / 1000);
	assert.equal(
		Jalali.formatTimestamp(utcBoundary, { timeZone: 'UTC', digits: 'latn' }),
		'1403/12/30 21:00:00'
	);
	assert.equal(
		Jalali.formatTimestamp(utcBoundary, { timeZone: 'Asia/Tehran', digits: 'latn' }),
		'1404/01/01 00:30:00'
	);
});

test('format presets and Persian/Latin digits', () => {
	const ts = Jalali.jalaliDateTimeToTimestamp(1404, 1, 1, 9, 5, 7, 'Asia/Tehran');

	assert.equal(
		Jalali.formatTimestamp(ts, {
			timeZone: 'Asia/Tehran',
			dateFormat: Jalali.FORMAT_SLASH,
			digits: Jalali.DIGITS_PERSIAN
		}),
		'۱۴۰۴/۰۱/۰۱ ۰۹:۰۵:۰۷'
	);
	assert.equal(
		Jalali.formatTimestamp(ts, {
			timeZone: 'Asia/Tehran',
			dateFormat: Jalali.FORMAT_DASH,
			digits: Jalali.DIGITS_LATIN
		}),
		'1404-01-01 09:05:07'
	);
	assert.equal(
		Jalali.formatTimestamp(ts, {
			timeZone: 'Asia/Tehran',
			dateFormat: Jalali.FORMAT_LONG,
			digits: Jalali.DIGITS_PERSIAN
		}),
		'۱ فروردین ۱۴۰۴ ۰۹:۰۵:۰۷'
	);
});
