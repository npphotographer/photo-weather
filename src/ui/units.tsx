import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { DEFAULT_UNITS, isUnits, type Units } from '@/lib/units';

const KEY = 'pw.units.v1';

interface UnitsState {
  units: Units;
  setUnits: (u: Partial<Units>) => void;
}

const Ctx = createContext<UnitsState>({ units: DEFAULT_UNITS, setUnits: () => {} });

/** Temperature and wind units chosen in Settings, remembered on the device. */
export function UnitsRoot({ children }: { children: ReactNode }) {
  const [units, set] = useState<Units>(DEFAULT_UNITS);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      try {
        const u = v ? JSON.parse(v) : null;
        if (isUnits(u)) set(u);
      } catch {
        // keep defaults
      }
    });
  }, []);
  const setUnits = (u: Partial<Units>) =>
    set((old) => {
      const next = { ...old, ...u };
      AsyncStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  return <Ctx.Provider value={{ units, setUnits }}>{children}</Ctx.Provider>;
}

export function useUnits(): UnitsState {
  return useContext(Ctx);
}
