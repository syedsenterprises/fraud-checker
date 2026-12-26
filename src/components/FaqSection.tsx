import { CORE_FAQS, type FaqItem } from "@/lib/seo";

interface FaqSectionProps {
  id?: string;
  heading?: string;
  items?: FaqItem[];
}

export function FaqSection({
  id = "faq-heading",
  heading = "Frequently asked questions",
  items = CORE_FAQS,
}: FaqSectionProps) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <h2 id={id} className="text-lg font-bold text-zinc-100">
        {heading}
      </h2>
      <div className="space-y-3">
        {items.map((item) => (
          <article
            key={item.question}
            className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:p-5"
          >
            <h3 className="font-semibold text-zinc-100">{item.question}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">{item.answer}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
