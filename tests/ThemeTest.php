<?php
/**
 * @package Weelloow
 */

use Weelloow\PluginPrompt;

class ThemeTest extends WP_UnitTestCase {

	private const TEMPLATES = array( 'index', 'page', 'single', 'archive', 'search', '404' );
	private const PARTS     = array( 'header', 'footer' );

	private function theme_dir(): string {
		return dirname( __DIR__ );
	}

	public function test_theme_json_is_version_3(): void {
		$data = json_decode( (string) file_get_contents( $this->theme_dir() . '/theme.json' ), true );

		$this->assertIsArray( $data );
		$this->assertSame( 3, $data['version'] );
		$this->assertArrayHasKey( '$schema', $data );

		$slugs = wp_list_pluck( $data['settings']['color']['palette'], 'slug' );
		$this->assertSame( array( 'primary', 'secondary', 'foreground', 'background' ), $slugs );
		$this->assertNotEmpty( $data['settings']['layout']['contentSize'] );
		$this->assertNotEmpty( $data['settings']['layout']['wideSize'] );
	}

	public function test_every_template_and_part_exists(): void {
		foreach ( self::TEMPLATES as $name ) {
			$this->assertFileExists( $this->theme_dir() . "/template-blocks/{$name}.html" );
		}
		foreach ( self::PARTS as $name ) {
			$this->assertFileExists( $this->theme_dir() . "/parts/{$name}.html" );
		}
	}

	public function test_templates_use_only_core_or_wee_blocks(): void {
		$files = array_merge(
			glob( $this->theme_dir() . '/template-blocks/*.html' ),
			glob( $this->theme_dir() . '/parts/*.html' )
		);
		$this->assertNotEmpty( $files );

		foreach ( $files as $file ) {
			preg_match_all( '/<!--\s+wp:([a-z0-9-]+(?:\/[a-z0-9-]+)?)/', (string) file_get_contents( $file ), $matches );
			$this->assertNotEmpty( $matches[1], basename( $file ) . ' has no blocks' );

			foreach ( $matches[1] as $name ) {
				// Block comments omit the "core/" prefix for core blocks.
				if ( false === strpos( $name, '/' ) ) {
					$name = 'core/' . $name;
				}
				$this->assertMatchesRegularExpression( '#^(core|wee)/#', $name, basename( $file ) );
			}
		}
	}

	public function test_theme_is_active_and_declares_wee_builder_support(): void {
		$this->assertSame( 'weelloow', get_stylesheet() );
		$this->assertSame( 'weelloow', get_template() );
		$this->assertFalse( wp_is_block_theme() );

		remove_theme_support( 'wee-builder' );
		$this->assertNotFalse( has_action( 'after_setup_theme', 'weelloow_setup' ) );
		weelloow_setup();

		$support = get_theme_support( 'wee-builder' );
		$this->assertTrue( $support[0]['global_styles'] );
		$this->assertTrue( $support[0]['templates'] );
	}

	public function test_style_css_header(): void {
		$theme = wp_get_theme( 'weelloow' );

		$this->assertSame( 'WeellooW', $theme->get( 'Name' ) );
		$this->assertSame( '8.1', $theme->get( 'RequiresPHP' ) );
		$this->assertSame( '7.0', $theme->get( 'RequiresWP' ) );
		$this->assertSame( 'weelloow', $theme->get( 'TextDomain' ) );
		// wee-patch-1431: WP_Theme::get() has no License header, so read style.css.
		$this->assertSame( 'GPL-2.0-or-later', get_file_data( $theme->get_stylesheet_directory() . '/style.css', array( 'license' => 'License' ) )['license'] );
	}

	public function test_should_show_for_admin_when_builder_missing(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		$this->assertTrue( PluginPrompt::should_show( false ) );
		$this->assertFalse( PluginPrompt::should_show( true ) );
	}

	public function test_should_not_show_for_subscriber(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'subscriber' ) ) );

		$this->assertFalse( PluginPrompt::should_show( false ) );
	}

	public function test_default_detection_follows_constant(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		$this->assertSame( ! defined( 'WEE_BUILDER_VERSION' ), PluginPrompt::should_show() );
	}

	public function test_render_prints_install_link_only_when_shown(): void {
		wp_set_current_user( self::factory()->user->create( array( 'role' => 'administrator' ) ) );

		ob_start();
		PluginPrompt::render( false );
		$html = ob_get_clean();

		$url = esc_url( admin_url( 'plugin-install.php?s=wee-builder&tab=search&type=term' ) );
		$this->assertStringContainsString( 'notice-info', $html );
		$this->assertStringContainsString( 'href="' . $url . '"', $html );
		$this->assertStringNotContainsString( '<script', $html );

		ob_start();
		PluginPrompt::render( true );
		$this->assertSame( '', ob_get_clean() );
	}
}
