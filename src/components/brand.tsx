import Link from "next/link";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`brand ${light ? "brand-light" : ""}`} aria-label="Evermemory home">
      <span className="brand-mark">e.</span>
      <span className="brand-word">evermemory</span>
    </Link>
  );
}
