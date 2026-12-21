import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import type {
  ActiveDraw,
  HistoryEntry,
  RoomCounts,
  RoomHost,
  Slot,
} from "@triplette/shared";
import HistoryTable from "../components/HistoryTable";
import RouletteWheel, { SPIN_DURATION_MS } from "../components/RouletteWheel";
import { api, getErrorMessage } from "../lib/api";
import { saveStoredRoom } from "../lib/roomStorage";

type Phase =
  | "WaitParticipant"
  | "ReadyLeft"
  | "SpinningLeft"
  | "ReadyMiddle"
  | "SpinningMiddle"
  | "ReadyRight"
  | "SpinningRight"
  | "RoundCompleted";

const EMPTY_COUNTS: RoomCounts = {
  left: { remaining: 0, total: 0 },
  middle: { remaining: 0, total: 0 },
  right: { remaining: 0, total: 0 },
};

function derivePhase(draw: ActiveDraw): Phase {
  if (draw.leftText === null) return "ReadyLeft";
  if (draw.middleText === null) return "ReadyMiddle";
  if (draw.rightText === null) return "ReadyRight";
  return "RoundCompleted";
}

function guidanceFor(phase: Phase): string {
  switch (phase) {
    case "WaitParticipant":
      return "参加者名を入力して「抽選開始」を押してください";
    case "ReadyLeft":
      return "左のルーレットを回してください";
    case "SpinningLeft":
      return "左のルーレットを回転中…";
    case "ReadyMiddle":
      return "中央のルーレットを回してください";
    case "SpinningMiddle":
      return "中央のルーレットを回転中…";
    case "ReadyRight":
      return "右のルーレットを回してください";
    case "SpinningRight":
      return "右のルーレットを回転中…";
    case "RoundCompleted":
      return "抽選完了！「次の参加者へ」で次に進みます";
  }
}

const READY_PHASE: Record<Slot, Phase> = {
  left: "ReadyLeft",
  middle: "ReadyMiddle",
  right: "ReadyRight",
};

const SPINNING_PHASE: Record<Slot, Phase> = {
  left: "SpinningLeft",
  middle: "SpinningMiddle",
  right: "SpinningRight",
};

function mergeHistory(...lists: HistoryEntry[][]): HistoryEntry[] {
  const byId = new Map<string, HistoryEntry>();
  for (const list of lists) {
    for (const entry of list) {
      byId.set(entry.id, entry);
    }
  }
  return [...byId.values()].sort((a, b) => {
    const timeA = Date.parse(a.completedAt);
    const timeB = Date.parse(b.completedAt);
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
  });
}

