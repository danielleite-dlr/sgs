import { useNavigate, useParams } from 'react-router-dom';
import { LeadDetailPanel } from '../components/LeadDetailPanel';

export function LeadDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  return (
    <LeadDetailPanel
      leadId={id}
      onDeleted={() => navigate('/comercial/leads')}
    />
  );
}
