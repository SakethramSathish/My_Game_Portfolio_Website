#!/usr/bin/env bash
# The sandbox discards node_modules, dist, ~/.cache and ~/.local between turns (and sometimes mid
# session), which takes the whole QA toolchain with it: vite, playwright, chromium and the apt libs
# chromium needs. Re-running this gets the box back to "can build, render and screenshot" — about a
# minute when everything is gone, a few seconds when it is not.
#
# Two things this script exists to remember:
#   * `vite: not found` during a build is a wiped node_modules, not a broken script.
#   * apt's pinned package list here is stale and 404s for several libraries, so missing sonames are
#     resolved straight from the pool. Pool paths are two levels deep (/pool/main/<first letter>/
#     <source>/); a wrong level returns a 404 page that `curl -O` saves under the source's name as if
#     it had worked, which then silently leaves the library missing.
set -u
cd /home/user
CH=/home/user/.cache/ms-playwright/chromium-1140/chrome-linux/chrome

[ -x pixel-portfolio/node_modules/.bin/vite ] || (cd pixel-portfolio && npm install --no-audit --no-fund >/dev/null 2>&1)
[ -d node_modules/playwright-core ] || npm install --no-audit --no-fund playwright-core@1.48.2 >/dev/null 2>&1
[ -x "$CH" ] || PLAYWRIGHT_BROWSERS_PATH=/home/user/.cache/ms-playwright \
  node node_modules/playwright-core/cli.js install chromium >/dev/null 2>&1

  # ATK note: in trixie libatk1.0-0t64 is BUILT FROM the at-spi2-core source, so a/atk1.0 only ever
  # holds the 2.36 leftover. Taking atk-bridge from a/at-spi2-core and atk from a/atk1.0 pairs a
  # 2.56 bridge with a 2.36 atk and chrome dies at load with "undefined symbol:
  #  atk_object_get_help_text" — a version-skew failure, not a missing file, which is why the family and
  # not the soname decides the directory.
#
  # soname -> "<package candidates>|<pool dir candidates>". Keys are matched case-INSENSITIVELY: ldd
