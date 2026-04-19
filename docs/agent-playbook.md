# Agent Playbook — WebQA Managed Agent

Guía operativa completa del Managed Agent. Complementa el system prompt con el rationale y los patrones aprendidos en producción.

---

## Costos de referencia (claude-sonnet-4-6)

| Tipo de token | Precio |
|---|---|
| Cache write | $3.75 / 1M |
| Cache read | $0.30 / 1M |
| Input | $3.00 / 1M |
| Output | $15.00 / 1M |

### Benchmarks de runs

| Run | Tokens | Costo | Estado |
|---|---|---|---|
| Smoke/links, 25 turns (pre-optimización) | 976,771 | $0.88 | Ineficiente |
| Perf+smoke, 18 turns (pre-optimización) | 827,850 | $1.36 | Ineficiente |
| Smoke optimizado (target) | ~106K | ~$0.16 | Target |
| Performance optimizado (target) | ~75K | ~$0.14 | Target |
| Full audit optimizado (target) | ~202K | ~$0.26 | Target |

---

## Reglas de token efficiency

### Por qué se acumula el contexto

En el Managed Agent, cada turn re-lee TODO el contexto (cache_read). Si el contexto crece de 22K a 63K tokens y hay 25 turns, el cache_read total es ~888K tokens.

Las principales causas de crecimiento de contexto:
1. **HTML descargado a /tmp y releído** — el archivo queda en el sistema pero el OUTPUT de cat /tmp/file.html vuelve al contexto
2. **curl -v verbose** — los headers TLS, redirects y timing detallado suman ~2-4K tokens por llamada
3. **Listas de resultados completas** — listar las 54 URLs verificadas (incluidas las que funcionan) vs solo las problemáticas
4. **Scripts Python largos** — el código del script mismo está en el tool_use input y cuenta tokens
5. **Idle entre turns** — si el usuario tarda >5 min en responder, el cache de 5 min expira y el contexto se re-cachea completo (paga cache_write completo de nuevo)

### Regla de oro: una pasada, output mínimo

```
❌ Descarga HTML → guarda en /tmp → otro script lee /tmp → otro script procesa
✅ Descarga HTML → procesa → imprime solo hallazgos → olvida el raw
```

---

## Protocolo anti-bot

### Contexto del problema

El sandbox de Anthropic tiene restricciones de red:
- `web_fetch` retorna `url_not_allowed` para muchos sitios (restricción de la plataforma, no del sitio)
- `web_fetch` retorna `url_not_accessible` para APIs externas como googleapis.com
- Las IPs del sandbox pueden estar en listas de bloqueo de WAFs (Cloudflare, Akamai, Imperva)

La solución es siempre **bash curl con headers completos de Chrome**.

### Por qué funciona el template de curl

El `--compressed` flag es el más crítico. Sin él:
- curl no envía `Accept-Encoding: gzip`
- El servidor Akamai/Cloudflare ve que el cliente no acepta gzip (comportamiento atípico de browsers)
- Retorna 503 como señal de bloqueo

Con headers completos incluyendo `Sec-Fetch-*`, el servidor ve una firma de browser real de Chrome y permite el acceso.

### Cookie persistence

`-c /tmp/cookies.txt -b /tmp/cookies.txt` permite:
- Mantener sesión entre páginas del mismo dominio (evita re-auth)
- Algunos sitios usan cookies como challenge inicial (Cloudflare clearance)
- Reutilizar el cookie jar del primer request en los siguientes

### Clasificación de respuestas

| Código | Servicio | Clasificación | Acción |
|---|---|---|---|
| 403 | Instagram, Facebook, Twitter/X, LinkedIn, TikTok, YouTube | Anti-bot esperado | No reportar como roto |
| 403 | Sitio propio del cliente | Posible issue real | Verificar con Python urllib |
| 429 | Cualquier servicio externo | Rate limiting | Inconcluso, no reintentar |
| 503 | Zendesk, Intercom, Freshdesk | Anti-bot de SaaS | Inconcluso |
| 503 | Sitio propio | Posible down / anti-bot | Intentar con headers completos |
| 404 | Cualquiera (con headers completos) | Roto confirmado | Reportar |
| Timeout >15s | Sitio propio | Lento / inaccesible | Reportar con datos de timing |

### Qué NO funciona desde el sandbox

- `web_fetch` para sitios del cliente
- `web_fetch` para googleapis.com (PageSpeed API)
- `web_fetch` para gtmetrix.com
- Selenium/Playwright (no disponible en el toolset)
- Lighthouse (no disponible directamente)

