"use client";
import PilotImage from "./PilotImage.jsx";
import { useEffect, useRef, useState } from "react";
export default function Search() {
  const [query, setQuery] = useState({ q: "", year: "", page: 1 }),
    [data, setData] = useState(null),
    [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0);
  const form = useRef();
  useEffect(() => {
    const abort = new AbortController();
    setBusy(true);
    setError("");
    fetch("/api/search?" + new URLSearchParams(query), { signal: abort.signal })
      .then(async (r) => {
        if (r.status === 401) {
          window.location.assign("/login");
          return;
        }
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        setData(d);
      })
      .catch((e) => {
        if (e.name !== "AbortError")
          setError(e.message || "连接失败，请重试。");
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => abort.abort();
  }, [query, retry]);
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setQuery({ q: f.get("q"), year: f.get("year"), page: 1 });
  }
  const pages = Math.max(1, Math.ceil((data?.total || 0) / 20));
  return (
    <>
      <header>
        <div className="brand">
          <span className="mark">档</span>拾档 <small>ARCHIVE</small>
        </div>
        <div className="header-right">
          <span>档案查询</span>
          <button
            className="text-button"
            onClick={async () => {
              await fetch("/api/logout", { method: "POST" });
              window.location.assign("/login");
            }}
          >
            退出登录
          </button>
        </div>
      </header>
      <main className="workspace">
        <div className="intro">
          <span className="eyebrow">DIGITAL ARCHIVE</span>
          <h1>查找一份记录</h1>
          <p className="muted">从姓名开始，找回纸页里的信息。</p>
        </div>
        <section className="search-card">
          <form ref={form} onSubmit={submit}>
            <div className="name-field">
              <label htmlFor="q">姓名 / 拼音</label>
              <input
                id="q"
                name="q"
                maxLength={60}
                placeholder="输入姓名、全拼或首字母，如 张三 / zhangsan / zs"
              />
            </div>
            <div>
              <label htmlFor="year">入学年份</label>
              <input
                id="year"
                name="year"
                type="number"
                min="1900"
                max="2099"
                placeholder="全部年份"
              />
            </div>
            <button disabled={busy} type="submit">
              {busy ? "查询中…" : "查询档案"}
            </button>
            <button
              className="secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                form.current.reset();
                setQuery({ q: "", year: "", page: 1 });
              }}
            >
              重置
            </button>
          </form>
          <p className="hint">支持姓名模糊匹配，可结合入学年份缩小范围。</p>
        </section>
        <section className="results" aria-busy={busy}>
          <div className="results-heading">
            <h2>
              档案记录{" "}
              <span>
                {busy ? "…" : error ? "—" : data?.total.toLocaleString() || 0}
              </span>
            </h2>
            {data?.demo && <span className="badge">演示数据 · 全部虚构</span>}
          </div>
          {error ? (
            <div className="empty" role="alert">
              <h3>暂时无法查询</h3>
              <p>{error}</p>
              <button
                className="secondary"
                onClick={() => setRetry((x) => x + 1)}
              >
                重新尝试
              </button>
            </div>
          ) : busy ? (
            <div className="empty" role="status">
              正在检索档案…
            </div>
          ) : !data?.rows.length ? (
            <div className="empty">
              <h3>没有找到匹配记录</h3>
              <p>请尝试缩短姓名，或清除入学年份。</p>
            </div>
          ) : (
            <div className="record-list">
              <div className="table-heading">
                <span>姓名 / 档案编号</span>
                <span>入学年份</span>
                <span>档案信息</span>
              </div>
              {data.rows.map((r) => (
                <details key={r.id}>
                  <summary>
                    <div>
                      <strong>{r.name}</strong>
                      <small>{r.id}</small>
                    </div>
                    <span>{r.admission_year || "未记录"}</span>
                    <span className="record-summary">
                      {Object.entries(r.extra_fields)
                        .slice(0, 2)
                        .map(
                          ([k, v]) =>
                            `${k}：${typeof v === "object" ? JSON.stringify(v) : v}`,
                        )
                        .join(" · ")}
                      <em>展开详情 ＋</em>
                    </span>
                  </summary>
                  <dl>
                    {Object.entries(r.extra_fields).map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd style={{ whiteSpace: "pre-wrap" }}>
                          {v === null
                            ? "—"
                            : typeof v === "object"
                              ? JSON.stringify(v)
                              : String(v)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {data.pilot && <PilotImage id={r.id} />}
                </details>
              ))}
            </div>
          )}
          <div className="pagination">
            <span>每页 20 条{data && !error ? ` · 共 ${pages} 页` : ""}</span>
            <div>
              <button
                className="secondary"
                disabled={busy || query.page <= 1}
                onClick={() => setQuery((q) => ({ ...q, page: q.page - 1 }))}
              >
                上一页
              </button>
              <span aria-live="polite">第 {query.page} 页</span>
              <button
                className="secondary"
                disabled={busy || !!error || query.page >= pages}
                onClick={() => setQuery((q) => ({ ...q, page: q.page + 1 }))}
              >
                下一页
              </button>
            </div>
          </div>
        </section>
        <footer>
          拾档 / 纸质资料数字档案<span>只读查询 · 数据由管理员离线维护</span>
        </footer>
      </main>
    </>
  );
}
