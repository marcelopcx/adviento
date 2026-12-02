import { NewCalendarWizard } from '@/components/NewCalendarWizard';
import { NightScreen } from '@/lib/theme';
import { go } from '@/lib/nav';

export default function NewCalendar() {
  return (
    <NightScreen title="Nuevo calendario" scroll={false}>
      <NewCalendarWizard onCancel={go.back} />
    </NightScreen>
  );
}
