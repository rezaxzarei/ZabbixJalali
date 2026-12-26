<div align="center">

# ZabbixJalali

**Standalone Persian (Jalali / Shamsi) frontend module & dashboard widget for Zabbix 7.0 LTS and 8.0 LTS**

[![CI](https://github.com/rezaxzarei/ZabbixJalali/actions/workflows/ci.yml/badge.svg)](https://github.com/rezaxzarei/ZabbixJalali/actions/workflows/ci.yml)
[![Zabbix](https://img.shields.io/badge/Zabbix-7.0%20%7C%208.0%20LTS-D40000?style=flat&logo=zabbix&logoColor=white)](https://www.zabbix.com/)
[![Manifest](https://img.shields.io/badge/Manifest-v2.0-555555?style=flat)](https://www.zabbix.com/documentation/7.0/en/devel/modules)
[![PHP](https://img.shields.io/badge/PHP-8.1%2B%20(ext--intl)-777BB4?style=flat&logo=php&logoColor=white)](https://www.php.net/)
[![Dependencies](https://img.shields.io/badge/Dependencies-Zero-009688?style=flat)](#overview)
[![License: MIT](https://img.shields.io/badge/License-MIT-2ea44f?style=flat)](LICENSE)

[![LinkedIn](https://img.shields.io/badge/LinkedIn-rezaxzarei-0A66C2?style=flat&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/rezaxzarei)
[![Telegram](https://img.shields.io/badge/Telegram-%40rezaxzarei-26A5E4?style=flat&logo=telegram&logoColor=white)](https://t.me/rezaxzarei)

[Overview](#overview) • [Included Modules](#included-modules) • [Feasibility Matrix](#feasibility-matrix) • [Installation](#installation) • [Testing](#testing) • [Author](#author)

</div>

---

## Overview

**ZabbixJalali** brings Persian (**Jalali / Shamsi**) dates, a Jalali time range picker, and a live Jalali dashboard clock to Zabbix using the official frontend module system (`manifest_version: 2.0`).

- **Zero core patches** — No edits to Zabbix PHP/JS core files, database schema, or stored Unix timestamps.
- **Display-only conversion** — All backend queries, filters, and API calls stay in standard Gregorian / Unix time.
- **Zero external dependencies** — Built on PHP `ext-intl` and Browser `Intl` (`persian` calendar) with a deterministic Borkowski JDN engine for range-picker parsing and fallback.
- **Per-user preferences** — Stored natively in Zabbix's `profiles` table (`CProfile`) with CSRF-protected updates and scoped RTL Persian UI.

---

## Included Modules

Because Zabbix `manifest_version: 2.0` allows one `"type"` per module directory, this repository ships two sibling modules under `modules/`:

| Module | Type | Description |
| :--- | :--- | :--- |
| `modules/jalali_dates` | `module` | Per-user settings page (format, digits, toggles), RTL Jalali date/time range picker bridged to Zabbix's time selector, and scoped display-only Jalali formatting for **Problems**, **Latest data**, **Event details**, and **SVG Graphs**. |
| `modules/jalali_clock_widget` | `widget` | Standalone Dashboard widget showing today's Jalali date, Persian weekday, live ticking clock, optional Gregorian subtitle, and timezone badge. Works independently even without `jalali_dates`. |

---

## Feasibility Matrix

| Feature | Support Level | Implementation Notes |
| :--- | :--- | :--- |
| **Dashboard Jalali Clock & Date Widget** | Officially supported | Native `type: "widget"` (`CWidget` / `CWidgetForm` / `CWidgetView`). |
| **Per-User Settings** (enable, format, digits) | Officially supported | Persisted per user via Zabbix `CProfile` (`web.jalali.*`). |
| **Timezone (`Asia/Tehran` default + User TZ)** | Officially supported | Respects `CWebUser::$data['timezone']` and PHP timezone, defaulting to `Asia/Tehran`. |
| **Persian UI & Scoped RTL** | Officially supported | Isolated to `.jalali-ui` and `.jalali-widget` containers; Zabbix global LTR layout is untouched. |
| **Jalali Date/Time Range Picker** | Official UI + Time-selector bridge | Converts Jalali → Gregorian `YYYY-MM-DD HH:mm:ss` and drives `#from`, `#to`, and `#apply` / `timeselector.rangechange`. |
| **Problems, Latest Data, Event Details** | Scoped DOM Rewriting | Debounced `MutationObserver` on read-only text nodes; preserves original Gregorian timestamp in hover `title` tooltip. |
| **Dashboard SVG Graphs** | Scoped DOM Rewriting | Converts SVG tooltips/labels when enabled (toggleable per user). |
| **Classic PNG Graphs (`chart.php`)** | Not possible without core patch | Server-side raster PNGs rendered via PHP GD. Use Dashboard SVG Graph widgets instead. |

See [docs/LIMITATIONS.md](docs/LIMITATIONS.md) for detailed technical notes.

---

## Installation

### 1. Copy Modules to Zabbix Frontend

<details open>
<summary><strong>Debian / Ubuntu (<code>www-data</code>)</strong></summary>

```bash
git clone git@github.com:rezaxzarei/ZabbixJalali.git
cd ZabbixJalali
sudo cp -r modules/jalali_dates modules/jalali_clock_widget /usr/share/zabbix/modules/
sudo chown -R www-data:www-data /usr/share/zabbix/modules/jalali_dates /usr/share/zabbix/modules/jalali_clock_widget
```

</details>

<details>
<summary><strong>RHEL / Rocky / AlmaLinux (<code>apache</code> / <code>nginx</code>)</strong></summary>

```bash
sudo cp -r modules/jalali_dates modules/jalali_clock_widget /usr/share/zabbix/modules/
sudo chown -R apache:apache /usr/share/zabbix/modules/jalali_dates /usr/share/zabbix/modules/jalali_clock_widget
```

</details>

<details>
<summary><strong>Docker (Read-Only Volume Mount)</strong></summary>

```yaml
services:
  zabbix-web:
    volumes:
      - ./modules/jalali_dates:/usr/share/zabbix/modules/jalali_dates:ro
      - ./modules/jalali_clock_widget:/usr/share/zabbix/modules/jalali_clock_widget:ro
```

</details>

### 2. Enable in Zabbix Web UI

1. Log in as **Super Admin** → **Administration → General → Modules**.
2. Click **Scan directory**.
3. Enable **Persian (Jalali) Dates** and **Jalali Date & Clock**.
4. Hard-refresh the browser (`Ctrl+Shift+R` / `Cmd+Shift+R`).
5. Configure personal preferences under **Monitoring → تقویم شمسی (Jalali)** or **User settings → تقویم شمسی (Jalali)**.

Full installation & troubleshooting guide: [docs/INSTALL.md](docs/INSTALL.md)

---

## Testing

Zero-dependency test suites run automatically in GitHub Actions across **PHP 8.1 / 8.2 / 8.3 (`ext-intl`)** and **Node.js 20 / 22**:

```bash
# PHP conversion & historical DST tests
php tests/php/JalaliConverterTest.php

# JavaScript calendar, range picker & DOM rewriter tests
node --test tests/js/jalali-calendar.test.mjs tests/js/jalali-picker.test.mjs tests/js/jalali-dom-rewriter.test.mjs
```

Verified edge cases include `1399/12/30 = 2021-03-20`, `1403/01/01 = 2024-03-20`, `1403/12/30 = 2025-03-20`, `1404/01/01 = 2025-03-21`, `Asia/Tehran` midnight boundaries, and pre-2022 historical Iran DST transitions.

---

## Author

**Reza Zarei**

[![GitHub](https://img.shields.io/badge/GitHub-rezaxzarei-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/rezaxzarei)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-rezaxzarei-0A66C2?style=for-the-badge&logo=linkedin&logoColor=white)](https://www.linkedin.com/in/rezaxzarei)
[![Telegram](https://img.shields.io/badge/Telegram-%40rezaxzarei-26A5E4?style=for-the-badge&logo=telegram&logoColor=white)](https://t.me/rezaxzarei)

---

## License

Released under the [MIT License](LICENSE).
