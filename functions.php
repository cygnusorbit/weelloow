<?php
/**
 * WeellooW theme functions.
 *
 * @package Weelloow
 */

defined( 'ABSPATH' ) || exit;

define( 'WEELLOOW_VERSION', '1.0.11' );

require_once get_template_directory() . '/inc/PluginPrompt.php';
require_once get_template_directory() . '/inc/BuilderPages.php';
require_once get_template_directory() . '/inc/EditSiteLink.php';
require_once get_template_directory() . '/inc/ClassicTheme.php';

/**
 * Declare Wee-Builder integration. Harmless when the plugin is not installed.
 */
function weelloow_setup(): void {
	// HTML5 markup for core output (search form, comment form and list, gallery, caption, style and script tags).
	add_theme_support( 'html5', array( 'search-form', 'comment-form', 'comment-list', 'gallery', 'caption', 'style', 'script' ) );

	add_theme_support(
		'wee-builder',
		array(
			'global_styles' => true,
			'templates'     => true,
		)
	);
}
add_action( 'after_setup_theme', 'weelloow_setup' );

/**
 * Widget areas. Without a registered sidebar WordPress hides Appearance > Widgets.
 * Both areas are empty by default and print nothing until widgets are added
 * (output: dynamic_sidebar() in a template or the Wee-Builder "Sidebar" element).
 */
function weelloow_widgets_init(): void {
	$shared = array(
		'before_widget' => '<section id="%1$s" class="widget %2$s">',
		'after_widget'  => '</section>',
		'before_title'  => '<h2 class="widget-title">',
		'after_title'   => '</h2>',
	);

	register_sidebar(
		array(
			'id'          => 'weelloow-sidebar',
			'name'        => __( 'Sidebar', 'weelloow' ),
			'description' => __( 'Widgets shown beside posts and pages that call this area.', 'weelloow' ),
		) + $shared
	);

	register_sidebar(
		array(
			'id'          => 'weelloow-footer',
			'name'        => __( 'Footer widgets', 'weelloow' ),
			'description' => __( 'Widgets shown in the footer where this area is used.', 'weelloow' ),
		) + $shared
	);
}
add_action( 'widgets_init', 'weelloow_widgets_init' );

add_action( 'admin_notices', array( \Weelloow\PluginPrompt::class, 'maybe_render' ) );
