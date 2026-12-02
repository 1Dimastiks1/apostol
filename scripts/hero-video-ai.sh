#!/usr/bin/env bash
# Фонове відео для першого екрана з AI-збільшенням (Real-ESRGAN, модель realesrgan-x4plus).
#
# Потрібно: ffmpeg і Real-ESRGAN для macOS (realesrgan-ncnn-vulkan, офіційний реліз:
#   https://github.com/xinntao/Real-ESRGAN/releases/tag/v0.2.5.0 → realesrgan-ncnn-vulkan-20220424-macos.zip)
#
# Запуск (з кореня проєкту):
#   REALESRGAN=/шлях/до/realesrgan-ncnn-vulkan bash scripts/hero-video-ai.sh шлях/до/source.mp4
#
# Кроки:
#   1. Кожен потрібний план → кадри PNG (AI_FPS кадрів/с, за замовчуванням 15) з легким очищенням (прибрати блоки стиснення до AI, інакше він їх «підсилить»).
#   2. AI збільшує кожен кадр у 4 рази на відеокарті Mac (626×360 → 2504×1440).
#   3. Кадри склеюються назад до 30 кадрів/с (проміжні кадри домальовуються за рухом — minterpolate, без «подвоєння»): легке «часове» шумозаглушення (щоб деталі не мерехтіли між кадрами),
#      м'яке золоте сяйво, теплий тон, віньєтка, плавні переходи між планами, без звуку → public/video/:
#      hero-1440.mp4 і hero-1080.mp4 (комп'ютери), hero-phone.mp4 1080×1920 і hero-tablet.mp4 1080×1440
#      (вертикально; кадр вирізано навколо головного в кожному плані — FOCUS).
set -euo pipefail

SRC="${1:?Вкажіть шлях до вихідного відео}"
BIN="${REALESRGAN:?Вкажіть шлях до realesrgan-ncnn-vulkan у змінній REALESRGAN}"
MODELS="$(dirname "$BIN")/models"
OUT="public/video"
WORK="${WORK:-$(mktemp -d)}"
FPS=30      # частота готового відео
AI_FPS="${AI_FPS:-15}"   # скільки кадрів на секунду збільшує AI (≈10 с на кадр на Apple M2); проміжні домальовує minterpolate
mkdir -p "$OUT"

# Лише храм, без людей: початок і кінець у секундах (іконостас, свічки, панікадило, Євангеліє, панікадило)
SEGMENTS=(
  "47.5 51.0"
  "14.3 16.9"
  "11.6 14.1"
  "62.7 65.2"
  "91.3 94.6"
)
# Додаткове кадрування плану (кадр після AI: 2504×1440); порожньо — без обрізки.
# Свічки: ближче до свічки й квітів, щоб у кадр не потрапляв край чийогось одягу зліва вгорі
CROPS=(
  ""
  "crop=1928:1084:576:356,"
  ""
  ""
  ""
)
# Вертикальні версії (телефон 9:16, планшет 3:4): центр кадру по горизонталі для кожного плану, частка ширини.
# Іконостас — ікона Спасителя, свічки — свічка (зліва в кадрі чиїсь ноги, їх не беремо), панікадило, Євангеліє, панікадило
FOCUS=(0.52 0.60 0.48 0.45 0.48)
XFADE=0.6
# Фініш: м'яке золоте сяйво (розмита копія кадру, накладена «м'яким світлом»), теплий тон, віньєтка.
# Сяйво ховає дрібні «домальовані» AI деталі й робить картинку атмосферною
FINISH="split[a][b];[b]gblur=sigma=SIGMA,eq=brightness=0.02:saturation=1.15[g];[a][g]blend=all_mode=softlight:all_opacity=0.55,eq=contrast=1.04:saturation=0.95:gamma=1.02,colorbalance=rs=0.05:gs=0.02:bs=-0.05:rh=0.03:bh=-0.03,vignette=angle=PI/4.2"

echo "Робоча папка: $WORK"
i=0
for seg in "${SEGMENTS[@]}"; do
  read -r s e <<<"$seg"
  mkdir -p "$WORK/in$i" "$WORK/up$i"
  if [ -z "$(ls -A "$WORK/up$i" 2>/dev/null)" ]; then
    ffmpeg -hide_banner -loglevel error -y -ss "$s" -t "$(echo "$e - $s" | bc)" -i "$SRC" \
      -vf "fps=$AI_FPS,deblock=filter=strong:block=8,hqdn3d=1.5:1.5:4:4" "$WORK/in$i/%04d.png"
    echo "План $((i + 1))/${#SEGMENTS[@]}: AI-збільшення $(ls "$WORK/in$i" | wc -l | tr -d ' ') кадрів…"
    "$BIN" -i "$WORK/in$i" -o "$WORK/up$i" -n realesrgan-x4plus -s 4 -m "$MODELS" -f png >/dev/null 2>&1
  fi
  i=$((i + 1))
