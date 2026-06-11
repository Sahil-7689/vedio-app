import prisma from '../prisma/client';

class RewardService {
  /**
   * Idempotently rewards a successful focus session.
   * If a reward was already granted for this sessionId, does nothing.
   */
  async rewardFocusSession(sessionId: string, studentId: string, targetMinutes: number) {
    try {
      // Run in a transaction to guarantee atomicity
      await prisma.$transaction(async (tx) => {
        // 1. Try to create the reward ledger entry.
        // The unique constraint on sessionId will fail if this was already rewarded.
        await tx.rewardLedger.create({
          data: {
            sessionId: sessionId,
            studentId: studentId,
            coins: 50,
          },
        });

        // 2. Increment student coins and streak
        await tx.student.update({
          where: { id: studentId },
          data: {
            coins: { increment: 50 },
            streak: { increment: 1 },
          },
        });

        console.log(`[RewardLedger] Granted 50 coins to student ${studentId} for sessionId ${sessionId}`);
      });

      // 3. Trigger n8n notification exactly once
      // Fetch latest streak to send accurate data to n8n
      const student = await prisma.student.findUnique({
        where: { id: studentId },
      });
      const currentStreak = student ? student.streak : 0;
      await this.sendNotification(sessionId, studentId, currentStreak);

    } catch (error: any) {
      // Prisma Unique Constraint violation code is P2002
      if (error.code === 'P2002' && error.meta?.target?.includes('sessionId')) {
        console.log(`[RewardLedger] Session ${sessionId} already rewarded. Ignoring duplicate reward trigger.`);
        return;
      }
      console.error(`[RewardLedger] Error rewarding session ${sessionId}:`, error);
    }
  }

  /**
   * Idempotently sends a focus success notification to n8n.
   */
  private async sendNotification(sessionId: string, studentId: string, streak: number) {
    try {
      // Try to create notification ledger entry to verify if it was already sent.
      // Unique constraint on sessionId handles deduping.
      await prisma.notificationLedger.create({
        data: {
          sessionId: sessionId,
          studentId: studentId,
          sent: true,
        },
      });

      // Fire webhook
      const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook/focus-success';
      const eventId = `evt-${sessionId}`;

      console.log(`[NotificationLedger] Firing n8n webhook for sessionId ${sessionId}...`);
      
      const response = await fetch(n8nWebhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          eventId,
          sessionId,
          studentId,
          streak,
          coinsAwarded: 50,
        }),
      });

      if (!response.ok) {
        throw new Error(`n8n responded with status ${response.status}`);
      }

      console.log(`[NotificationLedger] Webhook triggered successfully for eventId ${eventId}`);
    } catch (error: any) {
      if (error.code === 'P2002' && error.meta?.target?.includes('sessionId')) {
        console.log(`[NotificationLedger] Notification already sent for sessionId ${sessionId}. Skipping webhook.`);
        return;
      }
      console.error(`[NotificationLedger] Failed to dispatch n8n webhook:`, error.message);
    }
  }
}

export const rewardService = new RewardService();
export default rewardService;
