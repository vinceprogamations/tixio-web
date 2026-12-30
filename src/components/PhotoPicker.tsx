import { Avatar } from "@/components/Avatar";
import { Icon } from "@/components/Icon";
import styles from "./PhotoPicker.module.css";

interface PhotoPickerProps {
  src?: string;
  name?: string;
  /** Texto que aparece sobre a imagem, por exemplo "Trocar logo". */
  label: string;
  uploading: boolean;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  size?: number;
  shape?: "square" | "circle";
}

/** A própria imagem é o botão de troca. No toque, a câmera no canto indica que dá para mudar. */
export function PhotoPicker({ src, name, label, uploading, onChange, size = 120, shape = "square" }: PhotoPickerProps) {
  return (
    <label className={`${styles.picker} ${shape === "circle" ? styles.circle : ""}`} style={{ width: size, height: size }} title={label} aria-busy={uploading}>
      <Avatar src={src} name={name} size={size} shape={shape} />
      <input type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" aria-label={label} onChange={onChange} disabled={uploading} />
      <span className={`${styles.overlay} ${uploading ? styles.busy : ""}`} aria-hidden="true">
        {uploading ? <span className="spinner-border spinner-border-sm" /> : <Icon name="camera" size={size > 80 ? 24 : 18} />}
        {size > 80 && <span>{uploading ? "Enviando..." : label}</span>}
      </span>
      <span className={styles.badge} aria-hidden="true"><Icon name="camera" size={14} /></span>
    </label>
  );
}