# prints libXdamage.so.1 and libXRes.so.1 with a capital X, and a case-sensitive lookup quietly skips
# them, which costs a whole debugging cycle. Package candidates are tried in order because Debian
# renames time_t-sensitive libs with a t64 suffix in some suites and not others (libatk1.0-0 here,
# libatk1.0-0t64 there). Pool dirs are explicit because the source package rarely matches the binary
# name (libcups2t64 lives in c/cups, every X lib under libx/, not l/).
declare -A MAP=(
  [libnss3.so]="libnss3|n/nss" [libnssutil3.so]="libnss3|n/nss" [libsmime3.so]="libnss3|n/nss"
  [libnspr4.so]="libnspr4|n/nspr" [libplc4.so]="libnspr4|n/nspr" [libplds4.so]="libnspr4|n/nspr"
  [libssl3.so]="libnss|n/nss"
  [libatk-1.0.so.0]="libatk1.0-0t64 libatk1.0-0|a/at-spi2-core a/atk1.0"
  [libatk-bridge-2.0.so.0]="libatk-bridge2.0-0t64 libatk-bridge2.0-0|a/at-spi2-core"
  [libatspi.so.0]="libatspi2.0-0t64 libatspi2.0-0|a/at-spi2-core"
  [libcups.so.2]="libcups2t64 libcups2|c/cups"
  [libxdamage.so.1]="libxdamage1|libx/libxdamage"
  [libxres.so.1]="libxres1|libx/libxres"
  [libxkbcommon.so.0]="libxkbcommon0|libx/libxkbcommon l/libxkbcommon"
  [libxfixes.so.3]="libxfixes3|libx/libxfixes" [libxext.so.6]="libxext6|libx/libxext"
  [libx11-xcb.so.1]="libx11-xcb1|libx/libx11" [libxcb.so.1]="libxcb1|libx/libxcb"
  [libasound.so.2]="libasound2t64 libasound2|a/alsa-lib s/alsa"
  [libavahi-common.so.3]="libavahi-common3|a/avahi" [libavahi-client.so.3]="libavahi-client3|a/avahi"
  [libdbus-1.so.3]="libdbus-1-3|d/dbus" [libexpat.so.1]="libexpat1|e/expat"
  [libdrm.so.2]="libdrm2|l/libdrm" [libgbm.so.1]="libgbm1|m/mesa"
)
mkdir -p /home/user/.local/debs /home/user/.local/extract
cd /home/user/.local/debs
# The pool is shared across suites, so "newest" is usually the wrong answer: a sid build can require a
# glibc newer than this image has, and it then fails at load with a *version* error that reads exactly
# like a missing file. Prefer whatever this image's apt index pins, then any distro-suffixed build.
pick_version() { # $1 = package name -> echoes a version string or nothing
  apt-cache show "$1" 2>/dev/null | awk '/^Version: /{print $2; exit}'
}
SYS_LIB="/usr/lib/x86_64-linux-gnu:/lib/x86_64-linux-gnu"
# Which pool dir satisfied which soname last time, so a family stays in one place.
RES="/home/user/.local/extract/.resolved"
declare -A SEEN=()
[ -f "$RES" ] && while IFS='|' read -r rso rd _; do [ -n "${rso:-}" ] && SEEN["$rso"]="${rd:-}"; done < "$RES"
# Siblings that MUST come from the same source directory: taking the 2.56 bridge from a/at-spi2-core and
# ATK from a/atk1.0 pairs a new caller with an old callee, and chrome dies at load with "undefined
# symbol: atk_object_get_help_text" — a version-skew failure that reads like a missing file.
declare -A GROUP=(
  [libatk-1.0.so.0]="libatk-bridge-2.0.so.0 libatspi.so.0"
  [libatk-bridge-2.0.so.0]="libatk-1.0.so.0 libatspi.so.0"
  [libatspi.so.0]="libatk-1.0.so.0 libatk-bridge-2.0.so.0"
  [libcups.so.2]="libavahi-common.so.3 libavahi-client.so.3"
  [libavahi-common.so.3]="libavahi-client.so.3 libcups.so.2"
  [libavahi-client.so.3]="libavahi-common.so.3 libcups.so.2"
)
famdirs() { # $1 = soname -> dirs its already-resolved siblings came from, most recent first
  # `so` MUST be bound to $1: declared-and-empty under `set -u` made this return nothing, so the
  # family hint silently did nothing and only the explicit MAP order was saving us.
  local so="$1" d out=""
  for d in ${GROUP[$so]:-}; do
    [ -n "${SEEN[$d]:-}" ] && out="$out ${SEEN[$d]}"
  done
  [ -n "${SEEN[$so]:-}" ] && out="$out ${SEEN[$so]}"
  echo $out
}
for round in 1 2 3; do
  # Recompute the path from what has actually landed, BEFORE asking ldd what is missing. The libcups
  # just extracted pulls in libavahi-common3, and a dependency of an unresolved library never appears in
  # ldd's output at all — so with the fresh extract dir off the path, avahi was invisible to every round,
  # and the loop reported "2 missing" three times without a diagnostic because the blind spot was its own.
  export LD_LIBRARY_PATH="$(find /home/user/.local/extract -name '*.so*' -printf '%h\n' 2>/dev/null | sort -u | tr '\n' ':')$SYS_LIB"
  still=$(ldd "$CH" 2>/dev/null | awk '/not found/{print tolower($1)}' | awk '/^lib/{print}' | sort -u)
  [ -z "$still" ] && break
  : > /dev/null
  for so in $still; do
    pair="${MAP[$so]:-}"
    if [ -z "$pair" ]; then echo "  ! no package known for $so"; continue; fi
    pkgs=${pair%%|*}; dirs=${pair##*|}
    # family dirs first: they are the ones that actually pair at link time
    fam=$(famdirs "$so")
    [ -n "$fam" ] && dirs="$fam $dirs"
    got=""
    for pkg in $pkgs; do
      pin=$(pick_version "$pkg")
      for d in $dirs; do
        idx=$(curl -s "http://deb.debian.org/debian/pool/main/$d/")
        if [ -z "$idx" ]; then echo "    ~ $d: empty index (wrong pool dir?)"; continue; fi
        all=$(echo "$idx" | grep -oE "href=\"${pkg}_[^\"]*_amd64\.deb\"" | sed 's/href="//;s/"//')
        if [ -z "$all" ]; then echo "    ~ $d: no ${pkg}_*.deb in this suite"; continue; fi
        f=""
        if [ -n "$pin" ]; then
          esc=$(echo "$pin" | sed 's/+/%2b/g')
          f=$(echo "$all" | grep -m1 -F "${pkg}_${esc}_amd64.deb")
        fi
        [ -z "$f" ] && f=$(echo "$all" | grep -E "deb[0-9]+" | sort -V | tail -1)
        [ -z "$f" ] && f=$(echo "$all" | sort -V | tail -1)
        if [ -n "$f" ]; then
          out=$(echo "$f" | sed 's/%2b/+/g')
          [ -f "$out" ] || curl -sfO "http://deb.debian.org/debian/pool/main/$d/$f" || { echo "  ! $f not fetched"; continue 2; }
          if dpkg-deb -x "$out" /home/user/.local/extract >/dev/null 2>&1; then
            got=1; echo "  + $so <- $out"; echo "$so|$d|$out" >> "$RES.tmp"
            SEEN["$so"]="$d"
          fi
          break 2
        fi
      done
    done
    [ -z "$got" ] && echo "  ! $so unresolved (pkgs: $pkgs dirs: $dirs)"
  done
done
mkdir -p /home/user/.local/debs /home/user/.local/extract
cd /home/user/.local/debs

# Drop any extracted library the system already ships. LD_LIBRARY_PATH wins over the system paths, so
# a newer soname here shadows a perfectly good /usr/lib one and fails at load with a glibc version
# complaint — which looks exactly like a missing library and sends you installing more.
for so in $(find /home/user/.local/extract -name '*.so*' -type f); do
  name=$(basename "$so")
  if [ -e "/usr/lib/x86_64-linux-gnu/$name" ] || [ -e "/lib/x86_64-linux-gnu/$name" ] || [ -e "/usr/lib/$name" ]; then
    rm -f "$so"
  fi
done
find /home/user/.local/extract -type d -empty -delete 2>/dev/null

if [ -f "$RES.tmp" ]; then
  cat "$RES.tmp" >> "$RES" 2>/dev/null
  sort -u -t'|' -k1,1 "$RES" -o "$RES" 2>/dev/null
  rm -f "$RES.tmp"
fi
export LD_LIBRARY_PATH="$(find /home/user/.local/extract -name '*.so*' -printf '%h\n' | sort -u | tr '\n' ':')$SYS_LIB"

# Self-heal the version-skew case. Chrome can find every library and still die with "undefined symbol:
# X", because the extracted library that CALLS X was paired with an older extracted library that USED to
# provide it — two packages from the same source family resolved from two different pool directories.
# That reads like a missing file and sends you installing more. So: find every extracted lib with an
# undefined reference to the missing symbol, drop its locally-extracted dependencies, and resolve those
# sonames again with the family hint, which now points at the directory that satisfied the caller.
if ! "$CH" --version >/dev/null 2>&1; then
  err=$("$CH" --version 2>&1 | tail -1)
  case "$err" in
    *"undefined symbol"*)
      off=$(printf '%s\n' "$err" | sed -n 's/.*undefined symbol: *//p' | head -1)
      echo "  ! symbol mismatch ($off): re-resolving the local deps of every caller"
      for lib in $(find /home/user/.local/extract -name '*.so*' -type f); do
        nm -D --undefined-only "$lib" 2>/dev/null | grep -qE "[[:space:]]${off}$" || continue
        for son in $(ldd "$lib" 2>/dev/null | awk -v re="/home/user/.local/extract" '$3 ~ re {print $1}'); do
          path=$(ldd "$lib" 2>/dev/null | awk -v s="$son" '$1 == s {print $3; exit}')
          [ -n "$path" ] || continue
          echo "    - dropping $son (wrong build for $(basename "$lib"))"
          find "$(dirname "$path")" -maxdepth 1 -name "${son}*" -delete
          find "$(dirname "$path")" -name "${son}*" -delete 2>/dev/null
          [ -f "$RES" ] && grep -v "^${son}|" "$RES" > "$RES.n" 2>/dev/null && mv "$RES.n" "$RES"
          unset "SEEN[$son]"
        done
      done
      for round in 1 2; do
        still=$(ldd "$CH" 2>/dev/null | awk '/not found/{print tolower($1)}' | awk '/^lib/{print}' | sort -u)
        [ -z "$still" ] && break
        for so in $still; do
          pair="${MAP[$so]:-}"
          [ -z "$pair" ] && continue
          pkgs=${pair%%|*}
          dirs="$(famdirs "$so") ${pair##*|}"
          for pkg in $pkgs; do
            for d in $dirs; do
              f=$(curl -s "http://deb.debian.org/debian/pool/main/$d/" | grep -oE "href=\"${pkg}_[^\"]*_amd64\\.deb\"" | sed 's/href="//;s/"//' | sort -V | tail -1)
              [ -z "$f" ] && continue
              out=$(printf '%s' "$f" | sed 's/%2b/+/g')
              [ -f "$out" ] || curl -sfO "http://deb.debian.org/debian/pool/main/$d/$f" || continue
              if dpkg-deb -x "$out" /home/user/.local/extract >/dev/null 2>&1; then
                echo "  + $so <- $out (family re-resolve)"
                echo "$so|$d|$out" >> "$RES"
                SEEN["$so"]="$d"
                break 2
              fi
            done
          done
        done
      done
      ;;
  esac
fi

echo "still missing: $(ldd "$CH" 2>/dev/null | grep -c 'not found')"
"$CH" --version 2>&1 | tail -1
echo "export LD_LIBRARY_PATH=\"$LD_LIBRARY_PATH\"" > /home/user/.local/browser-env.sh
echo "wrote /home/user/.local/browser-env.sh (re-extract it before any browser gate)"
