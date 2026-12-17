'use client';
import { useState } from 'react';
import { Button, Dialog } from '@radar/ui';

export function DialogDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>باز کردن پنجره‌ی تأیید</Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="ارسال گزارش ماهانه"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>انصراف</Button>
            <Button onClick={() => setOpen(false)}>ارسال گزارش</Button>
          </>
        }
      >
        بعد از ارسال، گزارش برای کوچ شما قابل مشاهده است و تا زمان بازخورد نمی‌توانید آن را ویرایش کنید.
      </Dialog>
    </>
  );
}
