import { Button } from '@topsprep/ui';
import { SCAFFOLD_PLACEHOLDER_EXAMPLE } from '@topsprep/types';

export default function Home(): React.JSX.Element {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8">
      <p>{SCAFFOLD_PLACEHOLDER_EXAMPLE.label}</p>
      <Button label="Student app" />
    </main>
  );
}
