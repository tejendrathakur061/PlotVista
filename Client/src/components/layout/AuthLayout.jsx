import BrandLogo from '@/components/shared/BrandLogo';

export default function AuthLayout({
  image,
  headline = 'Find a place that feels like it was made just for you.',
  caption = "Curated properties in the world's most desired locations.",
  children,
}) {
  return (
    <div className="grid min-h-screen lg:h-screen lg:grid-cols-2 lg:overflow-hidden">
      {/* LEFT — Property Image Side (desktop only) */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-neutral-900 p-10 lg:flex">
        <img
          src={image}
          alt="Luxury property"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* Subtle dark gradient for text legibility */}
        <div className="absolute inset-0 bg-linear-to-b from-black/50 via-black/20 to-black/70" />

        {/* Top: brand */}
        <div className="relative z-10">
          <BrandLogo variant="light" to="/" />
        </div>

        {/* Bottom: editorial quote */}
        <div className="relative z-10 max-w-md space-y-4 text-white">
          <p className="text-xs uppercase tracking-[0.2em] text-white/70">
            Featured Residence
          </p>
          <blockquote className="font-serif text-3xl font-medium leading-snug">
            "{headline}"
          </blockquote>
          <p className="text-sm text-white/70">{caption}</p>
        </div>
      </div>

      {/* RIGHT — Form Side */}
      <div className="flex min-h-0 flex-col bg-neutral-50 lg:overflow-y-auto">
        {/* Mobile-only brand header */}
        <div className="flex items-center justify-between border-b border-neutral-200 p-6 lg:hidden">
          <BrandLogo to="/" />
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-12 lg:px-16 lg:py-8">
          <div className="w-full max-w-sm">{children}</div>
        </div>
      </div>
    </div>
  );
}
