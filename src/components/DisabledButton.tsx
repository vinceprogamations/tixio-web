"use client";

interface DisabledButtonProps {
  children: React.ReactNode;
  disabled: boolean;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  title?: string;
}

export function DisabledButton({ 
  children, 
  disabled, 
  onClick, 
  className = "", 
  style = {},
  title
}: DisabledButtonProps) {
  const baseStyle: React.CSSProperties = {
    transition: "all 0.2s ease",
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.6 : 1,
    ...style
  };

  const buttonStyle = disabled 
    ? {
        ...baseStyle,
        backgroundColor: "#CCCCCC",
        borderColor: "#CCCCCC",
        color: "#666666"
      }
    : baseStyle;

  return (
    <button
      className={`btn ${className}`}
      style={buttonStyle}
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      title={title || (disabled ? "Indisponível" : "")}
    >
      {children}
    </button>
  );
}
