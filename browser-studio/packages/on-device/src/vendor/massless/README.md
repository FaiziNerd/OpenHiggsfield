Code from [massless](https://github.com/ChuckGPTX/massless) by Chuck Crawley, MIT licence (see LICENSE), copied on 2026-12-28.

What changed here: the depth model runs in the same worker as the other models, `depth.js` lost its own loader, `recorder.js` was rewritten as `../../movie.ts` with sound added, the cache got its own name, two error texts lost a product name, the worker does one job at a time, and pictures of up to 2048 px (2×) or 1536 px (4×) can be enlarged. Everything else is as published. New code belongs in `../../`, not here.
