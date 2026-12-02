import { NewCalendarWizard } from '@/components/NewCalendarWizard';
import { SeasonLogo } from '@/components/SeasonLogo';
import { NightScreen } from '@/lib/theme';
import { go } from '@/lib/nav';

export default function NewCalendar() {
  return (
    <NightScreen title="Nuevo calendario">
      <SeasonLogo />
      <NewCalendarWizard onCancel={go.back} />
    </NightScreen>
  );
}
