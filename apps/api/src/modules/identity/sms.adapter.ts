import { Injectable, Logger } from '@nestjs/common';

/** Provider-independent SMS port. The real provider (chosen later) implements this. */
export abstract class SmsSender {
  abstract sendOtp(mobile: string, code: string): Promise<void>;
  /** A notification text (7.4b). Only called while describe().live is true. */
  abstract sendText(mobile: string, text: string): Promise<void>;
  /** For the system status page (P-68): which provider sends, and whether messages really leave the server. */
  abstract describe(): { provider: string; live: boolean; secrets: string[] };
}

/** Development/test adapter: writes the code to the log instead of sending an SMS. */
@Injectable()
export class LogSmsSender extends SmsSender {
  private readonly logger = new Logger('SMS');

  async sendOtp(mobile: string, code: string): Promise<void> {
    this.logger.log(`OTP for ${mobile}: ${code}`);
  }

  async sendText(mobile: string, text: string): Promise<void> {
    this.logger.log(`SMS to ${mobile}: ${text}`);
  }

  describe() {
    return { provider: 'ثبت در لاگ سرور (بدون ارسال واقعی)', live: false, secrets: [] };
  }
}
