import { defineCollection } from "astro:content";
import { automatioPages, automatioSearch } from "../../../dist/index.js";

const refreshHours = Number(process.env.REFRESH_HOURS ?? 24);

export const collections = {
  news: defineCollection({
    loader: automatioSearch({ query: "astro news", apiKey: "test-key", refreshHours }),
  }),
  pages: defineCollection({
    loader: automatioPages({ pages: { docs: "https://example.com/docs" }, apiKey: "test-key", refreshHours }),
  }),
  trusted: defineCollection({
    loader: automatioPages({ pages: { docs: "https://example.com/docs" }, apiKey: "test-key", refreshHours, render: true }),
  }),
};
