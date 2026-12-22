#!/usr/bin/env node
/**
 * wee-patch-1048: the autonomous clone review loop. One command, no clicking:
 *   capture the reference (3 widths) -> build the kit + a draft page through the Clone Engine -> render it ->
 *   compare every text and the page height against the reference -> save screenshot pairs + a report -> delete the test page and kit.
 *
 *   WP_USER=admin WP_PASS=... node clone-loop.mjs <url> --run fontawesome-home-7 [--site http://localhost:8860] [--rounds 1] [--name slug]
 *
 * Writes <recon-out>/<name>-review/report.txt, report.json and <width>-<n>-clone.png / -real.png pairs.
 * Exit code 0 only when every width passes the gate (texts found >= 98%, width/height within 4px >= 95%, page height within 2%).
 */
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from './capture.mjs';

const here = path.dirname( fileURLToPath( import.meta.url ) );
const WIDTHS = { desktop: 1440, tablet: 768, mobile: 390 };
const COLLECT = `(() => { const items = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let t;
  while ((t = w.nextNode())) { const s = t.nodeValue.replace(/\\s+/g, ' ').trim(); if (s.length < 2) continue; const e = t.parentElement; if (!e || e.closest('script,style,noscript,#wpadminbar')) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    items.push({ s: s.slice(0, 50), x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height), fs: cs.fontSize, c: cs.color }); }
  return { items, height: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight) }; })()`;
const key = ( s ) => s.toLowerCase().replace( /[^a-z0-9]/g, '' ).slice( 0, 20 );
const pause = ( ms ) => new Promise( ( r ) => setTimeout( r, ms ) );

