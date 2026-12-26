<?php
/**
 * The admin bar's "Edit Live" (Avada's name for it) opens what draws the page on screen: the
 * layout section that fills it, or else the page's own Wee-Builder design. Every design on
 * screen is listed under it. wee-patch-1289, wee-patch-1290.
 *
 * @package Weelloow
 */

namespace Weelloow;

defined( 'ABSPATH' ) || exit;

final class EditSiteLink {

	public static function register(): void {
		// After WordPress (40) and the builder (81, 90) have added their links.
		add_action( 'admin_bar_menu', array( self::class, 'admin_bar' ), 999 );
	}

	/** @param mixed $bar Admin bar. */
	public static function admin_bar( $bar ): void {
		if ( is_admin() || ! $bar instanceof \WP_Admin_Bar || ! class_exists( '\\WeeBuilder\\Admin\\EditorPage' ) ) {
			return;
		}
		$own  = is_singular() ? (int) get_queried_object_id() : 0;
		$body = class_exists( '\\WeeBuilderPro\\Frontend\\PageTemplates' ) ? (int) \WeeBuilderPro\Frontend\PageTemplates::active() : 0;
		$page = $own > 0 && \WeeBuilder\Document::is_enabled( $own ) ? $own : 0;

		$items = array();
		if ( $page > 0 ) {
			$items['content'] = array( __( 'Edit page content', 'weelloow' ), $page, 0 );
		}
		if ( $body > 0 ) {
			$items['body'] = array( __( 'Edit layout section', 'weelloow' ), $body, $own );
		}
		foreach ( array(
			'header' => __( 'Edit header', 'weelloow' ),
			'footer' => __( 'Edit footer', 'weelloow' ),
		) as $type => $label ) {
			$id = self::part( $type );
			if ( $id > 0 ) {
				$items[ $type ] = array( $label, $id, $own );
			}
		}

		$first = '';
		$nodes = array();
		foreach ( $items as $key => $item ) {
			list( $label, $id, $preview ) = $item;
			if ( ! current_user_can( 'edit_post', $id ) ) {
				continue;
			}
			$url = \WeeBuilder\Admin\EditorPage::url( $id );
			// A layout previews the post the person came from.
			if ( $preview > 0 && $preview !== $id ) {
				$url = add_query_arg( 'wee_preview', $preview, $url );
			}
			// The body decides where "Edit Site" goes: the layout drawing it, else the page.
			if ( 'body' === $key || ( 'content' === $key && '' === $first ) ) {
				$first = $url;
			}
			$nodes[] = (
				array(
					'parent' => 'weelloow-edit',
					'id'     => 'weelloow-edit-' . $key,
					'title'  => esc_html( $label . ': ' . get_the_title( $id ) ),
					'href'   => $url,
				)
			);
		}

		if ( current_user_can( 'manage_options' ) && class_exists( '\\WeeBuilderPro\\Frontend\\PageTemplates' ) ) {
			$nodes[] = (
				array(
					'parent' => 'weelloow-edit',
					'id'     => 'weelloow-edit-layouts',
					'title'  => esc_html__( 'Manage layouts', 'weelloow' ),
					'href'   => admin_url( 'admin.php?page=wee-layout-sections' ),
				)
			);
		}

		if ( array() === $nodes ) {
			return;
		}
		$bar->add_node(
			array(
				'id'    => 'weelloow-edit',
				'title' => esc_html__( 'Edit Live', 'weelloow' ),
				'href'  => '' !== $first ? $first : admin_url( 'admin.php?page=wee-layout-sections' ),
			)
		);
		foreach ( $nodes as $item ) {
			$bar->add_node( $item );
		}
	}

	/** The layout drawing the header or footer of this request, 0 for the theme's own. */
	private static function part( string $type ): int {
		if ( ! class_exists( '\\WeeBuilderPro\\Templates\\Resolver' ) ) {
			return 0;
		}
		$id = (int) \WeeBuilderPro\Templates\Resolver::pick( $type );

		return $id > 0 && \WeeBuilder\Document::is_enabled( $id ) && apply_filters( 'wee_builder_pro_replace_part', true, $type, $id ) ? $id : 0;
	}
}

EditSiteLink::register();
