<?php

declare(strict_types=1);

require_once __DIR__ . '/../../modules/jalali_dates/includes/JalaliConverter.php';

use Modules\JalaliDates\Includes\JalaliConverter;

$passed = 0;
$failed = 0;

function assertSameValue($expected, $actual, string $label): void {
	global $passed, $failed;
	if ($expected === $actual) {
		$passed++;
		return;
	}
	$failed++;
	fwrite(
		STDERR,
		sprintf(
			"FAIL: %s\n  Expected: %s\n  Actual:   %s\n",
			$label,
			var_export($expected, true),
			var_export($actual, true)
		)
	);
}

// 1. Required leap-year & Nowruz boundary conversions (both directions)
$requiredCases = [
	['j' => [1399, 12, 30], 'g' => [2021, 3, 20]],
	['j' => [1403, 1, 1],   'g' => [2024, 3, 20]],
	['j' => [1403, 12, 30], 'g' => [2025, 3, 20]],
	['j' => [1404, 1, 1],   'g' => [2025, 3, 21]],
];

foreach ($requiredCases as $case) {
	[$jy, $jm, $jd] = $case['j'];
	[$gy, $gm, $gd] = $case['g'];

	$gOut = JalaliConverter::jalaliToGregorian($jy, $jm, $jd);
	assertSameValue(
		['year' => $gy, 'month' => $gm, 'day' => $gd],
		$gOut,
		sprintf('Jalali -> Gregorian: %04d/%02d/%02d = %04d-%02d-%02d', $jy, $jm, $jd, $gy, $gm, $gd)
	);

	$jOut = JalaliConverter::gregorianToJalali($gy, $gm, $gd);
	assertSameValue(
		['year' => $jy, 'month' => $jm, 'day' => $jd],
		$jOut,
		sprintf('Gregorian -> Jalali: %04d-%02d-%02d = %04d/%02d/%02d', $gy, $gm, $gd, $jy, $jm, $jd)
	);

	// Also verify timestamp formatting at midday in Asia/Tehran via ext-intl (if loaded) and JDN
	$middayTs = (new DateTimeImmutable(
		sprintf('%04d-%02d-%02d 12:00:00', $gy, $gm, $gd),
		new DateTimeZone('Asia/Tehran')
	))->getTimestamp();

	$formatted = JalaliConverter::formatTimestamp(
		$middayTs,
		'Asia/Tehran',
		JalaliConverter::FORMAT_SLASH,
		JalaliConverter::DIGITS_LATIN,
		false
	);
	assertSameValue(
		sprintf('%04d/%02d/%02d', $jy, $jm, $jd),
		$formatted,
		sprintf('formatTimestamp (Asia/Tehran): %04d-%02d-%02d -> %04d/%02d/%02d', $gy, $gm, $gd, $jy, $jm, $jd)
	);
}

// 2. Leap year & month length checks
assertSameValue(true, JalaliConverter::isJalaliLeapYear(1399), '1399 is a leap year');
assertSameValue(30, JalaliConverter::jalaliMonthLength(1399, 12), '1399 Esfand has 30 days');
assertSameValue(false, JalaliConverter::isJalaliLeapYear(1400), '1400 is a common year');
assertSameValue(29, JalaliConverter::jalaliMonthLength(1400, 12), '1400 Esfand has 29 days');
assertSameValue(true, JalaliConverter::isJalaliLeapYear(1403), '1403 is a leap year');
assertSameValue(30, JalaliConverter::jalaliMonthLength(1403, 12), '1403 Esfand has 30 days');
assertSameValue(false, JalaliConverter::isJalaliLeapYear(1404), '1404 is a common year');
assertSameValue(29, JalaliConverter::jalaliMonthLength(1404, 12), '1404 Esfand has 29 days');

// 3. Asia/Tehran midnight boundaries & historical pre-2022 DST
$tehran = new DateTimeZone('Asia/Tehran');

