"use client";

export function EstablishmentSwitcher({
  current,
  options,
  action,
  className,
}: {
  current: string;
  options: { id: string; name: string }[];
  action: (fd: FormData) => Promise<void>;
  className?: string;
}) {
  return (
    <form action={action}>
      <label className="visually-hidden" htmlFor="etab-switch">
        Établissement
      </label>
      <select
        id="etab-switch"
        name="establishmentId"
        defaultValue={current}
        className={className}
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </form>
  );
}
