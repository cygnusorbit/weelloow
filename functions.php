<?php
/**
 * WeellooW theme functions.
 *
 * @package Weelloow
 */

defined( 'ABSPATH' ) || exit;

define( 'WEELLOOW_VERSION', '1.0.1' );

require_once get_template_directory() . '/inc/PluginPrompt.php';
require_once get_template_directory() . '/inc/BuilderPages.php';

/**
 * Declare Wee-Builder integration. Harmless when the plugin is not installed.
 */
function weelloow_setup(): void {
	add_theme_support(
		'wee-builder',
		array(
			'global_styles' => true,
			'templates'     => true,
		)
	);
}
add_action( 'after_setup_theme', 'weelloow_setup' );

add_action( 'admin_notices', array( \Weelloow\PluginPrompt::class, 'maybe_render' ) );
