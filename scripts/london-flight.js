// Keep the scene and its shaders out of the page's JavaScript thread on browsers
// that can present WebGL directly from a dedicated worker.
function startFlight(scene) {
  let canvas = scene.querySelector("[data-london-canvas]")
  const controls = scene.querySelector("[data-london-controls]")
  const button = scene.querySelector("[data-london-toggle]")
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)")
  const prefersStill = () => reduced.matches || navigator.connection?.saveData === true
  const canUseWorker = Boolean(window.Worker && /^https?:$/.test(window.location.protocol))
  let visible = false
  let playing = !prefersStill()
  let pausedByUser = false
  let overviewId = playing ? 0 : 1
  let replayId = 0
  let tryOffscreen = canUseWorker && typeof canvas.transferControlToOffscreen === "function"
  let starting = false, updateBackend = null, resumeSeconds = 0
  let clockTimer

  function updateControls() {
    button.title = playing ? "Pause flight" : "Play flight"
    button.setAttribute("aria-label", button.title)
    button.toggleAttribute("data-paused", !playing)
  }
  function ready(value) {
    if (value) canvas.dataset.ready = ""
    else delete canvas.dataset.ready
    controls.hidden = !value
    updateControls()
  }
  function replaceCanvas() {
    // Transferring a canvas or acquiring WebGL permanently fixes its context.
    const replacement = canvas.cloneNode(false)
    canvas.replaceWith(replacement)
    canvas = replacement
    ready(false)
  }
  function state() {
    return {visible:visible && !document.hidden, playing, overviewId, replayId,
      width:Math.max(1,canvas.clientWidth), height:Math.max(1,canvas.clientHeight),
      dpr:window.devicePixelRatio || 1}
  }

  // Where only main-thread WebGL is available, still build the city off-thread.
  function prepareGeometry() {
    if (!canUseWorker) return null
    return new Promise(resolve => {
      let builder
      function finish(world) { builder?.terminate(); resolve(world) }
      try {
        builder = new Worker(new URL("./london-world.js",import.meta.url),{type:"module",name:"London city geometry"})
        builder.onmessage = event => finish(event.data)
        builder.onerror = event => { event.preventDefault(); finish(null) }
        builder.onmessageerror = () => finish(null)
        builder.postMessage(null)
      } catch { finish(null) }
    })
  }
  async function useStill(core, prepared) {
    updateBackend = null
    starting = true
    replaceCanvas()
    try {
      const {createFallback} = await import("./london-fallback.js")
      const draw = createFallback(canvas,prepared)
      if (!draw) return
      updateBackend = view => {
        if (!view.visible) return
        draw(core.flightCamera(view.width,view.height,0,true))
        canvas.dataset.ready = ""
      }
      sync()
    } catch {
      // Keep the opening poster when canvas rendering is unavailable.
    }
  }
  async function startMain() {
    try {
      const [core,world] = await Promise.all([import("./london-renderer.js"),prepareGeometry()])
      let prepared = world
      const player = core.createFlightPlayer(canvas,(type) => {
        if (type === "error") { void useStill(core,prepared); return }
        if (type === "ready") prepared = null
        ready(type === "ready")
      },prepared,resumeSeconds)
      updateBackend = player.update
      sync()
    } catch {
      ready(false)
    }
  }

  function startOffscreen(view) {
    let worker, transferred = false
    function recover(seconds=0) {
      if (updateBackend !== send) return
      worker?.terminate()
      if (transferred) replaceCanvas()
      resumeSeconds = seconds
      updateBackend = null
      starting = false
      sync()
    }
    function send(next) {
      try { worker.postMessage({state:next}) }
      catch { recover() }
    }
    try {
      worker = new Worker(new URL("./london-render-worker.js",import.meta.url),{type:"module",name:"London flight renderer"})
      updateBackend = send
      worker.onmessage = ({data}) => {
        if (updateBackend !== send) return
        if (data.type === "error") recover(data.seconds)
        else ready(data.type === "ready")
      }
      worker.onerror = event => { event.preventDefault(); recover() }
      worker.onmessageerror = () => recover()
      const surface = canvas.transferControlToOffscreen()
      transferred = true
      worker.postMessage({canvas:surface,state:view},[surface])
      return true
    } catch {
      worker?.terminate()
      if (transferred) replaceCanvas()
      updateBackend = null
      return false
    }
  }

  function sync() {
    const view = state()
    clearTimeout(clockTimer)
    if (view.visible) clockTimer = setTimeout(sync, 60000 - Date.now() % 60000)
    if (updateBackend) { updateBackend(view); return }
    if (starting || !view.visible) return
    starting = true
    if (tryOffscreen) {
      tryOffscreen = false
      if (startOffscreen(view)) return
    }
    void startMain()
  }
  button.addEventListener("click",()=>{
    playing = !playing
    pausedByUser = !playing
    updateControls()
    sync()
  })
  scene.querySelector("[data-london-replay]").addEventListener("click",()=>{
    playing = true
    pausedByUser = false
    overviewId = 0
    replayId++
    updateControls()
    sync()
  })
  reduced.addEventListener("change",()=>{
    if (pausedByUser) return
    playing = !prefersStill()
    if (!playing) overviewId++
    updateControls()
    sync()
  })
  document.addEventListener("visibilitychange",sync)
  new ResizeObserver(sync).observe(canvas.parentElement)
  new IntersectionObserver(entries=>{
    // A fast scroll can queue both an exit and a re-entry for this view.
    visible = entries[entries.length - 1].isIntersecting
    // Give the page a chance to present the poster before starting WebGL.
    if (visible && !starting) requestAnimationFrame(sync)
    else sync()
  }).observe(canvas.parentElement)
}

if (typeof document !== "undefined") {
  const scene = document.querySelector("[data-london-scene]")
  if (scene && "IntersectionObserver" in window && "ResizeObserver" in window) startFlight(scene)
}
