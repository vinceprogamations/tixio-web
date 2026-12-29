"use client";

import { ReactNode } from "react";
import styles from "./AdaptiveTable.module.css";

interface AdaptiveTableProps {
  children: ReactNode;
  headers?: string[];
  className?: string;
}

/**
 * Componente de tabela adaptativa
 * 
 * Desktop: Mostra tabela tradicional
 * Mobile: Transforma em cards
 */
export function AdaptiveTable({ children, headers, className = "" }: AdaptiveTableProps) {
  return (
    <>
      {/* Desktop: Tabela tradicional */}
      <div className={`${styles.desktopTable} ${className}`}>
        <table className="table table-hover">
          {headers && (
            <thead>
              <tr>
                {headers.map((header, index) => (
                  <th key={index}>{header}</th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>{children}</tbody>
        </table>
      </div>

      {/* Mobile: Cards */}
      <div className={`${styles.mobileCards} ${className}`}>
        {children}
      </div>
    </>
  );
}

/**
 * Componente de linha adaptativa
 * 
 * Desktop: <tr>
 * Mobile: <div> com card
 */
interface AdaptiveTableRowProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
}

export function AdaptiveTableRow({ children, className = "", onClick }: AdaptiveTableRowProps) {
  return (
    <>
      {/* Desktop: <tr> */}
      <tr className={`${styles.desktopRow} ${className}`} onClick={onClick}>
        {children}
      </tr>

      {/* Mobile: Card */}
      <div className={`${styles.mobileCard} ${className}`} onClick={onClick}>
        {children}
      </div>
    </>
  );
}

/**
 * Componente de célula adaptativa
 * 
 * Desktop: <td>
 * Mobile: <div> dentro do card
 */
interface AdaptiveTableCellProps {
  children: ReactNode;
  className?: string;
  label?: string; // Label para mobile (ex: "Data:", "Status:")
  align?: "left" | "right" | "center";
}

export function AdaptiveTableCell({ 
  children, 
  className = "", 
  label,
  align = "left" 
}: AdaptiveTableCellProps) {
  return (
    <>
      {/* Desktop: <td> */}
      <td className={`${styles.desktopCell} ${className}`} style={{ textAlign: align }}>
        {children}
      </td>

      {/* Mobile: <div> com label */}
      <div className={`${styles.mobileCell} ${className}`} style={{ textAlign: align }}>
        {label && <span className={styles.mobileLabel}>{label}</span>}
        <span className={styles.mobileValue}>{children}</span>
      </div>
    </>
  );
}
