
import type { ReactNode } from "react";

interface PanelProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
}

export default function Panel({
  title,
  subtitle,
  children,
  action,
}: PanelProps) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h3>{title}</h3>
          {subtitle && <p>{subtitle}</p>}
        </div>

        {action && (
          <div className="panel-action">
            {action}
          </div>
        )}
      </div>

      <div className="panel-body">
        {children}
      </div>
    </section>
  );
}
