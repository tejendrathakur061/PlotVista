import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import BrandLogo from "@/components/shared/BrandLogo";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col bg-neutral-50">
      {/* Top bar with brand */}
      <header className="mx-auto flex w-full max-w-[1440px] items-center justify-between px-6 py-6 sm:px-8 lg:px-12">
        <BrandLogo to="/" />
        <Link
          to="/"
          className="text-sm font-medium text-neutral-600 transition-colors hover:text-neutral-900"
        >
          Home
        </Link>
      </header>

      {/* Centered content */}
      <main id="main-content" className="mx-auto w-full max-w-[1440px] px-6 sm:px-8 lg:px-12 relative flex flex-1 items-center justify-center overflow-hidden">
        {/* Subtle oversized background 404 */}
        <span className="pointer-events-none absolute select-none font-serif text-[28rem] font-semibold leading-none text-neutral-200/60">
          404
        </span>

        <div className="relative z-10 max-w-md text-center">
          <p className="text-xs uppercase tracking-[0.3em] text-neutral-500">
            Page not found
          </p>

          <h1 className="mt-4 font-serif text-3xl sm:text-4xl font-semibold leading-tight text-neutral-900 md:text-5xl">
            This address
            <br />
            <span className="italic">doesn't exist.</span>
          </h1>

          <p className="mt-5 text-sm leading-relaxed text-neutral-500">
            The page you're looking for may have been moved, sold, or never
            existed. Let's get you back to somewhere beautiful.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/">
              <Button className="h-11 gap-2 rounded-full bg-sky-600 px-6 hover:bg-sky-700">
                <ArrowLeft size={16} />
                Back to home
              </Button>
            </Link>
            <Link to="/login">
              <Button
                variant="outline"
                className="h-11 rounded-full border-neutral-300 bg-white px-6"
              >
                Sign in
              </Button>
            </Link>
          </div>
        </div>
      </main>

      {/* Footer caption */}
      <footer className="px-6 py-6 text-center text-xs text-neutral-500">
        © {new Date().getFullYear()} PlotVista. All rights reserved.
      </footer>
    </div>
  );
}