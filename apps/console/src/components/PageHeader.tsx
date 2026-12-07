import type { ReactNode } from 'react';

export function PageHeader({ title, description, right }: { title: string; description?: ReactNode; right?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-title font-extrabold tablet:text-title-md desktop:text-title-lg">{title}</h1>
        {description ? <p className="mt-1 text-body text-sub tablet:text-body-lg">{description}</p> : null}
      </div>
      {right}
    </header>
  );
}
