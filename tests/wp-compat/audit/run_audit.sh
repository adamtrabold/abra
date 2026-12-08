#!/usr/bin/env bash
# Runs the runtime deprecation audit on WP 7.2 and 7.1: seeded fixture + fresh (unseeded) install, with the collector
# mu-plugin, then prints the aggregated diagnostics. usage: run_audit.sh <workroot>   (ports 8131-8134)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"; W="${1:?workroot}"; mkdir -p "$W"
for p in 8131 8132 8133 8134; do if (exec 3<>/dev/tcp/127.0.0.1/$p) 2>/dev/null; then echo "port $p already in use" >&2; exit 1; fi; done
for v in 7.2:8131:s72:8133:f72 7.1:8132:s71:8134:f71; do
	IFS=: read ver p1 s p2 f <<<"$v"
	"$HERE/../site.sh" start "$ver" "$p1" "$W/$s" >/dev/null
	mkdir -p "$W/$s/wordpress/wp-content/mu-plugins"; cp "$HERE/abra-audit-collector.php" "$W/$s/wordpress/wp-content/mu-plugins/"
	"$HERE/fresh.sh" "$ver" "$p2" "$W/$f" >/dev/null
	"$HERE/drive.py" "http://localhost:$p1" fixture >"$W/drive-$s.txt" 2>&1 || true
	"$HERE/drive.py" "http://localhost:$p2" fresh   >"$W/drive-$f.txt" 2>&1 || true
done
"$HERE/summarize.py" 72-fixture="$W/s72/wordpress/wp-content/abra-audit.log" 72-fresh+child="$W/f72/wordpress/wp-content/abra-audit.log" \
	71-fixture="$W/s71/wordpress/wp-content/abra-audit.log" 71-fresh+child="$W/f71/wordpress/wp-content/abra-audit.log" | tee "$W/summary.txt"
for d in s72 s71 f72 f71; do "$HERE/../site.sh" stop "$W/$d" >/dev/null; done
