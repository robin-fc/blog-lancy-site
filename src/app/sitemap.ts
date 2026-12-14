import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap { return ["", "/guide", "/templates"].map((path) => ({ url: siteUrl + path })); }
