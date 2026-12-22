// GET /api/now-playing              -> carte SVG (thème clair)
// GET /api/now-playing?theme=dark   -> carte SVG (thème sombre)
// GET /api/now-playing?open=1       -> redirige vers le morceau sur Spotify

const API = "https://api.spotify.com/v1/me/player";
const THEMES = {
  light: { bg: "#ffffff", border: "#d1d9e0", title: "#1f2328", muted: "#59636e", accent: "#1a7f37", cover: "#eff2f5" },
  dark: { bg: "#0d1117", border: "#3d444d", title: "#f0f6fc", muted: "#9198a1", accent: "#3fb950", cover: "#212830" },
};

let cachedToken = null; // réutilisé tant que la fonction reste active

const request = (url, options = {}) =>
  fetch(url, { ...options, signal: AbortSignal.timeout(3000) });

async function getAccessToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now()) return cachedToken.value;

  const { SPOTIFY_CLIENT_ID, SPOTIFY_CLIENT_SECRET, SPOTIFY_REFRESH_TOKEN } = process.env;
  if (!SPOTIFY_CLIENT_ID || !SPOTIFY_CLIENT_SECRET || !SPOTIFY_REFRESH_TOKEN) {
    throw new Error("Variables d'environnement SPOTIFY_* manquantes");
  }

  const res = await request("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: SPOTIFY_REFRESH_TOKEN }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const hint = data.error === "invalid_grant" ? " : refresh token expiré, relancer get-token.mjs" : "";
    throw new Error(`Jeton Spotify refusé (${res.status} ${data.error ?? ""})${hint}`);
  }
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
  return cachedToken.value;
}

async function spotifyGet(path, token) {
  const res = await request(API + path, { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 204) return null;
  if (!res.ok) {
    if (res.status === 401) cachedToken = null;
    throw new Error(`Spotify ${path} : ${res.status}`);
  }
  return res.json();
}

function toTrack(item, playing) {
  const images = item.album?.images ?? item.images ?? [];
  return {
    playing,
    title: item.name,
    artist: item.artists?.map((a) => a.name).join(", ") ?? item.show?.name ?? "",
    // les images vont de la plus grande à la plus petite : 300 px suffit
    cover: (images[1] ?? images[0])?.url,
    url: item.external_urls?.spotify,
  };
}

async function getTrack() {
  const token = await getAccessToken();
  const current = await spotifyGet("/currently-playing?additional_types=track,episode", token);
  if (current?.is_playing && current.item) return toTrack(current.item, true);

  const recent = await spotifyGet("/recently-played?limit=1", token);
  const last = recent?.items?.[0]?.track;
  return last ? toTrack(last, false) : null;
}

// GitHub bloque les images externes dans un SVG : la pochette est intégrée en base64
async function embedCover(url) {
  if (!url) return null;
  try {
    const res = await request(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "image/jpeg";
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

const escapeXml = (s) =>
  String(s)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);

export function renderCard(track, cover, themeName) {
  const c = THEMES[themeName] ?? THEMES.light;
  const status = track?.playing ? "Now playing" : track ? "Last played" : "Spotify";
  const title = escapeXml(track?.title ?? "Nothing playing right now");
  const artist = escapeXml(track?.artist ?? "");
  const bars = track?.playing
    ? [0, 1, 2, 3]
        .map((i) => `<rect class="bar" x="${372 + i * 7}" y="24" width="4" height="18" rx="1" style="animation-delay:-${[0.2, 0.9, 0.5, 1.2][i]}s"/>`)
        .join("")
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="120" viewBox="0 0 420 120" role="img" aria-label="${status}: ${title}${artist ? " - " + artist : ""}">
<style>
text{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif}
.bar{fill:${c.accent};transform-box:fill-box;transform-origin:bottom;animation:eq 1.4s ease-in-out infinite}
@keyframes eq{0%,100%{transform:scaleY(.25)}30%{transform:scaleY(1)}60%{transform:scaleY(.45)}80%{transform:scaleY(.8)}}
@media (prefers-reduced-motion:reduce){.bar{animation:none;transform:scaleY(.6)}}
</style>
<defs>
<clipPath id="cover"><rect x="16" y="16" width="88" height="88" rx="4"/></clipPath>
<linearGradient id="fade"><stop offset=".92" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="text" maskUnits="userSpaceOnUse" x="120" y="0" width="284" height="120"><rect x="120" width="284" height="120" fill="url(#fade)"/></mask>
</defs>
<rect x=".5" y=".5" width="419" height="119" rx="6" fill="${c.bg}" stroke="${c.border}"/>
<rect x="16" y="16" width="88" height="88" rx="4" fill="${c.cover}"/>
${cover ? `<image href="${cover}" x="16" y="16" width="88" height="88" preserveAspectRatio="xMidYMid slice" clip-path="url(#cover)"/>` : ""}
<text x="120" y="38" font-size="12" font-weight="600" fill="${track?.playing ? c.accent : c.muted}">${status}${track ? " · Spotify" : ""}</text>
${bars}
<g mask="url(#text)">
<text x="120" y="68" font-size="17" font-weight="600" fill="${c.title}">${title}</text>
<text x="120" y="91" font-size="14" fill="${c.muted}">${artist}</text>
</g>
</svg>`;
}

export default async function handler(req, res) {
  const params = new URL(req.url, "http://localhost").searchParams;

  let track = null;
  let failed = false;
  try {
    track = await getTrack();
  } catch (err) {
    failed = true;
    console.error(err.message); // visible dans Vercel > Logs
  }

  if (params.has("open")) {
    res.statusCode = 302;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Location", track?.url ?? "https://open.spotify.com");
    return res.end();
  }

  const svg = renderCard(track, await embedCover(track?.cover), params.get("theme"));
  res.statusCode = 200;
  res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
  // GitHub revalide à chaque affichage ; Vercel garde 20 s pour ménager le quota Spotify
  res.setHeader("Cache-Control", "no-cache, max-age=0, must-revalidate");
  res.setHeader("Vercel-CDN-Cache-Control", failed ? "max-age=5" : "max-age=20");
  res.end(svg);
}
