import { AlertCircle, CheckCircle2, Loader2, WifiOff } from 'lucide-react';

import type { SocketStatus } from '../socket/useChatSocket';

const labels: Record<SocketStatus, string> = {
  CONNECTING: '연결 중',
  CONNECTED: '실시간 연결됨',
  RECONNECTING: '다시 연결하는 중',
  DISCONNECTED: '연결 끊김',
  ERROR: '연결 오류',
};

export function StatusBadge({ status }: { status: SocketStatus }) {
  const icon =
    status === 'CONNECTED' ? (
      <CheckCircle2 size={14} aria-hidden="true" />
    ) : status === 'ERROR' ? (
      <AlertCircle size={14} aria-hidden="true" />
    ) : status === 'DISCONNECTED' ? (
      <WifiOff size={14} aria-hidden="true" />
    ) : (
      <Loader2 className="animate-spin" size={14} aria-hidden="true" />
    );
  const tone =
    status === 'CONNECTED'
      ? 'text-success'
      : status === 'ERROR' || status === 'DISCONNECTED'
        ? 'text-error'
        : 'text-warning';

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${tone}`} title={labels[status]}>
      {icon}
      {labels[status]}
    </span>
  );
}
