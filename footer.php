<?php
/**
 * Document end for plugin templates (see inc/ClassicTheme.php).
 *
 * @package Weelloow
 */

defined( 'ABSPATH' ) || exit;

echo \Weelloow\ClassicTheme::part( 'footer' ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- rendered blocks.
?>
</div>
<?php wp_footer(); ?>
</body>
</html>
