import type { QuestionImage } from '@/lib/content/images';

/**
 * The pictures that belong to a question, under its text. Each keeps its real
 * width and height (no layout jump while loading) and shrinks to fit narrow
 * screens. Served by /api/question-images, which checks who may see it.
 */
export function QuestionImages({ images, className = '' }: { images: QuestionImage[]; className?: string }) {
  if (images.length === 0) return null;
  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {images.map((image) => (
        // Plain <img>: the files are private and served by our own route, so next/image's optimiser does not apply.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={image.id}
          src={image.url}
          alt={image.alt}
          width={image.width ?? undefined}
          height={image.height ?? undefined}
          decoding="async"
          className="h-auto max-w-full self-start rounded-field border-2 border-ink bg-white"
        />
      ))}
    </div>
  );
}
