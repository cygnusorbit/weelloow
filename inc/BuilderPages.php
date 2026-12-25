<?php
/**
 * Builder pages: no page title and no content column, so a Wee-Builder
 * design (for example an imported kit) fills the page as designed.
 *
 * Off switch for developers: add_filter( 'weelloow_builder_page_frame', '__return_false' );
 *
 * @package Weelloow
 */

namespace Weelloow;

defined( 'ABSPATH' ) || exit;

final class BuilderPages {

	public static function register(): void {
		add_filter( 'render_block', array( self::class, 'drop_title' ), 10, 2 );
		add_filter( 'body_class', array( self::class, 'body_class' ) );
		add_action( 'wp_head', array( self::class, 'print_css' ), 20 );
		add_action( 'wp_head', array( self::class, 'print_header_css' ), 20 );
	}

	/** Header columns keep Avada's column margins, so the header grows around the logo. Element settings win. wee-patch-1272. */
	public static function print_header_css(): void {
		echo '<style id="weelloow-header-defaults">'
			. '.wee-theme-header :where(.wee-builder .wee-column){margin-top:20px;margin-bottom:20px}'
			. '</style>' . "\n";
	}

	/** True on a singular page or post that is built with Wee-Builder. */
	public static function active(): bool {
		if ( ! apply_filters( 'weelloow_builder_page_frame', true ) ) {
			return false;
		}
		/* wee-patch-395 / 475: a Wee-Builder Pro template (single, archive, search, 404) takes the same frame as a built page, so the page background follows the site colours in light and dark. */
		if ( class_exists( '\\WeeBuilderPro\\Frontend\\PageTemplates' ) && \WeeBuilderPro\Frontend\PageTemplates::active() > 0 ) {
			return true;
		}
		if ( ! is_singular() ) {
			return false;
		}
		$id = get_queried_object_id();
		return $id > 0 && '' !== (string) get_post_meta( $id, '_wee_enabled', true ) && '0' !== (string) get_post_meta( $id, '_wee_enabled', true );
	}

	public static function drop_title( $html, $block ) {
		if ( is_array( $block ) && 'core/post-title' === ( $block['blockName'] ?? '' ) && self::active() ) {
			return '';
		}
		return $html;
	}

	public static function body_class( $classes ) {
		if ( self::active() ) {
			$classes[] = 'weelloow-builder-page';
		}
		return $classes;
	}

	public static function print_css(): void {
		if ( ! self::active() ) {
			return;
		}
		echo '<style id="weelloow-builder-page">'
			. 'body.weelloow-builder-page main.wp-block-group{max-width:none;margin:0;padding:0}'
			. 'body.weelloow-builder-page main.wee-pro-body{margin:0;padding:0;max-width:none}'
			. 'body.weelloow-builder-page main>.entry-content,body.weelloow-builder-page .entry-content>.wee-builder{max-width:none;margin:0;padding:0}'
			. 'body.weelloow-builder-page{padding-left:0;padding-right:0;background:var(--wee-color-bg,#fff);color:var(--wee-color-text,inherit);font-family:var(--wee-font-body,inherit)}'
			. ':where(body.weelloow-builder-page) :where(h1,h2,h3,h4,h5,h6){font-family:var(--wee-font-heading,inherit)}'
			. 'body.weelloow-builder-page :is(.wee-site-logo__link,.wee-nav-menu__list a){color:inherit;text-decoration:none}'
			. 'body.weelloow-builder-page :is(header,footer) a{text-decoration:none}'
			. '</style>' . "\n";
	}
}

BuilderPages::register();
