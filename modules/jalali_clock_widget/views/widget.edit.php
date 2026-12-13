<?php

declare(strict_types=1);

/**
 * Jalali Date & Clock widget configuration form view.
 *
 * @var CView $this
 * @var array $data
 */

(new CWidgetFormView($data))
	->addField(
		new CWidgetFieldSelectView($data['fields']['date_format'])
	)
	->addField(
		new CWidgetFieldSelectView($data['fields']['digits'])
	)
	->addField(
		new CWidgetFieldCheckBoxView($data['fields']['show_seconds'])
	)
	->addField(
		new CWidgetFieldCheckBoxView($data['fields']['show_weekday'])
	)
	->addField(
		new CWidgetFieldCheckBoxView($data['fields']['show_gregorian'])
	)
	->addField(
		new CWidgetFieldCheckBoxView($data['fields']['show_timezone'])
	)
	->addField(
		new CWidgetFieldTextBoxView($data['fields']['timezone'])
	)
	->show();
