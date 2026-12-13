# Digius Link Algeria — one-page site with 3D hero

Content (titles, logo, texts, figures, products, contact, footer) comes from the corporate site in `../digiusite`
(`src/lib/site.ts`). Images are copied into `public/images/`.

Page: sticky 3D hero → À propos + chiffres → Services (pinned photo frame) → Manufacturation (products)
→ Sous-traitance → Contact → Footer. Each section is a rounded "sheet" that slides over the previous one.
Section styles: `src/sections.css`; scroll motion: `src/sections.js`.

Contact form: this is a static site, so the form opens the visitor's mail app with the message pre-filled
for contact@digiuslinkalgeria.com (the Next.js site used a Resend server action instead).

Animated WebGL hero section (Three.js r187 + Vite) showing the product line as real,
procedurally modelled meshes in a 3D carousel, lit on a violet stage.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static output in dist/
```

## Products (modelled from the photos on digiuslinkalgeria.net)
| File | Product | Modelling technique |
|---|---|---|
| `src/products/charger.js` | USB wall charger (hero) | Parametric superellipse shell resampled at constant arc length; diamond pyramids displaced along the true surface normal; filleted caps, 2 real USB-A ports, Europlug pins + sleeves, printed plug face |
| `src/products/flashdrive.js` | High Speed Drive | Rounded body, blue end cap, USB-A 3.0 plug with blue tongue, gold contacts and through-holes, floating cap |
| `src/products/mouse.js` | Wired mouse | Lofted shell with carved button seams and wheel well, ribbed scroll wheel, matte top / glossy flanks, projected logo decal, cable + USB-A plug |
| `src/products/cable.js` | Type-C cable | Tube swept along a 3D spline, USB-A and Type-C ends aligned to the spline tangents |

## Scene
- Purple/magenta HDR softbox environment (PMREM) for reflections, plus rim spotlights
- Mirror floor with radial fade, glowing pedestal ring, volumetric light beam, dust particles
- ACES tone mapping, MSAA, subtle bloom
- Coverflow carousel: autoplay (6 s), arrows, keyboard ←/→, drag/swipe, pointer parallax, intro animation
- Responsive layout for mobile; respects `prefers-reduced-motion`

Review helpers: `?p=2` opens on a product, `?still` pauses autoplay, `?a=0.5` freezes the turntable,
`?cam=x,y,z,lx,ly,lz` sets the camera.
