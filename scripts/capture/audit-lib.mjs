/**
 * wee-patch-1080: the audit checks. Every check returns rows { s: 'PASS'|'FAIL'|'WARN', c: check name, d: detail }.
 * Browser checks use only fetch() inside page.evaluate(), so the same code runs in Playwright and in any page-driving tool.
 *
 * Covered:  repos (versions, stray files, duplicate patch numbers, changelog entry)
 *           admin   (every WeellooW / Wee admin screen and its inner links: status, PHP errors, blank page, "not allowed")
 *           editor  (for each template or layout: the editor render shows the content of the page it was opened from)
 * NOT covered: browser console errors, visual layout, PHP test suites, cross-browser passes.
 */
import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';

const HOME = process.env.HOME || '.';
const REPOS = [ 'weelloow', 'wee-builder', 'wee-builder-pro', 'wee-core', 'wee-white-label' ];
const SKIP_DIRS = new Set( [ 'node_modules', 'vendor', '.git', '.patch-backups', 'test-full', 'dist' ] );
const STRAY = /\.(bak|orig|rej|tmp|log)$/i;

const walk = ( dir, out = [] ) => {
	for ( const e of readdirSync( dir, { withFileTypes: true } ) ) {
		if ( SKIP_DIRS.has( e.name ) ) continue;
		const p = path.join( dir, e.name );
		if ( e.isDirectory() ) walk( p, out ); else out.push( p );
	}
	return out;
};

