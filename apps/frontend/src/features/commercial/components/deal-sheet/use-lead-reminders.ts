import { useQuery } from '@apollo/client';
import { CommercialRemindersQuery, type CommercialReminder } from '../../api/reminders.api';

type RemindersData = { commercialReminders: { items: CommercialReminder[] } };

/** Lembretes do lead: pendentes (vencimento mais próximo primeiro) e concluídos por último. */
export function useLeadReminders(leadId: string) {
  const pending = useQuery<RemindersData>(CommercialRemindersQuery, {
    variables: { filter: { status: 'pending', leadId, limit: 50, offset: 0 } },
    fetchPolicy: 'cache-and-network',
  });
  const done = useQuery<RemindersData>(CommercialRemindersQuery, {
    variables: { filter: { status: 'done', leadId, limit: 10, offset: 0 } },
    fetchPolicy: 'cache-and-network',
  });
  const items = [
    ...(pending.data?.commercialReminders.items ?? []),
    ...(done.data?.commercialReminders.items ?? []),
  ];
  return {
    items,
    loading: (pending.loading || done.loading) && items.length === 0,
    reload: () => {
      void pending.refetch();
      void done.refetch();
    },
  };
}
