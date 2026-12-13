---
description: Deep learning labs by Gabriel Mar Ramirez, BS Data Science at USTP. Worked out by hand, then made playable.
site:
  hide_outline: true
  hide_title_block: true
  hide_toc: true
  hide_footer_links: true
---

:::::::::{div}
:class: home col-page

::::::::{div}
:class: hero

:::::::{div}
:class: hero-copy

{span .eyebrow}`BS Data Science · USTP · 4th year`

# Gabriel Mar Ramirez

I work through how neural networks learn, one lab at a time: forward
passes by hand, backprop in NumPy, CNNs in PyTorch. This is the lab work
from my BS Data Science program, and some of it is playable.

{button}`See the labs <projects/index.md>` {button}`About me <about.md>`
:::::::

:::::::{div}
:class: hero-toy

{span .tag}`Live · the network from Lab 2`

:::{anywidget} assets/widgets/lab-toys.mjs
{ "toy": "network" }
:::
:::::::

::::::::

:::{div}
:class: ticker
{span}`forward propagation` {span}`backpropagation` {span}`gradient descent` {span}`PyTorch tensors` {span}`CNN feature maps` {span}`transfer learning` {span}`label smoothing` {span}`forward propagation` {span}`backpropagation` {span}`gradient descent` {span}`PyTorch tensors` {span}`CNN feature maps` {span}`transfer learning` {span}`label smoothing`
:::

## The labs

Six labs and one write-up, in the order I did them. They start with a
single forward pass on paper and end with fine-tuned CNNs.

::::{grid} 1 2 3 3
:class: lab-grid

:::{card} Lab 2 · Forward Propagation
:link: projects/lab02-forward-propagation.ipynb
:footer: NumPy · by hand

![Signal moving forward through a small network](assets/thumbs/lab02.svg)

One forward pass through a 3-2-1 network, worked out by hand: weighted
sums, ReLU, and the prediction error.
:::

:::{card} Lab 3 · Forward & Backward Propagation
:link: projects/lab03-forward-backward-propagation.ipynb
:footer: NumPy

![Error moving backward through a small network](assets/thumbs/lab03.svg)

Backprop in NumPy. Gradients from the chain rule, one weight update by
hand, then a thousand more.
:::

:::{card} Lab 4 · Regression with PyTorch
:link: projects/lab04-regression-pytorch.ipynb
:footer: PyTorch · Matplotlib

![A line settling onto a scatter of points](assets/thumbs/lab04.svg)

A two-layer regressor on the Diabetes dataset: scaling, DataLoaders,
MSE loss, SGD, and the loss curve that comes out of it.
:::

:::{card} Lab 5 · PyTorch Tensor Basics
:link: projects/lab05-pytorch-tensor-basics.ipynb
:footer: PyTorch · NumPy

![Six cells reshaping from two rows of three to three rows of two](assets/thumbs/lab05.svg)

Tensors from NumPy, dtypes, reshaping, slicing, and the shape rule
behind matrix multiplication.
:::

:::{card} Lab 6 · CNN Architecture
:link: projects/lab06-cnn-architecture.ipynb
:footer: PyTorch · torchvision

![A three by three kernel sliding over a grid](assets/thumbs/lab06.svg)

A CNN diagram turned into a working PyTorch model, with every
feature-map size worked out layer by layer.
:::

:::{card} Lab 7 · Fire vs. Non-Fire
:link: projects/lab07-model-inference.ipynb
:footer: PyTorch · pretrained CNNs

![A flame inside a detection box](assets/thumbs/lab07.svg)

Five pretrained CNNs fine-tuned to spot fire in images. All five score
between 94.67% and 98% on the test set; the interesting part is how
they differ.
:::

:::{card} Write-up · Is That Your Final Answer?
:link: projects/label_smoothing_blog.ipynb
:footer: Fashion-MNIST · calibration

![One tall bar shrinking while the others rise a little](assets/thumbs/smoothing.svg)

What label smoothing does to an overconfident CNN. Accuracy barely
moved. Confidence moved a lot.
:::

::::

## Playground

Two more of the labs, as things you can touch.

:::::::{div}
:class: toys

::::::{div}
:class: toy-box

### What the kernel sees

Paint on the left grid. A 3×3 kernel slides over your drawing and writes
what it finds on the right. Change the padding and stride to watch the
output size follow the formula from
[Lab 6](projects/lab06-cnn-architecture.ipynb).

:::{anywidget} assets/widgets/lab-toys.mjs
{ "toy": "kernel" }
:::
::::::

::::::{div}
:class: toy-box

### Is that your final answer?

Turn up label smoothing and the model gets less sure of itself. Every
number here comes from my Fashion-MNIST runs in
[the write-up](projects/label_smoothing_blog.ipynb).

:::{anywidget} assets/widgets/lab-toys.mjs
{ "toy": "smoothing" }
:::
::::::

:::::::

## How I work

:::{div}
:class: steps
1. **Frame the question.** What are we trying to learn or predict?
2. **Understand the data.** Shape, quality, distributions, and limits.
3. **Choose methods carefully.** Match the technique to the problem.
4. **Evaluate honestly.** Report what works and what doesn't.
5. **Communicate clearly.** The notebook is the deliverable.
:::

## Toolkit

:::{div}
:class: kit
Analysis
: Python · NumPy · Pandas

Deep learning
: PyTorch · torchvision

Visualization
: Matplotlib · Seaborn

Workflow
: Jupyter · Git · GitHub
:::

:::{div}
:class: growing
This portfolio grows each week as new laboratory tasks and projects are
completed.
:::

:::::::::