export function repoChecks( desktop = path.join( HOME, 'Desktop' ) ) {
	const rows = []; const versions = {};
	for ( const r of REPOS ) {
		const dir = path.join( desktop, r );
		if ( ! existsSync( dir ) ) { rows.push( { s: 'FAIL', c: 'repos', d: r + ': folder missing' } ); continue; }
		const main = r === 'weelloow' ? 'style.css' : readdirSync( dir ).find( ( f ) => f === r + '.php' );
		const head = main ? ( readFileSync( path.join( dir, main ), 'utf8' ).match( /^[ \t*]*Version:\s*([0-9][^\s]*)/m ) || [] )[ 1 ] : null;
		const constFile = r === 'weelloow' ? 'functions.php' : main;
		const konst = constFile ? ( readFileSync( path.join( dir, constFile ), 'utf8' ).match( /define\(\s*'[A-Z_]+_VERSION'\s*,\s*'([^']+)'/ ) || [] )[ 1 ] : null;
		const readme = existsSync( path.join( dir, 'readme.txt' ) ) ? readFileSync( path.join( dir, 'readme.txt' ), 'utf8' ) : '';
		const stable = ( readme.match( /Stable tag:\s*(\S+)/ ) || [] )[ 1 ];
		const pkgFile = path.join( dir, 'package.json' );
		const pkg = existsSync( pkgFile ) ? JSON.parse( readFileSync( pkgFile, 'utf8' ) ).version : head;
		versions[ r ] = head;
		const same = [ head, konst, stable, pkg ].every( ( v ) => v && v === head );
		rows.push( { s: same ? 'PASS' : 'FAIL', c: 'repos', d: `${ r } version header ${ head } / constant ${ konst } / readme ${ stable } / package ${ pkg }` } );
		const hasEntry = new RegExp( '^= ' + String( head ).replace( /\./g, '\\.' ) + ' =', 'm' ).test( readme );
		rows.push( { s: hasEntry ? 'PASS' : 'FAIL', c: 'repos', d: `${ r } changelog has an entry for ${ head }` } );
		const stray = walk( dir ).filter( ( f ) => STRAY.test( f ) ).map( ( f ) => path.relative( dir, f ) );
		rows.push( { s: stray.length ? 'FAIL' : 'PASS', c: 'repos', d: `${ r } stray .bak/.orig/.rej/.tmp/.log files: ${ stray.length ? stray.slice( 0, 5 ).join( ', ' ) : 'none' }` } );
	}
	const all = new Set( Object.values( versions ) );
	rows.push( { s: all.size === 1 ? 'PASS' : 'FAIL', c: 'repos', d: 'one version across the family: ' + [ ...all ].join( ', ' ) } );
	const pdir = path.join( desktop, 'weelloow', '.patch-backups' );
	if ( existsSync( pdir ) ) {
		const seen = {};
		for ( const f of readdirSync( pdir ) ) { const m = f.match( /^(\d+)-.*\.py$/ ); if ( m ) ( seen[ m[ 1 ] ] = seen[ m[ 1 ] ] || [] ).push( f ); }
		const dups = Object.entries( seen ).filter( ( [ , v ] ) => v.length > 1 ).map( ( [ k ] ) => k );
		rows.push( { s: dups.length ? 'WARN' : 'PASS', c: 'repos', d: 'patch numbers used twice: ' + ( dups.join( ', ' ) || 'none' ) + ' (history; new patches must not repeat a number)' } );
	}
	return rows;
}

/** Runs in the page (signed in as an admin). */
export async function adminChecks( page, site ) {
	const res = await page.evaluate( async ( site ) => {
		const base = site + '/wp-admin/';
		const skip = /logout|_wpnonce|action=(delete|trash|untrash|activate|deactivate)|#|javascript:|page=wee-editor|post-new|\.php\?.*download/i;
		const bad = /(Warning|Notice|Deprecated|Fatal error|Parse error)\b[^<]{0,200}\bon line \d+|Sorry, you are not allowed|critical error on this website|Uncaught \w*(Error|Exception)/i;
		const clean = ( html ) => html.replace( /<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ' );
		const links = ( html, sel ) => [ ...new DOMParser().parseFromString( html, 'text/html' ).querySelectorAll( sel ) ]
			.map( ( a ) => a.getAttribute( 'href' ) ).filter( ( h ) => h && ! skip.test( h ) )
			.map( ( h ) => { try { return new URL( h, base ).href; } catch ( e ) { return ''; } } ).filter( ( h ) => h.startsWith( base ) );
		const get = async ( u ) => { try { const x = await fetch( u, { credentials: 'same-origin' } ); return { s: x.status, t: await x.text() }; } catch ( e ) { return { s: 0, t: String( e ) }; } };
		const top = await get( base );
		const ours = [ ...new Set( links( top.t, '#adminmenu a[href]' ) ) ].filter( ( u ) => /page=(wee|weelloow)|post_type=(wee|weelloow)|weelloow/i.test( u ) );
		const queue = [ ...ours ]; const seen = new Set(); const rows = [];
		while ( queue.length && seen.size < 90 ) {
			const u = queue.shift(); if ( seen.has( u ) ) continue; seen.add( u );
			const r = await get( u ); const txt = clean( r.t );
			const m = txt.match( bad );
			const problem = r.s >= 400 || r.s === 0 ? 'HTTP ' + r.s : m ? m[ 0 ].slice( 0, 90 ) : txt.replace( /<[^>]+>/g, '' ).trim().length < 400 ? 'page is blank or nearly empty' : '';
			rows.push( { u, problem } );
			for ( const n of links( r.t, '.wee-adm-screen a[href]' ) ) if ( ! seen.has( n ) && /page=(wee|weelloow)|post_type=(wee|weelloow)/i.test( n ) ) queue.push( n );
		}
		return rows;
	}, site );
	const short = ( u ) => u.replace( /^.*\/wp-admin\//, '' );
	const rows = res.map( ( r ) => ( { s: r.problem ? 'FAIL' : 'PASS', c: 'admin', d: short( r.u ) + ( r.problem ? '  <-- ' + r.problem : '' ) } ) );
	if ( ! res.length ) rows.push( { s: 'FAIL', c: 'admin', d: 'no WeellooW admin menu links found (not signed in?)' } );
	return rows;
}

/** Runs in the page: for each template or layout, the editor render must show the content of the page it was opened from. */
export async function editorChecks( page, site ) {
	return page.evaluate( async ( site ) => {
		const rows = []; const J = async ( u ) => { try { const x = await fetch( u, { credentials: 'same-origin' } ); return x.ok ? await x.json() : null; } catch ( e ) { return null; } };
		const dec = ( s ) => { const t = document.createElement( 'textarea' ); t.innerHTML = s; return t.value.trim(); };
		const types = await J( site + '/wp-json/wp/v2/types' ) || {};
		const skipT = [ 'attachment', 'wp_block', 'wp_template', 'wp_template_part', 'wp_navigation', 'wp_font_family', 'wp_font_face', 'wp_global_styles', 'nav_menu_item' ];
		const doneTemplates = new Set();
		for ( const t of Object.values( types ) ) {
			if ( ! t.rest_base || skipT.includes( t.slug ) ) continue;
			const items = await J( site + '/wp-json/wp/v2/' + t.rest_base + '?per_page=4&_fields=id,link,title' );
			if ( ! items || ! items.length ) { rows.push( { s: 'WARN', c: 'editor', d: t.slug + ': no published items to test' } ); continue; }
			let own = 0;
			for ( const it of items ) {
				const html = await fetch( it.link, { credentials: 'same-origin' } ).then( ( r ) => r.text() ).catch( () => '' );
				const doc = new DOMParser().parseFromString( html, 'text/html' );
				const a = doc.querySelector( '#wp-admin-bar-wee-builder-edit-template > a' ) || doc.querySelector( '#wp-admin-bar-wee-builder-edit > a' );
				const title = dec( it.title.rendered );
				if ( ! a ) { rows.push( { s: 'WARN', c: 'editor', d: `${ t.slug } "${ title }": no Edit with Wee-Builder button on the public page` } ); continue; }
				const href = a.getAttribute( 'href' ).replace( /&amp;/g, '&' );
				const tpl = ( href.match( /post=(\d+)/ ) || [] )[ 1 ]; const viaTemplate = /wee_preview=/.test( href );
				if ( viaTemplate ) { if ( doneTemplates.has( tpl ) ) continue; doneTemplates.add( tpl ); } else if ( ++own > 2 ) continue;
				const ed = await fetch( href, { credentials: 'same-origin' } ).then( ( r ) => r.text() ).catch( () => '' );
				const cfgText = ( ed.match( /window\.weeEditorConfig\s*=\s*(\{[\s\S]*?\});\s*(?:<\/script>|window\.|\n)/ ) || [] )[ 1 ];
				let cfg = null; try { cfg = JSON.parse( cfgText ); } catch ( e ) { /* reported below */ }
				const label = `${ t.slug } "${ title }" via ${ viaTemplate ? 'template ' + tpl : 'its own layout' }`;
				if ( ! cfg ) { rows.push( { s: 'FAIL', c: 'editor', d: label + ': the editor page did not load (no editor config)' } ); continue; }
				const root = String( cfg.restRoot ).replace( /\/$/, '' ); const h = { 'X-WP-Nonce': cfg.nonce, 'Content-Type': 'application/json' };
				const d = await fetch( root + '/wee-builder/v1/document/' + cfg.postId, { credentials: 'same-origin', headers: h } ).then( ( r ) => r.json() ).catch( () => null );
				const r = d && d.tree ? await fetch( root + '/wee-builder/v1/render', { method: 'POST', credentials: 'same-origin', headers: h, body: JSON.stringify( { post_id: cfg.postId, tree: d.tree } ) } ).then( ( x ) => x.json() ).catch( () => null ) : null;
				if ( ! r || typeof r.html !== 'string' ) { rows.push( { s: 'FAIL', c: 'editor', d: label + ': the editor could not render the layout' } ); continue; }
				const txt = dec( r.html.replace( /<[^>]+>/g, ' ' ) ).replace( /\s+/g, ' ' );
				const squash = ( x ) => x.replace( /\s+/g, '' ); const flat = squash( txt );
				if ( viaTemplate ) {
					rows.push( { s: flat.includes( squash( title ) ) ? 'PASS' : 'FAIL', c: 'editor', d: label + ( flat.includes( squash( title ) ) ? ': editor shows this page\'s title' : ': editor does NOT show this page\'s title (it previews another post)' ) } );
				} else {
					const h1 = ( doc.querySelector( 'h1' ) || {} ).textContent; const want = h1 ? h1.replace( /\s+/g, ' ' ).trim() : '';
					if ( txt.length < 200 ) rows.push( { s: 'WARN', c: 'editor', d: label + ': layout is empty (nothing built yet)' } );
					else if ( want ) rows.push( { s: flat.includes( squash( want ) ) ? 'PASS' : 'FAIL', c: 'editor', d: label + ( flat.includes( squash( want ) ) ? ': editor shows the page heading' : ': editor does NOT show the page heading "' + want.slice( 0, 50 ) + '"' ) } );
					else rows.push( { s: 'PASS', c: 'editor', d: label + ': layout renders (' + txt.length + ' characters of text)' } );
				}
			}
		}
		return rows;
	}, site );
}
