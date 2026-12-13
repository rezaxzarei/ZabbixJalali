# Known Limitations & Technical Notes

`ZabbixJalali` strictly avoids modifying Zabbix core files, database tables, or API payloads. Because of how Zabbix's frontend module system works (`manifest_version: 2.0`), the following limitations apply:

## 1. Classic Graphs (PNG) Cannot Be Localized
- Zabbix's classic graphs (`chart.php`, `chart2.php`, `chart3.php`, `chart6.php`, `chart7.php`) are rendered server-side as **raster PNG images** using PHP GD (`ui/include/classes/graphdraw/`).
- A frontend module cannot alter text baked into a PNG image without patching Zabbix core.
- **Recommendation:** Use Zabbix's modern **Dashboard Graph (SVG)** widget (`svggraph`), whose DOM tooltips and labels can be converted when *«تبدیل محور و راهنمای نمودارهای SVG»* is enabled.

## 2. DOM Rewriting in Problems, Latest Data, Event Details & SVG Graphs
- Zabbix does not expose a PHP hook/filter for `zbx_date2str()` (`ui/include/func.inc.php`).
- Therefore, converting Gregorian dates in core monitoring pages relies on a scoped, debounced client-side `MutationObserver` (`jalali-dom-rewriter.js`).
- **Safety guarantees:**
  - Only read-only text nodes matching strict `YYYY-MM-DD[ HH:mm[:ss]]` patterns are converted.
  - Form inputs (`#from`, `#to`, `<input>`, `<textarea>`, `<select>`), `<code>`/`<pre>`, and hidden sort keys are never modified.
  - Original Gregorian timestamps are preserved in `data-jalali-orig` and the hover `title` tooltip.
  - Short year-less SVG axis ticks (e.g. `03-21` or `14:30`) are intentionally left untouched to avoid ambiguous year guesses.

## 3. Zabbix 7.0 LTS vs 8.0 LTS DOM Selectors
- Internal DOM selectors for the time selector (`#from`, `#to`, `#apply`, `.time-selection-container`) and monitoring tables are centralized in:
  - `ZABBIX_SELECTORS` in `modules/jalali_dates/assets/js/jalali-picker.js`
  - `PAGE_ROOT_SELECTORS` in `modules/jalali_dates/assets/js/jalali-dom-rewriter.js`
- If a future Zabbix 8.0 minor release changes any of those classes/IDs, the module degrades gracefully (no uncaught errors) and only those selector arrays need updating.

## 4. Historical `Asia/Tehran` DST (Pre-2022)
- Iran abolished DST in September 2022. For historical dates before 2022, `Asia/Tehran` sprang forward at midnight (`00:00` → `01:00 +04:30`) on 1 or 2 Farvardin.
- Both PHP (`DateTimeImmutable` + `DateTimeZone`) and JavaScript (`Intl.DateTimeFormat`) resolve non-existent spring-forward midnights to `01:00:00 +04:30` rather than shifting the calendar day.

## 5. ICU Version Variance on Older Servers
- Older OS ICU builds occasionally disagree by 1 day on Persian leap years (`1399/12/30`, `1403/12/30`).
- `JalaliConverter.php` and `jalali-calendar.js` use built-in `Intl` for display formatting and Borkowski's astronomical JDN algorithm for Jalali → Gregorian picker math, verified by CI tests on all 4 boundary dates.
