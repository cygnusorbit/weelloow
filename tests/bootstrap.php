<?php
/**
 * PHPUnit bootstrap for the WeellooW theme.
 *
 * @package Weelloow
 */

$weelloow_tests_dir = getenv( 'WP_TESTS_DIR' );

if ( ! $weelloow_tests_dir ) {
	$weelloow_tests_dir = '/wordpress-phpunit';
}

if ( ! file_exists( $weelloow_tests_dir . '/includes/functions.php' ) ) {
	echo "Could not find {$weelloow_tests_dir}/includes/functions.php. Set WP_TESTS_DIR.\n"; // phpcs:ignore WordPress.Security.EscapeOutput
	exit( 1 );
}

$weelloow_polyfills = dirname( __DIR__ ) . '/vendor/yoast/phpunit-polyfills';
if ( is_dir( $weelloow_polyfills ) && ! getenv( 'WP_TESTS_PHPUNIT_POLYFILLS_PATH' ) ) {
	putenv( 'WP_TESTS_PHPUNIT_POLYFILLS_PATH=' . $weelloow_polyfills );
}

require_once $weelloow_tests_dir . '/includes/functions.php';

// Make the theme's parent folder a known theme root (the folder is named after the slug).
tests_add_filter(
	'muplugins_loaded',
	static function () {
		register_theme_directory( dirname( __DIR__, 2 ) );
	}
);

// Run the suite with WeellooW as the active theme, before functions.php is loaded.
tests_add_filter(
	'setup_theme',
	static function () {
		$weelloow_slug = static function () {
			return 'weelloow';
		};
		add_filter( 'pre_option_template', $weelloow_slug );
		add_filter( 'pre_option_stylesheet', $weelloow_slug );
	}
);

require $weelloow_tests_dir . '/includes/bootstrap.php';
