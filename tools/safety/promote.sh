#!/usr/bin/env bash
set -euo pipefail

importer=$1
state=$2
[[ "$GITHUB_REF" == refs/heads/main && "$importer" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]]
if [[ -z "$EBB_AUTOMATION_TOKEN" ]]; then
  echo "Automatic registry promotion needs EBB_DATA_AUTOMATION_TOKEN; sending the budgeted draft for review."
  exit 0
fi
ecosystem=$(cat "$state/ecosystem")
count=$(cat "$state/rule-count")
[[ "$ecosystem" =~ ^[a-z0-9-]+$ && "$count" =~ ^[1-9][0-9]*$ ]]
path="registry/$ecosystem.json"
base=$(git rev-parse HEAD)
branch="safety/import-$importer-$GITHUB_RUN_ID"
cp "$state/candidate.json" "$path"
git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit -m "data: promote reviewed $importer rules" -m "$(printf 'Ebb-Importer: %s\nEbb-Auto-Merged-Rules: %s' "$importer" "$count")" -- "$path"
head=$(git rev-parse HEAD)
# Keep the normal draft PR available when the registry candidate cannot be promoted.
trap 'git switch --detach "$base"' EXIT
npm run build --silent
if ! node dist/tools/safety/checks.js candidate "$base"; then
  echo "Registry candidate did not pass the safety gates."
  exit 0
fi
export GH_TOKEN="$EBB_AUTOMATION_TOKEN"
# Checkout's extra header would otherwise override gh's credential helper.
git config --local --unset-all http.https://github.com/.extraheader || true
gh auth setup-git
if [[ "$(git ls-remote origin refs/heads/main | cut -f1)" != "$base" ]]; then
  echo "Main changed after drafting. A later run will recompute the batch."
  exit 0
fi
git push origin "$head:refs/heads/$branch"
{
  printf 'Apply the budgeted, machine-reviewed changes from %s.\n\n' "$importer"
  printf '[Importer run](%s/%s/actions/runs/%s)\n\n' "$GITHUB_SERVER_URL" "$GITHUB_REPOSITORY" "$GITHUB_RUN_ID"
  git log -1 --format=%b
} > "$state/pr.md"
pr=$(gh pr create --head "$branch" --base main --title "$(git log -1 --format=%s)" --body-file "$state/pr.md")
gh pr merge "$pr" --auto --squash --match-head-commit "$head" --subject "$(git log -1 --format=%s)" --body "$(git log -1 --format=%b)"
echo "proposed=true" >> "$GITHUB_OUTPUT"
