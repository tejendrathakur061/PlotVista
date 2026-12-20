import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import api from '@/lib/api';
import { BASE_CURRENCY, isSupportedCurrency } from '@/lib/currency';

const CurrencyContext = createContext({
  currency: BASE_CURRENCY,
  setCurrency: () => {},
});

export function CurrencyProvider({ children }) {
  const { user, setUser } = useAuth();
  const [currency, setCurrencyState] = useState(() => {
    try {
      const stored = localStorage.getItem('plotvista:currency');
      if (isSupportedCurrency(stored)) return stored;
    } catch {
      // ignore
    }
    return BASE_CURRENCY;
  });

  useEffect(() => {
    if (user?.preferredCurrency) {
      setCurrencyState(
        isSupportedCurrency(user.preferredCurrency)
          ? user.preferredCurrency
          : BASE_CURRENCY,
      );
      try {
        localStorage.setItem(
          'plotvista:currency',
          isSupportedCurrency(user.preferredCurrency)
            ? user.preferredCurrency
            : BASE_CURRENCY,
        );
      } catch {
        // ignore
      }
    }
  }, [user?.preferredCurrency]);

  const setCurrency = useCallback(
    async (next) => {
      if (!isSupportedCurrency(next)) return;
      setCurrencyState(next);
      try {
        localStorage.setItem('plotvista:currency', next);
      } catch {
        // ignore
      }
      if (user) {
        try {
          await api.patch('/users/me/currency', { currency: next });
          setUser?.({ ...user, preferredCurrency: next });
        } catch {
          // Keep the local selection even if saving fails.
        }
      }
    },
    [user, setUser],
  );

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export const useCurrency = () => useContext(CurrencyContext);