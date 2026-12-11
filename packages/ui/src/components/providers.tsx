"use client";
import { useState, useRef, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  MotionConfig,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react";

export function Providers({ children }: { children: ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </QueryClientProvider>
  );
}
export function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  // Server-rendered content is visible even with scripts disabled; transform-only entrance.
  return (
    <motion.div
      data-enter
      className={className}
      initial={reduced ? false : { y: 12 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.55, ease: [0.2, 0.7, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

/** Type-led word-highlight moment; whole words preserve Arabic joining and readable fallback. */
export function WordHighlight({ text }: { text: string }) {
  const target = useRef<HTMLParagraphElement>(null);
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start 85%", "end 45%"],
  });
  const reduced = useReducedMotion();
  const words = text.split(" ");
  return (
    <p ref={target} className="max-w-lg text-lg leading-relaxed">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((word, index) => (
          <HighlightWord
            key={index}
            progress={scrollYProgress}
            index={index}
            count={words.length}
            reduced={!!reduced}
          >
            {word}{" "}
          </HighlightWord>
        ))}
      </span>
    </p>
  );
}
function HighlightWord({
  progress,
  index,
  count,
  reduced,
  children,
}: {
  progress: MotionValue<number>;
  index: number;
  count: number;
  reduced: boolean;
  children: ReactNode;
}) {
  const opacity = useTransform(
    progress,
    [index / count, (index + 1) / count],
    [0.8, 1],
  );
  return (
    <motion.span style={{ opacity: reduced ? 1 : opacity }}>
      {children}
    </motion.span>
  );
}
