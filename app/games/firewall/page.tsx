import Link from 'next/link';
import Ticker from '@/components/Ticker';
import Masthead from '@/components/Masthead';
import Footer from '@/components/Footer';
import Firewall from '@/components/games/Firewall';

export const metadata = {
  title: 'Firewall — doomscroll.txt',
  description: 'Block the intrusions, let the real traffic through. Thirty seconds.',
};

export default function FirewallPage() {
  return (
    <>
      <Ticker />
      <Masthead />
      <main className="river">
        <div className="section-eyebrow" style={{ marginTop: '48px' }}>
          Games
        </div>
        <h1 className="feature-headline" style={{ fontSize: 'clamp(26px, 4vw, 40px)' }}>
          Firewall
        </h1>
        <p className="feature-dek" style={{ marginBottom: '32px' }}>
          Block the intrusions, let the real traffic through. Thirty seconds.
        </p>
        <Firewall />
        <Link href="/games" className="back-link">
          ← more games
        </Link>
      </main>
      <Footer />
    </>
  );
}
