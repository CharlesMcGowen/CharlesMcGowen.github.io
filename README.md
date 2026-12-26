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

The Pages build uses two public GitHub Actions repository variables, `GA_TAG_ID` (the GTM- ID in Google's installation instructions) and `GA_MEASUREMENT_ID` (the G- ID for the GA4 web stream). After changing them, run **Deploy to GitHub Pages**. Leave both empty to disable analytics. The site only loads the Google tag on the live domain when a visitor allows analytics. Visitors can change that choice at [Privacy & cookies](https://charlesmcgowen.github.io/privacy/).

In Google Analytics, open **Reports → Pages and screens** and select **Page path and screen class**. Search for `/blog/` to compare **Views** and **Active users** by article. The exact path `/blog/` is the article listing. Use **Realtime pages** to check recent visits.