done

# Кадр AI-плану під потрібний розмір W×H: горизонтальний — як є (з CROPS), вертикальний — вирізаємо смугу навколо FOCUS
frame() { # $1 = номер плану, $2 = W, $3 = H → фільтр + розмір сяйва
  local k=$1 W=$2 H=$3
  if [ "$W" -ge "$H" ]; then
    FRAME="${CROPS[$k]}scale=$W:-2:flags=lanczos,crop=$W:$H"
    SIGMA=$(echo "scale=1; 22 * $W / 1920" | bc)
  else
    local cw x
    cw=$(echo "1440 * $W / $H / 2 * 2" | bc)                  # ширина смуги в кадрі 2504×1440
    x=$(echo "c = ${FOCUS[$k]} * 2504 - $cw / 2; if (c < 0) c = 0; if (c > 2504 - $cw) c = 2504 - $cw; scale=0; c / 1" | bc)
    FRAME="crop=$cw:1440:$x:0,scale=$W:$H:flags=lanczos"
    SIGMA=$(echo "scale=1; 22 * ($W / $cw) / (1920 / 2504)" | bc)
  fi
}

build() { # $1 = W, $2 = H, $3 = crf, $4 = maxrate (M), $5 = файл
  local inputs=() parts="" k acc cur="v0" off s e
  for ((k = 0; k < ${#SEGMENTS[@]}; k++)); do
    inputs+=(-framerate "$AI_FPS" -i "$WORK/up$k/%04d.png")
    frame "$k" "$1" "$2"
    local sigma=$SIGMA
    parts+="[$k:v]${FRAME},minterpolate=fps=$FPS:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,hqdn3d=0:0:3:3,${FINISH//SIGMA/$sigma},setsar=1,format=yuv420p,settb=AVTB[v$k];"
  done
  read -r s e <<<"${SEGMENTS[0]}"
  acc=$(echo "$e - $s" | bc)
  for ((k = 1; k < ${#SEGMENTS[@]}; k++)); do
    read -r s e <<<"${SEGMENTS[$k]}"
    off=$(echo "$acc - $XFADE" | bc)
    parts+="[$cur][v$k]xfade=transition=fade:duration=$XFADE:offset=$off[x$k];"
    cur="x$k"
    acc=$(echo "$off + $e - $s" | bc)
  done
  ffmpeg -hide_banner -loglevel error -y "${inputs[@]}" \
    -filter_complex "${parts%;}" -map "[$cur]" -an \
    -c:v libx264 -preset slow -profile:v high -crf "$3" -maxrate "$4M" -bufsize "$(echo "$4 * 2" | bc)M" \
    -pix_fmt yuv420p -movflags +faststart "$5"
  echo "✓ $5"
}

# Що збирати: TARGETS="landscape portrait" (за замовчуванням — усе)
TARGETS="${TARGETS:-landscape portrait}"
if [[ " $TARGETS " == *" landscape "* ]]; then
  build 2560 1440 22 4   "$OUT/hero-1440.mp4"
  build 1920 1080 22 2.5 "$OUT/hero-1080.mp4"
  ffmpeg -hide_banner -loglevel error -y -i "$OUT/hero-1080.mp4" -frames:v 1 -q:v 4 "$OUT/hero-poster.jpg"
fi
if [[ " $TARGETS " == *" portrait "* ]]; then
  build 1080 1920 23 2.5 "$OUT/hero-phone.mp4"      # телефони вертикально
  build 1080 1440 23 2.5 "$OUT/hero-tablet.mp4"     # планшети вертикально
  ffmpeg -hide_banner -loglevel error -y -i "$OUT/hero-phone.mp4" -frames:v 1 -q:v 4 "$OUT/hero-poster-phone.jpg"
  ffmpeg -hide_banner -loglevel error -y -i "$OUT/hero-tablet.mp4" -frames:v 1 -q:v 4 "$OUT/hero-poster-tablet.jpg"
fi
for f in "$OUT"/hero-1440.mp4 "$OUT"/hero-1080.mp4 "$OUT"/hero-phone.mp4 "$OUT"/hero-tablet.mp4; do
  [ -f "$f" ] || continue
  ffprobe -v error -select_streams v:0 -show_entries stream=width,height,bit_rate:format=duration,size -of compact=p=0 "$f" | tr '\n' ' '
  echo " ← $f"
done
