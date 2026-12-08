# usage: run.sh <folder> <name> <query> [budget]
# S = folder holding __test.js / __test.html and where screenshots go (set TEST_DIR to override)
S="${TEST_DIR:-$(cd "$(dirname "$0")" && pwd)}"
CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
timeout 400 "$CH" --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --enable-logging=stderr --user-data-dir="$S/prof" --window-size=${W:-640,360} --virtual-time-budget=${4:-12000} --screenshot="$S/$2.png" "http://localhost:8766/$1/__test.html?test=1&$3" 2>"$S/$2.log"
grep -oE '"AUTOTEST[^"]*"|failed to load[^"]*' "$S/$2.log"
