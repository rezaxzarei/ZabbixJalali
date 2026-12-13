(function (root, factory) {
	const api = factory(root && root.ZabbixJalaliCalendar ? root.ZabbixJalaliCalendar : null);
	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api;
	}
	if (root) {
		root.ZabbixJalaliPicker = api;
	}
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CalendarFromGlobal) {
	'use strict';

	// Centralized Zabbix 7.0/8.0 time selector DOM selectors (adapter layer).
	// If Zabbix 8.0 changes markup, only this map needs updating.
	const ZABBIX_SELECTORS = {
		fromInput: '#from',
		toInput: '#to',
		applyButton: '#apply',
		timeBarHosts: [
			'.time-selection-container',
			'.filter-time-bar',
			'.btn-time-out',
			'.ui-tabs-nav'
		]
	};

	function getCalendar(overrideCal) {
		const cal = overrideCal || CalendarFromGlobal || (typeof globalThis !== 'undefined' ? globalThis.ZabbixJalaliCalendar : null);
		if (!cal) {
			throw new Error('ZabbixJalaliCalendar must be loaded before ZabbixJalaliPicker.');
		}
		return cal;
	}

	function pad2(n) {
		return String(n).padStart(2, '0');
	}

	/**
	 * Computes Jalali preset ranges given a reference Unix timestamp (seconds) and IANA timezone.
	 * Pure function so it can be unit-tested in Node.js.
	 */
	function computePresetRange(presetKey, nowSec, timeZone, calOverride) {
		const cal = getCalendar(calOverride);
		const tz = cal.resolveTimezone(timeZone);
		const now = cal.timestampToJalaliParts(nowSec, tz);

		if (presetKey === 'today') {
			return {
				from: { year: now.year, month: now.month, day: now.day, hour: 0, minute: 0, second: 0 },
				to: { year: now.year, month: now.month, day: now.day, hour: now.hour, minute: now.minute, second: now.second }
			};
		}

		if (presetKey === 'yesterday') {
			const yest = cal.timestampToJalaliParts(nowSec - 86400, tz);
			return {
				from: { year: yest.year, month: yest.month, day: yest.day, hour: 0, minute: 0, second: 0 },
				to: { year: yest.year, month: yest.month, day: yest.day, hour: 23, minute: 59, second: 59 }
			};
		}

		if (presetKey === 'last7d') {
			const start = cal.timestampToJalaliParts(nowSec - 7 * 86400, tz);
			return {
				from: { year: start.year, month: start.month, day: start.day, hour: start.hour, minute: start.minute, second: start.second },
				to: { year: now.year, month: now.month, day: now.day, hour: now.hour, minute: now.minute, second: now.second }
			};
		}

		if (presetKey === 'this_month') {
			return {
				from: { year: now.year, month: now.month, day: 1, hour: 0, minute: 0, second: 0 },
				to: { year: now.year, month: now.month, day: now.day, hour: now.hour, minute: now.minute, second: now.second }
			};
		}

		if (presetKey === 'prev_month') {
			let py = now.year;
			let pm = now.month - 1;
			if (pm < 1) {
				pm = 12;
				py -= 1;
			}
			const lastDay = cal.jalaliMonthLength(py, pm);
			return {
				from: { year: py, month: pm, day: 1, hour: 0, minute: 0, second: 0 },
				to: { year: py, month: pm, day: lastDay, hour: 23, minute: 59, second: 59 }
			};
		}

		throw new Error(`Unknown preset: ${presetKey}`);
	}

	/**
	 * Converts a Jalali {from, to} range into Gregorian `YYYY-MM-DD HH:mm:ss` strings
	 * for Zabbix's `#from` and `#to` inputs, validating that from <= to.
	 */
	function buildGregorianRange(fromParts, toParts, timeZone, calOverride) {
		const cal = getCalendar(calOverride);
		const tz = cal.resolveTimezone(timeZone);

		const fromTs = cal.jalaliDateTimeToTimestamp(
			fromParts.year, fromParts.month, fromParts.day,
			fromParts.hour, fromParts.minute, fromParts.second,
			tz
		);
		const toTs = cal.jalaliDateTimeToTimestamp(
			toParts.year, toParts.month, toParts.day,
			toParts.hour, toParts.minute, toParts.second,
			tz
		);

		if (fromTs > toTs) {
			return { error: 'تاریخ شروع نمی‌تواند بعد از تاریخ پایان باشد.' };
		}

		return {
			fromTs,
			toTs,
			fromGregorian: cal.jalaliDateTimeToGregorianString(
				fromParts.year, fromParts.month, fromParts.day,
				fromParts.hour, fromParts.minute, fromParts.second,
				tz
			),
			toGregorian: cal.jalaliDateTimeToGregorianString(
				toParts.year, toParts.month, toParts.day,
				toParts.hour, toParts.minute, toParts.second,
				tz
			)
		};
	}

	/**
	 * Computes the weekday index in Persian week order (0 = Saturday .. 6 = Friday)
	 * for the 1st day of a Jalali month.
	 */
	function firstWeekdayOfJalaliMonth(jy, jm, timeZone, calOverride) {
		const cal = getCalendar(calOverride);
		const ts = cal.jalaliDateTimeToTimestamp(jy, jm, 1, 12, 0, 0, timeZone);
		const parts = cal.timestampToJalaliParts(ts, timeZone);
		// JS/PHP weekday: 0=Sun..6=Sat -> Persian: Sat=0, Sun=1..Fri=6
		return (parts.weekday + 1) % 7;
	}

	/**
	 * Applies Gregorian `from` and `to` strings to Zabbix's native time selector.
	 */
	function applyToZabbixTimeSelector(fromGregorian, toGregorian) {
		const fromEl = document.querySelector(ZABBIX_SELECTORS.fromInput);
		const toEl = document.querySelector(ZABBIX_SELECTORS.toInput);

		if (!fromEl || !toEl) {
			return false;
		}

		fromEl.value = fromGregorian;
		toEl.value = toGregorian;
		fromEl.dispatchEvent(new Event('input', { bubbles: true }));
		fromEl.dispatchEvent(new Event('change', { bubbles: true }));
		toEl.dispatchEvent(new Event('input', { bubbles: true }));
		toEl.dispatchEvent(new Event('change', { bubbles: true }));

		const applyBtn = document.querySelector(ZABBIX_SELECTORS.applyButton);
		if (applyBtn && typeof applyBtn.click === 'function') {
			applyBtn.click();
			return true;
		}

		// Fallback: publish Zabbix's internal gtlc.js event if jQuery pub/sub is present.
		if (typeof window !== 'undefined' && window.jQuery && typeof window.jQuery.publish === 'function') {
			window.jQuery.publish('timeselector.rangechange', {
				from: fromGregorian,
				to: toGregorian
			});
			return true;
		}

		return false;
	}

	/**
	 * Mounts the Jalali Date/Time Range Picker trigger button next to Zabbix's time selector.
	 */
	function mount(config) {
		if (typeof document === 'undefined' || !config || !config.enabled || !config.show_picker) {
			return null;
		}

		const fromEl = document.querySelector(ZABBIX_SELECTORS.fromInput);
		const toEl = document.querySelector(ZABBIX_SELECTORS.toInput);
		if (!fromEl || !toEl) {
			return null; // Current page does not have a Zabbix time selector.
		}

		if (document.getElementById('jalali-picker-trigger')) {
			return null; // Already mounted.
		}

		const cal = getCalendar();
		const tz = cal.resolveTimezone(config.timezone);
		const digits = config.digits || cal.DIGITS_PERSIAN;
		const dateFormat = config.date_format || cal.FORMAT_SLASH;

		// Choose host container next to Zabbix's time selector controls
		let host = null;
		for (const sel of ZABBIX_SELECTORS.timeBarHosts) {
			const candidate = document.querySelector(sel);
			if (candidate) {
				host = candidate;
				break;
			}
		}
		if (!host) {
			host = fromEl.parentElement;
		}
		if (!host) {
			return null;
		}

		const triggerBtn = document.createElement('button');
		triggerBtn.type = 'button';
		triggerBtn.id = 'jalali-picker-trigger';
		triggerBtn.className = 'btn-alt jalali-picker-trigger';
		triggerBtn.textContent = 'بازه شمسی';
		triggerBtn.title = 'انتخاب بازه زمانی با تقویم هجری شمسی';
		host.appendChild(triggerBtn);

		let popover = null;
		let activeSide = 'from'; // 'from' | 'to'
		let state = null;

		function readInitialState() {
			const nowSec = Math.floor(Date.now() / 1000);
			const parsedFrom = cal.parseGregorianDateTime(fromEl.value, tz);
			const parsedTo = cal.parseGregorianDateTime(toEl.value, tz);

			const fromParts = cal.timestampToJalaliParts(
				parsedFrom ? parsedFrom.timestamp : nowSec - 3600,
				tz
			);
			const toParts = cal.timestampToJalaliParts(
				parsedTo ? parsedTo.timestamp : nowSec,
				tz
			);

			return {
				from: {
					year: fromParts.year,
					month: fromParts.month,
					day: fromParts.day,
					hour: fromParts.hour,
					minute: fromParts.minute,
					second: fromParts.second
				},
				to: {
					year: toParts.year,
					month: toParts.month,
					day: toParts.day,
					hour: toParts.hour,
					minute: toParts.minute,
					second: toParts.second
				},
				viewYear: fromParts.year,
				viewMonth: fromParts.month,
				error: ''
			};
		}

		function formatPartSummary(p) {
			const ts = cal.jalaliDateTimeToTimestamp(p.year, p.month, p.day, p.hour, p.minute, p.second, tz);
			return cal.formatTimestamp(ts, { timeZone: tz, dateFormat, digits, includeTime: true, includeSeconds: true });
		}

		function closePopover() {
			if (popover && popover.parentNode) {
				popover.parentNode.removeChild(popover);
			}
			popover = null;
			document.removeEventListener('keydown', onKeyDown);
			document.removeEventListener('mousedown', onOutsideClick);
		}

		function onKeyDown(e) {
			if (e.key === 'Escape') {
				closePopover();
			}
		}

		function onOutsideClick(e) {
			if (popover && !popover.contains(e.target) && e.target !== triggerBtn) {
				closePopover();
			}
		}

		function renderPopover() {
			if (!popover) {
				popover = document.createElement('div');
				popover.id = 'jalali-picker-popover';
				popover.className = 'jalali-ui jalali-picker-popover';
				popover.setAttribute('dir', 'rtl');
				popover.setAttribute('lang', 'fa');
				popover.setAttribute('role', 'dialog');
				popover.setAttribute('aria-label', 'انتخابگر بازه زمانی شمسی');
				document.body.appendChild(popover);

				const rect = triggerBtn.getBoundingClientRect();
				const top = Math.min(window.scrollY + rect.bottom + 6, window.scrollY + window.innerHeight - 420);
				const left = Math.max(12, Math.min(window.scrollX + rect.left, window.scrollX + window.innerWidth - 370));
				popover.style.top = `${Math.max(12, top)}px`;
				popover.style.left = `${left}px`;

				document.addEventListener('keydown', onKeyDown);
				document.addEventListener('mousedown', onOutsideClick);
			}

			// Clear children safely
			while (popover.firstChild) {
				popover.removeChild(popover.firstChild);
			}

			// Header
			const header = document.createElement('div');
			header.className = 'jalali-picker-header';
			const title = document.createElement('strong');
			title.textContent = 'انتخابگر بازه زمانی شمسی';
			const closeBtn = document.createElement('button');
			closeBtn.type = 'button';
			closeBtn.className = 'jalali-picker-close';
			closeBtn.textContent = '×';
			closeBtn.title = 'بستن';
			closeBtn.addEventListener('click', closePopover);
			header.appendChild(title);
			header.appendChild(closeBtn);
			popover.appendChild(header);

			// Presets bar
			const presetsBar = document.createElement('div');
			presetsBar.className = 'jalali-picker-presets';
			const presets = [
				['today', 'امروز'],
				['yesterday', 'دیروز'],
				['last7d', '۷ روز گذشته'],
				['this_month', 'این ماه'],
				['prev_month', 'ماه گذشته']
			];
			for (const [key, label] of presets) {
				const btn = document.createElement('button');
				btn.type = 'button';
				btn.className = 'jalali-picker-preset-btn';
				btn.textContent = label;
				btn.addEventListener('click', () => {
					const range = computePresetRange(key, Math.floor(Date.now() / 1000), tz, cal);
					state.from = range.from;
					state.to = range.to;
					state.viewYear = state[activeSide].year;
					state.viewMonth = state[activeSide].month;
					state.error = '';
					renderPopover();
				});
				presetsBar.appendChild(btn);
			}
			popover.appendChild(presetsBar);

			// From / To tabs
			const tabs = document.createElement('div');
			tabs.className = 'jalali-picker-tabs';
			for (const [side, label] of [['from', 'از (شروع)'], ['to', 'تا (پایان)']]) {
				const tabBtn = document.createElement('button');
				tabBtn.type = 'button';
				tabBtn.className = 'jalali-picker-tab' + (activeSide === side ? ' is-active' : '');
				const labelSpan = document.createElement('span');
				labelSpan.textContent = label;
				const valSpan = document.createElement('small');
				valSpan.textContent = formatPartSummary(state[side]);
				tabBtn.appendChild(labelSpan);
				tabBtn.appendChild(valSpan);
				tabBtn.addEventListener('click', () => {
					activeSide = side;
					state.viewYear = state[side].year;
					state.viewMonth = state[side].month;
					renderPopover();
				});
				tabs.appendChild(tabBtn);
			}
			popover.appendChild(tabs);

			// Month/Year navigation
			const nav = document.createElement('div');
			nav.className = 'jalali-picker-nav';

			const prevBtn = document.createElement('button');
			prevBtn.type = 'button';
			prevBtn.className = 'jalali-picker-nav-btn';
			prevBtn.textContent = '‹';
			prevBtn.title = 'ماه قبل';
			prevBtn.addEventListener('click', () => {
				if (state.viewMonth === 1) {
					state.viewMonth = 12;
					state.viewYear -= 1;
				}
				else {
					state.viewMonth -= 1;
				}
				renderPopover();
			});

			const monthSelect = document.createElement('select');
			monthSelect.className = 'jalali-picker-select';
			for (let m = 1; m <= 12; m += 1) {
				const opt = document.createElement('option');
				opt.value = String(m);
				opt.textContent = cal.MONTH_NAMES[m];
				if (m === state.viewMonth) {
					opt.selected = true;
				}
				monthSelect.appendChild(opt);
			}
			monthSelect.addEventListener('change', () => {
				state.viewMonth = Number(monthSelect.value);
				renderPopover();
			});

			const yearInput = document.createElement('input');
			yearInput.type = 'number';
			yearInput.className = 'jalali-picker-year';
			yearInput.min = '1350';
			yearInput.max = '1500';
			yearInput.value = String(state.viewYear);
			yearInput.addEventListener('change', () => {
				const y = Number(yearInput.value);
				if (Number.isInteger(y) && y >= 1300 && y <= 1600) {
					state.viewYear = y;
					renderPopover();
				}
			});

			const nextBtn = document.createElement('button');
			nextBtn.type = 'button';
			nextBtn.className = 'jalali-picker-nav-btn';
			nextBtn.textContent = '›';
			nextBtn.title = 'ماه بعد';
			nextBtn.addEventListener('click', () => {
				if (state.viewMonth === 12) {
					state.viewMonth = 1;
					state.viewYear += 1;
				}
				else {
					state.viewMonth += 1;
				}
				renderPopover();
			});

			nav.appendChild(prevBtn);
			nav.appendChild(monthSelect);
			nav.appendChild(yearInput);
			nav.appendChild(nextBtn);
			popover.appendChild(nav);

			// Calendar grid
			const grid = document.createElement('div');
			grid.className = 'jalali-picker-grid';

			for (const wd of cal.WEEKDAY_SHORT) {
				const hd = document.createElement('div');
				hd.className = 'jalali-picker-weekday';
				hd.textContent = wd;
				grid.appendChild(hd);
			}

			const firstWd = firstWeekdayOfJalaliMonth(state.viewYear, state.viewMonth, tz, cal);
			for (let i = 0; i < firstWd; i += 1) {
				const empty = document.createElement('div');
				empty.className = 'jalali-picker-day is-empty';
				grid.appendChild(empty);
			}

			const today = cal.timestampToJalaliParts(Math.floor(Date.now() / 1000), tz);
			const daysInMonth = cal.jalaliMonthLength(state.viewYear, state.viewMonth);
			const selected = state[activeSide];

			for (let d = 1; d <= daysInMonth; d += 1) {
				const dayBtn = document.createElement('button');
				dayBtn.type = 'button';
				dayBtn.className = 'jalali-picker-day';
				dayBtn.textContent = cal.applyDigits(String(d), digits);

				if (today.year === state.viewYear && today.month === state.viewMonth && today.day === d) {
					dayBtn.classList.add('is-today');
				}
				if (selected.year === state.viewYear && selected.month === state.viewMonth && selected.day === d) {
					dayBtn.classList.add('is-selected');
				}

				dayBtn.addEventListener('click', () => {
					state[activeSide].year = state.viewYear;
					state[activeSide].month = state.viewMonth;
					state[activeSide].day = d;
					state.error = '';
					renderPopover();
				});
				grid.appendChild(dayBtn);
			}
			popover.appendChild(grid);

			// Time inputs (HH:mm:ss)
			const timeRow = document.createElement('div');
			timeRow.className = 'jalali-picker-time';
			const timeLabel = document.createElement('span');
			timeLabel.textContent = activeSide === 'from' ? 'ساعت شروع:' : 'ساعت پایان:';
			timeRow.appendChild(timeLabel);

			const timeFields = document.createElement('div');
			timeFields.className = 'jalali-picker-time-inputs';
			timeFields.setAttribute('dir', 'ltr');

			const makeNumInput = (field, max) => {
				const inp = document.createElement('input');
				inp.type = 'number';
				inp.min = '0';
				inp.max = String(max);
				inp.value = pad2(state[activeSide][field]);
				inp.addEventListener('change', () => {
					const val = Math.max(0, Math.min(max, Number(inp.value) || 0));
					state[activeSide][field] = val;
					inp.value = pad2(val);
					state.error = '';
					renderPopover();
				});
				return inp;
			};

			timeFields.appendChild(makeNumInput('hour', 23));
			timeFields.appendChild(document.createTextNode(':'));
			timeFields.appendChild(makeNumInput('minute', 59));
			timeFields.appendChild(document.createTextNode(':'));
			timeFields.appendChild(makeNumInput('second', 59));
			timeRow.appendChild(timeFields);
			popover.appendChild(timeRow);

			// Gregorian equivalent preview
			const preview = buildGregorianRange(state.from, state.to, tz, cal);
			const gregBox = document.createElement('div');
			gregBox.className = 'jalali-picker-greg';
			if (preview.error) {
				gregBox.classList.add('is-error');
				gregBox.textContent = preview.error;
			}
			else {
				const lbl = document.createElement('span');
				lbl.textContent = 'معادل میلادی ارسالی به Zabbix: ';
				const code = document.createElement('code');
				code.setAttribute('dir', 'ltr');
				code.textContent = `${preview.fromGregorian}  →  ${preview.toGregorian}`;
				gregBox.appendChild(lbl);
				gregBox.appendChild(code);
			}
			popover.appendChild(gregBox);

			if (state.error) {
				const errDiv = document.createElement('div');
				errDiv.className = 'jalali-picker-error';
				errDiv.textContent = state.error;
				popover.appendChild(errDiv);
			}

			// Footer actions
			const footer = document.createElement('div');
			footer.className = 'jalali-picker-footer';

			const applyBtn = document.createElement('button');
			applyBtn.type = 'button';
			applyBtn.className = 'jalali-picker-apply';
			applyBtn.textContent = 'اعمال بازه';
			applyBtn.disabled = Boolean(preview.error);
			applyBtn.addEventListener('click', () => {
				const result = buildGregorianRange(state.from, state.to, tz, cal);
				if (result.error) {
					state.error = result.error;
					renderPopover();
					return;
				}
				const ok = applyToZabbixTimeSelector(result.fromGregorian, result.toGregorian);
				if (!ok) {
					state.error = 'انتخابگر زمان Zabbix در این صفحه یافت نشد.';
					renderPopover();
					return;
				}
				closePopover();
			});

			const cancelBtn = document.createElement('button');
			cancelBtn.type = 'button';
			cancelBtn.className = 'btn-alt jalali-picker-cancel';
			cancelBtn.textContent = 'انصراف';
			cancelBtn.addEventListener('click', closePopover);

			footer.appendChild(applyBtn);
			footer.appendChild(cancelBtn);
			popover.appendChild(footer);
		}

		triggerBtn.addEventListener('click', () => {
			if (popover) {
				closePopover();
				return;
			}
			state = readInitialState();
			activeSide = 'from';
			renderPopover();
		});

		return { close: closePopover, trigger: triggerBtn };
	}

	return {
		ZABBIX_SELECTORS,
		computePresetRange,
		buildGregorianRange,
		firstWeekdayOfJalaliMonth,
		applyToZabbixTimeSelector,
		mount
	};
});
