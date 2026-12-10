# Site-ul AloBoss

Site static de prezentare: HTML, CSS și JavaScript simple, fără framework, fără CDN, fără cookie-uri și
fără scripturi de urmărire. Conținutul acestui dosar devine rădăcina depozitului public
`AloBoss-AI/website`, publicat cu GitHub Pages la `https://aloboss.app/`.
Toate căile din pagini sunt relative, deci site-ul merge și de la `/`, și dintr-un subdosar.

## Structura

```
index.html            rădăcina: alege limba (preferința ținută minte, apoi browserul) și trimite la ea
ro/ en/ it/ es/       câte o pagină completă pe limbă (generate)
404.html              pagina de eroare (generată; stilul e în pagină, vezi mai jos)
downloads.json        versiunea și adresele kiturilor — SINGURUL loc pentru linkurile de descărcare
sitemap.xml robots.txt .nojekyll
assets/site.css       stilul (tokenii aplicației, temă deschisă/închisă după sistem)
assets/site.js        limba ținută minte, filele „Cum arată”, descărcarea (detectarea sistemului)
assets/fonts/         Inter și JetBrains Mono (latin + latin-ext), cu licențele OFL
assets/img/           iconița aplicației, favicon, imaginea Open Graph (og.jpg)
src/i18n/*.json       TOATE textele, pe limbi (aceleași chei în toate)
src/site.config.json  adresa de bază, limbile, capturile reale
src/build.mjs         generează paginile din texte (Node 18+, fără dependențe)
src/check.mjs         verificările (vezi mai jos)
src/og.svg            sursa imaginii Open Graph
```

Paginile generate se publică așa cum sunt: GitHub Pages nu rulează niciun build. `build.mjs` se
rulează doar de cine schimbă textele, adresa de bază sau capturile, iar rezultatul se pune în commit:

```sh
node src/build.mjs     # regenerează index.html, ro/ en/ it/ es/, 404.html, sitemap.xml, robots.txt
node src/check.mjs     # verifică totul; iese cu cod 1 dacă găsește probleme
```

## Limbile: câte o pagină pe limbă

Fiecare limbă are adresa ei (`…/ro/`, `…/en/`, `…/it/`, `…/es/`) cu tot textul direct în HTML, plus
`hreflang` între ele, `canonical` pe fiecare și sitemap cu alternativele. E varianta cea mai bună
pentru motoarele de căutare: fiecare limbă se indexează separat, fără să depindă de JavaScript, iar
un link trimis cuiva deschide exact limba aleasă (un `?lang=en` ar fi aceeași pagină pentru
motoarele de căutare, cu textul schimbat abia în browser).

Rădăcina (`index.html`, `hreflang="x-default"`) trimite la limba ținută minte (`localStorage`,
cheia `aloboss-lang`, scrisă doar când vizitatorul apasă pe comutator), altfel la prima limbă din
browser pe care o avem, altfel la engleză (`fallbackLanguage`). Fără JavaScript, arată cele patru
linkuri.

Textele se scriu în `src/i18n/<limbă>.json`; `check.mjs` cere aceleași chei, aceleași lungimi de
liste și aceleași `{variabile}` în toate limbile. Spaniola se adresează cu „tú”.

## Descărcările: `downloads.json`

```json
{
  "version": "1.0.0",
  "items": [
    { "id": "mac-arm64", "os": "mac", "arch": "arm64",
      "url": "https://github.com/AloBoss-AI/website/releases/latest/download/AloBoss_{version}_aarch64.dmg",
      "published": false },
    …
  ]
}
```

- `{version}` din `url` se înlocuiește cu `version`. Numele fișierelor sunt cele produse de
  `.github/workflows/release.yml` (vezi `docs/RELEASE.md`, `docs/LINUX.md`): `AloBoss_<v>_aarch64.dmg`,
  `AloBoss_<v>_x64.dmg`, `AloBoss_<v>_x64-setup.exe`, `AloBoss_<v>_amd64.deb`,
  `AloBoss-<v>-1.x86_64.rpm`, `AloBoss_<v>_amd64.AppImage`.
- **La o versiune nouă:** schimbă `version` și pune `"published": true` la kiturile urcate în
  Release. Cât timp `published` e `false`, varianta apare ca „În curând”, fără link.
- Pentru că numele conțin versiunea, `releases/latest/download/…` merge doar dacă `version` e
  versiunea Release-ului marcat „Latest”. Dacă kiturile stau în alt depozit, schimbă adresele aici.
