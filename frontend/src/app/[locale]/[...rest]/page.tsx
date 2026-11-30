import { notFound } from "next/navigation";

// Unknown paths under a locale render the localised not-found page (there is no single root layout).
export default function CatchAll(): never {
  notFound();
}
