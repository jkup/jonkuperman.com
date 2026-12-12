const blog = slug => ["Bluesky", `https://bsky.social/about/blog/${slug}`]
const post = id => ["Bluesky", `https://bsky.app/profile/bsky.app/post/${id}`]
const tech = slug => ["TechCrunch", `https://techcrunch.com/${slug}/`]
const report2024 = blog("01-17-2025-moderation-2024")
const report2025 = blog("01-29-2026-transparency-report-2025")

// UTC announcement dates or year ends. Plot reported thresholds at their lower
// bound and preserve the qualifier in both the readout and the source table.
const milestones = [
  ["2023-06-02", 100000, blog("6-02-2023-beta-update"), "+"],
  ["2023-09-12", 1000000, blog("9-12-2023-one-million")],
  ["2023-11-16", 2000000, blog("11-15-2023-toward-federation"), "+"],
  ["2023-12-31", 2890000, report2024],
  ["2024-02-06", 3000000, blog("02-06-2024-join-bluesky"), "+", "Public launch"],
  ["2024-02-22", 5000000, post("3klzrudt4uk2z")],
  ["2024-08-06", 6000000, blog("08-06-2024-board"), "+"],
  ["2024-09-15", 10000000, post("3l47prg3wgy23")],
  ["2024-10-24", 13000000, blog("10-24-2024-series-a"), "+"],
  ["2024-11-13", 15000000, post("3latotljnec2h")],
  ["2024-11-19", 20000000, post("3lbdmuh7axs2u"), "", "After the US election"],
  ["2024-12-31", 25940000, report2024],
  ["2025-01-29", 30000000, post("3lgu4lg6j2k2v")],
  ["2025-04-23", 35000000, tech("2025/04/23/metas-threads-opens-up-ads-to-global-advertisers"), "+"],
  ["2025-07-07", 37000000, tech("2025/07/07/threads-is-nearing-xs-daily-app-users-new-data-shows"), "+"],
  ["2025-10-31", 40000000, post("3m4j4iy4oek2d")],
  ["2025-12-31", 41410000, report2025],
  ["2026-03-19", 43000000, blog("03-19-2026-series-b"), "+"],
  ["2026-06-25", 45000000, post("3mp54n7zccc2j")],
  // total_users, updated_at 2026-12-12T14:46:45Z. The endpoint is live.
  ["2026-12-12", 48185099, ["Jaz’s index", "https://bsky-search.jazco.io/stats"]]
]

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", day: "numeric", month: "short", year: "numeric"
})
const countFormat = new Intl.NumberFormat("en-US", {
  notation: "compact", maximumFractionDigits: 2
})

function ticks(max, intervals) {
  return Array.from({ length: intervals + 1 }, (_, i) => ({
    y: 100 * i / intervals,
    label: countFormat.format(max * (intervals - i) / intervals)
  }))
}

const start = Date.parse(milestones[0][0])
const end = Date.parse(milestones.at(-1)[0])
const x = date => 100 * (Date.parse(date) - start) / (end - start)
const accountCeiling = 50000000
const points = milestones.map(([iso, total, [source, url], threshold = "", note]) => ({
  iso, source, url, note,
  date: dateFormat.format(Date.parse(iso)),
  value: countFormat.format(total) + threshold,
  count: total.toLocaleString("en-US") + threshold,
  x: Number(x(iso).toFixed(4)),
  y: Number((100 * (1 - total / accountCeiling)).toFixed(4))
}))

const years = [2023, 2024, 2025, 2026].map(year => {
  const left = Math.max(0, x(`${year}-01-01`))
  const right = Math.min(100, x(`${year + 1}-01-01`))
  return { year, left, width: right - left }
})

