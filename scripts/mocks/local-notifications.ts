// Fake @capacitor/local-notifications for scripts/test-cloud.mjs: records what would be scheduled.
const g = globalThis as unknown as { __fakes: Record<string, unknown> };
g.__fakes ??= {};

export const notif = {
  perm: 'prompt' as string,
  /** What the user answers when asked. */
  answer: 'granted' as string,
  asked: 0,
  pending: new Map<number, { at: number; title: string; foreground?: boolean }>(),
  log: [] as string[],
};

export const LocalNotifications = {
  async checkPermissions() {
    return { display: notif.perm };
  },
  async requestPermissions() {
    notif.asked++;
    notif.perm = notif.answer;
    return { display: notif.perm };
  },
  async schedule({ notifications }: { notifications: { id: number; title: string; schedule: { at: Date }; foreground?: boolean }[] }) {
    for (const n of notifications) {
      notif.pending.set(n.id, { at: n.schedule.at.getTime(), title: n.title, foreground: n.foreground });
      notif.log.push(`schedule ${n.id}@${n.schedule.at.getTime()}`);
    }
  },
  async cancel({ notifications }: { notifications: { id: number }[] }) {
    for (const n of notifications) {
      notif.pending.delete(n.id);
      notif.log.push(`cancel ${n.id}`);
    }
  },
};
g.__fakes.LocalNotifications = LocalNotifications;
