# Spotify Now Playing

Carte SVG pour profil GitHub : le morceau en cours, ou le dernier écouté.

## Installation

Il faut Spotify Premium, Node 20 ou plus et un compte Vercel.

1. **Spotify.** Sur https://developer.spotify.com/dashboard, crée une app, coche « Web API » et ajoute cette Redirect URI exacte : `http://127.0.0.1:8888/callback`. Note le Client ID et le Client secret.
2. **Jeton.** Dans ce dossier, lance `node get-token.mjs`, ouvre le lien affiché, accepte, puis copie le refresh token.
3. **Vercel.** Mets ce dossier dans un dépôt GitHub, importe-le dans Vercel et ajoute trois variables d'environnement avant de déployer :
   - `SPOTIFY_CLIENT_ID`
   - `SPOTIFY_CLIENT_SECRET`
   - `SPOTIFY_REFRESH_TOKEN`
4. **Test.** Ouvre `https://TON-PROJET.vercel.app/api/now-playing` : la carte doit s'afficher.
5. **Profil.** Colle ceci dans le README du dépôt public qui porte ton nom d'utilisateur, en remplaçant `TON-PROJET` partout :

```html
<a href="https://TON-PROJET.vercel.app/api/now-playing?open=1">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://TON-PROJET.vercel.app/api/now-playing?theme=dark">
    <img src="https://TON-PROJET.vercel.app/api/now-playing" alt="Now playing on Spotify" width="420">
  </picture>
</a>
```

## Tous les six mois

Le refresh token expire six mois après l'autorisation. La carte affiche alors « Nothing playing right now ». Refais l'étape 2, remplace `SPOTIFY_REFRESH_TOKEN` dans Vercel, puis redéploie.

## Dépannage

La cause exacte d'une erreur est dans Vercel > ton projet > Logs. Ne mets jamais les trois valeurs `SPOTIFY_*` dans un dépôt.
