#!/usr/bin/env bash
# Готує фонове відео для першого екрана (hero) з вихідного ролика.
#
# Запуск (з кореня проєкту):
#   bash scripts/hero-video.sh шлях/до/source.mp4
#
# Що робить:
#   1. Вирізає лише потрібні плани (див. SEGMENTS нижче) і склеює їх плавними переходами.
#   2. Робить «кіношний» м'який фон: прибирає блоки стиснення й шум, збільшує (Lanczos), злегка
#      розмиває (як мала глибина різкості), дає теплий тон і віньєтку. Оригінал дуже стиснутий (626×360),
#      тож підкреслення різкості лише виявляло б квадратики — м'якість виглядає дорожче й спокійніше.
#      «Зерно» поверх кладе сам сайт (клас .grain).
#   3. Прибирає звук і стискає для вебу. Результат у public/video/:
#        hero-1440.mp4   2560×1440 (2K) — великі й Retina-монітори
#        hero-1080.mp4   1920×1080      — звичайні ноутбуки й комп'ютери
#        hero-poster.jpg                — кадр, поки відео вантажиться
#   На телефонах і планшетах сайт показує фото, відео там не вантажиться.
set -euo pipefail

SRC="${1:?Вкажіть шлях до вихідного відео: bash scripts/hero-video.sh source.mp4}"
OUT="public/video"
mkdir -p "$OUT"

# Лише храм, без людей: початок і кінець у секундах (іконостас, свічки, панікадило, Євангеліє, панікадило)
SEGMENTS=(
  "47.5 51.0"
  "14.3 16.9"
  "11.6 14.1"
  "62.7 65.2"
  "91.3 94.6"
)
XFADE=0.6   # тривалість переходу між планами, с

CLEAN="fps=30,deblock=filter=strong:block=8,nlmeans=s=3:p=7:r=15"
# Теплий тон, трохи менше насиченості й контрасту, віньєтка
GRADE="eq=contrast=1.06:saturation=0.88:gamma=0.97,colorbalance=rs=0.04:gs=0.01:bs=-0.05:rm=0.03:bm=-0.03,vignette=angle=PI/4.5"
TAIL="setsar=1,format=yuv420p,settb=AVTB"

# Горизонтальний кадр W×H: збільшення й обрізка по центру до 16:9
landscape() { # $1 = вхід, $2 = вихід, $3 = W, $4 = H
  local sigma; sigma=$(echo "scale=2; 3 * $3 / 1920" | bc)   # м'якість однакова на будь-якій роздільній здатності
  echo "[$1]$CLEAN,scale=$3:-2:flags=lanczos,crop=$3:$4,gblur=sigma=$sigma,$GRADE,$TAIL[$2]"
}

build() { # $1 = landscape, $2 = W, $3 = H, $4 = crf, $5 = maxrate (M), $6 = файл
  local inputs=() parts="" i=0 acc cur="v0"
  for seg in "${SEGMENTS[@]}"; do
    read -r s e <<<"$seg"
    inputs+=(-ss "$s" -t "$(echo "$e - $s" | bc)" -i "$SRC")
    parts+="$("$1" "$i:v" "v$i" "$2" "$3");"
    i=$((i + 1))
  done
  read -r s e <<<"${SEGMENTS[0]}"
  acc=$(echo "$e - $s" | bc)
  for ((k = 1; k < ${#SEGMENTS[@]}; k++)); do
    read -r s e <<<"${SEGMENTS[$k]}"
    local off; off=$(echo "$acc - $XFADE" | bc)
    parts+="[$cur][v$k]xfade=transition=fade:duration=$XFADE:offset=$off[x$k];"
    cur="x$k"
    acc=$(echo "$off + $e - $s" | bc)
  done
  ffmpeg -hide_banner -loglevel error -y "${inputs[@]}" \
    -filter_complex "${parts%;}" -map "[$cur]" -an \
    -c:v libx264 -preset slow -profile:v high -crf "$4" -maxrate "$5M" -bufsize "$(echo "$5 * 2" | bc)M" \
    -pix_fmt yuv420p -movflags +faststart "$6"
  echo "✓ $6"
}

build landscape 2560 1440 23 2.5 "$OUT/hero-1440.mp4"
build landscape 1920 1080 23 1.6 "$OUT/hero-1080.mp4"
ffmpeg -hide_banner -loglevel error -y -i "$OUT/hero-1080.mp4" -frames:v 1 -q:v 4 "$OUT/hero-poster.jpg"
echo "✓ $OUT/hero-poster.jpg"
echo
echo "Перевірка (роздільна здатність, тривалість, бітрейт, вага, звукові доріжки):"
for f in "$OUT"/hero-1440.mp4 "$OUT"/hero-1080.mp4; do
  info=$(ffprobe -v error -select_streams v:0 -show_entries stream=width,height,bit_rate:format=duration,size -of compact=p=0:nk=0 "$f" | tr '\n' ' ')
  audio=$(ffprobe -v error -select_streams a -show_entries stream=index -of csv=p=0 "$f" | wc -l | tr -d ' ')
  echo "$info| звук: $audio ← $f"
done
