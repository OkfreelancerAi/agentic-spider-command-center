"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, createConfig, http } from "wagmi";
import { base } from "wagmi/chains";
import { injected, coinbaseWallet } from "wagmi/connectors";
import { useState } from "react";
import { SolanaWalletProvider } from "@/lib/solana-wallet";

const config = createConfig({
  chains: [base],
  connectors: [injected(), coinbaseWallet({ appName: "Agentic Spider Command Center" })],
  transports: {
    [base.id]: http("https://mainnet.base.org"),
  },
});

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <SolanaWalletProvider>{children}</SolanaWalletProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