- Pagina citește `downloads.json` la fiecare vizită, deci **o schimbare aici nu cere build**. Valorile
  sunt scrise și în HTML la generare, ca rezervă (fără JavaScript sau deschis din fișier); rulează
  `node src/build.mjs` ca rezerva să rămână la zi (`check.mjs` semnalează diferența).

## Capturile: ilustrații acum, capturi reale mai târziu

„Cum arată” are trei ecrane (Panou live, Agenți, Istoric apeluri), desenate acum în HTML/CSS după
ecranele aplicației, cu date inventate. Pentru capturi reale, singurul loc de schimbat e
`src/site.config.json`:

```json
"screenshots": {
  "dashboard": "assets/screens/dashboard-{lang}.png",
  "agents": "assets/screens/agents-{lang}.png",
  "calls": "assets/screens/calls-{lang}.png"
}
```

1. Pune imaginile în `assets/screens/`, câte una pe limbă (`{lang}` = `ro`, `en`, `it`, `es`), cu
   interfața aplicației în acea limbă și date de test (nu de la clienți reali). Lățime recomandată:
   2000 px (ecran Retina), PNG sau WebP comprimat; o captură pentru toate limbile merge și ea
   (fără `{lang}` în nume).
2. `node src/build.mjs` — pune `<img>` în locul ilustrației, cu textul `alt` din
   `src/i18n/*.json` (`screens.<ecran>.alt`), `loading="lazy"` și dimensiunile citite din PNG.
3. Schimbă în texte `screens.lead` și `screens.disclaimer` (acum spun că sunt ilustrații).
4. `node src/check.mjs`.

`null` la un ecran înseamnă ilustrația. Cardul de apel din partea de sus a paginii rămâne desenat.

## Adresa de bază

`src/site.config.json` → `baseUrl` (acum `https://aloboss.app/`). Se folosește doar
unde adresele trebuie să fie absolute: `canonical`, `hreflang`, Open Graph, `sitemap.xml`,
`robots.txt` și `404.html`. La trecerea pe un domeniu propriu: schimbă `baseUrl`, rulează build-ul și
adaugă fișierul `CNAME` cerut de GitHub Pages.

- `robots.txt` contează pentru motoarele de căutare doar în rădăcina domeniului; sub
  `…github.io/website/` e ignorat (sitemap-ul se poate trimite manual în Search Console). Pe un domeniu
  propriu începe să conteze.
- `404.html` e servită de GitHub Pages la orice adresă greșită, la orice adâncime, deci nu poate
  folosi căi relative: are stilul în pagină și linkuri absolute către `baseUrl`.

## Imaginea Open Graph

`assets/img/og.jpg` (1200×630) e făcută din `src/og.svg`. Pe macOS, fără alte unelte (Quick Look
randează pătrat, de aceea se face un SVG pătrat și se taie):

```sh
sed 's/height="630" viewBox="0 0 1200 630"/height="1200" viewBox="0 0 1200 1200"/' src/og.svg > /tmp/og-sq.svg
qlmanage -t -s 1200 -o /tmp /tmp/og-sq.svg
sips -c 630 1200 --cropOffset 1 1 /tmp/og-sq.svg.png --out /tmp/og.png
sips -s format jpeg -s formatOptions 82 /tmp/og.png --out assets/img/og.jpg
```

## Ce verifică `src/check.mjs`

JSON valid; cheile și variabilele textelor în toate limbile; paginile generate la zi cu sursele;
HTML bine format (etichete, id-uri unice, ținte pentru ancore și `aria-*`, `alt` pe imagini, `lang`);
toate căile locale din HTML și CSS există și sunt relative; `downloads.json` (https, `published`,
texte pentru fiecare variantă); sitemap și robots cu adresa de bază; nicio mențiune de preț, licență
sau cod sursă și niciun link către depozitul de cod.

## Reguli de conținut

Tot ce scrie pe site trebuie să fie adevărat și verificabil în codul aplicației sau în `README.md`
/ `docs/` ale depozitului aplicației: fără funcții inventate, cifre, clienți, mărturii, prețuri sau
comparații. Firmele din ilustrații sunt fictive și variate (clinică, salon, pizzerie, service auto,
agenție imobiliară). Fără secțiune de prețuri, fără afirmații despre licență sau codul sursă.
