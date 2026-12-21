import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

interface ShareUrlProps {
  label: string;
  url: string;
  showQr?: boolean;
}

export default function ShareUrl({ label, url, showQr = false }: ShareUrlProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="share-box">
      <div className="share-label">{label}</div>
      <div className="share-url-row">
        <code>{url}</code>
        <button type="button" className="button small" onClick={handleCopy}>
          {copied ? "コピー済み" : "コピー"}
        </button>
      </div>
      {showQr && (
        <div className="qr-wrap">
          <div className="qr-frame">
            <QRCodeSVG value={url} size={168} bgColor="#ffffff" fgColor="#0f172a" level="M" />
          </div>
          <p className="muted small-text">参加者用QRコード</p>
        </div>
      )}
    </div>
  );
}
