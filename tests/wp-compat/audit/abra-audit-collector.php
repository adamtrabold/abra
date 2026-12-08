<?php
/**
 * Plugin Name: Abra audit collector (mu-plugin)
 * Logs deprecations / doing_it_wrong / PHP diagnostics as JSON lines to wp-content/abra-audit.log,
 * attributed to theme / core / other (by backtrace). Test tooling only - not part of the theme.
 */
if (!defined('ABSPATH')) { return; }
if (!function_exists('abra_audit_log')) {
	function abra_audit_attr(array $trace, string $file = ''): array {
		$cands = $file !== '' ? [$file] : [];
		foreach ($trace as $f) { if (!empty($f['file'])) { $cands[] = $f['file']; } }
		foreach ($cands as $c) {
			if (strpos($c, '/themes/') !== false) { return ['theme', $c]; }
		}
		foreach ($cands as $c) {
			if (strpos($c, '/plugins/') !== false || (strpos($c, '/mu-plugins/') !== false && strpos($c, 'abra-audit') === false)) { return ['other', $c]; }
		}
		return ['core', $cands[0] ?? ''];
	}
	function abra_audit_log(string $kind, string $msg, array $extra = [], string $file = '', int $line = 0): void {
		$trace = debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS, 40);
		[$who, $where] = abra_audit_attr($trace, $file);
		$short = [];
		foreach ($trace as $f) {
			if (!empty($f['file']) && strpos($f['file'], 'abra-audit') === false) {
				$short[] = str_replace(ABSPATH, '', $f['file']) . ':' . ($f['line'] ?? '?') . ' ' . ($f['function'] ?? '');
			}
			if (count($short) >= 6) { break; }
		}
		$rec = ['ts' => microtime(true), 'kind' => $kind, 'who' => $who, 'where' => str_replace(ABSPATH, '', $where),
			'msg' => $msg, 'req' => ($_SERVER['REQUEST_METHOD'] ?? 'CLI') . ' ' . ($_SERVER['REQUEST_URI'] ?? php_sapi_name()),
			'file' => str_replace(ABSPATH, '', $file) . ($line ? ':' . $line : ''), 'trace' => $short] + $extra;
		file_put_contents(WP_CONTENT_DIR . '/abra-audit.log', json_encode($rec, JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);
	}
	add_action('deprecated_function_run', fn($f, $r, $v) => abra_audit_log('deprecated_function', "$f (since $v, use " . ($r ?: 'none') . ')'), 10, 3);
	add_action('deprecated_argument_run', fn($f, $m, $v) => abra_audit_log('deprecated_argument', "$f: $m (since $v)"), 10, 3);
	add_action('deprecated_hook_run', fn($h, $r, $v, $m) => abra_audit_log('deprecated_hook', "$h (since $v, use " . ($r ?: 'none') . ") $m"), 10, 4);
	add_action('deprecated_file_included', fn($f, $r, $v, $m) => abra_audit_log('deprecated_file', "$f (since $v, use " . ($r ?: 'none') . ") $m"), 10, 4);
	add_action('doing_it_wrong_run', fn($f, $m, $v) => abra_audit_log('doing_it_wrong', "$f: $m (since $v)"), 10, 3);
	set_error_handler(function ($no, $str, $file, $line) {
		$names = [E_DEPRECATED => 'E_DEPRECATED', E_USER_DEPRECATED => 'E_USER_DEPRECATED', E_WARNING => 'E_WARNING', E_USER_WARNING => 'E_USER_WARNING', E_NOTICE => 'E_NOTICE', E_USER_NOTICE => 'E_USER_NOTICE', E_STRICT => 'E_STRICT'];
		if (isset($names[$no]) && (error_reporting() & $no)) { abra_audit_log('php_' . $names[$no], $str, [], $file, $line); }
		return false;
	});
	register_shutdown_function(function () {
		$e = error_get_last();
		if ($e && in_array($e['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR], true)) { abra_audit_log('php_fatal', $e['message'], [], $e['file'], $e['line']); }
	});
}
