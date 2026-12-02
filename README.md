# Liquid glass cursor

A standalone version of the glass lens from the Tide design on [leandre.win](https://leandre.win). It magnifies the artwork under the pointer and separates rose and violet along the curved edge.

Download the repository, unzip it, and open `index.html` in a browser. Move the mouse, drag on a touch screen, or focus the artwork with Tab and use the arrow keys.

The lens runs on Canvas 2D. It samples a small patch of the demo artwork, applies a precomputed refraction map to its color channels, and follows the pointer with a damped spring. With reduced motion enabled, it moves directly to the target.

The demo runs locally with no packages, remote assets, or analytics.
