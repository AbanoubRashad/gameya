/** SMS / WhatsApp OTP sender. Only a mock exists: no message ever leaves the server. */
export interface SmsProvider {
  sendOtp(phone: string, code: string): Promise<void>;
}

export class MockSmsProvider implements SmsProvider {
  async sendOtp(phone: string, code: string) {
    console.info(`[mock-sms] OTP for ${phone.slice(0, 6)}****: ${code}`);
  }
}

export const sms: SmsProvider = new MockSmsProvider();

/** The OTP is returned to the browser (dev toast) only outside production, or when the demo flag is on. */
export function showOtpInUi(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.DEMO_SHOW_OTP === "true";
}
