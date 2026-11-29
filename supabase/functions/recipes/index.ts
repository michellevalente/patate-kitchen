// Supabase Edge Function "recipes": talks to Spoonacular for the app.
// The Spoonacular key stays here (secret SPOONACULAR_KEY), never in the app's public code.
// Only the household emails below may use it.
const ALLOWED = ["michelle.valentes@gmail.com"];

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  // Who is asking?
  const auth = req.headers.get("Authorization") ?? "";
  const who = await fetch(Deno.env.get("SUPABASE_URL") + "/auth/v1/user", {
    headers: { Authorization: auth, apikey: req.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "" },
  });
  if (!who.ok) return json({ error: "Please sign in again." }, 401);
  const user = await who.json();
  if (!ALLOWED.includes(String(user.email ?? "").toLowerCase())) return json({ error: "Not allowed." }, 403);

  const key = Deno.env.get("SPOONACULAR_KEY");
  if (!key) return json({ error: "Recipe key missing on the server." }, 500);

  const body = await req.json().catch(() => ({}));
  let url = "";
  if (body.action === "find") {
    const ings = (Array.isArray(body.ingredients) ? body.ingredients : [])
      .filter((s: unknown) => typeof s === "string")
      .map((s: string) => s.replace(/[^a-zA-Z ,-]/g, "").trim())
      .filter(Boolean)
      .slice(0, 20);
    if (!ings.length) return json([]);
    const p = new URLSearchParams({ ingredients: ings.join(","), number: "100", ranking: "1", ignorePantry: "true" });
    url = "https://api.spoonacular.com/recipes/findByIngredients?" + p;
  } else if (body.action === "photo") {
    const q = String(body.query ?? "").replace(/[^a-zA-Z ,'-]/g, "").trim().slice(0, 80);
    if (!q) return json({ image: "" });
    const p = new URLSearchParams({ query: q, number: "1" });
    const r = await fetch("https://api.spoonacular.com/recipes/complexSearch?" + p, { headers: { "x-api-key": key } });
    if (r.status === 402) return json({ error: "Daily photo limit reached." }, 402);
    const d = await r.json().catch(() => ({}));
    const hit = (d.results ?? [])[0];
    return json({ image: hit ? String(hit.image).replace("312x231", "636x393") : "" });
  } else if (body.action === "info") {
    const id = parseInt(body.id, 10);
    if (!id) return json({ error: "Bad recipe id" }, 400);
    url = `https://api.spoonacular.com/recipes/${id}/information?includeNutrition=false`;
  } else {
    return json({ error: "Unknown action" }, 400);
  }

  const r = await fetch(url, { headers: { "x-api-key": key } });
  const text = await r.text();
  if (r.status === 402) return json({ error: "Daily recipe limit reached. Try again tomorrow." }, 402);
  return new Response(text, { status: r.status, headers: { ...cors, "Content-Type": "application/json" } });
});
