import Link from "next/link";
import { Icon } from "./Icon";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="btn btn-link tx-back">
      <Icon name="arrow-left" size={16} />
      {children}
    </Link>
  );
}
