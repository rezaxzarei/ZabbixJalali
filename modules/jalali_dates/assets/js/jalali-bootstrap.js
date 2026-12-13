(function () {
	'use strict';

	const CACHE_KEY = 'zabbix_jalali_config_v1';
	const CACHE_TTL_MS = 60 * 1000;

	function isExcludedPage() {
		if (!document.body) {
			return true;
		}
		if (document.body.classList.contains('login')) {
			return true;
		}
		// Skip Zabbix setup wizard or unauthenticated endpoints
		if (window.location.pathname.endsWith('/setup.php')) {
			return true;
		}
		return false;
	}

	function readCachedConfig() {
		try {
			if (window.location.search.indexOf('jalali_saved=1') !== -1) {
				window.sessionStorage.removeItem(CACHE_KEY);
				return null;
			}
			const raw = window.sessionStorage.getItem(CACHE_KEY);
			if (!raw) {
				return null;
			}
			const parsed = JSON.parse(raw);
			if (!parsed || typeof parsed.ts !== 'number' || (Date.now() - parsed.ts) > CACHE_TTL_MS) {
				return null;
			}
			return parsed.config || null;
		}
		catch (_err) {
			return null;
		}
	}

	function writeCachedConfig(config) {
		try {
			window.sessionStorage.setItem(CACHE_KEY, JSON.stringify({
				ts: Date.now(),
				config
			}));
		}
		catch (_err) {
			// Ignore storage quota / private mode errors.
		}
	}

	async function loadConfig() {
		const cached = readCachedConfig();
		if (cached) {
			return cached;
		}

		try {
			const resp = await fetch('zabbix.php?action=jalali.config.get', {
				method: 'GET',
				credentials: 'same-origin',
				headers: { 'Accept': 'application/json' }
			});
			if (!resp.ok) {
				return null;
			}
			const data = await resp.json();
			if (!data || typeof data.enabled !== 'boolean') {
				return null;
			}
			writeCachedConfig(data);
			return data;
		}
		catch (_err) {
			return null;
		}
	}

	async function init() {
		if (isExcludedPage()) {
			return;
		}

		const config = await loadConfig();
		if (!config || !config.enabled) {
			return;
		}

		window.ZabbixJalaliConfig = config;

		if (window.ZabbixJalaliPicker && config.show_picker) {
			window.ZabbixJalaliPicker.mount(config);
		}

		let rewriterHandle = null;
		if (window.ZabbixJalaliDomRewriter && (config.rewrite_dom || config.rewrite_svg)) {
			rewriterHandle = window.ZabbixJalaliDomRewriter.start(config);
		}

		// Re-scan after Zabbix time selector updates (e.g. dashboard/problems AJAX reload)
		if (rewriterHandle && window.jQuery && typeof window.jQuery.subscribe === 'function') {
			window.jQuery.subscribe('timeselector.rangeupdate', () => {
				window.setTimeout(() => rewriterHandle.rescan(), 150);
			});
		}
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init, { once: true });
	}
	else {
		init();
	}
})();
