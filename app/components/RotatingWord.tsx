"use client";

import { useState, useEffect } from "react";

const WORDS = ["tiempo", "dinero", "clientes"];

export default function RotatingWord() {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const interval = setInterval(() => {
      // fade out
      setVisible(false);
      // swap word + fade in after transition completes
      setTimeout(() => {
        setIdx((i) => (i + 1) % WORDS.length);
        setVisible(true);
      }, 380);
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  return (
    <span
      className="f-serif italic acc"
      style={{
        display: "inline-block",
        minWidth: "8ch",
        transition: "opacity 0.38s ease, transform 0.38s ease",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(-8px)",
      }}
    >
      {WORDS[idx]}
    </span>
  );
}
