import { AlertTriangle, CircleHelp, CircleCheck } from 'lucide-react';
import { titleCase } from '../utils/format';

const STATUS = {
  healthy: { Icon: CircleCheck, className: 'badge-healthy' },
  diseased: { Icon: AlertTriangle, className: 'badge-diseased' },
  uncertain: { Icon: CircleHelp, className: 'badge-uncertain' },
};

export default function StatusBadge({ status }) {
  const key = String(status || '').toLowerCase();
  const { Icon, className } = STATUS[key] || STATUS.uncertain;

  return (
    <span className={`badge ${className}`}>
      <Icon size={14} strokeWidth={2.3} aria-hidden="true" />
      {titleCase(key || 'uncertain')}
    </span>
  );
}
