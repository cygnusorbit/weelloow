#!/usr/bin/env node
/**
 * wee-patch-994: capture a page for the Clone Engine, at every width and colour scheme, in a real browser.
 *
 *   node recon.mjs <url> [--widths 1440,768,390] [--schemes light,dark] [--browser chromium] [--out <dir>] [--name <slug>]
 *
 * Runs ../recon/extract.js, extract-theme.js and extract-states.js in each width x scheme and writes
 *   <out>/<name>-recon.json = { url, views: {desktop, tablet, mobile}, dark_views: {...}, theme: [...], states: [...] }
 * `views` are the light trees (the dark trees only when the light and dark pages differ in structure are kept in dark_views).
 * Post it to the abilities: recon-to-spec { capture: [desktop, tablet, mobile], theme, states } then build-clone-run { views }.
 *
 * Needs Playwright:  cd scripts/capture && npm install && npx playwright install chromium
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './capture.mjs';

const here = path.dirname( fileURLToPath( import.meta.url ) );
const NAMES = { 1440: 'desktop', 768: 'tablet', 390: 'mobile' };

const viewName = ( w, i ) => NAMES[ w ] || ( i === 0 ? 'desktop' : i === 1 ? 'tablet' : 'mobile' );

async function main() {
	const a = parseArgs( process.argv.slice( 2 ) );
	const url = a._[ 0 ];
	if ( ! url ) { console.error( 'Usage: node recon.mjs <url> [--widths 1440,768,390] [--schemes light,dark] [--out dir] [--name slug]' ); process.exit( 1 ); }
	const widths = String( a.widths || '1440,768,390' ).split( ',' ).map( ( x ) => parseInt( x, 10 ) ).filter( Boolean );
	const schemes = String( a.schemes || 'light,dark' ).split( ',' ).map( ( s ) => s.trim() ).filter( Boolean );
	const name = a.name || new URL( url ).hostname.replace( /[^a-z0-9]+/gi, '-' );
	const out = a.out || path.join( process.env.HOME || '.', 'Desktop', 'weelloow', '.patch-backups', 'recon-out' );
	const src = {};
	for ( const f of [ 'extract', 'extract-theme', 'extract-states' ] ) src[ f ] = await readFile( path.join( here, '..', 'recon', f + '.js' ), 'utf8' );
	const pw = await import( 'playwright' );
	const engine = pw[ a.browser || 'chromium' ];
	if ( ! engine ) { console.error( 'Unknown browser: ' + a.browser ); process.exit( 1 ); }
	const browser = await engine.launch();
	const result = { url, views: {}, dark_views: {}, theme: [], states: [] };
	for ( const scheme of schemes ) {
		for ( let i = 0; i < widths.length; i++ ) {
			const w = widths[ i ];
			const ctx = await browser.newContext( { viewport: { width: w, height: 900 }, colorScheme: scheme } );
			const page = await ctx.newPage();
			await page.goto( url, { waitUntil: 'networkidle' } );
			await page.evaluate( async () => { for ( let y = 0; y < document.body.scrollHeight; y += 600 ) { window.scrollTo( 0, y ); await new Promise( ( r ) => setTimeout( r, 60 ) ); } window.scrollTo( 0, 0 ); } );
			await page.waitForTimeout( 600 );
			const cap = await page.evaluate( src.extract );
			const theme = await page.evaluate( src[ 'extract-theme' ] );
			const states = await page.evaluate( src[ 'extract-states' ] );
			( scheme === 'light' ? result.views : result.dark_views )[ viewName( w, i ) ] = cap;
			result.theme.push( theme ); result.states.push( states );
			console.log( scheme + ' ' + w + 'px: scheme read as ' + theme.scheme + ', ' + states.states.length + ' state rules' );
			await ctx.close();
		}
	}
	await browser.close();
	await mkdir( out, { recursive: true } );
	const file = path.join( out, name + '-recon.json' );
	await writeFile( file, JSON.stringify( result ) );
	console.log( 'Saved ' + file );
}

main().catch( ( e ) => { console.error( e ); process.exit( 1 ); } );
