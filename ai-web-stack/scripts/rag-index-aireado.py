#!/usr/bin/env python3
"""Index the Aireado knowledge base into the local RAG store as a SEPARATE branch
(project='aireado'). Idempotent (sha256 content_hash). Embeds via Ollama nomic-embed-text.

Usage: python3 rag-index-aireado.py
Query it later: python3 ~/.claude/scripts/rag/rag-query.py "aireado pricing" --project aireado
"""
import hashlib
import json
import os
import sqlite3
import struct
import sys
import urllib.request
from pathlib import Path

DB = Path.home() / ".claude" / "scripts" / "rag" / "rag-store.db"
OLLAMA = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
EMBED_MODEL = "nomic-embed-text"
PROJECT = "aireado"
CHUNK_MAX, OVERLAP = 1500, 150

HOME = Path.home()
FILES = [
    HOME / "Projekty/ai-web-stack/docs/SESSION-RAG-2026-05-29.md",
    HOME / "Projekty/ai-web-stack/docs/GTM-PLAN.md",
    HOME / "Projekty/ai-layer/docs/PAYMENTS.md",
    HOME / "Projekty/ai-web-stack/README.md",
    HOME / "Projekty/ai-layer/README.md",
    HOME / "Desktop/Claude/LLM-Lens/KNOWLEDGE.md",
]


def embed(text: str) -> bytes:
    req = urllib.request.Request(
        f"{OLLAMA}/api/embeddings",
        data=json.dumps({"model": EMBED_MODEL, "prompt": text}).encode(),
        headers={"Content-Type": "application/json"},
    )
    for _ in range(3):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                vec = json.loads(r.read())["embedding"]
            return struct.pack(f"{len(vec)}f", *vec)
        except Exception as e:
            last = e
    raise last


def chunks(text: str):
    text = text.strip()
    if not text:
        return
    i = 0
    while i < len(text):
        yield text[i:i + CHUNK_MAX]
        i += CHUNK_MAX - OVERLAP


def main():
    conn = sqlite3.connect(DB)
    conn.execute("PRAGMA busy_timeout=30000")
    conn.execute("PRAGMA journal_mode=WAL")
    added = skipped = 0
    for fp in FILES:
        if not fp.exists():
            print(f"  - skip (missing): {fp}")
            continue
        text = fp.read_text(encoding="utf-8", errors="ignore")
        sid = f"aireado-{fp.stem}"
        for ch in chunks(f"[Aireado | {fp.name}]\n{text}"):
            h = hashlib.sha256(ch.encode()).hexdigest()
            if conn.execute("SELECT 1 FROM chunks WHERE content_hash=?", (h,)).fetchone():
                skipped += 1
                continue
            try:
                vec = embed(ch)
            except Exception as e:
                print(f"  ! embed failed: {e}", file=sys.stderr)
                continue
            conn.execute(
                "INSERT INTO chunks (session_id, project, ts, role, content, content_hash, embedding) VALUES (?,?,?,?,?,?,?)",
                (sid, PROJECT, "2026-05-29", "knowledge", ch, h, vec),
            )
            added += 1
        print(f"  + {fp.name}")
    conn.commit()
    n = conn.execute("SELECT COUNT(*) FROM chunks WHERE project=?", (PROJECT,)).fetchone()[0]
    conn.close()
    print(f"\nDONE. project='{PROJECT}': +{added} new, {skipped} skipped, total {n} chunks.")


if __name__ == "__main__":
    main()
