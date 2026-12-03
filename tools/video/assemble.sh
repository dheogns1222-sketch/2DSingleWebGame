#!/bin/bash
# 원본 webm(_raw) → 타이틀 카드 + 크로스페이드 → docs/presentation/v2/media/gameplay.mp4
cd "$(dirname "$0")"
OUT=../../docs/presentation/v2/media/gameplay.mp4
FONT='C\:/Windows/Fonts/malgunbd.ttf'
# 세그먼트: 파일 시작초 길이
SEG=("intro 2.5 10.8" "skill 4.6 12" "boss 6.4 12" "puzzle 5.85 10.5")
TITLE=("인트로" "마법 — Lv5 각성" "보스 조우" "퍼즐")
TD=1.2; X=0.3
args=(); fc=""; labels=()
for i in 0 1 2 3; do
  set -- ${SEG[$i]}
  args+=(-ss $2 -t $3 -i _raw/$1.webm)
  args+=(-f lavfi -t $TD -i "color=c=0x0b1030:s=1280x720:r=30")
done
for i in 0 1 2 3; do
  v=$((i*2)); t=$((i*2+1))
  fc+="[$v:v]fps=30,scale=1280:720,setsar=1,format=yuv420p[v$i];"
  fc+="[$t:v]drawtext=fontfile='$FONT':text='${TITLE[$i]}':fontcolor=0xf0c040:fontsize=64:x=(w-text_w)/2:y=(h-text_h)/2,drawbox=x=440:y=420:w=400:h=3:color=0xf0c040@0.8:t=fill,format=yuv420p[t$i];"
done
# 체인: t0 v0 t1 v1 t2 v2 t3 v3
order=(t0 v0 t1 v1 t2 v2 t3 v3); durs=($TD 10.8 $TD 12 $TD 12 $TD 10.5)
prev=${order[0]}; acc=${durs[0]}
for k in 1 2 3 4 5 6 7; do
  off=$(awk "BEGIN{print $acc-$X}")
  fc+="[$prev][${order[$k]}]xfade=transition=fade:duration=$X:offset=$off[x$k];"
  prev="x$k"; acc=$(awk "BEGIN{print $acc-$X+${durs[$k]}}")
done
fc="${fc%;}"
echo "$fc" > fc.txt
ffmpeg -v error -y "${args[@]}" -/filter_complex fc.txt -map "[$prev]" -c:v libx264 -crf 28 -preset slow -pix_fmt yuv420p -movflags +faststart -an $OUT
ffprobe -v error -show_entries format=duration,size -of csv=p=0 $OUT
