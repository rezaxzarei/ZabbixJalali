# Installation Guide — ZabbixJalali

## Requirements

- **Zabbix Frontend:** 7.0 LTS or 8.0 LTS (`manifest_version: 2.0`)
- **PHP:** 8.1+ with `ext-intl` recommended (a built-in JDN fallback is included if `ext-intl` is absent)
- **Browser:** Any modern browser supporting `Intl.DateTimeFormat` with the `persian` calendar (Chrome, Firefox, Edge, Safari)

---

## 1. Standard Linux Packages (Debian / Ubuntu)

Zabbix frontend modules directory is typically `/usr/share/zabbix/modules/`.

```bash
sudo cp -r modules/jalali_dates /usr/share/zabbix/modules/
sudo cp -r modules/jalali_clock_widget /usr/share/zabbix/modules/
sudo chown -R www-data:www-data /usr/share/zabbix/modules/jalali_dates /usr/share/zabbix/modules/jalali_clock_widget
```

## 2. RHEL / Rocky / AlmaLinux

```bash
sudo cp -r modules/jalali_dates /usr/share/zabbix/modules/
sudo cp -r modules/jalali_clock_widget /usr/share/zabbix/modules/
sudo chown -R apache:apache /usr/share/zabbix/modules/jalali_dates /usr/share/zabbix/modules/jalali_clock_widget
# If using nginx + php-fpm, adjust ownership to nginx:nginx or root:nginx as appropriate.
```

## 3. Docker (`zabbix-web-nginx-pgsql` / `zabbix-web-apache-mysql`)

Mount both module folders as read-only volumes into `/usr/share/zabbix/modules/`:

```yaml
services:
  zabbix-web:
    volumes:
      - ./modules/jalali_dates:/usr/share/zabbix/modules/jalali_dates:ro
      - ./modules/jalali_clock_widget:/usr/share/zabbix/modules/jalali_clock_widget:ro
```

---

## 4. Enable in Zabbix UI

1. Log in as a **Super Admin**.
2. Navigate to **Administration → General → Modules**.
3. Click **Scan directory**.
4. Click **Disabled** next to:
   - **Persian (Jalali) Dates**
   - **Jalali Date & Clock**
   to switch both to **Enabled**.
5. Hard-refresh the page (`Ctrl+Shift+R` / `Cmd+Shift+R`).

---

## 5. Verify Installation

1. Open **Monitoring → تقویم شمسی (Jalali)** (or **User settings → تقویم شمسی (Jalali)**).
2. Choose your preferred date format (`YYYY/MM/DD`, `YYYY-MM-DD`, or `D MMMM YYYY`) and digits (Persian or Latin), then click **ذخیره تنظیمات**.
3. Open **Monitoring → Problems** and **Monitoring → Latest data**:
   - Confirm timestamps are shown in Jalali.
   - Hover over a Jalali date to see the original Gregorian timestamp in the tooltip.
   - Click **بازه شمسی** next to the time selector, choose a range or preset, and click **اعمال بازه**.
4. Open a Dashboard → **Edit dashboard → Add → Widget** → select **Jalali Date & Clock**.

---

## Troubleshooting

- **Module does not appear after Scan directory:**
  - Verify folder permissions so the PHP-FPM / web server user can read `manifest.json`.
  - Check web server / PHP-FPM error logs for JSON or namespace issues.
- **User settings menu item missing:**
  - Verify the menu label in `ui/include/classes/core/ZBase.php` or `ui/include/menu.inc.php`. The settings page is always reachable via **Monitoring → تقویم شمسی (Jalali)** or directly at `zabbix.php?action=jalali.settings.edit`.
- **Changes to settings don't appear immediately on other tabs:**
  - Client config is cached for 60 seconds in `sessionStorage` (`zabbix_jalali_config_v1`) and cleared automatically upon saving; refresh the other tab if needed.
