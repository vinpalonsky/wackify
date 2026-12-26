# Ideas and improvements

This file holds every idea for the project. Ideas are never deleted; only their status changes.

**Statuses:** proposed, chosen, in progress, done, rejected (with the reason).

**Difficulty:** Easy, Medium or Hard. **Impact:** Low, Medium or High.

## Decisions so far (2026-12-24)

- The project is a new, fun web app that redraws an uploaded image with waves, dots and future effects.
- The main effect finds the edges of the shapes and draws them with lines made of waves. The waves can be configured.
- The goal is a portfolio piece that anyone can use for fun. There is no deadline, and it must cost nothing.
- The app will be a new repository inside the `wacky-images` folder. The four older repositories stay untouched and outside it.
- The first version contains ideas 1 to 5, 7, 8, 10, 15 to 17, 20, 22, 24 to 30 and 35.
- The main wave style is mockup version 2 (taller waves next to darker areas). Version 3 (filled shapes) is an option.
- The owner wants a name that contains "wacky". The name is **Wackify**, approved with the first version plan.
- Four skills are installed only for this project, in `.claude/skills/`: `frontend-design`, `web-design-guidelines`, `accessibility` and `vitest`.

## What the ideas are based on

- **Older repositories:** `fourier-series-drawings`, `drawing-to-svg`, `3d-graphics` and `function-graphics`. None of them can open a photo, and none is a website.
- **Throwaway mockup:** a test page found edges in a simple 360 x 300 sample image and drew them as waves. Finding the edges took about 80 ms. It was not tested with a real photo at that point. The finished edge finder was later tested with a macaw and a lighthouse photo and handled both well.
- **Similar websites:** the dots effect is common online, and drawing rows of waves by brightness already exists (SquiggleDraw and SquiggleCam). A short search found no website that draws the edges themselves as waves.

---

## Ideas from the project owner

### 1. Draw the outlines of an image with waves
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** High.
- **Now:** no repository can process a photo. The Fourier project only reads SVG files.
- **After:** the app finds the edges in the image, joins them into lines, and bends each line into a wave.
- **Suggested improvements:** closed shapes use a whole number of waves so the ends meet. Small details get smaller waves, because full-size waves turned the eyes in the mockup into scribbles. A "detail" setting decides how many edges are kept.
- **Risks:** busy photos contain many edges and can look messy. This needs testing with real photos.
- **Owner's choice:** version 2 of the mockup, with taller waves next to darker areas. Version 3, with filled shapes, is an extra option (idea 8). Each line is made of two crossing waves (idea 35).

### 2. Draw the image with dots
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** this effect does not exist in any repository.
- **After:** the image becomes a grid of dots. The user chooses whether darkness changes the size of the dots or their lightness.
- **Suggested improvements:** add settings for spacing, grid angle and dot shape.
- **Risks:** many websites already do this, so it should support the wavy effect and not be the main attraction.

### 3. Upload an image, choose an effect and see the result automatically
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** High.
- **Now:** the older programs are desktop windows controlled with the keyboard.
- **After:** a single page accepts an image by button, drag and drop, or paste. The result appears without pressing "Generate" and updates when a setting changes.
- **Risks:** very large photos must be reduced before processing, and unsupported files need a clear message.

### 4. Settings for waves, dots and colors
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** in `fourier-series-drawings/constants.py` the colors are fixed, and the other values only change through keyboard shortcuts.
- **After:** each effect shows its own sliders and color pickers, such as wave frequency, wave height, line thickness, line color and background color.
- **Risks:** too many settings can overwhelm people. The main ones should be visible and the rest grouped under "More".

### 5. Make new filters easy to add
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** High.
- **Now:** the older projects mix calculations, drawing and controls in the same files, for example `fourier-series-drawings/main.py`.
- **After:** each filter is one file that states its name, its settings and how it draws. The app creates the menu entry and the controls from that file.
- **Risks:** the structure should be proven with two different effects (waves and dots) before it is considered final.

