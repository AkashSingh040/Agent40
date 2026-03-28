const APIFY_BASE = "https://api.apify.com/v2";
const ACTOR_ID = "apify~google-search-scraper";

function getToken(): string {
  const token = process.env.APIFY_API_TOKEN;
  if (!token) {
    throw new Error("APIFY_API_TOKEN is not set in environment variables.");
  }
  return token;
}

/**
 * Run the Google Search Scraper actor synchronously and return dataset items.
 * Uses the run-sync-get-dataset-items endpoint so a single request both
 * triggers the run and streams back the results when finished.
 */
export async function googleSearch(query: string): Promise<unknown[]> {
  const token = getToken();
  const url = `${APIFY_BASE}/acts/${ACTOR_ID}/run-sync-get-dataset-items`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      queries: query,
      maxPagesPerQuery: 1,
      resultsPerPage: 10,
      languageCode: "",
      mobileResults: false,
      saveHtml: false,
      saveHtmlToKeyValueStore: false,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Apify API error ${res.status}: ${text}`);
  }

  const data = await res.json();
  return Array.isArray(data) ? data : [];
}
