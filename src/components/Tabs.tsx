"use client";

import { useId, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";
import styles from "./Tabs.module.css";

export interface TabItem {
  id: string;
  label: string;
  icon: IconName;
  content: React.ReactNode;
}

/**
 * Abas com setas do teclado, Home e End. A seleção só muda com Enter, espaço
 * ou clique, porque cada painel carrega gráficos. O painel fechado não é
 * montado: gráfico desenhado dentro de área oculta sai com largura zero.
 */
export function Tabs({ items, label }: { items: TabItem[]; label: string }) {
  const baseId = useId();
  const [selected, setSelected] = useState(items[0].id);
  const buttons = useRef<Record<string, HTMLButtonElement | null>>({});

  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const last = items.length - 1;
    const target = {
      ArrowRight: index === last ? 0 : index + 1,
      ArrowLeft: index === 0 ? last : index - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    buttons.current[items[target].id]?.focus();
  };

  const select = (id: string) => {
    setSelected(id);
    buttons.current[id]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  return (
    <>
      <div role="tablist" aria-label={label} className={styles.list}>
        {items.map((item, index) => (
          <button
            key={item.id}
            ref={(node) => { buttons.current[item.id] = node; }}
            type="button"
            role="tab"
            id={`${baseId}-${item.id}`}
            aria-selected={item.id === selected}
            tabIndex={item.id === selected ? 0 : -1}
            className={styles.tab}
            onClick={() => select(item.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <Icon name={item.icon} size={18} />
            {item.label}
          </button>
        ))}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          aria-labelledby={`${baseId}-${item.id}`}
          hidden={item.id !== selected}
        >
          {item.id === selected && item.content}
        </div>
      ))}
    </>
  );
}