// 3a. Midnight between 1399/12/30 and 1400/01/01 (2021-03-20 23:59:59 -> 2021-03-21 00:00:00, +03:30)
$beforeNowruz1400 = (new DateTimeImmutable('2021-03-20 23:59:59', $tehran))->getTimestamp();
$atNowruz1400 = (new DateTimeImmutable('2021-03-21 00:00:00', $tehran))->getTimestamp();
assertSameValue(
	'1399/12/30 23:59:59',
	JalaliConverter::formatTimestamp($beforeNowruz1400, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'1399/12/30 23:59:59 Asia/Tehran'
);
assertSameValue(
	'1400/01/01 00:00:00',
	JalaliConverter::formatTimestamp($atNowruz1400, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'1400/01/01 00:00:00 Asia/Tehran'
);

// 3b. Historical pre-2022 DST spring-forward at midnight:
// In 2021, Asia/Tehran sprang forward on 2021-03-22 (1400/01/02) at 00:00 -> 01:00 (+04:30).
$beforeDst2021 = (new DateTimeImmutable('2021-03-21 23:59:59+03:30'))->getTimestamp();
$afterDst2021 = $beforeDst2021 + 1;
assertSameValue(
	'1400/01/01 23:59:59',
	JalaliConverter::formatTimestamp($beforeDst2021, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'Pre-2022 DST: 1s before spring-forward is 1400/01/01 23:59:59'
);
assertSameValue(
	'1400/01/02 01:00:00',
	JalaliConverter::formatTimestamp($afterDst2021, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'Pre-2022 DST: 1s after spring-forward jumps to 1400/01/02 01:00:00 (+04:30)'
);
assertSameValue(
	'2021-03-22 01:00:00',
	JalaliConverter::jalaliDateTimeToGregorianString(1400, 1, 2, 0, 0, 0, 'Asia/Tehran'),
	'Pre-2022 DST: requesting non-existent 1400/01/02 00:00:00 resolves cleanly to 2021-03-22 01:00:00'
);

// 3c. Historical pre-2022 DST fall-back in September 2021:
// 2021-09-21 23:59:59 +04:30 (1400/06/30) + 1s -> 2021-09-21 23:00:00 +03:30 (still 1400/06/30)
$beforeFallBack2021 = (new DateTimeImmutable('2021-09-21 23:59:59+04:30'))->getTimestamp();
$atFallBack2021 = $beforeFallBack2021 + 1;
assertSameValue(
	'1400/06/30 23:59:59',
	JalaliConverter::formatTimestamp($beforeFallBack2021, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'Pre-2022 DST fall-back: 1s before fall-back is 1400/06/30 23:59:59'
);
assertSameValue(
	'1400/06/30 23:00:00',
	JalaliConverter::formatTimestamp($atFallBack2021, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'Pre-2022 DST fall-back: 1s later repeats 1400/06/30 23:00:00 (+03:30)'
);

// 3d. Post-2022 (DST abolished in Iran): 1404/01/02 00:00:00 exists at +03:30 with no jump
$postDstMidnight = JalaliConverter::jalaliDateTimeToTimestamp(1404, 1, 2, 0, 0, 0, 'Asia/Tehran');
assertSameValue(
	'1404/01/02 00:00:00',
	JalaliConverter::formatTimestamp($postDstMidnight, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'Post-2022 non-DST: 1404/01/02 00:00:00 stays at 00:00:00'
);
assertSameValue(
	'2025-03-22 00:00:00',
	JalaliConverter::jalaliDateTimeToGregorianString(1404, 1, 2, 0, 0, 0, 'Asia/Tehran'),
	'Post-2022 non-DST: 1404/01/02 00:00:00 -> 2025-03-22 00:00:00'
);

// 4. Midnight boundary across UTC vs Asia/Tehran (+03:30)
// 2025-03-20 21:00:00 UTC == 2025-03-21 00:30:00 Asia/Tehran (1404/01/01 in Tehran, 1403/12/30 in UTC)
$utcBoundary = (new DateTimeImmutable('2025-03-20 21:00:00', new DateTimeZone('UTC')))->getTimestamp();
assertSameValue(
	'1403/12/30 21:00:00',
	JalaliConverter::formatTimestamp($utcBoundary, 'UTC', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'Timezone respect: 2025-03-20 21:00 UTC is 1403/12/30 in UTC'
);
assertSameValue(
	'1404/01/01 00:30:00',
	JalaliConverter::formatTimestamp($utcBoundary, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_LATIN),
	'Timezone respect: 2025-03-20 21:00 UTC is 1404/01/01 00:30 in Asia/Tehran'
);

// 5. Formats & Persian digits
$nowruz1404Ts = JalaliConverter::jalaliDateTimeToTimestamp(1404, 1, 1, 9, 5, 7, 'Asia/Tehran');
assertSameValue(
	'۱۴۰۴/۰۱/۰۱ ۰۹:۰۵:۰۷',
	JalaliConverter::formatTimestamp($nowruz1404Ts, 'Asia/Tehran', JalaliConverter::FORMAT_SLASH, JalaliConverter::DIGITS_PERSIAN),
	'Slash format with Persian digits'
);
assertSameValue(
	'1404-01-01 09:05:07',
	JalaliConverter::formatTimestamp($nowruz1404Ts, 'Asia/Tehran', JalaliConverter::FORMAT_DASH, JalaliConverter::DIGITS_LATIN),
	'Dash format with Latin digits'
);
assertSameValue(
	'۱ فروردین ۱۴۰۴ ۰۹:۰۵:۰۷',
	JalaliConverter::formatTimestamp($nowruz1404Ts, 'Asia/Tehran', JalaliConverter::FORMAT_LONG, JalaliConverter::DIGITS_PERSIAN),
	'Long Persian format with Persian digits'
);

echo sprintf(
	"PHP JalaliConverterTest: %d passed, %d failed (ext-intl: %s)\n",
	$passed,
	$failed,
	extension_loaded('intl') ? 'enabled' : 'disabled'
);

exit($failed > 0 ? 1 : 0);
