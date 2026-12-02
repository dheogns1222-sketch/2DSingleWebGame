#!/bin/bash
# 효과음·배경음 가공: Sonniss GDC 번들 원본(F:) → assets/audio/*.ogg (모노, 트림, 정규화). 원본은 저장소에 넣지 않는다.
# 사용: bash tools/audio-process.sh
SRC="F:/AI Company HQ/06_ASSETS/웰컴선물키트/효과음/새 폴더"
OUT="$(dirname "$0")/../assets/audio"
mkdir -p "$OUT"
# find 패턴으로 원본 찾기 (파일명이 길어 키워드로)
f() { find "$SRC/$1" -type f -iname "*$2*" | head -1; }
# sfx 이름 폴더 키워드 시작 길이 [볼륨dB] [추가필터]
sfx() {
  local name=$1 dir=$2 kw=$3 ss=$4 t=$5 gain=${6:-0} extra=${7:-}
  local flt="atrim=0:$t,asetpts=PTS-STARTPTS,loudnorm=I=-18:TP=-2:LRA=7,volume=${gain}dB,afade=t=in:d=0.004,afade=t=out:st=$(awk "BEGIN{print ${t}-0.08}"):d=0.08,aresample=32000"
  [ -n "$extra" ] && flt="$extra,$flt"
  ffmpeg -v error -y -hide_banner -ss "$ss" -i "$(f "$dir" "$kw")" -map 0:a:0 -map_metadata -1 -vn -ac 1 -ar 32000 -af "$flt" -c:a libvorbis -b:a 40k "$OUT/$name.ogg"
}
# 루프: 이름 입력목록은 함수 외부 filter_complex 사용 — 끝을 앞과 크로스페이드해 이음매 숨김 (길이 L, 겹침 X)
loop() {
  local name=$1 dir=$2 kw=$3 ss=$4 L=$5 X=${6:-2} extra=${7:-}
  local tmp="$OUT/_t.wav"
  ffmpeg -v error -y -hide_banner -ss "$ss" -t "$(awk "BEGIN{print ${L}+${X}}")" -i "$(f "$dir" "$kw")" -map 0:a:0 -map_metadata -1 -vn -ac 1 -ar 32000 ${extra:+-af "$extra"} "$tmp"
  # 앞 X초 구간을 끝 X초와 크로스페이드: [본문 0..L] 에 [꼬리 L..L+X]를 앞머리에 겹침
  ffmpeg -v error -y -hide_banner -i "$tmp" -map_metadata -1 -vn -filter_complex "[0]asplit[a][b];[a]atrim=$X:$L,asetpts=PTS-STARTPTS[mid];[a]atrim=0:$X,asetpts=PTS-STARTPTS[head];[b]atrim=$L:$(awk "BEGIN{print ${L}+${X}}"),asetpts=PTS-STARTPTS[tail];[tail][head]acrossfade=d=$X[x];[x][mid]concat=n=2:v=0:a=1,loudnorm=I=-24:TP=-3:LRA=7,aresample=32000" -ac 1 -c:a libvorbis -b:a 40k "$OUT/$name.ogg"
  rm -f "$tmp"
}
EM="Epic Stock Media - Elemental Mutation Whooshes and Impacts"
sfx fire    "$EM" FIREWhsh 0 1.2
sfx lightning "$EM" ELECMisc 0 1.2
sfx ice     "Epic Stock Media - Tower Defense Game" ICEBrk 0 1.6
sfx poison  "344 Audio - Elemental Palette Designed Vol. 1" WATRMisc 0 1.1
sfx wind    "344 Audio - Elemental Palette Designed Vol. 1" WINDDsgn 0 1.0
sfx heal    "Epic Stock Media - Fantasy Game 2 - Sound Kit for Enchanted Realms" MAGAngl 0 1.4
sfx arcane  "Alexander Kopeikin - Emotion and Magic" "astonishment" 0 1.4
sfx awaken  "Alexander Kopeikin - Emotion and Magic" "onslaught" 0 2.6
sfx portal  "Alexander Kopeikin - Emotion and Magic" "astral" 0 2.2
sfx hit     "Epic Stock Media - Anime Game" FGHTImpt 0 0.5
sfx crit    "David Dumais Audio - Melee Weapons Sound Effects Pack 2" "METLImpt" 0 1.0
sfx shoot   "David Dumais Audio - Melee Weapons Sound Effects Pack 2" "WEAPWhip" 0 0.5 -2
sfx hurt    "Epic Stock Media - Tower Defense Game" WOODImpt 0 0.3 0
sfx enemy_die "Epic Stock Media - Anime Game" EXPLDsgn 0 1.2
sfx boom    "Cinematic Sound Design - Colossal Impacts" "Impact Cut" 0 1.6
sfx boss_roar "Epic Stock Media - Humanoid Creatures Vol 4 - Monstrous and Undead Creature Vocalization Sound Sets" "Orc" 0 2.4
sfx pickup  "CB_Sounddesign - Applicable Sounds - Organic UI and Building Games SFX" "Kalimba" 0 0.6
sfx coin    "Cinematic Sound Design - UI Interaction Elements" "Ting Coins" 0 0.8
sfx brew    "CB_Sounddesign - Applicable Sounds - Organic UI and Building Games SFX" "Magic Creation" 0 2.4
sfx brew_fail "Cinematic Sound Design - System & UI Feedback Elements" "Deny" 0 0.7
sfx level   "Epic Stock Media - Anime Game" "Power Up" 0 1.5
sfx quest   "Cinematic Sound Design - Hybrid Game & UI Elements" "Game Entry" 0 0.9
sfx ui_click "Epic Stock Media - Board Game - Sound Set Kit for Tabletop and Digital Games" "UIClick" 0 0.2
sfx ui_open "Epic Stock Media - Fantasy Game 2 - Sound Kit for Enchanted Realms" "CLOTHFlp" 0 0.6
sfx ui_close "Epic Stock Media - HD Lock And Mechanism Sound Design Kit" "MACHMech" 0 0.3
sfx door    "Epic Stock Media - HD Lock And Mechanism Sound Design Kit" "MECHLtch" 0 0.4
sfx dash    "Cinematic Sound Design - Ultra Transitions & Impacts" "Woosh" 0 0.5
sfx footstep "Epic Stock Media - Board Game - Sound Set Kit for Tabletop and Digital Games" "Connect Dots" 0 0.2 -10 "lowpass=f=1800"
# 지역 음악/앰비언스 루프
SG="Epic Stock Media - Strange Game Ambient Loops 3"
loop m_town    "Sonic Bat - Music Boxes" "Music Box" 0 2.5 0.3 "aecho=0.8:0.7:250|500:0.5|0.3,lowpass=f=5000"
loop a_town    "Ivo Vicic - Church Bells" "25 Church" 5 22 2
loop m_forest  "$SG" "Mystic Forest" 4 24 3
loop a_forest  "Epic Stock Media - Synthesized Nature Loops and Sounds" "Jungle Night" 2 20 2
loop m_volcano "$SG" "Ship Reactor" 4 24 3 "lowpass=f=900"
loop a_volcano "Epic Stock Media - Synthesized Nature Loops and Sounds" "Fire Crackling" 0 10 1.5
loop m_cathedral "344 Audio - Ghostly Presences Vol. 1" "Evil Spell" 10 24 3
loop a_cathedral "Ivo Vicic - Church Bells" "04 Church" 8 22 2 "lowpass=f=3500,volume=-8dB"
loop m_dungeon "$SG" "Shimmer Loop" 3 24 3
loop a_dungeon "Alexander Kopeikin - 100 kHz Designed Ice" "ice drift" 10 22 2 "lowpass=f=2500"
loop a_cauldron "344 Audio - Haunting Ambiences Vol. 5" "Cauldron" 30 12 1.5
loop m_boss    "Jake Fielding - Cinematic Horn Braams" "Huge-67" 0 12 2
ls -l "$OUT"; du -sk "$OUT"
