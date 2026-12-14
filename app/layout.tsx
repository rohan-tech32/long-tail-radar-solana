import type { Metadata } from 'next';
import './globals.css';

const favicon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect x='2' y='2' width='96' height='96' rx='22' fill='%230b2e2a'/%3E%3Ccircle cx='50' cy='50' r='34' fill='none' stroke='%2337e0a0' stroke-width='5'/%3E%3Ccircle cx='50' cy='50' r='18' fill='none' stroke='%2337e0a0' stroke-width='4' opacity='.7'/%3E%3Cpath d='M50 50 L78 26' stroke='%2337e0a0' stroke-width='6' stroke-linecap='round'/%3E%3Ccircle cx='68' cy='64' r='7' fill='%23f2540a'/%3E%3Ccircle cx='50' cy='50' r='5' fill='%23ffffff'/%3E%3C/svg%3E";

export const metadata: Metadata = {
  title: 'Long Tail Radar. Which Solana long tail tokens survive?',
  description: 'Survival and risk scores for Solana long tail tokens outside the top 100. Narrative rotation, winners and losers, and a read only wallet exposure check. Powered by the CoinGecko API and Solana RPC. Live or snapshot, always labelled.',
  icons: { icon: favicon },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
