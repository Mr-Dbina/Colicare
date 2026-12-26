import { setStringAsync } from 'expo-clipboard';
import { useEffect, useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { showDialog } from '@/components/DialogHost';
import { Loading } from '@/components/ListStates';
import { LinkButton, SecondaryButton, SubmitButton } from '@/features/auth/AuthControls';
import { useAuth } from '@/features/auth/AuthProvider';
import type { Pet } from '@/features/pets/petSchema';
import { useData } from '@/features/records/DataProvider';
import type { Member } from '@/features/records/types';
import { copy } from '@/lib/copy';
import { toAppError } from '@/lib/errors';
import { useNow } from '@/lib/useNow';
import { colors } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { createInvite, revokeInvite, watchInvite, type Invite } from './invites';
import { removeMember } from './members';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;

type Notice = { text: string; error?: boolean };
type Watched = { code: string; invite?: Invite; failed?: boolean };

function timeLeft(ms: number): string {
  return ms >= HOUR_MS ? `${Math.floor(ms / HOUR_MS)} h` : `${Math.max(1, Math.floor(ms / MINUTE_MS))} min`;
}

// undefined while the code loads. An answer for an earlier code is never returned.
function useInvite(code: string | null): Watched | undefined {
  const [watched, setWatched] = useState<Watched>();
  useEffect(() => {
    if (!code) return;
    return watchInvite(
      code,
      (invite) => setWatched({ code, invite }),
      () => setWatched({ code, failed: true }),
    );
  }, [code]);
  return watched?.code === code ? watched : undefined;
}

type InviteBlockProps = { pet: Pet; onNotice: (notice: Notice | undefined) => void };

// Owner only, while the dog has one furparent.
function InviteBlock({ pet, onNotice }: InviteBlockProps) {
  const { profile, retryProfile } = useAuth();
  const { offline } = useData();
  const now = useNow();
  const [creating, setCreating] = useState(false);
  const code = pet.pendingInviteCode;
  const watched = useInvite(code);
  // Until the last change is on the server, a new code could still meet the old code or a removed furparent.
  const blocked = offline || !pet.updatedAt;
  const failed = () => onNotice({ text: copy.errors.generic, error: true });

  function writer() {
    if (!profile) {
      onNotice({ text: copy.auth.profile.failed, error: true });
      retryProfile();
    }
    return profile;
  }

  async function create(done?: Notice) {
    const by = writer();
    if (!by) return;
    onNotice(undefined);
    setCreating(true);
    try {
      await createInvite(pet.id, by);
      onNotice(done);
    } catch (error) {
      onNotice({ text: toAppError(error).message, error: true });
    } finally {
      setCreating(false);
    }
  }

  function revoke(active: string) {
    const by = writer();
    if (!by) return;
    onNotice({ text: copy.share.revoking });
    // Offline, this promise settles only after reconnecting.
    revokeInvite(pet.id, active, by).then(
      () => onNotice({ text: copy.share.revoked }),
      () => {
        onNotice(undefined);
        showDialog({ title: copy.share.notRevoked, body: copy.errors.saveFailed });
      },
    );
  }

  if (code && !watched) return <Loading failed={false} height={160} />;

  const offlineHint = offline && <Text style={styles.muted}>{copy.invites.offlineCreate}</Text>;
  const invite = watched?.invite;
  const left = invite ? invite.expiresAt.toMillis() - now.getTime() : 0;

  if (!invite || invite.status !== 'active' || left <= 0) {
    // Offline, a code can be missing only because this phone never loaded it.
    const ended = invite?.status === 'active' ? copy.share.expired : !offline && copy.share.gone;
    return (
      <>
        {code && <Text style={styles.muted}>{watched?.failed ? copy.errors.generic : ended}</Text>}
        {offlineHint}
        <SubmitButton label={copy.share.create} busy={creating} disabled={blocked} onPress={() => void create()} />
      </>
    );
  }

  const time = timeLeft(left);
  return (
    <>
      <View style={styles.codeBox}>
        {/* Larger than this, the code would break over two lines. */}
        <Text accessibilityLabel={[...invite.code].join(' ')} maxFontSizeMultiplier={1.3} style={styles.code}>
          {invite.code}
        </Text>
        <Text style={styles.muted}>{copy.share.expires(time)}</Text>
      </View>
      <SubmitButton
        label={copy.share.send}
        busy={false}
        onPress={() => void Share.share({ message: copy.share.message(pet.name, invite.code, time) }).catch(failed)}
      />
      <SecondaryButton
        label={copy.share.copy}
        onPress={() => void setStringAsync(invite.code).then(() => onNotice({ text: copy.share.copied }), failed)}
      />
      {offlineHint}
      <View style={styles.links}>
        <LinkButton
          label={copy.share.replace}
          disabled={blocked || creating}
          onPress={() => void create({ text: copy.share.replaced })}
        />
        <LinkButton danger label={copy.share.revoke} disabled={creating} onPress={() => revoke(invite.code)} />
      </View>
    </>
  );
}

function ShareBody({ pet }: { pet: Pet }) {
  const { user, profile, retryProfile } = useAuth();
  const { records, failed } = useData();
  const [notice, setNotice] = useState<Notice>();
  const members = records[pet.id]?.members;
  const owner = pet.ownerId === user?.uid;
  const coParent = members?.find(({ role }) => role === 'member');

  function remove({ uid, displayName }: Member) {
    if (!profile) {
      setNotice({ text: copy.auth.profile.failed, error: true });
      retryProfile();
      return;
    }
    setNotice({ text: copy.share.removing(displayName) });
    // Offline, this promise settles only after reconnecting.
    removeMember(pet, uid, profile).then(
      () => setNotice({ text: copy.share.removed(displayName) }),
      () => {
        setNotice(undefined);
        showDialog({ title: copy.share.notRemoved(displayName), body: copy.errors.saveFailed });
      },
    );
  }

  const confirmRemove = (member: Member) =>
    showDialog({
      title: copy.share.removeTitle(member.displayName),
      body: copy.share.removeBody(pet.name),
      confirm: copy.share.removeConfirm,
      onConfirm: () => remove(member),
    });

  if (!members) return <Loading failed={failed} height={160} />;
  return (
    <View style={styles.body}>
      <Text style={styles.count}>{copy.dogs.furparents(pet.memberUids.length)}</Text>
      {[...members]
        .sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner'))
        .map((member) => (
          <View key={member.uid} style={styles.member}>
            <Text style={styles.name}>
              {`${member.uid === user?.uid ? copy.share.you : member.displayName} · ${copy.share.roles[member.role]}`}
            </Text>
            {owner && member.role === 'member' && (
              <LinkButton danger label={copy.share.remove(member.displayName)} onPress={() => confirmRemove(member)} />
            )}
          </View>
        ))}
      {notice && (
        <Text accessibilityLiveRegion="polite" style={[styles.notice, notice.error && styles.error]}>
          {notice.text}
        </Text>
      )}
      {owner && pet.memberUids.length === 1 && <InviteBlock pet={pet} onNotice={setNotice} />}
      {owner && pet.memberUids.length > 1 && coParent && (
        <Text style={styles.muted}>{copy.share.full(coParent.displayName)}</Text>
      )}
    </View>
  );
}

type Props = { pet: Pet; open: boolean; onClose: () => void };

// The body exists only while the sheet is open, so messages start fresh and closing stops the code listener.
export function ShareSheet({ pet, open, onClose }: Props) {
  return (
    <BottomSheet open={open} title={copy.share.title(pet.name)} onClose={onClose}>
      <ShareBody pet={pet} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: {
    gap: 12,
    // Room for the shadow of the last button.
    paddingBottom: 8,
  },
  count: {
    ...typography.label,
    color: colors.textMuted,
  },
  member: {
    minHeight: 44,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
  },
  name: {
    ...typography.bodyStrong,
    color: colors.text,
  },
  notice: {
    ...typography.bodyStrong,
    color: colors.success,
  },
  error: {
    color: colors.danger,
  },
  muted: {
    ...typography.body,
    color: colors.textMuted,
  },
  codeBox: {
    alignItems: 'center',
    gap: 4,
    padding: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.shade,
    backgroundColor: colors.surface2,
  },
  code: {
    ...typography.h2,
    letterSpacing: 4,
    color: colors.text,
    textAlign: 'center',
  },
  links: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    columnGap: 24,
  },
});
