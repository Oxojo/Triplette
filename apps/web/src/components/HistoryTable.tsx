import type { HistoryEntry } from "@triplette/shared";

interface HistoryTableProps {
  history: HistoryEntry[];
  labels: {
    left: string;
    middle: string;
    right: string;
  };
}

const completedAtFormatter = new Intl.DateTimeFormat("ja-JP", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function formatCompletedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return completedAtFormatter.format(date);
}

export default function HistoryTable({ history, labels }: HistoryTableProps) {
  return (
    <div className="table-wrap history-wrap">
      <table className="history-table">
        <caption className="sr-only">抽選結果の履歴（新しい順）</caption>
        <thead className="history-thead">
          <tr>
            <th scope="col" className="participant-column">
              参加者名
            </th>
            <th scope="col" title={labels.left}>
              {labels.left}
            </th>
            <th scope="col" title={labels.middle}>
              {labels.middle}
            </th>
            <th scope="col" title={labels.right}>
              {labels.right}
            </th>
            <th scope="col" className="time-column">
              抽選日時
            </th>
          </tr>
        </thead>
        <tbody>
          {history.length === 0 ? (
            <tr className="empty-row">
              <td colSpan={5} className="empty-cell">
                <div className="empty-history">
                  <span className="empty-history-icon" aria-hidden="true">
                    ?
                  </span>
                  <strong>まだ抽選結果はありません</strong>
                  <span>抽選が完了すると、ここに結果が記録されます</span>
                </div>
              </td>
            </tr>
          ) : (
            history.map((entry, index) => {
              const isLatest = index === 0;
              return (
                <tr key={entry.id} className={isLatest ? "is-latest" : undefined}>
                  <td className="participant-cell" data-label="参加者名">
                    <span className="cell-value participant-value">
                      <span className="participant-name">{entry.participantName}</span>
                      {isLatest && <span className="latest-badge">最新</span>}
                    </span>
                  </td>
                  <td data-label={labels.left}>
                    <span className="cell-value">{entry.leftText}</span>
                  </td>
                  <td data-label={labels.middle}>
                    <span className="cell-value">{entry.middleText}</span>
                  </td>
                  <td data-label={labels.right}>
                    <span className="cell-value">{entry.rightText}</span>
                  </td>
                  <td className="time-cell" data-label="抽選日時">
                    <span className="cell-value">
                      <time dateTime={entry.completedAt}>{formatCompletedAt(entry.completedAt)}</time>
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