async function main() {
	const a = parseArgs( process.argv.slice( 2 ) );
	const url = a._[ 0 ]; if ( ! url ) { console.error( 'Usage: WP_USER=.. WP_PASS=.. node clone-loop.mjs <url> --run <existing run id>' ); process.exit( 1 ); }
	const site = String( a.site || 'http://localhost:8860' ).replace( /\/$/, '' );
	const run = a.run || 'fontawesome-home-7';
	const name = a.name || new URL( url ).hostname.replace( /[^a-z0-9]+/gi, '-' );
	const out = path.join( process.env.HOME || '.', 'Desktop', 'weelloow', '.patch-backups', 'recon-out', name + '-review' );
	await mkdir( out, { recursive: true } );
	const extract = await readFile( path.join( here, '..', 'recon', 'extract.js' ), 'utf8' );
	const { chromium } = await import( 'playwright' );
	const browser = await chromium.launch();
	const report = { url, run, widths: {}, pass: true };

	// 1. capture the reference at three widths
	const views = {};
	for ( const [ view, w ] of Object.entries( WIDTHS ) ) {
		const ctx = await browser.newContext( { viewport: { width: w, height: 900 } } ); const page = await ctx.newPage();
		await page.goto( url, { waitUntil: 'networkidle' } );
		await page.evaluate( () => { const b = [ ...document.querySelectorAll( 'button' ) ].find( ( x ) => /maybe later|no thanks/i.test( x.textContent ) ); if ( b ) b.click(); } ).catch( () => {} );
		await page.evaluate( async () => { for ( let y = 0; y < document.body.scrollHeight; y += 600 ) { window.scrollTo( 0, y ); await new Promise( ( r ) => setTimeout( r, 50 ) ); } window.scrollTo( 0, 0 ); } );
		await pause( 500 );
		views[ view ] = await page.evaluate( extract );
		await ctx.close();
		console.log( 'captured ' + view + ' ' + w + 'px' );
	}

	// 2. sign in (local dev site; credentials come from the environment, never from this file) and build
	const ctx = await browser.newContext( { viewport: { width: 1440, height: 900 } } ); const admin = await ctx.newPage();
	await admin.goto( site + '/wp-login.php' );
	await admin.fill( '#user_login', process.env.WP_USER || 'admin' ); await admin.fill( '#user_pass', process.env.WP_PASS || '' );
	await Promise.all( [ admin.waitForNavigation(), admin.click( '#wp-submit' ) ] );
	await admin.goto( site + '/wp-admin/admin.php?page=wee-clone-engine' );
	const built = await admin.evaluate( async ( { views, url, run } ) => {
		const n = wpApiSettings.nonce, base = '/wp-json/wp-abilities/v1/abilities/wee-builder/';
		const post = async ( nm, input ) => { const x = await fetch( base + nm + '/run', { method: 'POST', headers: { 'X-WP-Nonce': n, 'Content-Type': 'application/json' }, body: JSON.stringify( { input } ) } ); return { s: x.status, j: await x.json() }; };
		const b = await post( 'build-clone-run', { run, views, title: 'Clone loop', url, confirm_live: true } );
		if ( b.s !== 200 ) return { err: JSON.stringify( b.j ).slice( 0, 400 ) };
		const imp = await post( 'import-kit', { slug: b.j.kit, mode: 'page', key: 'home', confirm_live: true } );
		return { kit: b.j.kit, page: imp.j.page_id, stats: b.j.stats };
	}, { views, url, run } );
	if ( built.err ) { console.error( 'build failed: ' + built.err ); await browser.close(); process.exit( 2 ); }
	report.built = built;

	// 3. render + compare at every width, with screenshot pairs
	try {
		for ( const [ view, w ] of Object.entries( WIDTHS ) ) {
			const shot = async ( target, file ) => { const c = await browser.newContext( { viewport: { width: w, height: 900 } } ); const p = await c.newPage();
				if ( target === 'clone' ) { await c.addCookies( await ctx.cookies() ); await p.goto( site + '/?page_id=' + built.page + '&preview=true', { waitUntil: 'networkidle' } ); }
				else { await p.goto( url, { waitUntil: 'networkidle' } ); await p.evaluate( () => { const b = [ ...document.querySelectorAll( 'button' ) ].find( ( x ) => /maybe later|no thanks/i.test( x.textContent ) ); if ( b ) b.click(); } ).catch( () => {} ); }
				await pause( 1500 ); const d = await p.evaluate( COLLECT ); const shots = [];
				for ( let i = 0, y = 0; y < Math.min( d.height, 5400 ); i++, y += 900 ) { await p.evaluate( ( yy ) => window.scrollTo( 0, yy ), y ); await pause( 400 ); const f = path.join( out, w + '-' + i + '-' + file + '.png' ); await p.screenshot( { path: f } ); shots.push( f ); }
				await c.close(); return d; };
			const R = await shot( 'real', 'real' ); const C = await shot( 'clone', 'clone' );
			const pool = new Map(); C.items.forEach( ( i ) => { const k = key( i.s ); if ( k ) { if ( ! pool.has( k ) ) pool.set( k, [] ); pool.get( k ).push( i ); } } );
			let total = 0, found = 0, w4 = 0, h4 = 0, fs = 0, col = 0; const off = [];
			for ( const r of R.items ) { const k = key( r.s ); if ( ! k ) continue; total++; const l = pool.get( k ); if ( ! l || ! l.length ) { off.push( 'MISSING ' + r.s + ' @y' + r.y ); continue; }
				const c = l.shift(); found++; const dw = c.w - r.w, dh = c.h - r.h;
				if ( Math.abs( dw ) <= 4 ) w4++; if ( Math.abs( dh ) <= 4 ) h4++; if ( c.fs === r.fs ) fs++; if ( c.c === r.c ) col++;
				if ( Math.abs( dw ) > 4 || Math.abs( dh ) > 4 || c.fs !== r.fs || c.c !== r.c ) off.push( r.s + ' @y' + r.y + ' dw ' + dw + ' dh ' + dh + ( c.fs !== r.fs ? ' font ' + r.fs + '->' + c.fs : '' ) + ( c.c !== r.c ? ' colour' : '' ) ); }
			const pct = ( n ) => Math.round( 1000 * n / Math.max( 1, found ) ) / 10;
			const res = { texts: total, found, foundPct: Math.round( 1000 * found / Math.max( 1, total ) ) / 10, widthOk: pct( w4 ), heightOk: pct( h4 ), fontOk: pct( fs ), colourOk: pct( col ), pageHeight: { real: R.height, clone: C.height, diffPct: Math.round( 1000 * ( C.height - R.height ) / R.height ) / 10 }, off: off.slice( 0, 60 ) };
			res.pass = res.foundPct >= 98 && res.widthOk >= 95 && res.heightOk >= 95 && Math.abs( res.pageHeight.diffPct ) <= 2;
			report.widths[ view ] = res; if ( ! res.pass ) report.pass = false;
			console.log( view + ' ' + w + 'px: found ' + res.foundPct + '% width ' + res.widthOk + '% height ' + res.heightOk + '% font ' + res.fontOk + '% colour ' + res.colourOk + '% page ' + R.height + ' vs ' + C.height + ' => ' + ( res.pass ? 'PASS' : 'NOT 1:1' ) );
		}
	} finally {
		// 4. clean up: the draft page and the kit never stay behind
		const d = await admin.evaluate( async ( { page, kit } ) => { const n = wpApiSettings.nonce, base = '/wp-json/wp-abilities/v1/abilities/wee-builder/';
			const p = await fetch( base + 'delete-page/run?input[id]=' + page, { method: 'DELETE', headers: { 'X-WP-Nonce': n } } );
			const k = await fetch( base + 'delete-kit/run', { method: 'POST', headers: { 'X-WP-Nonce': n, 'Content-Type': 'application/json' }, body: JSON.stringify( { input: { slug: kit } } ) } ); return { page: p.status, kit: k.status }; }, built );
		report.cleanup = d; console.log( 'cleanup: page ' + d.page + ', kit ' + d.kit );
		await browser.close();
	}
	await writeFile( path.join( out, 'report.json' ), JSON.stringify( report, null, 1 ) );
	await writeFile( path.join( out, 'report.txt' ), Object.entries( report.widths ).map( ( [ v, r ] ) => '== ' + v + ( r.pass ? ' PASS' : ' NOT 1:1' ) + '\n' + r.off.join( '\n' ) ).join( '\n\n' ) );
	console.log( 'Report: ' + out ); process.exit( report.pass ? 0 : 3 );
}
main().catch( ( e ) => { console.error( e ); process.exit( 1 ); } );
