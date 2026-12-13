"""Record real flexrouter failover traffic for the portfolio demo.

Run a *separate* flexrouter service against a COPY of your flexrouter home, so
your real settings and keys are never touched:

    # 1. copy config.yaml, keys.json, overrides.json (and state/) into a temp
    #    dir and change `port:` in the copy's config.yaml (e.g. 4892)
    # 2. FLEXROUTER_HOME=<copy> flexrouter serve
    # 3. FLEXROUTER_HOME=<copy> python scripts/record-flexrouter.py \
    #        --base-url http://127.0.0.1:4892 --out src/demos/flexrouter/recording.json

Around 1/3 and 2/3 of the way through, one provider is taken down by replacing
its key with an invalid value in the COPY's keys.json (the service hot-reloads
it). Each is restored before the end. Key values are never printed or written.
Events come from the service's own request traces, so nothing is invented.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from flexrouter import FlexRouter, RouterBusy, RouterError

PROMPT = [{"role": "user", "content": "Reply with the word ok."}]
BUCKETS = ["fast", "fast", "smart"]
BAD_KEY = "invalid-key-for-demo"


def real_home() -> Path:
    base = os.environ.get("LOCALAPPDATA") or str(Path.home() / ".local" / "share")
    return (Path(base) / "flexrouter").resolve()


def write_keys(path: Path, data: dict) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, indent=2), encoding="utf-8")
    os.replace(tmp, path)


def break_provider(path: Path, original: dict, provider: str) -> None:
    broken = json.loads(json.dumps(original))
    for entry in broken.get(provider, []):
        entry["secret"] = BAD_KEY
    write_keys(path, broken)


def parse_traces(path: Path, start_ms: float) -> list[dict]:
    events: list[dict] = []
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        tr = json.loads(line)
        at = dt.datetime.fromisoformat(tr["at"].replace("Z", "+00:00")).timestamp() * 1000
        t = max(0, round(at - start_ms))
        failed = [a for a in tr.get("attempts", []) if a.get("provider")]
        ans = tr.get("answered_by") or {}
        for a in failed:
            events.append({"t": t, "provider": a["provider"], "model": a["model"],
                           "outcome": "fail", "ms": int(a.get("ms") or 0)})
        if tr.get("ok") and ans.get("provider"):
            ev = {"t": t, "provider": ans["provider"], "model": ans["model"],
                  "outcome": "rerouted" if failed else "ok", "ms": int(tr["ms_total"])}
            if failed:
                ev["from"] = failed[0]["provider"]
            events.append(ev)
    events.sort(key=lambda e: e["t"])
    return events


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--base-url", required=True)
    ap.add_argument("--count", type=int, default=300)
    ap.add_argument("--interval", type=float, default=2.8, help="seconds between requests")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--down", nargs=2, default=["googleai", "mistral"],
                    help="providers to take down at 1/3 and 2/3")
    args = ap.parse_args()

    home = Path(os.environ["FLEXROUTER_HOME"]).resolve()
    if home == real_home():
        sys.exit("refusing to run against the real flexrouter home")
    keys_path = home / "keys.json"
    traces = home / "state" / "traces.jsonl"
    original = json.loads(keys_path.read_text(encoding="utf-8"))
    traces.unlink(missing_ok=True)

    local = threading.local()  # FlexRouter's sync wrapper is not thread-safe
    start = time.time()
    down_at = {args.count // 3: args.down[0], 2 * args.count // 3: args.down[1]}
    up_at = {args.count // 3 + args.count // 8: True, 2 * args.count // 3 + args.count // 8: True}
    def send(i: int) -> None:
        try:
            if not hasattr(local, 'router'):
                local.router = FlexRouter(base_url=args.base_url)
            local.router.generate(PROMPT, tier=BUCKETS[i % len(BUCKETS)], max_tokens=128)
        except (RouterBusy, RouterError) as e:
            print(f"[{i}] {type(e).__name__}", flush=True)

    # Requests start on a steady clock; a few run at once so one slow
    # (rate-limited) answer doesn't stall the pace.
    try:
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            for i in range(args.count):
                if i in down_at:
                    break_provider(keys_path, original, down_at[i])
                    print(f"[{i}] took a provider down", flush=True)
                    time.sleep(1.5)
                if i in up_at:
                    write_keys(keys_path, original)
                    print(f"[{i}] restored keys", flush=True)
                    time.sleep(1.5)
                pool.submit(send, i)
                time.sleep(args.interval)
    finally:
        write_keys(keys_path, original)
        time.sleep(2)

    events = parse_traces(traces, start * 1000)
    providers = sorted({e["provider"] for e in events})
    rec = {"recordedAt": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
           "providers": providers, "events": events}
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(rec, indent=1) + "\n", encoding="utf-8")
    kinds = {k: sum(e["outcome"] == k for e in events) for k in ("ok", "fail", "rerouted")}
    print(f"wrote {len(events)} events {kinds} providers={providers}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