### 6. Make it interactive
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** nothing reacts to the mouse except in `drawing-to-svg`.
- **After:** the waves or dots move away from the mouse or finger, like touching water.
- **Suggested improvements:** the effect returns to normal when the pointer leaves, and it can be switched off.
- **Risks:** it needs fast drawing, so it depends on idea 25. It must respect the system setting for reduced motion.
- **Result:** the drawing moves away from the mouse or finger and springs back, for waves and dots, still or moving. It stretches the finished image with the graphics card. Moving every point and drawing again was tried first, but took up to 113 ms per image. A switch turns it off, and it starts off when the system asks for less movement. Saved files never include it. Dots very close to the pointer look squashed. On phones a finger on the artwork does not scroll the page. This was only tested with a simulated finger.

### 7. Choose a better name
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** "wacky images" does not say what the app does.
- **Owner's preference:** keep the word "wacky". The recommended name is now **Wackify**: "make it wacky" describes what the app does to a picture, and it still fits when new effects are added. One small GitHub repository about music taste uses the name, and a web search found no product with it. Other options with "wacky" are **Wacky Lines** (nothing found with that name) and **Wacky Waves** (already a mobile surfing game).
- **After:** the name describes the result. The earlier candidates, without "wacky", were:
  - **Squigglify**: it means "turn into squiggles". Two GitHub repositories use the name, and a web search found no product with it.
  - **Wavink**: a mix of "wave" and "ink". No GitHub repository was found with it. The wider web was not checked.
  - **Wobblify**: "make it wobble". One small GitHub repository uses it, and similar names exist for photo-wobbling apps.
  - **Ondula**: Spanish and Italian for "it ripples". Many GitHub repositories contain the word.
  - **Wavetrace**: it describes the technique well, but a radio tool on GitHub already uses it.
- **Risks:** trademarks and web addresses were not checked.

---

## Effects

### 8. Fill the shapes with rows of waves
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** outlines alone lose the light and dark areas of the image.
- **After:** rows of small waves fill the shapes and get taller where the image is darker. This can be combined with idea 1 or used alone. It is version 3 of the mockup.
- **Risks:** outlines and rows together can look crowded, so the rows need thinner lines.

### 9. "Simplify" slider based on the Fourier project
- **Status:** done (2026-12-25)
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** the maths in `fourier-series-drawings/functions.py` rebuilds a shape from a sum of waves, but it is only used to move the arrows.
- **After:** a slider rebuilds each closed outline with fewer or more waves, from a soft blob to the exact shape. No arrows are shown. This gives the Fourier project a real role in the app.
- **Risks:** it works best with closed outlines. The number of waves must stay at or below the number of points, because the original code gave an error of 14 pixels on a 20-pixel square with 201 arrows and 100 points.
- **Result:** a Shape slider in Waves and in the outlines of Pen, a switch that makes shapes melt and form again while they move, and the style Jelly. In the two sample photos only 2 to 6% of the outline length is closed, so open lines got their own version that keeps their ends in place. At the blob end, outlines that touch can separate. The waves that fill shapes and the shading of Pen keep the exact shape.

### 10. Use the colors of the image, or ready-made palettes
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** the mockup draws everything in one color.
- **After:** lines and dots can take the color of the original image at each point, or use a small set of ready-made color palettes.
- **Risks:** pale image colors can disappear on a light background.

### 11. Animate the waves and export the animation
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** High.
- **Now:** the mockup is a still image.
- **After:** the waves travel along the outlines, and the user can save a short video or GIF.
- **Risks:** video formats differ between browsers, GIF files can be large, and motion must be easy to stop.
- **Result:** the page opens still, and one button starts and stops the movement. The waves travel together or in opposite ways. Chrome saves MP4; browsers that cannot do that save WebM. A GIF took 0.7 MB for the cat and 3.3 MB for the macaw filled with waves. Creating it uses the free `gifenc` package. Firefox, Safari and real phones have not been tested.

### 12. More effects
- **Status:** done (2026-12-25)
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** only waves and dots are planned.
- **After:** the app adds an image made of letters, one continuous spiral line, and crossed pen strokes (cross-hatching).
- **Risks:** this depends on idea 5 and should wait until the first two effects look good.
- **Result:** Letters, Spiral and Pen, each with five styles, a place in Surprise me and its own movement. Letters uses words chosen by the user and an alphabet of simple pen lines made for the app, so no font license is needed. Small details, such as eyes, get lost in letters. A wavy version of the spiral was tried and left out, because photos with little contrast almost disappeared in it. With picture colors, an SVG file can reach 1.5 MB, and a GIF of the spiral 4.6 MB.

