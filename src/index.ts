import type { Loader, LoaderContext } from "astro/loaders";
import { z } from "astro/zod";
import { Automatio, type SearchInput } from "automatio";

export interface LoaderOptions {
  /** An Automatio API key. Default: the environment variable AUTOMATIO_API_KEY. */
  apiKey?: string;
  /** For how many hours saved entries are used before they are fetched again. Default: 24. */
  refreshHours?: number;
}

export interface PagesOptions extends LoaderOptions {
  /** The pages to read: the id of the entry and the address of the page. */
  pages: Record<string, string>;
  /**
   * Turns the Markdown into HTML for `render()`. HTML inside a page then becomes
   * part of your site, so switch it on only for pages you trust. Default: false.
   */
  render?: boolean;
}

const searchSchema = z.object({
  title: z.string(),
  url: z.string(),
  description: z.string().optional(),
  date: z.string().optional(),
  position: z.number(),
});

const pageSchema = z.object({ title: z.string().optional(), url: z.string() });

/** A collection with the results of one web search. The id of an entry is the address of the result. */
export function automatioSearch({
  apiKey,
  refreshHours,
  ...search
}: SearchInput & LoaderOptions) {
  return {
    name: "automatio-search",
    schema: searchSchema,
    load: (context) =>
      loadWhenOld(context, search, refreshHours, async () => {
        const results = await new Automatio({ apiKey }).search(search);
        return results.map((result, index) => ({
          id: result.url,
          data: { ...result, position: index + 1 },
        }));
      }),
  } satisfies Loader;
}

/** A collection with the text of pages. `entry.body` holds the Markdown. */
export function automatioPages({
  apiKey,
  refreshHours,
  pages,
  render = false,
}: PagesOptions) {
  return {
    name: "automatio-pages",
    schema: pageSchema,
    load: (context) =>
      loadWhenOld(context, { pages, render }, refreshHours, async () => {
        const automatio = new Automatio({ apiKey });
        const entries: Entry[] = [];
        for (const [id, url] of Object.entries(pages)) {
          const { title, content } = await automatio.readPage(url);
          entries.push({
            id,
            data: { title, url },
            body: content,
            ...(render && { rendered: await context.renderMarkdown(content) }),
          });
        }
        return entries;
      }),
  } satisfies Loader;
}

type Entry = Parameters<LoaderContext["store"]["set"]>[0];

/** Fetches only when the saved entries are too old or belong to other options, because each call costs credits. */
async function loadWhenOld(
  { store, meta, logger, parseData, generateDigest }: LoaderContext,
  options: Record<string, unknown>,
  refreshHours = 24,
  fetchEntries: () => Promise<Entry[]>
): Promise<void> {
  const digest = generateDigest(options);
  const sameOptions = meta.get("options") === digest;
  const age = Date.now() - Number(meta.get("fetchedAt") ?? 0);
  if (sameOptions && age < refreshHours * 3_600_000) {
    logger.info("The saved entries are used.");
    return;
  }

  let entries: Entry[];
  try {
    entries = await fetchEntries();
  } catch (error) {
    if (!sameOptions) {
      throw error;
    }
    logger.warn(`The saved entries stay in use: ${(error as Error).message}`);
    return;
  }

  store.clear();
  for (const entry of entries) {
    const data = await parseData({ id: entry.id, data: entry.data });
    store.set({ ...entry, data });
  }
  meta.set("options", digest);
  meta.set("fetchedAt", String(Date.now()));
  logger.info(`${entries.length} entries loaded.`);
}
