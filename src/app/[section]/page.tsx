import Home from "@/features/workspace/home";
import { sections } from "@/features/workspace/sections";
export const dynamicParams = false;
export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}
export default function SectionPage() {
  return <Home />;
}
