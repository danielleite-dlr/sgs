import { Badge } from '@/components/ui/badge';
import { audienceLabel } from '../audience';

/** Selo do público ao lado do nome; nada aparece quando não há público definido. */
export function AudienceBadge({
  value,
  testId,
}: {
  value: string | null | undefined;
  testId?: string;
}) {
  const label = audienceLabel(value);
  if (!label) return null;
  return (
    <Badge variant="secondary" data-testid={testId}>
      {label}
    </Badge>
  );
}