export default function Play() {
  const { roomId } = useParams<{ roomId: string }>();
  const [searchParams] = useSearchParams();
  const hostToken = searchParams.get("key") ?? "";

  const [room, setRoom] = useState<RoomHost | null>(null);
  const [counts, setCounts] = useState<RoomCounts>(EMPTY_COUNTS);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [activeDraw, setActiveDraw] = useState<ActiveDraw | null>(null);
  const [participantInput, setParticipantInput] = useState("");
  const [phase, setPhase] = useState<Phase>("WaitParticipant");
  const [spinningSlot, setSpinningSlot] = useState<Slot | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const spinningSlotRef = useRef<Slot | null>(null);
  const syncVersionRef = useRef(0);
  const requestIdRef = useRef(0);

  useEffect(() => {
    if (!roomId || !hostToken) {
      setError("主催者キーがありません。主催用URLからアクセスしてください。");
      setLoading(false);
      return;
    }

    let cancelled = false;

    const load = async (initial: boolean) => {
      const version = syncVersionRef.current;
      const requestId = ++requestIdRef.current;
      try {
        const state = await api.fetchHostState(roomId, hostToken);
        if (cancelled || version !== syncVersionRef.current) return;
        setRoom(state.room);
        // 回転アニメーション中は、サーバー側で確定済みの結果を履歴へ先出ししない。
        // また、古いポーリングレスポンスで counts / history が巻き戻らないよう最新リクエストのみ反映する
        if (!spinningSlotRef.current && requestId === requestIdRef.current) {
          setCounts(state.counts);
          setHistory((previous) => mergeHistory(previous, state.history));
        }
        if (initial) {
          saveStoredRoom({
            roomId: state.room.id,
            hostToken,
            name: state.room.name,
            labelLeft: state.room.labelLeft,
            labelMiddle: state.room.labelMiddle,
            labelRight: state.room.labelRight,
            createdAt: state.room.createdAt,
          });
          if (state.activeDraw) {
            setActiveDraw(state.activeDraw);
            setParticipantInput(state.activeDraw.participantName);
            setPhase(derivePhase(state.activeDraw));
          }
          setError(null);
        }
      } catch (err) {
        if (!cancelled && initial) {
          setError(getErrorMessage(err));
        }
      } finally {
        if (!cancelled && initial) {
          setLoading(false);
        }
      }
    };

    void load(true);
    const timer = window.setInterval(() => {
      void load(false);
    }, 2500);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [roomId, hostToken]);

  const handleStart = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomId || !hostToken || phase !== "WaitParticipant" || starting) return;

    const participantName = participantInput.trim();
    if (!participantName) {
      setError("参加者名を入力してください");
      return;
    }

    setStarting(true);
    setError(null);
    try {
      const response = await api.startDraw(roomId, hostToken, participantName);
      setActiveDraw(response.activeDraw);
      setParticipantInput(response.activeDraw.participantName);
      setPhase("ReadyLeft");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setStarting(false);
    }
  };

  const handleSpin = async (slot: Slot) => {
    if (!roomId || !hostToken || spinningSlot) return;
    if (phase !== READY_PHASE[slot]) return;

    const previousPhase = READY_PHASE[slot];
    spinningSlotRef.current = slot;
    syncVersionRef.current += 1;
    setSpinningSlot(slot);
    setPhase(SPINNING_PHASE[slot]);
    setError(null);

    const requestPromise = api.spinDraw(roomId, hostToken, slot);
    const animationPromise = new Promise<void>((resolve) => {
      window.setTimeout(resolve, SPIN_DURATION_MS);
    });

    const [settled] = await Promise.allSettled([requestPromise, animationPromise]);

    if (settled.status === "fulfilled") {
      const response = settled.value;
      setActiveDraw(response.activeDraw);
      setCounts((previous) => ({
        ...previous,
        [slot]: { ...previous[slot], remaining: response.remainingCount },
      }));

      if (response.completedDraw) {
        const completed = response.completedDraw;
        setHistory((previous) => mergeHistory(previous, [completed]));
        setPhase("RoundCompleted");
      } else {
        setPhase(slot === "left" ? "ReadyMiddle" : "ReadyRight");
      }
    } else {
      setPhase(previousPhase);
      setError(getErrorMessage(settled.reason));
    }

    spinningSlotRef.current = null;
    syncVersionRef.current += 1;
    setSpinningSlot(null);
  };

  const handleNext = () => {
    if (phase !== "RoundCompleted") return;
    setActiveDraw(null);
    setParticipantInput("");
    setPhase("WaitParticipant");
    setError(null);
  };

  if (loading && !room) {
    return (
      <div className="page">
        <div className="container narrow">
          <div className="card center-card">読み込み中…</div>
        </div>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="page">
        <div className="container narrow">
          <div className="card center-card stack">
            <h1>本番画面を表示できません</h1>
            <div className="alert error">{error ?? "ルームが見つかりません"}</div>
            <Link to="/" className="button">
              ルーム作成へ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isWaiting = phase === "WaitParticipant";

  return (
    <div className="page play-page">
      <div className="container">
        <header className="topbar">
          <div className="brand">
            <span className="brand-mark">?</span>
            <span>
              秘匿3連ルーレット
              <small>{room.name || "本番画面"}</small>
            </span>
          </div>
          <div className="button-row">
            <Link className="button ghost" to={`/host/${roomId}?key=${hostToken}`}>
              管理画面へ
            </Link>
          </div>
        </header>

        <div className="stack-lg">
          <section className="card play-controls">
            <form className="participant-form" onSubmit={handleStart}>
              <label className="field grow">
                <span>参加者名（必須）</span>
                <input
                  type="text"
                  value={participantInput}
                  maxLength={100}
                  disabled={!isWaiting}
                  placeholder="参加者名を入力"
                  onChange={(event) => {
                    setParticipantInput(event.target.value);
                    setError(null);
                  }}
                />
              </label>
              <button
                type="submit"
                className="button primary large"
                disabled={!isWaiting || starting || !participantInput.trim()}
              >
                {starting ? "開始中…" : "抽選開始"}
              </button>
            </form>
            <p className={`phase-guidance phase-${phase}`}>{guidanceFor(phase)}</p>
            {error && <div className="alert error">{error}</div>}
          </section>

          <div className="wheel-grid">
            <RouletteWheel
              slotName="左"
              title={room.labelLeft}
              remainingCount={counts.left.remaining}
              spinning={spinningSlot === "left"}
              revealedText={activeDraw?.leftText ?? null}
              canSpin={phase === "ReadyLeft"}
              onSpin={() => void handleSpin("left")}
            />
            <RouletteWheel
              slotName="中"
              title={room.labelMiddle}
              remainingCount={counts.middle.remaining}
              spinning={spinningSlot === "middle"}
              revealedText={activeDraw?.middleText ?? null}
              canSpin={phase === "ReadyMiddle"}
              onSpin={() => void handleSpin("middle")}
            />
            <RouletteWheel
              slotName="右"
              title={room.labelRight}
              remainingCount={counts.right.remaining}
              spinning={spinningSlot === "right"}
              revealedText={activeDraw?.rightText ?? null}
              canSpin={phase === "ReadyRight"}
              onSpin={() => void handleSpin("right")}
            />
          </div>

          <div className="next-row">
            <button
              type="button"
              className="button primary large next-button"
              disabled={phase !== "RoundCompleted"}
              onClick={handleNext}
            >
              次の参加者へ
            </button>
          </div>

          <section className="card stack">
            <div className="section-heading">
              <div>
                <p className="eyebrow">抽選記録</p>
                <h2>結果履歴</h2>
              </div>
              <div className="history-meta">
                <span className="count-badge">
                  記録 <strong>{history.length}</strong> 件
                </span>
                {history.length > 0 && <span className="muted small-text">新しい順</span>}
              </div>
            </div>
            <HistoryTable
              history={history}
              labels={{
                left: room.labelLeft,
                middle: room.labelMiddle,
                right: room.labelRight,
              }}
            />
          </section>
        </div>
      </div>
    </div>
  );
}
