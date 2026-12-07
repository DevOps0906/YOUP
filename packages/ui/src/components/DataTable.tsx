import type { ReactNode } from 'react';
import { cx } from '../lib/cx';

export interface DataTableColumn<T> {
  key: string;
  header: ReactNode;
  cell: (row: T, index: number) => ReactNode;
  /** 숫자 열: 오른쪽 정렬 + 줄바꿈 없음 + 고정폭 숫자 */
  numeric?: boolean;
  align?: 'left' | 'center' | 'right';
  /** 헤더 칸 className(너비 지정 등) */
  headerClassName?: string;
  className?: string;
}

export interface DataTableProps<T> {
  columns: ReadonlyArray<DataTableColumn<T>>;
  rows: ReadonlyArray<T>;
  getRowKey: (row: T, index: number) => string;
  /** 표 접근성 이름(화면에는 숨김) */
  caption: string;
  /** 선택 행 키 → 연파랑 바탕 */
  selectedKey?: string;
  /** 행이 0개일 때 문구 */
  emptyText?: ReactNode;
  className?: string;
}

const alignClass = { left: 'text-left', center: 'text-center', right: 'text-right' } as const;

/** 가로 스크롤 표. 최소폭 680, 헤더 12.5px 700. */
export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  caption,
  selectedKey,
  emptyText = '표시할 항목이 없어요.',
  className,
}: DataTableProps<T>) {
  return (
    <div
      role="region"
      aria-label={caption}
      tabIndex={0}
      className={cx('overflow-x-auto rounded-card border border-line bg-surface', className)}
    >
      <table className="w-full min-w-170 border-collapse text-table text-ink">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="bg-bg-console">
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                className={cx(
                  'whitespace-nowrap px-4 py-3 text-table-head font-bold text-sub',
                  alignClass[col.align ?? (col.numeric ? 'right' : 'left')],
                  col.headerClassName,
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-4 py-8 text-center text-sub">
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const key = getRowKey(row, index);
              const selected = key === selectedKey;
              return (
                <tr
                  key={key}
                  aria-selected={selectedKey !== undefined ? selected : undefined}
                  className={cx('border-t border-divider', selected && 'bg-console-primary-soft')}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cx(
                        'px-4 py-3 align-middle',
                        alignClass[col.align ?? (col.numeric ? 'right' : 'left')],
                        col.numeric && 'whitespace-nowrap tabular-nums',
                        col.className,
                      )}
                    >
                      {col.cell(row, index)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
