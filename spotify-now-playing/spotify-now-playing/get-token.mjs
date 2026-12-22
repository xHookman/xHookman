// À lancer sur ton ordinateur : node get-token.mjs
// Ouvre une autorisation Spotify et affiche le refresh token à copier dans Vercel.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";

const REDIRECT_URI = "http://127.0.0.1:8888/callback";
const SCOPES = "user-read-currently-playing user-read-recently-played";

const rl = createInterface({ input: process.stdin, output: process.stdout });
const clientId = (await rl.question("Client ID : ")).trim();
const clientSecret = (await rl.question("Client secret : ")).trim();
rl.close();

const state = randomBytes(16).toString("hex");
const authUrl = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
  response_type: "code", client_id: clientId, scope: SCOPES, redirect_uri: REDIRECT_URI, state,
});

const server = createServer(async (req, res) => {
  const url = new URL(req.url, REDIRECT_URI);
  if (url.pathname !== "/callback") return res.writeHead(404).end();

  const finish = (message, code) => {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", Connection: "close" });
    res.end(message);
    process.exitCode = code;
    server.close();
  };

  if (url.searchParams.get("state") !== state || !url.searchParams.get("code")) {
    console.error("\nAutorisation refusée ou invalide :", url.searchParams.get("error") ?? "state incorrect");
    return finish("Échec, regarde le terminal.", 1);
  }

  try {
    const response = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(`${clientId}:${clientSecret}`).toString("base64"),
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({ grant_type: "authorization_code", code: url.searchParams.get("code"), redirect_uri: REDIRECT_URI }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error_description ?? data.error);
    console.log("\nSPOTIFY_REFRESH_TOKEN :\n\n" + data.refresh_token + "\n\nGarde-le secret : il va uniquement dans Vercel.");
    finish("C'est bon, retourne dans le terminal.", 0);
  } catch (err) {
    console.error("\nErreur Spotify :", err.message);
    finish("Échec, regarde le terminal.", 1);
  }
});

server.listen(8888, "127.0.0.1", () => console.log("\nOuvre ce lien dans ton navigateur :\n\n" + authUrl));
