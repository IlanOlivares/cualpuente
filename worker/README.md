# Collector on Cloudflare

Replaces the GitHub Action schedule, which GitHub was not firing. Free plan is
enough: one Worker, one KV namespace, a five-minute timer.

1. `cd worker && npx wrangler login`
2. `npx wrangler kv namespace create DATA`, and paste the id into `wrangler.toml`
3. Optional, for real drive times: `npx wrangler secret put TOMTOM_KEY`
4. `npx wrangler deploy`
5. Put the Worker's address in `WORKER` at the top of `assets/app.js`

Without step 3 the Worker still collects wait times; the site keeps its rough
drive estimate.
