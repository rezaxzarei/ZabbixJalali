# ZabbixJalali

Standalone Persian (**Jalali / Shamsi**) date module and dashboard widget for **Zabbix 7.0 LTS** and **Zabbix 8.0 LTS** (`manifest_version: 2.0`).

- **Zero core modifications** — no patches to Zabbix PHP/JS core files, database schema, or stored Unix timestamps.
- **Display-only conversion** — all Zabbix queries, filters, and API calls stay in standard Gregorian / Unix time.
- **Zero external dependencies** — uses PHP built-in `ext-intl` and Browser `Intl` (`persian` calendar) plus a tiny built-in astronomical JDN helper for Jalali → Gregorian range-picker input.
- **Scoped RTL Persian UI** — clean RTL inside module components without breaking Zabbix's global LTR layout.

---

## Included Modules

Because Zabbix `manifest_version: 2.0` allows one `"type"` per directory (`"module"` or `"widget"`), this repository ships two sibling modules under `modules/`:

| Module Directory | Type | What It Provides |
|---|---|---|
| `modules/jalali_dates` | `module` | Per-user settings (`CProfile`), Jalali date/time range picker driving Zabbix's time selector, and scoped display-only Jalali conversion in **Problems**, **Latest data**, **Event details**, and **SVG Graphs**. |
| `modules/jalali_clock_widget` | `widget` | Standalone Dashboard widget displaying today's Jalali date, Persian weekday, live ticking clock, optional Gregorian subtitle, and timezone badge. |

---

## Features & Feasibility Matrix

| Feature | Support Level | Notes |
|---|---|---|
| Dashboard widget (today's Jalali date & live time) | Officially supported | Native `type: "widget"` (`CWidget` / `CWidgetForm` / `CWidgetView`). |
| Per-user settings (enable, format, Persian/Latin digits) | Officially supported | Stored in Zabbix `profiles` table via `CProfile` (`web.jalali.*`). |
| Default `Asia/Tehran` respecting user's Zabbix timezone | Officially supported | Reads `CWebUser::$data['timezone']` / PHP timezone, defaults to `Asia/Tehran`. |
| Persian UI with scoped RTL | Officially supported | Applied strictly inside `.jalali-ui` and `.jalali-widget` containers. |
| Jalali date/time range picker → Zabbix time selector | Partially official + UI bridge | Converts Jalali to Gregorian `YYYY-MM-DD HH:mm:ss` and drives `#from`, `#to`, `#apply` / `timeselector.rangechange`. |
| Jalali display in Problems, Latest data, Event details | Fragile workaround (DOM) | Debounced `MutationObserver` on read-only text nodes; preserves original Gregorian timestamp in hover tooltip. |
| Jalali display in Dashboard SVG Graphs | Fragile workaround (DOM) | Rewrites SVG tooltips/labels when enabled; toggleable per user. |
| Jalali display in Classic PNG Graphs (`chart.php`) | Not possible without core patch | Raster PNG images generated server-side via PHP GD. Use Dashboard SVG Graph widgets instead. |

See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) for full details.

---

## Quick Installation (Zabbix 7.0 LTS / 8.0 LTS)

```bash
git clone https://github.com/<your-username>/ZabbixJalali.git
cd ZabbixJalali

# Copy both modules into your Zabbix frontend modules directory
sudo cp -r modules/jalali_dates modules/jalali_clock_widget /usr/share/zabbix/modules/
sudo chown -R www-data:www-data /usr/share/zabbix/modules/jalali_dates /usr/share/zabbix/modules/jalali_clock_widget
```

Then in the Zabbix Web UI (as Super Admin):
1. Go to **Administration → General → Modules**.
2. Click **Scan directory**.
3. Enable **Persian (Jalali) Dates** and **Jalali Date & Clock**.
4. Hard-refresh your browser (`Ctrl+Shift+R` / `Cmd+Shift+R`).

For RHEL/Rocky/AlmaLinux (`apache`/`nginx` ownership), Docker/container mounts, and troubleshooting, see [docs/INSTALL.md](docs/INSTALL.md).

---

## Automated Tests

Zero-dependency tests validate leap-year boundaries (`1399/12/30 = 2021-03-20`, `1403/01/01 = 2024-03-20`, `1403/12/30 = 2025-03-20`, `1404/01/01 = 2025-03-21`), `Asia/Tehran` midnight boundaries, and historical pre-2022 `Asia/Tehran` DST transitions:

```bash
# PHP tests (PHP 8.1+, ext-intl recommended)
php tests/php/JalaliConverterTest.php

# JavaScript tests (Node.js 20+)
node --test tests/js/jalali-calendar.test.mjs tests/js/jalali-picker.test.mjs tests/js/jalali-dom-rewriter.test.mjs
```

GitHub Actions CI (`.github/workflows/ci.yml`) runs both suites automatically on PHP 8.1/8.2/8.3 and Node 20/22.

---

## License

[MIT](LICENSE)
