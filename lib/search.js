export function normalize(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s'’·-]/gu, "")
    .replace(/ü/g, "v");
}
export function parseQuery(params) {
  const q = normalize(params.get("q") || "");
  const year = params.get("year") || "";
  const rawPage = params.get("page") || "1";
  if (q.length > 60 || (q && !/^[\p{Script=Han}a-z]+$/u.test(q)))
    throw new Error("姓名只支持中文或拼音，最多 60 个字符。");
  if (year && !/^(19|20)\d{2}$/.test(year))
    throw new Error("入学年份须为 1900—2099 年。");
  if (!/^[1-9]\d{0,5}$/.test(rawPage)) throw new Error("页码无效。");
  return { q, year, page: Number(rawPage), pageSize: 20 };
}
export function queryStatements({ q, year, page, pageSize }, pilot = false) {
  const target = pilot ? "?" : "(SELECT value FROM archive_meta WHERE key = ?)";
  const where =
    "dataset_id = " +
    target +
    " AND (? = '' OR search_keys LIKE ?) AND (? = '' OR admission_year = ?)";
  const args = [
    pilot ? "pilot10-v1" : "active_dataset",
    q,
    `%${q}%`,
    year,
    year,
  ];
  return [
    { sql: `SELECT COUNT(*) AS total FROM records WHERE ${where}`, args },
    {
      sql: `SELECT id, name, admission_year, extra_fields FROM records WHERE ${where} ORDER BY name_normalized, id LIMIT ? OFFSET ?`,
      args: [...args, pageSize, (page - 1) * pageSize],
    },
  ];
}

export function buildSearchKeys(name, syllables) {
  const chars = Array.from(normalize(name));
  const keys = new Set([
    normalize(name),
    syllables.join(""),
    syllables.map((s) => s[0]).join(""),
  ]);
  if (chars.length === syllables.length && chars.length <= 5) {
    let variants = [""];
    for (let j = 0; j < chars.length; j++)
      variants = variants.flatMap((v) =>
        [chars[j], syllables[j], syllables[j][0]].map((s) => v + s),
      );
    for (const v of variants) keys.add(v);
  } else
    for (let j = 1; j < chars.length; j++) {
      keys.add(chars.slice(0, j).join("") + syllables.slice(j).join(""));
      keys.add(syllables.slice(0, j).join("") + chars.slice(j).join(""));
    }
  return [...keys].join("|");
}
