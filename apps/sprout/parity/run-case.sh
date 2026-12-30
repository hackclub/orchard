#!/bin/bash
set -u
name=$1
ctx=$2
file=${3:-Dockerfile}
dfdir=${DFDIR:-$ctx}
target=${4:-}
out=${OUT:-/lab/results}
reg=${REG:-localhost:5000}
state=${STATE:-/state}
vol=${VOLATILE:-/lab/volatile.json}
mkdir -p "$out/$name"
r="$out/$name"
tflag=()
[ -n "$target" ] && tflag=(--opt "target=$target")
stflag=()
[ -n "$target" ] && stflag=(--target "$target")
bargs=()
sargs=()
if [ -f "$ctx/.parity-opts" ]; then
  while IFS= read -r kv; do
    [ -z "$kv" ] && continue
    bargs+=(--opt "$kv")
    sargs+=(--opt "$kv")
  done < "$ctx/.parity-opts"
fi
if [ -f "$ctx/.parity-args" ]; then
  while IFS= read -r kv; do
    [ -z "$kv" ] && continue
    bargs+=(--opt "build-arg:$kv")
    sargs+=(--build-arg "$kv")
  done < "$ctx/.parity-args"
fi
secb=()
secs=()
if [ -f "$ctx/.parity-secrets" ]; then
  while IFS= read -r kv; do
    [ -z "$kv" ] && continue
    id=${kv%%=*}
    printf '%s' "${kv#*=}" > "$r/secret-$id"
    secb+=(--secret "id=$id,src=$r/secret-$id")
    secs+=(--secret "id=$id,src=$r/secret-$id")
  done < "$ctx/.parity-secrets"
fi
bk() {
  local tag=$1; shift
  local t0=$(date +%s%N)
  timeout 1800 buildctl build --progress=plain --frontend dockerfile.v0 --local context="$ctx" --local dockerfile="$dfdir" --opt filename="$file" --opt platform=linux/amd64 "${tflag[@]}" "${bargs[@]}" "${secb[@]}" "$@" --output "type=image,name=$reg/p/$name:$tag,push=true,registry.insecure=true,compression=zstd,oci-mediatypes=true" > "$r/$tag.log" 2>&1
  local rc=$?
  echo "$rc $(( ($(date +%s%N) - t0) / 1000000 ))"
}
if [ "${FRESH:-0}" = 1 ]; then
  buildctl prune --filter type==exec.cachemount >/dev/null 2>&1
  state=/tmp/fresh-state-$name
  rm -rf "$state"
fi
read bkrc bkms < <(bk bk)
bk2rc=-1; bk2ms=0
if [ "${BK2:-1}" = "1" ] && [ "$bkrc" = 0 ]; then
  [ "${FRESH:-0}" = 1 ] && buildctl prune --filter type==exec.cachemount >/dev/null 2>&1
  read bk2rc bk2ms < <(bk bk2 --no-cache)
fi
noise=-1
if [ "$bk2rc" = 0 ]; then
  sprout compare --a "$reg/p/$name:bk" --b "$reg/p/$name:bk2" --json "$r/noise.json" > "$r/noise.log" 2>&1
  noise=$?
fi
sprout check --context "$ctx" --dockerfile-dir "$dfdir" --file "$file" "${stflag[@]}" "${sargs[@]}" --state "$state" --json "$r/check.json" > "$r/check.log" 2>&1
ckrc=$?
t0=$(date +%s%N)
timeout 1800 sprout build --context "$ctx" --dockerfile-dir "$dfdir" --file "$file" "${stflag[@]}" "${sargs[@]}" "${secs[@]}" --state "$state" --quota "${QUOTA:-12G}" --trusted --push "$reg/p/$name:s" --insecure --json "$r/sprout.json" > "$r/s.log" 2>&1
src=$?
sms=$(( ($(date +%s%N) - t0) / 1000000 ))
cmp=-1
if [ "$bkrc" = 0 ] && [ "$src" = 0 ]; then
  nflag=()
  [ -f "$r/noise.json" ] && nflag=(--noise "$r/noise.json")
  sprout compare --a "$reg/p/$name:bk" --b "$reg/p/$name:s" --volatile "$vol" "${nflag[@]}" --json "$r/compare.json" > "$r/compare.log" 2>&1
  cmp=$?
fi
if [ "${CLEAN:-0}" = 1 ]; then
  buildctl prune --all >/dev/null 2>&1
fi
printf '{"name":"%s","bk":%s,"bkMs":%s,"bk2":%s,"check":%s,"sprout":%s,"sproutMs":%s,"compare":%s,"noise":%s}\n' "$name" "$bkrc" "$bkms" "$bk2rc" "$ckrc" "$src" "$sms" "$cmp" "$noise" | tee "$r/summary.json"
