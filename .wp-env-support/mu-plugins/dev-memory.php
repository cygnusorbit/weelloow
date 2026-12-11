<?php
// Dev-only: wp-cli runs with a 128M limit; raise it so wp-env setup and PHPUnit can load all plugins.
@ini_set( "memory_limit", "512M" );
