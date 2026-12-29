#!/usr/bin/env bash
# scrub-public — genericize an extracted harness repo's inherited layer for PUBLIC open-source.
# Strips energy-internal references (chairman/Naman/prod URLs/personal paths/vision-doc)
# from .claude/, CLAUDE.md, memory/, identity/, brain/, AGENTS.md. Keeps generic methodology + "Energy" brand.
# CP103 chairman-approved (2026-05-25). Portable to macOS bash 3.2 (no mapfile).
set -uo pipefail
# Read bytes, not characters: in a UTF-8 locale one bad byte (an old Latin-1 note, an emoji cut in half) stops sed for
# that file and every file after it, and hides its line from grep.
export LC_ALL=C
D="${1:?repo-dir required}"
[ -d "$D" ] || { echo "ERROR: not a dir: $D"; exit 2; }
echo "=== scrub-public: $D ==="

SEDP="$(mktemp)" || exit 2
cat > "$SEDP" <<'SED'
s/Chairman/Maintainer/g
s/chairman/maintainer/g
s/CHAIRMAN/MAINTAINER/g
s/Naman's/the user's/g
s/Naman/the user/g
s#energy-taupe\.vercel\.app#your-app.example.com#g
s#/Users/[^/[:space:]"'`\\;,:)&|]*/energy#$PROJECT_ROOT#g
s#/Users/[^/[:space:]"'`\\;,:)&|]*#$HOME#g
s/the_complete_story\.md/VISION.md/g
s/the_complete_story/the vision doc/g
s/complete_story/vision/g
s/CHAIRMAN-CHECKLIST/PROJECT-CHECKLIST/g
SED

# Apply across harness dirs (only those that exist) + root docs. find -exec (bash-3.2 safe).
for sub in .claude memory identity brain; do
  [ -d "$D/$sub" ] && find "$D/$sub" -type f \( -name '*.md' -o -name '*.sh' -o -name '*.js' -o -name '*.json' -o -name '*.yaml' -o -name '*.yml' \) -exec sed -i '' -f "$SEDP" {} + 2>/dev/null
done
for rf in "$D/CLAUDE.md" "$D/AGENTS.md" "$D/CONTEXT.md" "$D/QUICKSTART.md"; do
  [ -f "$rf" ] && sed -i '' -f "$SEDP" "$rf" 2>/dev/null
done
rm -f "$SEDP"
echo "  scrub applied."

echo "=== VERIFY (residual sensitive tokens — want 0) ==="
echo "  NOT CHECKED: customer names. This script has no list of them. Look for them by hand before publishing."
# The two names match in any case. The path stays case-sensitive, so an API route such as /users/1/ is not reported.
# A path may end with the name, as in "/Users/name". grep needs -a, or a file with a NUL byte is never searched.
PAT='[Cc][Hh][Aa][Ii][Rr][Mm][Aa][Nn]|(^|[^[:alnum:]])[Nn][Aa][Mm][Aa][Nn]([^[:alnum:]]|$)|energy-taupe|/Users/([^/]+/|[[:alnum:]._-])|the_complete_story'
# The same words in UTF-16, which many Windows programs write: a NUL byte stands between two letters. The name also
# counts inside a longer word here, because a byte of the letter next to it can look like a letter of its own.
WORDS='[Cc][Hh][Aa][Ii][Rr][Mm][Aa][Nn]|[Nn][Aa][Mm][Aa][Nn]|energy-taupe|/Users/[A-Za-z0-9._-]|the_complete_story'
PAT="$PAT|$(printf '%s' "$WORDS" | sed -E 's/(\[[^]]*\]|[^|])/\1~/g; s/~(\||$)/\1/g; s/~/[^[:print:]]+/g')"

cd "$D" || exit 2
CHECK=() # what this folder has of the folders and files that the script cleans
for p in .claude memory identity brain CLAUDE.md AGENTS.md CONTEXT.md QUICKSTART.md; do
  if [ -e "$p" ] || [ -L "$p" ]; then CHECK+=("$p"); fi
done
# an empty memory/ is no file either
if [ ${#CHECK[@]} -eq 0 ] || [ -z "$(find -H "${CHECK[@]}" ! -type d -print 2>&1 | head -n 1)" ]; then
  echo "=== scrub-public FAILED: nothing was checked, because $D has none of the files that this script cleans ==="
  exit 1
fi
echo "  NOT CHECKED: the rest of this folder:" $(ls -A | grep -vxE '\.git|node_modules|\.claude|memory|identity|brain|(CLAUDE|AGENTS|CONTEXT|QUICKSTART)\.md')
# A file that cannot be read is in this list too, with the error, so it never counts as clean.
HITS=$(find -H "${CHECK[@]}" -type f -exec grep -alE -e "$PAT" {} + 2>&1)
# Git also publishes the name of each file and folder, and the path that a link leads to. `ls -n` writes that path
# behind the name, and in front of it 8 columns with no word in them.
NAMES=$(find "${CHECK[@]}" -type l -exec ls -dln {} + -o -print 2>&1 | sed -E 's/^l([^ ]+ +){8}//' | grep -aE "$PAT|^(find|ls): ")
N=$(printf '%s\n' "$HITS" "$NAMES" | grep -c . || true)
echo "  files with residual sensitive tokens: $N"
if [ "$N" != "0" ]; then
  [ -n "$HITS" ] && printf '%s\n' "$HITS" | sed 's/^/    /'
  [ -n "$NAMES" ] && printf '%s\n' "$NAMES" | sed 's/^/    in a name or a link: /'
  echo "=== scrub-public FAILED: clean the files above before publishing ==="
  exit 1
fi
echo "=== scrub-public done ==="
exit 0
