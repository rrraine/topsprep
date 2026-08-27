export interface ButtonProps {
  label: string;
}

export function Button({ label }: ButtonProps): React.JSX.Element {
  return (
    <button className="rounded bg-brand-500 px-4 py-2 text-white hover:bg-brand-900">
      {label}
    </button>
  );
}
