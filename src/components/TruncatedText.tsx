"use client";

import React, { useState, useRef, useEffect } from "react";

interface TruncatedTextProps {
  text: string;
  maxLength?: number;
  className?: string;
  showTooltip?: boolean;
  tooltipPosition?: "top" | "bottom" | "left" | "right";
  children?: React.ReactNode;
}

export function TruncatedText({ 
  text, 
  maxLength = 50, 
  className = "", 
  showTooltip = true,
  tooltipPosition = "top",
  children 
}: TruncatedTextProps) {
  const [isTruncated, setIsTruncated] = useState(false);
  const [showFullText, setShowFullText] = useState(false);
  const textRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (textRef.current) {
      const element = textRef.current;
      setIsTruncated(element.scrollWidth > element.clientWidth || text.length > maxLength);
    }
  }, [text, maxLength]);

  const displayText = showFullText ? text : (text.length > maxLength ? text.substring(0, maxLength) + "..." : text);

  const handleMouseEnter = () => {
    if (isTruncated && showTooltip) {
      setShowFullText(true);
    }
  };

  const handleMouseLeave = () => {
    setShowFullText(false);
  };

  const getTooltipClass = () => {
    const baseClass = "position-absolute bg-dark text-white p-2 rounded shadow-lg";
    switch (tooltipPosition) {
      case "top":
        return `${baseClass} bottom-100 mb-2`;
      case "bottom":
        return `${baseClass} top-100 mt-2`;
      case "left":
        return `${baseClass} end-100 me-2`;
      case "right":
        return `${baseClass} start-100 ms-2`;
      default:
        return `${baseClass} bottom-100 mb-2`;
    }
  };

  if (children) {
    return (
      <span
        ref={textRef}
        className={`${className} ${isTruncated ? 'cursor-help' : ''}`}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{ position: 'relative' }}
      >
        {children}
        {isTruncated && showTooltip && showFullText && (
          <span className={getTooltipClass()} style={{ 
            zIndex: 1000, 
            maxWidth: '300px', 
            wordWrap: 'break-word',
            fontSize: '0.875rem',
            lineHeight: '1.4',
            display: 'inline-block'
          }}>
            {text}
            <span className={`position-absolute ${tooltipPosition === 'top' ? 'top-100 start-50' : tooltipPosition === 'bottom' ? 'bottom-100 start-50' : tooltipPosition === 'left' ? 'start-100 top-50' : 'end-100 top-50'}`} style={{
              transform: tooltipPosition === 'top' || tooltipPosition === 'bottom' ? 'translateX(-50%)' : 'translateY(-50%)',
              border: '5px solid transparent',
              borderTopColor: tooltipPosition === 'top' ? 'transparent' : tooltipPosition === 'bottom' ? 'var(--text-primary)' : 'transparent',
              borderBottomColor: tooltipPosition === 'top' ? 'var(--text-primary)' : tooltipPosition === 'bottom' ? 'transparent' : 'transparent',
              borderLeftColor: tooltipPosition === 'left' ? 'var(--text-primary)' : tooltipPosition === 'right' ? 'transparent' : 'transparent',
              borderRightColor: tooltipPosition === 'left' ? 'transparent' : tooltipPosition === 'right' ? 'var(--text-primary)' : 'transparent'
            }}></span>
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      ref={textRef}
      className={`${className} ${isTruncated ? 'cursor-help' : ''}`}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{ position: 'relative' }}
    >
      {displayText}
      {isTruncated && showTooltip && showFullText && (
        <span className={getTooltipClass()} style={{ 
          zIndex: 1000, 
          maxWidth: '300px', 
          wordWrap: 'break-word',
          fontSize: '0.875rem',
          lineHeight: '1.4',
          display: 'inline-block'
        }}>
          {text}
          <span className={`position-absolute ${tooltipPosition === 'top' ? 'top-100 start-50' : tooltipPosition === 'bottom' ? 'bottom-100 start-50' : tooltipPosition === 'left' ? 'start-100 top-50' : 'end-100 top-50'}`} style={{
            transform: tooltipPosition === 'top' || tooltipPosition === 'bottom' ? 'translateX(-50%)' : 'translateY(-50%)',
            border: '5px solid transparent',
            borderTopColor: tooltipPosition === 'top' ? 'transparent' : tooltipPosition === 'bottom' ? 'var(--text-primary)' : 'transparent',
            borderBottomColor: tooltipPosition === 'top' ? 'var(--text-primary)' : tooltipPosition === 'bottom' ? 'transparent' : 'transparent',
            borderLeftColor: tooltipPosition === 'left' ? 'var(--text-primary)' : tooltipPosition === 'right' ? 'transparent' : 'transparent',
            borderRightColor: tooltipPosition === 'left' ? 'transparent' : tooltipPosition === 'right' ? 'var(--text-primary)' : 'transparent'
          }}></span>
        </span>
      )}
    </span>
  );
}

// Componente específico para tabelas
export function TruncatedTableCell({ 
  text, 
  maxLength = 30, 
  className = "" 
}: Omit<TruncatedTextProps, 'children'>) {
  return (
    <TruncatedText 
      text={text} 
      maxLength={maxLength} 
      className={`text-truncate ${className}`}
      tooltipPosition="top"
    />
  );
}

// Componente específico para cards
export function TruncatedCardText({ 
  text, 
  maxLength = 100, 
  className = "" 
}: Omit<TruncatedTextProps, 'children'>) {
  return (
    <TruncatedText 
      text={text} 
      maxLength={maxLength} 
      className={`${className}`}
      tooltipPosition="top"
    />
  );
}
