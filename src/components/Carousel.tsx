"use client";

import { useState, useEffect } from "react";
import styles from "./Carousel.module.css";

interface CarouselSlide {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  ctaLink: string;
}

interface CarouselProps {
  data: CarouselSlide[];
  autoPlay?: boolean;
  interval?: number;
}

export function Carousel({ data, autoPlay = true, interval = 5000 }: CarouselProps) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [imagesLoaded, setImagesLoaded] = useState<Set<number>>(new Set());

  // Pré-carregar imagens para garantir alta qualidade
  useEffect(() => {
    if (typeof window === 'undefined') return;
    
    const preloadImages = () => {
      data.forEach((slide, index) => {
        const img = new Image();
        img.src = slide.imageUrl;
        img.onload = () => {
          setImagesLoaded(prev => new Set([...prev, index]));
        };
        img.onerror = () => {
          // Se falhar, ainda marca como carregado para não ficar preso no loading
          setImagesLoaded(prev => new Set([...prev, index]));
        };
      });
    };
    preloadImages();
  }, [data]);

  useEffect(() => {
    if (!autoPlay || data.length <= 1) return;

    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % data.length);
    }, interval);

    return () => clearInterval(timer);
  }, [autoPlay, interval, data.length]);

  const goToSlide = (index: number) => {
    if (isTransitioning || index === currentSlide) return;
    
    setIsTransitioning(true);
    setCurrentSlide(index);
    
    setTimeout(() => {
      setIsTransitioning(false);
    }, 300);
  };

  const goToPrevious = () => {
    const newIndex = currentSlide === 0 ? data.length - 1 : currentSlide - 1;
    goToSlide(newIndex);
  };

  const goToNext = () => {
    const newIndex = (currentSlide + 1) % data.length;
    goToSlide(newIndex);
  };

  if (!data || data.length === 0) {
    return (
      <div className={styles.carouselContainer}>
        <div className={styles.placeholderSlide}>
          <div className={styles.placeholderContent}>
            <h1 className={styles.heroTitle}>Descubra seu próximo evento inesquecível</h1>
            <p className={styles.heroDescription}>
              Busque por shows, esportes, conferências e mais perto de você.
            </p>
            <button className={styles.heroCTA}>
              Explorar Eventos
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.carouselContainer}>
      {/* Slides */}
      <div className={styles.slidesContainer}>
        {data.map((slide, index) => (
          <div
            key={slide.id}
            className={`${styles.slide} ${index === currentSlide ? styles.active : ''}`}
            style={{
              transform: `translateX(${(index - currentSlide) * 100}%)`
            }}
          >
            {/* Imagem de alta qualidade com otimização */}
            <div 
              className={styles.slideImage}
              style={{
                backgroundImage: `url(${slide.imageUrl})`,
                opacity: imagesLoaded.has(index) ? 1 : 0,
                transition: 'opacity 0.5s ease-in-out'
              }}
            />
            
            {/* Placeholder enquanto carrega */}
            {!imagesLoaded.has(index) && (
              <div className={styles.imagePlaceholder}>
                <div className="spinner-border text-light" role="status">
                  <span className="visually-hidden">Carregando...</span>
                </div>
              </div>
            )}

            {/* Overlay */}
            <div className={styles.overlay}></div>
            
            {/* Content */}
            <div className={styles.slideContent}>
              <div className={styles.contentWrapper}>
                <h1 className={styles.heroTitle}>{slide.title}</h1>
                <p className={styles.heroDescription}>{slide.description}</p>
                <button 
                  className={styles.heroCTA}
                  onClick={() => window.location.href = slide.ctaLink}
                >
                  {slide.ctaText}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Navigation Arrows - Removidos no mobile (usuários sabem deslizar) */}
      {data.length > 1 && typeof window !== 'undefined' && window.innerWidth > 768 && (
        <>
          <button 
            className={`${styles.navButton} ${styles.navButtonLeft}`}
            onClick={goToPrevious}
            aria-label="Slide anterior"
          >
            <i className="fas fa-chevron-left"></i>
          </button>
          
          <button 
            className={`${styles.navButton} ${styles.navButtonRight}`}
            onClick={goToNext}
            aria-label="Próximo slide"
          >
            <i className="fas fa-chevron-right"></i>
          </button>
        </>
      )}

      {/* Dots Indicator */}
      {data.length > 1 && (
        <div className={styles.dotsContainer}>
          {data.map((_, index) => (
            <button
              key={index}
              className={`${styles.dot} ${index === currentSlide ? styles.activeDot : ''}`}
              onClick={() => goToSlide(index)}
              aria-label={`Ir para slide ${index + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
