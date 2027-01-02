import { FlexWidget, ListWidget, TextWidget, type TextWidgetStyle } from 'react-native-android-widget';

import type { DueStatus } from '@/features/records/preventive';
import { copy } from '@/lib/copy';
import { formatDate } from '@/lib/dates';
import { colors } from '@/theme/tokens';
import { fontNames } from '@/theme/typography';

import type { VaccineStatus, WidgetPet } from './summary';

export type WidgetState = 'signedOut' | 'failed' | WidgetPet[];

const DUE_COLORS = {
  overdue: colors.danger,
  today: colors.warning,
  soon: colors.warning,
  ok: colors.textMuted,
} as const satisfies Record<DueStatus, string>;
const VACCINE_COLORS = {
  none: colors.textMuted,
  overdue: colors.danger,
  today: colors.warning,
  upToDate: colors.success,
} as const satisfies Record<VaccineStatus, string>;

const TITLE: TextWidgetStyle = { fontFamily: fontNames.bold, fontSize: 16, color: colors.text };
const BODY: TextWidgetStyle = { fontFamily: fontNames.medium, fontSize: 13, color: colors.text };

function dueText({ dueDate, status }: WidgetPet['due'][number]): string {
  if (status === 'today') return copy.home.today;
  return status === 'overdue' ? `${copy.home.overdue} · ${formatDate(dueDate)}` : formatDate(dueDate);
}

// Widgets have no hooks, and only the components of this library.
function Row({ left, right, style }: { left: string; right: string; style: [TextWidgetStyle, TextWidgetStyle] }) {
  return (
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'center', flexGap: 8 }}>
      <FlexWidget style={{ flex: 1 }}>
        <TextWidget text={left} maxLines={1} truncate="END" style={style[0]} />
      </FlexWidget>
      <TextWidget text={right} maxLines={1} style={style[1]} />
    </FlexWidget>
  );
}

function PetBlock({ pet }: { pet: WidgetPet }) {
  const weight = pet.weight ?? copy.dogs.noWeight;
  const vaccines = copy.widget.vaccines[pet.vaccines];
  const due = pet.due.map((item) => ({
    key: item.key,
    name: item.label ? `${copy.care[item.care]}: ${item.label}` : copy.care[item.care],
    text: dueText(item),
    color: DUE_COLORS[item.status],
  }));
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      accessibilityLabel={[pet.name, weight, vaccines, ...due.map(({ name, text }) => `${name}, ${text}`)].join('. ')}
      style={{ width: 'match_parent', paddingVertical: 8, flexGap: 2 }}
    >
      <Row left={pet.name} right={weight} style={[TITLE, TITLE]} />
      <TextWidget
        text={vaccines}
        style={{ ...BODY, fontFamily: fontNames.bold, color: VACCINE_COLORS[pet.vaccines] }}
      />
      {due.map(({ key, name, text, color }) => (
        <Row key={key} left={name} right={text} style={[BODY, { ...BODY, color }]} />
      ))}
    </FlexWidget>
  );
}

export function PetWidget({ state }: { state: WidgetState }) {
  const message = typeof state === 'string' ? copy.widget[state] : state.length === 0 ? copy.dogs.empty : undefined;
  return (
    <FlexWidget
      clickAction="OPEN_APP"
      style={{
        width: 'match_parent',
        height: 'match_parent',
        justifyContent: message ? 'center' : 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 24,
        backgroundColor: colors.surface,
      }}
    >
      {typeof state === 'string' || message ? (
        <TextWidget text={message ?? ''} style={{ ...BODY, width: 'match_parent', textAlign: 'center' }} />
      ) : (
        <ListWidget>
          {state.map((pet) => (
            <PetBlock key={pet.id} pet={pet} />
          ))}
        </ListWidget>
      )}
    </FlexWidget>
  );
}
