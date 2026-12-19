import type { Config, Context } from "@netlify/functions"

// Analyse d'un repas (photo ou description) par Claude, pour la version hébergée sur Netlify.
// Variables d'environnement :
//   ANTHROPIC_API_KEY  (obligatoire, secrète) — clé API Anthropic
//   APP_CODE           (facultative) — code d'accès à partager avec votre entourage
//   ANTHROPIC_MODEL    (facultative) — modèle à utiliser, par défaut claude-sonnet-5-5

const MODEL_DEFAULT = "claude-sonnet-5-5"
const MAX_IMAGE_B64 = 4_000_000 // ~3 Mo d'image, l'app réduit déjà les photos à ~1100 px
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"]

const clip = (s: unknown, n: number) => String(s ?? "").replace(/[«»]/g, '"').slice(0, n).trim()

function buildPrompt(extra: string) {
  return `Tu es un nutritionniste expert. ${extra}
Estime au mieux chaque aliment visible ou cité avec une quantité réaliste (portion française standard si rien n'est précisé), puis ses calories et macronutriments.
Réponds UNIQUEMENT avec un objet JSON, sans texte autour, de cette forme :
{"nom":"nom court et appétissant du repas en français","aliments":[{"nom":"aliment","quantite":"ex. 150 g","kcal":0,"proteines":0,"glucides":0,"lipides":0}],"confiance":"faible|moyenne|élevée","note":"une phrase utile, par ex. ce qui pourrait changer l'estimation (huile, sauce…)"}
Si ce n'est pas de la nourriture, renvoie {"nom":"","aliments":[],"confiance":"faible","note":"Je ne vois pas de repas."}. Valeurs en nombres, protéines/glucides/lipides en grammes.`
}

function parseJSON(text: string) {
  try { return JSON.parse(text) } catch {}
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  if (fence) try { return JSON.parse(fence[1]) } catch {}
  const a = text.indexOf("{"), b = text.lastIndexOf("}")
  if (a >= 0 && b > a) try { return JSON.parse(text.slice(a, b + 1)) } catch {}
  return null
}

const err = (code: string, status: number) => Response.json({ code }, { status })

export default async (req: Request, _context: Context) => {
  if (req.method !== "POST") return err("method_not_allowed", 405)

  const appCode = Netlify.env.get("APP_CODE")
  if (appCode && req.headers.get("x-app-code") !== appCode) return err("need_code", 401)

  const apiKey = Netlify.env.get("ANTHROPIC_API_KEY")
  if (!apiKey) return err("not_configured", 500)
  const baseUrl = (Netlify.env.get("ANTHROPIC_BASE_URL") || "https://api.anthropic.com").replace(/\/$/, "")

  let body: any
  try { body = await req.json() } catch { return err("invalid_request", 400) }

  const content: any[] = []
  let extra: string
  if (body?.kind === "photo") {
    const img = body.image
    if (!img || !TYPES.includes(img.type) || typeof img.data !== "string" || img.data.length > MAX_IMAGE_B64)
      return err("image_rejected", 400)
    content.push({ type: "image", source: { type: "base64", media_type: img.type, data: img.data } })
    const hint = clip(body.hint, 200)
    extra = `Analyse la photo de ce repas.${hint ? ` Précision de l'utilisateur : « ${hint} ».` : ""}`
  } else if (body?.kind === "text") {
    const text = clip(body.text, 600)
    if (!text) return err("invalid_request", 400)
    extra = `Voici la description d'un repas : « ${text} ».`
  } else return err("invalid_request", 400)
  content.push({ type: "text", text: buildPrompt(extra) })

  let res: Response
  try {
    res = await fetch(`${baseUrl}/v1/messages`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: Netlify.env.get("ANTHROPIC_MODEL") || MODEL_DEFAULT,
        max_tokens: 1500,
        messages: [{ role: "user", content }],
      }),
    })
  } catch {
    return err("upstream_error", 502)
  }

  if (res.status === 429 || res.status === 529) return err("rate_limited", 429)
  if (res.status === 401 || res.status === 403) return err("not_configured", 500)
  if (!res.ok) {
    console.error("Anthropic API", res.status, (await res.text()).slice(0, 500))
    return err("upstream_error", 502)
  }

  const data: any = await res.json()
  const text = (data?.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("")
  const out = parseJSON(text)
  if (!out) return err("invalid_json", 502)
  return Response.json(out)
}

export const config: Config = {
  path: "/api/analyze",
  method: "POST",
  // limite par adresse IP pour éviter les abus : 20 analyses par minute
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ["ip", "domain"] },
}
