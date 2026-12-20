import { createContext } from 'react';

const SavedContext = createContext({
  savedIds: new Set(),
  isSaved: () => false,
  toggleSaved: async () => {},
});

export default SavedContext;
