import { useCallback, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import type { EditableSlot, HostStateResponse } from "@triplette/shared";
import ShareUrl from "../components/ShareUrl";
import { api, getErrorMessage } from "../lib/api";
import { saveStoredRoom } from "../lib/roomStorage";
import { usePolling } from "../lib/usePolling";

export default function HostManage() {
  const { roomId } = useParams<{ roomId: string }>();
  const [searchParams] = useSearchParams();
  const hostToken = searchParams.get("key") ?? "";

  const [state, setState] = useState<HostStateResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const rememberedRoomRef = useRef<string | null>(null);

  const [leftText, setLeftText] = useState("");
  const [middleText, setMiddleText] = useState("");
  const [addingSlot, setAddingSlot] = useState<EditableSlot | null>(null);
  const [togglingRight, setTogglingRight] = useState(false);

  const load = useCallback(async () => {
    if (!roomId || !hostToken) {
      setError("主催者キーがありません。主催用URLからアクセスしてください。");
      setLoading(false);
      return;
    }
    try {
      const next = await api.fetchHostState(roomId, hostToken);
      setState(next);
      setError(null);

      const roomKey = `${roomId}:${hostToken}`;
      if (rememberedRoomRef.current !== roomKey) {
        rememberedRoomRef.current = roomKey;
        saveStoredRoom({
          roomId: next.room.id,
          hostToken,
          name: next.room.name,
          labelLeft: next.room.labelLeft,
          labelMiddle: next.room.labelMiddle,
          labelRight: next.room.labelRight,
          createdAt: next.room.createdAt,
        });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [roomId, hostToken]);

  usePolling(load, 2500);

  const handleAddItem = async (slot: EditableSlot) => {
    if (!roomId || !hostToken || addingSlot) return;
    const text = slot === "left" ? leftText.trim() : middleText.trim();
    if (!text) return;

    setAddingSlot(slot);
    setFeedback(null);
    try {
      const response = await api.addItem(roomId, hostToken, { slot, text });
      setState((previous) => (previous ? { ...previous, counts: response.counts } : previous));
      if (slot === "left") setLeftText("");
      else setMiddleText("");
      setFeedback(`${slot === "left" ? "左" : "中央"}ルーレットに追加しました`);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setAddingSlot(null);
    }
  };

  const handleSubmitItem = (event: FormEvent<HTMLFormElement>, slot: EditableSlot) => {
    event.preventDefault();
    void handleAddItem(slot);
  };

  const handleToggleRight = async () => {
    if (!roomId || !hostToken || !state || togglingRight) return;
    setTogglingRight(true);
    setFeedback(null);
    try {
      const nextOpen = !state.room.isRightOpen;
      const response = await api.updateRightStatus(roomId, hostToken, nextOpen);
      setState((previous) =>
        previous
          ? { ...previous, room: { ...previous.room, isRightOpen: response.isRightOpen } }
          : previous,
      );
      setFeedback(response.isRightOpen ? "右ルーレットの受付を再開しました" : "右ルーレットの受付を締め切りました");
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setTogglingRight(false);
    }
  };

  if (loading && !state) {
    return (
      <div className="page">
        <div className="container narrow">
          <div className="card center-card">読み込み中…</div>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="page">
        <div className="container narrow">
          <div className="card center-card stack">
            <h1>管理画面を表示できません</h1>
            <div className="alert error">{error ?? "ルームが見つかりません"}</div>
            <Link to="/" className="button">
              ルーム作成へ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const origin = window.location.origin;
  const participantUrl = `${origin}/room/${roomId}`;

  return (
    <div className="page">
      <div className="container">
        <header className="topbar">
          <Link to="/" className="brand">
            <span className="brand-mark">?</span>
            <span>
              秘匿3連ルーレット
              <small>管理画面</small>
            </span>
          </Link>
          <div className="button-row">
            <Link className="button primary" to={`/play/${roomId}?key=${hostToken}`}>
              本番画面へ
            </Link>
          </div>
        </header>

        <div className="stack-lg">
          <section className="card">
            <p className="eyebrow">ルーム</p>
            <h1>{state.room.name || "名称未設定のルーム"}</h1>
            <div className="label-row">
              <span className="pill">左: {state.room.labelLeft}</span>
              <span className="pill">中央: {state.room.labelMiddle}</span>
              <span className="pill">右: {state.room.labelRight}</span>
            </div>
            {error && <div className="alert error">{error}</div>}
            {feedback && <div className="alert success">{feedback}</div>}
          </section>

          <div className="host-grid">
            <section className="card stack">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">主催者のみ追加可能</p>
                  <h2>左ルーレット（{state.room.labelLeft}）</h2>
                </div>
                <div className="count-badge">
                  登録 <strong>{state.counts.left.total}</strong> / 残り{" "}
                  <strong>{state.counts.left.remaining}</strong>
                </div>
              </div>
              <form className="inline-form" onSubmit={(event) => handleSubmitItem(event, "left")}>
                <input
                  type="text"
                  value={leftText}
                  maxLength={200}
                  placeholder="選択肢を入力（最大200文字）"
                  onChange={(event) => setLeftText(event.target.value)}
                  aria-label="左ルーレットに追加する選択肢"
                />
                <button
                  type="submit"
                  className="button primary"
                  disabled={!leftText.trim() || addingSlot !== null}
                >
                  {addingSlot === "left" ? "追加中…" : "追加"}
                </button>
              </form>
              <p className="muted small-text">追加した内容は一覧表示されません。件数のみ表示します。</p>
            </section>

            <section className="card stack">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">主催者のみ追加可能</p>
                  <h2>中央ルーレット（{state.room.labelMiddle}）</h2>
                </div>
                <div className="count-badge">
                  登録 <strong>{state.counts.middle.total}</strong> / 残り{" "}
                  <strong>{state.counts.middle.remaining}</strong>
                </div>
              </div>
              <form className="inline-form" onSubmit={(event) => handleSubmitItem(event, "middle")}>
                <input
                  type="text"
                  value={middleText}
                  maxLength={200}
                  placeholder="選択肢を入力（最大200文字）"
                  onChange={(event) => setMiddleText(event.target.value)}
                  aria-label="中央ルーレットに追加する選択肢"
                />
                <button
                  type="submit"
                  className="button primary"
                  disabled={!middleText.trim() || addingSlot !== null}
                >
                  {addingSlot === "middle" ? "追加中…" : "追加"}
                </button>
              </form>
              <p className="muted small-text">追加した内容は一覧表示されません。件数のみ表示します。</p>
            </section>
          </div>

          <section className="card stack">
            <div className="section-heading">
              <div>
                <p className="eyebrow">参加者全員が追加可能</p>
                <h2>右ルーレット（{state.room.labelRight}）</h2>
              </div>
              <span className={`status-badge ${state.room.isRightOpen ? "open" : "closed"}`}>
                {state.room.isRightOpen ? "受付中" : "締切"}
              </span>
            </div>

            <div className="right-panel">
              <div className="stack">
                <div className="count-badge large">
                  登録 <strong>{state.counts.right.total}</strong> 件 / 残り{" "}
                  <strong>{state.counts.right.remaining}</strong> 件
                </div>
                <button
                  type="button"
                  className={`button ${state.room.isRightOpen ? "danger" : "success"}`}
                  disabled={togglingRight}
                  onClick={handleToggleRight}
                >
                  {togglingRight
                    ? "更新中…"
                    : state.room.isRightOpen
                      ? "受付を締め切る"
                      : "受付を再開する"}
                </button>
                <p className="muted small-text">
                  件数は2〜3秒ごとに自動更新されます。未選出の内容は主催者にも表示されません。
                </p>
              </div>

              <ShareUrl label="参加者用URL / QRコード" url={participantUrl} showQr />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
