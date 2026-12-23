#!/usr/bin/env bash
# Compose preview.png, the marketplace's picture of StartDock (docs/LISTING.md), from the hero shots in docs/screenshots/: the dock magnified
# in the dark look and idle in the light look, on a dark gradient with the name. Needs ImageMagick. Retake the shots first
# (scripts/screenshots.sh) when the look changed.
#
#   scripts/make-preview.sh [OUT]      (default: preview.png at the repo root)
set -euo pipefail

repo=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
shots=$repo/docs/screenshots
out=${1:-$repo/preview.png}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
font=/usr/share/fonts/TTF/JetBrainsMonoNerdFont-Bold.ttf
[[ -f $font ]] || font=DejaVu-Sans-Bold

# card IN OUT SCALE%: crop (centre 520 px), scale, round the corners and add a shadow.
card() {
  local w h
  magick "$1" -crop 520x185+100+0 +repage -resize "$3%" "$work/c.png"
  w=$(magick identify -format %w "$work/c.png"); h=$(magick identify -format %h "$work/c.png")
  magick "$work/c.png" -alpha set \
    \( -size "${w}x${h}" xc:none -fill white -draw "roundrectangle 0,0 $((w - 1)),$((h - 1)) 16,16" \) \
    -compose DstIn -composite "$work/r.png"
  magick "$work/r.png" \( +clone -background black -shadow 70x22+0+16 \) +swap -background none -layers merge +repage "$2"
}

card "$shots/dark-magnified.png" "$work/dark.png" 150
card "$shots/light-idle.png" "$work/light.png" 150

magick -size 1600x900 radial-gradient:'#1c2a3a-#080b10' \
  \( -size 1000x1000 radial-gradient:'rgba(90,130,255,0.35)-rgba(90,130,255,0)' \) -geometry +700-420 -compose plus -composite \
  -compose over \
  -font "$font" -fill white -pointsize 84 -annotate +72+430 "StartDock" \
  -fill '#b9cdee' -pointsize 30 -annotate +76+490 "A Dock that looks like" \
  -annotate +76+534 "macOS 26 on Omarchy" \
  "$work/dark.png" -geometry +690+110 -composite \
  "$work/light.png" -geometry +690+470 -composite \
  -depth 8 -strip -define png:compression-level=9 "$out"

echo "make-preview: wrote $out ($(magick identify -format '%wx%h' "$out"))"
