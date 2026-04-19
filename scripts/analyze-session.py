#!/usr/bin/env python3
"""
analyze-session.py — Analiza un archivo de session-events del Managed Agent.

Muestra: tokens por turn, costo total en USD, tool calls realizadas,
crecimiento del contexto, y diagnóstico de inefficiencias.

Uso:
    python3 scripts/analyze-session.py session-events-sesn_xxx.json
    python3 scripts/analyze-session.py session-events-*.json   # compara múltiples
"""

import json
import sys
from pathlib import Path

# Precios claude-sonnet-4-6 (USD por token)
PRICES = {
    "cache_creation_input_tokens": 3.75 / 1_000_000,
    "cache_read_input_tokens":     0.30 / 1_000_000,
    "input_tokens":                3.00 / 1_000_000,
    "output_tokens":              15.00 / 1_000_000,
}

PRICE_LABELS = {
    "cache_creation_input_tokens": "cache_write ($3.75/M)",
    "cache_read_input_tokens":     "cache_read  ($0.30/M)",
    "input_tokens":                "input       ($3.00/M)",
    "output_tokens":               "output      ($15.00/M)",
}


def analyze(path: Path) -> dict:
    events = json.loads(path.read_text(encoding="utf-8"))

    totals = {k: 0 for k in PRICES}
    turns = []
    tool_calls = []
    tool_results = []

    for e in events:
        etype = e.get("type", "")

        if etype == "span.model_request_end":
            u = e.get("model_usage", {})
            for k in PRICES:
                totals[k] += u.get(k, 0)
            turns.append({
                "cc": u.get("cache_creation_input_tokens", 0),
                "cr": u.get("cache_read_input_tokens", 0),
                "inp": u.get("input_tokens", 0),
                "out": u.get("output_tokens", 0),
                "ctx": u.get("cache_creation_input_tokens", 0) + u.get("cache_read_input_tokens", 0),
            })

        elif etype == "agent.tool_use":
            inp = e.get("input", {})
            raw = inp.get("command", inp.get("url", inp.get("query", "")))
            tool_calls.append({
                "name": e.get("name", ""),
                "input_preview": str(raw)[:120],
                "is_error": False,
            })

        elif etype == "agent.tool_result":
            content = e.get("content", [])
            text = ""
            if isinstance(content, list):
                for c in content:
                    if isinstance(c, dict) and c.get("type") == "text":
                        text = c.get("text", "")[:200]
                        break
            tool_results.append({
                "is_error": e.get("is_error", False),
                "preview": text,
            })

    total_cost = sum(totals[k] * PRICES[k] for k in PRICES)
    total_tokens = sum(totals.values())

    # Diagnostics
    max_ctx = max((t["ctx"] for t in turns), default=0)
    ctx_growth = max_ctx - (turns[0]["ctx"] if turns else 0)
    cache_waste = sum(t["cr"] for t in turns[1:])  # re-reads after first turn

    errors = [r for r in tool_results if r["is_error"]]
    large_outputs = [r for r in tool_results if len(r.get("preview", "")) > 150]

    return {
        "path": path.name,
        "totals": totals,
        "total_tokens": total_tokens,
        "total_cost": total_cost,
        "turns": turns,
        "tool_calls": tool_calls,
        "tool_results": tool_results,
        "errors": errors,
        "max_ctx": max_ctx,
        "ctx_growth": ctx_growth,
        "cache_waste": cache_waste,
    }


def print_report(r: dict):
    sep = "─" * 60

    print(f"\n{'═' * 60}")
    print(f"  {r['path']}")
    print(f"{'═' * 60}")

    # Token breakdown
    print("\nTOKENS:")
    for k, label in PRICE_LABELS.items():
        v = r["totals"][k]
        cost = v * PRICES[k]
        print(f"  {label}: {v:>10,}  ${cost:.4f}")
    print(f"  {'─' * 40}")
    print(f"  TOTAL:                  {r['total_tokens']:>10,}  ${r['total_cost']:.4f}")

    # Turns
    print(f"\nTURNS ({len(r['turns'])}):")
    for i, t in enumerate(r["turns"], 1):
        bar = "█" * min(int(t["ctx"] / 2000), 30)
        print(f"  Turn {i:2d}: ctx={t['ctx']:6,} new={t['cc']:5,} out={t['out']:4,}  {bar}")

    print(f"\n  Context growth: {r['turns'][0]['ctx'] if r['turns'] else 0:,} → {r['max_ctx']:,} tokens")
    print(f"  Cache re-reads: {r['cache_waste']:,} tokens (turns 2+)")

    # Tool calls
    print(f"\nTOOL CALLS ({len(r['tool_calls'])}):")
    for i, tc in enumerate(r["tool_calls"], 1):
        print(f"  {i:2d}. [{tc['name']}] {tc['input_preview'][:80]}")

    # Errors
    if r["errors"]:
        print(f"\nERRORS ({len(r['errors'])}):")
        for e in r["errors"]:
            print(f"  - {e['preview'][:100]}")

    # Diagnóstico
    print(f"\nDIAGNÓSTICO:")
    issues = []
    if len(r["turns"]) > 10:
        issues.append(f"  ALTO: {len(r['turns'])} turns (ideal: <8 para smoke, <5 para perf)")
    if r["ctx_growth"] > 20000:
        issues.append(f"  ALTO: contexto creció {r['ctx_growth']:,} tokens (ideal: <10K por run)")
    if r["cache_waste"] > 200000:
        issues.append(f"  ALTO: {r['cache_waste']:,} tokens de cache re-reads (posible idle entre turns)")
    if len(r["errors"]) > 2:
        issues.append(f"  AVISO: {len(r['errors'])} tool errors (posibles reintentos innecesarios)")
    if not issues:
        issues.append("  OK: Sin inefficiencias detectadas")
    for issue in issues:
        print(issue)

    print()


def compare(reports: list[dict]):
    if len(reports) < 2:
        return
    print(f"\n{'═' * 60}")
    print("  COMPARACIÓN")
    print(f"{'═' * 60}")
    print(f"\n  {'Sesión':<45} {'Tokens':>10} {'Costo':>8} {'Turns':>6}")
    print(f"  {'─' * 45} {'─' * 10} {'─' * 8} {'─' * 6}")
    for r in reports:
        print(f"  {r['path'][:45]:<45} {r['total_tokens']:>10,} ${r['total_cost']:>7.4f} {len(r['turns']):>6}")
    total_cost = sum(r["total_cost"] for r in reports)
    print(f"\n  TOTAL USD: ${total_cost:.4f}")


def main():
    paths = [Path(a) for a in sys.argv[1:] if not a.startswith("--")]
    if not paths:
        print("Uso: python3 scripts/analyze-session.py session-events-sesn_xxx.json")
        sys.exit(1)

    reports = []
    for p in paths:
        if not p.exists():
            print(f"ERROR: No encontrado: {p}")
            continue
        try:
            r = analyze(p)
            print_report(r)
            reports.append(r)
        except Exception as e:
            print(f"ERROR procesando {p}: {e}")

    if len(reports) > 1:
        compare(reports)


if __name__ == "__main__":
    main()
