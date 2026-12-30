# @automatio-ai/astro

Content loaders for [Astro](https://astro.build) that fill a content collection with a web search or with the text of pages. They use [Automatio](https://automatio.ai), an AI agent for automation, coding and research, whose API can search the web and read pages.

```bash
npm install @automatio-ai/astro
```

Create a key at [automatio.ai/integrations](https://automatio.ai/integrations?tab=api-keys) and put it in `.env`, or in the settings of your host, as `AUTOMATIO_API_KEY`.

## A web search as a collection

```ts
// src/content.config.ts
import { defineCollection } from "astro:content";
import { automatioSearch } from "@automatio-ai/astro";

const news = defineCollection({
  loader: automatioSearch({
    query: "electric bikes test 2026",
    country: "de", // optional
    language: "en", // optional
    apiKey: import.meta.env.AUTOMATIO_API_KEY,
  }),
});

export const collections = { news };
```

```astro
---
import { getCollection } from "astro:content";
const news = (await getCollection("news")).sort((a, b) => a.data.position - b.data.position);
---
<ul>
  {news.map(({ data }) => <li><a href={data.url}>{data.title}</a> {data.description}</li>)}
</ul>
```

An entry has `title`, `url` and `position`, and `description` and `date` when the search knows them.

## Pages as a collection

```ts
import { automatioPages } from "@automatio-ai/astro";

const docs = defineCollection({
  loader: automatioPages({
    pages: {
      "getting-started": "https://docs.example.com/start",
      changelog: "https://docs.example.com/changelog",
    },
    apiKey: import.meta.env.AUTOMATIO_API_KEY,
  }),
});
```

The names on the left are the ids of the entries. `entry.body` holds the Markdown of the page, `entry.data` its `title` and `url`.

Set `render: true` to use `render(entry)` and `<Content />`. HTML inside a page then becomes part of your site, so switch it on only for pages you trust. Show other people's text only where you may.

## When it fetches

Each fetch costs credits, so entries are saved in Astro's cache and used for 24 hours. Change that with `refreshHours`. When the API cannot answer, the saved entries stay in use and the build prints a warning; with nothing saved, the build fails. A host that does not keep Astro's cache folder (`node_modules/.astro`) between builds fetches in every build.

Works with Astro 5.9 and later.

## License

MIT
