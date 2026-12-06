import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "./site-shell";
import styles from "./workspace-page.module.css";

type WorkspacePageProps = {
  title: string;
  description: string;
  stats?: { label: string; value: ReactNode }[];
  action?: ReactNode;
  sections?: { id: string; label: string }[];
  children: ReactNode;
};

export function WorkspacePage({ title, description, stats, action, sections, children }: WorkspacePageProps) {
  return (
    <div className={styles.page + " workspace-input-focus"}>
      <a href="#main" className="skip-link">Skip to content</a>
      <SiteHeader isLanding={false} />

      <main id="main" className={styles.content}>
        <header className={styles.header}>
          <div className={styles.intro}>
            <div>
              <h1>{title}</h1>
              <p>{description}</p>
            </div>
            {action}
          </div>
          {stats && (
            <dl className={styles.stats}>
              {stats.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </header>
        {sections && (
          <nav className={styles.sections} aria-label={title + " sections"}>
            {sections.map(({ id, label }) => (
              <a key={id} href={"#" + id} className="button button-outline">{label}</a>
            ))}
          </nav>
        )}
        <div className={styles.body}>{children}</div>
      </main>

      <SiteFooter isLanding={false} />
    </div>
  );
}
