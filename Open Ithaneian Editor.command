#!/bin/zsh
cd "$(dirname "$0")" || exit 1
python3 tools/conlang-editor/server.py
