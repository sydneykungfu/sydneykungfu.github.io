# sydneykungfu.github.io

## Update tailwind.min.css

> npx tailwindcss-cli@latest build -i ./assets/css/input.css -o ./assets/css/tailwind.min.css --minify

## Start Jekyll site

### build 

> docker build -t my-jekyll-site .


### run 

> docker run --rm -p 4000:4000 -v "$PWD":/srv/jekyll my-jekyll-site

## Publishing

Merging to `main` publishes to both hosts:

- **GitHub Pages** serves https://sydneykungfu.au until the move to Cloudflare is finished.
- **Cloudflare Workers** serves the hidden test address, https://sydneykungfu.rapid-union-88f3.workers.dev. It runs `npm run build:cloudflare`, then `npx wrangler deploy`.

Check that the two match. This needs Node and a Cloudflare-ready `_site`:

> docker run --rm -v "$PWD":/srv/jekyll my-jekyll-site bundle exec jekyll build

> node scripts/prepare-cloudflare.mjs

> node scripts/check-parity.mjs https://sydneykungfu.au https://sydneykungfu.rapid-union-88f3.workers.dev

### Undo a bad release

Revert the change on `main`; both hosts rebuild. To undo it on Cloudflare straight away, run this first:

> npx wrangler rollback

Migration plan: `docs/superpowers/plans/2027-01-02-cloudflare-migration.md`

### Adding watermark

magick assets/images/blogs/choy-lee-fut-lee-koon-hung-wong-tat-mau-san-sau-01.png -gravity southeast -pointsize 36 -fill "rgba(255,255,255,0.8)" -annotate +10+10 "source: sydneykungfu.au" assets/images/blogs/choy-lee-fut-lee-koon-hung-wong-tat-mau-san-sau-01-wm.png

for i in {01..02}; do
  magick assets/images/blogs/choy-lee-fut-caap-ceoi-$i.png \
    -gravity southeast -pointsize 36 -fill "rgba(0,0,0,0.5)" \
    -annotate +10+10 "source: sydneykungfu.au" \
    assets/images/blogs/choy-lee-fut-caap-ceoi-${i}-wm.png
done

for i in {01..05}; do
magick "assets/images/blogs/choy-lee-fut-buk-sing-wai-sing-${i}.png" \
  -gravity southeast -pointsize 36 -fill 'rgba(0,0,0,0.5)' \
  -annotate +10+10 'source: sydneykungfu.au' \
  "assets/images/blogs/choy-lee-fut-buk-sing-wai-sing-${i}-wm.png"
done