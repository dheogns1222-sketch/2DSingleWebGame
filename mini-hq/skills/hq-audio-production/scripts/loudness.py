"""ffmpeg loudnorm 분석으로 통합 라우드니스/트루피크를 측정한다. 사용: python loudness.py 파일 [--target -16] [--tp -1]
종료 코드: 0 목표 이내(±1 LU, 트루피크 한도 이내) / 2 목표 이탈 / 3 측정 실패. 창을 띄우지 않는다."""
import argparse, json, re, shutil, subprocess, sys

p = argparse.ArgumentParser()
p.add_argument("file")
p.add_argument("--target", type=float)
p.add_argument("--tp", type=float, default=-1.0)
a = p.parse_args()

ff = shutil.which("ffmpeg")
if not ff:
    sys.exit("ffmpeg 없음")
flags = subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
r = subprocess.run([ff, "-hide_banner", "-nostats", "-i", a.file, "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                   capture_output=True, text=True, creationflags=flags, timeout=300)
m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", r.stderr, re.S)
if not m:
    print(json.dumps({"error": "측정 실패(오디오 없음 또는 ffmpeg 오류)", "stderr": r.stderr[-300:]}, ensure_ascii=False))
    sys.exit(3)
d = json.loads(m.group(0))
res = {"파일": a.file, "통합_LUFS": float(d["input_i"]), "트루피크_dBTP": float(d["input_tp"]), "LRA": float(d["input_lra"])}
ok = res["트루피크_dBTP"] <= a.tp
if a.target is not None:
    res["목표_LUFS"] = a.target
    res["차이_LU"] = round(res["통합_LUFS"] - a.target, 2)
    ok = ok and abs(res["차이_LU"]) <= 1.0
res["판정"] = "통과" if ok else "목표 이탈"
print(json.dumps(res, ensure_ascii=False, indent=1))
sys.exit(0 if ok else 2)
