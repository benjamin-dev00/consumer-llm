import "./globals.css";
export const metadata = {
  title: "拾档 · 档案查询",
  description: "纸质资料数字档案查询",
  robots: { index: false, follow: false },
};
export default function Layout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
