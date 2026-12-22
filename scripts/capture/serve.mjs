#!/usr/bin/env node
/* wee-patch-996: serve the recon JSON files to the browser (CORS, 127.0.0.1 only) for 10 minutes, then stop. */
import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
const dir = path.join( process.env.HOME || '.', 'Desktop', 'weelloow', '.patch-backups', 'recon-out' );
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Private-Network': 'true', 'Cache-Control': 'no-store' };
const bridge = '<!doctype html><script>(async()=>{const t=await (await fetch("/localhost-recon.json")).text();const n=Math.ceil(t.length/200000);for(let i=0;i<n;i++)parent.postMessage({wee:1,i,n,d:t.slice(i*200000,(i+1)*200000)},"*");})()</script>';
const server = http.createServer( async ( req, res ) => {
	const name = path.basename( decodeURIComponent( req.url.split( '?' )[ 0 ] ) );
	try {
		if ( req.method === 'OPTIONS' ) { res.writeHead( 204, { ...cors, 'Access-Control-Allow-Headers': '*' } ); return res.end(); }
		if ( name === 'bridge.html' ) { res.writeHead( 200, { ...cors, 'Content-Type': 'text/html' } ); return res.end( bridge ); }
		if ( name === '' ) { res.writeHead( 200, { ...cors, 'Content-Type': 'application/json' } ); return res.end( JSON.stringify( await readdir( dir ) ) ); }
		const body = await readFile( path.join( dir, name ) );
		res.writeHead( 200, { ...cors, 'Content-Type': name.endsWith( '.json' ) ? 'application/json' : 'text/plain' } ); res.end( body );
	} catch ( e ) { res.writeHead( 404, cors ); res.end( 'not found' ); }
} );
server.listen( 8898, '127.0.0.1', () => console.log( 'Serving ' + dir + ' on http://127.0.0.1:8898 for 10 minutes' ) );
setTimeout( () => { console.log( 'Stopped.' ); server.close(); process.exit( 0 ); }, 600000 );
