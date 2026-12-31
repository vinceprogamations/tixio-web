"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/Icon";
import { readAccessibility } from "@/utils/accessibilityOptions";
import styles from "./Carousel.module.css";

export interface CarouselSlide {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
}

export function Carousel({ data, interval = 7000 }: { data: CarouselSlide[]; interval?: number }) {
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);

  // Quem pediu menos movimento, no sistema ou no menu de acessibilidade, troca os slides na mão
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || readAccessibility().reduceMotion) setPlaying(false);
  }, []);

  useEffect(() => {
    if (!playing || hovered || data.length < 2) return;
    const timer = setInterval(() => setCurrent((i) => (i + 1) % data.length), interval);
    return () => clearInterval(timer);
  }, [playing, hovered, interval, data.length]);

  return (
    <section
      className={styles.carousel}
      aria-roledescription="carrossel"
      aria-label="Destaques"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={() => setHovered(false)}
    >
      {data.map((slide, index) => {
        const active = index === current;
        const Title = index === 0 ? "h1" : "h2";
        return (
          <div key={slide.id} className={styles.slide} data-active={active || undefined} inert={!active}>
            <Image src={slide.imageUrl} alt="" fill sizes="100vw" priority={index === 0} className={styles.image} />
            <div className={styles.overlay} />
            <div className={`container ${styles.content}`}>
              <Title className={styles.title}>{slide.title}</Title>
              <p className={styles.description}>{slide.description}</p>
              <Link href={slide.ctaLink} className="btn btn-brand btn-lg">{slide.ctaText}</Link>
            </div>
          </div>
        );
      })}

      {data.length > 1 && (
        <>
          <button type="button" className={`${styles.arrow} ${styles.previous}`} onClick={() => setCurrent((i) => (i - 1 + data.length) % data.length)} aria-label="Destaque anterior">
            <Icon name="chevron-left" size={24} />
          </button>
          <button type="button" className={`${styles.arrow} ${styles.next}`} onClick={() => setCurrent((i) => (i + 1) % data.length)} aria-label="Próximo destaque">
            <Icon name="chevron-right" size={24} />
          </button>
        </>
      )}

      {data.length > 1 && (
        <div className={styles.controls}>
          <button type="button" onClick={() => setPlaying((p) => !p)} aria-label={playing ? "Pausar destaques" : "Passar destaques sozinho"}>
            <Icon name={playing ? "pause" : "play"} size={16} />
          </button>
          {data.map((slide, index) => (
            <button
              key={slide.id}
              type="button"
              className={styles.dot}
              onClick={() => setCurrent(index)}
              aria-label={`Destaque ${index + 1}: ${slide.title}`}
              aria-current={index === current || undefined}
            />
          ))}
        </div>
      )}
    </section>
  );
}
