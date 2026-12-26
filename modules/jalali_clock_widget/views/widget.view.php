<?php

declare(strict_types=1);

/**
 * Jalali Date & Clock dashboard widget view.
 *
 * @var CView $this
 * @var array $data
 */

$initial = $data['initial'];
$config = $data['config'];

$card = (new CTag('div', true))
	->addClass('jalali-widget')
	->setAttribute('dir', 'rtl')
	->setAttribute('lang', 'fa')
	->setAttribute(
		'data-jalali-widget-config',
		json_encode(
			$config,
			JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR
		)
	);

if ($config['show_weekday']) {
	$card->addItem(
		(new CTag('div', true, $initial['weekday']))
			->addClass('jalali-widget-weekday')
	);
}

$card->addItem(
	(new CTag('div', true, $initial['date']))
		->addClass('jalali-widget-date')
);

$card->addItem(
	(new CTag('div', true, $initial['time']))
		->addClass('jalali-widget-time')
		->setAttribute('dir', 'ltr')
);

$meta = (new CTag('div', true))->addClass('jalali-widget-meta');

if ($config['show_gregorian']) {
	$meta->addItem(
		(new CTag('span', true, $initial['gregorian']))
			->addClass('jalali-widget-gregorian')
			->setAttribute('dir', 'ltr')
	);
}

if ($config['show_timezone']) {
	$meta->addItem(
		(new CTag('span', true, $initial['timezone'] . ' (' . $initial['offset'] . ')'))
			->addClass('jalali-widget-tz')
			->setAttribute('dir', 'ltr')
	);
}

if ($config['show_gregorian'] || $config['show_timezone']) {
	$card->addItem($meta);
}

(new CWidgetView($data))
	->addItem($card)
	->show();
