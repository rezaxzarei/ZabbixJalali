(function (root, factory) {
	const api = factory(root && root.ZabbixJalaliCalendar ? root.ZabbixJalaliCalendar : null);
	if (typeof module !== 'undefined' && module.exports) {
		module.exports = api;
	}
	if (root) {
		root.ZabbixJalaliDomRewriter = api;
	}
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CalendarFromGlobal) {
	'use strict';

	// Centralized Zabbix 7.0/8.0 container selectors for display-only DOM rewriting.
	const PAGE_ROOT_SELECTORS = [
		'main',
		'.wrapper',
		'.list-table',
		'.dashboard-grid',
		'.overlay-dialogue',
		'.svg-graph-hintbox'
	];

	const MAX_NODES_PER_PASS = 2500;
	const MAX_PENDING_MUTATIONS = 250;

	const SKIP_TAGS = new Set([
		'INPUT',
		'TEXTAREA',
		'SELECT',
		'OPTION',
		'SCRIPT',
		'STYLE',
		'NOSCRIPT',
		'CODE',
		'PRE',
		'IFRAME'
	]);

	// Matches YYYY-MM-DD with optional HH:mm or HH:mm:ss (bounded so IPs/versions/IDs don't match).
	const GREGORIAN_DATETIME_RE = /\b((?:19|20)\d{2})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(?:\s+([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?)?\b/g;

	function getCalendar(overrideCal) {
		const cal = overrideCal || CalendarFromGlobal || (typeof globalThis !== 'undefined' ? globalThis.ZabbixJalaliCalendar : null);
		if (!cal) {
			throw new Error('ZabbixJalaliCalendar must be loaded before ZabbixJalaliDomRewriter.');
		}
		return cal;
	}

	/**
	 * Replaces Gregorian date/time occurrences in a plain text string with Jalali equivalents.
	 * Pure function (unit-tested in Node.js).
	 */
	function convertTextWithGregorianDates(text, config, calOverride) {
		if (typeof text !== 'string' || text.indexOf('-') === -1) {
			return { changed: false, text };
		}

		const cal = getCalendar(calOverride);
		const tz = cal.resolveTimezone(config && config.timezone);
		const dateFormat = (config && config.date_format) || cal.FORMAT_SLASH;
		const digits = (config && config.digits) || cal.DIGITS_PERSIAN;

		let changed = false;
		const replaced = text.replace(GREGORIAN_DATETIME_RE, (match, y, m, d, hh, mm, ss) => {
			const gy = Number(y);
			const gm = Number(m);
			const gd = Number(d);
			const hasTime = hh !== undefined;
			const hasSeconds = ss !== undefined;

			// Validate calendar date (reject e.g. 2025-02-31)
			const probe = new Date(Date.UTC(gy, gm - 1, gd));
			if (
				probe.getUTCFullYear() !== gy ||
				probe.getUTCMonth() !== gm - 1 ||
				probe.getUTCDate() !== gd
			) {
				return match;
			}

			const ts = cal.zonedGregorianToTimestamp(
				gy,
				gm,
				gd,
				hasTime ? Number(hh) : 12,
				hasTime ? Number(mm) : 0,
				hasSeconds ? Number(ss) : 0,
				tz
			);

			changed = true;
			return cal.formatTimestamp(ts, {
				timeZone: tz,
				dateFormat,
				digits,
				includeTime: hasTime,
				includeSeconds: hasSeconds
			});
		});

		return { changed, text: replaced };
	}

	function shouldSkipElement(el, allowSvg) {
		if (!el || el.nodeType !== 1) {
			return true;
		}
		const tag = el.tagName ? el.tagName.toUpperCase() : '';
		if (SKIP_TAGS.has(tag)) {
			return true;
		}
		if (el.isContentEditable) {
			return true;
		}
		if (
			el.classList && (
				el.classList.contains('jalali-ui') ||
				el.classList.contains('jalali-widget') ||
				el.classList.contains('jalali-picker-popover') ||
				el.classList.contains('time-selection-container')
			)
		) {
			return true;
		}
		if (!allowSvg && el.namespaceURI === 'http://www.w3.org/2000/svg') {
			return true;
		}
		return false;
	}

	function isInsideSkippedAncestor(node, allowSvg) {
		let cur = node.nodeType === 1 ? node : node.parentElement;
		while (cur && cur.nodeType === 1) {
			if (shouldSkipElement(cur, allowSvg)) {
				return true;
			}
			cur = cur.parentElement;
		}
		return false;
	}

	/**
	 * Walks text nodes under `rootNode` and rewrites Gregorian dates in place.
	 */
	function rewriteSubtree(rootNode, config) {
		if (!rootNode || typeof document === 'undefined') {
			return 0;
		}

		const allowDom = Boolean(config.rewrite_dom);
		const allowSvg = Boolean(config.rewrite_svg);
		if (!allowDom && !allowSvg) {
			return 0;
		}

		const walker = document.createTreeWalker(
			rootNode,
			NodeFilter.SHOW_TEXT,
			{
				acceptNode(textNode) {
					const val = textNode.nodeValue;
					if (!val || val.length < 10 || val.indexOf('-') === -1) {
						return NodeFilter.FILTER_REJECT;
					}
					const parent = textNode.parentElement;
					if (!parent) {
						return NodeFilter.FILTER_REJECT;
					}
					const isSvg = parent.namespaceURI === 'http://www.w3.org/2000/svg';
					if (isSvg && !allowSvg) {
						return NodeFilter.FILTER_REJECT;
					}
					if (!isSvg && !allowDom) {
						return NodeFilter.FILTER_REJECT;
					}
					if (isInsideSkippedAncestor(parent, allowSvg)) {
						return NodeFilter.FILTER_REJECT;
					}
					return NodeFilter.FILTER_ACCEPT;
				}
			}
		);

		const textNodes = [];
		let current;
		while ((current = walker.nextNode()) && textNodes.length < MAX_NODES_PER_PASS) {
			textNodes.push(current);
		}

		let convertedCount = 0;
		for (const node of textNodes) {
			const parent = node.parentElement;
			if (!parent) {
				continue;
			}
			const original = node.nodeValue;
			const res = convertTextWithGregorianDates(original, config);
			if (!res.changed || res.text === original) {
				continue;
			}

			node.nodeValue = res.text;
			convertedCount += 1;

			if (parent.namespaceURI !== 'http://www.w3.org/2000/svg') {
				if (!parent.getAttribute('data-jalali-orig')) {
					parent.setAttribute('data-jalali-orig', original.trim());
				}
				if (!parent.getAttribute('title')) {
					parent.setAttribute('title', `Gregorian: ${original.trim()}`);
				}
				parent.classList.add('jalali-date-converted');
			}
		}

		return convertedCount;
	}

	/**
	 * Starts the scoped, debounced MutationObserver for Zabbix pages.
	 */
	function start(config) {
		if (typeof document === 'undefined' || !config || !config.enabled) {
			return null;
		}
		if (!config.rewrite_dom && !config.rewrite_svg) {
			return null;
		}

		const scanNow = (target) => {
			if (target) {
				rewriteSubtree(target, config);
				return;
			}
			for (const sel of PAGE_ROOT_SELECTORS) {
				const nodes = document.querySelectorAll(sel);
				for (const el of nodes) {
					rewriteSubtree(el, config);
				}
			}
		};

		// Initial pass
		scanNow();

		// Debounced MutationObserver for AJAX refreshes (Problems, Latest data, SVG tooltips, popups)
		const pending = new Set();
		let timer = null;

		const flush = () => {
			timer = null;
			const batch = Array.from(pending);
			pending.clear();
			for (const node of batch) {
				if (node && document.contains(node)) {
					rewriteSubtree(node, config);
				}
			}
		};

		const observer = new MutationObserver((mutations) => {
			for (const m of mutations) {
				if (pending.size >= MAX_PENDING_MUTATIONS) {
					break;
				}
				if (m.type === 'childList') {
					for (const added of m.addedNodes) {
						if (added.nodeType === 1) {
							pending.add(added);
						}
						else if (added.nodeType === 3 && added.parentElement) {
							pending.add(added.parentElement);
						}
					}
				}
				else if (m.type === 'characterData' && m.target && m.target.parentElement) {
					pending.add(m.target.parentElement);
				}
			}

			if (pending.size > 0 && timer === null) {
				timer = window.setTimeout(flush, 80);
			}
		});

		observer.observe(document.body, {
			childList: true,
			subtree: true,
			characterData: true
		});

		return {
			rescan: () => scanNow(),
			stop: () => {
				observer.disconnect();
				if (timer !== null) {
					window.clearTimeout(timer);
					timer = null;
				}
			}
		};
	}

	return {
		PAGE_ROOT_SELECTORS,
		convertTextWithGregorianDates,
		rewriteSubtree,
		start
	};
});
