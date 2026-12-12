"use client";
import { useState } from "react";
export default function Login() {
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function login(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          password: new FormData(e.currentTarget).get("password"),
        }),
      });
      const d = await r.json();
      if (!r.ok) throw Error(d.error);
      window.location.assign("/");
    } catch (e) {
      setError(e.message || "连接失败，请重试。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <div className="brand">
        <span className="mark">档</span>拾档 <small>ARCHIVE</small>
      </div>
      <section className="login-card">
        <span className="eyebrow">PRIVATE ARCHIVE</span>
        <h1>
          让每一份记录
          <br />
          都有迹可循。
        </h1>
        <p className="muted">输入访问密码，查询已整理的档案资料。</p>
        <form onSubmit={login}>
          <label htmlFor="password">访问密码</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={256}
            required
            placeholder="请输入访问密码"
          />
          <button disabled={busy}>{busy ? "正在验证…" : "进入档案库"}</button>
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </form>
      </section>
      <p className="login-foot">私有档案 · 仅限授权人员访问</p>
    </main>
  );
}
