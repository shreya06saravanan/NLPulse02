"""Optional large language model. Without a key, callers fall back to offline rules."""
import json
import urllib.request

from . import config

def provider() -> str:
    if config.ANTHROPIC_API_KEY:
        return "anthropic"
    return "openai-compatible" if config.OPENAI_API_KEY else ""

def complete(system: str, prompt: str, max_tokens: int = 600) -> str | None:
    """Return the model's text, or None if no key is set or the service fails."""
    kind = provider()
    if not kind:
        return None
    messages = [{"role": "user", "content": prompt}]
    if kind == "anthropic":
        url = "https://api.anthropic.com/v1/messages"
        headers = {"x-api-key": config.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01"}
        body = {"model": config.ANTHROPIC_MODEL, "max_tokens": max_tokens, "system": system, "messages": messages}
    else:
        url = config.OPENAI_BASE_URL.rstrip("/") + "/chat/completions"
        headers = {"authorization": f"Bearer {config.OPENAI_API_KEY}"}
        body = {"model": config.OPENAI_MODEL, "max_tokens": max_tokens,
                "messages": [{"role": "system", "content": system}, *messages]}
    request = urllib.request.Request(url, json.dumps(body).encode(), {**headers, "content-type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=25) as response:
            data = json.load(response)
        if kind == "anthropic":
            return "".join(part.get("text", "") for part in data["content"]).strip() or None
        return data["choices"][0]["message"]["content"].strip() or None
    except Exception:  # network, quota or format problems all mean "use the offline path"
        return None
