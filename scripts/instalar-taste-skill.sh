#!/usr/bin/env bash
# Instala a Taste Skill (Leonxlnx/taste-skill) na versão revisada, em .claude/skills/design-taste-frontend.
# Fica fora do git (40 MB, quase tudo fotos de demonstração). Rode da raiz do projeto.
set -euo pipefail
COMMIT=952435f63acece7d2fcb4b4d3c1786c1c43603e0
TMP=$(mktemp -d)
git clone -q https://github.com/Leonxlnx/taste-skill "$TMP/taste"
git -C "$TMP/taste" checkout -q "$COMMIT"
rm -rf .claude/skills/design-taste-frontend
cp -R "$TMP/taste/skills/taste-skill" .claude/skills/design-taste-frontend
cp "$TMP/taste/LICENSE" .claude/skills/design-taste-frontend/ 2>/dev/null || true
rm -rf "$TMP"
echo "Taste Skill instalada (commit ${COMMIT:0:7}). Reinicie o Claude Code."
