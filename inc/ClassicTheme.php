<?php
/**
 * WeellooW is a classic theme (no templates/ folder), so WordPress has no Site Editor to
 * send the admin to: designs are Wee-Builder layouts and pages. The theme's own templates
 * stay as block markup in template-blocks/ and run through WordPress's template canvas, so
 * a page renders as it did before. header.php and footer.php serve plugin templates that
 * call get_header() and get_footer() (WooCommerce, Wee-Builder Pro). wee-patch-1290.
 *
 * @package Weelloow
 */

namespace Weelloow;

defined( 'ABSPATH' ) || exit;

final class ClassicTheme {

	/** @var array<string,string> Header and footer markup of this request. */
	private static array $parts = array();

	public static function register(): void {
		add_action( 'after_setup_theme', array( self::class, 'supports' ) );
		// After plugin templates (10), before Wee-Builder Pro layouts (100).
		add_filter( 'template_include', array( self::class, 'template' ), 20 );
		// The theme prints header and footer as template parts, which Pro already fills.
		add_filter( 'wee_builder_pro_classic_mode', '__return_false' );
		add_filter( 'woocommerce_enqueue_styles', array( self::class, 'shop_styles' ) );
		add_filter( 'body_class', array( self::class, 'shop_classes' ) );
		add_filter( 'woocommerce_use_block_notices_in_classic_theme', '__return_true' );
		add_filter( 'woocommerce_add_to_cart_fragments', array( self::class, 'shop_fragments' ), 99 );
		add_filter( 'woocommerce_update_order_review_fragments', array( self::class, 'shop_fragments' ), 99 );
		// The editor's renders are not pages, so the buffer below never sees them. wee-patch-1403.
		add_filter( 'wee_builder_pro_shop_markup', array( self::class, 'button_class' ) );
		// Before WooCommerce answers its own AJAX calls (0). wee-patch-1292.
		add_action( 'template_redirect', array( self::class, 'shop_buffer' ), -1 );
	}

	/**
	 * WooCommerce gives its buttons the theme's button element class on block themes only,
	 * with no filter to ask for it, so it is added to the page here. wee-patch-1291.
	 */
	public static function shop_buffer(): void {
		if ( function_exists( 'WC' ) && ! is_feed() && ! is_robots() && ! is_embed() ) {
			ob_start( array( self::class, 'button_class' ) );
		}
	}

	/**
	 * Adds wp-element-button to WooCommerce buttons.
	 *
	 * @param mixed $html Page or fragment markup.
	 */
	public static function button_class( $html ) {
		if ( ! is_string( $html ) || false === strpos( $html, 'button' ) || ! class_exists( '\WP_HTML_Tag_Processor' ) ) {
			return $html;
		}

		// A JSON answer is left alone; its markup goes through the fragment filters.
		if ( in_array( substr( ltrim( $html ), 0, 1 ), array( '{', '[' ), true ) ) {
			return $html;
		}

		$shop = isset( $_GET['wc-ajax'] ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read only.
		$tags = new \WP_HTML_Tag_Processor( $html );
		while ( $tags->next_tag() ) {
			$tag = $tags->get_tag();
			if ( 'BODY' === $tag ) {
				$shop = (bool) $tags->has_class( 'woocommerce-page' );
			}
			if ( ! in_array( $tag, array( 'A', 'BUTTON', 'INPUT' ), true ) || ! $tags->has_class( 'button' ) ) {
				continue;
			}
			if ( $shop || $tags->has_class( 'add_to_cart_button' ) || $tags->has_class( 'single_add_to_cart_button' ) || $tags->has_class( 'wc-forward' ) ) {
				$tags->add_class( 'wp-element-button' );
			}
		}

		return $tags->get_updated_html();
	}

	/**
	 * The same for the mini cart, which is redrawn over AJAX.
	 *
	 * @param mixed $fragments Selector => markup.
	 */
	public static function shop_fragments( $fragments ) {
		return is_array( $fragments ) ? array_map( array( self::class, 'button_class' ), $fragments ) : $fragments;
	}

	/**
	 * The classes that sheet and the WooCommerce button rules are written against.
	 *
	 * @param mixed $classes Body classes.
	 */
	public static function shop_classes( $classes ) {
		if ( is_array( $classes ) && in_array( 'woocommerce-page', $classes, true ) ) {
			$classes[] = 'woocommerce-uses-block-theme';
			$classes[] = 'woocommerce-block-theme-has-button-styles';
		}

		return $classes;
	}

	/**
	 * WooCommerce adds this sheet for block themes only; the designs were made with it.
	 *
	 * @param mixed $styles WooCommerce stylesheets.
	 */
	public static function shop_styles( $styles ) {
		if ( is_array( $styles ) && function_exists( 'WC' ) ) {
			$sheet = array(
				'src'     => WC()->plugin_url() . '/assets/css/woocommerce-blocktheme.css',
				'deps'    => '',
				'version' => defined( 'WC_VERSION' ) ? WC_VERSION : WEELLOOW_VERSION,
				'media'   => 'all',
				'has_rtl' => true,
			);
			$styles = array( 'woocommerce-blocktheme' => $sheet ) + $styles;
		}

		return $styles;
	}

	/** What WordPress gives a block theme by itself. */
	public static function supports(): void {
		foreach ( array( 'title-tag', 'post-thumbnails', 'responsive-embeds', 'editor-styles', 'automatic-feed-links', 'woocommerce' ) as $feature ) {
			add_theme_support( $feature );
		}
		add_theme_support( 'html5', array( 'script', 'style' ) );
	}

	/**
	 * Only WordPress's fallback to index.php is taken over; plugin templates stay.
	 *
	 * @param mixed $template Template file chosen so far.
	 */
	public static function template( $template ) {
		if ( ! is_string( $template ) || 'index.php' !== basename( $template )
			|| ! in_array( dirname( $template ), array( get_template_directory(), get_stylesheet_directory() ), true ) ) {
			return $template;
		}

		$name = self::name();
		$file = get_theme_file_path( 'template-blocks/' . $name . '.html' );
		if ( ! is_readable( $file ) ) {
			return $template;
		}

		$GLOBALS['_wp_current_template_id']      = get_stylesheet() . '//' . $name;
		$GLOBALS['_wp_current_template_content'] = (string) file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a theme file.
		add_action( 'wp_head', '_block_template_viewport_meta_tag', 0 );

		return ABSPATH . WPINC . '/template-canvas.php';
	}

	private static function name(): string {
		if ( is_404() ) {
			return '404';
		}
		if ( is_search() ) {
			return 'search';
		}
		if ( is_page() ) {
			return 'page';
		}
		if ( is_singular() ) {
			return 'single';
		}

		return is_archive() ? 'archive' : 'index';
	}

	/** Header or footer as a template part, so layouts and options apply to it. */
	public static function part( string $slug ): string {
		if ( ! isset( self::$parts[ $slug ] ) ) {
			self::$parts[ $slug ] = do_blocks( '<!-- wp:template-part {"slug":"' . $slug . '","tagName":"' . $slug . '"} /-->' );
		}

		return self::$parts[ $slug ];
	}
}

ClassicTheme::register();
