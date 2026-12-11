<?php
require_once dirname( __DIR__ ) . "/wee-builder.php";
add_action( "wee_builder_register_elements", array( WeeBuilder\Elements\Registry::class, "register_core" ), 5 );
$reg = WeeBuilder\Elements\Registry::instance();
file_put_contents( __DIR__ . '/gen-elements.json', wp_json_encode( WeeBuilder\Admin\EditorConfig::elements( $reg ) ) );
$h = array();
foreach ( $reg->all() as $t => $e ) {
	$h[ $t ] = array( 'allowedChildren' => $e->allowed_children(), 'explicitParentOnly' => $e->explicit_parent_only(), 'childWrapper' => $e->child_wrapper() );
}
file_put_contents( __DIR__ . '/gen-hier.json', wp_json_encode( $h ) );
