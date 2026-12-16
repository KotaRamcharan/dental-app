import { createContext, useCallback, useContext, type ReactNode } from 'react';

type Clinic = { channelId: string | null; memberIds: string[] };

const ClinicContext = createContext<Clinic & { ready: boolean }>({
  ready: false,
  channelId: null,
  memberIds: [],
});

export const useClinic = () => useContext(ClinicContext);

export function useRingCall() {
  return useCallback(async (_memberIds: string[]) => false, []);
}

export function StreamProvider({ children }: { children: ReactNode }) {
  return (
    <ClinicContext.Provider value={{ ready: false, channelId: null, memberIds: [] }}>
      {children}
    </ClinicContext.Provider>
  );
}
