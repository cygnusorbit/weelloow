<?php
// Dev-only (wee-patch-1334): inside the wp-env container nothing listens on the site's public port,
// so WP-Cron and other loopback requests fail. Send them to the web server's own port 80.
add_action(
	'http_api_curl',
	static function ( $handle ) {
		$home = wp_parse_url( home_url() );

		if ( 'cli' === PHP_SAPI || empty( $home['port'] ) || 'localhost' !== $home['host'] ) {
			return;
		}

		curl_setopt( $handle, CURLOPT_CONNECT_TO, array( 'localhost:' . $home['port'] . ':127.0.0.1:80' ) );
	}
);
