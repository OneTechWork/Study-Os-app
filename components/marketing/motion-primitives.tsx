"use client";

import * as React from "react";
import { motion, useReducedMotion, type HTMLMotionProps } from "framer-motion";

export const STUDYOS_EASE = [0.22, 1, 0.36, 1] as const;

interface BlurRevealProps extends HTMLMotionProps<"div"> {
  delay?: number;
  yOffset?: number;
  children: React.ReactNode;
}

export function BlurReveal({
  delay = 0,
  yOffset = 20,
  className = "",
  children,
  ...props
}: BlurRevealProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      initial={
        reduced
          ? { opacity: 0 }
          : { opacity: 0, y: yOffset, filter: "blur(8px)" }
      }
      whileInView={
        reduced
          ? { opacity: 1 }
          : { opacity: 1, y: 0, filter: "blur(0px)" }
      }
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.65, delay, ease: STUDYOS_EASE }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}