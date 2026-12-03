import { Link } from "react-router";

export default function BrandLogo({ variant = "dark" }) {
  const colorClass = variant === "light" ? "text-white" : "text-neutral-900";
  const dotClass = variant === "light" ? "text-white/60" : "text-neutral-400";

  return (
    <Link to="/" className="inline-flex items-baseline">
      <span className={`font-serif text-2xl font-semibold tracking-tight ${colorClass}`}>
        PlotVista<span className={dotClass}>.</span>
      </span>
    </Link>
  );
}