import * as React from 'react';
import { TriangleAlertIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Si una pantalla falla, muestra el error en vez de dejar la pantalla vacía. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex h-full items-center justify-center bg-background p-6">
        <div className="flex max-w-sm flex-col items-center gap-3 text-center">
          <TriangleAlertIcon className="size-8 text-destructive" />
          <h1 className="text-lg font-semibold">Algo salió mal</h1>
          <p className="text-sm break-words text-muted-foreground">{this.state.error.message}</p>
          <Button onClick={() => location.assign('/')}>Volver al inicio</Button>
        </div>
      </div>
    );
  }
}
