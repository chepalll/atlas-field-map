# Publishing Atlas as a PWA (GitHub Pages) — for iPhone install

The repo is ready to publish. GitHub Pages will host `dist/` over HTTPS so you can
**Add to Home Screen** on your iPhone 14 Pro — offline after first load, persistent
progress/XP/fog, and a real app icon. The included workflow
(`.github/workflows/deploy-pages.yml`) rebuilds and deploys on every push.

Everything below in **bold** is *your* action (creating a public repo + pushing is
publishing to the internet, so it's yours to trigger).

## 1. Create a GitHub repo
**Create a new repo** (e.g. `atlas-field-map`). GitHub Pages is free for **public**
repos (private needs a paid plan). No README/license needed.

## 2. Push this project
From `C:\WorldMap_App`:

```
git remote add origin https://github.com/<you>/atlas-field-map.git
git push -u origin main
```

## 3. Turn on Pages
On GitHub: **Settings → Pages → Build and deployment → Source: “GitHub Actions”.**

The **Deploy Atlas (PWA)** workflow then runs automatically (Actions tab, ~1 min).
When it's green, your site is live at:

```
https://<you>.github.io/atlas-field-map/
```

## 4. Install on the iPhone 14 Pro
1. Open that URL in **Safari** (install only works from Safari, not Chrome on iOS).
2. **Share button → Add to Home Screen → Add.**
3. Launch from the home-screen icon: full-screen (safe-area aware), works offline,
   and your progress/level/fog persist between sessions.

## Updating later
Any `git push` to `main` rebuilds + redeploys automatically — reopen the app to get it
(the service worker is content-hash versioned, so updates propagate).

## Notes
- All paths are relative, so the app works correctly under the `/atlas-field-map/`
  subpath GitHub Pages serves from.
- The single-file `dist/atlas.html` also still works offline on its own (AirDrop it and
  open in Files/Safari) — but iOS `file://` doesn't reliably persist progress, which is
  exactly why the hosted PWA is the recommended iPhone path.
