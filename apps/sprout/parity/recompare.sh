#!/bin/bash
out=${OUT:-/lab/results}
reg=${REG:-localhost:5000}
for r in "$out"/*/; do
  name=$(basename "$r")
  [ -f "$r/summary.json" ] || continue
  grep -q '"bk":0' "$r/summary.json" && grep -q '"sprout":0' "$r/summary.json" || continue
  nflag=()
  [ -f "$r/noise.json" ] && nflag=(--noise "$r/noise.json")
  sprout compare --a "$reg/p/$name:bk" --b "$reg/p/$name:s" --volatile /lab/volatile.json "${nflag[@]}" --json "$r/compare.json" > "$r/compare.log" 2>&1
  echo "$name $? $(head -1 $r/compare.log)"
done
