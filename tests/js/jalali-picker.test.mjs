import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Jalali = require('../../modules/jalali_dates/assets/js/jalali-calendar.js');
const Picker = require('../../modules/jalali_dates/assets/js/jalali-picker.js');

test('prev_month preset from 1404/01/01 spans leap Esfand 1403/12/01..1403/12/30', () => {
	// 1404/01/01 10:00:00 Asia/Tehran == 2025-03-21 10:00:00 +03:30
	const nowSec = Jalali.jalaliDateTimeToTimestamp(1404, 1, 1, 10, 0, 0, 'Asia/Tehran');
	const range = Picker.computePresetRange('prev_month', nowSec, 'Asia/Tehran', Jalali);
	const greg = Picker.buildGregorianRange(range.from, range.to, 'Asia/Tehran', Jalali);

	assert.equal(range.from.year, 1403);
	assert.equal(range.from.month, 12);
	assert.equal(range.from.day, 1);
	assert.equal(range.to.year, 1403);
	assert.equal(range.to.month, 12);
	assert.equal(range.to.day, 30);
	assert.equal(greg.fromGregorian, '2025-02-19 00:00:00');
	assert.equal(greg.toGregorian, '2025-03-20 23:59:59');
});

test('buildGregorianRange rejects inverted ranges (from > to)', () => {
	const result = Picker.buildGregorianRange(
		{ year: 1404, month: 1, day: 2, hour: 0, minute: 0, second: 0 },
		{ year: 1404, month: 1, day: 1, hour: 23, minute: 59, second: 59 },
		'Asia/Tehran',
		Jalali
	);
	assert.ok(result.error);
});

test('buildGregorianRange handles pre-2022 Asia/Tehran DST spring-forward midnight cleanly', () => {
	const result = Picker.buildGregorianRange(
		{ year: 1400, month: 1, day: 2, hour: 0, minute: 0, second: 0 },
		{ year: 1400, month: 1, day: 2, hour: 23, minute: 59, second: 59 },
		'Asia/Tehran',
		Jalali
	);
	assert.equal(result.fromGregorian, '2021-03-22 01:00:00');
	assert.equal(result.toGregorian, '2021-03-22 23:59:59');
});
