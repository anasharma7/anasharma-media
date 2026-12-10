import Link from 'next/link';
import WorldHUD from '@/components/world/WorldHUD';
import CreativeLab from '@/components/studio/CreativeLab';
import VisualGallery from '@/components/studio/VisualGallery';

export const metadata = {
  title: 'Mixmedia Studio — The Visual World',
  description: 'Visual-only generative art, graphics and live canvas experiments by Ana Sharma.',
};

// The visual world: art and graphics only. No body text on purpose.
// Headings exist for screen readers and search, but are visually hidden.
export default function StudioPage() {
  return (
    <>
      <WorldHUD />

      <main className="studio-visual">
        <h1 className="sr-only">Mixmedia Studio</h1>

        <section aria-label="Generative gallery">
          <VisualGallery />
        </section>

        <section aria-label="Interactive canvas lab" className="studio-visual-lab">
          <CreativeLab />
        </section>

        <Link href="/" className="studio-visual-back" aria-label="Return to world selection">
          ←
        </Link>
      </main>
    </>
  );
}
