import { makeMesh } from "./london-geometry.js"
import { buildCity } from "./london-city.js"

export function generateWorld() {
  const city = makeMesh()
  const { wheel, routes, lamps } = buildCity(city, makeMesh)
  return {
    city: city.toFloat32Array(),
    wheel: { center: wheel.center, yaw: wheel.yaw || 0, vertices: wheel.mesh.toFloat32Array() },
    routes,
    lamps,
  }
}

// Transfer the generated vertex data directly to the renderer, without copying it.
if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope && self.name === "London city geometry") {
  self.onmessage = () => {
    const world = generateWorld()
    const buffers = [world.city.buffer, world.wheel.vertices.buffer]
    self.postMessage(world, buffers)
    self.close()
  }
}
