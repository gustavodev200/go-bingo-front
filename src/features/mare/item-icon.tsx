import { MARE_ITEMS } from '@/contracts';
import { useMareStore } from './store';

/** Picture of an item, sized by the text around it. */
export function ItemIcon({ id }: { id: string }) {
  const src = useMareStore((s) => s.pictures[id]);
  if (!src) return <span aria-hidden>{MARE_ITEMS[id].icon}</span>;
  // A data URL made in this same page: the image optimizer has nothing to do here.
  // eslint-disable-next-line @next/next/no-img-element
  return <img aria-hidden alt="" src={src} draggable={false} className="inline-block size-[1.3em] align-[-0.25em] drop-shadow-[0_1px_1px_rgb(0_0_0/0.5)]" />;
}
