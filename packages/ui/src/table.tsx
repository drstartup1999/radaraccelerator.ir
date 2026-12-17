import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';
import { cn } from './cn';

export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="relative overflow-x-auto">
      <table className={cn('w-full min-w-[640px] border-collapse text-[14.5px]', className)} {...props} />
    </div>
  );
}
export function THead(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <thead {...props} />;
}
export function TBody(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody {...props} />;
}
export function TR({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('border-b border-border last:border-b-0 hover:bg-surface-2/60', className)} {...props} />;
}
export function TH({ className, numeric, ...props }: ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return (
    <th
      scope="col"
      className={cn('h-11 whitespace-nowrap border-b border-border bg-surface-2 px-4 text-start text-[13px] font-medium text-muted first:rounded-ss-[10px] last:rounded-se-[10px]', numeric && 'text-end', className)}
      {...props}
    />
  );
}
/** numeric: tabular digits, end-aligned so places line up. */
export function TD({ className, numeric, ...props }: TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean }) {
  return <td className={cn('h-14 px-4 align-middle', numeric && 'tabular text-end', className)} {...props} />;
}
