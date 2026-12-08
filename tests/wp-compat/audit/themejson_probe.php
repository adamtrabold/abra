<?php
/**
 * wp eval-file themejson_probe.php   (run inside a WP site with Abra active)
 * 1. Sanitize Abra's theme.json through WP_Theme_JSON and report every key core silently drops.
 * 2. Resolve merged global settings (core defaults + Abra) and list leaf settings still non-zero that Abra does not set.
 */
$theme_json_path = get_template_directory() . '/theme.json';
$raw = json_decode(file_get_contents($theme_json_path), true);
echo "WP " . $GLOBALS['wp_version'] . "\n\n== 1. raw vs WP_Theme_JSON-sanitized (keys dropped by core)\n";
$tj = new WP_Theme_JSON($raw, 'theme');
$san = $tj->get_raw_data();
$dropped = [];
$walk = function ($a, $b, $path) use (&$walk, &$dropped) {
	foreach ($a as $k => $v) {
		$p = $path === '' ? (string) $k : "$path.$k";
		if (is_array($b) && !array_key_exists($k, $b) && isset($b['theme']) && is_array($b['theme']) && array_key_exists($k, $b['theme'])) { continue; } // origin-wrapped (e.g. spacingScale.theme.steps)
		if (!is_array($b) || !array_key_exists($k, $b)) { $dropped[] = $p; continue; }
		if (is_array($v) && is_array($b[$k]) && $v !== [] ) { $walk($v, $b[$k], $p); }
		elseif ($v !== $b[$k] && !is_array($v)) { $dropped[] = "$p (value changed: " . json_encode($v) . " -> " . json_encode($b[$k]) . ")"; }
	}
};
$walk($raw, $san, '');
echo $dropped ? implode("\n", array_map(fn($d) => "  DROPPED  $d", $dropped)) . "\n" : "  none dropped\n";
// version / schema
echo "  sanitized version: " . ($san['version'] ?? '?') . " (theme.json version 3 supported: " . (defined('WP_Theme_JSON::LATEST_SCHEMA') ? WP_Theme_JSON::LATEST_SCHEMA : 'n/a') . ")\n";

echo "\n== 2. valid settings keys per core class vs Abra\n";
$ref = new ReflectionClass('WP_Theme_JSON');
$valid = $ref->getConstant('VALID_SETTINGS');
$flat = function ($arr, $pre = '') use (&$flat) { $o = []; foreach ($arr as $k => $v) { $p = $pre === '' ? $k : "$pre.$k"; if (is_array($v) && $v !== [] && array_keys($v) !== range(0, count($v) - 1)) { $o = array_merge($o, $flat($v, $p)); } else { $o[] = $p; } } return $o; };
$valid_leaves = $flat($valid);
$abra_leaves = $flat($raw['settings'] ?? []);
$abra_leaves = array_filter($abra_leaves, fn($k) => strpos($k, 'blocks.') !== 0);
$covered = fn($k) => count(array_filter($abra_leaves, fn($a) => $a === $k || strpos($a, "$k.") === 0 || strpos($k, "$a.") === 0)) > 0;
echo "  Abra keys not in VALID_SETTINGS (no effect): " . json_encode(array_values(array_filter($abra_leaves, fn($k) => !in_array($k, $valid_leaves, true) && !preg_grep('/^' . preg_quote($k, '/') . '\./', $valid_leaves)))) . "\n";

echo "\n== 3. merged (core default theme.json + Abra) settings: leaves Abra does NOT set that remain non-zero\n";
$merged = wp_get_global_settings();
$merged_flat = $flat($merged);
$get = function ($k) use ($merged) { $cur = $merged; foreach (explode('.', $k) as $s) { if (!is_array($cur) || !array_key_exists($s, $cur)) return null; $cur = $cur[$s]; } return $cur; };
foreach ($valid_leaves as $k) {
	if ($covered($k)) continue;
	$val = $get($k);
	$zero = $val === false || $val === null || $val === '' || $val === [] || $val === 0;
	if (!$zero) echo sprintf("  %-45s = %s\n", $k, substr(json_encode($val), 0, 140));
}
echo "\n== 4. Abra-set keys: effective merged value\n";
foreach ($abra_leaves as $k) { $v = $get($k); echo sprintf("  %-45s abra=%s effective=%s\n", $k, json_encode($flat === null ? null : (function ($raw, $k) { $c = $raw['settings']; foreach (explode('.', $k) as $s) { $c = $c[$s] ?? null; } return $c; })($raw, $k)), substr(json_encode($v), 0, 80)); }

echo "\n== 5. default presets still emitted in the real global stylesheet despite default* flags = false\n";
$css = wp_get_global_stylesheet();
preg_match_all('/--wp--preset--([a-z-]+?)--[a-z0-9-]+(?=:)/', $css, $mm); echo '  CSS custom properties by preset type: ' . json_encode(array_count_values($mm[1])) . "\n";
echo '  .has-* preset utility classes: ' . preg_match_all('/\.has-[a-z0-9-]+-(?:color|background-color|border-color|gradient-background|font-size|font-family|text-shadow)\{/', $css) . "\n";
