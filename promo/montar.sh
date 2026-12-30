#!/bin/sh
# Une los planos grabados y el sonido: sh promo/montar.sh <carpeta de los planos> <salida.mp4>
set -e; D=$1; O=$2; L=$(mktemp -d); trap 'rm -rf "$L"' EXIT
node "$(dirname "$0")/sonido.cjs" "$D" "$L/a.wav"
i=0; for f in "$D"/[0-9][0-9]/*.jpg; do ln -s "$(realpath "$f")" "$L/$(printf %05d $i).jpg"; i=$((i+1)); done; echo "$i fotogramas (deben ser 1800)"; [ $i -eq 1800 ]
ffmpeg -v error -y -framerate 60 -i "$L/%05d.jpg" -i "$L/a.wav" -vf "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p" -af "loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000" \
  -c:v libx264 -preset medium -crf 19 -maxrate 18M -bufsize 36M -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv -c:a aac -b:a 256k -t 30 -movflags +faststart "$O"
