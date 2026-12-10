QUnit.assert.approximately = function ( actual, expected, epsilon, message ) {
	this.pushResult( {
		result: Math.abs( actual - expected ) <= epsilon,
		actual,
		expected,
		message
	} );
};

QUnit.module( 'RangeFix', ( hooks ) => {
	let container, text1, text2, text3;

	/**
	 * Run a callback with both native functions reported as broken, so the fallback code runs.
	 *
	 * @param {Function} callback
	 */
	function withFallback( callback ) {
		const isBrokenOriginal = RangeFix.isBroken;
		RangeFix.isBroken = () => ( { getClientRects: true, getBoundingClientRect: true } );
		try {
			callback();
		} finally {
			RangeFix.isBroken = isBrokenOriginal;
		}
	}

	hooks.beforeEach( () => {
		container = document.createElement( 'div' );
		container.style.cssText = 'position: absolute; left: -9999px; top: -9999px; width: 200px; font-size: 16px; line-height: 1.5;';
		text1 = document.createTextNode( 'Hello world!' );
		text2 = document.createTextNode( ' This is a second line.' );
		text3 = document.createTextNode( 'And a third one.' );

		container.appendChild( text1 );
		container.appendChild( document.createElement( 'br' ) );
		container.appendChild( text2 );
		container.appendChild( document.createElement( 'br' ) );
		container.appendChild( text3 );

		document.body.appendChild( container );
	} );

	hooks.afterEach( () => {
		document.body.removeChild( container );
	} );

	QUnit.test( 'RangeFix.isBroken returns expected structure', ( assert ) => {
		const broken = RangeFix.isBroken();
		assert.true( 'getClientRects' in broken, 'has getClientRects property' );
		assert.true( 'getBoundingClientRect' in broken, 'has getBoundingClientRect property' );
		assert.strictEqual( typeof broken.getClientRects, 'boolean', 'getClientRects is boolean' );
		assert.strictEqual( typeof broken.getBoundingClientRect, 'boolean', 'getBoundingClientRect is boolean' );
	} );

	QUnit.test( 'RangeFix functions work when called without RangeFix as this', ( assert ) => {
		const { getClientRects, getBoundingClientRect } = RangeFix;
		const range = document.createRange();
		range.setStart( text1, 0 );
		range.setEnd( text3, text3.length );

		assert.true( getClientRects( range ).length > 0, 'getClientRects returns rects' );
		assert.true( getBoundingClientRect( range ).width > 0, 'getBoundingClientRect returns a rect' );
	} );

	QUnit.test( 'RangeFix.getClientRects matches native output for a range in one text node', ( assert ) => {
		const range = document.createRange();
		range.setStart( text1, 0 );
		range.setEnd( text1, text1.length );
		const nativeRects = range.getClientRects();

		function assertRectsMatch( fixedRects, mode ) {
			assert.strictEqual( fixedRects.length, nativeRects.length, mode + ': rect count matches' );
			for ( let i = 0; i < fixedRects.length; i++ ) {
				for ( const prop of [ 'top', 'left', 'width', 'height' ] ) {
					assert.approximately( fixedRects[ i ][ prop ], nativeRects[ i ][ prop ], 1, mode + ': rect ' + i + ' ' + prop + ' matches' );
				}
			}
		}

		assertRectsMatch( RangeFix.getClientRects( range ), 'detected' );
		withFallback( () => assertRectsMatch( RangeFix.getClientRects( range ), 'fallback' ) );
	} );

	QUnit.test( 'RangeFix.getBoundingClientRect returns consistent bounding box', ( assert ) => {
		const range = document.createRange();
		range.setStart( text1, 0 );
		range.setEnd( text3, text3.length );

		const rect = RangeFix.getBoundingClientRect( range );

		assert.true( !!rect, 'bounding rect exists' );
		assert.true( 'top' in rect && 'left' in rect && 'width' in rect && 'height' in rect, 'rect has expected properties' );
		assert.true( rect.width > 0, 'width > 0' );
		assert.true( rect.height > 0, 'height > 0' );
	} );

	QUnit.test( 'RangeFix.getBoundingClientRect returns null for a range with no rects', ( assert ) => {
		const hiddenNode = document.createElement( 'div' );
		hiddenNode.style.display = 'none';
		hiddenNode.textContent = 'Hidden';
		container.appendChild( hiddenNode );

		const range = document.createRange();
		range.selectNodeContents( hiddenNode );

		assert.strictEqual( RangeFix.getBoundingClientRect( range ), null, 'rect is null' );
	} );

	QUnit.test( 'RangeFix.getBoundingClientRect returns a rect for a collapsed range in text', ( assert ) => {
		const range = document.createRange();
		range.setStart( text1, 1 );
		range.setEnd( text1, 1 );

		const rect = RangeFix.getBoundingClientRect( range );

		assert.notStrictEqual( rect, null, 'rect is not null' );
		assert.true( rect.height > 0, 'height > 0' );
	} );

	QUnit.test( 'RangeFix.isBroken removes its test nodes and retries after an error', async ( assert ) => {
		// Load a new copy in a frame, because isBroken caches its result
		const frame = document.createElement( 'iframe' );
		document.body.appendChild( frame );
		const frameWindow = frame.contentWindow;
		const frameDocument = frame.contentDocument;
		await new Promise( ( resolve, reject ) => {
			const script = frameDocument.createElement( 'script' );
			script.src = document.querySelector( 'script[src*="rangefix.js"]' ).src;
			script.onload = resolve;
			script.onerror = reject;
			frameDocument.head.appendChild( script );
		} );

		const getClientRectsOriginal = frameWindow.Range.prototype.getClientRects;
		frameWindow.Range.prototype.getClientRects = () => {
			throw new Error( 'Test error' );
		};
		assert.throws( () => frameWindow.RangeFix.isBroken(), /Test error/, 'error propagates' );
		frameWindow.Range.prototype.getClientRects = getClientRectsOriginal;

		assert.strictEqual( frameDocument.body.children.length, 0, 'test nodes are removed' );
		assert.strictEqual( typeof frameWindow.RangeFix.isBroken().getClientRects, 'boolean', 'next call runs the checks again' );
		frame.remove();
	} );

	QUnit.test( 'RangeFix.getClientRects returns multiple rects across lines', ( assert ) => {
		const range = document.createRange();
		range.setStart( text1, 0 );
		range.setEnd( text3, text3.length );

		const rects = RangeFix.getClientRects( range );
		assert.true( rects.length >= 2, 'returns multiple rects for multi-line content' );
	} );

	QUnit.test( 'RangeFix.getBoundingClientRect collapses rects properly', ( assert ) => {
		const range = document.createRange();
		range.setStart( text1, 2 );
		range.setEnd( text3, text3.length );

		const rect = RangeFix.getBoundingClientRect( range );
		const rects = RangeFix.getClientRects( range );

		const expectedLeft = Math.min( ...Array.from( rects, ( r ) => r.left ) );
		const expectedTop = Math.min( ...Array.from( rects, ( r ) => r.top ) );
		const expectedRight = Math.max( ...Array.from( rects, ( r ) => r.right ) );
		const expectedBottom = Math.max( ...Array.from( rects, ( r ) => r.bottom ) );

		assert.approximately( rect.left, expectedLeft, 1, 'left is min(lefts)' );
		assert.approximately( rect.top, expectedTop, 1, 'top is min(tops)' );
		assert.approximately( rect.right, expectedRight, 1, 'right is max(rights)' );
		assert.approximately( rect.bottom, expectedBottom, 1, 'bottom is max(bottoms)' );
		assert.approximately( rect.width, expectedRight - expectedLeft, 1, 'width is correct' );
		assert.approximately( rect.height, expectedBottom - expectedTop, 1, 'height is correct' );
	} );

	QUnit.test( 'RangeFix.getClientRects fallback handles more than 1024 rects', ( assert ) => {
		const narrowNode = document.createElement( 'div' );
		narrowNode.style.width = '1px';
		narrowNode.textContent = Array( 1500 ).fill( 'a' ).join( ' ' );
		container.appendChild( narrowNode );

		const range = document.createRange();
		range.selectNodeContents( narrowNode );
		const nativeRectCount = range.getClientRects().length;

		withFallback( () => {
			const rects = RangeFix.getClientRects( range );
			assert.true( nativeRectCount > 1024, 'native rect count exceeds 1024' );
			assert.strictEqual( rects.length, nativeRectCount, 'fallback returns all rects' );
		} );
	} );

	QUnit.test( 'RangeFix.getClientRects fallback matches native output for a range across nested nodes', ( assert ) => {
		const paragraph = document.createElement( 'p' );
		paragraph.innerHTML = 'Start text <span>middle text <em>end text which wraps</em> after</span>';
		container.appendChild( paragraph );
		const startText = paragraph.firstChild;
		const endText = paragraph.querySelector( 'em' ).firstChild;

		// The end is two levels below the common ancestor, so the fallback walks up two levels
		const range = document.createRange();
		range.setStart( startText, 2 );
		range.setEnd( endText, 15 );

		function sortedRects( rects ) {
			return Array.from( rects, ( rect ) => [ rect.top, rect.left, rect.width, rect.height ] )
				.map( ( values ) => values.map( Math.round ) )
				.sort( ( a, b ) => a[ 0 ] - b[ 0 ] || a[ 1 ] - b[ 1 ] );
		}

		const nativeRects = sortedRects( range.getClientRects() );
		withFallback( () => {
			const fallbackRects = sortedRects( RangeFix.getClientRects( range ) );
			assert.deepEqual( fallbackRects, nativeRects, 'fallback rects match native rects' );
		} );
	} );
} );
