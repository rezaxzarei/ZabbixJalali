(function () {
	'use strict';

	const LEGACY_CACHE_KEY = 'zabbix_jalali_config_v1';

	function clearLegacyCache() {
		try {
			window.sessionStorage.removeItem(LEGACY_CACHE_KEY);
		}
		catch (_err) {
			// Ignore storage errors in restricted contexts.
		}
	}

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

	async function loadConfig() {
		try {
			const resp = await fetch('zabbix.php?action=jalali.config.get', {
				method: 'GET',
				credentials: 'same-origin',
				cache: 'no-store',
				headers: { 'Accept': 'application/json' }
			});
			if (!resp.ok) {
				return null;
			}
			const data = await resp.json();
			if (!data || typeof data.enabled !== 'boolean') {
				return null;
			}
			return data;
		}
		catch (_err) {
			return null;
		}
	}

	async function init() {
		clearLegacyCache();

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
