import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { CreateRoomResponse } from "@triplette/shared";
import ShareUrl from "../components/ShareUrl";
import { api, getErrorMessage } from "../lib/api";

export default function CreateRoom() {
  const [name, setName] = useState("");
  const [labelLeft, setLabelLeft] = useState("");
  const [labelMiddle, setLabelMiddle] = useState("");
  const [labelRight, setLabelRight] = useState("");
  const [result, setResult] = useState<CreateRoomResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    if (!labelLeft.trim() || !labelMiddle.trim() || !labelRight.trim()) {
      setError("左・中・右の見出しをすべて入力してください");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const response = await api.createRoom({
        name: name.trim(),
        labelLeft: labelLeft.trim(),
        labelMiddle: labelMiddle.trim(),
        labelRight: labelRight.trim(),
      });
      setResult(response);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setResult(null);
    setName("");
    setLabelLeft("");
    setLabelMiddle("");
    setLabelRight("");
    setError(null);
  };

  const origin = window.location.origin;
  const hostUrl = result ? `${origin}/host/${result.roomId}?key=${result.hostToken}` : "";
  const participantUrl = result ? `${origin}/room/${result.roomId}` : "";
  const playUrl = result ? `${origin}/play/${result.roomId}?key=${result.hostToken}` : "";

  return (
    <div className="page">
      <div className="container narrow">
        <header className="topbar">
          <Link to="/" className="brand">
            <span className="brand-mark">?</span>
            <span>
              秘匿3連ルーレット
              <small>Triplette</small>
            </span>
          </Link>
        </header>

        {result ? (
          <div className="card stack-lg">
            <div>
              <p className="eyebrow">ルーム作成完了</p>
              <h1>URLとQRコードを共有しましょう</h1>
              <p className="muted">
                主催用URLには主催者キーが含まれます。参加者には共有しないでください。
              </p>
            </div>

            <ShareUrl label="主催用URL（管理画面）" url={hostUrl} />
            <ShareUrl label="参加者用URL（右ルーレット投稿）" url={participantUrl} showQr />

            <div className="button-row">
              <Link className="button primary" to={`/host/${result.roomId}?key=${result.hostToken}`}>
                管理画面へ
              </Link>
              <Link className="button" to={`/play/${result.roomId}?key=${result.hostToken}`}>
                本番画面へ
              </Link>
              <button type="button" className="button ghost" onClick={handleReset}>
                別のルームを作成
              </button>
            </div>
            <p className="muted small-text">本番画面URL: {playUrl}</p>
          </div>
        ) : (
          <div className="card stack-lg">
            <div>
              <p className="eyebrow">主催者メニュー</p>
              <h1>ルームを作成する</h1>
              <p className="muted">
                3つの円盤の見出しを設定します。右ルーレットは参加者がURL/QRから選択肢を追加できます。
              </p>
            </div>

            <form className="form-stack" onSubmit={handleSubmit}>
              <label className="field">
                <span>
                  ルーム名 <em>任意</em>
                </span>
                <input
                  type="text"
                  value={name}
                  maxLength={100}
                  placeholder="例: 新歓ビンゴ大会"
                  onChange={(event) => setName(event.target.value)}
                />
              </label>

              <div className="field-grid three">
                <label className="field">
                  <span>
                    左ルーレットの見出し <em>必須</em>
                  </span>
                  <input
                    type="text"
                    value={labelLeft}
                    maxLength={50}
                    required
                    placeholder="例: 食べ物"
                    onChange={(event) => setLabelLeft(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>
                    中央ルーレットの見出し <em>必須</em>
                  </span>
                  <input
                    type="text"
                    value={labelMiddle}
                    maxLength={50}
                    required
                    placeholder="例: 飲み物"
                    onChange={(event) => setLabelMiddle(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span>
                    右ルーレットの見出し <em>必須</em>
                  </span>
                  <input
                    type="text"
                    value={labelRight}
                    maxLength={50}
                    required
                    placeholder="例: みんなの一発芸"
                    onChange={(event) => setLabelRight(event.target.value)}
                  />
                </label>
              </div>

              {error && <div className="alert error">{error}</div>}

              <button type="submit" className="button primary large" disabled={submitting}>
                {submitting ? "作成中…" : "ルームを作成"}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
