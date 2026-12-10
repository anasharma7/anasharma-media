import Link from 'next/link';
import WorldHUD from '@/components/world/WorldHUD';
import CreativeLab from '@/components/studio/CreativeLab';
import VisualGallery from '@/components/studio/VisualGallery';

export const metadata = {
  title: 'Mixmedia Studio — The Visual World',
  description: 'Dusk Atlas: a visual-only series of surrealist generative paintings and live canvas pieces by Ana Sharma.',
};

// The visual world: art and graphics only, no body text on purpose.
// Series: "Dusk Atlas", surreal horizons in one palette (components/studio/dusk.ts).
export default function StudioPage() {
  return (
    <div className="studio-dusk">
      <WorldHUD />
      <main className="studio-visual">
        <h1 className="sr-only">Mixmedia Studio: Dusk Atlas</h1>
        <VisualGallery />
        <section aria-label="Interactive canvas" className="studio-visual-lab">
          <CreativeLab />
        </section>
        <Link href="/" className="studio-visual-back" aria-label="Return to world selection">
          ←
        </Link>
      </main>
    </div>
  );
}
