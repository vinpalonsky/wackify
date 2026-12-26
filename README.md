# Wackify

Wackify redraws any picture with waves, dots, your own words, a spiral or pen strokes. It started with waves: it finds the edges of the shapes and draws each one with two waves that cross each other.

**Try it: [vinpalonsky.github.io/wackify](https://vinpalonsky.github.io/wackify/)**

![The Wackify page showing a macaw drawn with colored waves](docs/images/app.jpg)

| Moving waves | Melting shapes | Filled with waves | Dots |
| --- | --- | --- | --- |
| ![A cat drawn with two waves that travel in opposite ways](docs/images/moving.gif) | ![The cat melts into soft blobs and forms again](docs/images/melting.gif) | ![The same cat filled with rows of waves on dark paper](docs/images/filled.jpg) | ![The same cat drawn with pink dots](docs/images/dots.jpg) |

| Letters | Spiral | Pen | Drawn by hand |
| --- | --- | --- | --- |
| ![A macaw written with the word Wackify in its own colors](docs/images/letters.jpg) | ![A cat drawn with a single blue spiral that gets thicker in dark areas](docs/images/spiral.jpg) | ![The macaw drawn with crossed strokes of colored pencils](docs/images/pen.jpg) | ![A fish drawn by hand in the app and filled with colored waves](docs/images/drawn.jpg) |

## What you can do

- Choose, drop or paste a picture, or try a sample. The result appears by itself and follows every change.
- **Draw your own:** draw a picture on an empty page, with six colors and three brushes. Each line becomes waves, or any other effect, when you lift the mouse or finger. Closed shapes are filled with color. Put a color or an image behind the lines; a switch gives the image the effect too. The drawing is not kept when the page closes, so save the result.
- **Camera:** see yourself as moving waves or dots, and press Take the picture to keep a moment as a normal picture. The browser asks for permission first. Nothing is recorded or sent, and the camera turns off when you take the picture or cancel.
- **Styles:** pick a ready-made look for each effect, or press Surprise me for a random one. Back returns to the look before it, and Reset to the starting settings.
- **Waves:** change the detail, frequency, height and thickness. Use one or two waves, shift them against each other, and fill the shapes with more waves.
- **Shape:** in Waves, and in the outlines of Pen, a slider takes the shapes from soft blobs to the exact outline. While the drawing moves, a switch makes them melt and form again.
- **Movement:** press Move and the waves travel along the edges, together or in opposite ways. Dots drift across the picture or pulse in a soft ripple, words flow, the spiral turns, and the pen draws the picture again and again. Save the result as a video of about 3 seconds or as a GIF that repeats without a jump.
- **Touch:** the lines and dots move away from the mouse or finger, and spring back when it leaves. Saved files stay as they were. The switch "Move away from me" turns it off.
- **Compare:** press Compare and drag the divider to see the original picture next to the drawing. It also works with the arrow keys, and while the drawing moves.
- **Dots:** darker areas get bigger or stronger dots. Change the spacing, size, angle and shape.
- **Letters:** the picture is written with your own words. Darker areas get thicker letters. It can draw A to Z, Ñ, numbers and a few signs, and removes accents.
- **Spiral:** a single line goes from the center to the corners, and gets thicker in darker areas.
- **Pen:** strokes cross more often in darker areas. Change the space, thickness and angle, how loose the hand is, and whether it draws the outlines.
- **My looks:** press Save this look to keep the effect with its colors and settings inside the app. Your looks appear with a small picture, and one press uses them again. Edit changes their names or deletes them. Open a link takes the link of a shared look, which is how to bring one into the installed app: phones open links in the browser.
- **Colors:** pick a palette, choose your own inks and paper, or use the colors of the picture.
- **English or Spanish:** the page opens in the language of the browser, and the round button at the top changes it.
- **Share a look:** the round button beside the save button makes a link with the effect, its colors and its settings, including the words in Letters. Whoever opens it sees that look and can use it on their own picture. Your picture is never part of the link.
- **Save:** one button saves an image, or a video while the drawing moves. The format is chosen beside it: PNG (a normal image, 3200 pixels on its long side) or SVG (stays sharp at any size), and MP4 or GIF for movement. Some browsers record WebM in place of MP4.
- **Install it:** Wackify can be an app with its own icon, and it works without internet after the first visit. On an iPhone, open the share menu and choose "Add to Home Screen". On Android and on a computer, Chrome offers it in its menu.

Pictures never leave your device: there is no server, and the published page is not allowed to connect to other sites. Wackify only keeps the language you choose, the looks you save and a copy of its own files, about half a megabyte. All of it stays in your browser, so another browser or the installed app on an iPhone has its own looks. Clearing the browser's data deletes them; a shared link is a good way to keep a favorite.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 or newer.

```bash
npm install
npm run dev
```

Then open the address it prints.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app and reloads it when a file changes |
| `npm test` | Tests the calculations |
| `npm run test:browser` | Builds the app and tests it in Google Chrome, at computer and phone sizes |
| `npm run build` | Creates the files to publish in `dist/` |

## Add a filter

A filter is one file in `src/filters/`. It lists its settings and turns a picture into SVG paths. The app builds the sliders, saves the files and draws the result.

```ts
// src/filters/stripes.ts
import { darknessAt } from '../engine/picture.ts';
import { colorControls } from './colors.ts';
import { defineFilter, range } from './filter.ts';

export const stripes = defineFilter({
  id: 'stripes',
  name: 'Stripes',
  controls: {
    spacing: range({ label: 'Space between stripes', min: 4, max: 40, value: 12 }),
    ink: colorControls.ink,
    paper: colorControls.paper,
  },
  draw(picture, settings) {
    const { width, height } = picture;
    let d = '';
    for (let y = 0; y < height; y += settings.spacing)
      for (let x = 0; x < width; x += 4)
        if (darknessAt(picture, x, y) > 0.5) d += `M${x} ${y}h4`;
    return {
      width,
      height,
      background: settings.paper,
      paths: d ? [{ d, stroke: settings.ink, width: 3 }] : [],
    };
  },
});
```

Then add it to the list in `src/filters/index.ts`:

```ts
export const filters: Filter[] = [waves, dots, letters, spiral, pen, stripes];
```

Links to a look are made from the same list of settings, by `src/filters/link.ts`. The looks that people save in the app are kept as the same links. Do not rename a setting or an effect after publishing it, because old links and saved looks would no longer find it.

Every text is written in English in the code. Add its Spanish version to `src/ui/es.ts`; `npm test` lists the ones that are missing. In the page's own code, wrap the text in `t('...')`.

To make a filter move, add a `speed` setting with `motion: true`, and the page shows the Move button. `draw` then gets a third value, `turn`: the moment of the loop, from 0 to 1. Both ends must look the same, so the loop repeats without a jump. `src/filters/dots.ts` has two examples. Settings with `motion: true` appear only while the drawing moves.

Three more parts are optional. `shrink` makes a filter work with the camera: it returns settings that give the same pattern on a smaller picture. Only add it to filters that draw in less than about 40 milliseconds. `styles` lists ready-made looks by name, and the page draws a preview of each. `surprise` returns random settings for the Surprise me button; keep its limits narrow, so every result looks good.

There are five kinds of setting: `range`, `color`, `toggle`, `choice` and `text`. Styles and surprises never change a `text`, because the words belong to the user. Any of them can use `more: true` to go under "More options", or `showWhen` to appear only when it makes sense. The colors in `colorControls` work with the palettes and carry over between filters. To also offer the colors of the picture, add `colors: colorControls.colors` and use `colorAt` when it is `'photo'`.

## How it works

1. `src/ui/load.ts` opens the picture and resizes it to 800 pixels on its long side. `src/ui/sketch.ts` makes a picture from what you draw by hand, and everything after that is the same. The empty areas of that page are see-through, so effects leave them empty and the background shows.
2. `src/engine/worker.ts` runs the filter in the background, so the page never freezes. `renderer.ts` skips outdated settings while you drag a slider.
3. `src/engine/edges.ts` finds where the color changes and joins those pixels into smooth lines. `fourier.ts` can rebuild each line from only a few simple waves (a Fourier series), which gives the soft shapes. `wave.ts` bends the lines into waves.
4. The filter returns a list of SVG paths. The screen, the PNG and the SVG are all made from that same list.
5. To move, `src/engine/loop.ts` prepares the 24 frames of one loop with several background workers, and `src/ui/motion.ts` replays them. That keeps busy pictures smooth.
6. To move away from the pointer, `src/ui/touch.ts` stretches the finished image on a layer above the artwork, using WebGL (drawing with the graphics card). It works for every filter, and takes the same time for simple and busy pictures. Without a graphics card it would be slow, so the switch is hidden.
7. With the camera, `src/ui/camera.ts` sends a small frame to a background worker each time the last one is ready. `src/engine/live.ts` removes the noise by mixing each frame with the ones before, except where something moves. It also remembers where the waves were, because without that they would jump in every frame.
8. `src/offline.js` keeps a copy of the app in the browser (a service worker). With internet, the page always comes from the site, so a new version shows at once. Without it, or if the connection takes more than 4 seconds, the copy opens. The build lists the files to keep in `vite.config.ts`. It only runs in the built app, not with `npm run dev`.

It is built with TypeScript and Vite, without a user interface framework.

## Publishing

Every change to `main` is tested and then published to GitHub Pages by `.github/workflows/publish.yml`. If a test fails, the site keeps its previous version.

To pause publishing, change the repository variable `PUBLISH` to anything other than `true` (Settings, Secrets and variables, Actions, Variables). A copy of this repository needs that variable, and "GitHub Actions" chosen as the source under Settings, Pages. The preview image address in `index.html` must also match the new site.

## Credits

- Macaw: [photo by Jebulon](https://commons.wikimedia.org/wiki/File:Ara_ararauna_portrait_Rhodes.jpg), CC0.
- Lighthouse: [photo by Alex Chan](https://commons.wikimedia.org/wiki/File:Happisburgh_Lighthouse_up_close.jpg), CC0.
- Typeface: [Shantell Sans](https://github.com/arrowtype/shantell-sans), SIL Open Font License.
- GIF files: [gifenc](https://github.com/mattdesl/gifenc) by Matt DesLauriers, MIT license.
- The idea grew out of [fourier-series-drawings](https://github.com/vinpalonsky/fourier-series-drawings). The Shape slider uses the same formula, without showing the rotating arrows.

Ideas for the future are in [docs/IMPROVEMENTS.md](docs/IMPROVEMENTS.md). The code uses the [MIT license](LICENSE).
