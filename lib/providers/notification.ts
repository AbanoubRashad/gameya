/** Reminder channel (WhatsApp/SMS). Mock: logs the message; the job layer stores it for the feed. */
export interface OutgoingNotification {
  userId: string;
  kind: string;
  title: string;
  body: string;
}

export interface NotificationProvider {
  send(n: OutgoingNotification): Promise<void>;
}

export class MockNotificationProvider implements NotificationProvider {
  sent: OutgoingNotification[] = [];
  constructor(private quiet = false) {}
  async send(n: OutgoingNotification) {
    this.sent.push(n);
    if (!this.quiet) console.info(`[mock-whatsapp] → ${n.userId}: ${n.title} — ${n.body}`);
  }
}
