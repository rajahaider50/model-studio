#!/data/data/com.termux/files/usr/bin/bash
# Model Studio — one-command Termux launcher
# Runs the browser UI locally. Full Hunyuan3D inference remains on Kaggle T4x2.
set -Eeuo pipefail

REPO_URL="${MODEL_STUDIO_REPO:-https://github.com/rajahaider50/model-studio.git}"
APP_DIR="${MODEL_STUDIO_DIR:-$HOME/model-studio}"
PORT="${MODEL_STUDIO_PORT:-3000}"
LOG_FILE="$APP_DIR/termux-server.log"
PID_FILE="$APP_DIR/.termux-server.pid"
FOREGROUND=0

usage() {
  cat <<'EOF'
Model Studio Termux launcher

Usage:
  bash termux-start.sh              Clone/update repo and start server
  bash termux-start.sh --foreground Start server in the current terminal
  bash termux-start.sh --stop       Stop the background server
  bash termux-start.sh --status     Show server status

Optional environment variables:
  MODEL_STUDIO_DIR   Installation directory (default: ~/model-studio)
  MODEL_STUDIO_PORT  Port (default: 3000)
EOF
}

for arg in "$@"; do
  case "$arg" in
    --foreground) FOREGROUND=1 ;;
    --stop)
      if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
        kill "$(cat "$PID_FILE")" || true
        echo "Stopped Model Studio (PID $(cat "$PID_FILE"))."
      else
        echo "Model Studio is not running."
      fi
      rm -f "$PID_FILE"
      exit 0
      ;;
    --status)
      if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
        echo "Model Studio is running (PID $(cat "$PID_FILE"), port $PORT)."
        echo "Log: $LOG_FILE"
      else
        echo "Model Studio is not running."
      fi
      exit 0
      ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option: $arg" >&2; usage >&2; exit 2 ;;
  esac
done

command -v pkg >/dev/null 2>&1 || {
  echo "This launcher must be run inside Termux, not a regular Linux shell." >&2
  exit 1
}

# Install only the packages needed by this local web app.
echo "[1/4] Updating Termux packages..."
pkg update -y
pkg install -y git nodejs-lts

if [[ -d "$APP_DIR/.git" ]]; then
  echo "[2/4] Updating existing checkout: $APP_DIR"
  git -C "$APP_DIR" fetch --depth 1 origin main
  git -C "$APP_DIR" reset --hard origin/main
else
  echo "[2/4] Cloning $REPO_URL into $APP_DIR"
  rm -rf "$APP_DIR"
  git clone --depth 1 "$REPO_URL" "$APP_DIR"
fi

cd "$APP_DIR"
[[ -f package.json ]] || { echo "package.json not found in $APP_DIR" >&2; exit 1; }

echo "[3/4] Installing JavaScript dependencies..."
if [[ -f package-lock.json ]]; then
  npm ci --no-audit --no-fund
else
  npm install --no-audit --no-fund
fi

# Stop an older launcher process for this app, if present.
if [[ -f "$PID_FILE" ]] && kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
  kill "$(cat "$PID_FILE")" || true
  sleep 1
fi
rm -f "$PID_FILE"

LOCAL_URL="http://127.0.0.1:$PORT"
LAN_IP=""
if command -v ip >/dev/null 2>&1; then
  # Some Termux/Android builds return a non-zero status for `ip route get`.
  # LAN discovery is optional and must never prevent the local server starting.
  LAN_IP="$(ip route get 1.1.1.1 2>/dev/null | awk '{for(i=1;i<=NF;i++) if ($i=="src") {print $(i+1); exit}}' || true)"
fi

cat <<EOF
[4/4] Starting Model Studio...

Local URL: $LOCAL_URL
EOF
[[ -n "$LAN_IP" ]] && echo "Same Wi-Fi URL: http://$LAN_IP:$PORT"
echo "Log file: $LOG_FILE"
echo
cat <<'EOF'
Important:
- Browser GPU mode runs in Chrome/WebView through WebGL.
- Full AI Hunyuan3D generation still runs in Kaggle T4x2.
- In the website open 3D Gen -> Full AI 3D (Kaggle GPU), paste the
  HTTPS trycloudflare.com URL printed by the Kaggle server cell, then
  press Check GPU.
EOF

if [[ "$FOREGROUND" == "1" ]]; then
  exec npm run dev -- --host 0.0.0.0 --port "$PORT"
else
  nohup npm run dev -- --host 0.0.0.0 --port "$PORT" >"$LOG_FILE" 2>&1 &
  echo $! > "$PID_FILE"
  sleep 2
  if ! kill -0 "$(cat "$PID_FILE")" 2>/dev/null; then
    echo "Server failed to start. Last log lines:" >&2
    tail -40 "$LOG_FILE" >&2 || true
    exit 1
  fi
  echo "Server started in background (PID $(cat "$PID_FILE"))."
  echo "Stop it later with: bash $APP_DIR/termux-start.sh --stop"
fi