// Jaz's public index, 12 Dec 2026 at 14:46 UTC. Monthly means of daily
// num_posters and num_likers, rounded to accounts. Nulls mark partial coverage.
const activity = [
  ["2024-01", 128840, 182614],
  ["2024-02", 256847, 340763],
  ["2024-03", 193747, 253494],
  ["2024-04", 174725, 227789],
  ["2024-05", 156526, 200697],
  ["2024-06", 164530, 205421],
  ["2024-07", 147634, 188396],
  ["2024-08", 172580, 224691],
  ["2024-09", null, null],
  ["2024-10", 569410, null],
  ["2024-11", 1023241, 1895205],
  ["2024-12", 984480, 1859669],
  ["2025-01", 984980, 1878374],
  ["2025-02", 981275, 1886889],
  ["2025-03", 888736, 1694008],
  ["2025-04", null, null],
  ["2025-05", 742926, null],
  ["2025-06", 709952, 1317286],
  ["2025-07", 670000, 1225230],
  ["2025-08", 646746, 1196744],
  ["2025-09", 650599, 1191453],
  ["2025-10", 631772, 1133631],
  ["2025-11", 607098, 1107761],
  ["2025-12", 607617, 1101573],
  ["2026-01", 673433, 1226853],
  ["2026-02", 650114, 1168502],
  ["2026-03", 626414, 1122913],
  ["2026-04", null, null],
  ["2026-05", 584253, 1042938],
  ["2026-06", 587347, 1045860],
  ["2026-07", 574019, 1027082],
  ["2026-08", 555237, 988857],
  ["2026-09", 558011, 979384],
  ["2026-10", 569644, 998911],
  ["2026-11", 573799, 1023989]
]

const monthFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC", month: "short", year: "numeric"
})
const dailyCount = n => n === null ? "—" : n.toLocaleString("en-US")
const activityCeiling = 2000000
const activityY = n => n === null ? null : Number((100 * (1 - n / activityCeiling)).toFixed(4))
const months = activity.map(([iso, posters, likers], i) => ({
  iso, dailyPosters: posters,
  date: monthFormat.format(Date.parse(iso)),
  x: Number((100 * i / (activity.length - 1)).toFixed(4)),
  posters: dailyCount(posters), likers: dailyCount(likers),
  postingY: activityY(posters), likingY: activityY(likers)
}))

// Draw each gap separately so only observed months have markers and values.
function activityPaths(field) {
  const line = []
  const gaps = []
  let previous
  for (const [i, month] of months.entries()) {
    if (month[field] === null) continue
    const point = `${month.x},${month[field]}`
    const adjacent = i > 0 && months[i - 1][field] !== null
    line.push((adjacent ? "L" : "M") + point)
    if (previous && !adjacent) gaps.push(`M${previous} L${point}`)
    previous = point
  }
  return { line: line.join(" "), gaps: gaps.join(" ") }
}

// Compare each measure on its own zero-based axis with a labeled maximum.
function pair(metric, values, max, display, change) {
  return {
    metric, change, max: countFormat.format(max),
    rows: values.map((value, i) => ({
      label: comparisonMonths[i].date, value: display(value), width: 100 * value / max
    }))
  }
}

const comparisonMonths = ["2024-10", "2026-11"].map(iso => months.find(m => m.iso === iso))
const posters = comparisonMonths.map(m => m.dailyPosters)
// Sum of num_posts in Jaz's December snapshot, divided by days in each month.
const postsPerDay = [87229998 / 31, 106023994 / 30]
const increase = ([before, after]) => `+${(100 * (after / before - 1)).toFixed(2)}%`
const registrations = [13000000, 47948492]
const approximate = n => `≈${Math.round(n / 1e6)}M`

// Similarweb, July 2026. The source gives an approximate value for Bluesky.
const mobileCeiling = 150000000
const mobileUsers = [
  ["Threads", 147000000],
  ["X", 123700000],
  ["Bluesky", 3000000, "≈"]
]

export default {
  mobileReach: {
    ticks: ticks(mobileCeiling, 3),
    apps: mobileUsers.map(([app, total, prefix = ""]) => ({
      app, value: prefix + countFormat.format(total), height: 100 * total / mobileCeiling
    }))
  },
  audience: [
    pair("Registered accounts", registrations, 50000000, approximate,
      `${approximate(registrations[1] - registrations[0])} more`),
    pair("Average daily posters", posters, 1000000, dailyCount, increase(posters)),
    pair("Average daily posts", postsPerDay, 4000000, countFormat.format, increase(postsPerDay))
  ],
  activityHistory: {
    months, latest: months.at(-1),
    election: months.find(m => m.iso === "2024-11"),
    posting: activityPaths("postingY"),
    liking: activityPaths("likingY"),
    // January and December counts sit at the midpoints of their months.
    years: [2024, 2025, 2026].map((year, i) => {
      const left = Math.max(0, i * 12 - .5)
      const right = Math.min(months.length - 1, (i + 1) * 12 - .5)
      return { year, left: left * 100 / (months.length - 1), width: (right - left) * 100 / (months.length - 1) }
    }),
    ticks: ticks(activityCeiling, 4)
  },
  accountHistory: {
    years, points,
    latest: points.at(-1),
    line: points.map(p => `${p.x},${p.y}`).join(" "),
    ticks: ticks(accountCeiling, 5)
  }
}
