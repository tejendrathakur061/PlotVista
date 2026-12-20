import { Navigate } from 'react-router';
import { useFeatureFlag } from '@/components/FeatureFlagsProvider';

export default function FeatureRoute({ flag, children }) {
  const enabled = useFeatureFlag(flag);
  if (!enabled) {
    return <Navigate to="/" replace />;
  }
  return children;
}
