"use client";
import { useState } from "react";
export default function PilotImage({ id }) {
  const [open, setOpen] = useState(false),
    [zoom, setZoom] = useState(100),
    [failed, setFailed] = useState(false);
  return (
    <section style={{ padding: 16 }}>
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          setFailed(false);
        }}
      >
        {open ? "收起原档" : "查看原档"}
      </button>
      {open &&
        (failed ? (
          <p role="alert">原档加载失败，请重新登录或稍后重试。</p>
        ) : (
          <>
            <label>
              　缩放 {zoom}%{" "}
              <input
                type="range"
                min="100"
                max="400"
                step="25"
                value={zoom}
                onChange={(e) => setZoom(e.target.value)}
              />
            </label>
            <div style={{ maxHeight: "70vh", overflow: "auto" }}>
              <img
                alt={id + " 学籍卡"}
                src={"/api/pilot/" + id}
                onError={() => setFailed(true)}
                style={{ width: zoom + "%", maxWidth: "none" }}
              />
            </div>
          </>
        ))}
    </section>
  );
}
