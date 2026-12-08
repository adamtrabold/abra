<?php
/**
 * Title: Example Hero
 * Slug: abra/example-hero
 * Description: A minimal hero section. Customize or delete.
 * Categories: abra
 * Keywords: hero, banner, heading
 */
?>
<!-- Customize this pattern or use it as reference. Delete when done. -->
<!-- wp:group {"align":"full","layout":{"type":"constrained"}} -->
<div class="wp-block-group alignfull">
	<!-- wp:heading {"level":1} -->
	<h1 class="wp-block-heading"><?php echo esc_html__( 'Your Heading Here', 'abra' ); ?></h1>
	<!-- /wp:heading -->
	<!-- wp:paragraph -->
	<p><?php echo esc_html__( 'Your supporting text here.', 'abra' ); ?></p>
	<!-- /wp:paragraph -->
	<!-- wp:buttons -->
	<div class="wp-block-buttons">
		<!-- wp:button -->
		<div class="wp-block-button"><a class="wp-block-button__link wp-element-button"><?php echo esc_html__( 'Call to Action', 'abra' ); ?></a></div>
		<!-- /wp:button -->
	</div>
	<!-- /wp:buttons -->
</div>
<!-- /wp:group -->
