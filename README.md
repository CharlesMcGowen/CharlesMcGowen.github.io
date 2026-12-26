# Charles McGowen — Blog & Projects Site

Static Astro site for [charlesmcgowen.github.io](https://charlesmcgowen.github.io/), deployed via `.github/workflows/deploy.yml` to GitHub Pages.

## Local Development

```bash
npm install
npm run dev        # local dev server
npm run verify     # production build + internal link check
```

## GitHub Pages Deployment

Enable **Settings → Pages → Source: GitHub Actions** on `CharlesMcGowen/CharlesMcGowen.github.io`. Pushes to `main` build and deploy automatically via `.github/workflows/deploy.yml`.

GitHub profile README: [CharlesMcGowen/CharlesMcGowen](https://github.com/CharlesMcGowen/CharlesMcGowen).

## Article traffic

The homepage tag in `src/layouts/Base.astro` verifies the HTTPS URL-prefix property in Google Search Console. Keep it in place when updating the layout. In **Performance → Pages**, filter URLs containing `/blog/` for clicks and impressions from Google Search.

The Pages build reads the GitHub Actions repository variable `CLOUDFLARE_WEB_ANALYTICS_TOKEN`. Use only the public site identifier from Cloudflare Web Analytics’ manual installation snippet. Never put an API key or account credential here. After changing the variable, run **Deploy to GitHub Pages**. An empty variable leaves the beacon disabled.

In Cloudflare Web Analytics, choose **Page views** and use **Path** to compare article URLs. The exact path `/blog/` is the article listing. Use **Referer** to see which external sites sent traffic.
