import type { Metadata } from "next";
export const metadata: Metadata = { title: "文章创作台", alternates: { canonical: "/editor" }, robots: { index: false, follow: false } };
export default function EditorLayout({ children }: { children: React.ReactNode }) { return children; }
