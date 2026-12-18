import {
  ALL_AUDIENCES,
  AUDIENCES,
  AUDIENCE_LABEL,
  NO_AUDIENCE,
} from '../audience';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

/** Filtro de público das listas de pacotes e serviços (quick 261217-pub). */
export function AudienceFilter({
  value,
  onChange,
  testId,
}: {
  value: string;
  onChange: (next: string) => void;
  testId: string;
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full md:w-56" aria-label="Filtrar por público" data-testid={testId}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_AUDIENCES}>Todos os públicos</SelectItem>
        {AUDIENCES.map((a) => (
          <SelectItem key={a} value={a}>
            {AUDIENCE_LABEL[a]}
          </SelectItem>
        ))}
        <SelectItem value={NO_AUDIENCE}>Sem público definido</SelectItem>
      </SelectContent>
    </Select>
  );
}