### 13. Draw your own picture
- **Status:** done (2026-12-25)
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** `drawing-to-svg` lets people draw with the mouse, but only as a separate desktop program.
- **After:** people without a suitable image can draw in the page and see the drawing become waves.
- **Risks:** it adds a second way to start, which could distract from uploading an image.
- **Result:** a "Draw your own" button opens a white page on the artwork. Each line turns into the chosen effect about 0.3 seconds after it is lifted. Closed shapes are filled, because filled shapes gave the cleanest waves in the tests, and thinner brushes than the smallest one turned into a tangle. The drawing is lost when the page closes, and it cannot be made with the keyboard. Drawing on top of a photo was left out, and came later with idea 39.

### 14. Live camera
- **Status:** done (2026-12-26)
- **Difficulty:** Hard. **Impact:** Medium.
- **Now:** only still images are planned.
- **After:** the effect is applied to the webcam in real time, and the user can take a picture.
- **Risks:** it needs camera permission and very fast processing. Edges can flicker between frames.
- **Analysis (2026-12-25):** it can work, with a smaller picture and calmer waves. Measured with a simulated camera (a moving photo with noise) on a laptop, and again with its processor slowed down 4 times to imitate a phone. A real camera and a real phone were not tested.
  - The current code is too slow for Waves and Pen: about 6 frames per second at the normal size of 800 pixels. Dots, Letters and Spiral reach 23 to 43.
  - With pictures of 480 pixels, edges from brightness instead of three colors, and two frames in progress at once, Waves takes 34 ms per frame, close to 30 per second. With the slow processor, 320 pixels give about 13 per second.
  - Waves flicker badly today: every line starts at its strongest pixel, and noise changes which one that is. Mixing each frame with the ones before, one wave size for all lines, and continuing the phase of the frame before cut the flicker on a still scene from 100% to 18% of the ink. Dots need only the mixing. Its cost: during fast movements the mixed picture is blurry, and some lines disappear until it is still again.
  - Pen stays too slow on phones, about 5 per second at best.
- **Result:** a "Camera" button, with Waves and Dots only. "Take the picture" keeps the frame as a normal picture of full quality, so its small shapes get smaller waves than in the live view. With a simulated camera on a laptop, Waves reach about 20 frames per second and Dots 28. Slow devices change to a smaller frame by themselves. The mixing now looks at blocks of 8 by 8 pixels to tell movement from noise: on a still scene with normal noise 7% of the ink changes instead of 39%, and moving scenes keep at least 95% of their lines. The owner tried it on an iPhone 16 Pro (2026-12-26): it was smooth, even with full detail and shapes filled with waves. Phones can get warm, because the camera and the drawing work all the time. It asks for 30 frames per second at most, and draws nothing while the page is out of sight. Still to check: a dim room, and slower phones (idea 38).

---

## Look and ease of use

### 15. A distinctive visual design
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** High.
- **Now:** the older programs show white lines on a black window, and there is no design to continue from.
- **After:** the page has its own identity, where the artwork is the main element and the controls feel playful.
- **Risks:** decoration must not compete with the user's image.

### 16. Sample images
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** a visitor without an image at hand would see an empty page.
- **After:** the page opens with a sample already converted, and offers a few others to try.
- **Risks:** samples must be our own drawings or free to use.

### 17. Download the result as PNG or SVG
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** the planned result can only be seen on screen.
- **After:** the user can save a PNG (a normal image) or an SVG (shapes that stay sharp at any size, useful for printing).
- **Risks:** very detailed SVG files can be heavy.

### 18. Ready-made styles and a "Surprise me" button
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** people would need to find good settings by themselves.
- **After:** a few named styles set everything at once, a button picks a random attractive combination, and another returns to the starting settings.
- **Risks:** random values need limits so the results always look good.
- **Result:** each effect has five styles with previews. Surprise me picks a random look with waves or dots, and Reset returns the current effect to its starting settings. A Back button was added to the idea, so a look is not lost by pressing Surprise me once too often. The styles "Big loops" and "Lime print" were tried and left out: the first made photos hard to recognize, and the second was too similar to others.

