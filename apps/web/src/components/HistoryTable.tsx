import type { HistoryEntry } from "@triplette/shared";

interface HistoryTableProps {
  history: HistoryEntry[];
}

export default function HistoryTable({ history }: HistoryTableProps) {
  return (
    <div className="table-wrap">
      <table className="history-table">
        <thead>
          <tr>
            <th>参加者名</th>
            <th>左</th>
            <th>中</th>
            <th>右</th>
          </tr>
        </thead>
        <tbody>
          {history.length === 0 ? (
            <tr>
              <td colSpan={4} className="empty-cell">
                まだ履歴はありません
              </td>
            </tr>
          ) : (
            history.map((entry) => (
              <tr key={entry.id}>
                <td className="participant-cell">{entry.participantName}</td>
                <td>{entry.leftText}</td>
                <td>{entry.middleText}</td>
                <td>{entry.rightText}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
