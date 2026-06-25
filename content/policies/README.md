# content/policies/

Policy page source files are stored in `src/policies/` rather than here.

## Why

`content/` holds files that 11ty reads as **data** (products.json, site.json) or that
Decap CMS manages (blog articles in `content/blog/`). Files in `content/` are *not* inside
11ty's input directory (`src/`), so they cannot directly generate HTML pages.

Policy pages need to go through the 11ty template engine (to render `base.njk` with the
shared header, footer, and SVG sprite). That requires them to live inside `src/`.

## Where they actually live

```
src/policies/
  privacy-policy.md
  terms-conditions.md
  shipping-delivery.md
  returns-refunds.md
  disclaimer.md
```

Each file has a `layout: policy.njk` frontmatter key and an explicit `permalink` that
matches the URL the rest of the site links to.

## Why not in the CMS?

Policy pages are developer-edited — they don't appear in the Decap CMS sidebar at all.
Edit them directly in git and commit; Cloudflare Pages will rebuild automatically.