### 19. Compare with the original
- **Status:** done (2026-12-25)
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** the mockup shows both images side by side, which wastes space on a phone.
- **After:** a sliding divider, or pressing and holding, reveals the original image.
- **Risks:** it must also work with a keyboard.
- **Result:** a Compare button opens a divider that is dragged with the mouse or finger, or moved with the arrow keys. Pressing and holding was mocked up and left out, because it never shows both pictures at once. The drawing does not move away from the pointer while comparing. On narrow artworks the button is only an icon in the top corner, so it never covers the Move button.

### 20. Phone layout
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** High.
- **Now:** the older programs have fixed window sizes, such as 800 x 600.
- **After:** on a phone the artwork stays visible while the controls sit below it, within reach of the thumb.
- **Risks:** sliders are harder to use precisely on small screens.

### 21. Share a link with the settings
- **Status:** done (2026-12-26)
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** a nice combination of settings could not be shared.
- **After:** the link stores the effect and its settings, so another person can use the same style on their own image. The image is never included.
- **Risks:** old links should keep working when settings change.
- **Result:** a round button beside the save buttons. It opens the share menu on phones and copies the link everywhere else. The link has every setting written out, so it keeps its look when the starting values change, and a value that is not allowed is ignored. Everything goes after the #, which browsers do not send to the server.

### 22. Accessibility
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** the older programs only use undocumented or memorized keys and have no labels.
- **After:** everything works with a keyboard, controls have clear labels for screen readers (programs that read the page aloud), text has good contrast, and motion respects the system setting.
- **Risks:** it is cheap if built from the start and more expensive later.

### 23. English and Spanish
- **Status:** done (2026-12-25)
- **Difficulty:** Easy. **Impact:** Low.
- **Now:** the older projects are in English.
- **After:** the user can switch the page between both languages.
- **Risks:** every new text must be written twice.
- **Result:** the page opens in Spanish when the browser prefers it over English, and in English otherwise. A round button at the top changes everything at once, keeps the picture and settings, and is remembered in the browser. A test fails when a text has no Spanish version, and another checks that the words fit their buttons at three sizes. The README, the names of saved files and the preview of shared links stay in English.

---

## Structure, speed and safety

### 24. Build with TypeScript and Vite, without a user interface framework
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** the older projects use Python and Rust desktop libraries that do not suit a website.
- **After:** the app uses TypeScript (JavaScript with error checking) and Vite (a tool that runs and packages the site). It is a single page, so a framework such as React would add weight without much benefit.
- **Risks:** if the app grows into many screens, a framework may become useful.

### 25. Process images in the background
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** High.
- **Now:** the mockup calculates on the same thread that draws the page. A large photo would freeze it.
- **After:** a Web Worker (a background task in the browser) finds the edges once. Changing a wave setting only redraws the lines.
- **Risks:** it adds some complexity, and old results must be ignored when settings change quickly.

### 26. Write our own edge detection
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** the popular Potrace packages (`potrace` and `esm-potrace-wasm`) use the GPL-2.0 license, which would place conditions on how the app is licensed. They also trace filled areas and not lines.
- **After:** the app uses its own small implementation, as the mockup already did, with no extra dependency.
- **Risks:** real photos will need tuning. `imagetracerjs` is an alternative with a free license.

### 27. Keep photos on the user's device
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** High.
- **Now:** there is no app yet, so this can be decided from the start.
- **After:** everything happens in the browser. There is no server, account or tracking, and the page says so clearly. A security rule in the page blocks connections to other sites.
- **Risks:** features that need a server, such as a public gallery, would not be possible.

### 28. Automated tests
- **Status:** done (2026-12-24)
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** none of the older repositories has tests.
- **After:** quick tests check the edges, waves and dots, and a few browser tests check uploading, changing settings and downloading.
- **Risks:** comparing images pixel by pixel breaks easily, so tests should check the calculated lines.

