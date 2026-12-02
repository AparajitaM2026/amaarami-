import ReactMarkdown from "react-markdown";

const heading = "font-display font-semibold text-ink";

/** Markdown for a legal document, styled with the design tokens. */
export function LegalMarkdown({ children }) {
  return (
    <div className="text-[15px] leading-relaxed text-ink-muted">
      <ReactMarkdown
        components={{
          h1: ({ children: text }) => <h2 className={`mt-8 text-d4 ${heading}`}>{text}</h2>,
          h2: ({ children: text }) => <h3 className={`mt-7 text-[20px] ${heading}`}>{text}</h3>,
          h3: ({ children: text }) => <h4 className={`mt-6 text-[17px] ${heading}`}>{text}</h4>,
          p: ({ children: text }) => <p className="mt-3">{text}</p>,
          ul: ({ children: items }) => <ul className="mt-3 list-disc space-y-1.5 ps-5">{items}</ul>,
          ol: ({ children: items }) => <ol className="mt-3 list-decimal space-y-1.5 ps-5">{items}</ol>,
          li: ({ children: item }) => <li>{item}</li>,
          strong: ({ children: text }) => <strong className="font-semibold text-ink">{text}</strong>,
          a: ({ href, children: text }) => (
            <a href={href} className="text-brand underline underline-offset-2" rel="noreferrer">
              {text}
            </a>
          ),
          hr: () => <hr className="mt-6 border-t border-line" />,
          blockquote: ({ children: quote }) => (
            <blockquote className="mt-4 border-s-2 border-line ps-4">{quote}</blockquote>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

export default LegalMarkdown;