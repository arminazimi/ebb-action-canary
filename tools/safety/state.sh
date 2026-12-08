#!/usr/bin/env bash
# The scheduled importer jobs own one state ref each. A failed compare never updates another importer.
set -euo pipefail

mode=$1
importer=$2
state=$3
[[ "$importer" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]]
ref="refs/heads/safety/state/$importer"
case "$mode" in
  read)
    mkdir -p "$state"
    if git ls-remote --exit-code origin "$ref" >/dev/null; then
      git fetch --no-tags origin "$ref"
      git rev-parse FETCH_HEAD > "$state/parent"
      git show FETCH_HEAD:metrics/safety/quarantine.json > "$state/quarantine.json"
      git show FETCH_HEAD:tools/importers/switches.json > "$state/switches.json"
    else
      status=$?
      [[ "$status" == 2 ]]
      cp metrics/safety/quarantine.json "$state/"
      cp tools/importers/switches.json "$state/"
    fi
    ;;
  write)
    [[ -f "$state/decision" ]] || exit 0
    parent=
    if [[ -f "$state/parent" ]]; then parent=$(cat "$state/parent"); fi
    index=$(mktemp)
    rm "$index"
    export GIT_INDEX_FILE="$index"
    trap 'rm -f "$index"' EXIT
    for path in metrics/safety/quarantine.json tools/importers/switches.json; do
      blob=$(git hash-object -w "$state/${path##*/}")
      git update-index --add --cacheinfo "100644,$blob,$path"
    done
    tree=$(git write-tree)
    args=()
    if [[ -n "$parent" ]]; then args+=(-p "$parent"); fi
    commit=$(git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
      commit-tree "$tree" "${args[@]}" -m "Record $importer safety run")
    git push --force-with-lease="$ref:$parent" origin "$commit:$ref"
    ;;
  *) exit 2 ;;
esac
