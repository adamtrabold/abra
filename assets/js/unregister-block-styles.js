/**
 * Removes core block style variations from the editor's Styles panel.
 * See functions.php section 4: the list (window.abraRemovedBlockStyles) is
 * printed there from abra_removed_block_styles(), after the
 * 'abra_removed_block_styles' filter, so PHP and the editor stay in sync.
 * Change the list there (or filter it from a child theme), not here.
 */
( function ( blocks, domReady, hooks ) {
	var remove = window.abraRemovedBlockStyles || {};

	// Core blocks register after this script loads: drop the styles as each
	// block type registers (they come from its block.json).
	hooks.addFilter( 'blocks.registerBlockType', 'abra/remove-block-styles', function ( settings, name ) {
		if ( remove[ name ] && Array.isArray( settings.styles ) ) {
			settings = Object.assign( {}, settings, {
				styles: settings.styles.filter( function ( style ) {
					return remove[ name ].indexOf( style.name ) === -1;
				} ),
			} );
		}
		return settings;
	} );

	// Styles added with registerBlockStyle() (core or plugins) once the page is ready.
	domReady( function () {
		Object.keys( remove ).forEach( function ( name ) {
			blocks.unregisterBlockStyle( name, remove[ name ] );
		} );
	} );
} )( window.wp.blocks, window.wp.domReady, window.wp.hooks );
