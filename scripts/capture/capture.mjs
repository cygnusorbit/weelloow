#!/usr/bin/env node
/**
 * wee-patch-442: capture a site (any URL) for cloning and for before/after proof.
 *
 *   node capture.mjs <url> [options]
 *
 * Saves, per browser / page / width / colour scheme:
 *   <out>/<name>/<browser>/<page>/<width>-<scheme>.png        full page
 *   <out>/<name>/<browser>/<page>/<width>-<scheme>-fold.png   above the fold
 *   <out>/<name>/<browser>/<page>/hover/<n>-<selector>-(before|after).png   (1440 light only)
 * and  <out>/<name>/site-spec.json  (computed fonts, colours, sections, headings, buttons, CSS variables)
 *      <out>/<name>/report.json     (files, console errors, failed requests, horizontal overflow per shot)
 *      <out>/<name>/index.html      (contact sheet to review everything side by side)
 *
 * Options
 *   --out <dir>          output folder (default ./captures)
 *   --name <slug>        folder name (default: the host name)
 *   --pages <a,b>        paths on the same host (default /)
 *   --browsers <list>    chromium, firefox, webkit (Safari engine), msedge (needs Edge installed) (default chromium)
 *   --widths <list>      default 1440,768,390
 *   --schemes <list>     default light,dark
 *   --theme-attr <attr>  also set this attribute on <html> to the scheme (for sites that use data-theme="dark")
 *   --hover <selectors>  comma list, e.g. "a.btn,button,nav a" (first 3 visible matches of each)
 *   --max-height <px>    cut very long full-page shots (default 14000)
 *   --wait <ms>          settle time after load and scroll (default 900)
 *   --no-spec            skip site-spec.json
 *
 * Needs Playwright:  cd scripts/capture && npm install && npx playwright install chromium firefox webkit
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

export function parseArgs( argv ) {
	const o = { _: [] };
	for ( let i = 0; i < argv.length; i++ ) {
		const a = argv[ i ];
		if ( a.startsWith( '--' ) ) {
			const k = a.slice( 2 );
			const next = argv[ i + 1 ];
			if ( next === undefined || next.startsWith( '--' ) ) {
				o[ k ] = true;
			} else {
				o[ k ] = next;
				i++;
			}
		} else {
			o._.push( a );
		}
	}
	return o;
}

export const slug = ( s ) => String( s ).toLowerCase().replace( /[^a-z0-9]+/g, '-' ).replace( /^-+|-+$/g, '' );
export const pageSlug = ( p ) => slug( p ) || 'home';
const list = ( v, d ) => ( typeof v === 'string' ? v.split( ',' ).map( ( x ) => x.trim() ).filter( Boolean ) : d );

/** Runs inside the page: everything a clone needs to know about the look. */
function readSpec() {
	const cs = ( el ) => getComputedStyle( el );
	const count = ( map, key ) => { if ( key ) { map[ key ] = ( map[ key ] || 0 ) + 1; } };
	const top = ( map, n ) => Object.entries( map ).sort( ( a, b ) => b[ 1 ] - a[ 1 ] ).slice( 0, n ).map( ( [ value, uses ] ) => ( { value, uses } ) );
	const visible = ( el ) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
	const txt = ( el ) => ( el.textContent || '' ).replace( /\s+/g, ' ' ).trim().slice( 0, 60 );
	const type = ( el ) => { const s = cs( el ); return { fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, lineHeight: s.lineHeight, letterSpacing: s.letterSpacing, textTransform: s.textTransform, color: s.color }; };

	const fonts = {}, colors = {}, backgrounds = {};
	const all = Array.from( document.querySelectorAll( 'body *' ) ).slice( 0, 4000 );
	for ( const el of all ) {
		if ( ! visible( el ) ) { continue; }
		const s = cs( el );
		if ( ( el.textContent || '' ).trim() ) { count( fonts, s.fontFamily.split( ',' )[ 0 ].replace( /["']/g, '' ).trim() ); count( colors, s.color ); }
		if ( s.backgroundColor && s.backgroundColor !== 'rgba(0, 0, 0, 0)' ) { count( backgrounds, s.backgroundColor ); }
	}

	const root = document.querySelector( 'main' ) || document.body;
	const holders = [ ...Array.from( document.body.children ), ...( root !== document.body ? Array.from( root.children ) : [] ) ];
	const sections = holders.filter( ( el ) => visible( el ) && ! /^(SCRIPT|STYLE|LINK|NOSCRIPT)$/.test( el.tagName ) ).map( ( el ) => {
		const r = el.getBoundingClientRect(); const s = cs( el );
		return { tag: el.tagName.toLowerCase(), id: el.id || null, class: ( el.className && el.className.baseVal === undefined ? String( el.className ) : '' ).slice( 0, 120 ), top: Math.round( r.top + scrollY ), height: Math.round( r.height ), background: s.backgroundColor, color: s.color, padding: s.padding, text: txt( el ) };
	} );

	const headings = {};
	for ( const tag of [ 'h1', 'h2', 'h3', 'h4', 'h5', 'h6' ] ) {
		const el = Array.from( document.querySelectorAll( tag ) ).find( visible );
		if ( el ) { headings[ tag ] = { text: txt( el ), ...type( el ) }; }
	}

	const buttons = Array.from( document.querySelectorAll( 'a[class*="btn"],a[class*="button"],button,[role="button"],input[type="submit"]' ) ).filter( visible ).slice( 0, 8 ).map( ( el ) => {
		const s = cs( el );
		return { text: txt( el ), ...type( el ), background: s.backgroundColor, borderRadius: s.borderRadius, border: s.border, padding: s.padding, boxShadow: s.boxShadow, transition: s.transition };
	} );

	const link = Array.from( document.querySelectorAll( 'p a, li a' ) ).find( visible );
	const vars = {};
	for ( const sheet of Array.from( document.styleSheets ) ) {
		let rules; try { rules = sheet.cssRules; } catch ( e ) { continue; }
		for ( const rule of Array.from( rules || [] ) ) {
			if ( rule.style && rule.selectorText && /(:root|\[data-theme|\.dark|\.light|html)/.test( rule.selectorText ) ) {
				for ( const name of Array.from( rule.style ) ) {
					if ( name.startsWith( '--' ) ) { vars[ rule.selectorText + ' { ' + name ] = rule.style.getPropertyValue( name ).trim(); }
				}
			}
		}
	}

	return {
		title: document.title, lang: document.documentElement.lang,
		viewportMeta: ( document.querySelector( 'meta[name=viewport]' ) || {} ).content || null,
		bodyType: type( document.body ), bodyBackground: cs( document.body ).backgroundColor,
		fonts: top( fonts, 8 ), textColors: top( colors, 10 ), backgroundColors: top( backgrounds, 10 ),
		sections, headings, buttons, link: link ? { text: txt( link ), color: cs( link ).color, textDecoration: cs( link ).textDecoration } : null,
		cssVariables: vars,
	};
}

async function settle( page, wait ) {
	try { await page.waitForLoadState( 'networkidle', { timeout: 10000 } ); } catch ( e ) { /* long polling sites never go idle */ }
	await page.evaluate( async () => {
		await new Promise( ( resolve ) => {
			let y = 0; const step = Math.max( 300, innerHeight * 0.7 );
			const timer = setInterval( () => { scrollBy( 0, step ); y += step; if ( y >= document.documentElement.scrollHeight + step ) { clearInterval( timer ); resolve(); } }, 120 );
			setTimeout( () => { clearInterval( timer ); resolve(); }, 20000 );
		} );
		scrollTo( 0, 0 );
	} );
	await page.waitForTimeout( wait );
}

async function main() {
	const args = parseArgs( process.argv.slice( 2 ) );
	const target = args._[ 0 ];
	if ( ! target ) {
		console.error( 'Usage: node capture.mjs <url> [--pages /,/about] [--browsers chromium,firefox,webkit] [--hover "a.btn,button"] [--theme-attr data-theme] [--out ./captures]' );
		process.exit( 1 );
	}

	let pw;
	try { pw = await import( 'playwright' ); } catch ( e ) {
		console.error( 'Playwright is not installed. Run once:\n  cd scripts/capture && npm install && npx playwright install chromium firefox webkit' );
		process.exit( 2 );
	}

	const base = new URL( target );
	const name = typeof args.name === 'string' ? slug( args.name ) : slug( base.host );
	const outDir = path.resolve( typeof args.out === 'string' ? args.out : 'captures', name );
	const pages = list( args.pages, [ base.pathname || '/' ] );
	const browsers = list( args.browsers, [ 'chromium' ] );
	const widths = list( args.widths, [ '1440', '768', '390' ] ).map( Number ).filter( ( n ) => n > 0 );
	const schemes = list( args.schemes, [ 'light', 'dark' ] );
	const themeAttr = typeof args[ 'theme-attr' ] === 'string' ? args[ 'theme-attr' ] : '';
	const hover = list( args.hover, [] );
	const maxHeight = Number( args[ 'max-height' ] ) || 14000;
	const wait = Number( args.wait ) || 900;
	const heights = { 1440: 900, 768: 1024, 390: 844 };

	const report = { url: target, when: new Date().toISOString(), shots: [] };
	const spec = { url: target, when: report.when, pages: {} };
	let specDone = false;

	for ( const browserName of browsers ) {
		const engine = browserName === 'msedge' ? pw.chromium : pw[ browserName ];
		if ( ! engine ) { console.error( 'Unknown browser: ' + browserName ); continue; }
		let browser;
		try { browser = await engine.launch( browserName === 'msedge' ? { channel: 'msedge' } : {} ); } catch ( e ) {
			console.error( `Cannot start ${ browserName }: ${ String( e.message ).split( '\n' )[ 0 ] }\n  Try: npx playwright install ${ browserName }` );
			report.shots.push( { browser: browserName, error: 'launch failed' } );
			continue;
		}

		for ( const pagePath of pages ) {
			const url = new URL( pagePath, base ).toString();
			const dir = path.join( outDir, browserName, pageSlug( pagePath ) );
			await mkdir( dir, { recursive: true } );

			for ( const scheme of schemes ) {
				for ( const width of widths ) {
					const context = await browser.newContext( { viewport: { width, height: heights[ width ] || 900 }, colorScheme: scheme, deviceScaleFactor: 1 } );
					const page = await context.newPage();
					const errors = [], failed = [];
					page.on( 'console', ( m ) => { if ( m.type() === 'error' ) { errors.push( m.text().slice( 0, 300 ) ); } } );
					page.on( 'pageerror', ( e ) => errors.push( 'pageerror: ' + String( e.message ).slice( 0, 300 ) ) );
					page.on( 'requestfailed', ( r ) => failed.push( r.url().slice( 0, 200 ) ) );

					const entry = { browser: browserName, page: pagePath, width, scheme };
					try {
						await page.goto( url, { waitUntil: 'load', timeout: 60000 } );
						if ( themeAttr ) { await page.evaluate( ( [ a, v ] ) => document.documentElement.setAttribute( a, v ), [ themeAttr, scheme ] ); }
						await settle( page, wait );

						const size = await page.evaluate( () => ( { scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth, height: document.documentElement.scrollHeight } ) );
						entry.horizontalOverflow = size.scrollWidth > size.clientWidth + 1;
						entry.pageHeight = size.height;

						const file = `${ width }-${ scheme }.png`;
						await page.screenshot( { path: path.join( dir, file ), fullPage: true, clip: size.height > maxHeight ? { x: 0, y: 0, width, height: maxHeight } : undefined } );
						await page.screenshot( { path: path.join( dir, `${ width }-${ scheme }-fold.png` ) } );
						entry.file = path.relative( outDir, path.join( dir, file ) );

						if ( ! specDone && args[ 'no-spec' ] !== true && width === 1440 && scheme === schemes[ 0 ] ) {
							spec.pages[ pagePath ] = await page.evaluate( readSpec );
						}

						if ( hover.length && width === 1440 && scheme === schemes[ 0 ] ) {
							await mkdir( path.join( dir, 'hover' ), { recursive: true } );
							let n = 0;
							for ( const selector of hover ) {
								const els = await page.locator( selector ).all();
								let taken = 0;
								for ( const el of els ) {
									if ( taken >= 3 || ! ( await el.isVisible().catch( () => false ) ) ) { continue; }
									const stem = path.join( dir, 'hover', `${ ++n }-${ slug( selector ).slice( 0, 30 ) }` );
									try {
										await el.scrollIntoViewIfNeeded( { timeout: 2000 } );
										await el.screenshot( { path: stem + '-before.png', timeout: 4000 } );
										await el.hover( { timeout: 2000 } );
										await page.waitForTimeout( 450 );
										await el.screenshot( { path: stem + '-after.png', timeout: 4000 } );
										taken++;
									} catch ( e ) { /* animated or detached element: skip it */ }
								}
							}
						}
					} catch ( e ) {
						entry.error = String( e.message ).split( '\n' )[ 0 ];
					}
					entry.consoleErrors = errors.slice( 0, 10 );
					entry.failedRequests = failed.slice( 0, 10 );
					report.shots.push( entry );
					console.log( `${ entry.error ? 'FAIL' : 'ok  ' } ${ browserName } ${ pagePath } ${ width } ${ scheme }${ entry.horizontalOverflow ? '  (horizontal overflow)' : '' }${ entry.error ? '  ' + entry.error : '' }` );
					await context.close();
				}
			}
		}
		specDone = specDone || Object.keys( spec.pages ).length === pages.length;
		await browser.close();
	}

	await mkdir( outDir, { recursive: true } );
	if ( args[ 'no-spec' ] !== true ) { await writeFile( path.join( outDir, 'site-spec.json' ), JSON.stringify( spec, null, 2 ) ); }
	await writeFile( path.join( outDir, 'report.json' ), JSON.stringify( report, null, 2 ) );
	await writeFile( path.join( outDir, 'index.html' ), sheet( report, name ) );

	const bad = report.shots.filter( ( s ) => s.error || s.horizontalOverflow );
	console.log( `\nDone: ${ report.shots.length } shots in ${ outDir }  (${ bad.length } with a problem)\nOpen ${ path.join( outDir, 'index.html' ) }` );
}

export function sheet( report, name ) {
	const esc = ( s ) => String( s ).replace( /[&<>"]/g, ( c ) => ( { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ c ] ) );
	const rows = report.shots.filter( ( s ) => s.file ).map( ( s ) => `<figure><figcaption>${ esc( s.browser ) } &middot; ${ esc( s.page ) } &middot; ${ s.width }px &middot; ${ esc( s.scheme ) }${ s.horizontalOverflow ? ' &middot; <b>horizontal overflow</b>' : '' }${ s.consoleErrors && s.consoleErrors.length ? ' &middot; ' + s.consoleErrors.length + ' console error(s)' : '' }</figcaption><a href="${ esc( s.file ) }"><img loading="lazy" src="${ esc( s.file ) }" alt=""></a></figure>` ).join( '\n' );
	return `<!doctype html><meta charset="utf-8"><title>${ esc( name ) } capture</title><style>body{font:14px system-ui;margin:20px;background:#f4f4f2}main{display:flex;flex-wrap:wrap;gap:16px}figure{margin:0;width:340px}figcaption{margin-bottom:4px}img{width:100%;border:1px solid #bbb;max-height:560px;object-fit:cover;object-position:top}</style><h1>${ esc( name ) }</h1><p>${ esc( report.url ) } &middot; ${ esc( report.when ) }</p><main>${ rows }</main>`;
}

import { fileURLToPath } from 'node:url';
if ( process.argv[ 1 ] && path.resolve( process.argv[ 1 ] ) === fileURLToPath( import.meta.url ) ) {
	main().catch( ( e ) => { console.error( e ); process.exit( 1 ); } );
}
