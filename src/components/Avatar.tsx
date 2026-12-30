import { Icon } from "./Icon";

interface AvatarProps {
  src?: string | null;
  name?: string | null;
  size?: number;
  /** Empresa usa quadrado, pessoa usa círculo. */
  shape?: "square" | "circle";
}

function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (words[0][0] + last).toUpperCase();
}

/** Logo ou foto. Sem imagem, mostra as iniciais em vez de um ícone genérico. */
export function Avatar({ src, name, size = 80, shape = "square" }: AvatarProps) {
  const text = initials(name ?? "");
  return (
    <span
      className="tx-avatar"
      style={{ width: size, height: size, fontSize: size * 0.34, borderRadius: shape === "circle" ? "50%" : size >= 64 ? 16 : 8 }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={name ? `Imagem de ${name}` : ""} width={size} height={size} />
      ) : (
        text || <Icon name={shape === "circle" ? "user" : "building-2"} size={size * 0.4} />
      )}
    </span>
  );
}
