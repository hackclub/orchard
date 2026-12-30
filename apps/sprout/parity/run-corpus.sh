#!/bin/bash
list=$1
out=${OUT:-/lab/results}
while read -r name; do
  [ -z "$name" ] && continue
  dir=/lab/corpus/$name
  [ -d "$dir" ] || continue
  df=Dockerfile
  [ -f "$dir/.parity-file" ] && df=$(cat "$dir/.parity-file")
  run-case "$name" "$dir" "$df" >> "$out/summary.jsonl"
done < "$list"
