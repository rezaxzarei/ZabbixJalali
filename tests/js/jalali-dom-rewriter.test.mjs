import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Jalali = require('../../modules/jalali_dates/assets/js/jalali-calendar.js');
const Rewriter = require('../../modules/jalali_dates/assets/js/jalali-dom-rewriter.js');

test('converts Zabbix Gregorian timestamps in Problems/Latest data text', () => {
	const cfg = { timezone: 'Asia/Tehran', date_format: 'YYYY/MM/DD', digits: 'fa' };
	const res = Rewriter.convertTextWithGregorianDates('2025-03-21 09:05:07', cfg, Jalali);
	assert.equal(res.changed, true);
	assert.equal(res.text, '۱۴۰۴/۰۱/۰۱ ۰۹:۰۵:۰۷');
});

test('converts leap-year Esfand 30 date-only and HH:mm strings', () => {
	const cfg = { timezone: 'Asia/Tehran', date_format: 'YYYY-MM-DD', digits: 'latn' };

	const d1 = Rewriter.convertTextWithGregorianDates('2021-03-20', cfg, Jalali);
	assert.equal(d1.text, '1399-12-30');

	const d2 = Rewriter.convertTextWithGregorianDates('Event at 2025-03-20 23:59', cfg, Jalali);
	assert.equal(d2.text, 'Event at 1403-12-30 23:59');
});

test('ignores invalid Gregorian dates and non-date hyphenated text', () => {
	const cfg = { timezone: 'Asia/Tehran', date_format: 'YYYY/MM/DD', digits: 'latn' };

	const invalidDate = Rewriter.convertTextWithGregorianDates('2025-02-31 10:00:00', cfg, Jalali);
	assert.equal(invalidDate.changed, false);
	assert.equal(invalidDate.text, '2025-02-31 10:00:00');

	const hostName = Rewriter.convertTextWithGregorianDates('web-server-01', cfg, Jalali);
	assert.equal(hostName.changed, false);
	assert.equal(hostName.text, 'web-server-01');
});
