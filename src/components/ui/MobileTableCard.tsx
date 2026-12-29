"use client";

import { getClientDeviceType } from "@/utils/device-detection-client";

interface TableColumn {
  key: string;
  label: string;
  render?: (value: any, row: any) => React.ReactNode;
}

interface MobileTableCardProps {
  columns: TableColumn[];
  data: any[];
  className?: string;
}

export function MobileTableCard({ columns, data, className = "" }: MobileTableCardProps) {
  const { isMobile } = getClientDeviceType();

  if (isMobile) {
    // Renderizar como Cards no Mobile
    return (
      <div className={`mobile-table-cards ${className}`}>
        {data.map((row, index) => (
          <div key={index} className="mobile-table-card">
            {columns.map((column) => {
              const value = row[column.key];
              return (
                <div key={column.key} className="mobile-table-card-row">
                  <span className="mobile-table-card-label">{column.label}:</span>
                  <span className="mobile-table-card-value">
                    {column.render ? column.render(value, row) : value}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );
  }

  // Renderizar como Tabela no Desktop
  return (
    <div className={`table-responsive ${className}`}>
      <table className="table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key}>{column.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row, index) => (
            <tr key={index}>
              {columns.map((column) => {
                const value = row[column.key];
                return (
                  <td key={column.key}>
                    {column.render ? column.render(value, row) : value}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

