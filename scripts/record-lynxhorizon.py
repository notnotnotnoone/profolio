"""Record real lynxhorizon-1 predictions for the portfolio demo. Run once; commit the output.

Reads the public sample session in agent-eta (examples/sample_session.jsonl) at six line prefixes,
runs the real lite (XGBoost + BGE-small), flash (RWKV-7 0.4B) and pro (RWKV-7 1.5B) models on each
prefix, and writes src/demos/lynxhorizon/session.json. Never run at build time.

Use agent-eta's own interpreter (its weights and model dependencies live there):

    C:\\projects\\products\\agent-eta\\.venv\\Scripts\\python.exe scripts/record-lynxhorizon.py [path-to-agent-eta]
"""
import json
import sys
import tempfile
from pathlib import Path

PROFOLIO = Path(__file__).resolve().parents[1]
AGENT_ETA = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else PROFOLIO.parent / "agent-eta"
OUT = PROFOLIO / "src" / "demos" / "lynxhorizon" / "session.json"

# Line prefixes of the sample session: prompt submitted, first tool call, probing the API, first
# 403, retry, second 403. Each is a real point at which predict.py can be called.
LINES = [6, 12, 16, 21, 28, 29]
MODES = [("lite", "lite"), ("flash", "rwkv-0.4b"), ("pro", "rwkv-1.5b")]
KEEP = (
    "eta_seconds",
    "eta_range",
    "remaining_tokens",
    "remaining_steps",
    "est_cost_usd",
    "status",
    "reason",
    "live_tok_per_s",
    "live_tool_s",
    "speed_note",
)


def trimmed(result: dict) -> dict:
    return {k: result[k] for k in KEEP if k in result}


def main() -> None:
    sys.path.insert(0, str(AGENT_ETA))
    from predict import load_model, predict  # noqa: E402

    raw = (AGENT_ETA / "examples" / "sample_session.jsonl").read_text(encoding="utf-8").splitlines()
    recordings: dict[str, dict[int, dict]] = {}
    for name, cli_mode in MODES:
        print(f"loading {name} ({cli_mode})...", flush=True)
        model = load_model(cli_mode)
        per_line: dict[int, dict] = {}
        for n in LINES:
            with tempfile.TemporaryDirectory() as tmp:
                session = Path(tmp) / "sample_session.jsonl"
                session.write_text("\n".join(raw[:n]) + "\n", encoding="utf-8")
                per_line[n] = trimmed(predict(session, cli_mode, model=model))
            print(f"  {name} line {n}: {per_line[n]['eta_seconds']}s", flush=True)
        recordings[name] = per_line

    ticks = []
    for n in LINES:
        ticks.append({"line": n, "done": False, "modes": {name: recordings[name][n] for name, _ in MODES}})
    done = {
        "eta_seconds": 0,
        "eta_range": [0, 0],
        "remaining_tokens": 0,
        "remaining_steps": 0,
        "est_cost_usd": 0,
        "status": "done",
        "reason": "turn complete",
    }
    ticks.append({"line": LINES[-1], "done": True, "modes": {name: dict(done) for name, _ in MODES}})

    payload = {
        "source": "agent-eta examples/sample_session.jsonl",
        "lines": LINES,
        "ticks": ticks,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {OUT}", flush=True)


if __name__ == "__main__":
    main()
