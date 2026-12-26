<?php
/**
 * Document start for plugin templates (see inc/ClassicTheme.php).
 *
 * @package Weelloow
 */

defined( 'ABSPATH' ) || exit;

// Rendered before wp_head so the block styles land in the head.
$weelloow_header = \Weelloow\ClassicTheme::part( 'header' );
\Weelloow\ClassicTheme::part( 'footer' );
?><!DOCTYPE html>
<html <?php language_attributes(); ?>>
<head>
<meta charset="<?php bloginfo( 'charset' ); ?>">
<meta name="viewport" content="width=device-width, initial-scale=1">
<?php wp_head(); ?>
</head>
<body <?php body_class(); ?>>
<?php wp_body_open(); ?>
<?php // wee-patch-1294: block templates get this link from WordPress; plugin templates need it here. ?>
<style>.wee-skip{position:absolute;left:-9999px}.wee-skip:focus{left:8px;top:8px;z-index:100000;padding:12px 16px;background:#fff;color:#000}</style>
<a class="wee-skip skip-link" href="#wee-content"><?php esc_html_e( 'Skip to content', 'weelloow' ); ?></a>
<div class="wp-site-blocks">
<?php
echo $weelloow_header; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- rendered blocks.
echo '<span id="wee-content" tabindex="-1" style="position:absolute;margin:0"></span>';
