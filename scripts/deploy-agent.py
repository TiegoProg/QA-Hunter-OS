#!/usr/bin/env python3
"""
deploy-agent.py — Despliega el Managed Agent desde agents/webqa-agent.yaml

Uso:
    python3 scripts/deploy-agent.py              # despliega con version auto
    python3 scripts/deploy-agent.py --dry-run    # muestra el payload sin enviar
    python3 scripts/deploy-agent.py --get        # muestra el estado actual del agente

Requiere: ANTHROPIC_API_KEY en .env.local o en el entorno.
"""

import json
import os
import sys
import urllib.request
import urllib.error
from pathlib import Path

# ── Config ────────────────────────────────────────────────────────────────────

AGENT_ID = "agent_011Ca9VZxYA7ZvXySfr9d9HR"
AGENT_YAML = Path(__file__).parent.parent / "agents" / "webqa-agent.yaml"
API_BASE = "https://api.anthropic.com"
BETA_HEADER = "managed-agents-2026-04-01"

# ── Helpers ───────────────────────────────────────────────────────────────────

def load_env():
    """Carga .env.local si existe."""
    env_file = Path(__file__).parent.parent / ".env.local"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip())


def get_api_key():
    load_env()
    key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not key:
        print("ERROR: ANTHROPIC_API_KEY no encontrada.")
        print("  Crea .env.local con: ANTHROPIC_API_KEY=sk-ant-...")
        sys.exit(1)
    return key


def make_headers(api_key: str) -> dict:
    return {
        "x-api-key": api_key,
        "anthropic-version": "2023-06-01",
        "anthropic-beta": BETA_HEADER,
        "content-type": "application/json",
    }


def api_get(path: str, api_key: str) -> dict:
    req = urllib.request.Request(
        f"{API_BASE}{path}",
        headers={k: v for k, v in make_headers(api_key).items() if k != "content-type"},
    )
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read())


def api_post(path: str, payload: dict, api_key: str) -> dict:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{API_BASE}{path}",
        data=data,
        method="POST",
        headers=make_headers(api_key),
    )
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read())


def parse_yaml_simple(text: str) -> dict:
    """
    Parser YAML mínimo para el formato de agents/webqa-agent.yaml.
    Maneja: strings simples, strings con |, listas de dicts, dicts anidados.
    No es un parser YAML completo — está diseñado solo para este archivo.
    """
    try:
        import yaml  # type: ignore
        return yaml.safe_load(text)
    except ImportError:
        pass

    # Fallback: intentar con PyYAML si está disponible via pip
    # Si no, leer el YAML manualmente para los campos clave
    print("AVISO: PyYAML no instalado. Instalando...")
    os.system(f"{sys.executable} -m pip install pyyaml -q")
    try:
        import yaml  # type: ignore
        return yaml.safe_load(text)
    except Exception as e:
        print(f"ERROR al parsear YAML: {e}")
        print("Instala PyYAML: pip install pyyaml")
        sys.exit(1)


def build_payload(yaml_data: dict, current_version: int) -> dict:
    """Construye el payload JSON para la API a partir del YAML."""
    payload = {
        "name": yaml_data.get("name", "WebQA Agent"),
        "description": yaml_data.get("description", ""),
        "model": yaml_data.get("model", {"id": "claude-sonnet-4-6", "speed": "standard"}),
        "system": yaml_data.get("system", ""),
        "mcp_servers": yaml_data.get("mcp_servers", []),
        "tools": yaml_data.get("tools", []),
        "skills": yaml_data.get("skills", []),
        "metadata": yaml_data.get("metadata", {}),
        "version": current_version,
    }
    # Limpiar description si viene con >-block
    if isinstance(payload["description"], str):
        payload["description"] = " ".join(payload["description"].split())
    return payload


# ── Main ──────────────────────────────────────────────────────────────────────

def cmd_get(api_key: str):
    """Muestra el estado actual del agente."""
    data = api_get(f"/v1/agents/{AGENT_ID}", api_key)
    print(f"Agent:      {data['name']}")
    print(f"ID:         {data['id']}")
    print(f"Version:    {data['version']}")
    print(f"Model:      {data['model']['id']}")
    print(f"Updated:    {data['updated_at']}")
    print(f"System:     {len(data.get('system', ''))} chars")
    tools = data.get("tools", [])
    print(f"Tools:      {[t.get('type') for t in tools]}")
    skills = data.get("skills", [])
    print(f"Skills:     {[s.get('skill_id') for s in skills]}")


def cmd_deploy(api_key: str, dry_run: bool = False):
    """Lee el YAML y despliega el agente."""
    if not AGENT_YAML.exists():
        print(f"ERROR: No se encontró {AGENT_YAML}")
        sys.exit(1)

    print(f"Leyendo {AGENT_YAML.name}...")
    yaml_text = AGENT_YAML.read_text(encoding="utf-8")
    yaml_data = parse_yaml_simple(yaml_text)

    # Obtener versión actual
    print("Obteniendo versión actual del agente...")
    current = api_get(f"/v1/agents/{AGENT_ID}", api_key)
    current_version = current["version"]
    print(f"Version actual: {current_version} -> nueva: {current_version + 1}")

    payload = build_payload(yaml_data, current_version)

    if dry_run:
        print("\n[DRY RUN] Payload que se enviaría:")
        preview = {k: v if k != "system" else f"[{len(str(v))} chars]" for k, v in payload.items()}
        print(json.dumps(preview, indent=2, ensure_ascii=False))
        return

    print("Desplegando...")
    result = api_post(f"/v1/agents/{AGENT_ID}", payload, api_key)

    print("\nSUCCESS")
    print(f"Agent ID:    {result['id']}")
    print(f"Version:     {result['version']}")
    print(f"Updated at:  {result['updated_at']}")
    print(f"System:      {len(result.get('system', ''))} chars")
    print(f"\nRecuerda actualizar CHANGELOG.md con los cambios de la v{result['version']}.")


def main():
    args = sys.argv[1:]
    api_key = get_api_key()

    if "--get" in args:
        cmd_get(api_key)
    elif "--dry-run" in args:
        cmd_deploy(api_key, dry_run=True)
    else:
        cmd_deploy(api_key, dry_run=False)


if __name__ == "__main__":
    main()
