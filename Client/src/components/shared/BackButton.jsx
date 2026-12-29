import { ArrowLeft } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router';

/**
 * Back link that returns to the previous in-app page when possible,
 * and falls back to a sensible route when the page was opened directly.
 */
export default function BackButton({ to = '/', label = 'Back', className = '' }) {
  const navigate = useNavigate();
  const location = useLocation();

  const handleClick = () => {
    if (location.key && location.key !== 'default') {
      navigate(-1);
    } else {
      navigate(to);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`group inline-flex w-fit items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 shadow-sm transition-all hover:border-sky-200 hover:bg-sky-50 hover:text-sky-700 ${className}`}
    >
      <ArrowLeft size={15} aria-hidden="true" className="transition-transform group-hover:-translate-x-0.5" />
      {label}
    </button>
  );
}
