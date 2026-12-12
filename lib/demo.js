import { normalize, buildSearchKeys } from "./search.js";
const surnames = [
  ["张", "zhang", "z"],
  ["王", "wang", "w"],
  ["李", "li", "l"],
  ["陈", "chen", "c"],
  ["刘", "liu", "l"],
  ["赵", "zhao", "z"],
  ["周", "zhou", "z"],
  ["吴", "wu", "w"],
];
const given = [
  ["明", "ming", "m"],
  ["小雨", "xiaoyu", "xy"],
  ["晓华", "xiaohua", "xh"],
  ["文静", "wenjing", "wj"],
  ["子涵", "zihan", "zh"],
  ["宇航", "yuhang", "yh"],
  ["思远", "siyuan", "sy"],
  ["欣怡", "xinyi", "xy"],
  ["三", "san", "s"],
  ["一凡", "yifan", "yf"],
  ["佳宁", "jianing", "jn"],
];
const syllables = [
  "ming",
  "xiao yu",
  "xiao hua",
  "wen jing",
  "zi han",
  "yu hang",
  "si yuan",
  "xin yi",
  "san",
  "yi fan",
  "jia ning",
];
const keyCache = new Map();
export function demoRecord(i) {
  const s = surnames[i % surnames.length],
    g = given[Math.floor(i / surnames.length) % given.length];
  const name = s[0] + g[0];
  if (!keyCache.has(name))
    keyCache.set(
      name,
      buildSearchKeys(name, [
        s[1],
        ...syllables[Math.floor(i / surnames.length) % given.length].split(" "),
      ]),
    );
  return {
    id: `DEMO-${String(i + 1).padStart(6, "0")}`,
    name: s[0] + g[0],
    admission_year: 2000 + (i % 25),
    extra_fields: {
      档案编号: `DA-${String(i + 1).padStart(6, "0")}`,
      性别: i % 2 ? "女" : "男",
      学院: ["中文学院", "理学院", "信息学院", "外国语学院"][i % 4],
      专业: ["汉语言文学", "应用数学", "计算机科学", "英语"][i % 4],
      班级: `${(i % 6) + 1}班`,
      毕业年份: 2004 + (i % 25),
      籍贯: ["浙江杭州", "江苏南京", "四川成都", "湖北武汉"][i % 4],
      备注: "虚构演示数据",
    },
    search_keys: keyCache.get(name),
  };
}
export function searchDemo({ q, year, page, pageSize }) {
  const rows = [];
  for (let i = 0; i < 30000; i++) {
    const r = demoRecord(i);
    if (
      (!q || normalize(r.search_keys).includes(q)) &&
      (!year || String(r.admission_year) === year)
    )
      rows.push(r);
  }
  rows.sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : a.id.localeCompare(b.id),
  );
  return {
    total: rows.length,
    rows: rows
      .slice((page - 1) * pageSize, page * pageSize)
      .map(({ search_keys, ...r }) => r),
    demo: true,
  };
}
