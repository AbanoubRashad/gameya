import { notFound } from "next/navigation";

/** Unknown paths render the styled [locale]/not-found page. */
export default function CatchAll() {
  notFound();
}
