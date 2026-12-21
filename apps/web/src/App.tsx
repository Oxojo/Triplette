import { Link, Route, Routes } from "react-router-dom";
import CreateRoom from "./pages/CreateRoom";
import HostManage from "./pages/HostManage";
import Play from "./pages/Play";
import SubmitRight from "./pages/SubmitRight";

function NotFound() {
  return (
    <div className="page">
      <div className="container narrow">
        <div className="card center-card">
          <h1>ページが見つかりません</h1>
          <p className="muted">URL を確認してください。</p>
          <Link className="button primary" to="/">
            ルーム作成へ
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<CreateRoom />} />
      <Route path="/host/:roomId" element={<HostManage />} />
      <Route path="/room/:roomId" element={<SubmitRight />} />
      <Route path="/play/:roomId" element={<Play />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
