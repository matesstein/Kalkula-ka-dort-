import express from "express";
import cheerio from "cheerio";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

const cache = new Map();
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

function normalizeQuery(value) {
  return String(value || "").trim().replace(/\s+/g, " ");
}

function parseCzkFromText(text) {
  const out = [];
  const regex = /(\d{1,5}(?:[\s.]\d{3})*(?:[.,]\d{1,2})?)\s*(Kč|CZK)/gi;
  let m;

  while ((m = regex.exec(text)) !== null) {
    const raw = m[1]
      .replace(/\s/g, "")
      .replace(/\.(?=\d{3}(?:\D|$))/g, "")
      .replace(",", ".");

    const num = Number(raw);
    if (Number.isFinite(num) && num > 0 && num < 100000) out.push(num);
  }

  return out;
}

function uniqueStable(list) {
  const seen = new Set();
  const out = [];

  for (const n of list) {
    const key = n.toFixed(2);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(n);
  }

  return out;
}

function averageFirstFive(prices) {
  const first = prices.slice(0, 5);
  if (!first.length) return null;
  const avg = first.reduce((sum, p) => sum + p, 0) / first.length;
  return Number(avg.toFixed(2));
}

async function scrapePotravinkaPrices(query) {
  const searchUrl = `https://potravinka.cz/?s=${encodeURIComponent(query)}`;
  const res = await fetch(searchUrl, {
    headers: {
      "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "accept-language": "cs-CZ,cs;q=0.9,en;q=0.8"
    }
  });

  if (!res.ok) {
    throw new Error(`Potravinka odpověděla ${res.status}`);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  const selectorCandidates = [
    ".price",
    ".woocommerce-Price-amount",
    "[class*='price']",
    "[class*='cena']",
    ".product .amount",
    ".products .amount"
  ];

  const extracted = [];

  for (const selector of selectorCandidates) {
    $(selector).each((_, el) => {
      const txt = $(el).text();
      extracted.push(...parseCzkFromText(txt));
    });
  }

  if (extracted.length < 5) {
    extracted.push(...parseCzkFromText($.text()));
  }

  const prices = uniqueStable(extracted).slice(0, 5);

  if (!prices.length) {
    throw new Error("Nepodařilo se najít žádné ceny produktů.");
  }

  const average = averageFirstFive(prices);

  return {
    query,
    sourceUrl: searchUrl,
    prices,
    countUsed: prices.length,
    average
  };
}

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/potravinka-average", async (req, res) => {
  try {
    const query = normalizeQuery(req.query.q);

    if (!query || query.length < 2) {
      return res.status(400).send("Dotaz je moc krátký.");
    }

    const cacheKey = query.toLowerCase();
    const now = Date.now();
    const hit = cache.get(cacheKey);

    if (hit && now - hit.ts < CACHE_TTL_MS) {
      return res.json({ ...hit.data, cached: true });
    }

    const data = await scrapePotravinkaPrices(query);
    cache.set(cacheKey, { ts: now, data });
    return res.json({ ...data, cached: false });
  } catch (error) {
    return res.status(502).send(error instanceof Error ? error.message : "Chyba načítání cen.");
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
