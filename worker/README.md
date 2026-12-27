# Collector on Cloudflare

A Worker named `cualpuente` in the Cloudflare account under
hello@ilanolivares.com. It replaces the GitHub Action schedule, which GitHub
was not firing. The free plan is enough.

Cloudflare builds and deploys it from this folder on every push to `main`
(Workers & Pages > cualpuente > Settings > Builds, path `worker`, using its own "cualpuente build token"). Readings
live in the KV namespace `cualpuente-data`.

For real drive times, add a secret named `TOMTOM_KEY` under Settings >
Variables and secrets. Without it the Worker still collects wait times and the
site keeps its rough drive estimate.
