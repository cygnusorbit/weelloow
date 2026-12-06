<?php
/**
 * Admin notice that suggests installing the Wee-Builder plugin.
 *
 * The theme works with core blocks alone; the notice is only a pointer.
 *
 * @package Weelloow
 */

namespace Weelloow;

defined( 'ABSPATH' ) || exit;

final class PluginPrompt {

	/**
	 * Whether the notice should be shown.
	 *
	 * @param bool|null $builder_active Override for "Wee-Builder is active".
	 *                                  Null detects the WEE_BUILDER_VERSION constant.
	 */
	public static function should_show( ?bool $builder_active = null ): bool {
		$active = $builder_active ?? self::builder_is_active();

		return ! $active && current_user_can( 'install_plugins' );
	}

	/**
	 * Detect Wee-Builder: constant, loaded action or main class.
	 */
	public static function builder_is_active(): bool {
		return defined( 'WEE_BUILDER_VERSION' )
			|| did_action( 'wee_builder_loaded' ) > 0
			|| class_exists( '\\WeeBuilder\\Plugin', false );
	}

	/**
	 * admin_notices callback: ignores any hook arguments.
	 */
	public static function maybe_render(): void {
		self::render( null );
	}

	/**
	 * Print the admin notice when it applies.
	 *
	 * @param bool|null $builder_active Same override as should_show().
	 */
	public static function render( ?bool $builder_active = null ): void {
		if ( ! self::should_show( $builder_active ) ) {
			return;
		}

		$url = admin_url( 'plugin-install.php?s=wee-builder&tab=search&type=term' );

		printf(
			'<div class="notice notice-info"><p>%1$s <a href="%2$s">%3$s</a></p></div>',
			esc_html__( 'WeellooW works best with the Wee-Builder plugin.', 'weelloow' ),
			esc_url( $url ),
			esc_html__( 'Install Wee-Builder', 'weelloow' )
		);
	}
}
