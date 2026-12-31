import { Icon } from "@/components/Icon";
import styles from "./StarInput.module.css";

/** Nota de 1 a 5. São botões de opção nativos: as setas do teclado funcionam e o leitor de tela lê a nota. */
export function StarInput({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return (
    <fieldset>
      <legend className="form-label fw-semibold fs-6">{label}</legend>
      <div className="d-flex align-items-center flex-wrap gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <label key={star} className={styles.star}>
            <input type="radio" name="estrelas" className="visually-hidden" checked={value === star} onChange={() => onChange(star)} aria-label={`${star} de 5 estrelas`} />
            <Icon name="star" size={28} filled={star <= value} style={{ color: "var(--brand)" }} />
          </label>
        ))}
        <span className="fw-semibold text-muted ms-2" aria-hidden="true">{value > 0 ? `${value} de 5 estrelas` : "Escolha uma nota"}</span>
      </div>
    </fieldset>
  );
}
