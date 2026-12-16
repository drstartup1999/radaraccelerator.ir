import { Injectable, Logger } from '@nestjs/common';

/** Provider-independent SMS port. The real provider (chosen later) implements this. */
export abstract class SmsSender {
  abstract sendOtp(mobile: string, code: string): Promise<void>;
}

/** Development/test adapter: writes the code to the log instead of sending an SMS. */
@Injectable()
export class LogSmsSender extends SmsSender {
  private readonly logger = new Logger('SMS');

  async sendOtp(mobile: string, code: string): Promise<void> {
    this.logger.log(`OTP for ${mobile}: ${code}`);
  }
}
