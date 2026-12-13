# Data Science Portfolio

A portfolio of deep learning experiments and data science projects —
built with [Jupyter Book 2](https://jupyterbook.org/) and published
on GitHub Pages.

Live website: https://gabramschool-commits.github.io/DS-DeepLearning/
---

## Technology

| Layer         | Tool                            |
| ------------- | ------------------------------- |
| Content       | Jupyter Notebooks, MyST Markdown |
| Build engine  | Jupyter Book 2 (MyST Engine)     |
| Theme         | book-theme + custom CSS          |
| Interactive   | One dependency-free JS module, loaded as MyST anywidgets |
| Hosting       | GitHub Pages via GitHub Actions  |
| Analysis      | Python, NumPy, PyTorch           |
| Visualization | Matplotlib, Seaborn              |

---

## Project Structure

```
DS-DeepLearning/
├── myst.yml              ← Book configuration (logo, favicon, footer, nav)
├── index.md              ← Homepage: hero, lab cards, playground
├── about.md              ← About page
├── footer.md             ← Footer shown on every page (also loads the site-wide extras)
├── assets/
│   ├── custom.css        ← All styling. Colours and fonts are the tokens at the top
│   ├── logo.svg          ← Animated nav logo (logo-dark.svg for dark mode)
│   ├── buddy.svg         ← Larger copy of the creature for the About page
│   ├── favicon.png
│   ├── thumbs/           ← One looping pixel thumbnail per lab card
│   └── widgets/
│       └── lab-toys.mjs  ← The interactive pieces (see "Interactive pieces" below)
├── projects/
│   ├── index.md          ← Project gallery
│   ├── lab02-forward-propagation.ipynb
│   ├── lab03-forward-backward-propagation.ipynb
│   ├── lab04-regression-pytorch.ipynb
│   ├── lab05-pytorch-tensor-basics.ipynb
│   ├── lab06-cnn-architecture.ipynb
│   ├── lab07-model-inference.ipynb
│   ├── label_smoothing_blog.ipynb
│   └── label_smoothing_experiment.ipynb
├── requirements.txt
└── .github/
    └── workflows/
        └── deploy.yml    ← Auto-deploy to GitHub Pages
```

---

## Quick Start

```bash
git clone https://github.com/gabramschool-commits/DS-DeepLearning.git
cd DS-DeepLearning
pip install jupyter-book
jupyter book start
```

The site opens at `http://localhost:3000`.

---

## Adding a New Project

1. Place your `.ipynb` file in `projects/`.
2. Open `myst.yml` and add the file under `project.toc`.
3. Add a card to `projects/index.md` (and `index.md` if it belongs on the
   homepage). Copy an existing `:::{card}` block and change the title,
   link, footer and text.
4. Give the card a thumbnail: put a 288×144 image with a transparent
   background in `assets/thumbs/` and point the card's `![](...)` at it.
   SVG, PNG and GIF all work. The existing ones are drawn in ink
   (`#272052`) and white so they read on any of the four tile colours.
5. Preview with `jupyter book start`.
6. Commit and push. GitHub Actions deploys automatically.

---

## Interactive pieces

Everything interactive lives in `assets/widgets/lab-toys.mjs` and is
placed with MyST's `anywidget` directive. The same block works in any
`.md` page or in a notebook markdown cell:

````
:::{anywidget} assets/widgets/lab-toys.mjs
{ "toy": "network" }
:::
````

| `toy`       | What it is |
| ----------- | ---------- |
| `network`   | The 3-2-1 network from Lab 2 with its real weights. Flip inputs, then train it the way Lab 3 does. |
| `kernel`    | Paint a 12×12 image and watch a 3×3 kernel produce its feature map (Lab 6). |
| `smoothing` | The label-smoothing results as one slider. The numbers are Table 1 of the write-up. |
| `fx`        | Site-wide extras: reading-progress bar, click sparks, the corner creature. Loaded from `footer.md`. |

Inside a notebook in `projects/`, the path is `../assets/widgets/lab-toys.mjs`.

**Change the creature.** It is drawn from the 16×16 text grids near the
top of `lab-toys.mjs` (`BODY`, `EYES`, `MOUTH`, `AHOGE`, and the `RAMP`
colours). Edit those and every toy updates. `logo.svg`, `logo-dark.svg`,
`buddy.svg` and `favicon.png` are exports of the same sprite, so replace
those four files with your own art to match.

**Turn the extras off.** Delete the `anywidget` block in `footer.md`.
Nothing else depends on it.

**Change the colours.** Edit the tokens at the top of `assets/custom.css`
(`--p-cool`, `--p-warm`, `--p-spark`, `--p-mint`, and the paper and ink
colours, with a dark set under `html.dark`). The toys read the same
tokens.

Animations stop for visitors who have "reduce motion" turned on.

---
