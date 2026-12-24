# Local Fallback Fonts (`Anek Bangla`)

KathaReel loads **Anek Bangla** from Google Fonts automatically for crisp Bengali conjunct shaping on the 1080×1920 canvas.

To guarantee offline rendering or strict CSP compliance on GitHub Pages, drop these optional `.woff2` files into this folder (`public/fonts/`):

- `AnekBangla-Regular.woff2` (weight 400)
- `AnekBangla-SemiBold.woff2` (weight 600)
- `AnekBangla-Bold.woff2` (weight 700)

Then add matching `@font-face` rules in `src/index.css` referencing `url("../fonts/AnekBangla-Regular.woff2")` (since Vite builds CSS into `dist/assets/` and copies `public/fonts/` to `dist/fonts/` with `base: './'`).
