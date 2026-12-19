import { Injectable, Logger } from '@nestjs/common';

/** Provider-independent email port (7.4b, P-70). The real provider (chosen later) implements this. */
export abstract class EmailSender {
  abstract describe(): { provider: string; live: boolean };
  abstract send(to: string, subject: string, text: string): Promise<void>;
}

/** Until a provider is chosen: nothing leaves the server, and deliveries are recorded as not sent. */
@Injectable()
export class LogEmailSender extends EmailSender {
  private readonly logger = new Logger('Email');

  describe() {
    return { provider: 'انتخاب نشده', live: false };
  }

  async send(to: string, subject: string): Promise<void> {
    this.logger.log(`Email to ${to}: ${subject}`);
  }
}
