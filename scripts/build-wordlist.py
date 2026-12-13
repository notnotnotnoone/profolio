"""Build src/demos/completionist/words.json from the Completionist engine's data. Run once; commit the output.

Reads (read-only): the `wordfreq` English list and the engine's n-gram SQLite file. Run with the engine's
interpreter:  <engine>/.venv/Scripts/python.exe -I scripts/build-wordlist.py [ngrams.sqlite]
"""

import json
import re
import sqlite3
import sys
from pathlib import Path

from wordfreq import top_n_list

VOCAB = 6000  # most common plain words kept
CONTEXTS = 700  # most common words that get a bigram row
PER_CONTEXT = 8  # continuations kept per context word
PLAIN = re.compile(r"[a-z](?:[a-z']*[a-z])?")  # same filter as the engine's vocabulary.py
DEFAULT_NGRAMS = Path.home() / "AppData/Local/Completionist/ngrams.sqlite"
OUT = Path(__file__).resolve().parent.parent / "src/demos/completionist/words.json"


def main() -> None:
    ngrams = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_NGRAMS
    ranked = [w for w in top_n_list("en", 20000, wordlist="large") if PLAIN.fullmatch(w)][:VOCAB]
    freq = {w: VOCAB - rank for rank, w in enumerate(ranked)}
    vocab = set(ranked)

    db = sqlite3.connect(f"{ngrams.resolve().as_uri()}?mode=ro", uri=True)
    bigram: dict[str, dict[str, int]] = {}
    total: dict[str, int] = {}
    for w1 in ranked[:CONTEXTS]:
        row = db.execute("SELECT total FROM unigram WHERE word = ?", (w1,)).fetchone()
        rows = db.execute("SELECT w2, n FROM bigram WHERE w1 = ? ORDER BY n DESC LIMIT 60", (w1,)).fetchall()
        kept = [(w, n) for w, n in rows if w in vocab][:PER_CONTEXT]
        if row and kept:
            bigram[w1] = dict(kept)
            total[w1] = row[0]
    db.close()

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"freq": freq, "bigram": bigram, "ctxTotal": total}, separators=(",", ":")), encoding="utf-8")
    print(f"wrote {OUT}: {len(freq)} words, {len(bigram)} contexts, {OUT.stat().st_size / 1024:.0f} KB")


main()
