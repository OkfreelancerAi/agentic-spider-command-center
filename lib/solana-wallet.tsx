"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

type SolanaProvider = {
  publicKey?: { toString(): string };
  connect: (opts?: { onlyIfTrusted?: boolean }) => Promise<{ publicKey?: { toString(): string } }>;
  disconnect?: () => Promise<void>;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  off?: (event: string, cb: (...args: unknown[]) => void) => void;
};

type SolanaContextValue = {
  address: string | null;
  connecting: boolean;
  available: boolean;
  connect: () => Promise<string>;
  disconnect: () => Promise<void>;
};

const SolanaContext = createContext<SolanaContextValue | null>(null);

function readProvider(): SolanaProvider | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    solana?: SolanaProvider;
    phantom?: { solana?: SolanaProvider };
  };
  return w.phantom?.solana || w.solana || null;
}

export function SolanaWalletProvider({ children }: { children: React.ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const provider = readProvider();
    setAvailable(Boolean(provider));
    const key = provider?.publicKey?.toString();
    if (key) setAddress(key);

    const onChange = (...args: unknown[]) => {
      const next = args[0] as { toString?: () => string } | null;
      setAddress(next?.toString?.() || null);
    };
    provider?.on?.("accountChanged", onChange);
    provider?.on?.("disconnect", () => setAddress(null));
    return () => {
      provider?.off?.("accountChanged", onChange);
    };
  }, []);

  const connect = useCallback(async () => {
    const provider = readProvider();
    if (!provider) {
      throw new Error("No Solana wallet found. Install Phantom or another wallet adapter.");
    }
    setConnecting(true);
    try {
      const res = await provider.connect();
      const next = res.publicKey?.toString() || provider.publicKey?.toString();
      if (!next) throw new Error("Solana wallet did not return an account");
      setAddress(next);
      setAvailable(true);
      return next;
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    const provider = readProvider();
    await provider?.disconnect?.();
    setAddress(null);
  }, []);

  const value = useMemo(
    () => ({ address, connecting, available, connect, disconnect }),
    [address, connecting, available, connect, disconnect]
  );

  return <SolanaContext.Provider value={value}>{children}</SolanaContext.Provider>;
}

export function useSolanaWallet() {
  const ctx = useContext(SolanaContext);
  if (!ctx) throw new Error("useSolanaWallet must be used inside SolanaWalletProvider");
  return ctx;
}