### 29. Free hosting with automatic publishing
- **Status:** done (2026-12-24). The site is at https://vinpalonsky.github.io/wackify/.
- **Difficulty:** Easy. **Impact:** High.
- **Now:** the older projects must be downloaded and run by hand.
- **After:** GitHub Pages hosts the app for free, and each approved change is tested and published automatically.
- **Risks:** the repository must be public to use the free plan. Publishing needs the owner's approval first.

### 30. README, license and preview image
- **Status:** done (2026-12-24)
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** three older repositories have no README, and none has a license.
- **After:** the new repository explains the idea with pictures, shows how to run it and how to add a filter, and has a license. Shared links show a preview image.
- **Risks:** the owner must choose the license. MIT is a common, permissive option.

### 31. Install the app and use it offline
- **Status:** done (2026-12-26)
- **Difficulty:** Easy. **Impact:** Low.
- **Now:** a website needs a connection to open.
- **After:** the app can be installed on a phone or computer and works without internet.
- **Risks:** people may keep seeing an old version if updates are handled badly.
- **Result:** the site has an icon and the files that browsers need to install it, and keeps a copy of itself of about half a megabyte. With internet the newest version always opens; the copy is only for when there is none or it is very slow. The owner installed it on an iPhone 16 Pro and saved a PNG from the installed app (2026-12-26). Later that day the owner also tried it without internet, with the camera and with the other kinds of file, and all of it worked.

---

## Older repositories

### 32. Fix the known problems
- **Status:** proposed
- **Difficulty:** Easy. **Impact:** Low.
- **Now:**
  - `fourier-series-drawings/main.py` allows more arrows than points, which breaks the drawing.
  - `fourier-series-drawings/functions.py` ignores outlines that are not closed.
  - `drawing-to-svg/src/main.rs` should crash if Ctrl+Z is pressed during the first stroke, and its saved curves are straight lines. This was found by reading the code and has not been reproduced.
  - `3d-graphics/requirements.txt` does not list `svg.path`.
  - The Fourier README only has setup steps for Windows.
- **After:** each problem is corrected in its own repository.
- **Risks:** this does not help the new app, and the owner has said the older content is not a priority.

### 33. Archive the older repositories on GitHub
- **Status:** proposed
- **Difficulty:** Easy. **Impact:** Low.
- **Now:** four small public repositories sit next to the new project without explanation.
- **After:** `drawing-to-svg`, `3d-graphics` and `function-graphics` become read-only on GitHub. The Fourier project stays active and links to the new app as its origin.
- **Risks:** archiving can be undone. It changes public repositories, so it needs the owner's approval.

---

## Later additions

### 34. Optional rotating arrows
- **Status:** proposed, for a future version. It was first rejected and then reopened by the owner on 2026-12-24. On 2026-12-25 a draft was tried, where the arrows draw the picture and erase it again. It did not convince the owner, so it stays open for later.
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** `fourier-series-drawings` always centers the experience on the rotating arrows that draw the shape.
- **After:** an option in the app shows or hides the arrows while the outline is being drawn. They are hidden by default.
- **Risks:** it depends on the Fourier maths from idea 9 and on animation from idea 11. Images with many outlines would need a limit on how many arrows are shown.

### 35. Two crossing waves on each line, with adjustable shift
- **Status:** done (2026-12-24)
- **Origin:** project owner.
- **Difficulty:** Easy. **Impact:** High.
- **Now:** the first mockup drew each line with a single wave.
- **After:** two waves cross each other symmetrically and form the line between them, like a braid. The user can choose one or two waves, change the shift between them (the phase shift: 180 degrees makes them mirror each other), slide both along the line, and give each its own color.
- **Risks:** two waves make small details denser, so small shapes need smaller waves. The second mockup already draws this correctly on the sample image.

### 36. Make the dots move
- **Status:** done (2026-12-24)
- **Origin:** left out of idea 11, which only covers waves.
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** the Move button is only available for waves.
- **After:** the dots pulse or drift, using the same button, video and GIF as the waves.
- **Risks:** many small dots changing at once can be tiring to look at, so the movement should be gentle.
- **Result:** two movements. Drift, the default, moves the dots across while the picture stays in place. Pulse sends a soft ripple out from the center. The movement now also continues when the effect changes. A GIF of the macaw took 2.2 to 2.8 MB.

