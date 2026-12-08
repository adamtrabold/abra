<?php
// php -S router emulating the standard WP subdirectory-multisite .htaccess rules.
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$root = $_SERVER['DOCUMENT_ROOT'];
if ($path !== '/' && !file_exists($root . $path)) {
	// /sub/wp-admin/..., /sub/wp-includes/..., /sub/wp-content/..., /sub/wp-login.php etc -> root copy
	if (preg_match('#^/[_0-9a-zA-Z-]+(/wp-(?:content|admin|includes).*)$#', $path, $m) ||
	    preg_match('#^/[_0-9a-zA-Z-]+(/.*\.php)$#', $path, $m)) {
		$_SERVER['SCRIPT_NAME'] = $m[1];
		$f = $root . $m[1]; if (is_dir($f)) { $m[1] = rtrim($m[1], "/") . "/index.php"; $f = $root . $m[1]; }
		if (is_file($f)) {
			if (substr($f, -4) === '.php') { chdir(dirname($f)); $_SERVER['SCRIPT_FILENAME'] = $f; $_SERVER['PHP_SELF'] = $m[1]; require $f; return true; }
			header('Content-Type: ' . (mime_content_type($f) ?: 'application/octet-stream')); readfile($f); return true;
		}
	}
	$_SERVER['SCRIPT_NAME'] = '/index.php'; chdir($root); require $root . '/index.php'; return true;
}
return false;
