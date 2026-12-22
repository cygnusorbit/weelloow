#!/usr/bin/env node
/**
 * wee-patch-1080: the audit command.
 *   WP_USER=admin WP_PASS=... node audit.mjs [--site http://localhost:8860] [--only repos,admin,editor]
 * Prints PASS / WARN / FAIL per check, writes the report to ~/Desktop/weelloow/.patch-backups/audit-out/, exits 1 on any FAIL.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { repoChecks, adminChecks, editorChecks } from './audit-lib.mjs';

const arg = ( n, d ) => { const i = process.argv.indexOf( '--' + n ); return i > 0 ? process.argv[ i + 1 ] : d; };
const site = String( arg( 'site', 'http://localhost:8860' ) ).replace( /\/$/, '' );
const only = String( arg( 'only', 'repos,admin,editor' ) ).split( ',' );
let rows = [];

if ( only.includes( 'repos' ) ) rows = rows.concat( repoChecks() );
if ( only.includes( 'admin' ) || only.includes( 'editor' ) ) {
	const { chromium } = await import( 'playwright' );
	const browser = await chromium.launch();
	const ctx = await browser.newContext( { viewport: { width: 1440, height: 900 } } ); const page = await ctx.newPage();
	await page.goto( site + '/wp-login.php' );
	await page.fill( '#user_login', process.env.WP_USER || 'admin' ); await page.fill( '#user_pass', process.env.WP_PASS || '' );
	await Promise.all( [ page.waitForNavigation(), page.click( '#wp-submit' ) ] );
	if ( /wp-login/.test( page.url() ) ) { console.error( 'FAIL sign-in: wrong user or password' ); await browser.close(); process.exit( 1 ); }
	await page.goto( site + '/wp-admin/' );
	if ( only.includes( 'admin' ) ) rows = rows.concat( await adminChecks( page, site ) );
	if ( only.includes( 'editor' ) ) rows = rows.concat( await editorChecks( page, site ) );
	await browser.close();
}

const count = ( s ) => rows.filter( ( r ) => r.s === s ).length;
const lines = rows.map( ( r ) => `${ r.s.padEnd( 4 ) }  ${ r.c.padEnd( 6 ) }  ${ r.d }` );
lines.push( '', `RESULT: ${ count( 'FAIL' ) } FAIL, ${ count( 'WARN' ) } WARN, ${ count( 'PASS' ) } PASS`,
	'Not covered: browser console errors, visual layout, PHP test suites, Safari/Firefox/Edge.' );
console.log( lines.join( '\n' ) );
const out = path.join( process.env.HOME || '.', 'Desktop', 'weelloow', '.patch-backups', 'audit-out' );
await mkdir( out, { recursive: true } );
await writeFile( path.join( out, 'audit-' + new Date().toISOString().slice( 0, 16 ).replace( /[:T]/g, '-' ) + '.txt' ), lines.join( '\n' ) + '\n' );
process.exit( count( 'FAIL' ) ? 1 : 0 );
