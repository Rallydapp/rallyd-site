# Rallyd — marketing site

Self-contained static site for [rallyd.app](https://rallyd.app). No build step, no frameworks — `index.html` + one CSS file + one JS file. Open `index.html` in a browser and it works.

## Deploy to GitHub Pages

1. **Create the repo** — on GitHub, create a new repository (e.g. `rallyd-site`, public). Don't add a README/.gitignore (this folder already has everything).
2. **Push this folder**
   ```bash
   cd rallyd-site
   git remote add origin git@github.com:<your-user>/rallyd-site.git
   git push -u origin main
   ```
   (The repo is already initialised and committed; `.nojekyll` is included so Pages serves files as-is.)
3. **Enable Pages** — repo → **Settings → Pages** → Source: **Deploy from a branch** → Branch: **main**, folder: **/ (root)** → Save. The site appears at `https://<your-user>.github.io/rallyd-site/` within a minute or two.
4. **Custom domain** — still in **Settings → Pages**, enter `rallyd.app` under **Custom domain** and Save (this matches the `CNAME` file already in the repo). Tick **Enforce HTTPS** once the certificate is issued.
5. **DNS records** — at your DNS provider, point the domain at GitHub Pages:

   | Type  | Host | Value |
   |-------|------|-------|
   | A     | `@`  | `185.199.108.153` |
   | A     | `@`  | `185.199.109.153` |
   | A     | `@`  | `185.199.110.153` |
   | A     | `@`  | `185.199.111.153` |
   | AAAA  | `@`  | `2606:50c0:8000::153` |
   | AAAA  | `@`  | `2606:50c0:8001::153` |
   | AAAA  | `@`  | `2606:50c0:8002::153` |
   | AAAA  | `@`  | `2606:50c0:8003::153` |
   | CNAME | `www` | `<your-user>.github.io` |

   DNS can take up to an hour to propagate; GitHub then provisions the HTTPS cert automatically.

## Firebase Hosting later

This same folder can replace `public/` in a Firebase Hosting project unchanged — `firebase init hosting`, set the public directory to this folder (or copy its contents into `public/`), then `firebase deploy --only hosting`. The `CNAME` and `.nojekyll` files are GitHub-Pages-specific and are simply ignored by Firebase.

## Structure

```
index.html      — all markup
css/site.css    — themes (Carbon / Plasma / Clay), layout, motion
js/site.js      — theme toggle, canvas rally, watch scorer, scroll effects
assets/         — app icons, favicon, og image
CNAME           — custom domain for GitHub Pages
.nojekyll       — disables Jekyll processing on Pages
```

Contact: hello@rallyd.app
