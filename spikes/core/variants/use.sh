#!/bin/sh
# Swap the StyleX setup under test: sh variants/use.sh <none|a-published|a-main|a-loader|b>
cd "$(dirname "$0")/.." || exit 1
rm -f postcss.config.cjs babel.config.js stylex.next.cjs stylex.options.cjs stylex-loader.cjs
cp variants/"$1"/* . && echo "StyleX setup: $1"
