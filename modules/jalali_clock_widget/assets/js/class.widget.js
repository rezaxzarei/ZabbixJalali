class WidgetJalaliClock extends CWidget {

	static MONTH_NAMES = [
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

	static WEEKDAY_NAMES = {
		Sun: 'یکشنبه',
		Mon: 'دوشنبه',
		Tue: 'سه‌شنبه',
		Wed: 'چهارشنبه',
		Thu: 'پنج‌شنبه',
		Fri: 'جمعه',
		Sat: 'شنبه'
	};

	static PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

	onInitialize() {
		super.onInitialize();
		this._timer = null;
		this._config = null;
		this._clockDriftMs = 0;
	}

	onActivate() {
		super.onActivate();
		this._startClock();
	}

	onDeactivate() {
		super.onDeactivate();
		this._stopClock();
	}

	onDestroy() {
		super.onDestroy();
		this._stopClock();
	}

	processUpdateResponse(response) {
		super.processUpdateResponse(response);
		this._readConfigFromDom();
		this._renderTick();
		this._startClock();
	}

	_readConfigFromDom() {
		const root = this._body ? this._body.querySelector('.jalali-widget') : null;
		if (!root) {
			this._config = null;
			return;
		}
		const raw = root.getAttribute('data-jalali-widget-config');
		if (!raw) {
			this._config = null;
			return;
		}
		try {
			this._config = JSON.parse(raw);
			if (this._config && typeof this._config.server_ts === 'number') {
				this._clockDriftMs = (this._config.server_ts * 1000) - Date.now();
			}
		}
		catch (_err) {
			this._config = null;
		}
	}

	_startClock() {
		this._stopClock();
		this._readConfigFromDom();
		if (!this._config) {
			return;
		}
		this._renderTick();
		this._timer = window.setInterval(() => this._renderTick(), 1000);
	}

	_stopClock() {
		if (this._timer !== null) {
			window.clearInterval(this._timer);
			this._timer = null;
		}
	}

	_applyDigits(str, digits) {
		if (digits !== 'fa') {
			return String(str);
		}
		return String(str).replace(/[0-9]/g, (d) => WidgetJalaliClock.PERSIAN_DIGITS[d.charCodeAt(0) - 48]);
	}

	_renderTick() {
		if (!this._config || !this._body) {
			return;
		}
		const root = this._body.querySelector('.jalali-widget');
		if (!root) {
			return;
		}

		const now = new Date(Date.now() + this._clockDriftMs);
		const tz = this._config.timezone || 'Asia/Tehran';
		const digits = this._config.digits || 'fa';
		const dateFormat = this._config.date_format || 'YYYY/MM/DD';

		let persianParts = {};
		let gregParts = {};

		try {
			const pFmt = new Intl.DateTimeFormat('en-US-u-ca-persian', {
				timeZone: tz,
				year: 'numeric',
				month: 'numeric',
				day: 'numeric'
			});
			for (const p of pFmt.formatToParts(now)) {
				if (p.type !== 'literal') {
					persianParts[p.type] = p.value;
				}
			}

			const gFmt = new Intl.DateTimeFormat('en-US', {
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
			for (const p of gFmt.formatToParts(now)) {
				if (p.type !== 'literal') {
					gregParts[p.type] = p.value;
				}
			}
		}
		catch (_err) {
			return;
		}

		const jy = Number(persianParts.year);
		const jm = Number(persianParts.month);
		const jd = Number(persianParts.day);
		const pad2 = (n) => String(n).padStart(2, '0');
		const pad4 = (n) => String(n).padStart(4, '0');

		let dateStr;
		if (dateFormat === 'YYYY-MM-DD') {
			dateStr = `${pad4(jy)}-${pad2(jm)}-${pad2(jd)}`;
		}
		else if (dateFormat === 'D MMMM YYYY') {
			dateStr = `${jd} ${WidgetJalaliClock.MONTH_NAMES[jm] || ''} ${pad4(jy)}`;
		}
		else {
			dateStr = `${pad4(jy)}/${pad2(jm)}/${pad2(jd)}`;
		}

		const hh = gregParts.hour === '24' ? '00' : gregParts.hour;
		const timeStr = this._config.show_seconds
			? `${hh}:${gregParts.minute}:${gregParts.second}`
			: `${hh}:${gregParts.minute}`;

		const dateEl = root.querySelector('.jalali-widget-date');
		if (dateEl) {
			dateEl.textContent = this._applyDigits(dateStr, digits);
		}

		const timeEl = root.querySelector('.jalali-widget-time');
		if (timeEl) {
			timeEl.textContent = this._applyDigits(timeStr, digits);
		}

		const wdEl = root.querySelector('.jalali-widget-weekday');
		if (wdEl) {
			wdEl.textContent = WidgetJalaliClock.WEEKDAY_NAMES[gregParts.weekday] || '';
		}

		const gregEl = root.querySelector('.jalali-widget-gregorian');
		if (gregEl) {
			gregEl.textContent = `${gregParts.year}-${gregParts.month}-${gregParts.day}`;
		}
	}
}
