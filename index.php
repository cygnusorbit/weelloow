<?php
/**
 * Fallback only: inc/ClassicTheme.php renders template-blocks/ instead.
 *
 * @package Weelloow
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>
<main class="wp-block-group">
<?php
while ( have_posts() ) {
	the_post();
	the_content();
}
?>
</main>
<?php
get_footer();
