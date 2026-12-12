// Eleventy's live preview reconnects custom elements after editing the post.
customElements.define("bluesky-plot", class extends HTMLElement {
  connectedCallback() {
    setupPlot(this)
  }
})

function setupPlot(plot) {
  const chart = plot.closest("figure")
  const dots = [...plot.querySelectorAll("[data-day]")]
  const date = chart.querySelector(".sky-chart__date")
  const count = chart.querySelector(".sky-chart__reading strong")
  const posters = chart.querySelector(".sky-chart__key [data-posters]")
  const likers = chart.querySelector(".sky-chart__key [data-likers]")
  const last = dots.length - 1
  let selected = last

  function select(index) {
    dots[selected].removeAttribute("data-current")
    selected = index
    const point = dots[index]
    point.setAttribute("data-current", "")
    const { day, value } = point.dataset
    date.textContent = day
    let description
    if (count) {
      count.textContent = value
      description = `${day}, ${value} accounts`
    } else {
      posters.textContent = point.dataset.posters
      likers.textContent = point.dataset.likers
      description = `${day}, ${posters.textContent} daily posters, ${likers.textContent} daily likers`.replaceAll("—", "unavailable")
    }
    plot.setAttribute("aria-valuenow", index)
    plot.setAttribute("aria-valuetext", description)
  }

  plot.tabIndex = 0
  plot.setAttribute("role", "slider")
  plot.setAttribute("aria-label", count ? "Bluesky account milestones" : "Average daily participation by month")
  plot.setAttribute("aria-valuemin", 0)
  plot.setAttribute("aria-valuemax", last)
  select(last)

  // The November milestones are only days apart. Use both coordinates near
  // that steep section so readers can pick individual points even on a phone.
  function inspect(event) {
    const { left, top, width, height } = plot.getBoundingClientRect()
    if (!count) {
      const index = Math.round((event.clientX - left) * last / width)
      if (selected !== index) select(Math.max(0, Math.min(last, index)))
      return
    }
    let nearest = 0
    let distance = Infinity
    dots.forEach((dot, i) => {
      const dx = event.clientX - left - width * parseFloat(dot.style.left) / 100
      const dy = event.clientY - top - height * parseFloat(dot.style.top) / 100
      const score = Math.hypot(dx, dy * .45)
      if (score < distance) {
        distance = score
        nearest = i
      }
    })
    if (selected !== nearest) select(nearest)
  }

  plot.onpointerdown = plot.onpointermove = inspect
  plot.onpointerleave = event => {
    if (event.pointerType === "mouse") select(last)
  }
  plot.onblur = plot.onpointercancel = () => select(last)
  plot.onkeydown = event => {
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp": select(Math.min(selected + 1, last)); break
      case "ArrowLeft":
      case "ArrowDown": select(Math.max(selected - 1, 0)); break
      case "Home": select(0); break
      case "End":
      case "Escape": select(last); break
      default: return
    }
    event.preventDefault()
  }
}
