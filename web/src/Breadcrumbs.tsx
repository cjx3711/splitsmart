/**
 * Links to the current page's ancestors. The page heading names the current page.
 *
 * Shared by both shells. It renders relative paths through react-router's
 * `Link`, so the same trail resolves under the `/app` basename and the
 * `/guest` one without either side knowing about the other. Do not put an
 * absolute `/app/...` or `/guest/...` path in here; that is a document load
 * dressed up as a route.
 *
 */
import { Link } from "react-router-dom";

export interface Crumb {
  label: string;
  /** Omit on the last crumb: you are already there. */
  to?: string;
}

export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  const ancestors = trail.slice(0, -1);
  if (ancestors.length === 0) return null;

  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <ol>
        {ancestors.map((crumb, i) => (
          <li key={`${crumb.label}-${i}`}>
            {crumb.to ? (
              <Link to={crumb.to}>
                {ancestors.length === 1 && <span aria-hidden="true">←</span>}
                {crumb.label}
              </Link>
            ) : crumb.label}
          </li>
        ))}
      </ol>
    </nav>
  );
}
