---
description: Laboratory work in deep learning and neural networks.
site:
  hide_outline: true
  hide_title_block: true
---

::::::{div}
:class: wide col-page-right

{span .eyebrow}`6 labs · 1 write-up`

# Projects

Each notebook below is a self-contained laboratory activity. They trace
a path from the basic mathematics of a single forward pass through to
building and fine-tuning convolutional neural networks in PyTorch.

## Understanding Deep Learning

A three-part laboratory sequence covering the core mechanics of neural
networks: forward propagation, backpropagation, and gradient-based
training.

::::{grid} 1 2 3 3
:class: lab-grid

:::{card} Lab 2 · Forward Propagation
:link: lab02-forward-propagation.ipynb
:footer: Module 01

![Signal moving forward through a small network](../assets/thumbs/lab02.svg)

Manual forward pass through a feedforward network: weighted sums, ReLU
activations, and prediction error.
:::

:::{card} Lab 3 · Forward & Backward Propagation
:link: lab03-forward-backward-propagation.ipynb
:footer: Module 01

![Error moving backward through a small network](../assets/thumbs/lab03.svg)

Implementing both forward and backward propagation using NumPy:
computing gradients and updating weights by hand.
:::

:::{card} Lab 4 · Regression with PyTorch
:link: lab04-regression-pytorch.ipynb
:footer: Module 01

![A line settling onto a scatter of points](../assets/thumbs/lab04.svg)

Training a regression model in PyTorch: loss functions, optimizers, and
visualizing the training process.
:::

::::

## PyTorch & Convolutional Networks

Moving from theory to implementation: tensor operations, CNN
architecture design, and pretrained models in PyTorch.

::::{grid} 1 2 3 3
:class: lab-grid shift

:::{card} Lab 5 · PyTorch Tensor Basics
:link: lab05-pytorch-tensor-basics.ipynb
:footer: Module 02 · PyTorch Basics

![Six cells reshaping from two rows of three to three rows of two](../assets/thumbs/lab05.svg)

Fundamental tensor operations: creation, reshaping, indexing,
arithmetic, dtype conversion, and matrix multiplication.
:::

:::{card} Lab 6 · CNN Architecture Implementation
:link: lab06-cnn-architecture.ipynb
:footer: E1 · CNN Implementation

![A three by three kernel sliding over a grid](../assets/thumbs/lab06.svg)

Converting a CNN diagram into a working PyTorch model, computing
feature map dimensions layer by layer.
:::

:::{card} Lab 7 · Fire vs. Non-Fire Classification
:link: lab07-model-inference.ipynb
:footer: Custom dataset · pretrained CNNs

![A flame inside a detection box](../assets/thumbs/lab07.svg)

A custom PyTorch dataset and five pretrained CNNs, fine-tuned and
compared on accuracy, precision, recall, and the kinds of mistakes each
one makes.
:::

::::

## Write-up

One experiment, written up as a blog post.

::::{grid} 1 1 1 1
:class: lab-grid feature

:::{card} Is That Your Final Answer? What Label Smoothing Does to an Overconfident CNN
:link: label_smoothing_blog.ipynb
:footer: Fashion-MNIST · five values of ε · calibration

![One tall bar shrinking while the others rise a little](../assets/thumbs/smoothing.svg)

The same small CNN trained with label smoothing at ε = 0, 0.05, 0.1, 0.2
and 0.3. Accuracy barely moved, but how sure the model was changed a
lot, and too much smoothing made it doubt answers it had right.
:::

::::

::::::
