import { useCallback, useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import type { RoomPublic } from "@triplette/shared";
import { api, getErrorMessage } from "../lib/api";
import { usePolling } from "../lib/usePolling";

export default function SubmitRight() {
  const { roomId } = useParams<{ roomId: string }>();
  const [info, setInfo] = useState<RoomPublic | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const load = useCallback(async () => {
    if (!roomId) return;
    try {
      const next = await api.fetchPublicRoom(roomId);
      setInfo(next);
      setLoadError(null);
    } catch (err) {
      setLoadError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  usePolling(load, 2500);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomId || submitting) return;
    const trimmed = text.trim();
    if (!trimmed) {
      setSubmitError("選択肢を入力してください");
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setAdded(false);
    try {
      await api.addRightItem(roomId, trimmed);
      setText("");
      setAdded(true);
    } catch (err) {
      setSubmitError(getErrorMessage(err));
      void load();
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !info) {
    return (
      <div className="page">
        <div className="container narrow">
          <div className="card center-card">読み込み中…</div>
        </div>
      </div>
    );
  }

  if (!info) {
    return (
      <div className="page">
        <div className="container narrow">
          <div className="card center-card stack">
            <h1>ルームが見つかりません</h1>
            <div className="alert error">{loadError ?? "URLを確認してください"}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page participant-page">
      <div className="container narrow">
        <header className="participant-header">
          <p className="eyebrow">{info.name || "秘匿3連ルーレット"}</p>
          <h1>{info.labelRight}</h1>
          <span className={`status-badge ${info.isRightOpen ? "open" : "closed"}`}>
            {info.isRightOpen ? "受付中" : "受付締切"}
          </span>
        </header>

        {info.isRightOpen ? (
          <div className="card stack-lg">
            <div>
              <h2>選択肢を投稿する</h2>
              <p className="muted">
                あなたの投稿内容が他の人に見えることはありません。何度でも追加できます。
              </p>
            </div>

            <form className="form-stack" onSubmit={handleSubmit}>
              <label className="field">
                <span>選択肢</span>
                <input
                  type="text"
                  value={text}
                  maxLength={200}
                  placeholder="例: ものまね"
                  autoFocus
                  onChange={(event) => {
                    setText(event.target.value);
                    setAdded(false);
                    setSubmitError(null);
                  }}
                />
              </label>
              {submitError && <div className="alert error">{submitError}</div>}
              {added && (
                <div className="alert success" role="status">
                  追加しました
                </div>
              )}
              <button type="submit" className="button primary large" disabled={submitting || !text.trim()}>
                {submitting ? "送信中…" : "追加する"}
              </button>
            </form>
          </div>
        ) : (
          <div className="card center-card closed-card">
            <div className="closed-icon" aria-hidden="true">
              🔒
            </div>
            <h2>現在受付を締め切っています</h2>
            <p className="muted">主催者が受付を再開するまでしばらくお待ちください。</p>
          </div>
        )}
      </div>
    </div>
  );
}
