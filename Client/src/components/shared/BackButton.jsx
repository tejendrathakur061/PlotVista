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
      className={`inline-flex items-center gap-1.5 text-sm font-medium text-neutral-500 transition-colors hover:text-neutral-900 ${className}`}
    >
      <ArrowLeft size={15} aria-hidden="true" />
      {label}
    </button>
  );
}
