import { useContext } from 'react';
import SavedContext from '@/components/shared/savedContext';

export function useSaved() {
  return useContext(SavedContext);
}
