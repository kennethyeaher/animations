<p align="center">
  <img src="docs/assets/banner.png" alt="Ricochet. A small experiment in motion. Homework 12, Animations." width="100%">
</p>

<p align="center">
  <strong>A JavaScript animation you can start, pause, and adjust.</strong><br>
  Follow the ball across the grid and see what happens when it reaches a wall.
</p>

<p align="center">
  <img alt="HTML5" src="https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white">
  <img alt="CSS" src="https://img.shields.io/badge/CSS-663399?style=flat-square&logo=css&logoColor=white">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-B89B00?style=flat-square&logo=javascript&logoColor=white">
  <a href="https://kennethyeaher.github.io/animations/"><img alt="Live demo" src="https://img.shields.io/badge/demo-live-386147?style=flat-square"></a>
  <a href="https://github.com/kennethyeaher/animations/actions/workflows/browser-checks.yml"><img alt="Browser checks status" src="https://img.shields.io/github/actions/workflow/status/kennethyeaher/animations/browser-checks.yml?branch=main&style=flat-square&label=browser%20checks"></a>
</p>

<p align="center">
  <a href="https://kennethyeaher.github.io/animations/"><strong>Try Ricochet ↗</strong></a> &nbsp; · &nbsp;
  <a href="#class-requirements">Class requirements</a> &nbsp; · &nbsp;
  <a href="#reflection">Reflection</a> &nbsp; · &nbsp;
  <a href="#verification">Verification</a>
</p>

---

## The interaction

Ricochet builds on the W3Schools DOM animation example. Select **Start** and watch the ball pick up wall hits. Change **Speed** while it moves, then pause it to inspect its position. **Start** continues from that spot. **Reset** restores the starting position, direction, speed, and hit count.

<img src="docs/assets/preview-1440.png" alt="Ricochet desktop layout with a green grid, a ball at its starting position, and a separate control panel." width="100%">

<details>
<summary><strong>See the mobile layout</strong></summary>
<br>
<p align="center"><img src="docs/assets/preview-375.png" alt="Ricochet mobile layout with the same playfield and the controls stacked below it." width="320"></p>
</details>

## Class requirements

### Exercise 1 · CSS Animations Code Challenge

W3Schools accepted the two-second `slide` animation and marked all five checks complete. The keyframes move the block from `left: 0px` to `left: 200px` while changing red to blue.

[CSS solution](exercises/slide.html) · [Full-size W3Schools acceptance screenshot](docs/assets/css-challenge.png)

<details>
<summary><strong>See the acceptance screenshot</strong></summary>
<br>
<img src="docs/assets/css-challenge.png" alt="W3Schools CSS Animations Code Challenge with the submitted keyframes, its green acceptance message, and all five checks marked complete." width="100%">
</details>

### Exercise 2 · JavaScript Animation Challenge

| Submission criterion | Where to look |
| --- | --- |
| Replace the timer | `start()` requests the first frame and `animate(timestamp)` requests the next one |
| Change the movement pattern | Independent horizontal and vertical velocities carry the ball along a continuing zigzag |
| Add boundary behavior | `moveAxis()` reflects overshoot using the available space after subtracting the ball's size |
| Start, Pause, and Reset | Playback handlers manage one frame request and restore the starting state |
| Add a user control | The speed slider multiplies travel distance from 0.25× to 2× |
| Reflection | [Implementation and frame timing](#reflection) |

[Animation code](script.js) · [Browser checks](tests/ricochet.test.cjs)

## Reflection

The original W3Schools example moved a square one pixel at a time along a diagonal and stopped at the bottom-right corner. I gave the ball separate horizontal and vertical velocities so it keeps moving through the playfield. When it crosses a wall, I reflect the extra distance back inside the field and reverse the velocity on that axis. A hit on a side wall changes the horizontal direction, and a hit on the top or bottom changes the vertical direction. Start schedules the first frame, Pause cancels the pending frame, and Reset restores the original launch state. The speed slider changes how far the ball travels each frame, so I can slow down a bounce and see the direction change.

`requestAnimationFrame()` schedules work before the browser's next paint. With `setInterval()`, callbacks run on a timer whose timing can drift from when the browser actually draws. I use the difference between frame timestamps to calculate how far the ball should move, which keeps the speed tied to elapsed time across refresh rates. Browsers usually suspend frame callbacks in background tabs, so I clear the previous timestamp when visibility changes and cap the frame delta to keep a long delay from turning into a jump. [Mozilla Hacks reading](https://hacks.mozilla.org/2011/08/animating-with-javascript-from-setinterval-to-requestanimationframe/)

## Design decisions

The grid gives the ball's motion a fixed reference. The wall-hit counter gives each collision a visible result, and the Ready, Playing, and Paused labels make the playback state clear. The desktop controls sit beside the field. On mobile, they stack below it in the same reading order. The animation starts when requested, and the reduced-motion setting removes the glow.

[Editable desktop and mobile Figma frames](https://www.figma.com/design/5SXtwOqHWtM0vmBnUTBrDV?node-id=1-4)

## Run locally

Open `index.html` in a browser or serve the folder with VS Code Live Server. The demo needs no installation or build. It uses Google Fonts with system fallbacks.

To run the browser checks with Node.js 22 or later:

```sh
npm ci
npx playwright install chromium
npm run check
npm test
```

With Chrome already installed, run `BROWSER_CHANNEL=chrome npm test` after `npm ci`.

## Verification

| Check | What it covers |
| --- | --- |
| Playback lifecycle | Keyboard Start, repeated Start, Pause, resume, and Reset |
| Boundary behavior | Reversal on each axis, visible hit count, and sampled positions within the field |
| Speed control | The keyboard slider changes the readout and doubles travel distance at 2× |
| Responsive layout | A paused ball stays in the field after resizing to 320 px |

The desktop and mobile previews are browser captures at 1440 px and 375 px. The local checks ran in Chrome. The browser workflow runs the regression suite in Chromium on pushes and pull requests.

## Project structure

```text
animations/
├── index.html                 # demo and controls
├── style.css                  # responsive layout and visual states
├── script.js                  # frame loop, collisions, and playback
├── assets/                    # Figma playfield artwork
├── exercises/slide.html       # Exercise 1 solution
├── docs/assets/               # banner, demo previews, and acceptance screenshot
├── tests/ricochet.test.cjs    # browser regression checks
└── .github/workflows/         # hosted browser checks
```

## Source and submission

The first commit records the behavior of the [W3Schools JavaScript starter](https://www.w3schools.com/js/tryit.asp?filename=tryjs_dom_animate_3). The [CSS challenge](https://www.w3schools.com/css/css_challenges_css3_animations.asp) is the source for Exercise 1.

**Submission links** · [GitHub repository](https://github.com/kennethyeaher/animations) · [Live demo](https://kennethyeaher.github.io/animations/)

---

## Author

**Kenneth Yeaher**<br>
MS in Human Computer Interaction<br>
University of Maryland, College Park<br>
[![LinkedIn: Kenneth Yeaher](https://img.shields.io/badge/LinkedIn-Kenneth_Yeaher-0A66C2?style=flat)](https://www.linkedin.com/in/kennethyeaher/)

`JavaScript` · `Interaction Design` · `HTML and CSS`