### 37. Test in Firefox and Safari
- **Status:** rejected for now (2026-12-25). The owner is not interested in it at the moment.
- **Origin:** noticed while adding movement, video and touch.
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** every test runs only in Chrome.
- **After:** the browser tests also run in Firefox and in WebKit, the engine inside Safari, and the problems they find are fixed.
- **Risks:** both browsers are free but a large download, and every publication takes longer. WebKit on Linux is close to Safari, but not the same.

### 38. Try it on real phones
- **Status:** in progress (proposed 2026-12-24). On an iPhone 16 Pro (2026-12-26), the camera works well in Chrome, and in the installed app everything the owner tried worked: saving files, the camera and using it without internet. An Android phone and an older phone are still to be tried.
- **Origin:** noticed while adding the touch effect.
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** phones are only simulated: their screen size and one finger.
- **After:** someone uses the site on an Android phone and an iPhone, and what feels wrong is fixed.
- **Risks:** it needs a person with the phones, and older ones may be too slow for moving pictures.

### 39. A background for your own drawing
- **Status:** done (2026-12-25)
- **Difficulty:** Medium. **Impact:** Medium.
- **Now:** a hand drawing is always on a white page.
- **After:** the user can put a color or an image behind the lines.
- **Risks:** busy photos make thin waves hard to see.
- **Result:** the drawing tools have a second row with a color and an image. The image stays as it is at first, also in the videos and files and when the pointer moves the lines. "Effect on the image" turns it into waves together with the lines. The page takes the shape of the image, and earlier lines move along to fit. Lines drawn by hand are now a little stronger in Dots, Letters, Spiral and Pen, so that every color can be seen on any background.

### 40. Save looks inside the app
- **Status:** done (2026-12-26)
- **Origin:** project owner.
- **Difficulty:** Medium. **Impact:** High.
- **Now:** the only way to keep a look is to save its link somewhere else.
- **After:** a button keeps the effect and its settings in the app, and one press uses them again.
- **Risks:** the looks live in one browser. Clearing its data deletes them, and the installed app on an iPhone does not share them with the browser.
- **Result:** a "My looks" part under the styles, with a small picture of each look. New ones are named after their effect, such as "Dots 1", and Edit renames or deletes them. Back undoes using one. They are stored as the same links that are shared, so the same checks protect them. The user's picture is not saved.

### 41. One save button with a format selector
- **Status:** done (2026-12-26)
- **Origin:** project owner, who was not sure that saving an SVG is useful but did not want to remove it.
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** there are two save buttons, and another two while the drawing moves.
- **After:** one button saves an image or a video, with the formats beside it: PNG or SVG, and MP4 or GIF.
- **Risks:** changing the format takes one more press.
- **Result:** PNG and MP4 are chosen at the start. The image and the video each remember the last format until the page closes. Browsers that cannot record a video only offer GIF.

### 42. The logo looks different sometimes
- **Status:** rejected (2026-12-26). The owner prefers that the logo keeps changing with the effect.
- **Origin:** project owner, who saw another logo in the installed app on an iPhone.
- **Difficulty:** Easy. **Impact:** Low.
- **Now:** the logo is drawn with the effect in use, on purpose. The picture from the phone matches the logo of Pen with the style "Color pencils", so the phone draws it correctly.
- **After:** either it stays as it is, or the logo is always the one with two waves, like the icon of the app.
- **Risks:** a logo that changes can look like a mistake, and one that does not change is less playful.

### 43. Open a link inside the app
- **Status:** done (2026-12-26)
- **Origin:** project owner, to bring looks into the installed app.
- **Difficulty:** Easy. **Impact:** Medium.
- **Now:** a link to a look opens in the browser. An iPhone never opens it in the installed app, and a website cannot change that.
- **After:** the link can be pasted inside the app.
- **Risks:** it takes a few more presses than opening a link.
- **Result:** "Open a link", under My looks. The look appears as soon as the link is pasted, also when it is inside a longer message, and Back undoes it. Save this look then keeps it.