### Fallback chain para performance

```
1. curl a PageSpeed API: https://www.googleapis.com/pagespeedonline/v5/runPagespeed?url=...
   → Si falla: 
2. curl timing mobile (TTFB, total, size) + curl timing desktop
   → Siempre disponible, siempre reportar con aclaración de metodología
```

---

## Patrones de bash recomendados

### Fetch + análisis en una pasada (patrón canónico)

```bash
python3 - << 'PYEOF'
import urllib.request, ssl, gzip, re

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

req = urllib.request.Request(
    'https://example.com/',
    headers={
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8',
        'Accept-Language': 'es-CL,es;q=0.9,en;q=0.8',
        'Accept-Encoding': 'gzip, deflate, br',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
    }
)
with urllib.request.urlopen(req, context=ctx, timeout=20) as r:
    raw = r.read()

try:
    html = gzip.decompress(raw).decode('utf-8', errors='ignore')
except Exception:
    html = raw.decode('utf-8', errors='ignore')

# --- Análisis en memoria (nunca escribir a /tmp) ---
issues = []

title = re.search(r'<title[^>]*>([\s\S]*?)</title>', html, re.I)
if not title:
    issues.append('ISSUE: No title tag')
elif len(title.group(1).strip()) > 70:
    issues.append(f'ISSUE: Title too long ({len(title.group(1).strip())} chars)')

if not re.search(r'<meta[^>]+name=["\']description["\']', html, re.I):
    issues.append('ISSUE: No meta description')

if not re.search(r'<meta[^>]+name=["\']viewport["\']', html, re.I):
    issues.append('ISSUE: No viewport meta (mobile broken)')

h1s = re.findall(r'<h1[^>]*>', html, re.I)
if len(h1s) == 0:
    issues.append('ISSUE: No H1 tag')
elif len(h1s) > 1:
    issues.append(f'ISSUE: Multiple H1 ({len(h1s)})')

print(f'Status: 200 OK, {len(html):,} chars')
print(f'Issues: {len(issues)}')
for i in issues:
    print(f'  {i}')
PYEOF
```

### Link check (HEAD, solo problemáticos)

```bash
URLS=(
  "https://example.com/producto"
  "https://example.com/contacto"
  "https://example.com/agendar"
)

COMMON_HEADERS=(
  -H "User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
  -H "Accept: text/html,*/*;q=0.8"
  -H "Accept-Encoding: gzip, deflate, br"
  -H "Sec-Fetch-Mode: navigate"
)

for url in "${URLS[@]}"; do
  code=$(curl -s -o /dev/null -I -L --max-time 10 --compressed \
    -c /tmp/cookies.txt -b /tmp/cookies.txt \
    "${COMMON_HEADERS[@]}" \
    -w '%{http_code}' "$url")
  case $code in
    2*|3*) ;;  # OK, no imprimir
    403|429) echo "ANTIBOT $code $url" ;;
    404) echo "ROTO $code $url" ;;
    *) echo "ISSUE $code $url" ;;
  esac
  sleep 0.3
done
```

---

## Estructura del reporte

Todo issue debe tener:

```
title:          Nombre conciso del problema
severity:       critical | high | medium | low
category:       SEO | Performance | Accessibility | Functionality | Security | UX
location:       URL o sección específica
description:    Qué está mal y cómo se detectó
business_impact: Impacto en conversión, leads, soporte o confianza
recommendation: Qué hacer para arreglarlo
evidence:       Status code, timing, fragmento de HTML, etc.
```

---

## Troubleshooting

### El agente hace demasiados turns

Síntoma: run cuesta >$0.30 en smoke.
Causa: no está siguiendo los límites de tool calls o está reintentando servicios bloqueados.
Fix: verificar que la versión del agente sea >=7 con `python3 scripts/deploy-agent.py --get`.

### 503 en el sitio bajo prueba

Síntoma: primer curl devuelve 503.
Causa: falta `--compressed` o headers incompletos.
Fix: usar el template completo con todos los headers Sec-Fetch-* y `--compressed`.

### PageSpeed API retorna url_not_accessible

Causa: el sandbox de Anthropic bloquea googleapis.com via web_fetch.
Fix: usar curl directo en bash (no web_fetch). Si también falla curl, usar timing directo.

### El agente crea reporte duplicado en Notion

Causa: no verificó si ya existía antes de crear.
Fix: la regla de Notion en el system prompt exige verificar antes de crear. Si persiste, revisar que la versión del agente sea >=7.
