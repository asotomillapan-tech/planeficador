import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { reportClientError } from '../services/workspaceCloudClient';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('PlanEFIcador unexpected UI error:', error, info.componentStack);
    reportClientError({
      source: 'error-boundary',
      message: error?.message || 'Unexpected React render error',
      route: typeof window !== 'undefined' ? window.location.pathname : undefined,
      stackSnippet: (info.componentStack || error?.stack || '').slice(0, 600),
    });
  }

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#F6F7F9] text-[#111214] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-[32px] border border-[#ECEEF2] bg-white p-8 text-center shadow-[0_12px_40px_rgba(17,18,20,0.06)] space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FCEEEC] text-[#B84A47]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#111214]">
            Ocurrió un problema inesperado
          </h1>
          <p className="text-sm text-[#525866]">
            Tus planificaciones guardadas en la nube siguen intactas. Recarga la aplicación para continuar.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#111214] px-6 py-2.5 text-xs font-bold text-white hover:bg-black transition-colors"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Recargar página</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="inline-flex min-h-[44px] items-center rounded-full bg-[#F4F5F7] px-5 py-2.5 text-xs font-semibold text-[#111214] hover:bg-[#E7E9EE] transition-colors"
            >
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
}
